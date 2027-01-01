import { describe, it, expect, afterEach } from 'vitest';
import {
  isSectionStrategyConfig,
  sectionStrategyCardConfig,
  generateDeviceSectionFallback,
  generateSectionFromStrategy,
  sectionToCardConfig,
  UC_SECTION_STRATEGY_CARD_TAG,
} from './uc-section-strategy';
import { resolveRenderableExternalCard } from '../modules/external-card-module';

const hass: any = {
  locale: { language: 'en' },
  user: { is_admin: true },
  localize: () => '',
  devices: {
    dev1: { id: 'dev1', name: 'Refrigerator Aqara Water Leak Sensor', area_id: 'kitchen' },
  },
  areas: { kitchen: { area_id: 'kitchen', name: 'Kitchen' } },
  entities: {
    'binary_sensor.fridge_leak': { entity_id: 'binary_sensor.fridge_leak', device_id: 'dev1' },
    'sensor.fridge_battery': { entity_id: 'sensor.fridge_battery', device_id: 'dev1' },
    'sensor.fridge_rssi': {
      entity_id: 'sensor.fridge_rssi',
      device_id: 'dev1',
      entity_category: 'diagnostic',
    },
    'light.other': { entity_id: 'light.other', device_id: 'dev2' },
  },
  states: {
    'binary_sensor.fridge_leak': {
      attributes: { friendly_name: 'Water leak', device_class: 'moisture' },
    },
    'sensor.fridge_battery': { attributes: { friendly_name: 'Battery', device_class: 'battery' } },
    'sensor.fridge_rssi': { attributes: { friendly_name: 'RSSI' } },
  },
};

describe('isSectionStrategyConfig', () => {
  it('detects a pasted automatic device section', () => {
    expect(isSectionStrategyConfig({ strategy: { type: 'device', device_id: 'x' } }, '')).toBe(
      true
    );
  });
  it('detects it on the old custom-yaml-card placeholder', () => {
    const cfg = { type: 'custom:custom-yaml-card', strategy: { type: 'device', device_id: 'x' } };
    expect(isSectionStrategyConfig(cfg, 'custom-yaml-card')).toBe(true);
  });
  it('leaves real cards alone', () => {
    expect(isSectionStrategyConfig({ type: 'tile', strategy: { type: 'device' } }, 'tile')).toBe(
      false
    );
    expect(isSectionStrategyConfig({ type: 'tile', entity: 'light.a' }, 'tile')).toBe(false);
    expect(isSectionStrategyConfig({ strategy: 'device' }, '')).toBe(false);
  });
});

describe('device section fallback', () => {
  it('builds a heading with battery badge and tiles for control + sensor entities', () => {
    const section = generateDeviceSectionFallback({ type: 'device', device_id: 'dev1' }, hass);
    expect(section.cards[0].type).toBe('heading');
    expect(section.cards[0].heading).toBe('Refrigerator Aqara Water Leak Sensor');
    expect(section.cards[0].badges[0].entity).toBe('sensor.fridge_battery');
    const tiles = section.cards.slice(1);
    expect(tiles.map((c: any) => c.entity)).toEqual(['binary_sensor.fridge_leak']);
  });
  it('shows the area in the heading and lists when asked', () => {
    const section = generateDeviceSectionFallback(
      {
        type: 'device',
        device_id: 'dev1',
        heading: 'area',
        display: 'list',
        categories: ['sensor', 'diagnostic'],
      },
      hass
    );
    expect(section.cards[0].heading).toBe('Kitchen · Refrigerator Aqara Water Leak Sensor');
    expect(section.cards[1].type).toBe('entities');
    expect(section.cards[1].entities.map((e: any) => e.entity)).toEqual([
      'binary_sensor.fridge_leak',
      'sensor.fridge_rssi',
    ]);
  });
  it('says so when the device is missing', () => {
    const section = generateDeviceSectionFallback({ type: 'device', device_id: 'nope' }, hass);
    expect(section.cards[0].type).toBe('markdown');
  });
});

