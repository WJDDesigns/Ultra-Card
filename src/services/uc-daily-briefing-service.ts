import type { HomeAssistant } from '../ha/types';
import { friendlyName, numericState, unitOf } from '../utils/uc-module-kit';

/**
 * Daily Briefing: gathers what matters in the home into short facts, asks the
 * user's own AI (HA AI Task or an LLM conversation agent) to turn them into a
 * briefing, and falls back to a plain local summary when no AI is set up.
 */

export interface BriefingFact {
  /** Short machine-friendly line handed to the AI and used by the local summary. */
  text: string;
  icon: string;
  /** Higher = more important. */
  weight: number;
}

export interface BriefingResult {
  headline: string;
  bullets: string[];
  source: 'ai' | 'local';
  generatedAt: number;
  slot: string;
}

const OPEN_CLASSES = new Set(['door', 'window', 'garage_door', 'opening']);

/** The refresh slot a moment belongs to: the latest refresh time today at or before now. */
export function currentSlot(refreshTimes: string[] | undefined, now: Date = new Date()): string {
  const times = (refreshTimes && refreshTimes.length ? refreshTimes : ['06:00'])
    .map(t => {
      const [h, m] = t.split(':');
      return Number(h) * 60 + Number(m || 0);
    })
    .filter(n => Number.isFinite(n))
    .sort((a, b) => a - b);
  const mins = now.getHours() * 60 + now.getMinutes();
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let pick = [...times].reverse().find(t => t <= mins);
  if (pick === undefined) {
    // Before the first refresh today: still yesterday's last briefing.
    day.setDate(day.getDate() - 1);
    pick = times[times.length - 1] ?? 0;
  }
  const y = day.getFullYear();
  const mo = String(day.getMonth() + 1).padStart(2, '0');
  const d = String(day.getDate()).padStart(2, '0');
  return `${y}-${mo}-${d}T${String(Math.floor(pick / 60)).padStart(2, '0')}:${String(pick % 60).padStart(2, '0')}`;
}

