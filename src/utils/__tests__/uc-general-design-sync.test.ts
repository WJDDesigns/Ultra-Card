import { describe, expect, it } from 'vitest';
import { syncGeneralEditWithDesign } from '../uc-general-design-sync';

describe('syncGeneralEditWithDesign', () => {
  it('drops the Design copy of a style edited in General', () => {
    const module = { id: 't', type: 'text', color: 'red', design: { color: 'blue', padding_top: '4px' } } as any;
    const out = syncGeneralEditWithDesign(module, { color: 'green' } as any) as any;
    expect(out.color).toBe('green');
    expect(out.design).toEqual({ padding_top: '4px' });
  });

  it('handles responsive base and keeps device overrides', () => {
    const module = {
      id: 't',
      type: 'text',
      design: { base: { font_size: '20px' }, mobile: { font_size: '14px' } },
    } as any;
    const out = syncGeneralEditWithDesign(module, { font_size: 18 } as any) as any;
    expect(out.design).toEqual({ mobile: { font_size: '14px' } });
  });

  it('leaves unrelated edits alone', () => {
    const module = { id: 't', type: 'text', design: { color: 'blue' } } as any;
    const updates = { text: 'hi' } as any;
    expect(syncGeneralEditWithDesign(module, updates)).toBe(updates);
  });
});
