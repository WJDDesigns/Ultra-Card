import { describe, expect, it } from 'vitest';
import { flattenSectionsToCards, makeRoomForMinHeight } from '../uc-freespace-config';

describe('makeRoomForMinHeight', () => {
  it('moves the cards under a short card down, in its column only', () => {
    const out = makeRoomForMinHeight([
      { x: 0, y: 0, w: 300, h: 26 },
      { x: 0, y: 34, w: 300, h: 100 },
      { x: 320, y: 0, w: 300, h: 200 },
      null,
    ]);
    expect(out[0]).toMatchObject({ y: 0, h: 60 });
    expect(out[1]).toMatchObject({ y: 68, h: 100 });
    expect(out[2]).toMatchObject({ y: 0, h: 200 });
    expect(out[3]).toBeNull();
  });

  it('keeps measured places when a page becomes FreeSpace', () => {
    const view = {
      type: 'sections',
      sections: [{ cards: [{ type: 'heading' }, { type: 'tile' }] }],
    };
    const flat = flattenSectionsToCards(view, undefined, [
      { x: 10, y: 0, w: 300, h: 26 },
      { x: 10, y: 34, w: 300, h: 100 },
    ]);
    const l = flat.cards.map(
      (c: { view_layout: { desktop?: { y: number; h: number } } }) =>
        c.view_layout.desktop ?? c.view_layout
    );
    expect(l[0]).toMatchObject({ y: 0, h: 60 });
    expect(l[1]).toMatchObject({ y: 68, h: 100 });
    expect(flat.sections).toBeUndefined();
  });
});
