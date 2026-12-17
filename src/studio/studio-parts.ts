/**
 * UC Studio – rows and columns of an Ultra Card ("parts").
 *
 * Thin, pure wrappers over the builder's own layout mutations, so Studio's card
 * map changes a card exactly the way the old builder did. Every function
 * returns a new card, or null when nothing changes.
 */
import {
  addColumn,
  addRow,
  deleteColumn,
  deleteRow,
  duplicateColumn,
  duplicateRow,
  newColumn,
  newRow,
  MAX_COLUMNS,
  type Layout,
} from '../editor/layout/layout-mutations';
import { COLUMN_LAYOUTS, getLayoutsForColumnCount } from '../editor/layout/layout-tree-helpers';
import type { CardModule } from '../types';
import { moduleSlots, getAt, type Loose } from './studio-config';

export { MAX_COLUMNS };

/** A picked row (`column` null) or column of a card. */
export interface CardPart {
  row: number;
  column: number | null;
}

export const partKey = (part: CardPart | null): string =>
  !part ? '' : part.column === null ? `r:${part.row}` : `c:${part.row}:${part.column}`;

const layoutFor = (count: number): string =>
  getLayoutsForColumnCount(count)[0]?.id ?? `repeat(${count}, 1fr)`;

const LEGACY: Record<string, number[]> = {
  '50-50': [1, 1],
  '30-70': [3, 7],
  '70-30': [7, 3],
  '40-60': [4, 6],
  '60-40': [6, 4],
  '33-33-33': [1, 1, 1],
  '25-50-25': [1, 2, 1],
  '20-60-20': [1, 3, 1],
  '25-25-25-25': [1, 1, 1, 1],
};

/**
 * How wide each column of a row is next to the others (flex weights for the map).
 * Custom sizing is read where it is plain `fr` or `%`; anything else is even.
 */
export function columnWeights(row: Loose): number[] {
  const count = Array.isArray(row?.columns) ? row.columns.length : 0;
  const even = Array.from({ length: count }, () => 1);
  if (!count) return [];
  const id = String(row.column_layout ?? '');
  if (id === 'custom' && typeof row.custom_column_sizing === 'string') {
    const parts = row.custom_column_sizing.trim().split(/\s+/);
    const nums = parts.map((p: string) => {
      const m = /^(\d*\.?\d+)(fr|%)$/.exec(p);
      return m ? Number(m[1]) : NaN;
    });
    const units = new Set(parts.map((p: string) => p.replace(/^[\d.]+/, '')));
    if (nums.length === count && units.size === 1 && nums.every((n: number) => n > 0)) return nums;
    return even;
  }
  const known = COLUMN_LAYOUTS.find(l => l.id === id)?.proportions ?? LEGACY[id];
  return known && known.length === count ? [...known] : even;
}

const rowsOf = (card: Loose): Loose[] | null =>
  Array.isArray(card?.layout?.rows) ? card.layout.rows : null;

const withLayout = (card: Loose, layout: Layout | null): Loose | null =>
  layout ? { ...card, layout: { ...card.layout, rows: layout.rows } } : null;

let seq = 0;
const stamp = (): string => `${Date.now()}-${(seq++).toString(36)}`;

/** Fresh ids for a module and everything inside it. */
function regenerateIds(module: CardModule): void {
  const m = module as Loose;
  m.id = `${m.type ?? 'module'}-${stamp()}-${Math.random().toString(36).slice(2, 8)}`;
  for (const slot of moduleSlots(m)) {
    const list = getAt(m, slot.path);
    if (Array.isArray(list)) for (const child of list) if (child) regenerateIds(child);
  }
}

/** Add a row (with one empty column) after `after`, or at the end. */
export function addCardRow(card: Loose, after?: number): { card: Loose; row: number } | null {
  const rows = rowsOf(card);
  if (!rows) return null;
  const row = { ...newRow(), id: `row-${stamp()}`, columns: [newColumn()] };
  const added = addRow({ rows }, row);
  const at = after === undefined || after < 0 || after >= rows.length ? rows.length : after + 1;
  const list = [...added.rows];
  list.splice(at, 0, list.pop() as Loose);
  return { card: withLayout(card, { rows: list }), row: at };
}

export function addCardColumn(card: Loose, row: number): { card: Loose; column: number } | null {
  const rows = rowsOf(card);
  const next = rows ? addColumn({ rows }, row, layoutFor) : null;
  return next ? { card: withLayout(card, next), column: next.rows[row].columns.length - 1 } : null;
}

export function removeCardRow(card: Loose, row: number): Loose | null {
  const rows = rowsOf(card);
  return rows ? withLayout(card, deleteRow({ rows }, row)) : null;
}

/** A row always keeps one column. */
export function removeCardColumn(card: Loose, row: number, column: number): Loose | null {
  const rows = rowsOf(card);
  if (!rows || (rows[row]?.columns?.length ?? 0) <= 1) return null;
  return withLayout(card, deleteColumn({ rows }, row, column, layoutFor));
}

export function duplicateCardRow(card: Loose, row: number): Loose | null {
  const rows = rowsOf(card);
  const next = rows ? duplicateRow({ rows }, row) : null;
  if (!next) return null;
  const copy = next.rows[row + 1] as Loose;
  copy.id = `row-${stamp()}`;
  for (const c of copy.columns ?? []) for (const m of c.modules ?? []) regenerateIds(m);
  return withLayout(card, next);
}

export function duplicateCardColumn(card: Loose, row: number, column: number): Loose | null {
  const rows = rowsOf(card);
  return rows
    ? withLayout(card, duplicateColumn({ rows }, row, column, layoutFor, regenerateIds))
    : null;
}

/** Move a row up or down by `by` places. */
export function moveCardRow(card: Loose, row: number, by: number): Loose | null {
  const rows = rowsOf(card);
  const to = row + by;
  if (!rows || !rows[row] || to < 0 || to >= rows.length || !by) return null;
  const list = [...rows];
  list.splice(to, 0, list.splice(row, 1)[0]);
  return withLayout(card, { rows: list });
}

/** Move a column left or right inside its row. The row keeps its layout. */
export function moveCardColumn(card: Loose, row: number, column: number, by: number): Loose | null {
  const rows = rowsOf(card);
  const cols = rows?.[row]?.columns;
  const to = column + by;
  if (!rows || !Array.isArray(cols) || !cols[column] || to < 0 || to >= cols.length || !by)
    return null;
  const list = [...cols];
  list.splice(to, 0, list.splice(column, 1)[0]);
  return withLayout(card, {
    rows: rows.map((r, i) => (i === row ? { ...r, columns: list } : r)),
  });
}

/** Pick one of the ready-made layouts for the row's column count. */
export function setRowLayout(card: Loose, row: number, id: string): Loose | null {
  const rows = rowsOf(card);
  if (!rows?.[row] || rows[row].column_layout === id) return null;
  return withLayout(card, {
    rows: rows.map((r, i) => {
      if (i !== row) return r;
      const next = { ...r, column_layout: id };
      delete next.custom_column_sizing;
      return next;
    }),
  });
}

/** The ready-made layouts a row with this many columns can use. */
export const layoutsFor = (
  count: number
): Array<{ id: string; name: string; proportions: number[] }> =>
  getLayoutsForColumnCount(count).filter(
    (l, i, all) => all.findIndex(o => o.proportions.join() === l.proportions.join()) === i
  );
