import { describe, expect, it } from 'vitest';
import {
  appendCards,
  cardLabel,
  copyLayoutsFrom,
  cssColor,
  isBreakpointCustom,
  isMediaSourceId,
  normalizeBackground,
  parseViewLayoutStore,
  pasteCardConfigs,
  PASTE_OFFSET,
  shownLayouts,
  type FreeSpaceClipboard,
} from '../uc-freespace-config';
import { layerOrder, reorderZ, snapToEqualGaps } from '../uc-freespace-geometry';
import { viewConfigForEditor } from '../uc-freespace-view-editor-patch';
import type { FreeSpaceCardLayout } from '../types';

const L = (x: number, y: number, w = 100, h = 100, z = 0): FreeSpaceCardLayout => ({ x, y, w, h, r: 0, z });

describe('FreeSpace copy and paste', () => {
  const clip: FreeSpaceClipboard = {
    cards: [
      { config: { type: 'tile', entity: 'light.a', view_layout: { x: 10, y: 20, w: 100, h: 100, r: 0, z: 3 } }, layout: L(10, 20, 100, 100, 3) },
      {
        config: { type: 'tile', entity: 'light.b', view_layout: { x: 200, y: 20, w: 100, h: 100, r: 0, z: 1, group: 'g1' } },
        layout: { ...L(200, 20, 100, 100, 1), group: 'g1' },
      },
    ],
  };

  it('pastes into an empty spot where the cards were copied from, on top of everything', () => {
    const existing = [{ type: 'x', view_layout: { x: 500, y: 500, w: 100, h: 100, r: 0, z: 7 } }];
    const out = pasteCardConfigs(clip, existing, 'desktop', [L(500, 500, 100, 100, 7)]);
    const a = parseViewLayoutStore(out[0]!.view_layout).desktop!;
    const b = parseViewLayoutStore(out[1]!.view_layout).desktop!;
    expect([a.x, a.y]).toEqual([10, 20]);
    // Keeps their own order (a was above b) and goes above the existing card (z 7).
    expect(b.z).toBe(8);
    expect(a.z).toBe(9);
  });

  it('moves pasted cards down and right when copies already sit there', () => {
    const shown = [L(10, 20), L(10 + PASTE_OFFSET, 20 + PASTE_OFFSET)];
    const out = pasteCardConfigs(clip, [], 'desktop', shown);
    const a = parseViewLayoutStore(out[0]!.view_layout).desktop!;
    expect([a.x, a.y]).toEqual([10 + 2 * PASTE_OFFSET, 20 + 2 * PASTE_OFFSET]);
  });

  it('gives pasted groups a new group id', () => {
    const shown = [{ ...L(600, 600), group: 'g1' }];
    const out = pasteCardConfigs(clip, [{ type: 'x', view_layout: { ...shown[0] } }], 'desktop', shown);
    expect(parseViewLayoutStore(out[1]!.view_layout).desktop!.group).toBe('g2');
  });

  it('writes the on-screen layout for the breakpoint being edited and shifts the others', () => {
    const c: FreeSpaceClipboard = {
      cards: [
        {
          config: { type: 'tile', view_layout: { desktop: L(100, 100), phone: L(5, 5) } },
          layout: L(5, 5),
        },
      ],
    };
    const out = pasteCardConfigs(c, [], 'phone', [L(5, 5)]);
    const store = parseViewLayoutStore(out[0]!.view_layout);
    expect([store.phone!.x, store.phone!.y]).toEqual([5 + PASTE_OFFSET, 5 + PASTE_OFFSET]);
    expect([store.desktop!.x, store.desktop!.y]).toEqual([100 + PASTE_OFFSET, 100 + PASTE_OFFSET]);
  });

  it('appends cards to a view', () => {
    const config = { views: [{ cards: [{ type: 'a' }] }] };
    const next = appendCards(config, 0, [{ type: 'b' }]);
    expect(next.views[0].cards.map((c: { type: string }) => c.type)).toEqual(['a', 'b']);
    expect(config.views[0].cards).toHaveLength(1);
  });
});

describe('FreeSpace copy layout from another screen size', () => {
  const config = {
    views: [
      {
        type: 'custom:ultra-freespace-view',
        cards: [
          { type: 'a', view_layout: { desktop: L(0, 0, 600, 200), tablet: L(20, 30, 300, 100) } },
          { type: 'b', view_layout: { desktop: L(600, 0, 600, 200), tablet: L(340, 30, 300, 100) } },
        ],
      },
    ],
  };

  it('copies Tablet onto Phone, shrunk to fit the phone width', () => {
    expect(isBreakpointCustom(config.views[0].cards, 'phone')).toBe(false);
    const next = copyLayoutsFrom(config, 0, 'tablet', 'phone');
    const cards = next.views[0].cards;
    expect(isBreakpointCustom(cards, 'phone')).toBe(true);
    const a = parseViewLayoutStore(cards[0].view_layout).phone!;
    const b = parseViewLayoutStore(cards[1].view_layout).phone!;
    expect(a.x + a.w).toBeLessThanOrEqual(b.x);
    expect(b.x + b.w).toBeLessThanOrEqual(390);
    // Tablet itself is untouched.
    expect(parseViewLayoutStore(cards[0].view_layout).tablet!.x).toBe(20);
  });

  it('reads a breakpoint that uses Desktop as the shrunk Desktop picture', () => {
    const shown = shownLayouts(config.views[0], 'laptop');
    expect(shown[1]!.x + shown[1]!.w).toBeLessThanOrEqual(1100);
  });

  it('does nothing when copying a breakpoint onto itself', () => {
    expect(copyLayoutsFrom(config, 0, 'tablet', 'tablet')).toBe(config);
  });
});

