/**
 * ultracard.io Modules page: themed previews.
 *
 * Loaded on demand (its own chunk, ucd-themes.js) the first time a visitor
 * picks a theme, so nobody who keeps the default look downloads it. It adds
 * the real <ultra-card> element: a themed preview is the module inside an
 * actual card with `uc_theme` set, exactly as it looks on a dashboard, rather
 * than an imitation of the theme's styles.
 */
import './theme-harness-shims';
import '../cards/ultra-card';

// The demo bundle's shims already defined <ha-card> as a bare inline element
// (so the shim above stands down), and lifecycle callbacks can't be patched
// after definition. The card draws its chrome on ha-card, a block in Home
// Assistant, so each themed card gets that one rule in its shadow root.
const HA_CARD_BLOCK = 'ha-card{display:block}';

type CardEl = HTMLElement & {
  setConfig: (c: Record<string, unknown>) => void;
  hass: unknown;
  _ucdKey?: string;
};

/**
 * Render `module` as a one-module Ultra Card in `themeId` into `holder`.
 * Reuses the card between calls; only a changed config is re-applied, and a
 * fresh hass reference lets the card pick up simulated state changes.
 */
export function renderThemedCard(
  holder: HTMLElement,
  module: Record<string, unknown>,
  themeId: string,
  hass: Record<string, unknown>
): void {
  let card = holder.querySelector(':scope > ultra-card') as CardEl | null;
  if (!card) {
    holder.textContent = '';
    card = document.createElement('ultra-card') as CardEl;
    card.style.display = 'block';
    holder.appendChild(card);
  }
  const config = {
    type: 'custom:ultra-card',
    uc_theme: themeId,
    layout: { rows: [{ id: 'ucd_r', columns: [{ id: 'ucd_c', modules: [module] }] }] },
  };
  const key = JSON.stringify(config);
  if (key !== card._ucdKey) {
    card._ucdKey = key;
    card.setConfig(JSON.parse(key));
  }
  card.hass = { ...hass };
  const c = card as CardEl & { updateComplete?: Promise<unknown> };
  void (c.updateComplete ?? Promise.resolve()).then(() => {
    const root = c.shadowRoot;
    if (root && !root.querySelector('style[data-ucd-block]')) {
      const style = document.createElement('style');
      style.setAttribute('data-ucd-block', '');
      style.textContent = HA_CARD_BLOCK;
      root.appendChild(style);
    }
  });
}
