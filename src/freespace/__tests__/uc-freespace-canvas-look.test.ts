import { describe, expect, it } from 'vitest';
import { canvasGuideStyle, normalizeCanvasLook, withGridSize } from '../uc-freespace-config';
import { buildFreeSpaceSchemaForTest } from '../uc-freespace-view-editor-patch';

describe('editor canvas look', () => {
  it('normalises stored settings', () => {
    expect(normalizeCanvasLook(null)).toEqual({ style: 'dots', dot: 1, wallpaper: 100 });
    expect(normalizeCanvasLook({ style: 'lines', dot: 9, wallpaper: -5 })).toEqual({
      style: 'lines',
      dot: 4,
      wallpaper: 0,
    });
    expect(normalizeCanvasLook({ style: 'weird' }).style).toBe('dots');
  });

  it('keeps the wallpaper visible at 100% and fades it below that', () => {
    const full = canvasGuideStyle(normalizeCanvasLook({}), 16, 1, 0, 0);
    expect(full.backgroundColor).toBe('transparent');
    const faded = canvasGuideStyle(normalizeCanvasLook({ wallpaper: 30 }), 16, 1, 0, 0);
    expect(faded.backgroundColor).toContain('70%');
  });

  it('draws dots, lines or nothing on the snap grid at the current zoom', () => {
    const dots = canvasGuideStyle(normalizeCanvasLook({ dot: 2 }), 16, 1.5, 10, 40);
    expect(dots.backgroundImage).toContain('radial-gradient');
    expect(dots.backgroundImage).toContain('2px');
    expect(dots.backgroundSize).toBe('24px 24px');
    expect(dots.backgroundPosition).toBe('-2px 28px');
    const lines = canvasGuideStyle(normalizeCanvasLook({ style: 'lines' }), 16, 1, 0, 0);
    expect(lines.backgroundImage).toContain('linear-gradient(to right');
    expect(lines.backgroundImage).toContain('linear-gradient(to bottom');
    expect(canvasGuideStyle(normalizeCanvasLook({ style: 'none' }), 16, 1, 0, 0).backgroundImage).toBe('none');
  });

  it('spreads out guides on a fine grid so they stay readable', () => {
    expect(canvasGuideStyle(normalizeCanvasLook({}), 8, 1, 0, 0).backgroundSize).toBe('16px 16px');
    expect(canvasGuideStyle(normalizeCanvasLook({}), 0, 1, 0, 0).backgroundSize).toBe('16px 16px');
  });

  it('saves the grid size into the view', () => {
    const config = { views: [{ title: 'a' }, { type: 'x', freespace: { min_height: 900 } }] };
    const next = withGridSize(config, 1, 24);
    expect(next.views[1]).toEqual({ type: 'x', freespace: { min_height: 900, grid: 24 } });
    expect(config.views[1]).toEqual({ type: 'x', freespace: { min_height: 900 } });
  });
});

describe('FreeSpace view settings schema', () => {
  it('gives every nested group a form type, so Home Assistant renders it', () => {
    const walk = (items: any[]): void => {
      for (const item of items) {
        if (Array.isArray(item.schema)) {
          expect(item.type, `group ${item.name}`).toBeTruthy();
          walk(item.schema);
        }
      }
    };
    const root = buildFreeSpaceSchemaForTest();
    expect(root.name).toBe('freespace');
    expect(root.flatten).toBeFalsy();
    walk([root]);
  });
});