describe('generateSectionFromStrategy', () => {
  afterEach(() => {
    // jsdom cannot undefine elements; tags below are unique per test
  });
  it("prefers HA's own strategy when it is registered", async () => {
    class Fake extends HTMLElement {
      static async generate(cfg: any) {
        return { type: 'grid', cards: [{ type: 'markdown', content: cfg.custom_flag }] };
      }
    }
    customElements.define('ll-strategy-section-uc-test', Fake);
    const section = await generateSectionFromStrategy(
      { type: 'custom:uc-test', custom_flag: 'hi' },
      hass
    );
    expect(section.cards[0].content).toBe('hi');
  });
  it('falls back for device when HA has not loaded it', async () => {
    const section = await generateSectionFromStrategy({ type: 'device', device_id: 'dev1' }, hass);
    expect(section.cards[0].type).toBe('heading');
  });
});

describe('sectionToCardConfig', () => {
  it('stacks headings and puts tiles two per row', () => {
    const card = sectionToCardConfig({
      cards: [
        { type: 'heading', heading: 'A' },
        { type: 'tile', entity: 'a.1' },
        { type: 'tile', entity: 'a.2' },
        { type: 'tile', entity: 'a.3' },
      ],
    });
    expect(card.type).toBe('vertical-stack');
    expect(card.cards[0].type).toBe('heading');
    expect(card.cards[1]).toMatchObject({ type: 'grid', columns: 2, square: false });
    expect(card.cards[1].cards).toHaveLength(3);
  });
  it('returns a single card as is', () => {
    expect(sectionToCardConfig({ cards: [{ type: 'tile', entity: 'a.1' }] }).type).toBe('tile');
  });
});

describe('resolveRenderableExternalCard', () => {
  it('routes a pasted strategy to the section card', () => {
    const mod: any = {
      id: 'm',
      type: 'external_card',
      name: 'custom-yaml-card',
      card_type: 'custom-yaml-card',
      card_config: {
        type: 'custom:custom-yaml-card',
        strategy: { type: 'device', device_id: 'dev1' },
      },
    };
    const out = resolveRenderableExternalCard(mod);
    expect(out.card_type).toBe(UC_SECTION_STRATEGY_CARD_TAG);
    expect(out.card_config).toEqual(
      sectionStrategyCardConfig({ strategy: { type: 'device', device_id: 'dev1' } })
    );
  });
  it('treats the old placeholder with no config as an empty Custom YAML Card', () => {
    const out = resolveRenderableExternalCard({
      id: 'm',
      type: 'external_card',
      name: 'custom-yaml-card',
      card_type: 'custom-yaml-card',
      card_config: { type: 'custom:custom-yaml-card' },
    } as any);
    expect(out.card_type).toBe('');
    expect(out.name).toBe('Custom YAML Card');
  });
});

describe('uc-section-strategy-card element', () => {
  it('expands the strategy and mounts the generated card', async () => {
    const created: any[] = [];
    (window as any).loadCardHelpers = async () => ({
      createCardElement: (cfg: any) => {
        created.push(cfg);
        const el = document.createElement('div');
        el.setAttribute('data-type', cfg.type);
        return el;
      },
    });
    const el: any = document.createElement(UC_SECTION_STRATEGY_CARD_TAG);
    document.body.appendChild(el);
    el.setConfig({
      type: 'custom:uc-section-strategy-card',
      strategy: { type: 'device', device_id: 'dev1' },
    });
    el.hass = hass;
    await new Promise(r => setTimeout(r, 20));
    expect(created).toHaveLength(1);
    expect(created[0].type).toBe('vertical-stack');
    expect(el.firstElementChild?.getAttribute('data-type')).toBe('vertical-stack');
    // Same hass again does not regenerate
    el.hass = { ...hass };
    await new Promise(r => setTimeout(r, 20));
    expect(created).toHaveLength(1);
    delete (window as any).loadCardHelpers;
    el.remove();
  });
});
