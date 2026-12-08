import type { HomeAssistant } from '../ha/types';
import type { BinCollectionBin } from '../types';
import { registryEntries } from '../utils/uc-module-kit';

/**
 * Works out "days until collection" from the many shapes bin data comes in:
 * Waste Collection Schedule sensors, plain day counts, date sensors, text such
 * as "Tomorrow" / "in 3 days", and calendar entities.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** Whole days from `now` to the calendar day of `when` (0 = today). */
export function daysBetween(now: Date, when: Date): number {
  return Math.round((startOfDay(when) - startOfDay(now)) / DAY_MS);
}

/** Parses a date-only or ISO string as a local date. */
export function parseLocalDate(raw: string): Date | null {
  const s = raw.trim();
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (dateOnly) return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
  if (!/^\d{4}-\d{2}-\d{2}[T ]/.test(s)) return null;
  const t = Date.parse(s);
  return Number.isFinite(t) ? new Date(t) : null;
}

/** Days until the next collection from a sensor-like state and attributes, or null. */
export function daysFromState(
  state: string | undefined | null,
  attributes: Record<string, unknown> | undefined,
  now: Date = new Date()
): number | null {
  const attrs = attributes || {};
  for (const key of ['daysTo', 'days_to', 'days_until', 'days']) {
    const v = attrs[key];
    if (typeof v === 'number' && Number.isFinite(v)) return Math.max(0, Math.round(v));
    if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Math.max(0, Math.round(Number(v)));
  }
  for (const key of ['next_date', 'next_collection', 'date', 'start_time']) {
    const v = attrs[key];
    if (typeof v === 'string') {
      const d = parseLocalDate(v);
      if (d) return Math.max(0, daysBetween(now, d));
    }
  }
  if (state === undefined || state === null) return null;
  const s = String(state).trim();
  if (!s || s === 'unknown' || s === 'unavailable') return null;
  if (/^-?\d+(\.\d+)?$/.test(s)) return Math.max(0, Math.round(Number(s)));
  const asDate = parseLocalDate(s);
  if (asDate) return Math.max(0, daysBetween(now, asDate));
  const lower = s.toLowerCase();
  if (/(^|\b)(today|heute|aujourd|vandaag|hoy|oggi|idag|i dag)/.test(lower)) return 0;
  if (/(^|\b)(tomorrow|morgen|demain|mañana|domani|imorgen|i morgen)/.test(lower)) return 1;
  const n = /(\d+)/.exec(lower);
  if (n) return Number(n[1]);
  return null;
}

/** Icon and colour suggestion from a bin's name. */
export function guessBinLook(name: string): { icon: string; color: string } {
  const n = name.toLowerCase();
  if (/recycl|wertstoff|gelb|yellow|plastic|packag|verpack|pmd/.test(n)) {
    return /gelb|yellow|plastic|packag|verpack|pmd/.test(n)
      ? { icon: 'mdi:bottle-soda-classic-outline', color: '#FFC107' }
      : { icon: 'mdi:recycle', color: '#2196F3' };
  }
  if (/garden|green|grün|gruen|compost|organic|bio|food|gft|yard/.test(n)) return { icon: 'mdi:leaf', color: '#4CAF50' };
  if (/glass|glas/.test(n)) return { icon: 'mdi:bottle-wine-outline', color: '#00BCD4' };
  if (/paper|papier|cardboard|karton|blue|blau/.test(n)) return { icon: 'mdi:newspaper-variant-outline', color: '#3F51B5' };
  return { icon: 'mdi:trash-can-outline', color: '#78909C' };
}

const BIN_WORDS = /(waste|bin|garbage|recycl|trash|refuse|compost|rubbish|müll|muell|abfall|tonne|afval|dechet|déchet)/i;

/** Bins Home Assistant already knows about: Waste Collection Schedule first, then name matches. */
export function discoverBins(hass: HomeAssistant | undefined, makeId: () => string): BinCollectionBin[] {
  if (!hass?.states) return [];
  const entries = registryEntries(hass);
  const ids = Object.keys(hass.states).filter(id => id.startsWith('sensor.'));
  const wcs = ids.filter(id => entries[id]?.platform === 'waste_collection_schedule');
  const named = ids.filter(
    id =>
      !wcs.includes(id) &&
      BIN_WORDS.test(id) &&
      daysFromState(hass.states[id]?.state, hass.states[id]?.attributes) !== null
  );
  return [...wcs, ...named].slice(0, 6).map(entity => {
    const name = String(hass.states[entity]?.attributes?.friendly_name || entity.split('.')[1] || '');
    const look = guessBinLook(`${entity} ${name}`);
    return { id: makeId(), entity, icon: look.icon, color: look.color };
  });
}

export interface BinStatus {
  bin: BinCollectionBin;
  name: string;
  days: number | null;
  date: Date | null;
}

/** Days for a calendar bin from events (title contains `match`, or any event). */
export function daysFromEvents(
  events: Array<{ summary: string; start: Date }>,
  match: string | undefined,
  now: Date = new Date()
): { days: number; date: Date } | null {
  const needle = (match || '').trim().toLowerCase();
  const today = startOfDay(now);
  const next = events
    .filter(e => startOfDay(e.start) >= today)
    .filter(e => !needle || e.summary.toLowerCase().includes(needle))
    .sort((a, b) => a.start.getTime() - b.start.getTime())[0];
  if (!next) return null;
  return { days: daysBetween(now, next.start), date: next.start };
}

/** Sorts soonest first; unknown days go last. */
export function sortBins(list: BinStatus[]): BinStatus[] {
  return [...list].sort((a, b) => (a.days ?? 9999) - (b.days ?? 9999));
}
