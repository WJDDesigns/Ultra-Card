import { describe, expect, it } from 'vitest';
import {
  cardAsModules,
  containerChildren,
  containerModule,
  groupLabel,
  moduleAsCard,
  moveCardIntoContainer,
  moveModule,
  moduleSlots,
  countInside,
  removeIndices,
  takeChildOut,
  uniqueGroupName,
  ultraCardsAmong,
  sharedCardValue,
  patchUltraCards,
  soloCard,
  withSoloModule,
} from '../studio-config';

const uc = (...modules: any[]) => ({
  type: 'custom:ultra-card',
  layout: { rows: [{ id: 'r', columns: [{ id: 'c', modules }] }] },
});
const cfg = (cards: any[]) => ({ views: [{ cards }] });
const LIST = ['views', 0, 'cards'];

describe('groups', () => {
  it('names automatic ids and keeps custom names', () => {
    expect(groupLabel('g3')).toBe('Group 3');
    expect(groupLabel('Lights')).toBe('Lights');
  });
  it('makes a name unique, ignoring the group being renamed', () => {
    expect(uniqueGroupName('Lights', ['Lights', 'g1'])).toBe('Lights 2');
    expect(uniqueGroupName('Lights', ['Lights'], 'Lights')).toBe('Lights');
    expect(uniqueGroupName('  ', [])).toBe('Group');
  });
});

describe('containers', () => {
  it('knows which cards are containers', () => {
    expect(containerModule(uc({ id: 'a', type: 'accordion', modules: [] }))?.type).toBe(
      'accordion'
    );
    expect(containerModule(uc({ id: 't', type: 'text' }))).toBeNull();
    expect(
      containerModule(uc({ id: 'a', type: 'accordion' }, { id: 't', type: 'text' }))
    ).toBeNull();
    expect(containerModule({ type: 'entities' })).toBeNull();
  });

  it('moves an Ultra Card into a container and removes the card', () => {
    const c = cfg([
      uc({ id: 't', type: 'text' }),
      uc({ id: 'a', type: 'accordion', modules: [{ id: 'x', type: 'icon' }] }),
    ]);
    const r = moveCardIntoContainer(c, LIST, 0, 1)!;
    expect(r.container).toBe(0);
    expect(r.config.views[0].cards).toHaveLength(1);
    expect(containerChildren(r.config.views[0].cards[0]).map((m: any) => m.id)).toEqual(['x', 't']);
    expect(c.views[0].cards).toHaveLength(2);
  });

  it('wraps a Home Assistant card and creates the list when missing', () => {
    const c = cfg([
      uc({ id: 'a', type: 'slider' }),
      { type: 'entities', entities: ['sun.sun'], view_layout: { x: 1 } },
    ]);
    const r = moveCardIntoContainer(c, LIST, 1, 0)!;
    const [child] = containerChildren(r.config.views[0].cards[0]);
    expect(child.type).toBe('external_card');
    expect(child.card_type).toBe('hui-entities-card');
    expect(child.card_config).toEqual({ type: 'entities', entities: ['sun.sun'] });
    expect(cardAsModules({ type: 'custom:mushroom-entity-card' })[0].card_type).toBe(
      'mushroom-entity-card'
    );
  });

  it('refuses a target that is not a container', () => {
    expect(
      moveCardIntoContainer(cfg([uc({ id: 't', type: 'text' }), { type: 'entities' }]), LIST, 0, 1)
    ).toBeNull();
  });

  it('gives a clashing id a new one', () => {
    const c = cfg([
      uc({ id: 'x', type: 'text' }),
      uc({ id: 'a', type: 'vertical', modules: [{ id: 'x', type: 'icon' }] }),
    ]);
    const ids = containerChildren(
      moveCardIntoContainer(c, LIST, 0, 1)!.config.views[0].cards[0]
    ).map((m: any) => m.id);
    expect(new Set(ids).size).toBe(2);
  });

  it('takes a child out, reorders, and moves between containers', () => {
    const c = cfg([
      uc({
        id: 'a',
        type: 'accordion',
        modules: [
          { id: '1', type: 'text' },
          { id: '2', type: 'icon' },
        ],
      }),
      uc({ id: 'b', type: 'horizontal', modules: [] }),
    ]);
    const out = takeChildOut(c, [...LIST, 0], ['modules', 0])!;
    expect(out.module.id).toBe('1');
    expect(containerChildren(out.config.views[0].cards[0])).toHaveLength(1);
    const re = moveModule(c, LIST, 0, ['modules', 0], 0, ['modules'], 2)!;
    expect(containerChildren(re.config.views[0].cards[0]).map((m: any) => m.id)).toEqual([
      '2',
      '1',
    ]);
    expect(re.child).toEqual(['modules', 1]);
    const moved = moveModule(c, LIST, 0, ['modules', 1], 1, ['modules'])!;
    expect(containerChildren(moved.config.views[0].cards[1]).map((m: any) => m.id)).toEqual(['2']);
    expect(containerChildren(moved.config.views[0].cards[0]).map((m: any) => m.id)).toEqual(['1']);
  });

  it('handles Tabs and containers inside containers', () => {
    const tabs = {
      id: 't',
      type: 'tabs',
      sections: [
        { id: 's1', title: 'One', modules: [] },
        { id: 's2', title: '', modules: [{ id: 'x', type: 'text' }] },
      ],
    };
    expect(moduleSlots(tabs).map(s => s.label)).toEqual(['One', 'Tab 2']);
    const c = cfg([
      uc({
        id: 'v',
        type: 'vertical',
        modules: [
          { id: 'h', type: 'horizontal', modules: [{ id: 'i', type: 'icon' }] },
          { id: 'q', type: 'text' },
        ],
      }),
      uc(tabs),
    ]);
    expect(countInside(c.views[0].cards[0].layout.rows[0].columns[0].modules[0])).toBe(3);
    // a container cannot go inside itself
    expect(moveModule(c, LIST, 0, ['modules', 0], 0, ['modules', 0, 'modules'])).toBeNull();
    // text into the nested horizontal
    const a = moveModule(c, LIST, 0, ['modules', 1], 0, ['modules', 0, 'modules'])!;
    expect(
      a.config.views[0].cards[0].layout.rows[0].columns[0].modules[0].modules[0].modules.map(
        (m: any) => m.id
      )
    ).toEqual(['i', 'q']);
    // nested icon into the second tab of the other card
    const b = moveModule(
      c,
      LIST,
      0,
      ['modules', 0, 'modules', 0],
      1,
      ['sections', 1, 'modules'],
      0
    )!;
    expect(
      b.config.views[0].cards[1].layout.rows[0].columns[0].modules[0].sections[1].modules.map(
        (m: any) => m.id
      )
    ).toEqual(['i', 'x']);
    // moving an earlier sibling into a later sibling's list keeps the right target
    const d = cfg([
      uc({
        id: 'v',
        type: 'vertical',
        modules: [
          { id: 'q', type: 'text' },
          { id: 'h', type: 'horizontal', modules: [] },
        ],
      }),
    ]);
    const e = moveModule(d, LIST, 0, ['modules', 0], 0, ['modules', 1, 'modules'])!;
    expect(
      e.config.views[0].cards[0].layout.rows[0].columns[0].modules[0].modules[0].modules.map(
        (m: any) => m.id
      )
    ).toEqual(['q']);
    expect(e.child).toEqual(['modules', 0, 'modules', 0]);
    // a card into a chosen tab
    const f = moveCardIntoContainer(cfg([uc({ id: 'z', type: 'text' }), uc(tabs)]), LIST, 0, 1, [
      'sections',
      1,
      'modules',
    ])!;
    expect(f.child).toEqual(['sections', 1, 'modules', 1]);
  });

  it('turns a module back into a card', () => {
    expect(moduleAsCard({ id: 't', type: 'text' }).type).toBe('custom:ultra-card');
    expect(
      moduleAsCard({
        type: 'external_card',
        card_type: 'hui-entities-card',
        card_config: { type: 'entities' },
      })
    ).toEqual({ type: 'entities' });
  });

  it('removes several cards at once', () => {
    expect(removeIndices(cfg([1, 2, 3, 4]), LIST, [0, 2]).views[0].cards).toEqual([2, 4]);
  });
});

