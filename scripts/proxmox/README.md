# Helper container on the Proxmox box

One Debian 13 container (`uc-dev`, VLAN 4, next to the test Home Assistant at
192.168.4.55) that does three jobs:

| Job | What it does |
| --- | --- |
| `uc-ha55` service | Watches `ha55-preview` and `main`. When either moves, builds it and copies the card (only) to .55 over Samba. Old files are kept in `/opt/uc-dev/backups` (last 10). |
| GitHub runner `uc-box` | Runs the visual scan for pull requests from this repo's own branches and manual runs, once the repo variable `UC_BOX_RUNNER` is `on`. Fork pull requests stay on GitHub's machines. |
| Claude Code | Optional, for browser tests on the home network. |
| Project home page (`uc-home` + nginx) | `http://192.168.4.130/`: what is on .55, the UI gallery and visual scan rebuilt from `main` after every merge, Free / Pro module list, open pull requests, CI, releases and the box's own health. |

## Setup (inside the container, as root)

```
curl -fsSL https://raw.githubusercontent.com/WJDDesigns/Ultra-Card/main/scripts/proxmox/setup.sh | bash -s base
/opt/uc-dev/tools/scripts/proxmox/setup.sh smb      # Samba add-on login for .55
/opt/uc-dev/tools/scripts/proxmox/setup.sh runner   # token from Settings > Actions > Runners > New self-hosted runner
/opt/uc-dev/tools/scripts/proxmox/setup.sh claude
/opt/uc-dev/tools/scripts/proxmox/setup.sh home     # project home page on port 80
/opt/uc-dev/tools/scripts/proxmox/setup.sh status
```

## Day to day

- Bookmark `http://192.168.4.130/`. It refreshes itself; a merge to `main` shows up in the gallery in a few minutes and in the scan about 15 minutes later. Unmerged work (open pull requests, `ha55-preview`) gets its own preview gallery, listed under Design and UI.

- Test something on .55: push it to `ha55-preview`. It is live about a minute later; refresh the dashboard.
- See what happened: `journalctl -u uc-ha55 -f`, or `/opt/uc-dev/status.json`.
- Roll back: copy the files from the newest folder in `/opt/uc-dev/backups` to `www/community/Ultra-Card` on .55.
- Watch other branches: `systemctl edit uc-ha55` and set `Environment=UC_WATCH_BRANCHES=...` (the last one listed is deployed on first start).

## Project home page

`home-watch.sh` (service `uc-home`) keeps `/opt/uc-dev/site` current and nginx serves it:

| Path | Comes from |
| --- | --- |
| `/` | `scripts/proxmox/home/index.html`, taken from the commit it was built from |
| `/gallery/` | `npm run build:ui-gallery` |
| `/preview/<slug>/` | `home-previews.sh`: the UI gallery built from `ha55-preview` and from each open pull request whose branch is in this repository (newest 6; forks are never built on the box), rebuilt when the branch moves, removed when the pull request closes |
| `/scan/` | `scripts/visual-scan` (4 pages at a time, low priority; `UC_HOME_SCAN_JOBS`) |
| `/previews/` | `docs/previews` (module pictures and the Free / Pro manifest) |
| `/design-system/` | `website/design-system` |
| `/data/*.json` | refreshed every 20 s (box, .55), every 10 min (GitHub, no token needed), per build (`build.json`, `gallery.json`, `scan.json`, `build-log.txt`) |

To add a view (editor panels, Hub, popups for Free and Pro users), build it in
`home-build.sh`, publish it with `publish <dir> <name>`, and add a card to the home page.
Log: `journalctl -u uc-home -f`. To rebuild now: `rm /opt/uc-dev/home-state/tried`.
