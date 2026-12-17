import { describe, expect, it } from 'vitest';
import { snapResizeToGuides } from '../uc-freespace-geometry';

const card = { x: 100, y: 100, w: 200, h: 100, r: 0, z: 1 };
const guides = { vertical: [0, 304, 600], horizontal: [50, 203] };

describe('snapResizeToGuides', () => {
  it('pulls the right edge onto a nearby line and leaves the left edge alone', () => {
    const out = snapResizeToGuides(card, 'e', guides);
    expect(out.layout.x).toBe(100);
    expect(out.layout.w).toBe(204);
    expect(out.activeV).toEqual([304]);
    expect(out.activeH).toEqual([]);
  });

  it('pulls the bottom edge on a corner handle too', () => {
    const out = snapResizeToGuides(card, 'se', guides);
    expect(out.layout.h).toBe(103);
    expect(out.activeH).toEqual([203]);
  });

  it('moves the left edge and keeps the right edge where it was', () => {
    const out = snapResizeToGuides({ ...card, x: 4 }, 'w', guides);
    expect(out.layout.x).toBe(0);
    expect(out.layout.x + out.layout.w).toBe(204);
  });

  it('does nothing when no line is near, or the card is turned', () => {
    expect(snapResizeToGuides(card, 'n', guides).activeH).toEqual([]);
    expect(snapResizeToGuides({ ...card, r: 20 }, 'e', guides).layout.w).toBe(200);
  });

  it('never shrinks a card below its smallest size', () => {
    const out = snapResizeToGuides({ ...card, w: 100 }, 'e', { vertical: [150], horizontal: [] }, 60);
    expect(out.layout.w).toBe(100);
  });
});
