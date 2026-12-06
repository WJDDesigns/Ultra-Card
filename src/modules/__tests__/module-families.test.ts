import { describe, expect, it } from 'vitest';
import { buildVariantSwitchUpdates, getModuleFamily, MODULE_FAMILIES } from '../module-families';
import { CORE_MANIFESTS } from '../module-manifest-data';

describe('module families', () => {
  it('only lists real module types, each in one family', () => {
    const known = new Set(CORE_MANIFESTS.map(m => m.type));
    const seen = new Set<string>();
    for (const family of MODULE_FAMILIES) {
      for (const member of family.members) {
        expect(known.has(member), member).toBe(true);
        expect(seen.has(member), member).toBe(false);
        seen.add(member);
        expect(family.labels[member]).toBeTruthy();
      }
    }
    expect(getModuleFamily('horizontal')?.id).toBe('flex_layout');
    expect(getModuleFamily('bar')).toBeUndefined();
  });

  it('switching Row to Column keeps children, logic and design and maps alignment', () => {
    const row = {
      id: 'h1',
      type: 'horizontal',
      modules: [{ id: 'c', type: 'text' }],
      alignment: 'right',
      vertical_alignment: 'top',
      wrap: true,
      gap: 12,
      design: { padding_top: '8px' },
      display_mode: 'every',
      tap_action: { action: 'toggle' },
    } as any;
    const column = { id: 'new', type: 'vertical', modules: [], alignment: 'top', gap: 0.7 } as any;
    const updates = buildVariantSwitchUpdates(row, 'vertical', column) as any;
    expect(updates.type).toBe('vertical');
    expect(updates.modules).toEqual(row.modules);
    expect(updates.gap).toBe(12);
    expect(updates.design).toEqual({ padding_top: '8px' });
    expect(updates.display_mode).toBe('every');
    expect(updates.tap_action).toEqual({ action: 'toggle' });
    expect(updates.alignment).toBe('top');
    expect(updates.horizontal_alignment).toBe('right');
    expect('wrap' in updates && updates.wrap === undefined).toBe(true);
    expect(updates.id).toBeUndefined();
  });

  it('clears children when switching to a non-container style', () => {
    const text = { id: 't', type: 'text', text: 'Hello', modules: [] } as any;
    const md = { id: 'x', type: 'markdown', markdown_content: '# hi' } as any;
    const updates = buildVariantSwitchUpdates(text, 'markdown', md) as any;
    expect(updates.type).toBe('markdown');
    expect(updates.markdown_content).toBe('Hello');
    expect(updates.modules).toBeUndefined();
    expect(updates.text).toBe('Hello');
  });
});
