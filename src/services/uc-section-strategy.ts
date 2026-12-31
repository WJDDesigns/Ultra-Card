/**
 * Home Assistant "automatic" sections (section strategies) inside a Custom YAML Card.
 *
 * HA 2026 lets you add a device to a sections dashboard from its device page. That
 * creates a section with no `type` and no `cards`, just a strategy:
 *
 *   strategy:
 *     type: device
 *     device_id: 29f5e1b8...
 *
 * HA expands it into a grid section (heading + tiles) when the view loads. Pasted into
 * a Custom YAML Card it used to render nothing, because there is no card type. This
 * module expands the strategy the same way HA does and renders the result as cards.
 */

import type { HomeAssistant } from '../ha/types';

// Section and card configs are free-form Lovelace YAML.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loose = any;

/** Tag of the card element registered below. */
export const UC_SECTION_STRATEGY_CARD_TAG = 'uc-section-strategy-card';

/** Card types that mean "no real card type yet" (the Custom YAML Card placeholder). */
const PLACEHOLDER_TYPES = new Set(['', 'custom-yaml-card', 'custom:custom-yaml-card', 'grid']);

const BUILTIN_SECTION_STRATEGIES = new Set(['device', 'entities', 'common-controls']);
const CUSTOM_PREFIX = 'custom:';
const MAX_WAIT_STRATEGY_LOAD = 5000;

export interface SectionStrategyConfig {
  type: string;
  [key: string]: Loose;
}

/**
 * True when a pasted config is an HA section driven by a strategy rather than a card.
 * A config that names a real card type keeps working as that card.
 */
export function isSectionStrategyConfig(config: Loose, cardType?: string): boolean {
  if (!config || typeof config !== 'object' || Array.isArray(config)) return false;
  const strategy = config.strategy;
  if (!strategy || typeof strategy !== 'object' || typeof strategy.type !== 'string') {
    return false;
  }
  if (!strategy.type.trim()) return false;
  const configType = typeof config.type === 'string' ? config.type : '';
  const moduleType = typeof cardType === 'string' ? cardType : '';
  return PLACEHOLDER_TYPES.has(configType) && PLACEHOLDER_TYPES.has(moduleType);
}

/** Card config used to render a section strategy through the external card pipeline. */
export function sectionStrategyCardConfig(config: Loose): Record<string, Loose> {
  const { type: _type, cards: _cards, ...rest } = config || {};
  return { ...rest, type: `custom:${UC_SECTION_STRATEGY_CARD_TAG}` };
}

function strategyTags(strategyType: string): string[] {
  if (BUILTIN_SECTION_STRATEGIES.has(strategyType)) {
    return [`${strategyType}-section-strategy`];
  }
  if (strategyType.startsWith(CUSTOM_PREFIX)) {
    const name = strategyType.slice(CUSTOM_PREFIX.length);
    return [`ll-strategy-section-${name}`, `ll-strategy-${name}`];
  }
  return [];
}

function loadedStrategy(tags: string[]): Loose {
  for (const tag of tags) {
    const cls = customElements.get(tag) as Loose;
    if (cls && typeof cls.generate === 'function') return cls;
  }
  return undefined;
}