/** Facts about the home right now, most important first. */
export function gatherFacts(
  hass: HomeAssistant,
  opts: { entities?: string[] | undefined; weatherEntity?: string | undefined },
  events: Array<{ summary: string; start: Date; allDay: boolean }> = []
): BriefingFact[] {
  const facts: BriefingFact[] = [];
  const states = hass.states || {};
  const ids = Object.keys(states);

  const weatherId = opts.weatherEntity || ids.find(id => id.startsWith('weather.'));
  const w = weatherId ? states[weatherId] : undefined;
  if (w) {
    const a = w.attributes || {};
    const unit = String(a.temperature_unit || '°');
    const temp = typeof a.temperature === 'number' ? `${Math.round(a.temperature)}${unit}` : '';
    facts.push({
      text: `Weather: ${String(w.state).replace(/-/g, ' ')}${temp ? `, ${temp}` : ''}${typeof a.humidity === 'number' ? `, humidity ${a.humidity}%` : ''}`,
      icon: 'mdi:weather-partly-cloudy',
      weight: 90,
    });
  }

  for (const e of events.slice(0, 6)) {
    const time = e.allDay
      ? 'all day'
      : e.start.toLocaleTimeString(hass.locale?.language || 'en', { hour: 'numeric', minute: '2-digit' });
    facts.push({ text: `Calendar today: ${e.summary} (${time})`, icon: 'mdi:calendar', weight: 80 });
  }

  const people = ids.filter(id => id.startsWith('person.'));
  if (people.length) {
    const home = people.filter(id => states[id]?.state === 'home').map(id => friendlyName(hass, id));
    const away = people.filter(id => states[id]?.state !== 'home').map(id => friendlyName(hass, id));
    facts.push({
      text: `People: ${home.length ? `home: ${home.join(', ')}` : 'nobody home'}${away.length ? `; away: ${away.join(', ')}` : ''}`,
      icon: 'mdi:account-group',
      weight: 50,
    });
  }

  const open = ids.filter(id => {
    if (!id.startsWith('binary_sensor.')) return false;
    const st = states[id];
    return st?.state === 'on' && OPEN_CLASSES.has(String(st.attributes?.device_class || ''));
  });
  const garages = ids.filter(id => id.startsWith('cover.') && states[id]?.attributes?.device_class === 'garage' && states[id]?.state === 'open');
  const openNames = [...open, ...garages].map(id => friendlyName(hass, id));
  if (openNames.length) {
    facts.push({ text: `Open right now: ${openNames.slice(0, 6).join(', ')}`, icon: 'mdi:door-open', weight: 85 });
  }

  const unlocked = ids.filter(id => id.startsWith('lock.') && states[id]?.state === 'unlocked').map(id => friendlyName(hass, id));
  if (unlocked.length) facts.push({ text: `Unlocked: ${unlocked.join(', ')}`, icon: 'mdi:lock-open-variant', weight: 75 });

  const alarm = ids.find(id => id.startsWith('alarm_control_panel.'));
  if (alarm && states[alarm]) {
    facts.push({ text: `Alarm: ${String(states[alarm]?.state).replace(/_/g, ' ')}`, icon: 'mdi:shield-home', weight: 60 });
  }

  const lightsOn = ids.filter(id => id.startsWith('light.') && states[id]?.state === 'on').length;
  if (lightsOn) facts.push({ text: `Lights on: ${lightsOn}`, icon: 'mdi:lightbulb-group', weight: 30 });

  const updates = ids.filter(id => id.startsWith('update.') && states[id]?.state === 'on').map(id => friendlyName(hass, id));
  if (updates.length) {
    facts.push({ text: `Updates waiting: ${updates.length} (${updates.slice(0, 3).join(', ')})`, icon: 'mdi:package-up', weight: 35 });
  }

  const lowBatteries = ids
    .filter(id => id.startsWith('sensor.') && states[id]?.attributes?.device_class === 'battery')
    .filter(id => {
      const n = numericState(hass, id);
      return n !== null && n <= 15;
    })
    .map(id => `${friendlyName(hass, id)} ${Math.round(numericState(hass, id) as number)}%`);
  if (lowBatteries.length) {
    facts.push({ text: `Low batteries: ${lowBatteries.slice(0, 5).join(', ')}`, icon: 'mdi:battery-alert', weight: 55 });
  }

  for (const id of opts.entities || []) {
    if (!states[id]) continue;
    const n = numericState(hass, id);
    const value = n === null ? String(states[id]?.state) : `${Math.round(n * 10) / 10}${unitOf(hass, id) ? ` ${unitOf(hass, id)}` : ''}`;
    facts.push({ text: `${friendlyName(hass, id)}: ${value}`, icon: 'mdi:information-outline', weight: 70 });
  }

  return facts.sort((a, b) => b.weight - a.weight);
}

export function greetingKey(now: Date = new Date()): 'morning' | 'afternoon' | 'evening' {
  const h = now.getHours();
  if (h < 12) return 'morning';
  if (h < 18) return 'afternoon';
  return 'evening';
}

