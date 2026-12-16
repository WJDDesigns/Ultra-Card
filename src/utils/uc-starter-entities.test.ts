import { describe, expect, it } from 'vitest';
import {
  fillStarterEntities,
  isNumericState,
  isUntouchedStarterLayout,
  pickNumericSensor,
} from './uc-starter-entities';

const st = (state: string, attributes: Record<string, unknown> = {}) => ({ state, attributes });
const hass = {
  states: {
    'sensor.sun_next_dawn': st('2026-12-16T11:12:00+00:00', { device_class: 'timestamp' }),
    'sensor.outside_temperature': st('4.2', { device_class: 'temperature', unit_of_measurement: '°C' }),
    'sensor.phone_battery': st('81', { device_class: 'battery', unit_of_measurement: '%' }),
    'weather.home': st('sunny'),
    'camera.front_door': st('idle'),
    'camera.broken': st('unavailable'),
    'light.kitchen': st('on', { friendly_name: 'Kitchen' }),
    'person.sam': st('home'),
  },
} as any;

describe('isNumericState', () => {
  it('accepts plain numbers and rejects timestamps', () => {
    expect(isNumericState('12.5')).toBe(true);
    expect(isNumericState('-3')).toBe(true);
    expect(isNumericState('2026-12-16T11:12:00+00:00')).toBe(false);
    expect(isNumericState('')).toBe(false);
    expect(isNumericState('on')).toBe(false);
  });
});

describe('pickNumericSensor', () => {
  it('never picks a timestamp sensor', () => {
    expect(pickNumericSensor(hass)).not.toBe('sensor.sun_next_dawn');
  });
  it('prefers the requested device class', () => {
    expect(pickNumericSensor(hass, ['battery'])).toBe('sensor.phone_battery');
    expect(pickNumericSensor(hass, ['temperature'])).toBe('sensor.outside_temperature');
  });
});

describe('fillStarterEntities', () => {
  it('fills empty main entities with a usable entity of the right domain', () => {
    expect(fillStarterEntities({ type: 'weather', weather_entity: '' }, hass).weather_entity).toBe(
      'weather.home'
    );
    expect(fillStarterEntities({ type: 'camera', entity: '' }, hass).entity).toBe('camera.front_door');
    expect(fillStarterEntities({ type: 'people', person_entity: '' }, hass).person_entity).toBe(
      'person.sam'
    );
    expect(
      fillStarterEntities({ type: 'light', presets: [{ entities: [] }] }, hass).presets[0].entities
    ).toEqual(['light.kitchen']);
    expect(
      fillStarterEntities<any>({ type: 'light', presets: [{ name: 'Light', entities: [] }] }, hass)
        .presets[0].name
    ).toBe('Kitchen');
    expect(
      fillStarterEntities<any>({ type: 'light', presets: [{ name: 'Evening', entities: [] }] }, hass)
        .presets[0].name
    ).toBe('Evening');
    expect(fillStarterEntities<any>({ type: 'bar' }, hass).entity).toBe('sensor.phone_battery');
  });

  it('keeps an entity the user (or the module) already chose', () => {
    expect(fillStarterEntities({ type: 'camera', entity: 'camera.broken' }, hass).entity).toBe(
      'camera.broken'
    );
  });

  it('replaces a timestamp gauge entity with a numeric sensor', () => {
    expect(fillStarterEntities({ type: 'gauge', entity: 'sensor.sun_next_dawn' }, hass).entity).toBe(
      'sensor.phone_battery'
    );
  });

  it('swaps the sample info sensor for a real one when it does not exist', () => {
    const info = fillStarterEntities(
      { type: 'info', info_entities: [{ entity: 'sensor.temperature', name: 'Temperature' }] },
      hass
    );
    expect(info.info_entities[0].entity).toBe('sensor.outside_temperature');
    expect(info.info_entities[0].name).toBe('Temperature');
  });

  it('leaves modules alone when there is nothing that fits', () => {
    expect(fillStarterEntities({ type: 'lock', entity: '' }, hass).entity).toBe('');
    expect(fillStarterEntities({ type: 'weather', weather_entity: '' }, undefined).weather_entity).toBe('');
  });
});

describe('isUntouchedStarterLayout', () => {
  const stub = (second: any) => ({
    rows: [{ id: 'row1', columns: [{ id: 'col1', modules: [{ type: 'text', text: 'Ultra Card' }, second] }] }],
  });

  it('recognises both starter cards and empty layouts', () => {
    expect(isUntouchedStarterLayout(stub({ type: 'icon', icons: [{ id: 'stub_icon_1_ab' }] }))).toBe(true);
    expect(
      isUntouchedStarterLayout(stub({ type: 'text', text: 'Open the editor to start building' }))
    ).toBe(true);
    expect(isUntouchedStarterLayout({ rows: [{ columns: [{ modules: [] }] }] })).toBe(true);
  });

  it('treats any edit as a real card', () => {
    expect(isUntouchedStarterLayout(stub({ type: 'icon', icons: [{ id: 'icon-123' }] }))).toBe(false);
    const edited = stub({ type: 'icon', icons: [{ id: 'stub_icon_1_ab' }] });
    edited.rows[0].columns[0].modules[0].text = 'My Home';
    expect(isUntouchedStarterLayout(edited)).toBe(false);
  });
});
