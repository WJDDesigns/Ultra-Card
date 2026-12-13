#!/bin/bash
# Set up the Ultra Card helper container (Debian 13 LXC on the Proxmox box).
# Run as root inside the container:
#
#   setup.sh base      packages, Node, Playwright Chromium, the .55 auto-deploy service
#   setup.sh smb       save the Samba login for .55 (asks; nothing is echoed)
#   setup.sh runner    register the GitHub Actions runner for the visual scan (asks for a token)
#   setup.sh claude    install Claude Code for the `uc` user
#   setup.sh home      project home page on port 80 (gallery, scan, .55, PRs, box)
#   setup.sh update    pull the latest scripts and restart the service
#   setup.sh status    show what is running
#
# Everything lives in /opt/uc-dev and runs as the unprivileged user `uc`.

set -euo pipefail

UC_HOME=/opt/uc-dev
UC_USER=uc
TOOLS="$UC_HOME/tools"
REPO_URL=https://github.com/WJDDesigns/Ultra-Card.git
TOOLS_REF="${UC_TOOLS_REF:-main}"
CRED=/etc/uc-dev/ha55-smb.cred
PW_PATH="$UC_HOME/ms-playwright"
RUNNER="$UC_HOME/runner"

[ "$(id -u)" = 0 ] || { echo "Run as root" >&2; exit 1; }
as_uc() { (cd "/home/$UC_USER" && runuser -u "$UC_USER" -- env HOME="/home/$UC_USER" PLAYWRIGHT_BROWSERS_PATH="$PW_PATH" "$@"); }

base() {
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -q
  apt-get install -y -q ca-certificates curl git jq smbclient rsync unzip tmux gnupg
  if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 24 ]; then
    curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
    apt-get install -y -q nodejs
  fi
  id "$UC_USER" >/dev/null 2>&1 || useradd -m -s /bin/bash "$UC_USER"
  mkdir -p "$UC_HOME" /etc/uc-dev
  chown "$UC_USER:$UC_USER" "$UC_HOME"
  chown root:"$UC_USER" /etc/uc-dev && chmod 750 /etc/uc-dev

  if [ -d "$TOOLS/.git" ]; then
    as_uc git -C "$TOOLS" fetch -q origin "$TOOLS_REF"
    as_uc git -C "$TOOLS" checkout -q --force FETCH_HEAD
  else
    as_uc git clone -q "$REPO_URL" "$TOOLS"
    as_uc git -C "$TOOLS" fetch -q origin "$TOOLS_REF"
    as_uc git -C "$TOOLS" checkout -q --force FETCH_HEAD
  fi

  # Chromium for the visual scan and browser tests, same Playwright as the repo.
  pw="$(node -p "require('$TOOLS/package.json').devDependencies.playwright")"
  npx -y "playwright@$pw" install-deps chromium
  mkdir -p "$PW_PATH" && chown "$UC_USER:$UC_USER" "$PW_PATH"
  as_uc npx -y "playwright@$pw" install chromium

  cat >/etc/systemd/system/uc-ha55.service <<EOF
[Unit]
Description=Ultra Card auto-deploy to test Home Assistant 192.168.4.55
After=network-online.target
Wants=network-online.target

[Service]
User=$UC_USER
Environment=UC_HOME=$UC_HOME
Environment=UC_SMB_CRED=$CRED
Environment=NODE_OPTIONS=--max-old-space-size=3072
ExecStart=$TOOLS/scripts/proxmox/ha55-watch.sh
Restart=always
RestartSec=30

[Install]
WantedBy=multi-user.target
EOF
  systemctl daemon-reload
  if [ -r "$CRED" ]; then
    systemctl enable --now uc-ha55
  else
    systemctl enable uc-ha55
    echo
    echo "Base setup done. Next: setup.sh smb (the auto-deploy starts after that)."
  fi
}

smb() {
  read -r -p "Samba add-on username on .55 [homeassistant]: " user
  user="${user:-homeassistant}"
  read -r -s -p "Samba add-on password: " pass; echo
  umask 027
  printf 'username=%s\npassword=%s\n' "$user" "$pass" >"$CRED"
  chown root:"$UC_USER" "$CRED"; chmod 640 "$CRED"
  unset pass
  if smbclient //192.168.4.55/config -A "$CRED" -m SMB3 -c 'cd www/community/Ultra-Card; ls ultra-card.js' >/dev/null 2>&1; then
    echo "Login works and the Ultra-Card folder is there."
    systemctl enable --now uc-ha55 && systemctl restart uc-ha55
    echo "Auto-deploy is running: journalctl -u uc-ha55 -f"
  else
    echo "Could not reach www/community/Ultra-Card with that login. Run setup.sh smb again." >&2
    exit 1
  fi
}

