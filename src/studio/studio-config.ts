/**
 * UC Studio – pure helpers for reading and changing a dashboard config.
 *
 * A dashboard config is treated as immutable: every change returns a new
 * object that shares everything it did not touch, so undo/redo is a stack of
 * references and "what changed" checks are identity checks.
 */

export type ConfigPath = Array<string | number>;

/**
 * Dashboard config is free-form JSON: its shape belongs to Home Assistant and
 * to each card, not to Studio. This one alias marks every place that handles it.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Loose = any;

export interface StudioCardRef {
  /** Path of the card object inside the dashboard config. */
  path: ConfigPath;
  config: Record<string, Loose>;
  /** Depth 0 = placed directly on the page or in a section. */
  depth: number;
  /** Section index when the card sits in a section. */
  section?: number | undefined;
}

export function getAt(root: unknown, path: ConfigPath): Loose {
  let node: Loose = root;
  for (const key of path) {
    if (node === null || node === undefined) return undefined;
    node = node[key as Loose];
  }
  return node;
}

/** Copy-on-write set. Returns `root` itself when nothing changes. */
export function setAt<T>(root: T, path: ConfigPath, value: unknown): T {
  if (path.length === 0) return value as T;
  const [head, ...rest] = path;
  const current: Loose = root as Loose;
  const child = current === null || current === undefined ? undefined : current[head as Loose];
  const nextChild = setAt(child, rest, value);
  if (nextChild === child && current !== null && current !== undefined && head in current)
    return root;
  if (Array.isArray(current)) {
    const copy = current.slice();
    copy[head as number] = nextChild;
    return copy as unknown as T;
  }
  return { ...(current ?? {}), [head]: nextChild } as T;
}

/** Remove the array item at `path` (the last key must be an index). */
export function removeAt<T>(root: T, path: ConfigPath): T {
  const parentPath = path.slice(0, -1);
  const index = path[path.length - 1] as number;
  const list = getAt(root, parentPath);
  if (!Array.isArray(list) || index < 0 || index >= list.length) return root;
  const next = list.slice();
  next.splice(index, 1);
  return setAt(root, parentPath, next);
}

/** Insert `value` into the array at `listPath`, at `index` (end when omitted). */
export function insertAt<T>(root: T, listPath: ConfigPath, value: unknown, index?: number): T {
  const list = getAt(root, listPath);
  const next = Array.isArray(list) ? list.slice() : [];
  const at = index === undefined || index > next.length ? next.length : Math.max(0, index);
  next.splice(at, 0, value);
  return setAt(root, listPath, next);
}

/** Move an array item by `delta` places inside its own list. */
export function moveBy<T>(
  root: T,
  path: ConfigPath,
  delta: number
): { config: T; path: ConfigPath } {
  const parentPath = path.slice(0, -1);
  const index = path[path.length - 1] as number;
  const list = getAt(root, parentPath);
  if (!Array.isArray(list)) return { config: root, path };
  const to = Math.max(0, Math.min(list.length - 1, index + delta));
  if (to === index) return { config: root, path };
  const next = list.slice();
  const [item] = next.splice(index, 1);
  next.splice(to, 0, item);
  return { config: setAt(root, parentPath, next), path: [...parentPath, to] };
}

/**
 * Move the item at `from` to position `index` of the list at `toList`.
 * `index` counts the list as it is before the move. A card is never moved
 * into itself.
 */
