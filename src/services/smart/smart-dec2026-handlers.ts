import type { SmartSanitizeHass } from '../uc-smart-module-sanitizer';
import { defaultDisplayActions, entityExists, numberInRange, oneOf, type SmartModule } from './smart-sanitize-utils';
import type { SmartBuildContext, SmartModuleHandlers, SmartSanitizeModuleContext } from './smart-module-types';

/**
 * Smart-composer handlers for the Dec 2026 modules (vehicle, TV remote, lawn
 * mower, bin collection, scheduler, detection events, Assist chat, daily
 * briefing, anomaly watch, right now, family board).
 *
 * Most of these modules discover their own entities, so the sanitizers mainly
 * check that any entity the planner names really exists and has the right
 * domain, and clamp the few enum / number options.
 */

function entityOf(hass: SmartSanitizeHass, value: unknown, domains: string[]): string {
  const id = String(value || '').trim();
  if (!id || !entityExists(hass, id)) return '';
  return domains.some(d => id.startsWith(`${d}.`)) ? id : '';
}

function entityList(hass: SmartSanitizeHass, value: unknown, domains: string[]): string[] {
  return (Array.isArray(value) ? value : []).map(v => entityOf(hass, v, domains)).filter(Boolean);
}

function base(type: string, id: string, module: SmartModule): SmartModule {
  return {
    id,
    type,
    ...(typeof module.title === 'string' ? { title: module.title } : {}),
    ...defaultDisplayActions(),
  };
}

function wrap(
  fn: (module: SmartModule, hass: SmartSanitizeHass, id: string) => SmartModule | null
): (raw: unknown, ctx: SmartSanitizeModuleContext) => SmartModule | null {
  return (raw, ctx) => (raw && typeof raw === 'object' ? fn(raw as SmartModule, ctx.hass, ctx.id) : null);
}

function builder(
  type: string,
  fn: (module: SmartModule, hass: SmartSanitizeHass, id: string) => SmartModule | null,
  entityKey?: string
): (ctx: SmartBuildContext) => SmartModule | null {
  return ctx => {
    const raw: SmartModule = { type };
    if (entityKey && ctx.entity) raw[entityKey] = ctx.entity.entityId;
    if (ctx.entities?.length) raw.entities = ctx.entities.map(e => e.entityId);
    return fn(raw, ctx.hass, ctx.id);
  };
}

const VEHICLE_SENSOR_KEYS = [
  'range_entity',
  'charging_entity',
  'charger_power_entity',
  'charge_limit_entity',
  'charge_switch_entity',
  'lock_entity',
  'climate_entity',
  'location_entity',
  'odometer_entity',
  'doors_entity',
  'time_to_full_entity',
];

function sanitizeVehicle(module: SmartModule, hass: SmartSanitizeHass, id: string): SmartModule | null {
  const battery = entityOf(hass, module.battery_entity || module.entity, ['sensor', 'number', 'input_number']);
  if (!battery) return null;
  const out: SmartModule = { ...base('vehicle', id, module), battery_entity: battery, name: String(module.name || '') };
  for (const key of VEHICLE_SENSOR_KEYS) {
    const v = entityOf(hass, module[key], ['sensor', 'binary_sensor', 'number', 'switch', 'lock', 'climate', 'device_tracker', 'button']);
    if (v) out[key] = v;
  }
  out.layout = oneOf(module.layout, ['standard', 'compact'] as const, 'standard');
  return out;
}

function sanitizeTvRemote(module: SmartModule, hass: SmartSanitizeHass, id: string): SmartModule | null {
  const entity = entityOf(hass, module.entity, ['remote', 'media_player']);
  if (!entity) return null;
  const mp = entityOf(hass, module.media_player_entity, ['media_player']);
  return {
    ...base('tv_remote', id, module),
    entity,
    ...(mp ? { media_player_entity: mp } : {}),
    dpad_style: oneOf(module.dpad_style, ['circle', 'buttons'] as const, 'circle'),
    app_shortcuts: [],
  };
}

function sanitizeLawnMower(module: SmartModule, hass: SmartSanitizeHass, id: string): SmartModule | null {
  const entity = entityOf(hass, module.entity, ['lawn_mower']);
  if (!entity) return null;
  return { ...base('lawn_mower', id, module), entity, show_stats: true };
}

function sanitizeBins(module: SmartModule, hass: SmartSanitizeHass, id: string): SmartModule | null {
  const raw = Array.isArray(module.bins) ? (module.bins as unknown[]) : [];
  const fromEntities = entityList(hass, module.entities, ['sensor', 'calendar', 'input_datetime']).map(e => ({ entity: e }));
  const bins = [...raw, ...fromEntities]
    .map((b, i) => {
      const o = (b && typeof b === 'object' ? b : {}) as Record<string, unknown>;
      const entity = entityOf(hass, o.entity, ['sensor', 'calendar', 'input_datetime']);
      if (!entity) return null;
      return {
        id: `bin_${i + 1}`,
        entity,
        ...(o.name ? { name: String(o.name) } : {}),
        ...(o.match ? { match: String(o.match) } : {}),
        ...(o.icon ? { icon: String(o.icon) } : {}),
        ...(o.color ? { color: String(o.color) } : {}),
      };
    })
    .filter(Boolean);
  return {
    ...base('bin_collection', id, module),
    bins,
    layout: oneOf(module.layout, ['tiles', 'list', 'next'] as const, 'tiles'),
  };
}

