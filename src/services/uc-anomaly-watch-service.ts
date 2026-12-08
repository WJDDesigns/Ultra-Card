import type { HomeAssistant } from '../ha/types';
import type { HistoryStatePoint } from './uc-history-service';

/**
 * Anomaly Watch: learns what "normal" looks like for each sensor from recorder
 * history and flags what is unusual right now.
 *
 * - Numbers (power, temperature, flow...): today's value against the same time
 *   of day on previous days (a robust z-score from median and spread).
 * - Open/closed things (doors, windows, garage, locks): how long they are
 *   usually left open, and whether being open at this hour is unusual.
 */

export type AnomalyKind = 'higher' | 'lower' | 'open_too_long' | 'unusual_time';

export interface Anomaly {
  entityId: string;
  kind: AnomalyKind;
  severity: 'warning' | 'alert';
  /** Current value (numbers) or minutes open (binary). */
  current: number;
  /** Typical value (numbers) or typical minutes open (binary). */
  typical: number;
  /** Ordering score, higher = more unusual. */
  score: number;
  /** Epoch ms the unusual state started (binary) or now. */
  since: number;
}

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

export const SENSITIVITY_Z: Record<'low' | 'medium' | 'high', number> = { low: 4, medium: 3, high: 2.3 };

const ACTIVE_BINARY_CLASSES = new Set(['door', 'window', 'garage_door', 'opening', 'moisture', 'smoke', 'gas']);
const NUMERIC_CLASSES = new Set(['power', 'temperature', 'volume_flow_rate', 'current', 'humidity', 'carbon_dioxide', 'water']);

/** True when an entity counts as an "open / active" thing for duration checks. */
export function isActiveState(entityId: string, state: string): boolean {
  if (entityId.startsWith('lock.')) return state === 'unlocked' || state === 'open';
  if (entityId.startsWith('cover.')) return state === 'open' || state === 'opening';
  return state === 'on' || state === 'open';
}

/** Value of a step series at time t (last point at or before t). */
export function valueAt(points: HistoryStatePoint[], t: number): number | null {
  let lo = 0;
  let hi = points.length - 1;
  let hit = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if ((points[mid] as HistoryStatePoint).t <= t) {
      hit = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (hit < 0) return null;
  const v = Number((points[hit] as HistoryStatePoint).state);
  return Number.isFinite(v) ? v : null;
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? (s[mid] as number) : ((s[mid - 1] as number) + (s[mid] as number)) / 2;
}

function percentile(values: number[], p: number): number {
  const s = [...values].sort((a, b) => a - b);
  if (!s.length) return 0;
  const idx = Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1));
  return s[idx] as number;
}

/** Numeric check: today's value against the same time of day on past days. */
export function analyzeNumeric(
  entityId: string,
  points: HistoryStatePoint[],
  current: number,
  now: number,
  learningDays: number,
  zThreshold: number
): Anomaly | null {
  const samples: number[] = [];
  for (let d = 1; d <= learningDays; d++) {
    for (const offset of [-HOUR, -HOUR / 2, 0, HOUR / 2, HOUR]) {
      const v = valueAt(points, now - d * DAY + offset);
      if (v !== null) samples.push(v);
    }
  }
  if (samples.length < 10) return null;
  const med = median(samples);
  const mad = median(samples.map(v => Math.abs(v - med))) * 1.4826;
  const floor = Math.max(Math.abs(med) * 0.05, 0.5);
  const spread = Math.max(mad, floor);
  const z = (current - med) / spread;
  const relative = Math.abs(current - med) / Math.max(Math.abs(med), 1);
  if (Math.abs(z) < zThreshold || relative < 0.15) return null;
  return {
    entityId,
    kind: z > 0 ? 'higher' : 'lower',
    severity: Math.abs(z) >= zThreshold * 1.6 ? 'alert' : 'warning',
    current,
    typical: med,
    score: Math.abs(z),
    since: now,
  };
}

/** Lengths (ms) of past active runs, plus how often it was active at this hour. */
export function activeRuns(
  entityId: string,
  points: HistoryStatePoint[],
  now: number
): { durations: number[]; activeNowSince: number | null; daysActiveThisHour: number; daysSeen: number } {
  const durations: number[] = [];
  let runStart: number | null = null;
  const hourOfDay = new Date(now).getHours();
  const daysWithHour = new Set<string>();
  const daysSeen = new Set<string>();
  for (let i = 0; i < points.length; i++) {
    const p = points[i] as HistoryStatePoint;
    const active = isActiveState(entityId, p.state);
    const dayKey = new Date(p.t).toDateString();
    daysSeen.add(dayKey);
    if (active && runStart === null) runStart = p.t;
    if (!active && runStart !== null) {
      durations.push(p.t - runStart);
      for (let t = runStart; t < p.t; t += HOUR) {
        if (new Date(t).getHours() === hourOfDay && now - t > HOUR) daysWithHour.add(new Date(t).toDateString());
      }
      runStart = null;
    }
  }
  return { durations, activeNowSince: runStart, daysActiveThisHour: daysWithHour.size, daysSeen: daysSeen.size };
}

