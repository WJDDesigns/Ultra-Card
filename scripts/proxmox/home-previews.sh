#!/bin/bash
# UI galleries of work that is not merged yet (started by home-watch.sh).
#
# One gallery for what is on the test Home Assistant (the ha55-preview branch)
# and one for each open pull request whose branch is in this repository, newest
# first, up to UC_PREVIEW_MAX. Pull requests from forks are never built here:
# building runs their code on the box.
#
#   home-previews.sh
#
# Publishes to $UC_HOME/site:
#   preview/<slug>/      npm run build:ui-gallery from that branch
#   data/previews.json   what each preview is, its state and when it was built
#   data/preview-log.txt the last preview build's output
#
# A preview is rebuilt only when its branch moves; one whose pull request has
# closed is removed.

set -uo pipefail

UC_HOME="${UC_HOME:-/opt/uc-dev}"
REPO_URL="${UC_REPO_URL:-https://github.com/WJDDesigns/Ultra-Card.git}"
MAX="${UC_PREVIEW_MAX:-6}"
CO="$UC_HOME/preview-checkout"
SITE="$UC_HOME/site"
DATA="$SITE/data"
STATE="$UC_HOME/home-state/previews"
LOG="$DATA/preview-log.txt"

mkdir -p "$DATA" "$STATE" "$SITE/preview"
log() { echo "[$(date '+%F %T')] $*"; }

# What should have a preview: "slug ref label pr" lines, plus each one's commit.
heads="$(git ls-remote "$REPO_URL" refs/heads/ha55-preview 'refs/pull/*/head' 2>/dev/null)" || exit 0
sha_of() { awk -v r="$1" '$2 == r { print $1; exit }' <<<"$heads"; }

targets=()
[ -n "$(sha_of refs/heads/ha55-preview)" ] && targets+=("ha55-preview|refs/heads/ha55-preview|On the test Home Assistant (.55)|")
if [ -s "$DATA/github.json" ]; then
  while IFS=$'\t' read -r num title; do
    [ -n "$num" ] && targets+=("pr-$num|refs/pull/$num/head|$title|$num")
  done < <(jq -r --argjson max "$MAX" \
    '[.card.pulls[] | select(.fork != true)] | sort_by(.updated) | reverse | .[:$max][] | "\(.number)\t\(.title)"' \
    "$DATA/github.json" 2>/dev/null)
fi

write_index() {
  local keep=()
  for t in "${targets[@]}"; do keep+=("${t%%|*}"); done
  # Drop previews nothing points at any more.
  for f in "$STATE"/*.json; do
    [ -e "$f" ] || continue
    local slug; slug="$(basename "$f" .json)"
    if [[ ! " ${keep[*]} " == *" $slug "* ]]; then
      rm -rf "$f" "$SITE/preview/$slug"
    fi
  done
  local files=()
  for slug in "${keep[@]}"; do [ -s "$STATE/$slug.json" ] && files+=("$STATE/$slug.json"); done
  if [ ${#files[@]} -eq 0 ]; then
    echo '[]' >"$DATA/previews.json.tmp"
  else
    jq -s '.' "${files[@]}" >"$DATA/previews.json.tmp"
  fi
  mv "$DATA/previews.json.tmp" "$DATA/previews.json"
}

entry() { # slug ref label pr sha state message
  jq -n --arg slug "$1" --arg ref "$2" --arg label "$3" --arg pr "$4" --arg sha "$5" --arg state "$6" --arg msg "$7" \
    --arg at "$(date -Is)" \
    '{slug:$slug, ref:$ref, label:$label, pr:(if $pr == "" then null else ($pr|tonumber) end), sha:$sha,
      state:$state, message:$msg, at:$at, path:("preview/" + $slug + "/")}' >"$STATE/$1.json"
  write_index
}

write_index
for t in "${targets[@]}"; do
  IFS='|' read -r slug ref label pr <<<"$t"
  sha="$(sha_of "$ref")"
  [ -n "$sha" ] || continue
  [ "$sha" = "$(jq -r '.sha // ""' "$STATE/$slug.json" 2>/dev/null)" ] && continue

  : >"$LOG"
  exec 3>&1 4>&2 >>"$LOG" 2>&1
  log "Building the $slug preview from ${sha:0:7}"
  entry "$slug" "$ref" "$label" "$pr" "$sha" building "Building from ${sha:0:7}"
  ok=1
  { [ -d "$CO/.git" ] || git clone --quiet "$REPO_URL" "$CO"; } &&
    cd "$CO" &&
    git fetch --quiet origin "+$ref:refs/remotes/preview/$slug" &&
    git checkout --quiet --force --detach "$sha" &&
    git clean --quiet -fdx -e node_modules || ok=0
  if [ $ok = 1 ]; then
    lock="$(sha1sum package-lock.json | cut -d' ' -f1)"
    if [ ! -d node_modules ] || [ "$lock" != "$(cat "$STATE/../preview-lock-hash" 2>/dev/null)" ]; then
      npm ci --no-audit --no-fund --loglevel=error && echo "$lock" >"$STATE/../preview-lock-hash" || ok=0
    fi
  fi
  [ $ok = 1 ] && { nice -n 15 npm run --silent build:ui-gallery || ok=0; }
  if [ $ok = 1 ]; then
    dst="$SITE/preview/$slug"
    rm -rf "$dst.new" "$dst.old"
    cp -a .harness-output/ui-gallery "$dst.new" && { [ ! -e "$dst" ] || mv "$dst" "$dst.old"; } && mv "$dst.new" "$dst" && rm -rf "$dst.old" || ok=0
  fi
  if [ $ok = 1 ]; then
    entry "$slug" "$ref" "$label" "$pr" "$sha" ready "Built from ${sha:0:7}"
    log "Preview $slug ready"
  else
    entry "$slug" "$ref" "$label" "$pr" "$sha" failed "Build of ${sha:0:7} failed; see data/preview-log.txt"
    log "Preview $slug failed"
  fi
  exec 1>&3 2>&4 3>&- 4>&-
done
