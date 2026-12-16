/**
 * Starter entities for newly added modules.
 *
 * A brand-new module used to arrive empty ("Configure entity") even when the
 * user's Home Assistant has an obvious match, e.g. adding Weather with a
 * weather entity right there. This fills the module's main entity field with a
 * real, available entity of the right kind so the module shows something useful
 * straight away. It only fills fields that are empty (or point at an entity that
 * does not exist), never overwrites a choice, and returns the module unchanged
 * when nothing fits.
 */
import type { HomeAssistant } from '../ha/types';

type States = HomeAssistant['states'];

const isUsable = (states: States, id: string): boolean => {
  const s = states[id]?.state;
  return !!s && s !== 'unavailable' && s !== 'unknown';
};

/** A state that is a plain number. Timestamps such as "2026-12-16T07:12:00+00:00" are not. */
export const isNumericState = (state: string | undefined): boolean => {
  if (state === undefined || state === null) return false;
  const trimmed = String(state).trim();
  if (trimmed === '') return false;
  return Number.isFinite(Number(trimmed));
};

const isNumericSensor = (states: States, id: string): boolean => {
  if (!id.startsWith('sensor.')) return false;
  const st = states[id];
  if (!st || !isNumericState(st.state)) return false;
  return st.attributes?.device_class !== 'timestamp';
};

/** First usable entity in one of the given domains (domains in priority order). */
export function pickEntityByDomain(hass: HomeAssistant | undefined, domains: string[]): string {
  const states = hass?.states;
  if (!states) return '';
  const ids = Object.keys(states).sort();
  for (const domain of domains) {
    const match = ids.find(id => id.startsWith(`${domain}.`) && isUsable(states, id));
    if (match) return match;
  }
  // Nothing with a known state (e.g. a person without trackers reads "unknown"):
  // still better than an empty module, as long as it isn't unavailable.
  for (const domain of domains) {
    const match = ids.find(
      id => id.startsWith(`${domain}.`) && states[id]?.state !== 'unavailable'
    );
    if (match) return match;
  }
  return '';
}

/**
 * A numeric sensor, preferring the given device classes in order (then anything
 * with a unit, then any number).
 */
export function pickNumericSensor(
  hass: HomeAssistant | undefined,
  preferredDeviceClasses: string[] = []
): string {
  const states = hass?.states;
  if (!states) return '';
  const numeric = Object.keys(states)
    .sort()
    .filter(id => isNumericSensor(states, id));
  for (const dc of preferredDeviceClasses) {
    const match = numeric.find(id => states[id].attributes?.device_class === dc);
    if (match) return match;
  }
  return (
    numeric.find(id => !!states[id].attributes?.unit_of_measurement) ?? numeric[0] ?? ''
  );
}

const exists = (hass: HomeAssistant | undefined, id: unknown): boolean =>
  typeof id === 'string' && id !== '' && !!hass?.states?.[id];

/** Modules whose main control is a single `entity` of one domain. */
const SINGLE_ENTITY_DOMAINS: Record<string, string[]> = {
  camera: ['camera'],
  cover: ['cover'],
  fan: ['fan'],
  lock: ['lock'],
  humidifier: ['humidifier'],
  todo_list: ['todo'],
  media_player: ['media_player'],
};

/** The fields this file reads or fills, across the module types it knows. */
interface StarterFields {
  type?: string;
  entity?: string;
  weather_entity?: string;
  person_entity?: string;
  data_source?: string;
  entities?: Array<{ entity?: string } & Record<string, unknown>>;
  info_entities?: Array<{ entity?: string; name?: string; icon?: string }>;
  presets?: Array<{ entities?: string[]; name?: string }>;
}

/**
 * Fill the main entity of a freshly created module from the user's own entities.
 * Mutates and returns `module` for convenience.
 */
