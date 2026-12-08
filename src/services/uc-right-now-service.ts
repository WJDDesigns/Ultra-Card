import type { HomeAssistant } from '../ha/types';
import type { RightNowRule } from '../types';
import { deviceSiblings, friendlyName, numericState } from '../utils/uc-module-kit';

/**
 * Right Now: scans the home for what matters at this moment and ranks it.
 * Every situation is a small pure check over `hass.states`, so the module
 * stays fast and works offline.
 */

export const RIGHT_NOW_WATCHES = [
  'safety',
  'alarm',
  'doorbell',
  'rain_windows',
  'garage',
  'unlocked',
  'open_doors',
  'appliances',
  'timers',
  'away_lights',
  'low_battery',
  'media',
  'updates',
] as const;
export type RightNowWatch = (typeof RIGHT_NOW_WATCHES)[number];

export interface RightNowAction {
  label: string;
  icon: string;
  domain: string;
  service: string;
  data: Record<string, unknown>;
}

export interface RightNowItem {
  id: string;
  icon: string;
  /** Message key + English fallback, filled with `vars` by the module. */
  key: string;
  fallback: string;
  vars: Record<string, string>;
  priority: number;
  urgent: boolean;
  entity?: string | undefined;
  action?: RightNowAction | undefined;
  /** Ends at this epoch ms (timers): the module re-renders to count down. */
  endsAt?: number | undefined;
}

const MIN = 60 * 1000;
const RAINY = new Set(['rainy', 'pouring', 'lightning-rainy', 'snowy-rainy', 'hail']);
const SAFETY_CLASSES = new Set(['moisture', 'smoke', 'gas', 'carbon_monoxide', 'safety', 'problem']);

function since(hass: HomeAssistant, id: string): number {
  const t = Date.parse(String(hass.states[id]?.last_changed || ''));
  return Number.isFinite(t) ? t : Date.now();
}

function dc(hass: HomeAssistant, id: string): string {
  return String(hass.states[id]?.attributes?.device_class || '');
}

/** Evaluates a custom rule's state condition: "on", ">30", "<=5", "!=off". */
export function ruleMatches(state: string, condition: string): boolean {
  const c = (condition || '').trim();
  if (!c) return false;
  const m = /^(>=|<=|!=|>|<|=)?\s*(.+)$/.exec(c);
  if (!m) return false;
  const op = m[1] || '=';
  const target = (m[2] || '').trim();
  const a = Number(state);
  const b = Number(target);
  const numeric = Number.isFinite(a) && Number.isFinite(b) && target !== '';
  switch (op) {
    case '>':
      return numeric && a > b;
    case '<':
      return numeric && a < b;
    case '>=':
      return numeric && a >= b;
    case '<=':
      return numeric && a <= b;
    case '!=':
      return state.toLowerCase() !== target.toLowerCase();
    default:
      return state.toLowerCase() === target.toLowerCase();
  }
}

