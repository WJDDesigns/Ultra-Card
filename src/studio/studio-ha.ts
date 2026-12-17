/**
 * UC Studio – the few places that reach into Home Assistant's frontend.
 *
 * Studio draws a page with Home Assistant's own `hui-view`, so a dashboard
 * looks in Studio exactly as it does live. That element (and the card helpers)
 * ship in the dashboard panel's chunk, which is only loaded once a dashboard
 * has been opened in this browser tab. Everything here is defensive: when an
 * internal piece is missing Studio falls back instead of breaking.
 */
import type { HomeAssistant } from '../ha/types';
import type { Loose } from './studio-config';

export interface StudioDashboard {
  /** null = the default dashboard. */
  urlPath: string | null;
  title: string;
  icon: string;
  mode: 'storage' | 'yaml';
  requireAdmin: boolean;
  showInSidebar: boolean;
  id?: string;
}

let lovelaceLoad: Promise<boolean> | undefined;

/** Load Home Assistant's dashboard code so `hui-view` and the helpers exist. */
export function ensureLovelaceLoaded(): Promise<boolean> {
  if (customElements.get('hui-view') && typeof (window as Loose).loadCardHelpers === 'function') {
    return Promise.resolve(true);
  }
  if (!lovelaceLoad) {
    lovelaceLoad = (async () => {
      try {
        await Promise.race([
          customElements.whenDefined('partial-panel-resolver'),
          new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 10000)),
        ]);
        const resolver = document.createElement('partial-panel-resolver') as Loose;
        resolver.hass = { panels: [{ url_path: 'tmp', component_name: 'lovelace' }] };
        resolver._updateRoutes?.();
        await resolver.routerOptions?.routes?.tmp?.load?.();
        await Promise.race([
          customElements.whenDefined('hui-view'),
          new Promise(resolve => setTimeout(resolve, 10000)),
        ]);
      } catch {
        /* fall through to the check below */
      }
      const ok = !!customElements.get('hui-view');
      if (!ok) lovelaceLoad = undefined;
      return ok;
    })();
  }
  return lovelaceLoad;
}

export async function getCardHelpers(): Promise<Loose | null> {
  await ensureLovelaceLoaded();
  const load = (window as Loose).loadCardHelpers;
  if (typeof load !== 'function') return null;
  try {
    return await load();
  } catch {
    return null;
  }
}

const loadedResources: Set<string> = ((window as Loose).__ucStudioResources ??= new Set<string>());

/**
 * Load the dashboard resources (custom cards) the way the dashboard panel
 * does. A module URL that is already loaded is a no-op for the browser.
 */
export async function loadDashboardResources(hass: HomeAssistant): Promise<void> {
  let resources: Array<{ url: string; type: string }>;
  try {
    resources = await hass.callWS<Array<{ url: string; type: string }>>({
      type: 'lovelace/resources',
    } as Loose);
  } catch {
    return;
  }
  const base = (hass as Loose).hassUrl ? (hass as Loose).hassUrl('') : `${location.origin}/`;
  await Promise.all(
    (resources || []).map(async res => {
      if (!res?.url) return;
      let url: string;
      try {
        url = new URL(res.url, base).toString();
      } catch {
        return;
      }
      if (loadedResources.has(url)) return;
      loadedResources.add(url);
      try {
        if (res.type === 'css') {
          const link = document.createElement('link');
          link.rel = 'stylesheet';
          link.href = url;
          document.head.appendChild(link);
        } else if (res.type === 'module') {
          await import(/* webpackIgnore: true */ url);
        } else if (res.type === 'js') {
          await new Promise<void>(resolve => {
            const script = document.createElement('script');
            script.src = url;
            script.onload = () => resolve();
            script.onerror = () => resolve();
            document.head.appendChild(script);
          });
        }
      } catch (err) {
        // One broken custom card must not stop the rest of the page.
        console.warn('[UC Studio] could not load resource', url, err);
      }
    })
  );
}

export async function listDashboards(hass: HomeAssistant): Promise<StudioDashboard[]> {
  const out: StudioDashboard[] = [];
  const panels = (hass as Loose).panels || {};
  const def = panels.lovelace;
  out.push({
    urlPath: null,
    title: def?.title || 'Overview',
    icon: def?.icon || 'mdi:view-dashboard',
    mode: def?.config?.mode === 'yaml' ? 'yaml' : 'storage',
    requireAdmin: false,
    showInSidebar: true,
  });
  try {
    const list = await hass.callWS<Loose[]>({ type: 'lovelace/dashboards/list' } as Loose);
    for (const d of list || []) {
      if (!d?.url_path) continue;
      out.push({
        urlPath: d.url_path,
        title: d.title || d.url_path,
        icon: d.icon || 'mdi:view-dashboard',
        mode: d.mode === 'yaml' ? 'yaml' : 'storage',
        requireAdmin: !!d.require_admin,
        showInSidebar: d.show_in_sidebar !== false,
        id: d.id,
      });
    }
  } catch {
    /* only the default dashboard is listed */
  }
  return out;
}

