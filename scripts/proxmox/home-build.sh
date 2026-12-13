#!/bin/bash
# Build the project home page's content from one commit of main (started by
# home-watch.sh). Everything is built in its own clone, then swapped into the
# served folder in one move, so the page never shows half a build.
#
#   home-build.sh <sha>
#
# Faint-text findings (hard-to-read, 2:1 to 3:1) are advisory in the scan, so they
# are counted apart and left out of "new", matching the scan's own summary. Text
# under 2:1 (unreadable) fails the scan and counts as new; both are in the faint list.
#
# Publishes to $UC_HOME/site:
#   gallery/         npm run build:ui-gallery (every module, every theme, light + dark)
#   scan/            visual scan report with pictures (scripts/visual-scan)
#   previews/        module preview pictures + manifest (Free / Pro list)
#   design-system/   ultracard.io design system reference
#   index.html       the home page (scripts/proxmox/home/index.html)
#   data/build.json, gallery.json, scan.json, build-log.txt

set -uo pipefail

SHA="${1:?usage: home-build.sh <sha>}"
UC_HOME="${UC_HOME:-/opt/uc-dev}"
REPO_URL="${UC_REPO_URL:-https://github.com/WJDDesigns/Ultra-Card.git}"
JOBS="${UC_HOME_SCAN_JOBS:-4}"
SCAN_ARGS="${UC_HOME_SCAN_ARGS:-}"   # e.g. --quick for a test run
CO="$UC_HOME/home-checkout"
SITE="$UC_HOME/site"
DATA="$SITE/data"
STATE="$UC_HOME/home-state"
LOG="$DATA/build-log.txt"
STARTED="$(date -Is)"
SUBJECT=""
VERSION=""

mkdir -p "$DATA" "$STATE"
: >"$LOG"
exec >>"$LOG" 2>&1
log() { echo "[$(date '+%F %T')] $*"; }

state() { # state message
  jq -n --arg state "$1" --arg msg "$2" --arg sha "$SHA" --arg subject "$SUBJECT" --arg version "$VERSION" \
    --arg started "$STARTED" --arg at "$(date -Is)" \
    '{state:$state, message:$msg, sha:$sha, subject:$subject, version:$version, started:$started, at:$at}' \
    >"$DATA/build.json.tmp" && mv "$DATA/build.json.tmp" "$DATA/build.json"
  log "$1: $2"
}
fail() { state failed "$1"; exit 1; }

publish() { # source-dir name
  local dst="$SITE/$2" new="$SITE/.$2.new" old="$SITE/.$2.old"
  rm -rf "$new" "$old"
  cp -a "$1" "$new" || return 1
  [ -e "$dst" ] && mv "$dst" "$old"
  mv "$new" "$dst" && rm -rf "$old"
}

state preparing "Getting ${SHA:0:7}"
if [ ! -d "$CO/.git" ]; then
  git clone --quiet "$REPO_URL" "$CO" || fail "Could not clone the repository"
fi
cd "$CO" || fail "No checkout"
git fetch --quiet origin "+refs/heads/main:refs/remotes/origin/main" || fail "git fetch failed"
git checkout --quiet --force --detach "$SHA" || fail "Commit ${SHA:0:7} not found"
git clean --quiet -fdx -e node_modules
# Build with this commit's own copy of this script, so changes to it on main
# apply without updating the box's tools checkout.
if [ -z "${UC_HOME_REEXEC:-}" ] && [ -f scripts/proxmox/home-build.sh ] && ! cmp -s "$0" scripts/proxmox/home-build.sh; then
  cp scripts/proxmox/home-build.sh "$STATE/home-build.sh" && chmod +x "$STATE/home-build.sh"
  log "Using home-build.sh from ${SHA:0:7}"
  UC_HOME_REEXEC=1 exec "$STATE/home-build.sh" "$SHA"
fi
SUBJECT="$(git log -1 --format=%s)"
VERSION="$(node -p "require('./package.json').version")"

lock="$(sha1sum package-lock.json | cut -d' ' -f1)"
if [ ! -d node_modules ] || [ "$lock" != "$(cat "$STATE/lock-hash" 2>/dev/null)" ]; then
  state installing "Installing dependencies"
  npm ci --no-audit --no-fund --loglevel=error || fail "npm ci failed"
  echo "$lock" >"$STATE/lock-hash"
fi

state building "Building the UI gallery"
nice -n 10 npm run --silent build:ui-gallery || fail "UI gallery build failed"
publish .harness-output/ui-gallery gallery || fail "Could not publish the gallery"
[ -d docs/previews ] && publish docs/previews previews
[ -d website/design-system ] && publish website/design-system design-system
cp scripts/proxmox/home/index.html "$SITE/.index.html.new" && mv "$SITE/.index.html.new" "$SITE/index.html"
jq -n --arg sha "$SHA" --arg subject "$SUBJECT" --arg version "$VERSION" --arg at "$(date -Is)" \
  '{sha:$sha, subject:$subject, version:$version, at:$at}' >"$DATA/gallery.json"

state scanning "Running the visual scan (about 15 minutes)"
t0=$(date +%s)
nice -n 10 node scripts/visual-scan/run.cjs --jobs "$JOBS" $SCAN_ARGS
rc=$?
report=.harness-output/visual-scan/report.json
[ -s "$report" ] || fail "The visual scan stopped before writing a report (exit $rc); see the log"
publish .harness-output/visual-scan scan || fail "Could not publish the scan"
jq --arg sha "$SHA" --arg subject "$SUBJECT" --arg version "$VERSION" --arg at "$(date -Is)" \
  --argjson secs "$(( $(date +%s) - t0 ))" --argjson rc "$rc" \
  '{sha:$sha, subject:$subject, version:$version, at:$at, seconds:$secs, passed:($rc == 0), stats,
    errors:(.errors|length), fixed:(.fixed|length),
    new:([.results[]|select(.state=="new" and .check!="hard-to-read")]|length),
    faint_new:([.results[]|select(.state=="new" and .check=="hard-to-read")]|length),
    known:([.results[]|select(.state=="known")]|length),
    ignored:([.results[]|select(.state=="ignored")]|length),
    faint:([.results[]|select((.check=="hard-to-read" or .check=="unreadable") and .state!="ignored")
      |{type, state, detail, where:(.where[0] // ""), themes:(.where|length),
        ratio:((.detail|capture("contrast (?<r>[0-9.]+)").r // "9")|tonumber)}]|sort_by(.ratio)|.[:60]),
    top:([.results[]|select(.state=="new")|select(.check!="hard-to-read")|{type, check, detail, where:(.where[0] // "")}][:30])}' \
  "$report" >"$DATA/scan.json.tmp" && mv "$DATA/scan.json.tmp" "$DATA/scan.json"

echo "$SHA" >"$STATE/built"
state ready "Built from ${SHA:0:7} in $(( $(date +%s) - $(date -d "$STARTED" +%s) ))s"
