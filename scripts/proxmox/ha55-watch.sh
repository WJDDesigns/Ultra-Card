#!/bin/bash
# Ultra Card .55 auto-deploy, for the always-on Linux box (runs as a systemd
# service, see setup.sh). Every 15 s it checks the watched branches on GitHub;
# when one moves, it builds that commit in its own clone and copies the card to
# the test Home Assistant at 192.168.4.55 (ha55-deploy.sh). Newest push wins.
#
# Branches: UC_WATCH_BRANCHES (default "ha55-preview main").
# Status:   $UC_HOME/status.json (history in deploys.jsonl), log in `journalctl -u uc-ha55`.

set -u

UC_HOME="${UC_HOME:-/opt/uc-dev}"
REPO_URL="${UC_REPO_URL:-https://github.com/WJDDesigns/Ultra-Card.git}"
BRANCHES="${UC_WATCH_BRANCHES:-ha55-preview main}"
INTERVAL="${UC_WATCH_INTERVAL:-15}"
HERE="$(cd "$(dirname "$0")" && pwd)"
CHECKOUT="$UC_HOME/watch-checkout"
STATE="$UC_HOME/watch-state"

log() { echo "[$(date '+%F %T')] $*"; }

mkdir -p "$STATE"
if [ ! -d "$CHECKOUT/.git" ]; then
  log "Cloning $REPO_URL"
  git clone --quiet "$REPO_URL" "$CHECKOUT" || exit 1
fi

status() { # branch sha result message
  printf '{"branch":"%s","sha":"%s","result":"%s","message":"%s","at":"%s"}\n' \
    "$1" "$2" "$3" "$(echo "$4" | tr -d '"\\' | head -c 200)" "$(date -Is)" >"$UC_HOME/status.json"
  # History for the home page (home-watch.sh); the last 50 builds.
  if [ "$3" != building ]; then
    cat "$UC_HOME/status.json" >>"$UC_HOME/deploys.jsonl"
    tail -n 50 "$UC_HOME/deploys.jsonl" >"$UC_HOME/deploys.jsonl.tmp" && mv "$UC_HOME/deploys.jsonl.tmp" "$UC_HOME/deploys.jsonl"
  fi
}

build_and_deploy() { # branch sha
  local branch="$1" sha="$2" lock
  cd "$CHECKOUT" || return 1
  git fetch --quiet origin "+refs/heads/$branch:refs/remotes/origin/$branch" || return 1
  git checkout --quiet --force --detach "$sha" || return 1
  git clean --quiet -fdx -e node_modules || return 1
  lock="$(sha1sum package-lock.json | cut -d' ' -f1)"
  if [ ! -d node_modules ] || [ "$lock" != "$(cat "$STATE/lock-hash" 2>/dev/null)" ]; then
    log "Installing dependencies"
    npm ci --no-audit --no-fund --loglevel=error || return 1
    echo "$lock" >"$STATE/lock-hash"
  fi
  if ! npm run --silent build >"$UC_HOME/build.log" 2>&1; then
    tail -20 "$UC_HOME/build.log"
    return 1
  fi
  "$HERE/ha55-deploy.sh" "$CHECKOUT/dist"
}

log "Watching [$BRANCHES] every ${INTERVAL}s; deploys go to 192.168.4.55 only"
last_deployed="$(cat "$STATE/deployed" 2>/dev/null)"
# First start: note where every branch is now, then deploy only the last branch
# in the list (main by default) so an old preview never lands on top of it.
if ! ls "$STATE"/seen-* >/dev/null 2>&1; then
  for branch in $BRANCHES; do
    sha="$(git ls-remote "$REPO_URL" "refs/heads/$branch" 2>/dev/null | cut -f1)"
    [ -n "$sha" ] && echo "$sha" >"$STATE/seen-$branch"
  done
  first="${BRANCHES##* }"
  rm -f "$STATE/seen-$first"
fi
while true; do
  for branch in $BRANCHES; do
    sha="$(git ls-remote "$REPO_URL" "refs/heads/$branch" 2>/dev/null | cut -f1)"
    [ -n "$sha" ] || continue
    seen="$(cat "$STATE/seen-$branch" 2>/dev/null)"
    [ "$sha" = "$seen" ] && continue
    echo "$sha" >"$STATE/seen-$branch"
    [ "$sha" = "$last_deployed" ] && continue
    log "$branch moved to ${sha:0:7}, building"
    status "$branch" "$sha" "building" ""
    t0=$(date +%s)
    if out="$(build_and_deploy "$branch" "$sha" 2>&1)"; then
      echo "$out" | tail -3
      last_deployed="$sha"
      echo "$sha" >"$STATE/deployed"
      subject="$(git -C "$CHECKOUT" log -1 --format=%s "$sha" 2>/dev/null)"
      log "Deployed ${sha:0:7} from $branch in $(( $(date +%s) - t0 ))s: $subject"
      status "$branch" "$sha" "deployed" "$subject"
    else
      echo "$out" | tail -20
      log "Build or deploy of ${sha:0:7} failed; waiting for the next push"
      status "$branch" "$sha" "failed" "$(echo "$out" | tail -1)"
    fi
  done
  sleep "$INTERVAL"
done
