import { describe, expect, it } from 'vitest';
import { hasCustomControls, isCustomMapped } from '../tv-remote-module';
import type { TvRemoteModule } from '../../types';

const base = { id: 't', type: 'tv_remote', entity: '' } as TvRemoteModule;

describe('TV remote button mapping', () => {
  it('counts only complete mappings', () => {
    expect(isCustomMapped(undefined)).toBe(false);
    expect(isCustomMapped({ mode: 'entity' })).toBe(false);
    expect(isCustomMapped({ mode: 'entity', entity: 'button.up' })).toBe(true);
    expect(isCustomMapped({ mode: 'action', action: { action: 'nothing' } })).toBe(false);
    expect(
      isCustomMapped({
        mode: 'action',
        action: { action: 'perform-action', perform_action: 'script.x' } as never,
      })
    ).toBe(true);
    expect(isCustomMapped({ mode: 'hidden' })).toBe(false);
  });

  it('works without a TV entity once something is mapped', () => {
    expect(hasCustomControls(base)).toBe(false);
    expect(
      hasCustomControls({ ...base, buttons: { up: { mode: 'entity', entity: 'button.up' } } })
    ).toBe(true);
    expect(
      hasCustomControls({
        ...base,
        apps: [{ id: 'a', name: 'Restart', target: '', kind: 'entity', entity: 'button.restart' }],
      })
    ).toBe(true);
  });
});
