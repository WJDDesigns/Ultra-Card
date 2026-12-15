#!/bin/bash
# Copy a built Ultra Card (dist/) to the test Home Assistant at 192.168.4.55 over
# its Samba share, card files only. Same rules as deploy.js with
# UC_DEPLOY_CARD_ONLY=1: copy ultra-card*.js + uc-*.js, remove stale uc-* chunks
# and the .js.gz copies HACS leaves behind (HA would serve those instead).
#
#   ha55-deploy.sh /path/to/dist
#
# The current files are saved to $UC_HOME/backups/<time>/ first (last 10 kept).
# The host is fixed on purpose: this never deploys anywhere else.
#
# The sidebar page (UC Studio and the Hub) is not served from that folder: Home
# Assistant loads it from Ultra Card Connect's own www folder. When Connect is
# installed on .55 the same build's panel is copied there too, with the
# panel-assets.json Connect reads at startup. Home Assistant has to be
# restarted once after the panel changes (browsers cache the panel script
# until Connect hands out a new address for it). UC_DEPLOY_PANEL=0 skips this.

set -euo pipefail

HOST="192.168.4.55"
SHARE="//$HOST/config"
DIR="www/community/Ultra-Card"
UC_HOME="${UC_HOME:-/opt/uc-dev}"
CRED="${UC_SMB_CRED:-/etc/uc-dev/ha55-smb.cred}"
DIST="${1:?usage: ha55-deploy.sh /path/to/dist}"

[ -f "$DIST/ultra-card.js" ] || { echo "No ultra-card.js in $DIST" >&2; exit 1; }
[ -r "$CRED" ] || { echo "No Samba login at $CRED (run: setup.sh smb)" >&2; exit 1; }

# smbclient reports every transfer on stderr; keep only real errors.
smb() {
  smbclient "$SHARE" -A "$CRED" -m SMB3 -c "$1" 2> >(grep -Ev '^(putting|getting) file ' >&2)
}

# Files we manage, from the build.
mapfile -t WANTED < <(cd "$DIST" && ls -1 | grep -E '^(ultra-card(-panel)?\.js(\.LICENSE\.txt)?|uc-.*\.js(\.LICENSE\.txt)?)$')
[ "${#WANTED[@]}" -gt 0 ] || { echo "Nothing to deploy in $DIST" >&2; exit 1; }

# What is on .55 now.
mapfile -t REMOTE < <(smb "cd $DIR; ls" 2>/dev/null |
  awk '$1 !~ /^\.\.?$/ && NF >= 2 && $2 ~ /^[ADHNRS]+$/ {print $1}')

# Back up the managed files that are there now.
stamp="$(date +%Y%m%d-%H%M%S)"
bak="$UC_HOME/backups/$stamp"
mkdir -p "$bak"
smb "cd $DIR; lcd $bak; prompt off; mget ultra-card*.js; mget uc-*.js" >/dev/null 2>&1 || true
ls -1dt "$UC_HOME"/backups/*/ 2>/dev/null | tail -n +11 | xargs -r rm -rf

# Upload in one session.
cmd="cd $DIR; lcd $DIST; prompt off"
for f in "${WANTED[@]}"; do cmd="$cmd; put \"$f\""; done
smb "$cmd" >/dev/null

# Remove stale managed files and HACS .gz copies.
declare -A want=()
for f in "${WANTED[@]}"; do want["$f"]=1; done
del="cd $DIR"
n=0
for f in "${REMOTE[@]}"; do
  case "$f" in
    ultra-card*.js.gz|uc-*.js.gz) ;;
    ultra-card.js|ultra-card.js.LICENSE.txt|ultra-card-panel.js|ultra-card-panel.js.LICENSE.txt|uc-*.js|uc-*.js.LICENSE.txt)
      [ -n "${want[$f]:-}" ] && continue ;;
    *) continue ;;
  esac
  del="$del; del \"$f\""
  n=$((n + 1))
done
[ "$n" -gt 0 ] && smb "$del" >/dev/null

echo "Deployed ${#WANTED[@]} files to $HOST (removed $n stale), backup in $bak"

# ── Sidebar page into Ultra Card Connect ────────────────────────────────────
PANEL_DIR="custom_components/ultra_card_pro_cloud/www"
SYNC="$(dirname "$DIST")/scripts/sync-panel-to-integration.js"
[ "${UC_DEPLOY_PANEL:-1}" = "1" ] || exit 0
[ -f "$DIST/ultra-card-panel.js" ] && [ -f "$SYNC" ] || exit 0
if ! smb "cd $PANEL_DIR; ls ultra-card-panel.js" 2>/dev/null | grep -q 'ultra-card-panel.js'; then
  echo "Ultra Card Connect is not on $HOST: sidebar page not deployed"
  exit 0
fi

stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
INTEGRATION_WWW_PATH="$stage" node "$SYNC" >/dev/null
mapfile -t PANEL_WANTED < <(cd "$stage" && ls -1 | grep -E '^(ultra-card-panel\.js(\.LICENSE\.txt)?|uc-.*\.js(\.LICENSE\.txt)?|panel-assets\.json)$')
[ "${#PANEL_WANTED[@]}" -gt 1 ] || { echo "Panel staging came out empty" >&2; exit 1; }

mapfile -t PANEL_REMOTE < <(smb "cd $PANEL_DIR; ls" 2>/dev/null |
  awk '$1 !~ /^\.\.?$/ && NF >= 2 && $2 ~ /^[ADHNRS]+$/ {print $1}')

# Skip the upload (and the restart it would need) when nothing changed.
old_manifest="$(mktemp)"
smb "cd $PANEL_DIR; get panel-assets.json $old_manifest" >/dev/null 2>&1 || true
panel_sha() { grep -o '"ultra-card-panel.js": *"[0-9a-f]*"' "$1" 2>/dev/null | head -1; }
if [ -n "$(panel_sha "$stage/panel-assets.json")" ] &&
  [ "$(panel_sha "$stage/panel-assets.json")" = "$(panel_sha "$old_manifest")" ]; then
  rm -f "$old_manifest"
  echo "Sidebar page on $HOST is already this build"
  exit 0
fi
rm -f "$old_manifest"

mkdir -p "$bak/connect-www"
smb "cd $PANEL_DIR; lcd $bak/connect-www; prompt off; mget ultra-card-panel.js*; mget uc-*.js; mget panel-assets.json" >/dev/null 2>&1 || true

cmd="cd $PANEL_DIR; lcd $stage; prompt off"
for f in "${PANEL_WANTED[@]}"; do cmd="$cmd; put \"$f\""; done
smb "$cmd" >/dev/null

declare -A pwant=()
for f in "${PANEL_WANTED[@]}"; do pwant["$f"]=1; done
del="cd $PANEL_DIR"
pn=0
for f in "${PANEL_REMOTE[@]}"; do
  case "$f" in
    uc-*.js.gz|ultra-card-panel.js.gz) ;;
    uc-*.js|uc-*.js.LICENSE.txt) [ -n "${pwant[$f]:-}" ] && continue ;;
    *) continue ;;
  esac
  del="$del; del \"$f\""
  pn=$((pn + 1))
done
[ "$pn" -gt 0 ] && smb "$del" >/dev/null

echo "Sidebar page: ${#PANEL_WANTED[@]} files to Connect on $HOST (removed $pn stale). Restart Home Assistant on $HOST to load it."