export function moveTo<T>(
  root: T,
  from: ConfigPath,
  toList: ConfigPath,
  index: number
): { config: T; path: ConfigPath } {
  const same = { config: root, path: from };
  const fromList = from.slice(0, -1);
  const fromIndex = from[from.length - 1];
  const item = getAt(root, from);
  const target = getAt(root, toList);
  if (typeof fromIndex !== 'number' || item === undefined || !Array.isArray(target)) return same;
  if (`${toList.join('/')}/`.startsWith(`${from.join('/')}/`)) return same;
  let at = Math.max(0, Math.min(target.length, Math.round(index)));
  if (fromList.join('/') === toList.join('/')) {
    if (at > fromIndex) at -= 1;
    if (at === fromIndex) return same;
    const next = target.slice();
    next.splice(fromIndex, 1);
    next.splice(at, 0, item);
    return { config: setAt(root, toList, next), path: [...toList, at] };
  }
  // Put it in first, then take the original out. Either step can shift the
  // other path when one list sits inside the other.
  const inserted = insertAt(root, toList, item, at);
  const fromAfter = from.slice();
  const hop = fromAfter[toList.length];
  if (
    from.length > toList.length &&
    from.slice(0, toList.length).join('/') === toList.join('/') &&
    typeof hop === 'number' &&
    hop >= at
  )
    fromAfter[toList.length] = hop + 1;
  const done = removeAt(inserted, fromAfter);
  const landed: ConfigPath = [...toList, at];
  const step = landed[fromList.length];
  if (
    landed.length > fromList.length &&
    landed.slice(0, fromList.length).join('/') === fromList.join('/') &&
    typeof step === 'number' &&
    step > fromIndex
  )
    landed[fromList.length] = step - 1;
  return { config: done, path: landed };
}

/**
 * A name for an Ultra Card taken from what its modules are called
 * ("Outside Air Quality"), so four gauges are not all listed as "Gauge".
 */
export function ultraCardName(card: Loose): string {
  for (const key of ['card_name', 'name', 'title']) {
    const v = card?.[key];
    if (typeof v === 'string' && v.trim() && !v.includes('{{')) return v.trim();
  }
  const names: string[] = [];
  const visit = (mod: Loose, depth: number): void => {
    if (!mod || typeof mod !== 'object' || depth > 4 || names.length >= 2) return;
    for (const key of ['name', 'title', 'module_name']) {
      const v = mod[key];
      if (typeof v === 'string' && v.trim() && !v.includes('{{') && v.length <= 40) {
        if (!names.includes(v.trim())) names.push(v.trim());
        break;
      }
    }
    if (Array.isArray(mod.modules)) mod.modules.forEach((m: Loose) => visit(m, depth + 1));
  };
  const rows = Array.isArray(card?.layout?.rows) ? card.layout.rows : [];
  for (const row of rows)
    for (const col of Array.isArray(row?.columns) ? row.columns : [])
      for (const mod of Array.isArray(col?.modules) ? col.modules : []) visit(mod, 0);
  return names.join(', ');
}

/** A section's name: its title, else its first heading, else nothing. */
export function sectionName(section: Loose): string {
  if (!section || typeof section !== 'object') return '';
  if (typeof section.title === 'string' && section.title.trim()) return section.title.trim();
  const cards = Array.isArray(section.cards) ? section.cards : [];
  const heading = cards.find((c: Loose) => c?.type === 'heading' && typeof c.heading === 'string');
  return heading?.heading?.trim() || '';
}

