# Visual scan

Renders every module in a real `<ultra-card>` (demo data, phone width, every
built-in theme, every style, light and dark) and looks for what a person would
call broken. Nothing is sent anywhere and no Home Assistant is needed.

```
npm run scan:visual                                  # build, then scan everything (about 8 minutes)
node scripts/visual-scan/run.cjs --quick             # default styles in Liquid Glass (about 30 seconds)
node scripts/visual-scan/run.cjs --modules button    # one module, every theme
node scripts/visual-scan/run.cjs --css fix.css       # would this CSS fix it?
```

The report, with pictures, is `.harness-output/visual-scan/index.html`.

## What it checks

| Check | Finds |
| --- | --- |
| `cut-off-shape` | icons, badges, rings, glows and tilted or rounded boxes trimmed by a parent |
| `cut-off-text` | letters or a text glow trimmed by an edge or a rounded corner |
| `corner-mismatch` | inner corners that don't follow the card: `max(card radius - gap, half the card radius)` |
| `ghost-box` | a box with no background that still blurs a visible strip |
| `uneven-gaps` | gaps that differ within one list or row |
| `lopsided-space` | much more empty space above the content than below, or the reverse |
| `mixed-alignment` | a wrapped name centred while its neighbours are on the left |
| `text-overlap` | text on top of other text |
| `text-shortened` | text that ends in "..." |
| `wording` | raw values, untranslated keys, entity ids, repeated words, common misspellings (also in `en.json`) |
| `missing-icon` | icon names that don't exist, pictures that don't load |
| `hard-to-read` | text too faint against the pixels really behind it (listed, but never fails a run: demo values shift it slightly) |

## How it grows

By itself:

- New modules, themes and styles are scanned as soon as they exist. They are read
  from the module registry, the theme list and `src/types.ts`.
- `known.json` lists what was already there, so a run fails only on something new.
  `--update` drops entries that are fixed, and from then on they count as new if
  they come back.

With a lesson, when someone spots something it missed:

1. Add a small copy of the defect to `examples.js` (`bad: true`), plus a look-alike
   that is fine (`bad: false`).
2. Change or add a check in `checks.js` until `node scripts/visual-scan/run.cjs --self-test`
   passes. Every scan starts with this test and stops if a lesson has been forgotten.
3. Run a full scan. The new check usually finds the same mistake in other modules.

When it flags something that is meant to be that way:

```
node scripts/visual-scan/run.cjs --ignore "<key from the report>" --why "<reason>"
```

Don't use `--baseline` to silence a new finding: it records everything as known.

## Limits

It measures geometry, colours and text. It can't tell whether something looks
good, and it sees demo data in one screen width (`--width` changes it). It doesn't
open popups, hover, or press buttons.
