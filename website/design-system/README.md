# Ultra Card design system (ultracard.io)

One stylesheet, `ultracard.css`, holds the look of ultracard.io: colours, type,
spacing, shadows, motion and the components the Modules, Template Mode and
Presets pages already use. New pages and redesigns should be built from it so
the site keeps one look.

- `ultracard.css`: tokens (`--ucds-*`) and components (`ucds-*` classes)
- `index.html`: living reference that shows every token and component
- this file: how to use it, and the rules

Nothing on the live site loads this file yet. Existing pages keep their own
inline styles until someone chooses to move them over.

## Where the look comes from

| Source | What it contributes |
|---|---|
| Impreza theme settings | Open Sans, brand purple `#8017A2`, cyan `#21CBE6`, header gradient `160deg #21CBE6 → #8017A2`, hot pink PRO header button `#FF007B` |
| Home page hero (Slider Revolution) | Manrope display type, pink kicker, pink glow pill button |
| Modules / Template Mode / Presets embeds | The dark page system: `#0e1015` background, blue `#29b6f6` → violet `#b44ce0` → pink `#ff2d78` headline gradient, cards, chips, stat tiles, PRO band, modal, toast |

The Pricing, Pro product and FreeSpace embeds drifted to Inter and an indigo
`#6366f1` palette. That is **not** part of the system. Don't copy from those
files; when one of them is next redesigned, move it to `ultracard.css`.

## Using it on a page embed

Page embeds live in `website/*-page-embed.html` and are pulled into WordPress by
the Ultra Card harness. Load the system the same way the Modules page loads its
icon font, with an `@import` at the top of the page's own `<style>`:

```html
<style>
@import url("https://cdn.jsdelivr.net/gh/WJDDesigns/Ultra-Card@main/website/design-system/ultracard.css");
@import url("https://cdn.jsdelivr.net/npm/@mdi/font@7.4.47/css/materialdesignicons.min.css");

/* Theme neutraliser: always scoped to the page id, never bare */
.page-id-NNN .l-section.wpb_row{padding-top:0!important;padding-bottom:0!important}
.page-id-NNN .l-main{background:var(--ucds-bg,#0e1015)}

/* Page-only styles: build them from tokens */
.ucx-hero-art{border-radius:var(--ucds-r-lg);box-shadow:var(--ucds-shadow-tilt)}
</style>

<div class="ucds ucds-bleed">
  <header class="ucds-hero">
    <span class="ucds-pill">Section name</span>
    <h1 class="ucds-display">Big promise. <span class="ucds-grad-text">Gradient payoff.</span></h1>
    <p class="ucds-lead">One or two sentences, dim, centred.</p>
    <div class="ucds-hero-ctas">
      <a class="ucds-btn ucds-btn-primary" href="…">Get Ultra Card free</a>
      <a class="ucds-btn ucds-btn-pro" href="/pricing/">Unlock PRO</a>
    </div>
  </header>

  <section class="ucds-section"><div class="ucds-wrap">
    <span class="ucds-pill">Label</span>
    <h2 class="ucds-h2">Section headline</h2>
    <p class="ucds-lead">Supporting line.</p>
    <div class="ucds-grid">…cards…</div>
  </div></section>

  <div class="ucds-cta-band"><div class="ucds-wrap">…</div></div>
</div>
```

jsDelivr caches `@main` for up to 12 hours. After changing `ultracard.css`,
purge it at `https://purge.jsdelivr.net/gh/WJDDesigns/Ultra-Card@main/website/design-system/ultracard.css`
and then purge the site cache. If a page must never change underneath you, pin
it to a commit (`@<sha>`) instead of `@main`.

If the import ever can't be used (for example a paste into a plain WordPress
block), paste the contents of `ultracard.css` into the page's `<style>` instead.
The classes are the same either way.

Set `--ucds-header-offset` on the `.ucds` wrapper (for example
`style="--ucds-header-offset:96px"`) when the page sits under a transparent
header, so the hero clears it and anchor links land below it.

`ucds-sticky-bar` pins just under the theme's fixed header by reading Impreza's
`--header-sticky-height` (100px desktop, 80px phone). Impreza puts
`overflow:hidden` on `.l-canvas` at phone widths, which stops sticky elements
from sticking, so a page with a sticky bar also needs
`.page-id-NNN .l-canvas{overflow:visible;overflow-x:clip}` (see the Modules
embed). Override the offset with `--ucds-sticky-top` if needed.

## Tokens at a glance

