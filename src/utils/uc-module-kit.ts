import type { HomeAssistant } from '../ha/types';
import { localize } from '../localize/localize';

/**
 * Small helpers shared by the Dec 2026 modules (Vehicle, TV Remote, Lawn Mower,
 * Bin Collection, Scheduler, Detection Events, Assist chat, Daily Briefing,
 * Anomaly Watch, Right Now, Family Board). They follow the look and colour
 * conventions of the older modules (Humidifier, Vacuum) so the new ones match.
 */

/** Display entry from HA's frontend entity registry (`hass.entities`). */
export interface UcRegistryEntry {
  entity_id?: string;
  device_id?: string;
  area_id?: string;
  platform?: string;
  translation_key?: string;
  hidden?: boolean;
  entity_category?: string | null;
}

export function registryEntries(
  hass: HomeAssistant | undefined | null
): Record<string, UcRegistryEntry> {
  return ((hass as unknown as { entities?: Record<string, UcRegistryEntry> })?.entities ||
    {}) as Record<string, UcRegistryEntry>;
}

/** Integration (platform) that provides an entity, e.g. `androidtv_remote`. */
export function entityPlatform(hass: HomeAssistant | undefined, entityId: string): string {
  return registryEntries(hass)[entityId]?.platform || '';
}

/** Every entity on the same device as `entityId` that has a state. */
export function deviceSiblings(hass: HomeAssistant | undefined, entityId: string): string[] {
  if (!hass || !entityId) return [];
  const entries = registryEntries(hass);
  const deviceId = entries[entityId]?.device_id;
  if (!deviceId) return [];
  return Object.keys(entries).filter(
    id => id !== entityId && entries[id]?.device_id === deviceId && !!hass.states?.[id]
  );
}

/**
 * First sibling matching a domain and one of the keywords in its entity id,
 * device class or translation key. Keywords are tried in order.
 */
export function findSibling(
  hass: HomeAssistant | undefined,
  entityId: string,
  domains: string[],
  keywords: string[],
  deviceClasses: string[] = []
): string | undefined {
  if (!hass) return undefined;
  const candidates = deviceSiblings(hass, entityId).filter(id =>
    domains.includes(id.split('.')[0] || '')
  );
  const entries = registryEntries(hass);
  for (const kw of keywords) {
    const hit = candidates.find(id => {
      const tk = entries[id]?.translation_key || '';
      return id.toLowerCase().includes(kw) || tk.toLowerCase().includes(kw);
    });
    if (hit) return hit;
  }
  if (deviceClasses.length) {
    const hit = candidates.find(id =>
      deviceClasses.includes(String(hass.states[id]?.attributes?.device_class || ''))
    );
    if (hit) return hit;
  }
  return undefined;
}

/** State string or null when missing / unavailable / unknown. */
export function liveState(hass: HomeAssistant | undefined, entityId?: string): string | null {
  if (!hass || !entityId) return null;
  const st = hass.states?.[entityId];
  if (!st || st.state === 'unavailable' || st.state === 'unknown') return null;
  return st.state;
}