/** Open/closed check: open much longer than usual, or open at an hour it never is. */
export function analyzeBinary(entityId: string, points: HistoryStatePoint[], now: number): Anomaly | null {
  const { durations, activeNowSince, daysActiveThisHour, daysSeen } = activeRuns(entityId, points, now);
  if (activeNowSince === null) return null;
  const openMs = now - activeNowSince;
  if (durations.length >= 5) {
    const p95 = percentile(durations, 95);
    const limit = Math.max(p95 * 1.5, 10 * 60 * 1000);
    if (openMs > limit) {
      return {
        entityId,
        kind: 'open_too_long',
        severity: openMs > limit * 3 ? 'alert' : 'warning',
        current: Math.round(openMs / 60000),
        typical: Math.max(1, Math.round(median(durations) / 60000)),
        score: openMs / Math.max(p95, 60000),
        since: activeNowSince,
      };
    }
  }
  if (daysSeen >= 5 && daysActiveThisHour === 0 && openMs > 5 * 60 * 1000) {
    return {
      entityId,
      kind: 'unusual_time',
      severity: 'warning',
      current: Math.round(openMs / 60000),
      typical: 0,
      score: 2.5,
      since: activeNowSince,
    };
  }
  return null;
}

/** Sensors worth watching when the user hasn't picked any. */
export function discoverWatchable(hass: HomeAssistant | undefined, exclude: string[] = []): string[] {
  if (!hass?.states) return [];
  const ex = new Set(exclude);
  const numeric: string[] = [];
  const binary: string[] = [];
  for (const id of Object.keys(hass.states)) {
    if (ex.has(id)) continue;
    const st = hass.states[id];
    const dc = String(st?.attributes?.device_class || '');
    if (id.startsWith('sensor.') && NUMERIC_CLASSES.has(dc) && st?.attributes?.state_class === 'measurement') {
      if (Number.isFinite(Number(st.state))) numeric.push(id);
    } else if (id.startsWith('binary_sensor.') && ACTIVE_BINARY_CLASSES.has(dc)) {
      binary.push(id);
    } else if (id.startsWith('lock.') || (id.startsWith('cover.') && dc === 'garage')) {
      binary.push(id);
    }
  }
  const power = numeric.filter(id => hass.states[id]?.attributes?.device_class === 'power');
  const rest = numeric.filter(id => !power.includes(id));
  return [...binary.slice(0, 15), ...power.slice(0, 10), ...rest.slice(0, 10)];
}

/** Runs every check and returns findings, most unusual first. */
export function analyzeAll(
  hass: HomeAssistant,
  entityIds: string[],
  history: Map<string, HistoryStatePoint[]>,
  opts: { now?: number; learningDays: number; sensitivity: 'low' | 'medium' | 'high' }
): Anomaly[] {
  const now = opts.now ?? Date.now();
  const z = SENSITIVITY_Z[opts.sensitivity] ?? SENSITIVITY_Z.medium;
  const out: Anomaly[] = [];
  for (const id of entityIds) {
    const st = hass.states?.[id];
    let points = history.get(id) || [];
    if (!st || points.length < 3) continue;
    // The live state may be newer than the cached history window.
    const last = points[points.length - 1];
    const changed = Date.parse(String(st.last_changed || ''));
    if (last && last.state !== st.state && Number.isFinite(changed) && changed > last.t) {
      points = [...points, { t: changed, state: st.state }];
    }
    const numeric = Number(st.state);
    const isNumeric = id.startsWith('sensor.') || id.startsWith('number.') || id.startsWith('input_number.');
    const finding =
      isNumeric && Number.isFinite(numeric)
        ? analyzeNumeric(id, points, numeric, now, opts.learningDays, z)
        : analyzeBinary(id, points, now);
    if (finding) out.push(finding);
  }
  return out.sort((a, b) => (b.severity === 'alert' ? 1 : 0) - (a.severity === 'alert' ? 1 : 0) || b.score - a.score);
}