| Group | Tokens |
|---|---|
| Surfaces | `--ucds-bg` `#0e1015`, `--ucds-bg-2` `#14171d`, `--ucds-surface` `#1a1e26`, `--ucds-surface-2` `#20242e`, `--ucds-inset` `#101318`, `--ucds-code-bg` `#0b0d12`, `--ucds-glass` (white 3%) |
| Lines | `--ucds-line` (white 9%), `--ucds-line-strong` (14%), `--ucds-line-ghost` (28%) |
| Text | `--ucds-heading` `#fff`, `--ucds-text` `#eef1f6`, `--ucds-dim` `#9aa3b2`, `--ucds-faint` `#7f8a9b`, `--ucds-placeholder` `#5f6877` |
| Brand | `--ucds-blue` `#29b6f6`, `--ucds-cyan` `#21cbe6`, `--ucds-purple` `#8017a2`, `--ucds-violet` `#b44ce0`, `--ucds-pink` `#ff2d78`, `--ucds-pink-hot` `#ff007b`, `--ucds-gold` `#ffc233`, `--ucds-orange` `#ff9d2d`, `--ucds-green` `#4ade80`, `--ucds-red` `#ff5d73` |
| Gradients | `--ucds-grad-text`, `-brand`, `-action`, `-pro`, `-pro-warm`, `-gold`, `-hero-glow`, `-pro-band`, `-cta-glow` |
| Type | `--ucds-font` (Open Sans), `--ucds-font-display` (Manrope, home hero only), `--ucds-font-mono`; sizes `--ucds-fs-display` clamp(38–68px), `-h2` clamp(26–38px), `-h3` 24, `-h4` 17, `-lead` 17, `-body` 16, `-small` 13.5, `-label` 12.5, `-micro` 10.5 |
| Shape | `--ucds-r-sm` 10, `--ucds-r` 12 (buttons), `--ucds-r-lg` 14 (cards), `--ucds-r-xl` 20 (modals), `--ucds-r-pill` |
| Depth | `--ucds-shadow-float`, `-hover`, `-tilt`, `-modal`, `--ucds-glow-blue`, `--ucds-glow-pink` |
| Layout | `--ucds-wrap` 1240, `--ucds-wrap-narrow` 820, `--ucds-gutter` 24, `--ucds-section-y` 64, `--ucds-hero-top` 84, spacing `--ucds-space-1…8` (4, 8, 12, 16, 20, 28, 36, 56) |
| Motion | `--ucds-fast` .15s, `--ucds-base` .18s, `--ucds-ease-pop`, `--ucds-lift` (−2px), `--ucds-lift-card` (−4px) |

## Components

| Need | Classes |
|---|---|
| Page wrapper | `ucds ucds-bleed` |
| Width | `ucds-wrap`, `ucds-wrap-narrow` |
| Sections | `ucds-hero`, `ucds-section`, `ucds-section-alt`, `ucds-pro-band`, `ucds-cta-band`, `ucds-sticky-bar` |
| Grids | `ucds-grid` (auto cards), `ucds-grid-2`, `ucds-grid-3`, `ucds-row`, `ucds-stack` |
| Headings | `ucds-display`, `ucds-h2`, `ucds-h3`, `ucds-h4`, `ucds-grad-text`, `ucds-lead`, `ucds-label`, `ucds-muted`, `ucds-small`, `ucds-prose` |
| Buttons | `ucds-btn` + `ucds-btn-primary` / `-pro` / `-ghost` / `-gold`, sizes `-sm` / `-lg` / `-block`, home-only `-hero` |
| Labels | `ucds-pill` (+ `-free`, `-pro`, `-live`), `ucds-badge` (+ `-free`, `-pro`, `-live`), `ucds-tag` |
| Filters | `ucds-chip` (`.is-active`), `ucds-seg` + `ucds-seg-btn` (`.is-active`, `.is-pro`) |
| Numbers | `ucds-stats` + `ucds-stat` (+ `-blue`, `-pro`, `-live`) |
| Cards | `ucds-card` (+ `-link`, `-pro`, `-quiet`, `-pad`), `ucds-card-media`, `-body`, `-title`, `-text`, `-foot`, `-action`, `ucds-icon-tile` |
| Lists | `ucds-steps` + `ucds-step`, `ucds-checks` (`.is-pro`) |
| Forms | `ucds-search`, `ucds-input`, `ucds-field` |
| Content | `ucds-code`, `ucds-code-box`, `ucds-table`, `ucds-faq`, `ucds-note` (`.is-pro`, `.is-warn`), `ucds-link` |
| Overlays | `ucds-modal` + `-backdrop` / `-card` / `-body` / `-x`, `ucds-toast` |
| Motion | `ucds-float`, `ucds-reveal` (+ `.is-in`) |

Open `index.html` to see each one rendered.

## Rules

Do:
- Wrap every page in `.ucds .ucds-bleed` and style with `ucds-*` classes and `--ucds-*` tokens.
- Keep one gradient word or phrase per hero headline (`ucds-grad-text`).
- Use blue for free and primary actions, pink for PRO actions, gold for PRO labels and highlights.
- Use green only for things that are live or succeeded.
- Use Open Sans everywhere. Manrope belongs to the home page hero only.
- Keep at most one primary and one ghost (or PRO) button in a group.
- Give page-specific classes their own short prefix (for example `ucx-`) and build them from tokens.
- Respect `prefers-reduced-motion` for any new animation.

Don't:
- Hard-code a colour, radius or shadow that a token already covers. If something new is needed, add a token here first.
- Use Inter or the indigo `#6366f1` palette.
- Put light panels inside a dark page.
- Write bare Impreza selectors (`.l-main`, `.l-section`) without the page's `.page-id-N` class.
- Use gold or pink for anything that isn't PRO.
- Translate or restyle the names "Ultra Card" and "FreeSpace".

## Changing the system

Change `ultracard.css`, check `index.html` in a browser (desktop and phone
width), and keep the token table above in step. A change here reaches every
page that imports it, so look at those pages after the jsDelivr purge.