/** Instructions for the user's AI. Kept short so small local models cope. */
export function buildBriefingPrompt(
  facts: BriefingFact[],
  opts: { tone?: string | undefined; length?: string | undefined; extra?: string | undefined; userName?: string | undefined; language: string; now: Date }
): string {
  const tone =
    opts.tone === 'concise'
      ? 'Be brief and factual.'
      : opts.tone === 'playful'
        ? 'Be warm and a little playful.'
        : opts.tone === 'butler'
          ? 'Write like a polite, slightly formal house butler.'
          : 'Be friendly and natural.';
  const count = opts.length === 'medium' ? '4 to 6' : '2 to 4';
  return [
    `You write a short home briefing for ${opts.userName || 'the household'} shown on a smart home dashboard.`,
    `Today is ${opts.now.toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })}, ${opts.now.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })}.`,
    `Write in the language with code "${opts.language}". ${tone}`,
    `First line: a one-sentence headline. Then ${count} lines, each starting with "- ", each one useful sentence.`,
    'Mention only what matters: plans for the day, weather worth acting on, anything left open or unlocked, things that need attention. Skip routine facts.',
    'No markdown other than the "- " bullets. No sign-off. Do not invent facts.',
    opts.extra ? `Extra instructions: ${opts.extra}` : '',
    'Facts:',
    ...facts.slice(0, 24).map(f => `* ${f.text}`),
  ]
    .filter(Boolean)
    .join('\n');
}

/** Splits an AI reply into a headline and bullet lines. */
export function parseBriefing(text: string): { headline: string; bullets: string[] } {
  const lines = String(text || '')
    .replace(/\r/g, '')
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean)
    .map(l => l.replace(/^#+\s*/, '').replace(/\*\*/g, ''));
  if (!lines.length) return { headline: '', bullets: [] };
  const first = lines[0] as string;
  const isBullet = (l: string) => /^([-*•]|\d+[.)])\s+/.test(l);
  const headline = isBullet(first) ? '' : first;
  const rest = (headline ? lines.slice(1) : lines).map(l => l.replace(/^([-*•]|\d+[.)])\s+/, ''));
  return { headline, bullets: rest.slice(0, 8) };
}

/** Plain summary from the facts when there is no AI. */
export function localBriefing(facts: BriefingFact[]): { headline: string; bullets: string[] } {
  const top = facts.slice(0, 5);
  const attention = facts.filter(f => f.weight >= 55 && !f.text.startsWith('Weather') && !f.text.startsWith('Calendar'));
  const headline = attention.length
    ? `${attention.length} thing${attention.length === 1 ? '' : 's'} need${attention.length === 1 ? 's' : ''} attention.`
    : 'All quiet at home.';
  return { headline, bullets: top.map(f => f.text) };
}

/** Extracts text from an ai_task.generate_data or conversation.process response. */
export function aiResponseText(res: unknown): string {
  let cur: unknown = res;
  for (let i = 0; i < 4 && cur && typeof cur === 'object'; i++) {
    const rec = cur as Record<string, unknown>;
    if (typeof rec.data === 'string') return rec.data;
    const speech = (rec as { speech?: { plain?: { speech?: unknown } } }).speech?.plain?.speech;
    if (typeof speech === 'string') return speech;
    if (rec.response && typeof rec.response === 'object') {
      cur = rec.response;
      continue;
    }
    break;
  }
  return typeof cur === 'string' ? cur : '';
}

/** First AI Task entity, else the first LLM conversation agent (not the built-in one). */
export function pickAiEntity(hass: HomeAssistant | undefined, requested?: string | undefined): string {
  const ids = Object.keys(hass?.states || {});
  if (requested && ids.includes(requested)) return requested;
  return (
    ids.find(id => id.startsWith('ai_task.')) ||
    ids.find(id => id.startsWith('conversation.') && id !== 'conversation.home_assistant') ||
    ''
  );
}

export async function askAi(hass: HomeAssistant, aiEntity: string, prompt: string): Promise<string> {
  if (aiEntity.startsWith('ai_task.')) {
    const res = await hass.callWS<unknown>({
      type: 'call_service',
      domain: 'ai_task',
      service: 'generate_data',
      service_data: { task_name: 'Ultra Card daily briefing', instructions: prompt, entity_id: aiEntity },
      return_response: true,
    } as { type: string });
    return aiResponseText(res);
  }
  const res = await hass.callWS<unknown>({
    type: 'conversation/process',
    text: prompt,
    agent_id: aiEntity,
  } as { type: string });
  return aiResponseText(res);
}
