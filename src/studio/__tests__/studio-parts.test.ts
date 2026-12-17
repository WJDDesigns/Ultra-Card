import { describe, expect, it } from 'vitest';
import {
  addCardColumn,
  addCardRow,
  columnWeights,
  duplicateCardColumn,
  duplicateCardRow,
  layoutsFor,
  moveCardColumn,
  moveCardRow,
  partKey,
  removeCardColumn,
  removeCardRow,
  setRowLayout,
} from '../studio-parts';

const card = () => ({
  type: 'custom:ultra-card',
  layout: {
    rows: [
      {
        id: 'r1',
        column_layout: '1-col',
        columns: [{ id: 'c1', modules: [{ id: 't', type: 'text' }] }],
      },
      {
        id: 'r2',
        column_layout: '1-3-2-3',
        columns: [
          { id: 'c2', modules: [{ id: 'i', type: 'icon' }] },
          {
            id: 'c3',
            modules: [{ id: 'h', type: 'horizontal', modules: [{ id: 's', type: 'separator' }] }],
          },
        ],
      },
    ],
  },
});
const shape = (c: any) =>
  c.layout.rows.map((r: any) =>
    r.columns.map((col: any) => col.modules.map((m: any) => m.type).join('+') || '-')
  );

describe('studio parts', () => {
  it('names parts', () => {
    expect(partKey(null)).toBe('');
    expect(partKey({ row: 1, column: null })).toBe('r:1');
    expect(partKey({ row: 1, column: 0 })).toBe('c:1:0');
  });

  it('reads column weights from layouts and custom sizing', () => {
    const c = card();
    expect(columnWeights(c.layout.rows[0])).toEqual([1]);
    expect(columnWeights(c.layout.rows[1])).toEqual([1, 2]);
    expect(
      columnWeights({ column_layout: 'custom', custom_column_sizing: '3fr 1fr', columns: [{}, {}] })
    ).toEqual([3, 1]);
    expect(
      columnWeights({
        column_layout: 'custom',
        custom_column_sizing: '100px 1fr',
        columns: [{}, {}],
      })
    ).toEqual([1, 1]);
    expect(columnWeights({ column_layout: '30-70', columns: [{}, {}] })).toEqual([3, 7]);
    expect(columnWeights({ columns: [{}, {}, {}] })).toEqual([1, 1, 1]);
  });

  it('adds a row after a given one, with one empty column', () => {
    const c = card();
    const res = addCardRow(c, 0)!;
    expect(res.row).toBe(1);
    expect(shape(res.card)).toEqual([['text'], ['-'], ['icon', 'horizontal']]);
    expect(addCardRow(c)!.row).toBe(2);
    expect(shape(c)).toEqual([['text'], ['icon', 'horizontal']]);
  });

  it('adds and removes columns and resets the layout for the new count', () => {
    const c = card();
    const res = addCardColumn(c, 1)!;
    expect(res.column).toBe(2);
    expect(res.card.layout.rows[1].column_layout).toBe('1-3-1-3-1-3');
    const less = removeCardColumn(c, 1, 0)!;
    expect(shape(less)).toEqual([['text'], ['horizontal']]);
    expect(less.layout.rows[1].column_layout).toBe('1-col');
    expect(removeCardColumn(c, 0, 0)).toBeNull();
  });

  it('keeps one row', () => {
    const c = card();
    const one = removeCardRow(c, 0)!;
    expect(shape(one)).toEqual([['icon', 'horizontal']]);
    expect(removeCardRow(one, 0)).toBeNull();
  });

  it('duplicates with fresh ids, nested ones too', () => {
    const c = card();
    const row = duplicateCardRow(c, 1)!;
    expect(shape(row)).toEqual([['text'], ['icon', 'horizontal'], ['icon', 'horizontal']]);
    const ids = JSON.stringify(row).match(/"id":"[^"]+"/g)!;
    expect(new Set(ids).size).toBe(ids.length);
    const col = duplicateCardColumn(c, 1, 1)!;
    expect(shape(col)).toEqual([['text'], ['icon', 'horizontal', 'horizontal']]);
    const ids2 = JSON.stringify(col).match(/"id":"[^"]+"/g)!;
    expect(new Set(ids2).size).toBe(ids2.length);
  });

  it('moves rows and columns', () => {
    const c = card();
    expect(shape(moveCardRow(c, 0, 1)!)).toEqual([['icon', 'horizontal'], ['text']]);
    expect(moveCardRow(c, 0, -1)).toBeNull();
    expect(shape(moveCardColumn(c, 1, 0, 1)!)).toEqual([['text'], ['horizontal', 'icon']]);
    expect(moveCardColumn(c, 1, 1, 1)).toBeNull();
  });

  it('sets a row layout and drops custom sizing', () => {
    const c: any = card();
    c.layout.rows[1].custom_column_sizing = '1fr 3fr';
    const next = setRowLayout(c, 1, '2-3-1-3')!;
    expect(next.layout.rows[1].column_layout).toBe('2-3-1-3');
    expect(next.layout.rows[1].custom_column_sizing).toBeUndefined();
    expect(setRowLayout(next, 1, '2-3-1-3')).toBeNull();
    expect(layoutsFor(4).map(l => l.proportions.join('-'))).toEqual(['1-1-1-1', '1-2-2-1']);
  });
});