function sanitizeScheduler(module: SmartModule, hass: SmartSanitizeHass, id: string): SmartModule | null {
  const entities = entityList(hass, module.entities ?? (module.entity ? [module.entity] : []), ['schedule']);
  if (!entities.length) return null;
  return { ...base('scheduler', id, module), entities, allow_edit: module.allow_edit !== false };
}

function sanitizeDetection(module: SmartModule, _hass: SmartSanitizeHass, id: string): SmartModule | null {
  return {
    ...base('detection_events', id, module),
    source: oneOf(module.source, ['auto', 'frigate', 'sensors'] as const, 'auto'),
    layout: oneOf(module.layout, ['grid', 'strip', 'list'] as const, 'grid'),
    max_events: numberInRange(module.max_events, 1, 24, 6),
    labels: Array.isArray(module.labels) ? (module.labels as unknown[]).map(String) : [],
  };
}

function sanitizeAssist(module: SmartModule, hass: SmartSanitizeHass, id: string): SmartModule | null {
  const agent = entityOf(hass, module.agent_entity || module.agent_id, ['conversation']);
  return {
    ...base('assist_chat', id, module),
    ...(agent ? { agent_entity: agent } : {}),
    layout: oneOf(module.layout, ['full', 'bar'] as const, 'full'),
    suggestions: Array.isArray(module.suggestions) ? (module.suggestions as unknown[]).map(String).slice(0, 6) : [],
  };
}

function sanitizeBriefing(module: SmartModule, hass: SmartSanitizeHass, id: string): SmartModule | null {
  const ai = entityOf(hass, module.ai_entity, ['ai_task', 'conversation']);
  const calendars = entityList(hass, module.calendar_entities, ['calendar']);
  const weather = entityOf(hass, module.weather_entity, ['weather']);
  return {
    ...base('daily_briefing', id, module),
    ...(ai ? { ai_entity: ai } : {}),
    ...(weather ? { weather_entity: weather } : {}),
    calendar_entities: calendars,
  };
}

function sanitizeAnomaly(module: SmartModule, hass: SmartSanitizeHass, id: string): SmartModule | null {
  const entities = entityList(hass, module.entities, ['sensor', 'binary_sensor', 'lock', 'cover', 'switch', 'input_number', 'number']);
  return {
    ...base('anomaly_watch', id, module),
    discovery_mode: entities.length ? 'manual' : 'auto',
    entities,
    exclude_entities: [],
    sensitivity: oneOf(module.sensitivity, ['low', 'medium', 'high'] as const, 'medium'),
    learning_days: numberInRange(module.learning_days, 3, 30, 14),
    max_items: numberInRange(module.max_items, 1, 15, 5),
    show_all_clear: true,
  };
}

function sanitizeRightNow(module: SmartModule, _hass: SmartSanitizeHass, id: string): SmartModule | null {
  return {
    ...base('right_now', id, module),
    max_items: numberInRange(module.max_items, 1, 12, 5),
    layout: oneOf(module.layout, ['cards', 'list'] as const, 'cards'),
    rules: [],
    exclude_entities: [],
    show_all_clear: true,
  };
}

function sanitizeFamilyBoard(module: SmartModule, hass: SmartSanitizeHass, id: string): SmartModule | null {
  const todo = entityOf(hass, module.todo_entity || module.entity, ['todo']);
  return {
    ...base('family_board', id, module),
    todo_entity: todo,
    people: entityList(hass, module.people, ['person']),
    sections: ['notes', 'chores', 'meals'],
    default_section: oneOf(module.default_section, ['notes', 'chores', 'meals'] as const, 'notes'),
  };
}

export const dec2026SmartModuleHandlers: SmartModuleHandlers = {
  vehicle: { sanitize: wrap(sanitizeVehicle), defaultBuilder: builder('vehicle', sanitizeVehicle, 'battery_entity') },
  tv_remote: { sanitize: wrap(sanitizeTvRemote), defaultBuilder: builder('tv_remote', sanitizeTvRemote, 'entity') },
  lawn_mower: { sanitize: wrap(sanitizeLawnMower), defaultBuilder: builder('lawn_mower', sanitizeLawnMower, 'entity') },
  bin_collection: { sanitize: wrap(sanitizeBins), defaultBuilder: builder('bin_collection', sanitizeBins) },
  scheduler: { sanitize: wrap(sanitizeScheduler), defaultBuilder: builder('scheduler', sanitizeScheduler, 'entity') },
  detection_events: { sanitize: wrap(sanitizeDetection), defaultBuilder: builder('detection_events', sanitizeDetection) },
  assist_chat: { sanitize: wrap(sanitizeAssist), defaultBuilder: builder('assist_chat', sanitizeAssist) },
  daily_briefing: { sanitize: wrap(sanitizeBriefing), defaultBuilder: builder('daily_briefing', sanitizeBriefing) },
  anomaly_watch: { sanitize: wrap(sanitizeAnomaly), defaultBuilder: builder('anomaly_watch', sanitizeAnomaly) },
  right_now: { sanitize: wrap(sanitizeRightNow), defaultBuilder: builder('right_now', sanitizeRightNow) },
  family_board: { sanitize: wrap(sanitizeFamilyBoard), defaultBuilder: builder('family_board', sanitizeFamilyBoard, 'todo_entity') },
};
