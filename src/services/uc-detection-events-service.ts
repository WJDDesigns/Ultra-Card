import type { HomeAssistant } from '../ha/types';
import type { DetectionSource } from '../types';
import { deviceSiblings, registryEntries } from '../utils/uc-module-kit';

/**
 * Detection events for the Detection Events module: Frigate's event list (via
 * the Frigate integration's websocket API) or, without Frigate, the last time
 * each detection sensor fired plus a picture from a camera or image entity.
 */

export interface DetectionEvent {
  id: string;
  label: string;
  camera: string;
  /** Epoch ms. */
  start: number;
  end: number | null;
  score: number | null;
  thumbnail: string;
  snapshot: string;
  clip: string | null;
  /** Entity for more-info when there is no clip (sensor mode). */
  entity?: string | undefined;
}

export interface FrigateRawEvent {
  id: string;
  camera: string;
  label: string;
  sub_label?: string | [string, number] | null;
  start_time: number;
  end_time?: number | null;
  has_clip?: boolean;
  has_snapshot?: boolean;
  top_score?: number | null;
  data?: { top_score?: number; score?: number } | null;
}

export const LABEL_ICONS: Record<string, string> = {
  person: 'mdi:account',
  car: 'mdi:car',
  truck: 'mdi:truck',
  bus: 'mdi:bus',
  motorcycle: 'mdi:motorbike',
  bicycle: 'mdi:bicycle',
  dog: 'mdi:dog',
  cat: 'mdi:cat',
  bird: 'mdi:bird',
  horse: 'mdi:horse',
  package: 'mdi:package-variant-closed',
  face: 'mdi:face-recognition',
  license_plate: 'mdi:card-text-outline',
  motion: 'mdi:motion-sensor',
  animal: 'mdi:paw',
  vehicle: 'mdi:car',
};

export function labelIcon(label: string): string {
  return LABEL_ICONS[label.toLowerCase()] || 'mdi:eye-outline';
}

/** Frigate is installed when any entity comes from the frigate integration. */
export function hasFrigate(hass: HomeAssistant | undefined): boolean {
  const entries = registryEntries(hass);
  return Object.keys(entries).some(id => entries[id]?.platform === 'frigate');
}

/** Converts Frigate's event JSON into module events (URLs through the HA Frigate proxy). */
export function mapFrigateEvents(raw: FrigateRawEvent[], instance: string): DetectionEvent[] {
  const base = `/api/frigate/${encodeURIComponent(instance || 'frigate')}/notifications`;
  return raw
    .filter(e => e && e.id && e.camera && e.label)
    .map(e => {
      const sub = Array.isArray(e.sub_label) ? e.sub_label[0] : e.sub_label;
      const score = e.top_score ?? e.data?.top_score ?? e.data?.score ?? null;
      return {
        id: e.id,
        label: sub ? `${e.label}: ${sub}` : e.label,
        camera: e.camera,
        start: Math.round(e.start_time * 1000),
        end: e.end_time ? Math.round(e.end_time * 1000) : null,
        score: typeof score === 'number' ? score : null,
        thumbnail: `${base}/${e.id}/thumbnail.jpg`,
        snapshot: e.has_snapshot === false ? `${base}/${e.id}/thumbnail.jpg` : `${base}/${e.id}/snapshot.jpg`,
        clip: e.has_clip ? `${base}/${e.id}/clip.mp4` : null,
      };
    });
}

/** Last detection per sensor, newest first. */
export function eventsFromSensors(hass: HomeAssistant, sources: DetectionSource[]): DetectionEvent[] {
  const out: DetectionEvent[] = [];
  for (const src of sources) {
    const st = hass.states?.[src.entity];
    if (!st) continue;
    const active = st.state === 'on';
    const changed = Date.parse(String(st.last_changed || ''));
    if (!active && !Number.isFinite(changed)) continue;
    const img = src.image_entity ? hass.states?.[src.image_entity] : undefined;
    const picture = String(img?.attributes?.entity_picture || '');
    const name = src.name || String(st.attributes?.friendly_name || src.entity);
    out.push({
      id: src.id,
      label: name,
      camera: String(img?.attributes?.friendly_name || ''),
      start: active ? Date.now() : changed,
      end: active ? null : changed,
      score: null,
      thumbnail: picture,
      snapshot: picture,
      clip: null,
      entity: src.image_entity || src.entity,
    });
  }
  return out.sort((a, b) => b.start - a.start);
}