export type LoadedConfig =
  { kind: 'config'; config: Loose } | { kind: 'generated' } | { kind: 'error'; message: string };

export async function loadDashboardConfig(
  hass: HomeAssistant,
  urlPath: string | null,
  force = false
): Promise<LoadedConfig> {
  try {
    const config = await hass.callWS<Loose>({
      type: 'lovelace/config',
      url_path: urlPath,
      force,
    } as Loose);
    if (!config || typeof config !== 'object')
      return { kind: 'error', message: 'Empty dashboard.' };
    // A dashboard that is still built automatically has a strategy and no views.
    if (config.strategy && !Array.isArray(config.views)) return { kind: 'generated' };
    return { kind: 'config', config };
  } catch (err: Loose) {
    if (err?.code === 'config_not_found') return { kind: 'generated' };
    return { kind: 'error', message: err?.message || 'The dashboard could not be loaded.' };
  }
}

export async function saveDashboardConfig(
  hass: HomeAssistant,
  urlPath: string | null,
  config: unknown
): Promise<void> {
  await hass.callWS({ type: 'lovelace/config/save', url_path: urlPath, config } as Loose);
}

/** The tag a card type renders as. */
export function cardTag(type: string): string {
  return type.startsWith('custom:') ? type.slice(7) : `hui-${type}-card`;
}

/**
 * The card's own settings form (its "config element"), the same one Home
 * Assistant shows in its edit dialog. Null when the card has none.
 */
export async function createCardEditor(
  hass: HomeAssistant,
  config: Record<string, Loose>
): Promise<HTMLElement | null> {
  const type = String(config?.type || '');
  if (!type) return null;
  const tag = cardTag(type);
  if (!customElements.get(tag)) {
    // Built-in cards load on demand: creating one starts that load.
    const helpers = await getCardHelpers();
    try {
      helpers?.createCardElement?.(config);
    } catch {
      /* ignore */
    }
    await Promise.race([
      customElements.whenDefined(tag),
      new Promise(resolve => setTimeout(resolve, 4000)),
    ]);
  }
  const cls = customElements.get(tag) as Loose;
  if (!cls || typeof cls.getConfigElement !== 'function') return null;
  try {
    const el = (await cls.getConfigElement()) as Loose;
    if (!el) return null;
    el.hass = hass;
    el.setConfig?.(config);
    return el as HTMLElement;
  } catch (err) {
    console.warn('[UC Studio] card editor failed for', type, err);
    return null;
  }
}

/** A starter config for a new card of `type`, from the card itself when it offers one. */
export async function stubCardConfig(
  hass: HomeAssistant,
  type: string
): Promise<Record<string, Loose>> {
  const tag = cardTag(type);
  if (!customElements.get(tag)) {
    const helpers = await getCardHelpers();
    try {
      helpers?.createCardElement?.({ type });
    } catch {
      /* ignore */
    }
    await Promise.race([
      customElements.whenDefined(tag),
      new Promise(resolve => setTimeout(resolve, 3000)),
    ]);
  }
  const cls = customElements.get(tag) as Loose;
  const entities = Object.keys(hass.states || {});
  try {
    if (cls?.getStubConfig) {
      const stub = await cls.getStubConfig(hass, entities, entities);
      return { type, ...(stub || {}), ...(stub?.type ? { type: stub.type } : {}) };
    }
  } catch {
    /* fall through */
  }
  return { type };
}

/**
 * Load HA's own code editor (CodeMirror with YAML colours, entity and icon
 * completion). It is not public, so open the editor of a stack card, whose
 * card picker pulls it in. Resolves true once `ha-code-editor` exists.
 */
let codeEditorLoad: Promise<boolean> | null = null;
export function ensureCodeEditor(hass: HomeAssistant): Promise<boolean> {
  if (customElements.get('ha-code-editor')) return Promise.resolve(true);
  codeEditorLoad ??= (async () => {
    try {
      await createCardEditor(hass, { type: 'vertical-stack', cards: [] });
    } catch {
      /* fall back to the plain box */
    }
    await Promise.race([
      customElements.whenDefined('ha-code-editor'),
      new Promise(resolve => setTimeout(resolve, 5000)),
    ]);
    return !!customElements.get('ha-code-editor');
  })();
  return codeEditorLoad;
}

/**
 * Restore points live in Home Assistant (per user), so they follow the person
 * from computer to phone and survive a cleared browser.
 */
