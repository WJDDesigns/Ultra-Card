import { describe, expect, it } from 'vitest';
import {
  cardAsModules,
  containerChildren,
  containerModule,
  groupLabel,
  moduleAsCard,
  moveCardIntoContainer,
  moveChildToContainer,
  removeIndices,
  reorderChild,
  takeChildOut,
  uniqueGroupName,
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
    const out = takeChildOut(c, [...LIST, 0], 0)!;
    expect(out.module.id).toBe('1');
    expect(containerChildren(out.config.views[0].cards[0])).toHaveLength(1);
    expect(
      containerChildren(reorderChild(c, [...LIST, 0], 0, 1).views[0].cards[0]).map((m: any) => m.id)
    ).toEqual(['2', '1']);
    const moved = moveChildToContainer(c, LIST, 0, 1, 1)!;
    expect(containerChildren(moved.views[0].cards[1]).map((m: any) => m.id)).toEqual(['2']);
    expect(containerChildren(moved.views[0].cards[0]).map((m: any) => m.id)).toEqual(['1']);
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
