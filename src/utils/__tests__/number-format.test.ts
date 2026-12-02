import { describe, it, expect } from 'vitest';
import { formatEntityState, stripUnit } from '../number-format';

const hassWith = (formatted: string, unit: string, extra: Record<string, unknown> = {}) =>
  ({
    states: { 'sensor.x': { state: '45', attributes: { unit_of_measurement: unit } } },
    formatEntityState: () => formatted,
    ...extra,
  }) as any;

describe('formatEntityState without units (#328)', () => {
  it('strips a unit after a normal space', () => {
    expect(formatEntityState(hassWith('45 W', 'W'), 'sensor.x', { includeUnit: false })).toBe('45');
  });
  it('strips a unit with no space (percent, degrees)', () => {
    expect(formatEntityState(hassWith('45%', '%'), 'sensor.x', { includeUnit: false })).toBe('45');
    expect(formatEntityState(hassWith('21,5°C', '°C'), 'sensor.x', { includeUnit: false })).toBe(
      '21,5'
    );
  });
  it('strips a unit after a no-break space', () => {
    expect(formatEntityState(hassWith('45 kWh', 'kWh'), 'sensor.x', { includeUnit: false })).toBe('45');
    expect(formatEntityState(hassWith('45 kWh', 'kWh'), 'sensor.x', { includeUnit: false })).toBe('45');
  });
  it('uses formatEntityStateToParts when HA has it', () => {
    const hass = hassWith('45 %', '%', {
      formatEntityStateToParts: () => [
        { type: 'value', value: '45' },
        { type: 'literal', value: ' ' },
        { type: 'unit', value: '%' },
      ],
    });
    expect(formatEntityState(hass, 'sensor.x', { includeUnit: false })).toBe('45');
  });
  it('keeps the unit when asked', () => {
    expect(formatEntityState(hassWith('45%', '%'), 'sensor.x')).toBe('45%');
  });
  it('leaves text alone when it does not end with the unit', () => {
    expect(stripUnit('Unavailable', '%')).toBe('Unavailable');
    expect(stripUnit('%', '%')).toBe('%');
  });
});
