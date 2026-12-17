import { describe, expect, it } from 'vitest';
import { diffDashboards } from '../studio-diff';

const a = { type: 'tile', entity: 'light.a' };
const b = { type: 'tile', entity: 'light.b' };
const c = { type: 'markdown', content: 'hi' };
const dash = (cards: unknown[], extra: Record<string, unknown> = {}) => ({
  title: 'Home',
  views: [{ title: 'One', path: 'one', cards, ...extra }],
});

describe('diffDashboards', () => {
  it('finds nothing when equal', () => {
    expect(diffDashboards(dash([a, b]), dash([a, b]))).toEqual([]);
  });

  it('reports a changed card and undoes only it', () => {
    const pub = dash([a, b]);
    const draft = dash([
      { ...a, name: 'x' },
      { ...b, name: 'y' },
    ]);
    const list = diffDashboards(pub, draft);
    expect(list.map(c => c.kind)).toEqual(['changed', 'changed']);
    const next = list[0].revert(draft);
    expect(next.views[0].cards).toEqual([a, { ...b, name: 'y' }]);
  });

  it('reports added and removed cards with working undo', () => {
    const pub = dash([a, b]);
    const draft = dash([a, c]);
    const list = diffDashboards(pub, draft);
    expect(list.length).toBe(1);
    // lengths equal → the slot is "changed"
    expect(list[0].kind).toBe('changed');
    const added = diffDashboards(pub, dash([a, b, c]));
    expect(added.map(x => x.kind)).toEqual(['added']);
    expect(added[0].revert(dash([a, b, c]))).toEqual(pub);
    const removed = diffDashboards(pub, dash([b]));
    expect(removed.map(x => x.kind)).toEqual(['removed']);
    expect(removed[0].revert(dash([b]))).toEqual(pub);
  });

  it('sees a reorder as one item', () => {
    const list = diffDashboards(dash([a, b, c]), dash([c, a, b]));
    expect(list.map(x => x.kind)).toEqual(['moved']);
    expect(list[0].revert(dash([c, a, b]))).toEqual(dash([a, b, c]));
  });

  it('page settings change keeps card edits when undone', () => {
    const pub = dash([a]);
    const draft = dash([b], { background: '#000' });
    const list = diffDashboards(pub, draft);
    expect(list.map(x => x.kind)).toEqual(['settings', 'changed']);
    expect(list[0].revert(draft)).toEqual(dash([b]));
  });

  it('handles sections and added pages', () => {
    const pub = { views: [{ type: 'sections', sections: [{ type: 'grid', cards: [a] }] }] };
    const draft = {
      views: [
        { type: 'sections', sections: [{ type: 'grid', cards: [a, b] }] },
        { title: 'New', path: 'new', cards: [] },
      ],
    };
    const list = diffDashboards(pub, draft);
    expect(list.map(x => `${x.what}:${x.kind}`).sort()).toEqual(['card:added', 'page:added']);
    let d: unknown = draft;
    for (const item of list.reverse()) d = item.revert(d);
    expect(d).toEqual(pub);
  });
});
