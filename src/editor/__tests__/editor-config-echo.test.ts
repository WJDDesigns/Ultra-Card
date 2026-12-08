/** @vitest-environment jsdom */
import { describe, it, expect } from 'vitest';
import '../ultra-card-editor';
import type { UltraCardConfig } from '../../types';

const cfg = (text: string): UltraCardConfig =>
  ({ type: 'custom:ultra-card', layout: { rows: [] }, _probe: text }) as any;

describe('ultra-card-editor: config echo from HA', () => {
  it('keeps a newer local config when HA hands back the one we sent', () => {
    const ed = document.createElement('ultra-card-editor') as any;
    const sent = cfg('sent');
    const newer = cfg('newer');
    ed._lastEmittedConfig = sent;
    ed.config = newer;
    ed.setConfig(sent);
    expect(ed.config).toBe(newer);
  });

  it('takes the layout tab local config at once', () => {
    const ed = document.createElement('ultra-card-editor') as any;
    const next = cfg('local');
    ed._handleLayoutConfigLocal(
      new CustomEvent('uc-layout-config-local', { detail: { config: next } })
    );
    expect(ed.config).toBe(next);
  });
});
