#!/usr/bin/env bash
# Throwaway Home Assistant for the Studio loop, in /tmp/ha (port 8123).
set -e
HA=/tmp/ha
REPO=$(cd "$(dirname "$0")/../../.." && pwd)
CONNECT=${CONNECT:-$REPO/../ultra-card-connect}
mkdir -p $HA/cfg/custom_components $HA/cfg/www/community/Ultra-Card /tmp/loop
if [ ! -x $HA/venv/bin/hass ]; then
  uv venv -q -p 3.13 $HA/venv
  VIRTUAL_ENV=$HA/venv uv pip install -q homeassistant numpy pymicro-vad pyspeex-noise
fi
cat > $HA/cfg/configuration.yaml <<'YAML'
default_config:
frontend:
http:
lovelace:
  mode: storage
demo:
ultra_card_pro_cloud:
YAML
rm -rf $HA/cfg/custom_components/ultra_card_pro_cloud
cp -r "$CONNECT/custom_components/ultra_card_pro_cloud" $HA/cfg/custom_components/
bash "$(dirname "$0")/deploy.sh"
cd $HA && setsid nohup venv/bin/hass -c cfg > hass.log 2>&1 < /dev/null &
for i in $(seq 1 60); do curl -s -o /dev/null localhost:8123/api/onboarding && break; sleep 5; done
echo "HA is up on http://localhost:8123"