const RESTORE_KEY_PREFIX = 'uc-studio-restore:';
/** Keep the stored list small: HA keeps user data in one file per user. */
const RESTORE_MAX_BYTES = 1_500_000;

export async function loadRestorePoints(
  hass: HomeAssistant,
  urlPath: string | null
): Promise<Array<{ at: number; config: unknown }> | null> {
  try {
    const res = await hass.callWS<{ value?: unknown }>({
      type: 'frontend/get_user_data',
      key: `${RESTORE_KEY_PREFIX}${urlPath ?? '_default'}`,
    } as Loose);
    const list = (res as Loose)?.value;
    return Array.isArray(list) ? list.filter(p => p && typeof p.at === 'number' && p.config) : [];
  } catch {
    return null;
  }
}

export async function saveRestorePoints(
  hass: HomeAssistant,
  urlPath: string | null,
  points: Array<{ at: number; config: unknown }>
): Promise<boolean> {
  let list = points;
  while (list.length > 1 && JSON.stringify(list).length > RESTORE_MAX_BYTES)
    list = list.slice(0, -1);
  try {
    await hass.callWS({
      type: 'frontend/set_user_data',
      key: `${RESTORE_KEY_PREFIX}${urlPath ?? '_default'}`,
      value: list,
    } as Loose);
    return true;
  } catch {
    return false;
  }
}

/** Find an element anywhere under `root`, through shadow roots. */
function deepFind(root: Loose, tag: string, depth = 0): Loose | null {
  if (!root || depth > 12) return null;
  const direct = root.querySelector?.(tag);
  if (direct) return direct;
  const all: Loose[] = Array.from(root.querySelectorAll?.('*') ?? []);
  for (const el of all) {
    if (el.shadowRoot) {
      const hit = deepFind(el.shadowRoot, tag, depth + 1);
      if (hit) return hit;
    }
  }
  return null;
}

/**
 * The layout Home Assistant builds for a dashboard with no saved layout
 * (the automatic Overview, for one). Home Assistant opens it in a hidden
 * frame and Studio copies what it made. Null when that did not work.
 */
export async function readGeneratedConfig(
  urlPath: string | null,
  timeoutMs = 30000
): Promise<Loose | null> {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.style.cssText =
    'position:fixed;left:-10000px;top:0;width:1280px;height:900px;border:0;visibility:hidden;pointer-events:none';
  frame.src = `/${urlPath ?? 'lovelace'}`;
  document.body.appendChild(frame);
  try {
    const until = Date.now() + timeoutMs;
    while (Date.now() < until) {
      await new Promise(resolve => setTimeout(resolve, 400));
      let config: Loose = null;
      try {
        // hui-root draws every dashboard, whichever panel holds it.
        const root = deepFind(frame.contentDocument, 'hui-root');
        config = root?.lovelace?.config;
      } catch {
        return null;
      }
      if (config && Array.isArray(config.views) && config.views.length) {
        // Plain data from the other page, with nothing that still builds itself.
        const copy = JSON.parse(JSON.stringify(config));
        delete copy.strategy;
        return copy;
      }
    }
    return null;
  } finally {
    frame.remove();
  }
}

export interface DashboardFields {
  title: string;
  icon?: string | undefined;
  show_in_sidebar: boolean;
  require_admin: boolean;
}

/** A web address for a new dashboard: Home Assistant wants a dash in it. */
export function newDashboardPath(title: string, taken: Array<string | null>): string {
  const slug =
    title
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'studio';
  const base = slug.includes('-') ? slug : `dashboard-${slug}`;
  let path = base;
  for (let i = 2; taken.includes(path); i++) path = `${base}-${i}`;
  return path;
}

export async function createDashboard(
  hass: HomeAssistant,
  urlPath: string,
  fields: DashboardFields
): Promise<void> {
  await hass.callWS({
    type: 'lovelace/dashboards/create',
    url_path: urlPath,
    mode: 'storage',
    title: fields.title,
    ...(fields.icon ? { icon: fields.icon } : {}),
    show_in_sidebar: fields.show_in_sidebar,
    require_admin: fields.require_admin,
  } as Loose);
}

export async function updateDashboard(
  hass: HomeAssistant,
  id: string,
  fields: DashboardFields
): Promise<void> {
  await hass.callWS({
    type: 'lovelace/dashboards/update',
    dashboard_id: id,
    title: fields.title,
    icon: fields.icon || null,
    show_in_sidebar: fields.show_in_sidebar,
    require_admin: fields.require_admin,
  } as Loose);
}

export async function deleteDashboard(hass: HomeAssistant, id: string): Promise<void> {
  await hass.callWS({ type: 'lovelace/dashboards/delete', dashboard_id: id } as Loose);
}
