import { describe, it, expect } from 'vitest';
import { render } from 'lit';
import { UltraFloorplanModule, heatColor, parseCssRgb } from './floorplan-module';
import {
  kindForEntity,
  FP3D_CATALOG,
  catalogEntry,
  FLOOR_MATERIALS,
  WALL_MATERIALS,
  FINISH_LABELS,
} from './floorplan-3d/fp3d-catalog';
import en from '../translations/en.json';
import { isEntityActive, floorplanEntityIds } from '../services/uc-floorplan-service';
import { zoomTransform } from './floorplan-2d-zoom';
import type { FloorplanModule } from '../types';

const hass = (states: Record<string, unknown> = {}) =>
  ({
    states: {
      'light.kitchen': { entity_id: 'light.kitchen', state: 'on', attributes: { brightness: 200 } },
      ...states,
    },
    locale: { language: 'en' },
    themes: { darkMode: false },
  }) as any;

const base = (extra: Partial<FloorplanModule> = {}): FloorplanModule =>
  ({
    id: 'fp1',
    type: 'floorplan',
    image: '/local/plan.png',
    markers: [],
    zones: [],
    ...extra,
  }) as FloorplanModule;

describe('Floorplan room planner', () => {
  it('every floor and wall finish has a label and an English string', () => {
    const fp = (en as any).editor.floorplan;
    for (const k of [...FLOOR_MATERIALS, ...WALL_MATERIALS]) {
      expect(FINISH_LABELS[k]).toBeTruthy();
      expect(fp[`mat_${k}`]).toBe(FINISH_LABELS[k]);
    }
  });

  it('picks a 3D object for common entities', () => {
    expect(kindForEntity('light.living_room')).toBe('floor_lamp');
    expect(kindForEntity('light.kitchen_ceiling')).toBe('ceiling_light');
    expect(kindForEntity('fan.bedroom_ceiling_fan')).toBe('ceiling_fan');
    expect(kindForEntity('media_player.living_room_tv')).toBe('tv');
    expect(kindForEntity('media_player.kitchen_sonos')).toBe('speaker');
    expect(kindForEntity('binary_sensor.front', 'door')).toBe('door');
    expect(kindForEntity('cover.office', 'shade')).toBe('window_blind');
    expect(kindForEntity('sensor.recycling_bin_days')).toBe('bin');
    expect(kindForEntity('sensor.outdoor_temperature')).toBeNull();
  });

  it('has a real size for every object', () => {
    for (const e of FP3D_CATALOG) expect(e.size.every(v => v > 0), e.kind).toBe(true);
    expect(catalogEntry('nope' as any).kind).toBe('box');
  });

  it('accepts several active states separated by commas', () => {
    const s = { entity_id: 'sensor.bin', state: 'today', attributes: {} };
    expect(isEntityActive(s, '0, today')).toBe(true);
    expect(isEntityActive(s, 'tomorrow')).toBe(false);
  });

  it('subscribes to object entities too', () => {
    const ids = floorplanEntityIds({
      markers: [],
      zones: [],
      objects_3d: [{ id: 'o', kind: 'tv', entity: 'media_player.tv', x: 1, y: 1 }],
    });
    expect(ids).toContain('media_player.tv');
  });

  it('maps temperatures to a cold-to-warm colour', () => {
    expect(heatColor(0)).toBe('rgb(59, 130, 246)');
    expect(heatColor(1)).toBe('rgb(240, 100, 60)');
    expect(heatColor(-5)).toBe(heatColor(0));
  });

  it('reads plain CSS colours', () => {
    expect(parseCssRgb('#f00')).toEqual([255, 0, 0]);
    expect(parseCssRgb('#3d8bff')).toEqual([61, 139, 255]);
    expect(parseCssRgb('rgb(1, 2, 3)')).toEqual([1, 2, 3]);
    expect(parseCssRgb('var(--primary-color)')).toBeNull();
  });

  it('only zooms when zoomed in', () => {
    expect(zoomTransform({ z: 1, tx: 0, ty: 0 })).toBe('');
    expect(zoomTransform({ z: 2, tx: -10, ty: -5 })).toContain('scale(2)');
  });

  it('hides a marker that should only show while active', () => {
    const el = document.createElement('div');
    const m = base({
      markers: [
        { id: 'a', entity: 'light.kitchen', x: 10, y: 10, only_when_active: true },
        { id: 'b', entity: 'sensor.bin', x: 20, y: 20, only_when_active: true },
      ],
    });
    render(new UltraFloorplanModule().renderPreview(m, hass({ 'sensor.bin': { entity_id: 'sensor.bin', state: '3', attributes: {} } })), el);
    expect(el.querySelectorAll('.uc-fp-marker').length).toBe(1);
  });

  it('tints rooms by temperature and pulses on motion', () => {
    const el = document.createElement('div');
    const m = base({
      heatmap: true,
      zones: [
        {
          id: 'z',
          entity: '',
          name: 'Office',
          shape: 'rect',
          x: 0,
          y: 0,
          width: 50,
          height: 50,
          temperature_entity: 'sensor.t',
          motion_entity: 'binary_sensor.m',
        },
      ],
    });
    render(
      new UltraFloorplanModule().renderPreview(
        m,
        hass({
          'sensor.t': { entity_id: 'sensor.t', state: '26', attributes: { unit_of_measurement: '°C' } },
          'binary_sensor.m': { entity_id: 'binary_sensor.m', state: 'on', attributes: {} },
        })
      ),
      el
    );
    const zone = el.querySelector('.uc-fp-zone') as SVGElement;
    expect(zone.getAttribute('style')).toContain('rgb(240, 100, 60)');
    expect(zone.getAttribute('class')).toContain('motion');
  });

  it('puts people in the room their room sensor reports', () => {
    const el = document.createElement('div');
    const m = base({
      zones: [{ id: 'z', entity: '', name: 'Living Room', shape: 'rect', x: 0, y: 0, width: 40, height: 40 }],
      people: [{ id: 'p', entity: 'person.sam', room_entity: 'sensor.sam_room' }],
    });
    render(
      new UltraFloorplanModule().renderPreview(
        m,
        hass({
          'person.sam': { entity_id: 'person.sam', state: 'home', attributes: { friendly_name: 'Sam Lee' } },
          'sensor.sam_room': { entity_id: 'sensor.sam_room', state: 'living_room', attributes: {} },
        })
      ),
      el
    );
    const dot = el.querySelector('.uc-fp-person') as HTMLElement;
    expect(dot).not.toBeNull();
    expect(dot.getAttribute('style')).toContain('left:20%;top:28%');
    expect(dot.textContent).toContain('SL');
  });

  it('shows floor buttons and only the items on the chosen floor', () => {
    const el = document.createElement('div');
    const mod = new UltraFloorplanModule();
    const m = base({
      floors: [{ id: 'up', name: 'Upstairs', image: '/local/up.png' }],
      markers: [
        { id: 'a', entity: 'light.kitchen', x: 10, y: 10 },
        { id: 'b', entity: 'light.kitchen', x: 20, y: 20, floor: 'up' },
      ],
    });
    render(mod.renderPreview(m, hass()), el);
    expect(el.querySelectorAll('.uc-fp-floors button').length).toBe(2);
    expect(el.querySelectorAll('.uc-fp-marker').length).toBe(1);
    (el.querySelectorAll('.uc-fp-floors button')[1] as HTMLElement).click();
    render(mod.renderPreview(m, hass()), el);
    expect(el.querySelectorAll('.uc-fp-marker').length).toBe(1);
    expect((el.querySelector('.uc-fp-img') as HTMLImageElement).getAttribute('src')).toContain('up.png');
  });

  it('undoes the last change to the plan', () => {
    const mod = new UltraFloorplanModule();
    let m = base({ markers: [{ id: 'a', entity: 'light.kitchen', x: 10, y: 10 }] });
    const update = (u: any) => {
      m = { ...m, ...u };
    };
    const el = document.createElement('div');
    render(mod.renderGeneralTab(m, hass(), {} as any, update), el);
    // Remove the marker through the editor, then undo.
    (el.querySelector('.uc-fp-row .uc-fp-icon-btn:last-child') as HTMLElement).click();
    expect(m.markers.length).toBe(0);
    render(mod.renderGeneralTab(m, hass(), {} as any, update), el);
    const undo = el.querySelector('.uc-fp-undo-bar button') as HTMLElement;
    expect(undo).not.toBeNull();
    undo.click();
    expect(m.markers.length).toBe(1);
  });
});