describe('look for many cards', () => {
  const cfg = {
    views: [
      {
        cards: [
          { type: 'custom:ultra-card', card_padding: 8 },
          { type: 'tile', entity: 'light.a' },
          { type: 'custom:ultra-card', card_padding: 8, card_background: '#111111' },
        ],
      },
    ],
  };
  const list = ['views', 0, 'cards'];

  it('finds the Ultra Cards and what they share', () => {
    expect(ultraCardsAmong(cfg, list, [0, 1, 2])).toEqual([0, 2]);
    expect(sharedCardValue(cfg, list, [0, 2], 'card_padding')).toBe(8);
    expect(sharedCardValue(cfg, list, [0, 2], 'card_background')).toBeUndefined();
  });

  it('sets and clears a setting on Ultra Cards only', () => {
    const next = patchUltraCards(cfg, list, [0, 1, 2], {
      card_border_radius: 20,
      card_background: undefined,
    });
    expect(next.views[0].cards[0].card_border_radius).toBe(20);
    expect(next.views[0].cards[2].card_border_radius).toBe(20);
    expect('card_background' in next.views[0].cards[2]).toBe(false);
    expect(next.views[0].cards[1]).toBe(cfg.views[0].cards[1]);
    expect(cfg.views[0].cards[2].card_background).toBe('#111111');
    expect(patchUltraCards(next, list, [0, 2], { card_border_radius: 20 })).toBe(next);
  });
});

