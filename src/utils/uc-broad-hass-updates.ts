import type { CardModule, LayoutConfig } from '../types';
import { forEachLayoutModule } from './uc-layout-module-types';

/**
 * Deciding when a card must re-render on *any* hass change.
 *
 * The card normally filters hass updates down to the entities its config
 * mentions. That filter is only valid when every source of change is
 * discoverable from the config. Modules that build their content by scanning
 * the whole state machine break that assumption: an entity they care about may
 * appear or change without ever being named in the config.
 *
 * Third-party cards embedded via `external_card` are deliberately NOT broad.
 * The card's `hass` setter hands every new hass object straight to each
 * embedded card through `externalCardContainerService.setHass()`, whether or
 * not the Ultra Card itself re-renders, so the embedded card decides for itself
 * what matters. Flagging them re-rendered the whole layout on every state
 * change in the house (issue #282).
 *
 * Time-based display conditions change with the clock, not with hass, so they
 * are re-evaluated by a minute-aligned timer on the card instead
 * (`layoutHasTimeConditions`). Treating them as broad made the card re-render
 * on every state change in the house.
 *
 * Keep this list in step with modules that scan `hass.states` wholesale. A
 * module missing from here will appear to freeze; a module wrongly added here
 * only costs extra renders.
 */

/** Modules that always scan the full state machine, whatever their config. */
const ALWAYS_SCANS_ALL_STATES = new Set([
  'alert_center',
  'auto_entity_list',
  'update_monitor',
  'appliance',
  'area_summary',
  'right_now',
]);

/** Modules that scan the full state machine only when auto-discovery is on. */
function scansAllStatesWhenConfigured(mod: Record<string, unknown>): boolean {
  switch (mod.type) {
    case 'activity_feed':
    case 'grid':
      return mod.enable_auto_filter === true;
    case 'battery_monitor':
    case 'battery_fleet':
    case 'vampire_power':
    case 'anomaly_watch':
      return (mod.discovery_mode ?? 'auto') !== 'manual';
    case 'dynamic-list':
      // Resolves the "first available" todo entity by scanning for `todo.*`.
      // Template sources do not belong here: their entities are named only in
      // the Jinja string and are tracked via getRuntimeEntityIds (issue #130).
      return mod.source_type === 'todo' || mod.source_type === 'todo-template';
    default:
      return false;
  }
}

export function moduleRequiresBroadHassUpdates(module: CardModule | null | undefined): boolean {
  if (!module || typeof module !== 'object') return false;
  const mod = module as unknown as Record<string, unknown>;
  const type = typeof mod.type === 'string' ? mod.type : '';

  if (ALWAYS_SCANS_ALL_STATES.has(type)) return true;
  return scansAllStatesWhenConfigured(mod);
}

/** A condition that changes with the clock rather than with an entity. */
export function hasTimeCondition(conditions: unknown): boolean {
  if (!Array.isArray(conditions)) return false;
  return conditions.some(c => c && typeof c === 'object' && (c as { type?: unknown }).type === 'time');
}

/**
 * True when this layout contains anything whose output can change without one
 * of its configured entities changing.
 */
export function layoutRequiresBroadHassUpdates(layout: LayoutConfig | null | undefined): boolean {
  if (!layout?.rows) return false;
  let broad = false;
  forEachLayoutModule(layout, mod => {
    if (!broad && moduleRequiresBroadHassUpdates(mod)) broad = true;
  });
  return broad;
}

/** True when any row, column or module (nested included) has a time display condition. */
export function layoutHasTimeConditions(layout: LayoutConfig | null | undefined): boolean {
  if (!layout?.rows) return false;

  for (const row of layout.rows) {
    if (hasTimeCondition(row.display_conditions)) return true;
    for (const col of row.columns || []) {
      if (hasTimeCondition(col.display_conditions)) return true;
    }
  }

  let found = false;
  forEachLayoutModule(layout, mod => {
    if (!found && hasTimeCondition((mod as unknown as Record<string, unknown>).display_conditions)) {
      found = true;
    }
  });
  return found;
}
