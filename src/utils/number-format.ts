import type { HomeAssistant } from '../ha/types';

/**
 * Format an entity's state or a provided numeric state using Home Assistant's
 * computeStateDisplay() so that locale, number formatting, and entity-level
 * display precision are respected. Optionally include or strip the unit.
 */
/** For HA versions without hass.formatEntityState (pre-2023.9): number + unit. */
function fallbackStateDisplay(
  hass: HomeAssistant,
  stateObj: { state: string; attributes?: Record<string, any> },
  override?: string | number
): string {
  const state = override !== undefined ? String(override) : stateObj.state;
  const unit = stateObj.attributes?.unit_of_measurement;
  const num = Number(state);
  const text =
    state !== '' && !isNaN(num)
      ? new Intl.NumberFormat(hass.locale?.language || hass.language || undefined).format(num)
      : state;
  return unit ? `${text} ${unit}` : text;
}

/**
 * Remove a trailing unit from a formatted state. HA writes the unit after a
 * normal space, a no-break space (U+00A0 / U+202F) or no space at all
 * (e.g. "45%" or "21°C" in some locales), so match all of them.
 */
export function stripUnit(raw: string, unit: unknown): string {
  if (typeof raw !== 'string' || typeof unit !== 'string' || !unit) return raw;
  if (!raw.endsWith(unit)) return raw;
  const stripped = raw.slice(0, -unit.length).replace(/[\s\u00a0\u202f]+$/u, '');
  return stripped === '' ? raw : stripped;
}

export const formatEntityState = (
  hass: HomeAssistant,
  entityId: string,
  options?: { state?: string | number | undefined; includeUnit?: boolean }
): string => {
  const includeUnit = options?.includeUnit !== false;
  const stateObj = hass?.states?.[entityId];
  if (!hass || !stateObj) {
    return options?.state !== undefined ? String(options.state) : '';
  }

  // Prefer HA's native formatter if present (respects per-entity Display Precision)
  const haFormatter = (hass as any).formatEntityState as
    | ((stateObj: any, state?: string) => string)
    | undefined;
  const raw = haFormatter
    ? haFormatter(stateObj, options?.state !== undefined ? String(options.state) : undefined)
    : fallbackStateDisplay(hass, stateObj, options?.state);

  if (includeUnit) return raw;

  // Newer HA can split the formatted state into parts; drop the unit part.
  const toParts = (hass as any).formatEntityStateToParts as
    | ((stateObj: any, state?: string) => Array<{ type: string; value: string }>)
    | undefined;
  if (toParts) {
    try {
      const parts = toParts(stateObj, options?.state !== undefined ? String(options.state) : undefined);
      if (Array.isArray(parts) && parts.some(p => p?.type === 'unit')) {
        return parts
          .filter(p => p?.type !== 'unit')
          .map(p => p.value)
          .join('')
          .replace(/[\s\u00a0\u202f]+$/u, '');
      }
    } catch {
      // fall through to string stripping
    }
  }

  return stripUnit(raw, (stateObj.attributes as any)?.unit_of_measurement);
};

/**
 * Convenience wrapper for formatting a plain number using an entity's display precision
 * without the unit by default (use includeUnit=true to append the unit).
 */
export const formatEntityNumber = (
  hass: HomeAssistant,
  entityId: string,
  value: number,
  includeUnit: boolean = false
): string => {
  return formatEntityState(hass, entityId, { state: value, includeUnit });
};