export function fillStarterEntities<T>(module: T, hass: HomeAssistant | undefined): T {
  const m = module as unknown as StarterFields;
  if (!m || typeof m !== 'object' || !hass?.states) return module;

  const singleDomains = m.type ? SINGLE_ENTITY_DOMAINS[m.type] : undefined;
  if (singleDomains) {
    if (!exists(hass, m.entity)) {
      const pick = pickEntityByDomain(hass, singleDomains);
      if (pick) m.entity = pick;
    }
    return module;
  }

  switch (m.type) {
    case 'weather':
      if (!exists(hass, m.weather_entity)) {
        const pick = pickEntityByDomain(hass, ['weather']);
        if (pick) m.weather_entity = pick;
      }
      break;
    case 'people':
      if (!exists(hass, m.person_entity)) {
        const pick = pickEntityByDomain(hass, ['person']);
        if (pick) m.person_entity = pick;
      }
      break;
    case 'gauge':
      if (!exists(hass, m.entity) || !isNumericSensor(hass.states, m.entity as string)) {
        const pick = pickNumericSensor(hass, ['battery', 'humidity', 'temperature']);
        if (pick) m.entity = pick;
      }
      break;
    case 'bar':
      if (!exists(hass, m.entity)) {
        const pick = pickNumericSensor(hass, ['battery', 'humidity']);
        if (pick) m.entity = pick;
      }
      break;
    case 'info': {
      const first = Array.isArray(m.info_entities) ? m.info_entities[0] : undefined;
      if (first && !exists(hass, first.entity)) {
        const temp = pickNumericSensor(hass, ['temperature']);
        const isTemp = !!temp && hass.states[temp]?.attributes?.device_class === 'temperature';
        if (temp) {
          first.entity = temp;
          if (!isTemp) {
            // The sample name/icon say "Temperature"; let the real entity speak for itself.
            delete first.name;
            delete first.icon;
          }
        }
      }
      break;
    }
    case 'graphs':
      if (
        (m.data_source ?? 'history') === 'history' &&
        Array.isArray(m.entities) &&
        m.entities.length === 0
      ) {
        const pick = pickNumericSensor(hass, ['temperature', 'power', 'energy', 'humidity']);
        if (pick) {
          m.entities = [
            {
              id: `entity-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              entity: pick,
              name: '',
              attribute: '',
              show_points: true,
              fill_area: true,
              line_width: 2,
              line_style: 'solid',
            },
          ];
        }
      }
      break;
    case 'light': {
      const preset = Array.isArray(m.presets) ? m.presets[0] : undefined;
      if (preset && Array.isArray(preset.entities) && preset.entities.length === 0) {
        const pick = pickEntityByDomain(hass, ['light']);
        if (pick) {
          preset.entities = [pick];
          // Name the starter button after the light it controls.
          const friendly = hass.states[pick]?.attributes?.friendly_name;
          if (preset.name === 'Light' && typeof friendly === 'string' && friendly.trim()) {
            preset.name = friendly.trim();
          }
        }
      }
      break;
    }
    case 'status_summary': {
      const first = Array.isArray(m.entities) ? m.entities[0] : undefined;
      if (first && !exists(hass, first.entity)) {
        const pick = pickEntityByDomain(hass, ['binary_sensor', 'light', 'switch']);
        if (pick) first.entity = pick;
      }
      break;
    }
  }
  return module;
}

/**
 * True when the layout is still the untouched starter card that getStubConfig
 * makes (the "Ultra Card" title plus starter icons or hint), or has no modules
 * at all. Applying a preset then replaces it instead of stacking the preset
 * under content nobody asked for.
 */
interface StarterModule {
  type?: string;
  text?: string;
  design?: unknown;
  icon?: string;
  icons?: Array<{ id?: string }>;
}
interface StarterLayout {
  rows?: Array<{ columns?: Array<{ modules?: StarterModule[] }> }>;
}

export function isUntouchedStarterLayout(layout: { rows?: readonly object[] } | undefined): boolean {
  const rows = (layout?.rows ?? []) as NonNullable<StarterLayout['rows']>;
  const modules = rows.flatMap(r => (r?.columns ?? []).flatMap(c => c?.modules ?? []));
  if (modules.length === 0) return true;
  if (rows.length !== 1 || (rows[0]?.columns ?? []).length !== 1 || modules.length !== 2) {
    return false;
  }
  const [title, second] = modules;
  const titleIsStub =
    title?.type === 'text' && title.text === 'Ultra Card' && !title.design && !title.icon;
  if (!titleIsStub) return false;
  if (second?.type === 'icon') {
    const icons = Array.isArray(second.icons) ? second.icons : [];
    return icons.length > 0 && icons.every(i => String(i?.id ?? '').startsWith('stub_icon_'));
  }
  return second?.type === 'text' && second.text === 'Open the editor to start building';
}
