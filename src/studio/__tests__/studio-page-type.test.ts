import { describe, expect, it } from 'vitest';
import { convertPage, pageCards, pageKind, FREESPACE_VIEW } from '../studio-page-type';

const a = { type: 'tile', entity: 'light.a' };
const b = { type: 'tile', entity: 'light.b' };

describe('studio page types', () => {
  it('names the kind of a page', () => {
    expect(pageKind({ cards: [] })).toBe('masonry');
    expect(pageKind({ sections: [] })).toBe('sections');
    expect(pageKind({ type: 'panel' })).toBe('panel');
    expect(pageKind({ type: FREESPACE_VIEW })).toBe('freespace');
  });

  it('turns sections into a sidebar page and back, keeping every card', () => {
    const view = {
      title: 'Home',
      type: 'sections',
      max_columns: 3,
      sections: [
        { type: 'grid', cards: [a] },
        { type: 'grid', cards: [b] },
      ],
    };
    const side = convertPage(view, 'sidebar');
    expect(side).toEqual({ title: 'Home', type: 'sidebar', cards: [a, b] });
    const back = convertPage(side, 'sections');
    expect(back).toEqual({
      title: 'Home',
      type: 'sections',
      sections: [{ type: 'grid', cards: [a, b] }],
    });
  });

  it('leaves masonry without a type', () => {
    expect(convertPage({ type: 'panel', cards: [a] }, 'masonry')).toEqual({ cards: [a] });
  });

  it('brings a FreeSpace page back in reading order without placements', () => {
    const view = {
      type: FREESPACE_VIEW,
      freespace: { canvas_width: 1200 },
      cards: [
        { ...b, view_layout: { desktop: { x: 400, y: 300, w: 200, h: 100 } } },
        { ...a, view_layout: { desktop: { x: 20, y: 10, w: 200, h: 100 } } },
      ],
    };
    expect(pageCards(view)).toEqual([a, b]);
    expect(convertPage(view, 'masonry')).toEqual({ cards: [a, b] });
  });
});

import { screenQuery, screenSizesOf } from '../studio-page-type';

describe('screen visibility', () => {
  it('writes and reads Home Assistant screen queries', () => {
    const q = screenQuery(['mobile', 'wide']);
    expect(q).toBe('(min-width: 0px) and (max-width: 767px), (min-width: 1280px)');
    expect(screenSizesOf(q)).toEqual(['mobile', 'wide']);
    expect(screenSizesOf('(orientation: portrait)')).toBeNull();
  });
});

import { newDashboardPath } from '../studio-ha';

describe('new dashboard address', () => {
  it('always has a dash and never repeats', () => {
    expect(newDashboardPath('Kitchen', [])).toBe('dashboard-kitchen');
    expect(newDashboardPath('Living Room', ['living-room'])).toBe('living-room-2');
    expect(newDashboardPath('Café', [])).toBe('dashboard-cafe');
  });
});
