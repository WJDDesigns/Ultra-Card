import { describe, it, expect } from 'vitest';
import { hasLightTargets, lightsForAreasAndLabels, resolveLightTargets } from './uc-light-targets';

const hass = {
  states: {
    'light.kitchen_main': {},
    'light.kitchen_strip': {},
    'light.living': {},
    'light.hall': {},
    'light.hidden_one': {},
    'switch.kitchen_fan': {},
    'light.moved': {},
  },
  entities: {
    // Area via device
    'light.kitchen_main': { device_id: 'dev_k' },
    // Area set directly on the entity
    'light.kitchen_strip': { area_id: 'kitchen' },
    // Entity area overrides the device's area
    'light.moved': { device_id: 'dev_k', area_id: 'living' },
    'light.living': { area_id: 'living', labels: ['mood'] },
    // Label inherited from the device
    'light.hall': { device_id: 'dev_h' },
    'light.hidden_one': { area_id: 'kitchen', hidden: true },
    'switch.kitchen_fan': { area_id: 'kitchen' },
    // In registry but not in states (disabled / removed)
    'light.gone': { area_id: 'kitchen' },
  },
  devices: {
    dev_k: { area_id: 'kitchen' },
    dev_h: { area_id: 'hall', labels: ['downstairs'] },
  },
  areas: {
    kitchen: { labels: ['downstairs'] },
    living: {},
    hall: {},
  },
} as any;

describe('light preset targets', () => {
  it('finds lights in an area, directly or via device, skipping hidden and non-lights', () => {
    expect(lightsForAreasAndLabels(hass, ['kitchen'], [])).toEqual([
      'light.kitchen_main',
      'light.kitchen_strip',
    ]);
    expect(lightsForAreasAndLabels(hass, ['living'], [])).toEqual(['light.living', 'light.moved']);
  });

  it('finds lights by label on the entity, its device, or its area', () => {
    expect(lightsForAreasAndLabels(hass, [], ['mood'])).toEqual(['light.living']);
    expect(lightsForAreasAndLabels(hass, [], ['downstairs'])).toEqual([
      'light.hall',
      'light.kitchen_main',
      'light.kitchen_strip',
    ]);
  });

  it('keeps picked entities first and removes duplicates', () => {
    expect(
      resolveLightTargets(
        { entities: ['light.kitchen_strip', '$var'], areas: ['kitchen'] },
        hass,
        e => (e === '$var' ? 'light.hall' : e)
      )
    ).toEqual(['light.kitchen_strip', 'light.hall', 'light.kitchen_main']);
  });

  it('leaves old entity-only presets unchanged', () => {
    expect(resolveLightTargets({ entities: ['light.a', 'group.b'] }, hass)).toEqual([
      'light.a',
      'group.b',
    ]);
    expect(resolveLightTargets({ entities: ['light.a'] }, undefined)).toEqual(['light.a']);
  });

  it('reports whether a preset has any target', () => {
    expect(hasLightTargets({ entities: [] })).toBe(false);
    expect(hasLightTargets({ areas: ['kitchen'] })).toBe(true);
    expect(hasLightTargets({ labels: ['mood'] })).toBe(true);
    expect(hasLightTargets(undefined)).toBe(false);
  });
});