const DETECT_WORDS = /(person|people|human|car|vehicle|dog|cat|animal|package|parcel|bird|bicycle)/i;

/** Detection sensors with a camera or image on the same device, for sensor mode. */
export function discoverDetectionSources(hass: HomeAssistant | undefined, makeId: () => string): DetectionSource[] {
  if (!hass?.states) return [];
  return Object.keys(hass.states)
    .filter(id => id.startsWith('binary_sensor.'))
    .filter(id => {
      const dc = String(hass.states[id]?.attributes?.device_class || '');
      return (dc === 'occupancy' || dc === 'motion' || dc === 'presence') && DETECT_WORDS.test(id);
    })
    .slice(0, 8)
    .map(entity => {
      const sib = deviceSiblings(hass, entity);
      const image =
        sib.find(s => s.startsWith('image.') && DETECT_WORDS.test(s)) ||
        sib.find(s => s.startsWith('camera.')) ||
        '';
      return { id: makeId(), entity, image_entity: image };
    });
}

/** Filters, newest first, capped. */
export function filterEvents(
  events: DetectionEvent[],
  opts: { labels?: string[] | undefined; cameras?: string[] | undefined; hours?: number | undefined; max?: number | undefined },
  now: number = Date.now()
): DetectionEvent[] {
  const labels = (opts.labels || []).map(l => l.toLowerCase()).filter(Boolean);
  const cameras = (opts.cameras || []).map(c => c.toLowerCase()).filter(Boolean);
  const after = opts.hours && opts.hours > 0 ? now - opts.hours * 3600 * 1000 : 0;
  return events
    .filter(e => !labels.length || labels.includes((e.label.split(':')[0] || '').trim().toLowerCase()))
    .filter(e => !cameras.length || cameras.includes(e.camera.toLowerCase()))
    .filter(e => e.start >= after)
    .sort((a, b) => b.start - a.start)
    .slice(0, Math.max(1, opts.max ?? 12));
}

interface FrigateCache {
  events: DetectionEvent[];
  fetchedAt: number;
  loading: boolean;
  error: string | null;
}

class DetectionEventsService {
  private _cache = new Map<string, FrigateCache>();

  /** Cached Frigate events, refreshed in the background every `ttlMs`. */
  frigate(
    hass: HomeAssistant,
    instance: string,
    opts: { cameras?: string[] | undefined; labels?: string[] | undefined; hours?: number | undefined; limit: number },
    onReady: () => void,
    ttlMs = 30000
  ): FrigateCache {
    const key = JSON.stringify([instance, opts.cameras || [], opts.labels || [], opts.hours || 0, opts.limit]);
    let entry = this._cache.get(key);
    if (!entry) {
      entry = { events: [], fetchedAt: 0, loading: false, error: null };
      this._cache.set(key, entry);
    }
    if (!entry.loading && Date.now() - entry.fetchedAt > ttlMs) {
      const e = entry;
      e.loading = true;
      const msg: Record<string, unknown> = {
        type: 'frigate/events/get',
        instance_id: instance || 'frigate',
        limit: opts.limit,
        decode_json: true,
      };
      if (opts.cameras?.length) msg.cameras = opts.cameras;
      if (opts.labels?.length) msg.labels = opts.labels;
      if (opts.hours && opts.hours > 0) msg.after = Math.floor(Date.now() / 1000 - opts.hours * 3600);
      hass
        .callWS<unknown>(msg as { type: string })
        .then(res => {
          const list = typeof res === 'string' ? (JSON.parse(res) as FrigateRawEvent[]) : (res as FrigateRawEvent[]);
          e.events = mapFrigateEvents(Array.isArray(list) ? list : [], instance);
          e.error = null;
        })
        .catch(err => {
          e.error = String((err as { message?: string })?.message || err || 'error');
        })
        .finally(() => {
          e.loading = false;
          e.fetchedAt = Date.now();
          onReady();
        });
    }
    return entry;
  }
}

export const ucDetectionEventsService = new DetectionEventsService();
