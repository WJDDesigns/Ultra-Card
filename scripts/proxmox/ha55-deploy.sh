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
