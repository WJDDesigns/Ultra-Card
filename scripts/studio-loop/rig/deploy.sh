#!/usr/bin/env bash
# Copy the built card (dist/) and the Hub + Studio panel into the loop's Home Assistant.
set -e
REPO=$(cd "$(dirname "$0")/../../.." && pwd)
CFG=/tmp/ha/cfg
mkdir -p $CFG/www/community/Ultra-Card
cp "$REPO"/dist/*.js $CFG/www/community/Ultra-Card/
cp -r "$REPO"/dist/assets $CFG/www/community/Ultra-Card/ 2>/dev/null || true
cd "$REPO" && INTEGRATION_WWW_PATH=$CFG/custom_components/ultra_card_pro_cloud/www node scripts/sync-panel-to-integration.js | tail -1
