# Helper container on the Proxmox box

One Debian 13 container (`uc-dev`, VLAN 4, next to the test Home Assistant at
192.168.4.55) that does three jobs:

| Job | What it does |
| --- | --- |
| `uc-ha55` service | Watches `ha55-preview` and `main`. When either moves, builds it and copies the card (only) to .55 over Samba. Old files are kept in `/opt/uc-dev/backups` (last 10). |
| GitHub runner `uc-box` | Runs the visual scan for pull requests from this repo's own branches and manual runs, once the repo variable `UC_BOX_RUNNER` is `on`. Fork pull requests stay on GitHub's machines. |
| Claude Code | Optional, for browser tests on the home network. |

## Setup (inside the container, as root)

```
curl -fsSL https://raw.githubusercontent.com/WJDDesigns/Ultra-Card/main/scripts/proxmox/setup.sh | bash -s base
/opt/uc-dev/tools/scripts/proxmox/setup.sh smb      # Samba add-on login for .55
/opt/uc-dev/tools/scripts/proxmox/setup.sh runner   # token from Settings > Actions > Runners > New self-hosted runner
/opt/uc-dev/tools/scripts/proxmox/setup.sh claude
/opt/uc-dev/tools/scripts/proxmox/setup.sh status
```

## Day to day

- Test something on .55: push it to `ha55-preview`. It is live about a minute later; refresh the dashboard.
- See what happened: `journalctl -u uc-ha55 -f`, or `/opt/uc-dev/status.json`.
- Roll back: copy the files from the newest folder in `/opt/uc-dev/backups` to `www/community/Ultra-Card` on .55.
- Watch other branches: `systemctl edit uc-ha55` and set `Environment=UC_WATCH_BRANCHES=...` (the last one listed is deployed on first start).