async function waitForStrategy(tags: string[]): Promise<Loose> {
  const existing = loadedStrategy(tags);
  if (existing || !tags.length) return existing;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      ...tags.map(tag => customElements.whenDefined(tag)),
      new Promise<void>(resolve => {
        timer = setTimeout(resolve, MAX_WAIT_STRATEGY_LOAD);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
  return loadedStrategy(tags);
}

// ---------------------------------------------------------------------------
// Fallback for the device strategy, used when HA has not loaded its own
// (it only loads it for dashboards that already contain a device section).
// Mirrors home-assistant/frontend src/panels/lovelace/strategies/device.
// ---------------------------------------------------------------------------

const DEVICE_SECTION_CATEGORIES = ['control', 'sensor', 'event', 'config', 'diagnostic'];
const DEFAULT_DEVICE_SECTION_CATEGORIES = ['control', 'sensor'];
const SENSOR_DOMAINS = [
  'sensor',
  'binary_sensor',
  'calendar',
  'camera',
  'device_tracker',
  'image',
  'weather',
];
const ASSIST_DOMAINS = ['assist_satellite', 'conversation', 'stt', 'tts'];
const BATTERY_DOMAINS = ['sensor', 'binary_sensor'];

const CATEGORY_NAMES: Record<string, string> = {
  control: 'Controls',
  sensor: 'Sensors',
  event: 'Events',
  config: 'Configuration',
  diagnostic: 'Diagnostic',
};

const domainOf = (entityId: string) => entityId.split('.')[0];

export function deviceEntityCategory(entry: {
  entity_id: string;
  entity_category?: string | null;
}): string {
  const domain = domainOf(entry.entity_id);
  if (ASSIST_DOMAINS.includes(domain)) return 'assist';
  if (domain === 'event' || domain === 'notify') return domain;
  if (entry.entity_category) return entry.entity_category;
  if (SENSOR_DOMAINS.includes(domain)) return 'sensor';
  return 'control';
}

function entryName(hass: Loose, entry: Loose): string {
  return (
    entry.name ||
    hass.states?.[entry.entity_id]?.attributes?.friendly_name ||
    entry.original_name ||
    entry.entity_id
  );
}

function deviceName(device: Loose): string {
  return device?.name_by_user || device?.name || '';
}

function translate(hass: Loose, key: string, fallback: string): string {
  try {
    const value = typeof hass?.localize === 'function' ? hass.localize(key) : '';
    return value || fallback;
  } catch {
    return fallback;
  }
}

export function generateDeviceSectionFallback(config: SectionStrategyConfig, hass: Loose): Loose {
  const section: Loose = { type: 'grid', cards: [] };
  const devices = hass?.devices || {};
  const device = config.device_id ? devices[config.device_id] : undefined;

  if (!device) {
    section.cards.push({
      type: 'markdown',
      content: config.device_id
        ? translate(hass, 'ui.panel.lovelace.strategy.device.device_not_found', 'Device not found.')
        : translate(hass, 'ui.panel.lovelace.strategy.device.no_device', 'No device selected.'),
    });
    return section;
  }

  const heading = config.heading ?? 'device';
  const categories: string[] = Array.isArray(config.categories)
    ? config.categories
    : DEFAULT_DEVICE_SECTION_CATEGORIES;
  const excluded: string[] = Array.isArray(config.exclude_entities) ? config.exclude_entities : [];
  const lang = hass?.locale?.language || 'en';

  const entries = Object.values(hass?.entities || {})
    .filter(
      (entry: Loose) =>
        entry.device_id === device.id && !entry.hidden && !excluded.includes(entry.entity_id)
    )
    .sort((a: Loose, b: Loose) =>
      entryName(hass, a).localeCompare(entryName(hass, b), lang)
    ) as Loose[];

  const batteryEntry =
    heading !== 'none'
      ? entries
          .filter(entry => {
            const state = hass.states?.[entry.entity_id];
            return (
              state?.attributes?.device_class === 'battery' &&
              BATTERY_DOMAINS.includes(domainOf(entry.entity_id))
            );
          })
          .sort(
            (a, b) =>
              BATTERY_DOMAINS.indexOf(domainOf(a.entity_id)) -
              BATTERY_DOMAINS.indexOf(domainOf(b.entity_id))
          )[0]
      : undefined;

  if (heading !== 'none') {
    const parts: string[] = [];
    if (heading === 'area') {
      const areaId = device.area_id;
      const area = areaId ? hass.areas?.[areaId] : undefined;
      if (area?.name) parts.push(area.name);
    }
    if (device.next_name_part === 'parent_device' && device.parent_device_id) {
      const parent = devices[device.parent_device_id];
      if (deviceName(parent)) parts.push(deviceName(parent));
    }
    parts.push(
      deviceName(device) ||
        translate(hass, 'ui.components.device-picker.unnamed_device', 'Unnamed device')
    );
    section.cards.push({
      type: 'heading',
      heading: parts.join(' · '),
      tap_action: hass.user?.is_admin
        ? { action: 'navigate', navigation_path: `/config/devices/device/${device.id}` }
        : { action: 'none' },
      badges: batteryEntry
        ? [{ type: 'entity', entity: batteryEntry.entity_id, tap_action: { action: 'more-info' } }]
        : [],
    });
  }

  const byCategory = new Map<string, string[]>();
  for (const entry of entries) {
    if (entry === batteryEntry) continue;
    const category = deviceEntityCategory(entry);
    if (!categories.includes(category)) continue;
    if (!byCategory.has(category)) byCategory.set(category, []);
    byCategory.get(category)?.push(entry.entity_id);
  }

  const shown = DEVICE_SECTION_CATEGORIES.filter(category => byCategory.has(category));
  const showNames = !!config.group_by_category && shown.length > 1;
  const categoryName = (category: string) =>
    translate(
      hass,
      `ui.panel.lovelace.strategy.device.categories.${category}`,
      CATEGORY_NAMES[category] || category
    );

  if (config.display === 'list') {
    if (!shown.length) return section;
    section.cards.push({
      type: 'entities',
      entities: shown.flatMap(category => [
        ...(showNames ? [{ type: 'section', label: categoryName(category) }] : []),
        ...(byCategory.get(category) || []).map(entity => ({ entity, name: { type: 'entity' } })),
      ]),
    });
    return section;
  }

  for (const category of shown) {
    if (showNames) {
      section.cards.push({
        type: 'heading',
        heading_style: 'subtitle',
        heading: categoryName(category),
      });
    }
    section.cards.push(
      ...(byCategory.get(category) || []).map(entity => ({
        type: 'tile',
        entity,
        name: { type: 'entity' },
      }))
    );
  }
  return section;
}

/** Expand a section strategy to a section config (`{ type: 'grid', cards: [...] }`). */
export async function generateSectionFromStrategy(
  strategy: SectionStrategyConfig,
  hass: HomeAssistant | Loose
): Promise<Loose> {
  const type = strategy?.type;
  if (!type) throw new Error('No strategy type found');

  const tags = strategyTags(type);
  // Built-in strategies are registered once HA has used them, custom ones by their resource.
  const cls = BUILTIN_SECTION_STRATEGIES.has(type)
    ? loadedStrategy(tags)
    : await waitForStrategy(tags);

  if (cls) {
    const { options: _options, ...clean } = strategy;
    return cls.generate(clean, hass);
  }
  if (type === 'device') {
    return generateDeviceSectionFallback(strategy, hass);
  }
  if (BUILTIN_SECTION_STRATEGIES.has(type)) {
    throw new Error(
      `Home Assistant has not loaded the "${type}" section yet. Convert the section to manual in Home Assistant and paste its cards instead.`
    );
  }
  throw new Error(`Unknown section strategy "${type}"`);
}

/** Cards that take a whole row in a sections grid. */
const FULL_WIDTH_TYPES = new Set(['heading', 'markdown', 'entities', 'vertical-stack', 'grid']);

function isFullWidth(card: Loose): boolean {
  const cols = card?.grid_options?.columns;
  if (cols === 'full' || (typeof cols === 'number' && cols >= 12)) return true;
  return FULL_WIDTH_TYPES.has(card?.type);
}

/**
 * Turn a generated section into one card. HA lays tiles out two per row in a
 * section, headings and lists span the row; a vertical stack of grids matches that.
 */
export function sectionToCardConfig(section: Loose): Loose {
  const cards: Loose[] = Array.isArray(section?.cards) ? section.cards : [];
  const stack: Loose[] = [];
  let run: Loose[] = [];
  const flush = () => {
    if (!run.length) return;
    stack.push(run.length === 1 ? run[0] : { type: 'grid', columns: 2, square: false, cards: run });
    run = [];
  };
  for (const card of cards) {
    if (isFullWidth(card)) {
      flush();
      stack.push(card);
    } else {
      run.push(card);
    }
  }
  flush();
  if (stack.length === 1) return stack[0];
  return { type: 'vertical-stack', cards: stack };
}

// ---------------------------------------------------------------------------
// Card element
// ---------------------------------------------------------------------------

async function createLovelaceCard(config: Loose, hass: Loose): Promise<HTMLElement> {
  const loader = (window as Loose).loadCardHelpers;
  if (typeof loader === 'function') {
    try {
      const helpers = await loader();
      const el = helpers.createCardElement(config) as Loose;
      if (hass) el.hass = hass;
      return el;
    } catch {
      // fall through to hui-card
    }
  }
  const wrapper = document.createElement('hui-card') as Loose;
  wrapper.config = config;
  if (hass) wrapper.hass = hass;
  if (typeof wrapper.load === 'function') wrapper.load();
  return wrapper;
}

class UcSectionStrategyCard extends HTMLElement {
  private _config: Loose;
  private _hass: Loose;
  private _card: Loose;
  private _generatedKey = '';
  private _generating = false;
  private _pending = false;
  private _renderToken = 0;

  setConfig(config: Loose): void {
    if (!config?.strategy || typeof config.strategy.type !== 'string') {
      throw new Error('A section strategy needs strategy.type');
    }
    const changed = JSON.stringify(config.strategy) !== JSON.stringify(this._config?.strategy);
    this._config = config;
    if (changed) {
      this._generatedKey = '';
      this._maybeGenerate();
    }
  }

  set hass(hass: Loose) {
    this._hass = hass;
    if (this._card) this._card.hass = hass;
    this._maybeGenerate();
  }

  get hass(): Loose {
    return this._hass;
  }

  getCardSize(): number {
    const size = this._card?.getCardSize?.();
    return typeof size === 'number' ? size : 3;
  }

  connectedCallback(): void {
    this.style.display = 'block';
    this._maybeGenerate();
  }

  /** Regenerate when the config or the registries it reads change. */
  private _key(): string {
    const h = this._hass;
    if (!h || !this._config) return '';
    const ids = (obj: Loose) => (obj ? Object.keys(obj).length : 0);
    const device = this._config.strategy?.device_id
      ? h.devices?.[this._config.strategy.device_id]
      : undefined;
    return JSON.stringify([
      this._config.strategy,
      ids(h.entities),
      ids(h.devices),
      ids(h.areas),
      device?.name_by_user,
      device?.name,
      device?.area_id,
      h.locale?.language,
    ]);
  }

  private async _maybeGenerate(): Promise<void> {
    const key = this._key();
    if (!key || key === this._generatedKey) return;
    if (this._generating) {
      this._pending = true;
      return;
    }
    this._generating = true;
    this._generatedKey = key;
    const token = ++this._renderToken;
    try {
      let cardConfig: Loose;
      try {
        const section = await generateSectionFromStrategy(this._config.strategy, this._hass);
        cardConfig = sectionToCardConfig(section);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        cardConfig = {
          type: 'markdown',
          content: `Error loading the section strategy:\n> ${message}`,
        };
      }
      if (token !== this._renderToken) return;
      const card = await createLovelaceCard(cardConfig, this._hass);
      if (token !== this._renderToken) return;
      this._card = card;
      this.replaceChildren(card);
    } finally {
      this._generating = false;
      if (this._pending) {
        this._pending = false;
        this._maybeGenerate();
      }
    }
  }
}

if (typeof customElements !== 'undefined' && !customElements.get(UC_SECTION_STRATEGY_CARD_TAG)) {
  customElements.define(UC_SECTION_STRATEGY_CARD_TAG, UcSectionStrategyCard);
}
