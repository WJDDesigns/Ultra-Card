#!/bin/bash
# Project home page for the helper box (runs as the uc-home systemd service, see
# setup.sh home). nginx serves $UC_HOME/site; this keeps it current:
#
#   every 20 s   site/data/box.json (services, memory, disk), ha55.json and
#                deploys.json (what is on the test Home Assistant at .55)
#   every 10 min site/data/github.json (open pull requests, releases, CI runs)
#   when main moves  home-build.sh: UI gallery, visual scan, module previews,
#                design system, and this page itself, all from that commit
#   every 2 min  home-previews.sh: a UI gallery for ha55-preview and for each open
#                pull request from this repository, when its branch has moved
#
# Log: journalctl -u uc-home. Build log: site/data/build-log.txt.

set -uo pipefail

UC_HOME="${UC_HOME:-/opt/uc-dev}"
REPO_URL="${UC_REPO_URL:-https://github.com/WJDDesigns/Ultra-Card.git}"
HERE="$(cd "$(dirname "$0")" && pwd)"
SITE="$UC_HOME/site"
DATA="$SITE/data"
STATE="$UC_HOME/home-state"
GH_API=https://api.github.com/repos

log() { echo "[$(date '+%F %T')] $*"; }
mkdir -p "$DATA" "$STATE"
# First start: show the page even before the first build has finished.
[ -f "$SITE/index.html" ] || cp "$HERE/home/index.html" "$SITE/index.html"

put() { # file  (stdin -> file, only when the command succeeded and wrote JSON)
  local tmp="$1.tmp"
  cat >"$tmp" && [ -s "$tmp" ] && jq -e . "$tmp" >/dev/null 2>&1 && mv "$tmp" "$1" || rm -f "$tmp"
}

unit_state() {
  local u
  u="$(systemctl list-units --all --plain --no-legend "$1" 2>/dev/null | awk '{print $1; exit}')"
  if [ -n "$u" ]; then systemctl is-active "$u" 2>/dev/null; true; else echo "not installed"; fi
}

box_json() {
  local claude=inactive
  command -v claude >/dev/null || claude="not installed"
  tmux has-session -t claude 2>/dev/null && claude=active
  jq -n \
    --arg at "$(date -Is)" \
    --arg ha55 "$(unit_state uc-ha55.service)" \
    --arg home active \
    --arg web "$(unit_state nginx.service)" \
    --arg runner "$(unit_state 'actions.runner.*')" \
    --arg claude "$claude" \
    --arg up "$(uptime -p 2>/dev/null)" \
    --arg load "$(cut -d' ' -f1-3 /proc/loadavg)" \
    --arg cpus "$(nproc)" \
    --argjson mem "$(free -b | awk '/^Mem:/{printf "{\"total\":%d,\"used\":%d}", $2, $3}')" \
    --argjson disk "$(df -B1 / | awk 'NR==2{printf "{\"total\":%d,\"used\":%d}", $2, $3}')" \
    '{at:$at, services:{"Auto-deploy to .55":$ha55, "Home page builder":$home, "Web server":$web,
      "GitHub runner (visual scan)":$runner, "Claude Code remote control":$claude},
      uptime:$up, load:$load, cpus:($cpus|tonumber), mem:$mem, disk:$disk}' | put "$DATA/box.json"
}

ha55_json() {
  [ -s "$UC_HOME/status.json" ] && jq . "$UC_HOME/status.json" 2>/dev/null | put "$DATA/ha55.json"
  [ -s "$UC_HOME/deploys.jsonl" ] && tail -n 25 "$UC_HOME/deploys.jsonl" | jq -s 'reverse' 2>/dev/null | put "$DATA/deploys.json"
}

gh_get() {
  curl -fsS --max-time 20 -H 'Accept: application/vnd.github+json' -H 'User-Agent: uc-dev-home' "$GH_API/$1"
}

github_json() {
  local ucp ccp ucr ccr runs
  pulls='[.[] | {number, title, url:.html_url, draft, author:.user.login, branch:.head.ref, updated:.updated_at,
    fork:(.head.repo.full_name != .base.repo.full_name)}]'
  rels='[.[] | {tag:.tag_name, name, pre:.prerelease, at:.published_at, url:.html_url}]'
  ucp="$(gh_get 'WJDDesigns/Ultra-Card/pulls?state=open&per_page=50' | jq -c "$pulls")" || return 1
  ccp="$(gh_get 'WJDDesigns/ultra-card-connect/pulls?state=open&per_page=50' | jq -c "$pulls")" || return 1
  ucr="$(gh_get 'WJDDesigns/Ultra-Card/releases?per_page=6' | jq -c "$rels")" || return 1
  ccr="$(gh_get 'WJDDesigns/ultra-card-connect/releases?per_page=4' | jq -c "$rels")" || return 1
  runs="$(gh_get 'WJDDesigns/Ultra-Card/actions/runs?per_page=15' |
    jq -c '[.workflow_runs[] | {name, title:.display_title, status, conclusion, branch:.head_branch, event, url:.html_url, at:.updated_at}]')" || return 1
  jq -n --arg at "$(date -Is)" --argjson ucp "$ucp" --argjson ccp "$ccp" --argjson ucr "$ucr" --argjson ccr "$ccr" --argjson runs "$runs" \
    '{at:$at, card:{pulls:$ucp, releases:$ucr, runs:$runs}, connect:{pulls:$ccp, releases:$ccr}}' | put "$DATA/github.json"
}

# A build cut short by a restart never wrote "built": try that commit again.
[ "$(cat "$STATE/tried" 2>/dev/null)" = "$(cat "$STATE/built" 2>/dev/null)" ] || rm -f "$STATE/tried"

log "Home page at http://$(hostname -I 2>/dev/null | awk '{print $1}')/ ; building from main when it moves"
build_pid=""
preview_pid=""
i=0
while true; do
  box_json
  ha55_json
  (( i % 30 == 0 )) && { github_json || log "GitHub refresh failed; keeping the last copy"; }
  if (( i % 3 == 0 )) && { [ -z "$build_pid" ] || ! kill -0 "$build_pid" 2>/dev/null; }; then
    build_pid=""
    sha="$(git ls-remote "$REPO_URL" refs/heads/main 2>/dev/null | cut -f1)"
    if [ -n "$sha" ] && [ "$sha" != "$(cat "$STATE/tried" 2>/dev/null)" ]; then
      echo "$sha" >"$STATE/tried"
      log "main is at ${sha:0:7}, building the home page"
      "$HERE/home-build.sh" "$sha" &
      build_pid=$!
    fi
  fi
  # Unmerged work gets its own galleries, alongside main's build (its own checkout,
  # niced): main moves after nearly every merge, so waiting for a quiet moment
  # left the previews never built.
  if (( i % 6 == 3 )) && { [ -z "$preview_pid" ] || ! kill -0 "$preview_pid" 2>/dev/null; }; then
    "$HERE/home-previews.sh" &
    preview_pid=$!
  fi
  i=$((i + 1))
  sleep 20
done