export function numericState(hass: HomeAssistant | undefined, entityId?: string): number | null {
  const raw = liveState(hass, entityId);
  if (raw === null) return null;
  const n = Number(String(raw).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

export function unitOf(hass: HomeAssistant | undefined, entityId?: string): string {
  if (!hass || !entityId) return '';
  return String(hass.states?.[entityId]?.attributes?.unit_of_measurement || '');
}

export function friendlyName(hass: HomeAssistant | undefined, entityId: string): string {
  const fn = hass?.states?.[entityId]?.attributes?.friendly_name;
  if (typeof fn === 'string' && fn.trim()) return fn.trim();
  const tail = entityId.split('.').pop() || entityId;
  return tail.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

/** A translucent tint that works with hex colours and CSS variables (as in Humidifier). */
export function tint(color: string, percent = 14): string {
  if (!color) return 'transparent';
  if (/^#[0-9a-f]{6}$/i.test(color)) {
    const alpha = Math.round((percent / 100) * 255)
      .toString(16)
      .padStart(2, '0');
    return `${color}${alpha}`;
  }
  return `color-mix(in srgb, ${color} ${percent}%, transparent)`;
}

/**
 * A status colour (orange, green, red...) used as text. In HA light mode the card
 * sets --uc-ink-shade so bright status colours are darkened enough to read on a
 * light surface; in dark mode the colour is unchanged.
 */
export function ink(color: string): string {
  if (!color) return color;
  return `color-mix(in srgb, ${color} calc(100% - var(--uc-ink-shade, 0%)), #000)`;
}

export interface BatteryBands {
  battery_color_high?: string | undefined;
  battery_color_medium?: string | undefined;
  battery_color_low?: string | undefined;
  battery_threshold_low?: number | undefined;
  battery_threshold_medium?: number | undefined;
}

/** Battery colour with the Vacuum module's defaults (green / orange / red at 50 / 20). */
export function batteryColor(level: number | null, m: BatteryBands): string {
  if (level === null) return 'var(--secondary-text-color)';
  const low = m.battery_threshold_low ?? 20;
  const medium = m.battery_threshold_medium ?? 50;
  if (level <= low) return m.battery_color_low || '#F44336';
  if (level <= medium) return m.battery_color_medium || '#FF9800';
  return m.battery_color_high || '#4CAF50';
}

export function batteryIcon(level: number | null, charging = false): string {
  if (level === null) return 'mdi:battery-unknown';
  const step = Math.max(10, Math.min(100, Math.round(level / 10) * 10));
  if (charging) return step >= 100 ? 'mdi:battery-charging-100' : `mdi:battery-charging-${step}`;
  return step >= 100 ? 'mdi:battery' : `mdi:battery-${step}`;
}

/** "just now", "4 min ago", "2 h ago", "3 days ago" in the user's language. */
export function relativeTime(ms: number, lang: string, now: number = Date.now()): string {
  const diff = Math.max(0, now - ms);
  const min = Math.floor(diff / 60000);
  if (min < 1) return localize('editor.uc_kit.just_now', lang, 'just now');
  if (min < 60) return localize('editor.uc_kit.min_ago', lang, '{n} min ago').replace('{n}', String(min));
  const h = Math.floor(min / 60);
  if (h < 24) return localize('editor.uc_kit.hours_ago', lang, '{n} h ago').replace('{n}', String(h));
  const d = Math.floor(h / 24);
  return localize('editor.uc_kit.days_ago', lang, '{n} days ago').replace('{n}', String(d));
}

/** Local "HH:MM" (or h:mm AM/PM) honouring the HA time format setting. */
export function formatClock(date: Date, hass: HomeAssistant | undefined): string {
  const tf = String(hass?.locale?.time_format || 'language');
  const lang = hass?.locale?.language || 'en';
  const opts: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };
  if (tf === '12') opts.hour12 = true;
  if (tf === '24') opts.hour12 = false;
  try {
    return date.toLocaleTimeString(lang, opts);
  } catch {
    return date.toLocaleTimeString(undefined, opts);
  }
}

/** Short random id for list items (bins, apps, rules). */
export function kitId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

/** Fires HA's more-info dialog from inside a module. */
export function openMoreInfo(node: EventTarget | null, entityId: string): void {
  if (!entityId) return;
  const ev = new CustomEvent('hass-more-info', {
    detail: { entityId },
    bubbles: true,
    composed: true,
  });
  (node || window).dispatchEvent(ev);
}

/** Shared look resolution: the same four keys and defaults as Humidifier. */
export function resolveLook(m: {
  active_color?: string | undefined;
  text_color?: string | undefined;
  secondary_text_color?: string | undefined;
  card_background_color?: string | undefined;
}): { accent: string; text: string; secondary: string; bg: string } {
  return {
    accent: m.active_color || 'var(--primary-color)',
    text: m.text_color || 'var(--primary-text-color)',
    secondary: m.secondary_text_color || 'var(--secondary-text-color)',
    bg: m.card_background_color || 'var(--uc-pane-bg, var(--card-background-color))',
  };
}

/** Light haptic tick on supporting phones (HA Companion listens for `haptic`). */
export function haptic(node: EventTarget | null, kind: 'light' | 'selection' = 'light'): void {
  const ev = new CustomEvent('haptic', { detail: kind, bubbles: true, composed: true });
  (node || window).dispatchEvent(ev);
}