/** What kind of page background a Lovelace `background` value is. */
export type BackgroundKind = 'none' | 'color' | 'gradient' | 'image' | 'css';

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const GRADIENT =
  /^linear-gradient\(\s*([^,]+?)\s*,\s*(#[0-9a-f]{3,6})\s*,\s*(#[0-9a-f]{3,6})\s*\)$/i;

export function backgroundKind(bg: unknown): BackgroundKind {
  if (typeof bg === 'string') {
    const v = bg.trim();
    if (!v) return 'none';
    if (HEX.test(v)) return 'color';
    if (GRADIENT.test(v)) return 'gradient';
    return 'css';
  }
  if (bg && typeof bg === 'object' && (bg as Loose).image) return 'image';
  return 'none';
}

export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.trim().replace('#', '');
  if (h.length === 3) h = h.replace(/./g, c => c + c);
  const n = parseInt(h, 16);
  if (!Number.isFinite(n) || h.length !== 6) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(rgb: unknown): string {
  const list = Array.isArray(rgb) ? rgb : [0, 0, 0];
  return `#${[0, 1, 2]
    .map(i =>
      Math.max(0, Math.min(255, Math.round(Number(list[i]) || 0)))
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`;
}

export function parseGradient(bg: unknown): { direction: string; from: string; to: string } | null {
  if (typeof bg !== 'string') return null;
  const m = GRADIENT.exec(bg.trim());
  return m && m[1] && m[2] && m[3] ? { direction: m[1], from: m[2], to: m[3] } : null;
}

const isCard = (v: unknown): v is Record<string, Loose> =>
  !!v && typeof v === 'object' && !Array.isArray(v) && typeof (v as Loose).type === 'string';

/** Keys under which cards nest other cards (stacks, conditional, grids). */
const NEST_KEYS = ['cards', 'card'] as const;

function walkCard(
  card: Record<string, Loose>,
  path: ConfigPath,
  depth: number,
  section: number | undefined,
  out: StudioCardRef[]
): void {
  out.push({ path, config: card, depth, section });
  for (const key of NEST_KEYS) {
    const child = card[key];
    if (Array.isArray(child)) {
      child.forEach((c, i) => {
        if (isCard(c)) walkCard(c, [...path, key, i], depth + 1, section, out);
      });
    } else if (isCard(child)) {
      walkCard(child, [...path, key], depth + 1, section, out);
    }
  }
}

/** Every card of one view, parents before children, in page order. */
export function listViewCards(config: Loose, viewIndex: number): StudioCardRef[] {
  const out: StudioCardRef[] = [];
  const view = config?.views?.[viewIndex];
  if (!view || typeof view !== 'object') return out;
  const base: ConfigPath = ['views', viewIndex];
  if (Array.isArray(view.cards)) {
    view.cards.forEach((c: unknown, i: number) => {
      if (isCard(c)) walkCard(c, [...base, 'cards', i], 0, undefined, out);
    });
  }
  if (Array.isArray(view.sections)) {
    view.sections.forEach((s: Loose, si: number) => {
      if (!s || !Array.isArray(s.cards)) return;
      s.cards.forEach((c: unknown, i: number) => {
        if (isCard(c)) walkCard(c, [...base, 'sections', si, 'cards', i], 0, si, out);
      });
    });
  }
  return out;
}

/**
 * Find the card a rendered element was built from. Home Assistant hands the
 * config object itself to the element, so identity is tried first; a card that
 * was copied on the way (strategies, some custom views) is matched by content.
 */
export function findCardPath(
  config: Loose,
  viewIndex: number,
  cardConfig: unknown
): ConfigPath | null {
  if (!cardConfig || typeof cardConfig !== 'object') return null;
  const cards = listViewCards(config, viewIndex);
  const same = cards.find(c => c.config === cardConfig);
  if (same) return same.path;
  let wanted: string;
  try {
    wanted = JSON.stringify(cardConfig);
  } catch {
    return null;
  }
  for (const c of cards) {
    try {
      if (JSON.stringify(c.config) === wanted) return c.path;
    } catch {
      /* skip */
    }
  }
  return null;
}

/** Where a new card goes on a view: the last section, or the view's card list. */
export function defaultInsertList(config: Loose, viewIndex: number): ConfigPath {
  const view = config?.views?.[viewIndex] ?? {};
  const base: ConfigPath = ['views', viewIndex];
  if (view.type === 'sections' || Array.isArray(view.sections)) {
    const count = Array.isArray(view.sections) ? view.sections.length : 0;
    return [...base, 'sections', Math.max(0, count - 1), 'cards'];
  }
  return [...base, 'cards'];
}

export const isUltraCardType = (type: unknown): boolean =>
  type === 'custom:ultra-card' || type === 'custom:ultra-vehicle-card';

/** A short human name for a card, for the Layers list and the breadcrumb. */
export function cardLabel(card: Record<string, Loose> | undefined): string {
  if (!card) return '';
  const pick = (...keys: string[]): string => {
    for (const k of keys) {
      const v = card[k];
      if (typeof v === 'string' && v.trim()) return v.trim();
    }
    return '';
  };
  const named = pick('card_name', 'title', 'name', 'heading');
  if (named) return named;
  if (typeof card.entity === 'string') return card.entity;
  return cardTypeLabel(card.type);
}

export function cardTypeLabel(type: unknown): string {
  if (typeof type !== 'string') return 'Card';
  if (isUltraCardType(type)) return 'Ultra Card';
  const raw = type.startsWith('custom:') ? type.slice(7) : type;
  return (
    raw
      .replace(/[-_]+/g, ' ')
      .replace(/\bcard\b/gi, '')
      .trim()
      .replace(/^./, c => c.toUpperCase()) || 'Card'
  );
}

export function cardIcon(type: unknown): string {
  if (isUltraCardType(type)) return 'mdi:cards';
  const map: Record<string, string> = {
    tile: 'mdi:square-rounded',
    button: 'mdi:gesture-tap-button',
    entities: 'mdi:format-list-bulleted',
    entity: 'mdi:square-outline',
    markdown: 'mdi:language-markdown',
    heading: 'mdi:format-header-1',
    gauge: 'mdi:gauge',
    'picture-entity': 'mdi:image',
    picture: 'mdi:image',
    'vertical-stack': 'mdi:view-agenda',
    'horizontal-stack': 'mdi:view-column',
    grid: 'mdi:view-grid',
    weather: 'mdi:weather-partly-cloudy',
    'weather-forecast': 'mdi:weather-partly-cloudy',
    thermostat: 'mdi:thermostat',
    'media-control': 'mdi:play-circle',
    map: 'mdi:map',
    'history-graph': 'mdi:chart-line',
    sensor: 'mdi:chart-bell-curve',
    light: 'mdi:lightbulb',
    area: 'mdi:texture-box',
    conditional: 'mdi:help-rhombus',
  };
  return (typeof type === 'string' && map[type]) || 'mdi:card-outline';
}

/** Undo/redo history of one draft. */
export class StudioHistory<T> {
  private _past: T[] = [];
  private _future: T[] = [];
  constructor(
    public present: T,
    private readonly _limit = 100
  ) {}

  push(next: T): void {
    if (next === this.present) return;
    this._past.push(this.present);
    if (this._past.length > this._limit) this._past.shift();
    this.present = next;
    this._future = [];
  }

  /** Replace the present without a new undo step (typing in one field). */
  amend(next: T): void {
    this.present = next;
  }

  get canUndo(): boolean {
    return this._past.length > 0;
  }
  get canRedo(): boolean {
    return this._future.length > 0;
  }
  get steps(): number {
    return this._past.length;
  }

  undo(): T {
    const prev = this._past.pop();
    if (prev === undefined) return this.present;
    this._future.push(this.present);
    this.present = prev;
    return prev;
  }

  redo(): T {
    const next = this._future.pop();
    if (next === undefined) return this.present;
    this._past.push(this.present);
    this.present = next;
    return next;
  }

  reset(present: T): void {
    this._past = [];
    this._future = [];
    this.present = present;
  }
}

/* ------------------------------------------------------------------ */
/* Ultra Card modules in the Add list                                  */
/* ------------------------------------------------------------------ */

export interface AddModuleItem {
  type: string;
  title: string;
  icon: string;
  pro: boolean;
}

export interface AddModuleSection {
  id: string;
  label: string;
  icon: string;
  free: AddModuleItem[];
  pro: AddModuleItem[];
}

interface ModuleMetaLike {
  type: string;
  title: string;
  description?: string;
  icon: string;
  category: string;
  tags?: string[];
}

/** Modules that only make sense inside another module, so they are not offered as a card. */
export const ADD_MODULE_SKIP = new Set(['pagebreak']);

/**
 * Every Ultra Card module, grouped into its category with free ones first and
 * Pro ones after. `query` filters by title, type, tag or category name.
 */
export function groupModulesForAdd(
  manifests: ModuleMetaLike[],
  categories: Array<{ id: string; label: string; icon: string; order: number }>,
  query = ''
): AddModuleSection[] {
  const q = query.trim().toLowerCase();
  const byTitle = (a: AddModuleItem, b: AddModuleItem): number => a.title.localeCompare(b.title);
  return [...categories]
    .sort((a, b) => a.order - b.order)
    .map(cat => {
      const catHit = !!q && cat.label.toLowerCase().includes(q);
      const items = manifests
        .filter(m => m.category === cat.id && !ADD_MODULE_SKIP.has(m.type))
        .filter(
          m =>
            !q ||
            catHit ||
            m.title.toLowerCase().includes(q) ||
            m.type.toLowerCase().includes(q) ||
            (m.tags || []).some(t => t.toLowerCase().includes(q))
        )
        .map(m => ({
          type: m.type,
          title: m.title,
          icon: m.icon,
          pro: (m.tags || []).includes('pro'),
        }));
      return {
        id: cat.id,
        label: cat.label,
        icon: cat.icon,
        free: items.filter(i => !i.pro).sort(byTitle),
        pro: items.filter(i => i.pro).sort(byTitle),
      };
    })
    .filter(s => s.free.length + s.pro.length > 0);
}

/* ── Groups and containers (Layers tree) ─────────────────────────────── */

/** Ultra Card modules that hold other modules in a plain `modules` list. */
export const CONTAINER_MODULE_TYPES = new Set([
  'horizontal',
  'vertical',
  'stack',
  'accordion',
  'popup',
  'drawer',
  'slider',
  'grid_layout',
  'scroll_row',
  'state_switcher',
  'flip_card',
]);

/** What a group is called in Layers: its own name, or "Group 3" for an automatic id. */
export function groupLabel(id: string, word = 'Group'): string {
  const auto = /^g(\d+)$/.exec(id);
  return auto ? `${word} ${auto[1]}` : id;
}

/** A group name no other group on the page uses yet. */
export function uniqueGroupName(wanted: string, used: Iterable<string>, self?: string): string {
  const taken = new Set([...used].filter(g => g && g !== self));
  const base = wanted.trim().slice(0, 40) || 'Group';
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

/** The only module of an Ultra Card that is exactly one row, one column, one module. */
export function singleModule(card: Loose): Loose | null {
  if (!card || !isUltraCardType(card.type)) return null;
  const rows = card.layout?.rows;
  if (!Array.isArray(rows) || rows.length !== 1) return null;
  const cols = rows[0]?.columns;
  if (!Array.isArray(cols) || cols.length !== 1) return null;
  const mods = cols[0]?.modules;
  return Array.isArray(mods) && mods.length === 1 && mods[0] ? mods[0] : null;
}

/** Where a one-module card keeps that module. */
export const CARD_ROOT: ConfigPath = ['layout', 'rows', 0, 'columns', 0, 'modules', 0];

/** A place inside a module that holds a list of child modules. */
export interface ModuleSlot {
  /** Path of the list, from the module. */
  path: ConfigPath;
  /** Shown in Layers when a module has more than one list (the tabs of Tabs). */
  label?: string;
}

/** The child lists of a module: one for a plain container, one per tab for Tabs, none otherwise. */
export function moduleSlots(module: Loose): ModuleSlot[] {
  if (!module || typeof module.type !== 'string') return [];
  if (module.type === 'tabs')
    return (Array.isArray(module.sections) ? module.sections : []).map((sec: Loose, i: number) => ({
      path: ['sections', i, 'modules'],
      label: typeof sec?.title === 'string' && sec.title.trim() ? sec.title.trim() : `Tab ${i + 1}`,
    }));
  return CONTAINER_MODULE_TYPES.has(module.type) ? [{ path: ['modules'] }] : [];
}

/** The container module of a card that is one container (Accordion, Carousel, Tabs, a layout…). */
export function containerModule(card: Loose): Loose | null {
  const m = singleModule(card);
  return m && moduleSlots(m).length ? m : null;
}

/**
 * A module path that starts at the card itself (`['layout','rows',r,'columns',c,'modules',m,…]`)
 * instead of at the card's one module. Cards that hold several modules use these.
 */
export const isCardPath = (rel: ConfigPath): boolean => rel[0] === 'layout';

/** `rel` as a path from the card, whichever way it was written. */
export const fromCard = (rel: ConfigPath): ConfigPath =>
  isCardPath(rel) ? rel : [...CARD_ROOT, ...rel];
const fromCardPath = fromCard;

/** One module of a card that holds several, with where it sits. */
export interface CardModuleRef {
  rel: ConfigPath;
  module: Loose;
  row: number;
  column: number;
}

/**
 * The modules placed straight in the rows and columns of an Ultra Card that is
 * NOT a one-module card (those are edited as the card itself). Empty otherwise.
 */
export function cardModules(card: Loose): CardModuleRef[] {
  if (!card || !isUltraCardType(card.type) || singleModule(card)) return [];
  const out: CardModuleRef[] = [];
  const rows = Array.isArray(card.layout?.rows) ? card.layout.rows : [];
  rows.forEach((r: Loose, row: number) => {
    const cols = Array.isArray(r?.columns) ? r.columns : [];
    cols.forEach((c: Loose, column: number) => {
      const mods = Array.isArray(c?.modules) ? c.modules : [];
      mods.forEach((module: Loose, m: number) => {
        if (module)
          out.push({
            rel: ['layout', 'rows', row, 'columns', column, 'modules', m],
            module,
            row,
            column,
          });
      });
    });
  });
  return out;
}

/** The module at `rel` (a path from the card's one module; `[]` is that module itself). */
export function moduleAt(card: Loose, rel: ConfigPath): Loose | null {
  if (isCardPath(rel))
    return card && isUltraCardType(card.type) ? (getAt(card, rel) ?? null) : null;
  const root = singleModule(card);
  if (!root) return null;
  return rel.length ? (getAt(root, rel) ?? null) : root;
}

/** Children of a container card's first list, in order. */
export function containerChildren(card: Loose): Loose[] {
  const m = containerModule(card);
  if (!m) return [];
  const list = getAt(m, moduleSlots(m)[0].path);
  return Array.isArray(list) ? list : [];
}

/** How many modules sit anywhere inside a container card. */
export function countInside(module: Loose): number {
  let n = 0;
  for (const slot of moduleSlots(module)) {
    const list = getAt(module, slot.path);
    if (Array.isArray(list)) for (const m of list) n += 1 + countInside(m);
  }
  return n;
}

const newModuleId = (type: string): string =>
  `${type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

/** A card turned into modules, so it can live inside a container. */
export function cardAsModules(card: Loose): Loose[] {
  if (!card) return [];
  if (isUltraCardType(card.type)) {
    const out: Loose[] = [];
    for (const row of card.layout?.rows ?? [])
      for (const col of row?.columns ?? []) for (const m of col?.modules ?? []) if (m) out.push(m);
    return out;
  }
  const { view_layout: _v, grid_options: _g, layout_options: _l, ...config } = card;
  return [
    {
      id: newModuleId('external_card'),
      type: 'external_card',
      card_type: String(card.type ?? '').startsWith('custom:')
        ? String(card.type).slice(7)
        : `hui-${String(card.type ?? '')}-card`,
      card_config: config,
    },
  ];
}

/** A module turned back into a card of its own. */
export function moduleAsCard(module: Loose): Record<string, Loose> {
  if (
    module?.type === 'external_card' &&
    module.card_config &&
    typeof module.card_config === 'object'
  ) {
    return { ...module.card_config };
  }
  return {
    type: 'custom:ultra-card',
    _config_version: 2,
    card_padding: 16,
    layout: { rows: [{ id: 'row1', columns: [{ id: 'col1', modules: [module] }] }] },
  };
}

/** Every module id used anywhere in a card. */
function idsIn(module: Loose, out = new Set<string>()): Set<string> {
  if (module?.id) out.add(module.id);
  for (const slot of moduleSlots(module)) {
    const list = getAt(module, slot.path);
    if (Array.isArray(list)) for (const m of list) idsIn(m, out);
  }
  return out;
}

/** Give modules fresh ids where they would clash with ones already in the card. */
function withFreeIds(incoming: Loose[], used: Set<string>): Loose[] {
  return incoming.map(m => {
    if (!m || !used.has(m.id)) {
      if (m?.id) used.add(m.id);
      return m;
    }
    const id = newModuleId(String(m.type ?? 'module'));
    used.add(id);
    return { ...m, id };
  });
}

const samePathPrefix = (prefix: ConfigPath, path: ConfigPath): boolean =>
  prefix.length <= path.length && prefix.every((k, i) => k === path[i]);

/** Put modules into the list at `slot` (a path from the card's module) of the card at `cardPath`. */
export function addToSlot(
  config: Loose,
  cardPath: ConfigPath,
  slot: ConfigPath,
  modules: Loose[],
  index?: number
): Loose {
  const full = [...cardPath, ...fromCard(slot)];
  const current = getAt(config, full);
  const list: Loose[] = Array.isArray(current) ? [...current] : [];
  const host = getAt(config, cardPath);
  const used = idsIn(singleModule(host));
  for (const m of cardModules(host)) idsIn(m.module, used);
  const fresh = withFreeIds(modules, used);
  const at = index === undefined || index < 0 || index > list.length ? list.length : index;
  list.splice(at, 0, ...fresh);
  return setAt(config, full, list);
}

/** The first list of the module at `rel` inside a card, or null when it holds nothing. */
export function firstSlot(card: Loose, rel: ConfigPath = []): ConfigPath | null {
  const m = moduleAt(card, rel);
  const slots = m ? moduleSlots(m) : [];
  return slots.length ? [...rel, ...slots[0].path] : null;
}

/**
 * Move the card at `from` into the container card at `to` (both in the list at
 * `listPath`), into `slot` or the container's first list. Returns the new
 * config, where the container ended up and where the new child is.
 */
export function moveCardIntoContainer(
  config: Loose,
  listPath: ConfigPath,
  from: number,
  to: number,
  slot?: ConfigPath
): { config: Loose; container: number; child: ConfigPath } | null {
  const list = getAt(config, listPath);
  if (!Array.isArray(list) || from === to || !list[from] || !containerModule(list[to])) return null;
  const target = slot ?? firstSlot(list[to]);
  if (!target) return null;
  const incoming = cardAsModules(list[from]);
  if (!incoming.length) return null;
  const before = getAt(singleModule(list[to]), target);
  const at = Array.isArray(before) ? before.length : 0;
  let next = addToSlot(config, [...listPath, to], target, incoming);
  next = removeAt(next, [...listPath, from]);
  return { config: next, container: from < to ? to - 1 : to, child: [...target, at] };
}

/** Take the module at `rel` out of the container card at `cardPath`. */
export function takeChildOut(
  config: Loose,
  cardPath: ConfigPath,
  rel: ConfigPath
): { config: Loose; module: Loose } | null {
  if (!rel.length) return null;
  const module = moduleAt(getAt(config, cardPath), rel);
  if (!module) return null;
  return { config: removeAt(config, [...cardPath, ...fromCard(rel)]), module };
}

/**
 * Move the module at `rel` of card `fromCard` into `slot` of card `toCard`
 * (at `index`, or the end). Works inside one card too. Null when it would put a
 * container inside itself.
 */
export function moveModule(
  config: Loose,
  listPath: ConfigPath,
  fromCard: number,
  rel: ConfigPath,
  toCard: number,
  slot: ConfigPath,
  index?: number
): { config: Loose; child: ConfigPath } | null {
  const list = getAt(config, listPath);
  if (!Array.isArray(list) || !rel.length) return null;
  const module = moduleAt(list[fromCard], rel);
  const fits = isCardPath(slot)
    ? isUltraCardType(list[toCard]?.type)
    : !!containerModule(list[toCard]);
  if (!module || !fits) return null;
  const same = fromCard === toCard;
  if (same && samePathPrefix(rel, slot)) return null;
  if (same && isCardPath(rel) !== isCardPath(slot)) return null;
  const fromList = rel.slice(0, -1);
  const fromIndex = rel[rel.length - 1] as number;
  const sameList = same && fromList.length === slot.length && samePathPrefix(fromList, slot);
  const target = getAt(list[toCard], fromCardPath(slot));
  const size = Array.isArray(target) ? target.length : 0;
  let at = index === undefined || index < 0 || index > size ? size : index;
  let dest = slot;
  if (sameList) {
    if (at > fromIndex) at -= 1;
    if (at === fromIndex) return { config, child: rel };
  } else if (same && samePathPrefix(fromList, slot) && slot.length > fromList.length) {
    // The target list sits under a later sibling of the moved module: its index shifts by one.
    const key = slot[fromList.length];
    if (typeof key === 'number' && key > fromIndex) {
      dest = [...slot];
      dest[fromList.length] = key - 1;
    }
  }
  const removed = removeAt(config, [...listPath, fromCard, ...fromCardPath(rel)]);
  const next = addToSlot(removed, [...listPath, toCard], dest, [module], at);
  return { config: next, child: [...dest, at] };
}

/** Remove several items of one list at once. */
export function removeIndices(config: Loose, listPath: ConfigPath, indices: number[]): Loose {
  const list = getAt(config, listPath);
  if (!Array.isArray(list)) return config;
  const drop = new Set(indices);
  return setAt(
    config,
    listPath,
    list.filter((_, i) => !drop.has(i))
  );
}

/** Card-level look settings of an Ultra Card that Studio can set on many cards at once. */
export const GROUP_LOOK_KEYS = [
  'card_transparent',
  'card_background',
  'card_border_radius',
  'card_border_width',
  'card_border_color',
  'card_padding',
  'card_shadow_enabled',
] as const;

/** Indices (of `indices`) whose card is an Ultra Card. */
export function ultraCardsAmong(config: Loose, listPath: ConfigPath, indices: number[]): number[] {
  const cards = getAt(config, listPath);
  if (!Array.isArray(cards)) return [];
  return indices.filter(i => isUltraCardType(cards[i]?.type));
}

/** The value every listed card has for `key`, or undefined when they differ or none has it. */
export function sharedCardValue(
  config: Loose,
  listPath: ConfigPath,
  indices: number[],
  key: string
): unknown {
  const cards = getAt(config, listPath);
  if (!Array.isArray(cards) || !indices.length) return undefined;
  const first = cards[indices[0]]?.[key];
  return indices.every(i => cards[i]?.[key] === first) ? first : undefined;
}

/** Set (or with `undefined`, clear) card-level keys on every Ultra Card among `indices`. */
export function patchUltraCards(
  config: Loose,
  listPath: ConfigPath,
  indices: number[],
  patch: Record<string, unknown>
): Loose {
  let next = config;
  for (const i of ultraCardsAmong(config, listPath, indices)) {
    const card = { ...(getAt(next, [...listPath, i]) as Loose) };
    let changed = false;
    for (const [k, v] of Object.entries(patch)) {
      if (card[k] === v) continue;
      if (v === undefined) delete card[k];
      else card[k] = v;
      changed = true;
    }
    if (changed) next = setAt(next, [...listPath, i], card);
  }
  return next;
}

/**
 * A stand-in card that holds only the module at `rel` of `card`, so the card's
 * own settings form can edit a module however deep it sits. Null when there is
 * no module there.
 */
export function soloCard(card: Loose, rel: ConfigPath): Loose | null {
  const module = moduleAt(card, rel);
  const row = card?.layout?.rows?.[0];
  const column = row?.columns?.[0];
  if (!module || !row || !column) return null;
  return {
    ...card,
    layout: {
      ...card.layout,
      rows: [{ ...row, columns: [{ ...column, modules: [module] }] }],
    },
  };
}

/** Put the module a stand-in card (see `soloCard`) now holds back at `rel` of the real card. */
export function withSoloModule(card: Loose, rel: ConfigPath, solo: Loose): Loose | null {
  const module = solo?.layout?.rows?.[0]?.columns?.[0]?.modules?.[0];
  if (!module || !moduleAt(card, rel)) return null;
  return setAt(card, fromCard(rel), module);
}
