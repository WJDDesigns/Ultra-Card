import { describe, expect, it } from 'vitest';
import { autoMigrateCardModuleTree, migrateDrawerToPopup } from '../template-migration';
import type { CardModule } from '../../types';

describe('migrateDrawerToPopup', () => {
  it('turns a right drawer with a button trigger into a right panel popup', () => {
    const out = migrateDrawerToPopup({
      id: 'drawer-1',
      type: 'drawer',
      modules: [{ id: 't1', type: 'text', text: 'hi' }],
      drawer_position: 'right',
      drawer_size: '400px',
      drawer_title: 'Lights',
      show_close_button: true,
      close_on_overlay_click: false,
      trigger_style: 'button',
      trigger_label: 'Open lights',
      trigger_icon: 'mdi:lightbulb',
      trigger_background: '#123456',
      trigger_color: '#ffffff',
      trigger_alignment: 'center',
      design: { margin_top: '4px' },
      display_mode: 'every',
      display_conditions: [{ type: 'entity_state' }],
    } as any) as any;

    expect(out.type).toBe('popup');
    expect(out.id).toBe('drawer-1');
    expect(out.modules).toHaveLength(1);
    expect(out.layout).toBe('right_panel');
    expect(out.animation).toBe('slide_right');
    expect(out.popup_width).toBe('400px');
    expect(out.show_title).toBe(true);
    expect(out.title_text).toBe('Lights');
    expect(out.close_button_position).toBe('inside');
    expect(out.close_on_overlay_click).toBe(false);
    expect(out.trigger_type).toBe('button');
    expect(out.trigger_button_text).toBe('Open lights');
    expect(out.trigger_button_icon).toBe('mdi:lightbulb');
    expect(out.trigger_button_background_color).toBe('#123456');
    expect(out.trigger_button_text_color).toBe('#ffffff');
    expect(out.trigger_alignment).toBe('center');
    expect(out.trigger_button_full_width).toBe(false);
    expect(out.design).toEqual({ margin_top: '4px' });
    expect(out.display_mode).toBe('every');
    for (const key of ['drawer_position', 'drawer_size', 'drawer_title', 'trigger_style', 'trigger_label']) {
      expect(out).not.toHaveProperty(key);
    }
  });

  it('maps a bottom sheet with an icon trigger and defaults', () => {
    const out = migrateDrawerToPopup({
      id: 'd2',
      type: 'drawer',
      modules: [],
      drawer_position: 'bottom',
      show_close_button: false,
      trigger_style: 'icon',
      trigger_icon: 'mdi:menu',
    } as any) as any;
    expect(out.layout).toBe('bottom_panel');
    expect(out.popup_height).toBe('45vh');
    expect(out.close_button_position).toBe('none');
    expect(out.trigger_type).toBe('icon');
    expect(out.trigger_icon).toBe('mdi:menu');
    expect(out.trigger_icon_background).toBe('circle');
    expect(out).not.toHaveProperty('close_on_overlay_click');
    expect(out.show_title).toBe(false);
  });

  it('leaves other modules alone and converts nested drawers', () => {
    const tree = autoMigrateCardModuleTree({
      id: 'h1',
      type: 'horizontal',
      modules: [{ id: 'd3', type: 'drawer', modules: [] }],
    } as unknown as CardModule) as any;
    expect(tree.type).toBe('horizontal');
    expect(tree.modules[0].type).toBe('popup');
    expect(tree.modules[0].layout).toBe('right_panel');
  });
});