export function collectRightNow(
  hass: HomeAssistant,
  opts: { watch?: string[] | undefined; rules?: RightNowRule[] | undefined; exclude?: string[] | undefined; now?: number }
): RightNowItem[] {
  const now = opts.now ?? Date.now();
  const watch = new Set(opts.watch && opts.watch.length ? opts.watch : RIGHT_NOW_WATCHES);
  const exclude = new Set(opts.exclude || []);
  const states = hass.states || {};
  const ids = Object.keys(states).filter(id => !exclude.has(id));
  const items: RightNowItem[] = [];
  const hour = new Date(now).getHours();
  const name = (id: string) => friendlyName(hass, id);

  if (watch.has('safety')) {
    for (const id of ids) {
      if (id.startsWith('binary_sensor.') && states[id]?.state === 'on' && SAFETY_CLASSES.has(dc(hass, id))) {
        items.push({
          id: `safety:${id}`,
          icon: dc(hass, id) === 'moisture' ? 'mdi:water-alert' : dc(hass, id) === 'smoke' ? 'mdi:smoke-detector-alert' : 'mdi:alert-octagon',
          key: 'safety',
          fallback: '{name} needs attention',
          vars: { name: name(id) },
          priority: 120,
          urgent: true,
          entity: id,
        });
      }
    }
  }

  if (watch.has('alarm')) {
    for (const id of ids.filter(i => i.startsWith('alarm_control_panel.'))) {
      const s = states[id]?.state;
      if (s === 'triggered') {
        items.push({ id: `alarm:${id}`, icon: 'mdi:alarm-light', key: 'alarm_triggered', fallback: 'Alarm triggered: {name}', vars: { name: name(id) }, priority: 125, urgent: true, entity: id });
      } else if (s === 'pending' || s === 'arming') {
        items.push({ id: `alarm:${id}`, icon: 'mdi:shield-sync', key: 'alarm_arming', fallback: '{name} is arming', vars: { name: name(id) }, priority: 70, urgent: false, entity: id });
      }
    }
  }

  if (watch.has('doorbell')) {
    for (const id of ids.filter(i => /doorbell|ding|ring/.test(i))) {
      const st = states[id];
      if (!st) continue;
      let pressedAt: number | null = null;
      if (id.startsWith('event.')) {
        const t = Date.parse(String(st.state));
        if (Number.isFinite(t)) pressedAt = t;
      } else if ((id.startsWith('binary_sensor.') && st.state === 'on') || id.startsWith('event.')) {
        pressedAt = since(hass, id);
      }
      if (pressedAt !== null && now - pressedAt < 3 * MIN) {
        const cam = deviceSiblings(hass, id).find(s => s.startsWith('camera.'));
        items.push({
          id: `doorbell:${id}`,
          icon: 'mdi:doorbell-video',
          key: 'doorbell',
          fallback: 'Someone is at the door',
          vars: {},
          priority: 110,
          urgent: true,
          entity: cam || id,
        });
      }
    }
  }

  const openWindows = ids.filter(
    id => id.startsWith('binary_sensor.') && states[id]?.state === 'on' && dc(hass, id) === 'window'
  );
  if (watch.has('rain_windows') && openWindows.length) {
    const weather = ids.find(id => id.startsWith('weather.'));
    if (weather && RAINY.has(String(states[weather]?.state))) {
      items.push({
        id: 'rain_windows',
        icon: 'mdi:weather-pouring',
        key: 'rain_windows',
        fallback: 'It is raining and windows are open: {names}',
        vars: { n: String(openWindows.length), names: openWindows.slice(0, 3).map(name).join(', ') },
        priority: 95,
        urgent: true,
        entity: openWindows[0],
      });
    }
  }

  if (watch.has('garage')) {
    for (const id of ids.filter(i => i.startsWith('cover.') && dc(hass, i) === 'garage' && states[i]?.state === 'open')) {
      const mins = Math.round((now - since(hass, id)) / MIN);
      items.push({
        id: `garage:${id}`,
        icon: 'mdi:garage-open-variant',
        key: 'garage_open',
        fallback: '{name} open for {min} min',
        vars: { name: name(id), min: String(mins) },
        priority: hour >= 21 || hour < 6 ? 92 : 60 + Math.min(25, mins / 4),
        urgent: hour >= 21 || hour < 6,
        entity: id,
        action: { label: 'close', icon: 'mdi:arrow-down-box', domain: 'cover', service: 'close_cover', data: { entity_id: id } },
      });
    }
  }

  if (watch.has('unlocked')) {
    for (const id of ids.filter(i => i.startsWith('lock.') && states[i]?.state === 'unlocked')) {
      const mins = Math.round((now - since(hass, id)) / MIN);
      const night = hour >= 21 || hour < 6;
      if (!night && mins < 30) continue;
      items.push({
        id: `lock:${id}`,
        icon: 'mdi:lock-open-alert',
        key: 'unlocked',
        fallback: '{name} is unlocked',
        vars: { name: name(id), min: String(mins) },
        priority: night ? 85 : 50,
        urgent: night,
        entity: id,
        action: { label: 'lock', icon: 'mdi:lock', domain: 'lock', service: 'lock', data: { entity_id: id } },
      });
    }
  }

  if (watch.has('open_doors')) {
    for (const id of ids) {
      if (!id.startsWith('binary_sensor.') || states[id]?.state !== 'on') continue;
      const cls = dc(hass, id);
      if (cls !== 'door' && cls !== 'garage_door' && cls !== 'window') continue;
      if (cls === 'window' && items.some(i => i.id === 'rain_windows')) continue;
      const mins = Math.round((now - since(hass, id)) / MIN);
      if (mins < 10) continue;
      items.push({
        id: `open:${id}`,
        icon: cls === 'window' ? 'mdi:window-open-variant' : 'mdi:door-open',
        key: 'open_long',
        fallback: '{name} open for {min} min',
        vars: { name: name(id), min: String(mins) },
        priority: 45 + Math.min(30, mins / 6),
        urgent: false,
        entity: id,
      });
    }
  }

  if (watch.has('appliances')) {
    for (const id of ids.filter(i => i.startsWith('sensor.'))) {
      const st = states[id];
      if (!st) continue;
      const lower = id.toLowerCase();
      if (/remaining|time_left|finish|end_time/.test(lower)) {
        let minsLeft: number | null = null;
        const ts = Date.parse(String(st.state));
        if (dc(hass, id) === 'timestamp' && Number.isFinite(ts)) minsLeft = Math.round((ts - now) / MIN);
        else {
          const n = numericState(hass, id);
          const unit = String(st.attributes?.unit_of_measurement || 'min');
          if (n !== null) minsLeft = unit === 'h' ? n * 60 : unit === 's' ? n / 60 : n;
        }
        if (minsLeft !== null && minsLeft > 0 && minsLeft <= 15) {
          items.push({
            id: `appliance:${id}`,
            icon: 'mdi:timer-sand-complete',
            key: 'appliance_soon',
            fallback: '{name}: done in {min} min',
            vars: { name: name(id).replace(/\s*(remaining( time)?|time left|finish( time)?|end time)$/i, ''), min: String(Math.max(1, Math.round(minsLeft))) },
            priority: 68,
            urgent: false,
            entity: id,
          });
        }
      } else if (/(washer|dryer|dishwasher|washing|oven)/.test(lower) && /(state|status|operation)/.test(lower)) {
        const s = String(st.state).toLowerCase();
        if (/(finished|complete|done|end)/.test(s) && now - since(hass, id) < 45 * MIN) {
          items.push({
            id: `appliance_done:${id}`,
            icon: 'mdi:check-circle-outline',
            key: 'appliance_done',
            fallback: '{name} finished',
            vars: { name: name(id).replace(/\s*(state|status|operation( state)?)$/i, '') },
            priority: 72,
            urgent: false,
            entity: id,
          });
        }
      }
    }
  }

  if (watch.has('timers')) {
    for (const id of ids.filter(i => i.startsWith('timer.') && states[i]?.state === 'active')) {
      const finishes = Date.parse(String(states[id]?.attributes?.finishes_at || ''));
      items.push({
        id: `timer:${id}`,
        icon: 'mdi:timer-outline',
        key: 'timer',
        fallback: '{name}: {left} left',
        vars: { name: name(id), left: '' },
        priority: 66,
        urgent: false,
        entity: id,
        endsAt: Number.isFinite(finishes) ? finishes : undefined,
        action: { label: 'cancel', icon: 'mdi:stop', domain: 'timer', service: 'cancel', data: { entity_id: id } },
      });
    }
  }

  if (watch.has('away_lights')) {
    const people = ids.filter(id => id.startsWith('person.'));
    const lightsOn = ids.filter(id => id.startsWith('light.') && states[id]?.state === 'on');
    if (people.length && lightsOn.length && people.every(id => states[id]?.state !== 'home')) {
      items.push({
        id: 'away_lights',
        icon: 'mdi:lightbulb-alert-outline',
        key: 'away_lights',
        fallback: 'Nobody is home but lights are on: {n}',
        vars: { n: String(lightsOn.length) },
        priority: 58,
        urgent: false,
        action: { label: 'turn_off', icon: 'mdi:lightbulb-off', domain: 'light', service: 'turn_off', data: { entity_id: lightsOn } },
      });
    }
  }

  if (watch.has('low_battery')) {
    const low = ids.filter(id => {
      if (!id.startsWith('sensor.') || dc(hass, id) !== 'battery') return false;
      const n = numericState(hass, id);
      return n !== null && n <= 10;
    });
    if (low.length) {
      items.push({
        id: 'low_battery',
        icon: 'mdi:battery-alert-variant-outline',
        key: 'low_battery',
        fallback: 'Low battery: {names}',
        vars: { n: String(low.length), names: low.slice(0, 3).map(name).join(', ') },
        priority: 32,
        urgent: false,
        entity: low[0],
      });
    }
  }

  if (watch.has('media')) {
    for (const id of ids.filter(i => i.startsWith('media_player.') && states[i]?.state === 'playing').slice(0, 2)) {
      const a = states[id]?.attributes || {};
      items.push({
        id: `media:${id}`,
        icon: 'mdi:play-circle-outline',
        key: 'media',
        fallback: '{title} on {name}',
        vars: { title: String(a.media_title || a.app_name || 'Playing'), name: name(id) },
        priority: 22,
        urgent: false,
        entity: id,
        action: { label: 'pause', icon: 'mdi:pause', domain: 'media_player', service: 'media_pause', data: { entity_id: id } },
      });
    }
  }

  if (watch.has('updates')) {
    const updates = ids.filter(id => id.startsWith('update.') && states[id]?.state === 'on');
    if (updates.length) {
      items.push({
        id: 'updates',
        icon: 'mdi:package-up',
        key: 'updates',
        fallback: 'Updates ready to install: {n}',
        vars: { n: String(updates.length) },
        priority: 14,
        urgent: false,
        entity: updates[0],
      });
    }
  }

  for (const rule of opts.rules || []) {
    const st = rule.entity ? states[rule.entity] : undefined;
    if (!st || !ruleMatches(String(st.state), rule.state)) continue;
    items.push({
      id: `rule:${rule.id}`,
      icon: rule.icon || 'mdi:star-four-points-outline',
      key: 'custom',
      fallback: rule.message || '{name}: {state}',
      vars: { name: name(rule.entity), state: String(st.state) },
      priority: rule.priority ?? 60,
      urgent: (rule.priority ?? 60) >= 100,
      entity: rule.entity,
    });
  }

  return items.sort((a, b) => b.priority - a.priority);
}

/** "4:05" style countdown. */
export function countdown(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}
