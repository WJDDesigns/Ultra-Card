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
import { ucThemeService, resolveThemedModuleStyle } from '../services/uc-theme-service';
import { UI_GALLERY_VARIANTS } from './ui-gallery-variants';
import { ucNavigationService } from '../services/uc-navigation-service';

const hass = demoHass as unknown as { states: Record<string, unknown> };
// The harness and the UI gallery run offline (the gallery's page blocks outside
// hosts), so swap remote person photos for a drawn avatar.
const HARNESS_AVATAR =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6a15b"/><stop offset="1" stop-color="#c2455f"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/><circle cx="50" cy="40" r="18" fill="#fde3cf"/><path d="M18 100c2-22 16-34 32-34s30 12 32 34z" fill="#fde3cf"/></svg>'
  );
for (const [id, s] of Object.entries(hass.states)) {
  if (!id.startsWith('person.')) continue;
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

function navStage(
  container: HTMLElement,
  module: Record<string, unknown>,
  config: Record<string, unknown>
): HTMLElement {
  const stage = document.createElement('div');
  stage.className = 'uc-nav-stage';
  stage.style.cssText =
    'position:relative;height:150px;transform:translateZ(0);overflow:hidden;border-radius:16px;' +
    'background:color-mix(in srgb, var(--primary-background-color, #888) 30%, transparent);';
  container.appendChild(stage);
  // Render the dock template ourselves into a plain box: the service's own
  // view layers are re-evaluated (and cleared) on resize and scroll.
  const svc = ucNavigationService as unknown as {
    resolveNavigationConfig: (m: unknown, c: unknown) => unknown;
    renderNavigationTemplate: (n: unknown, r: unknown, v: unknown) => unknown;
  };
  const fullConfig = { type: 'custom:ultra-card', ...config };
  const layer = document.createElement('div');
  layer.className = 'uc-nav-stage-layer';
  layer.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
  // Each dock brings global-looking ".navbar" styles; a shadow root per stage
  // keeps one style's rules from restyling the others.
  const root = stage.attachShadow({ mode: 'open' });
  const pin = document.createElement('style');
  pin.textContent = '.navbar { position: absolute !important; }';
  root.append(pin, layer);
  const registered = {
    cardId: `gallery-${String(module.id)}`,
    moduleId: String(module.id),
    module,
    rawModule: module,
    hass,
    config: fullConfig,
    element: null,
    registeredAt: Date.now(),
    dashboardKey: 'gallery',
  };
  // As the Navigation module does before it registers: "theme" picks the theme's dock style.
  const themed = {
    ...module,
    nav_style: resolveThemedModuleStyle(
      fullConfig as never,
      'navigation',
      'nav_style',
      module.nav_style as string | undefined,
      'uc_modern'
    ),
  };
  const navConfig = svc.resolveNavigationConfig(themed, fullConfig);
  render(
    svc.renderNavigationTemplate(navConfig, registered, {
      viewContainer: stage,
      navLayer: layer,
      viewId: `gallery-${String(module.id)}`,
    }) as Parameters<typeof render>[0],
    layer
  );
  return stage;
}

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
    // A Navigation module draws a dock fixed to the bottom of the view, not
    // inside its card. Stage it on a small mock view instead (a transformed box
    // makes "fixed" relative to that box), so every nav style can be seen.
    const rows = (config.layout as { rows?: { columns?: { modules?: Record<string, unknown>[] }[] }[] })?.rows;
    const only = rows?.[0]?.columns?.[0]?.modules;
    if (only?.length === 1 && only[0].type === 'navigation') {
      return navStage(container, only[0], config);
    }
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
  /** Global Light & glass settings (Liquid Glass), as Hub > Themes saves them. */
  setLight(patch: Record<string, unknown>): void {
    ucThemeService.setGlobalLight(patch as never);
  },
  /** The page wallpaper a theme brings in the current mode, if any. */
  pageBackground(themeId: string): string | undefined {
    return ucThemeService.pageBackgroundFor(ucThemeService.forMode(ucThemeService.getTheme(themeId) ?? null));
  },
};
