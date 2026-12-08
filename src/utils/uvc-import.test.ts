import { describe, expect, it } from 'vitest';
import { parseUvcConfig, uvcToVehicle } from './uvc-import';
import { isVehicleIconActive, resolveVehiclePicture, vehicleBarPercent } from '../modules/vehicle-module';
import type { HomeAssistant } from '../ha/types';
import type { VehicleModule } from '../types';

const UVC = `
type: custom:ultra-vehicle-card
title: Model Y
vehicle_image_type: upload
vehicle_image: /api/image/serve/abc123/original
vehicle_image_width: 80
layout_type: double
location_entity: device_tracker.model_y
mileage_entity: sensor.model_y_odometer
car_state_entity: sensor.model_y_shift_state
bars:
  - entity: sensor.model_y_battery
    left_entity: sensor.model_y_range
    limit_entity: number.model_y_charge_limit
  - entity: sensor.model_y_tpms_fl
    left_title: Front left
    bar_color: '#ff0000'
    bar_size: thiccc
    percentage_type: difference
    percentage_amount_entity: sensor.used
    percentage_total_entity: sensor.total
icon_rows:
  - id: r1
    columns: 4
    icons:
      - entity: lock.model_y_doors
        name: Doors
        icon_active: mdi:lock-open
        icon_inactive: mdi:lock
        active_state: unlocked
        on_click_action: toggle
      - entity: binary_sensor.sentry
        on_click_action: call-service
        service: switch.toggle
        service_data: '{"entity_id": "switch.sentry"}'
info_rows:
  - id: i1
    width: '100'
    alignment: left
    spacing: medium
    info_entities:
      - id: e1
        entity: sensor.inside_temp
        name: Inside
action_images:
  - id: a1
    entity: binary_sensor.model_y_charging
    state: 'on'
    image_type: url
    image: https://example.com/charging.png
`;

describe('Ultra Vehicle Card import', () => {
  it('rejects text that is not a UVC config', () => {
    expect(parseUvcConfig('type: entities\nentities: []')).toBeNull();
    expect(parseUvcConfig('::: not yaml')).toBeNull();
    expect(parseUvcConfig('')).toBeNull();
  });

  it('maps entities, picture, layout, bars, icons, info and state pictures', () => {
    const card = parseUvcConfig(UVC);
    expect(card).not.toBeNull();
    const v = uvcToVehicle(card!);
    expect(v.name).toBe('Model Y');
    expect(v.image).toBe('/api/image/serve/abc123/original');
    expect(v.image_width).toBe(80);
    expect(v.layout).toBe('side');
    // First bar becomes the main battery.
    expect(v.battery_entity).toBe('sensor.model_y_battery');
    expect(v.range_entity).toBe('sensor.model_y_range');
    expect(v.charge_limit_entity).toBe('number.model_y_charge_limit');
    expect(v.odometer_entity).toBe('sensor.model_y_odometer');
    expect(v.car_state_entity).toBe('sensor.model_y_shift_state');
    expect(v.bars).toHaveLength(1);
    expect(v.bars![0]).toMatchObject({
      entity: 'sensor.model_y_tpms_fl',
      left_title: 'Front left',
      color: '#ff0000',
      size: 'thick',
      percentage_type: 'difference',
      amount_entity: 'sensor.used',
      total_entity: 'sensor.total',
    });
    expect(v.icon_columns).toBe(4);
    expect(v.icons).toHaveLength(2);
    expect(v.icons![0]).toMatchObject({
      entity: 'lock.model_y_doors',
      icon: 'mdi:lock',
      icon_active: 'mdi:lock-open',
      active_state: 'unlocked',
      tap_action: { action: 'toggle', entity: 'lock.model_y_doors' },
    });
    expect(v.icons![1]!.tap_action).toMatchObject({
      action: 'perform-action',
      perform_action: 'switch.toggle',
      service_data: { entity_id: 'switch.sentry' },
    });
    expect(v.info_entities).toEqual([expect.objectContaining({ entity: 'sensor.inside_temp', name: 'Inside' })]);
    expect(v.state_images).toEqual([
      expect.objectContaining({ entity: 'binary_sensor.model_y_charging', state: 'on', image: 'https://example.com/charging.png' }),
    ]);
  });

  it('keeps an explicit battery entity and turns off the picture for type none', () => {
    const v = uvcToVehicle({
      type: 'custom:ultra-vehicle-card',
      vehicle_image_type: 'none',
      battery_level_entity: 'sensor.soc',
      bars: [{ entity: 'sensor.soc' }, { entity: 'sensor.fuel' }],
    });
    expect(v.show_image).toBe(false);
    expect(v.battery_entity).toBe('sensor.soc');
    expect(v.bars?.map(b => b.entity)).toEqual(['sensor.fuel']);
  });
});

describe('Vehicle module helpers', () => {
  const hass = {
    states: {
      'binary_sensor.charging': { entity_id: 'binary_sensor.charging', state: 'on', attributes: {} },
      'image.car': { entity_id: 'image.car', state: 'x', attributes: { entity_picture: '/api/image_proxy/image.car?token=t' } },
      'sensor.used': { entity_id: 'sensor.used', state: '30', attributes: {} },
      'sensor.total': { entity_id: 'sensor.total', state: '60', attributes: {} },
    },
  } as unknown as HomeAssistant;

  it('picks the first matching state picture, then the upload, then the entity picture', () => {
    const base = { id: 'v', type: 'vehicle' } as VehicleModule;
    expect(resolveVehiclePicture(hass, { ...base, image_entity: 'image.car' })).toBe('/api/image_proxy/image.car?token=t');
    expect(resolveVehiclePicture(hass, { ...base, image: 'https://x/car.png', image_entity: 'image.car' })).toBe(
      'https://x/car.png'
    );
    expect(
      resolveVehiclePicture(hass, {
        ...base,
        image: 'https://x/car.png',
        state_images: [{ id: 's', entity: 'binary_sensor.charging', state: 'off, on', image: 'https://x/charging.png' }],
      })
    ).toBe('https://x/charging.png');
  });

  it('computes difference bars and icon activity', () => {
    expect(
      vehicleBarPercent(hass, { id: 'b', entity: 'sensor.used', percentage_type: 'difference', amount_entity: 'sensor.used', total_entity: 'sensor.total' })
    ).toBe(50);
    expect(isVehicleIconActive('unlocked')).toBe(true);
    expect(isVehicleIconActive('locked')).toBe(false);
    expect(isVehicleIconActive('Parked', 'parked, driving')).toBe(true);
    expect(isVehicleIconActive(null)).toBe(false);
  });
});
