import type { HomeAssistant } from '../ha/types';
import { type UcStoredRecord, ucRecordStore } from './uc-record-store';

/**
 * Family Board: notes, chores with points and a weekly meal plan, all stored in
 * one Home Assistant to-do list (namespaced records), so the board syncs to
 * every wall tablet and phone without a backend.
 */

export const FAMILY_BOARD_NS = 'family_board';

export const NOTE_COLORS = ['#FFF59D', '#FFCC80', '#A5D6A7', '#90CAF9', '#F48FB1', '#CE93D8'];

export type ChoreRepeat = 'none' | 'daily' | 'weekly';

export interface ChoreDone {
  by: string;
  at: string;
}

export interface NotePayload {
  kind: 'note';
  text: string;
  color?: string | undefined;
  by?: string | undefined;
  pinned?: boolean | undefined;
  at: string;
}

export interface ChorePayload {
  kind: 'chore';
  title: string;
  points: number;
  assignee?: string | undefined;
  repeat: ChoreRepeat;
  done?: ChoreDone[] | undefined;
}

export interface MealPayload {
  kind: 'meal';
  date: string;
  text: string;
}

export type BoardPayload = NotePayload | ChorePayload | MealPayload;

export interface BoardNote extends NotePayload {
  uid: string;
}
export interface BoardChore extends ChorePayload {
  uid: string;
  completed: boolean;
}
export interface BoardMeal extends MealPayload {
  uid: string;
}

export interface Board {
  notes: BoardNote[];
  chores: BoardChore[];
  meals: BoardMeal[];
}

/** YYYY-MM-DD in local time. */
export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Local midnight that starts the week containing `now`. */
export function weekStart(now: Date, starts: 'monday' | 'sunday' = 'monday'): Date {
  const day = now.getDay(); // 0 = Sunday
  const back = starts === 'sunday' ? day : (day + 6) % 7;
  const d = startOfDay(now);
  d.setDate(d.getDate() - back);
  return d;
}

export function weekDays(start: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

export function parseBoard(records: UcStoredRecord<BoardPayload>[]): Board {
  const board: Board = { notes: [], chores: [], meals: [] };
  for (const r of records) {
    const p = r.payload as BoardPayload | null;
    if (!p || typeof p !== 'object') continue;
    if (p.kind === 'note' && typeof p.text === 'string') {
      board.notes.push({ ...p, uid: r.uid });
    } else if (p.kind === 'chore') {
      board.chores.push({
        ...p,
        title: p.title || r.summary,
        points: Number.isFinite(Number(p.points)) ? Number(p.points) : 0,
        repeat: p.repeat === 'daily' || p.repeat === 'weekly' ? p.repeat : 'none',
        done: Array.isArray(p.done) ? p.done : [],
        uid: r.uid,
        completed: r.status === 'completed',
      });
    } else if (p.kind === 'meal' && typeof p.date === 'string') {
      board.meals.push({ ...p, uid: r.uid });
    }
  }
  board.notes.sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || Date.parse(b.at) - Date.parse(a.at));
  return board;
}

/** Most recent completion of a chore, if any. */
export function lastDone(chore: ChorePayload): ChoreDone | null {
  const done = chore.done || [];
  let best: ChoreDone | null = null;
  for (const d of done) if (!best || Date.parse(d.at) > Date.parse(best.at)) best = d;
  return best;
}

/** Whether the chore counts as done right now (repeating chores reset each day / week). */
export function isChoreDone(
  chore: BoardChore | (ChorePayload & { completed?: boolean }),
  now: Date,
  starts: 'monday' | 'sunday' = 'monday'
): boolean {
  if (chore.repeat === 'none') return !!chore.completed || (chore.done || []).length > 0;
  const last = lastDone(chore);
  if (!last) return false;
  const t = Date.parse(last.at);
  const from = chore.repeat === 'daily' ? startOfDay(now).getTime() : weekStart(now, starts).getTime();
  return t >= from;
}

export interface LeaderRow {
  person: string;
  points: number;
  count: number;
}

