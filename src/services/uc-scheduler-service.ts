import type { HomeAssistant } from '../ha/types';

/**
 * Reading and writing Home Assistant Schedule helpers (Settings > Helpers >
 * Schedule) for the Scheduler module. Uses the same websocket commands as HA's
 * own helper dialog: `schedule/list` and `schedule/update`.
 */

export const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export interface ScheduleBlock {
  from: string;
  to: string;
  data?: Record<string, unknown> | undefined;
}

export interface ScheduleItem {
  id: string;
  name: string;
  icon?: string | undefined;
  monday: ScheduleBlock[];
  tuesday: ScheduleBlock[];
  wednesday: ScheduleBlock[];
  thursday: ScheduleBlock[];
  friday: ScheduleBlock[];
  saturday: ScheduleBlock[];
  sunday: ScheduleBlock[];
}

export function dayOrder(first: 'monday' | 'sunday' | undefined): Weekday[] {
  return first === 'sunday' ? ['sunday', ...WEEKDAYS.slice(0, 6)] : [...WEEKDAYS];
}

/** "07:30:00" / "07:30" → minutes after midnight. "24:00" → 1440. */
export function timeToMinutes(t: string): number {
  const [h, m] = String(t || '0:0').split(':');
  const total = Number(h) * 60 + Number(m);
  return Number.isFinite(total) ? Math.max(0, Math.min(1440, total)) : 0;
}

export function minutesToTime(min: number, withSeconds = true): string {
  const clamped = Math.max(0, Math.min(1440, Math.round(min)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  const base = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  return withSeconds ? `${base}:00` : base;
}

/**
 * Cleans a day's blocks for saving: drops empty or reversed ones, treats an
 * end of 00:00 as midnight, sorts, and merges overlaps (HA rejects overlaps).
 */
export function normalizeBlocks(blocks: ScheduleBlock[]): ScheduleBlock[] {
  const spans = blocks
    .map(b => {
      const from = timeToMinutes(b.from);
      let to = timeToMinutes(b.to);
      if (to === 0) to = 1440;
      return { from, to, data: b.data };
    })
    .filter(s => s.to > s.from)
    .sort((a, b) => a.from - b.from);
  const merged: Array<{ from: number; to: number; data?: Record<string, unknown> | undefined }> = [];
  for (const s of spans) {
    const last = merged[merged.length - 1];
    if (last && s.from <= last.to) last.to = Math.max(last.to, s.to);
    else merged.push({ ...s });
  }
  return merged.map(s => {
    const out: ScheduleBlock = { from: minutesToTime(s.from), to: minutesToTime(s.to) };
    if (s.data && Object.keys(s.data).length) out.data = s.data;
    return out;
  });
}

/** Today's weekday key in local time. */
export function todayKey(now: Date = new Date()): Weekday {
  const js = now.getDay(); // 0 = Sunday
  return WEEKDAYS[(js + 6) % 7] as Weekday;
}

class SchedulerService {
  private _items: Map<string, ScheduleItem> | null = null;
  private _idByEntity = new Map<string, string | null>();
  private _resolving = new Set<string>();
  private _loading: Promise<void> | null = null;
  private _error: string | null = null;
  private _fetchedAt = 0;

  get error(): string | null {
    return this._error;
  }

  /** Cached item for a schedule entity, starting a fetch when needed. */
  itemFor(hass: HomeAssistant, entityId: string, onReady: () => void): ScheduleItem | null | undefined {
    if (!this._items || Date.now() - this._fetchedAt > 10 * 60 * 1000) this._load(hass, onReady);
    if (!this._idByEntity.has(entityId) && !this._resolving.has(entityId)) {
      this._resolveId(hass, entityId, onReady);
    }
    const id = this._idByEntity.get(entityId);
    if (id === undefined || !this._items) return undefined; // still loading
    if (id === null) return null; // YAML schedule or not found: read only
    return this._items.get(id) ?? null;
  }

  private _load(hass: HomeAssistant, onReady: () => void): void {
    if (this._loading) return;
    this._loading = (async () => {
      try {
        const list = await hass.callWS<ScheduleItem[]>({ type: 'schedule/list' });
        this._items = new Map((list || []).map(item => [item.id, item]));
        this._error = null;
      } catch (err) {
        this._items = this._items || new Map();
        this._error = err instanceof Error ? err.message : String((err as { message?: string })?.message || err);
      } finally {
        this._fetchedAt = Date.now();
        this._loading = null;
        onReady();
      }
    })();
  }

  private _resolveId(hass: HomeAssistant, entityId: string, onReady: () => void): void {
    this._resolving.add(entityId);
    hass
      .callWS<{ unique_id?: string }>({ type: 'config/entity_registry/get', entity_id: entityId })
      .then(entry => this._idByEntity.set(entityId, entry?.unique_id || null))
      .catch(() => this._idByEntity.set(entityId, null))
      .finally(() => {
        this._resolving.delete(entityId);
        onReady();
      });
  }

  async save(hass: HomeAssistant, item: ScheduleItem): Promise<ScheduleItem> {
    const payload: Record<string, unknown> = {
      type: 'schedule/update',
      schedule_id: item.id,
      name: item.name,
    };
    if (item.icon) payload.icon = item.icon;
    for (const d of WEEKDAYS) payload[d] = normalizeBlocks(item[d] || []);
    const saved = await hass.callWS<ScheduleItem>(payload as { type: string });
    if (this._items && saved?.id) this._items.set(saved.id, saved);
    return saved;
  }

  invalidate(): void {
    this._fetchedAt = 0;
  }
}

export const ucSchedulerService = new SchedulerService();