runner() {
  read -r -s -p "Runner token from GitHub (Settings > Actions > Runners > New): " token; echo
  [ -n "$token" ] || { echo "No token" >&2; exit 1; }
  if [ ! -x "$RUNNER/config.sh" ]; then
    ver="$(curl -fsSL https://api.github.com/repos/actions/runner/releases/latest | jq -r .tag_name | sed 's/^v//')"
    mkdir -p "$RUNNER"
    curl -fsSL "https://github.com/actions/runner/releases/download/v$ver/actions-runner-linux-x64-$ver.tar.gz" | tar xz -C "$RUNNER"
    chown -R "$UC_USER:$UC_USER" "$RUNNER"
    "$RUNNER/bin/installdependencies.sh" >/dev/null
  fi
  as_uc bash -c "cd '$RUNNER' && ./config.sh --unattended --replace \
    --url https://github.com/WJDDesigns/Ultra-Card --token '$token' \
    --name uc-box --labels uc-box --work _work"
  unset token
  printf 'PLAYWRIGHT_BROWSERS_PATH=%s\nNODE_OPTIONS=--max-old-space-size=4096\n' "$PW_PATH" >"$RUNNER/.env"
  chown "$UC_USER:$UC_USER" "$RUNNER/.env"
  (cd "$RUNNER" && ./svc.sh install "$UC_USER" && ./svc.sh start)
}

claude_code() {
  npm install -g @anthropic-ai/claude-code
  [ -d "/home/$UC_USER/Ultra-Card/.git" ] || as_uc git clone -q "$REPO_URL" "/home/$UC_USER/Ultra-Card"
  echo
  echo "Claude Code installed. To sign in and start it:"
  echo "  su - $UC_USER"
  echo "  tmux new -s claude        (keeps it running after you close the shell)"
  echo "  cd ~/Ultra-Card && claude  (sign in, then /exit)"
  echo "  claude remote-control"
}

home() {
  export DEBIAN_FRONTEND=noninteractive
  apt-get install -y -q nginx jq
  mkdir -p "$UC_HOME/site/data"
  chown -R "$UC_USER:$UC_USER" "$UC_HOME/site"
  cat >/etc/nginx/sites-available/uc-home <<EOF
# Ultra Card project home page (scripts/proxmox/home-watch.sh). Home network only.
server {
  listen 80 default_server;
  listen [::]:80 default_server;
  server_name _;
  root $UC_HOME/site;
  index index.html;
  charset utf-8;
  gzip on;
  gzip_types text/css application/javascript application/json text/plain image/svg+xml;
  location ~ /\. { deny all; }
  location /data/ { add_header Cache-Control "no-store"; }
  location = /index.html { add_header Cache-Control "no-cache"; }
  location / { try_files \$uri \$uri/ =404; }
}
EOF
  ln -sf ../sites-available/uc-home /etc/nginx/sites-enabled/uc-home
  rm -f /etc/nginx/sites-enabled/default
  nginx -t
  systemctl enable --now nginx
  systemctl reload nginx

  cat >/etc/systemd/system/uc-home.service <<EOF
[Unit]
Description=Ultra Card project home page builder
After=network-online.target
Wants=network-online.target

[Service]
User=$UC_USER
Environment=UC_HOME=$UC_HOME
Environment=PLAYWRIGHT_BROWSERS_PATH=$PW_PATH
Environment=NODE_OPTIONS=--max-old-space-size=3072
ExecStart=$TOOLS/scripts/proxmox/home-watch.sh
Restart=always
RestartSec=30

[Install]
WantedBy=multi-user.target
EOF
  systemctl daemon-reload
  systemctl enable uc-home
  systemctl restart uc-home
  echo
  echo "Home page: http://$(hostname -I | awk '{print $1}')/"
  echo "The first build (gallery, then visual scan) takes about 20 minutes; the page fills in as it goes."
}

update() {
  as_uc git -C "$TOOLS" fetch -q origin "$TOOLS_REF"
  as_uc git -C "$TOOLS" checkout -q --force FETCH_HEAD
  systemctl restart uc-ha55
  if systemctl is-enabled uc-home >/dev/null 2>&1; then systemctl restart uc-home; fi
  echo "Scripts at $(git -C "$TOOLS" log -1 --format='%h %s')"
}

status() {
  echo "Scripts: $(git -C "$TOOLS" log -1 --format='%h %s' 2>/dev/null || echo missing)"
  echo "Auto-deploy: $(systemctl is-active uc-ha55 2>/dev/null)  $(cat "$UC_HOME/status.json" 2>/dev/null)"
  if systemctl is-enabled uc-home >/dev/null 2>&1; then
    echo "Home page: $(systemctl is-active uc-home)  http://$(hostname -I | awk '{print $1}')/  $(jq -c '{state,message}' "$UC_HOME/site/data/build.json" 2>/dev/null)"
  fi
  if [ -d "$RUNNER" ]; then
    echo "Runner: $(cd "$RUNNER" && ./svc.sh status 2>/dev/null | grep -m1 -o 'active ([a-z]*)' || echo 'not installed')"
  fi
  echo "Claude Code: $(command -v claude >/dev/null && claude --version 2>/dev/null || echo 'not installed')"
  free -h | head -2
  df -h / | tail -1
}

case "${1:-base}" in
  base) base ;;
  smb) smb ;;
  runner) runner ;;
  claude) claude_code ;;
  update) update ;;
  home) home ;;
  status) status ;;
  *) sed -n '2,14p' "$0"; exit 1 ;;
esac
