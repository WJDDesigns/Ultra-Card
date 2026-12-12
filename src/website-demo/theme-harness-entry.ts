/**
 * Theme harness bundle: the real <ultra-card> element against the simulated
 * Home Assistant from the website demo, so every built-in theme can be
 * rendered around every module headlessly (scripts/theme-harness).
 *
 * Build: npm run build:theme-harness → .harness-output/theme-bundle/
 */
import './theme-harness-shims';
import './ha-shims';
import '../index';
import { demoHass, DEMO_TWEAKS } from './ucm-demo-entry';
import { getModuleRegistry } from '../modules';
import { BUILTIN_THEMES } from '../themes/builtin-themes';
import { render } from 'lit';
import { ucThemeService } from '../services/uc-theme-service';
import { UI_GALLERY_VARIANTS } from './ui-gallery-variants';

const hass = demoHass as unknown as { states: Record<string, unknown> };
// The harness and the UI gallery run offline (the gallery's page blocks outside
// hosts), so swap remote person photos for a drawn avatar.
const HARNESS_AVATAR =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6a15b"/><stop offset="1" stop-color="#c2455f"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/><circle cx="50" cy="40" r="18" fill="#fde3cf"/><path d="M18 100c2-22 16-34 32-34s30 12 32 34z" fill="#fde3cf"/></svg>'
  );
for (const s of Object.values(hass.states)) {
  const attrs = (s as { attributes?: Record<string, unknown> })?.attributes;
  if (attrs && typeof attrs.entity_picture === 'string' && /^https?:/.test(attrs.entity_picture)) {
    attrs.entity_picture = HARNESS_AVATAR;
  }
}
// Pretend to be a Pro user so Pro modules render their real content.
hass.states['sensor.ultra_card_pro_cloud_authentication_status'] = {
  entity_id: 'sensor.ultra_card_pro_cloud_authentication_status',
  state: 'connected',
  attributes: {
    authenticated: true,
    user_id: 1,
    username: 'harness',
    email: '',
    display_name: 'Harness',
    subscription_tier: 'pro',
    subscription_status: 'active',
  },
};

const registry = getModuleRegistry();
const ready: Promise<void> = Promise.all(
  registry.getAllModuleMetadata().map(m => registry.ensureModuleLoaded(m.type).catch(() => {}))
).then(() => undefined);

(window as unknown as { UCHarness: unknown }).UCHarness = {
  hass,
  ready,
  themes: BUILTIN_THEMES.map(t => t.id),
  moduleTypes(): string[] {
    return registry.getAllModuleMetadata().map(m => m.type);
  },
  defaultModule(type: string): unknown {
    const mod = registry.getModule(type) as
      | { createDefault?: (id: string, hass: unknown) => Record<string, unknown> | null }
      | undefined;
    const cfg = mod?.createDefault?.(`h-${type}`, hass) ?? null;
    // Bind to live demo entities like the website demo, so configured
    // modules are checked, not just their "pick an entity" placeholders.
    if (cfg) (DEMO_TWEAKS as Record<string, ((c: never) => void) | undefined>)[type]?.(cfg as never);
    return cfg;
  },
  async mount(container: HTMLElement, config: Record<string, unknown>): Promise<HTMLElement> {
    await ready;
    const el = document.createElement('ultra-card') as HTMLElement & {
      setConfig: (c: Record<string, unknown>) => void;
      hass: unknown;
    };
    el.setConfig({ type: 'custom:ultra-card', ...config });
    el.hass = hass;
    container.appendChild(el);
    return el;
  },
  /**
   * Render one module's preview straight into a container, as the editor's
   * live preview does (previewContext 'live'). Edits a preview sends back
   * through `uc-module-patch-by-id` are applied here and re-rendered, so
   * editor-only preview interactions can be driven headlessly.
   */
  async preview(container: HTMLElement, module: Record<string, unknown>): Promise<() => unknown> {
    await ready;
    const mod = registry.getModule(String(module.type)) as unknown as {
      renderPreview: (m: unknown, h: unknown, c: unknown, ctx: string) => unknown;
      getStyles?: () => string;
    };
    const root = container.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = mod.getStyles?.() || '';
    root.appendChild(style);
    const host = document.createElement('div');
    root.appendChild(host);
    let current = module;
    const config = { type: 'custom:ultra-card', layout: { rows: [] } };
    const paint = () => render(mod.renderPreview(current, hass, config, 'live') as never, host);
    window.addEventListener('uc-module-patch-by-id', e => {
      const d = (e as CustomEvent<{ moduleId: string; updates: Record<string, unknown> }>).detail;
      if (d?.moduleId !== current.id) return;
      current = { ...current, ...d.updates };
      paint();
    });
    window.addEventListener('ultra-card-template-update', () => paint());
    paint();
    return () => current;
  },
  /** Style variants per module type for the UI gallery. */
  variants: UI_GALLERY_VARIANTS,
  /** All theme ids with names, HA Native first. */
  themeList(): { id: string; name: string }[] {
    return BUILTIN_THEMES.map(t => ({ id: t.id, name: t.name }));
  },
  /** Follow HA light / dark (themes with a dark variant switch). */
  setDark(dark: boolean): void {
    (hass as unknown as { themes: Record<string, unknown> }).themes = {
      ...((hass as unknown as { themes?: Record<string, unknown> }).themes || {}),
      darkMode: dark,
    };
    ucThemeService.setDarkMode(dark);
  },
  /** The page wallpaper a theme brings in the current mode, if any. */
  pageBackground(themeId: string): string | undefined {
    return ucThemeService.pageBackgroundFor(ucThemeService.forMode(ucThemeService.getTheme(themeId) ?? null));
  },
};