describe('FreeSpace layers', () => {
  it('lists cards from the top layer down', () => {
    expect(layerOrder([L(0, 0, 100, 100, 1), L(0, 0, 100, 100, 5), L(0, 0, 100, 100, 3)])).toEqual([1, 2, 0]);
  });

  it('renumbers layers from a new top-to-bottom order', () => {
    const next = reorderZ([L(0, 0, 100, 100, 1), L(0, 0, 100, 100, 5), L(0, 0, 100, 100, 3)], [0, 1, 2]);
    expect(layerOrder(next)).toEqual([0, 1, 2]);
  });

  it('names cards by name, entity or type', () => {
    expect(cardLabel({ type: 'tile', name: 'Sofa' }).name).toBe('Sofa');
    expect(
      cardLabel({ type: 'tile', entity: 'light.sofa' }, { 'light.sofa': { attributes: { friendly_name: 'Sofa lamp' } } })
        .name
    ).toBe('Sofa lamp');
    expect(cardLabel({ type: 'custom:mushroom-light-card' }).name).toBe('Mushroom light');
    expect(cardLabel({ type: 'entities', entities: [{ entity: 'sensor.t' }] }).name).toBe('sensor.t');
    expect(
      cardLabel({
        type: 'custom:ultra-card',
        layout: { rows: [{ columns: [{ modules: [{ type: 'text' }, { type: 'icon' }, { type: 'text' }] }] }] },
      })
    ).toEqual({ name: 'Text, Icon', type: 'Ultra Card' });
    expect(cardLabel({ type: 'custom:ultra-card' }).name).toBe('Ultra Card');
  });
});

describe('FreeSpace equal spacing', () => {
  it('centres a card between two neighbours', () => {
    const others = [L(0, 0), L(400, 0)];
    // Free space 100..400; a 100px card centred sits at x = 200 (100px each side).
    const out = snapToEqualGaps(L(197, 0), others);
    expect(out.layout.x).toBe(200);
    expect(out.x).toBe(100);
  });

  it('matches a gap used elsewhere in the layout', () => {
    const others = [L(0, 0), L(140, 0), L(0, 300)];
    // 40px gap between the first two; drag a card near 40px right of the second.
    const out = snapToEqualGaps(L(283, 0), others);
    expect(out.layout.x).toBe(280);
    expect(out.x).toBe(40);
  });

  it('leaves the card alone when nothing is close', () => {
    const out = snapToEqualGaps(L(700, 700), [L(0, 0), L(140, 0)]);
    expect(out.layout.x).toBe(700);
    expect(out.x).toBeUndefined();
  });

  it('does not move an axis already lined up with a guide', () => {
    const out = snapToEqualGaps(L(197, 0), [L(0, 0), L(400, 0)], { x: true });
    expect(out.layout.x).toBe(197);
  });
});

describe('FreeSpace background settings', () => {
  it('reads images stored by the media picker', () => {
    const bg = normalizeBackground({
      image: { media_content_id: 'media-source://image_upload/abc', media_content_type: 'image/png' },
      images: { phone: { media_content_id: '/local/p.png' } },
    });
    expect(bg?.image).toBe('media-source://image_upload/abc');
    expect(bg?.images?.phone).toBe('/local/p.png');
    expect(isMediaSourceId(bg?.image)).toBe(true);
    expect(isMediaSourceId('/local/p.png')).toBe(false);
  });

  it('turns theme colour names into theme variables', () => {
    expect(cssColor('red')).toBe('var(--red-color)');
    expect(cssColor('#123456')).toBe('#123456');
    expect(cssColor('linear-gradient(#123, #345)')).toBe('linear-gradient(#123, #345)');
    expect(cssColor('none')).toBeUndefined();
  });

  it('shows plain image URLs in the media picker', () => {
    const view = {
      type: 'custom:ultra-freespace-view',
      freespace: { background: { image: '/local/a.png', images: { phone: '/local/b.png' }, size: 'cover' } },
    };
    const shown = viewConfigForEditor(view) as any;
    expect(shown.freespace.background.image).toEqual({ media_content_id: '/local/a.png' });
    expect(shown.freespace.background.images.phone).toEqual({ media_content_id: '/local/b.png' });
    expect(shown.freespace.background.size).toBe('cover');
    expect(viewConfigForEditor({ type: 'sections' })).toEqual({ type: 'sections' });
  });
});
