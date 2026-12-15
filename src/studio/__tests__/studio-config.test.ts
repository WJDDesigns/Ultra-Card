import { describe, expect, it } from 'vitest';
import {
  StudioHistory,
  backgroundKind,
  cardLabel,
  cardTypeLabel,
  defaultInsertList,
  findCardPath,
  getAt,
  insertAt,
  isUltraCardType,
  listViewCards,
  hexToRgb,
  moveBy,
  moveTo,
  parseGradient,
  removeAt,
  rgbToHex,
  sectionName,
  setAt,
  ultraCardName,
  groupModulesForAdd,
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

describe('moveTo', () => {
  const cfg = () => ({
    views: [
      {
        sections: [
          { cards: [{ type: 'a' }, { type: 'b' }, { type: 'c' }] },
          { cards: [{ type: 'd' }] },
        ],
        cards: [{ type: 'stack', cards: [{ type: 'x' }, { type: 'y' }] }, { type: 'z' }],
      },
    ],
  });
  const types = (list: unknown): string[] => (list as Array<{ type: string }>).map(c => c.type);

  it('moves later inside one list', () => {
    const list = ['views', 0, 'sections', 0, 'cards'];
    const r = moveTo(cfg(), [...list, 0], list, 3);
    expect(types(getAt(r.config, list))).toEqual(['b', 'c', 'a']);
    expect(r.path).toEqual([...list, 2]);
  });

  it('moves earlier inside one list', () => {
    const list = ['views', 0, 'sections', 0, 'cards'];
    const r = moveTo(cfg(), [...list, 2], list, 0);
    expect(types(getAt(r.config, list))).toEqual(['c', 'a', 'b']);
  });

  it('leaves a card that is dropped on its own spot', () => {
    const start = cfg();
    const list = ['views', 0, 'sections', 0, 'cards'];
    expect(moveTo(start, [...list, 1], list, 1).config).toBe(start);
    expect(moveTo(start, [...list, 1], list, 2).config).toBe(start);
  });

  it('moves into another section', () => {
    const from = ['views', 0, 'sections', 0, 'cards', 1];
    const to = ['views', 0, 'sections', 1, 'cards'];
    const r = moveTo(cfg(), from, to, 1);
    expect(types(getAt(r.config, ['views', 0, 'sections', 0, 'cards']))).toEqual(['a', 'c']);
    expect(types(getAt(r.config, to))).toEqual(['d', 'b']);
    expect(r.path).toEqual([...to, 1]);
  });

  it('moves a nested card out to the page', () => {
    const r = moveTo(cfg(), ['views', 0, 'cards', 0, 'cards', 1], ['views', 0, 'cards'], 0);
    expect(types(getAt(r.config, ['views', 0, 'cards']))).toEqual(['y', 'stack', 'z']);
    expect(types(getAt(r.config, ['views', 0, 'cards', 1, 'cards']))).toEqual(['x']);
    expect(r.path).toEqual(['views', 0, 'cards', 0]);
  });

  it('moves a page card into a stack that comes after it', () => {
    const start = cfg();
    start.views[0]!.cards.unshift({ type: 'q' });
    const r = moveTo(start, ['views', 0, 'cards', 0], ['views', 0, 'cards', 1, 'cards'], 0);
    expect(types(getAt(r.config, ['views', 0, 'cards']))).toEqual(['stack', 'z']);
    expect(types(getAt(r.config, r.path.slice(0, -1)))).toEqual(['q', 'x', 'y']);
  });

  it('never moves a card into itself', () => {
    const start = cfg();
    const r = moveTo(start, ['views', 0, 'cards', 0], ['views', 0, 'cards', 0, 'cards'], 0);
    expect(r.config).toBe(start);
  });
});

describe('page backgrounds', () => {
  it('tells the kinds apart', () => {
    expect(backgroundKind(undefined)).toBe('none');
    expect(backgroundKind('#1f2a44')).toBe('color');
    expect(backgroundKind('linear-gradient(to bottom, #1f2a44, #0b1020)')).toBe('gradient');
    expect(backgroundKind('center / cover url(/local/x.png)')).toBe('css');
    expect(backgroundKind({ image: '/local/x.png' })).toBe('image');
  });

  it('round-trips colours and gradients', () => {
    expect(rgbToHex(hexToRgb('#1f2a44'))).toBe('#1f2a44');
    expect(hexToRgb('#fff')).toEqual([255, 255, 255]);
    expect(parseGradient('linear-gradient(to right, #000000, #ffffff)')).toEqual({
      direction: 'to right',
      from: '#000000',
      to: '#ffffff',
    });
  });

  it('names a section by its title or heading', () => {
    expect(sectionName({ title: 'Lights' })).toBe('Lights');
    expect(sectionName({ cards: [{ type: 'heading', heading: 'Climate' }] })).toBe('Climate');
    expect(sectionName({ cards: [] })).toBe('');
  });
});

describe('ultraCardName', () => {
  it('uses what the modules are called', () => {
    const card = {
      type: 'custom:ultra-card',
      layout: {
        rows: [{ columns: [{ modules: [{ type: 'gauge', name: 'Outside Air Quality' }] }] }],
      },
    };
    expect(ultraCardName(card)).toBe('Outside Air Quality');
    expect(ultraCardName({ type: 'custom:ultra-card', layout: { rows: [] } })).toBe('');
  });
});

describe('groupModulesForAdd', () => {
  const cats = [
    { id: 'data', label: 'Data', icon: 'i', order: 2 },
    { id: 'layout', label: 'Layout', icon: 'i', order: 1 },
    { id: 'media', label: 'Media', icon: 'i', order: 3 },
  ];
  const mods = [
    { type: 'graphs', title: 'Graphs', icon: 'g', category: 'data', tags: ['charts'] },
    { type: 'climate', title: 'Climate', icon: 'c', category: 'data', tags: ['pro'] },
    { type: 'bar', title: 'Bar', icon: 'b', category: 'data', tags: [] },
    { type: 'tabs', title: 'Tabs', icon: 't', category: 'layout', tags: [] },
    { type: 'pagebreak', title: 'Page Break', icon: 'p', category: 'layout', tags: [] },
  ];

  it('groups by category in order, free first then Pro, and leaves out child-only modules', () => {
    const out = groupModulesForAdd(mods, cats);
    expect(out.map(s => s.id)).toEqual(['layout', 'data']);
    expect(out[0].free.map(m => m.type)).toEqual(['tabs']);
    expect(out[1].free.map(m => m.type)).toEqual(['bar', 'graphs']);
    expect(out[1].pro.map(m => m.type)).toEqual(['climate']);
    expect(out[1].pro[0].pro).toBe(true);
  });

  it('filters by title, tag or section name', () => {
    expect(groupModulesForAdd(mods, cats, 'chart')[0].free.map(m => m.type)).toEqual(['graphs']);
    expect(groupModulesForAdd(mods, cats, 'layout')[0].free.map(m => m.type)).toEqual(['tabs']);
    expect(groupModulesForAdd(mods, cats, 'zzz')).toEqual([]);
  });
});