/** Points earned this week, per person, highest first. People with nothing still appear. */
export function leaderboard(
  chores: ChorePayload[],
  people: string[],
  now: Date,
  starts: 'monday' | 'sunday' = 'monday'
): LeaderRow[] {
  const from = weekStart(now, starts).getTime();
  const rows = new Map<string, LeaderRow>(people.map(p => [p, { person: p, points: 0, count: 0 }]));
  for (const c of chores) {
    for (const d of c.done || []) {
      if (!d.by || Date.parse(d.at) < from) continue;
      const row = rows.get(d.by) || { person: d.by, points: 0, count: 0 };
      row.points += Number(c.points) || 0;
      row.count += 1;
      rows.set(d.by, row);
    }
  }
  return [...rows.values()].sort((a, b) => b.points - a.points || b.count - a.count);
}

/** Keeps the done log short: only this and last week matter for the board. */
export function pruneDone(done: ChoreDone[], now: Date): ChoreDone[] {
  const cutoff = now.getTime() - 15 * 24 * 3600 * 1000;
  return done.filter(d => Date.parse(d.at) >= cutoff).slice(-60);
}

/** person.* entities on the board (all of them when none are configured). */
export function boardPeople(hass: HomeAssistant, configured?: string[]): string[] {
  const list = configured && configured.length ? configured : Object.keys(hass?.states || {}).filter(id => id.startsWith('person.'));
  return list.filter(id => hass?.states?.[id]);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts.length > 1 ? parts[parts.length - 1]?.[0] || '' : '')).toUpperCase() || '?';
}

class FamilyBoardService {
  load(hass: HomeAssistant, todo: string, onUpdate?: () => void): Promise<Board> {
    return ucRecordStore.getRecords<BoardPayload>(hass, todo, FAMILY_BOARD_NS, onUpdate).then(parseBoard);
  }

  addNote(hass: HomeAssistant, todo: string, text: string, color: string, by?: string): Promise<void> {
    const payload: NotePayload = { kind: 'note', text, color, at: new Date().toISOString() };
    if (by) payload.by = by;
    return ucRecordStore.addRecord(hass, todo, FAMILY_BOARD_NS, `📌 ${text.slice(0, 60)}`, payload);
  }

  addChore(hass: HomeAssistant, todo: string, chore: Omit<ChorePayload, 'kind' | 'done'>): Promise<void> {
    const payload: ChorePayload = { kind: 'chore', ...chore, done: [] };
    return ucRecordStore.addRecord(hass, todo, FAMILY_BOARD_NS, `🧹 ${chore.title}`, payload);
  }

  async completeChore(hass: HomeAssistant, todo: string, chore: BoardChore, by: string, now = new Date()): Promise<void> {
    const done = pruneDone([...(chore.done || []), { by, at: now.toISOString() }], now);
    await ucRecordStore.patchRecord<ChorePayload>(hass, todo, FAMILY_BOARD_NS, chore.uid, {
      payload: { done },
      status: chore.repeat === 'none' ? 'completed' : 'needs_action',
    });
  }

  /** Undo the latest completion inside the current period. */
  async undoChore(hass: HomeAssistant, todo: string, chore: BoardChore): Promise<void> {
    const done = [...(chore.done || [])];
    const last = lastDone(chore);
    const next = last ? done.filter(d => d !== last) : done;
    await ucRecordStore.patchRecord<ChorePayload>(hass, todo, FAMILY_BOARD_NS, chore.uid, {
      payload: { done: next },
      status: 'needs_action',
    });
  }

  async setMeal(hass: HomeAssistant, todo: string, date: string, text: string, existing?: BoardMeal): Promise<void> {
    if (existing && !text.trim()) return ucRecordStore.removeRecord(hass, todo, existing.uid);
    if (existing) {
      return ucRecordStore.patchRecord<MealPayload>(hass, todo, FAMILY_BOARD_NS, existing.uid, {
        summary: `🍽️ ${date}: ${text}`,
        payload: { text },
      });
    }
    if (!text.trim()) return;
    const payload: MealPayload = { kind: 'meal', date, text };
    return ucRecordStore.addRecord(hass, todo, FAMILY_BOARD_NS, `🍽️ ${date}: ${text}`, payload);
  }

  togglePin(hass: HomeAssistant, todo: string, note: BoardNote): Promise<void> {
    return ucRecordStore.patchRecord<NotePayload>(hass, todo, FAMILY_BOARD_NS, note.uid, {
      payload: { pinned: !note.pinned },
    });
  }

  remove(hass: HomeAssistant, todo: string, uid: string): Promise<void> {
    return ucRecordStore.removeRecord(hass, todo, uid);
  }
}

export const ucFamilyBoardService = new FamilyBoardService();
