# Studio polish loop

A repeatable round that an agent (or a person) runs to make UC Studio better
every time and never make the same mistake twice. The goal: the best Home
Assistant dashboard editor, polished, stable, smart, advanced but simple, and
easy on desktop, tablet and phone.

## One round

1. **Use**: `run.mjs` drives the real Studio in Chromium on five screen sizes
   (`devices.mjs`: desktop, laptop, tablet landscape and portrait with touch,
   phone with touch) through the user tasks in `journeys.mjs`.
2. **Check**: after every step `checks.cjs` looks for problems a person would
   call broken (console errors, menus off screen, controls cut off, covered or
   too small for a finger, no label, sideways scrolling, tiny or cut text,
   panels that open empty, tasks that can't be done). Every step leaves a
   picture in the output folder.
3. **Look**: the agent goes through the pictures like a picky user and writes
   down what feels clumsy, ugly, slow or confusing (`catalog.mjs add`). Use the
   app by hand too: the checks only see what they were taught.
4. **Catalog**: `catalog.mjs sync` merges the run into `catalog.json`; new
   problems get an id (SL-001...), ones that are gone are marked fixed, fixed
   ones that come back are reopened and counted as regressions.
5. **Fix** everything that hurts the vision, the look or how it works. New
   features go in the catalog as `--status idea` and wait for Wayne's OK.
6. **Verify** on every size: run the round again (`--journeys` / `--devices`
   to narrow it while fixing, the whole thing at the end).
7. **Learn**: every fixed problem leaves a lesson behind, so the next round
   fails if it comes back:
   - a check: add a bad and a good example to `lessons.cjs`, change
     `checks.cjs` until `node run.mjs --self-test` passes;
   - or a task: add a step to `journeys.mjs` that would have caught it.
   Write which one in the catalog (`catalog.mjs set SL-012 --status fixed --fix "..." --lesson "..."`).
8. **Report**: `catalog.mjs round N --note "..."`, then `report.mjs` builds the
   dashboard with the charts (`.harness-output/studio-loop/report/index.html`).
   Send Wayne what came up, what was fixed and the ideas waiting for approval.

## Commands

```
node scripts/studio-loop/run.mjs --self-test
node scripts/studio-loop/run.mjs --out .harness-output/studio-loop/roundN
node scripts/studio-loop/run.mjs --devices phone --journeys add-module     # while fixing
node scripts/studio-loop/catalog.mjs sync .harness-output/studio-loop/roundN/findings.json --round N
node scripts/studio-loop/catalog.mjs add --round N --title "..." --type ux --severity medium --area layers --devices phone
node scripts/studio-loop/catalog.mjs set SL-012 --status fixed --round N --fix "..." --lesson "..."
node scripts/studio-loop/catalog.mjs round N --note "..."
node scripts/studio-loop/report.mjs
```

## The test Home Assistant (cloud rig)

`rig/` sets up a throwaway Home Assistant with the demo integration, the card,
Connect (set up without an account) and a "Loop Test" dashboard with a
Sections page, a Masonry page with a gradient and a FreeSpace page:

```
bash scripts/studio-loop/rig/start.sh        # first time: installs HA into /tmp/ha (a few minutes)
python3 scripts/studio-loop/rig/onboard.py   # once per HA: makes the user, writes /tmp/loop/tokens.json
/tmp/ha/venv/bin/python scripts/studio-loop/rig/add_connect.py   # once: adds Connect without an account
/tmp/ha/venv/bin/python scripts/studio-loop/rig/setup_dash.py   # before every round: resets the dashboard
bash scripts/studio-loop/rig/deploy.sh       # after every build: copies card + panel into the rig
```

Never point the runner at Wayne's own Home Assistant: the publish task writes
to the dashboard.

## Rules learned so far

- The runner blocks service workers: a fresh browser lets HA's worker reload
  the page mid-task.
- On phones the right panel is a sheet behind the bottom bar's Page/Settings
  button, and closed flyouts and sheets stay in the page off screen; checks
  skip anything `.closed`, `inert` or `aria-hidden`.
- Grouped findings: many small controls or tiny texts in one part of Studio
  are one job, so the catalog keeps one item per check and area.
