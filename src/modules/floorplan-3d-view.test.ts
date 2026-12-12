import { describe, it, expect } from 'vitest';
import { render } from 'lit';
import { UltraFloorplanModule, cameraView } from './floorplan-module';
import type { FloorplanModule } from '../types';

const proSensor = {
  state: 'connected',
  attributes: { subscription_tier: 'pro', subscription_status: 'active' },
};

const hass = (pro: boolean) =>
  ({
    states: {
      'light.kitchen': { state: 'on', attributes: { rgb_color: [255, 200, 120], brightness: 200 } },
      ...(pro ? { 'sensor.ultra_card_pro_cloud_authentication_status': proSensor } : {}),
    },
    locale: { language: 'en' },
    themes: { darkMode: false },
  }) as any;

const module3d = (): FloorplanModule =>
  ({
    id: 'fp1',
    type: 'floorplan',
    image: '/local/plan.png',
    view: '3d',
    markers: [{ id: 'm1', entity: 'light.kitchen', x: 30, y: 40 }],
    zones: [{ id: 'z1', entity: 'light.kitchen', shape: 'rect', x: 10, y: 10, width: 40, height: 50 }],
  }) as FloorplanModule;

describe('Floorplan 3D view', () => {
  it('clamps the camera to sane values', () => {
    expect(cameraView(undefined)).toEqual({ azimuth: 0, elevation: 55, zoom: 1 });
    expect(cameraView({ elevation: 2, zoom: 9, azimuth: 30 })).toEqual({ azimuth: 30, elevation: 15, zoom: 2.5 });
  });

  it('stays 2D without Pro', () => {
    const el = document.createElement('div');
    render(new UltraFloorplanModule().renderPreview(module3d(), hass(false)), el);
    expect(el.querySelector('uc-floorplan-3d')).toBeNull();
    expect(el.querySelector('.uc-fp-stage img')).not.toBeNull();
    // Markers keep their 2D percentage position.
    expect((el.querySelector('.uc-fp-marker') as HTMLElement).getAttribute('style')).toContain('left:30%');
  });

  it('falls back to 2D when the browser cannot draw WebGL', () => {
    const el = document.createElement('div');
    render(new UltraFloorplanModule().renderPreview(module3d(), hass(true)), el);
    expect(el.querySelector('uc-floorplan-3d')).toBeNull();
    expect(el.querySelector('.uc-fp-stage img')).not.toBeNull();
  });
});
