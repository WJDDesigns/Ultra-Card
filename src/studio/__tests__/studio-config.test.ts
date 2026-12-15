import { describe, expect, it } from 'vitest';
import {
  StudioHistory,
  cardLabel,
  cardTypeLabel,
  defaultInsertList,
  findCardPath,
  getAt,
  insertAt,
  isUltraCardType,
  listViewCards,
  moveBy,
  removeAt,
  setAt,
} from '../studio-config';

const dashboard = () => ({
  views: [
    {
      title: 'Home',
      type: 'sections',
      sections: [
        {
          type: 'grid',
          cards: [
            { type: 'heading', heading: 'Living room' },
            { type: 'tile', entity: 'light.lamp' },
          ],
        },
        {
          type: 'grid',
          cards: [
            {
              type: 'vertical-stack',
              cards: [
                { type: 'entities', title: 'List', entities: [] },
                { type: 'conditional', conditions: [], card: { type: 'markdown', content: 'hi' } },
              ],
            },
          ],
        },
      ],
    },
    { title: 'Classic', cards: [{ type: 'gauge', entity: 'sensor.power' }] },
  ],
});

describe('studio-config paths', () => {
  it('reads and writes without touching the original', () => {
    const config = dashboard();
    const path = ['views', 0, 'sections', 0, 'cards', 1];
    const next = setAt(config, path, { type: 'tile', entity: 'light.lamp', name: 'Lamp' });

    expect(getAt(next, path).name).toBe('Lamp');
    expect(getAt(config, path).name).toBeUndefined();
    // Everything off the edited path is shared, not copied.
    expect(getAt(next, ['views', 1])).toBe(getAt(config, ['views', 1]));
    expect(getAt(next, ['views', 0, 'sections', 1])).toBe(
      getAt(config, ['views', 0, 'sections', 1])
    );
    expect(getAt(next, ['views', 0])).not.toBe(getAt(config, ['views', 0]));
  });

  it('returns the same object when nothing changes', () => {
    const config = dashboard();
    const path = ['views', 1, 'cards', 0];
    expect(setAt(config, path, getAt(config, path))).toBe(config);
  });

  it('inserts, removes and moves list items', () => {
    const config = dashboard();
    const list = ['views', 0, 'sections', 0, 'cards'];

    const added = insertAt(config, list, { type: 'button' }, 1);
    expect(getAt(added, list).map((c: any) => c.type)).toEqual(['heading', 'button', 'tile']);

    const appended = insertAt(config, list, { type: 'button' });
    expect(getAt(appended, list)).toHaveLength(3);
    expect(getAt(appended, [...list, 2]).type).toBe('button');

    const removed = removeAt(added, [...list, 1]);
    expect(getAt(removed, list).map((c: any) => c.type)).toEqual(['heading', 'tile']);
    expect(removeAt(config, [...list, 9])).toBe(config);

    const moved = moveBy(config, [...list, 0], 1);
    expect(moved.path).toEqual([...list, 1]);
    expect(getAt(moved.config, list).map((c: any) => c.type)).toEqual(['tile', 'heading']);
    // Already first: nothing to do.
    expect(moveBy(config, [...list, 0], -1).config).toBe(config);
  });
});

describe('studio-config card walk', () => {
  it('lists every card of a view, parents before children', () => {
    const config = dashboard();
    const refs = listViewCards(config, 0);
    expect(refs.map(r => `${r.depth}:${r.config.type}`)).toEqual([
      '0:heading',
      '0:tile',
      '0:vertical-stack',
      '1:entities',
      '1:conditional',
      '2:markdown',
    ]);
    expect(refs[0].section).toBe(0);
    expect(refs[2].section).toBe(1);
    expect(refs[5].path).toEqual(['views', 0, 'sections', 1, 'cards', 0, 'cards', 1, 'card']);
    expect(listViewCards(config, 1).map(r => r.config.type)).toEqual(['gauge']);
    expect(listViewCards(config, 7)).toEqual([]);
  });

  it('finds a rendered card by identity, then by content', () => {
    const config = dashboard();
    const tile = getAt(config, ['views', 0, 'sections', 0, 'cards', 1]);
    expect(findCardPath(config, 0, tile)).toEqual(['views', 0, 'sections', 0, 'cards', 1]);
    expect(findCardPath(config, 0, { type: 'markdown', content: 'hi' })).toEqual([
      'views',
      0,
      'sections',
      1,
      'cards',
      0,
      'cards',
      1,
      'card',
    ]);
    expect(findCardPath(config, 0, { type: 'tile', entity: 'light.other' })).toBeNull();
  });

  it('picks where a new card goes', () => {
    const config = dashboard();
    expect(defaultInsertList(config, 0)).toEqual(['views', 0, 'sections', 1, 'cards']);
    expect(defaultInsertList(config, 1)).toEqual(['views', 1, 'cards']);
  });
});

describe('studio-config labels', () => {
  it('names cards for people', () => {
    expect(cardLabel({ type: 'entities', title: 'List' })).toBe('List');
    expect(cardLabel({ type: 'tile', entity: 'light.lamp' })).toBe('light.lamp');
    expect(cardLabel({ type: 'vertical-stack' })).toBe('Vertical stack');
    expect(cardTypeLabel('custom:mushroom-light-card')).toBe('Mushroom light');
    expect(cardTypeLabel('custom:ultra-card')).toBe('Ultra Card');
    expect(isUltraCardType('custom:ultra-card')).toBe(true);
    expect(isUltraCardType('tile')).toBe(false);
  });
});

describe('StudioHistory', () => {
  it('undoes and redoes', () => {
    const h = new StudioHistory<string>('a');
    h.push('b');
    h.push('c');
    expect(h.canUndo).toBe(true);
    expect(h.undo()).toBe('b');
    expect(h.undo()).toBe('a');
    expect(h.canUndo).toBe(false);
    expect(h.redo()).toBe('b');
    h.push('d');
    expect(h.canRedo).toBe(false);
    expect(h.present).toBe('d');
  });

  it('amends the present without a new step', () => {
    const h = new StudioHistory<string>('a');
    h.push('b');
    h.amend('b2');
    expect(h.steps).toBe(1);
    expect(h.undo()).toBe('a');
    expect(h.redo()).toBe('b2');
  });

  it('keeps at most the limit of steps', () => {
    const h = new StudioHistory<number>(0, 3);
    for (let i = 1; i <= 10; i++) h.push(i);
    expect(h.steps).toBe(3);
  });
});
