import { describe, it, expect } from 'vitest';
import { glideFrames, glideMs } from '../uc-tab-glide';

const a = { left: 4, top: 4, width: 70, height: 36 };
const b = { left: 180, top: 4, width: 110, height: 36 };

describe('tab glide', () => {
  it('starts on the old tab and lands exactly on the new one', () => {
    for (const [from, to] of [[a, b], [b, a]]) {
      const frames = glideFrames(from, to, 3);
      const first = frames[0];
      const last = frames[frames.length - 1];
      for (const k of ['left', 'top', 'width', 'height'] as const) {
        expect(first[k]).toBeCloseTo(from[k], 5);
        expect(last[k]).toBeCloseTo(to[k], 5);
      }
    }
  });

  it('stretches on the way, in both directions, and stays on its row', () => {
    for (const [from, to] of [[a, b], [b, a]]) {
      const frames = glideFrames(from, to);
      expect(Math.max(...frames.map(f => f.width))).toBeGreaterThan(Math.max(a.width, b.width) + 10);
      expect(frames.every(f => Math.abs(f.top - 4) < 1e-6 && Math.abs(f.height - 36) < 1e-6)).toBe(true);
    }
  });

  it('follows the Transition Duration setting', () => {
    expect(glideMs('0.2s')).toBeCloseTo(480);
    expect(glideMs('100ms')).toBeCloseTo(240);
    expect(glideMs('0s')).toBe(0);
    expect(glideMs('nonsense')).toBe(480);
    expect(glideMs('9s')).toBe(1200);
  });
});