describe('editing a module at any depth', () => {
  const deep = { id: 'd', type: 'text', text: 'hi' };
  const card = {
    type: 'custom:ultra-card',
    card_padding: 4,
    layout: {
      rows: [
        {
          id: 'r',
          columns: [
            {
              id: 'c',
              modules: [
                {
                  id: 'a',
                  type: 'accordion',
                  modules: [
                    {
                      id: 't',
                      type: 'tabs',
                      sections: [
                        { id: 's1', modules: [] },
                        { id: 's2', modules: [{ id: 'h', type: 'horizontal', modules: [deep] }] },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  };
  const rel = ['modules', 0, 'sections', 1, 'modules', 0, 'modules', 0];

  it('hands out a card with only that module and takes the edit back', () => {
    const solo = soloCard(card, rel)!;
    expect(solo.layout.rows[0].columns[0].modules).toEqual([deep]);
    expect(solo.card_padding).toBe(4);
    const edited = {
      ...solo,
      layout: { rows: [{ id: 'r', columns: [{ id: 'c', modules: [{ ...deep, text: 'bye' }] }] }] },
    };
    const next = withSoloModule(card, rel, edited)!;
    const got =
      next.layout.rows[0].columns[0].modules[0].modules[0].sections[1].modules[0].modules[0];
    expect(got.text).toBe('bye');
    expect(deep.text).toBe('hi');
    expect(next.layout.rows[0].columns[0].modules[0].modules[0].sections[0]).toBe(
      card.layout.rows[0].columns[0].modules[0].modules[0].sections[0]
    );
  });

  it('gives nothing when the module is not there', () => {
    expect(soloCard(card, ['modules', 5])).toBeNull();
    expect(withSoloModule(card, ['modules', 5], card)).toBeNull();
  });
});

describe('cards that hold several modules', () => {
  const many = {
    type: 'custom:ultra-card',
    layout: {
      rows: [
        {
          id: 'r1',
          columns: [
            {
              id: 'c1',
              modules: [
                { id: 't', type: 'text', text: 'Hi' },
                { id: 'h', type: 'horizontal', modules: [{ id: 'i', type: 'icon' }] },
              ],
            },
          ],
        },
      ],
    },
  };

  it('lists each module with a path from the card', async () => {
    const { cardModules, moduleAt } = await import('../studio-config');
    const mods = cardModules(many);
    expect(mods.map(m => m.module.id)).toEqual(['t', 'h']);
    expect(mods[1].rel).toEqual(['layout', 'rows', 0, 'columns', 0, 'modules', 1]);
    expect(moduleAt(many, [...mods[1].rel, 'modules', 0])?.id).toBe('i');
    const one = { ...many, layout: { rows: [{ columns: [{ modules: [{ type: 'text' }] }] }] } };
    expect(cardModules(one)).toEqual([]);
  });

  it('edits and removes one module without touching the others', async () => {
    const { cardModules, soloCard, withSoloModule, takeChildOut } =
      await import('../studio-config');
    const rel = cardModules(many)[0].rel;
    const solo = soloCard(many, rel);
    expect(solo.layout.rows[0].columns[0].modules).toHaveLength(1);
    solo.layout.rows[0].columns[0].modules = [{ id: 't', type: 'text', text: 'Changed' }];
    const back = withSoloModule(many, rel, solo);
    expect(back.layout.rows[0].columns[0].modules[0].text).toBe('Changed');
    expect(back.layout.rows[0].columns[0].modules[1].id).toBe('h');
    const deep = [...cardModules(many)[1].rel, 'modules', 0];
    const taken = takeChildOut({ views: [{ cards: [many] }] }, ['views', 0, 'cards', 0], deep);
    expect(taken?.module.id).toBe('i');
    expect(taken?.config.views[0].cards[0].layout.rows[0].columns[0].modules[1].modules).toEqual(
      []
    );
  });
});

describe('moving modules of a card that holds several', () => {
  const card = () => ({
    type: 'custom:ultra-card',
    layout: {
      rows: [
        {
          columns: [
            {
              modules: [
                { id: 'a', type: 'text' },
                { id: 'b', type: 'icon' },
                { id: 'box', type: 'horizontal', modules: [] },
              ],
            },
          ],
        },
      ],
    },
  });
  const top = ['layout', 'rows', 0, 'columns', 0, 'modules'];

  it('reorders in the column and moves one into a layout of the same card', async () => {
    const { moveModule } = await import('../studio-config');
    const config = { views: [{ cards: [card()] }] };
    const list = ['views', 0, 'cards'];
    const re = moveModule(config, list, 0, [...top, 0], 0, top, 2);
    expect(
      re?.config.views[0].cards[0].layout.rows[0].columns[0].modules.map((m: any) => m.id)
    ).toEqual(['b', 'a', 'box']);
    const into = moveModule(config, list, 0, [...top, 0], 0, [...top, 2, 'modules']);
    const mods = into?.config.views[0].cards[0].layout.rows[0].columns[0].modules;
    expect(mods.map((m: any) => m.id)).toEqual(['b', 'box']);
    expect(mods[1].modules.map((m: any) => m.id)).toEqual(['a']);
    expect(into?.child).toEqual([...top, 1, 'modules', 0]);
  });
});
