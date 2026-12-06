import type { CardModule } from '../types';

/**
 * Module families: modules that do the same job in different styles.
 *
 * The Add Module picker shows one tile per family (per Standard / PRO library)
 * and the module's General tab shows a style switcher that swaps the module's
 * `type` in place. Saved configs keep their original `type`, so nothing in a
 * user's dashboard, export or preset changes until they switch style themselves.
 */
export interface ModuleFamily {
  id: string;
  /** Picker tile title. */
  title: string;
  /** Picker tile description. */
  description: string;
  /** Member types, in switcher order. */
  members: string[];
  /** Short switcher label per member. */
  labels: Record<string, string>;
}

export const MODULE_FAMILIES: ModuleFamily[] = [
  {
    id: 'flex_layout',
    title: 'Row / Column',
    description: 'Arrange modules side by side, stacked, or in a scrolling row',
    members: ['horizontal', 'vertical', 'scroll_row'],
    labels: { horizontal: 'Row', vertical: 'Column', scroll_row: 'Scrolling row' },
  },
  {
    id: 'text',
    title: 'Text',
    description: 'Rich text or Markdown content with templates',
    members: ['text', 'markdown'],
    labels: { text: 'Rich text', markdown: 'Markdown' },
  },
  {
    id: 'clock',
    title: 'Clock',
    description: 'Digital or animated flip clock',
    members: ['clock', 'animated_clock'],
    labels: { clock: 'Digital', animated_clock: 'Flip' },
  },
  {
    id: 'weather',
    title: 'Weather',
    description: 'Current conditions and forecast, static or animated',
    members: ['weather', 'animated_weather', 'animated_forecast'],
    labels: { weather: 'Static', animated_weather: 'Animated', animated_forecast: 'Animated forecast' },
  },
  {
    id: 'view_background',
    title: 'View Background',
    description: 'Image, video, weather effects or a living canvas behind the whole view',
    members: ['background', 'video_bg', 'dynamic_weather', 'living_canvas'],
    labels: {
      background: 'Image',
      video_bg: 'Video',
      dynamic_weather: 'Weather effects',
      living_canvas: 'Living Canvas',
    },
  },
  {
    id: 'appliance',
    title: 'Appliance',
    description: 'Washer, dryer, dishwasher, refrigerator or range with live status and controls',
    members: ['washer', 'dryer', 'dishwasher', 'fridge', 'range'],
    labels: {
      washer: 'Washer',
      dryer: 'Dryer',
      dishwasher: 'Dishwasher',
      fridge: 'Refrigerator',
      range: 'Range & Oven',
    },
  },
  {
    id: 'battery',
    title: 'Batteries',
    description: 'Find low batteries, or rank battery health with drain analysis',
    members: ['battery_monitor', 'battery_fleet'],
    labels: { battery_monitor: 'Monitor', battery_fleet: 'Fleet analysis' },
  },
  {
    id: 'printer',
    title: '3D Printer',
    description: 'Printer status, temperatures, camera and controls',
    members: ['printer_3d', 'bambu'],
    labels: { printer_3d: 'Any printer', bambu: 'Bambu Lab' },
  },
];

const FAMILY_BY_TYPE: Map<string, ModuleFamily> = new Map();
for (const family of MODULE_FAMILIES) {
  for (const member of family.members) FAMILY_BY_TYPE.set(member, family);
}

export function getModuleFamily(type: string | undefined): ModuleFamily | undefined {
  return type ? FAMILY_BY_TYPE.get(type) : undefined;
}

/**
 * Keys every module shares (identity, logic, actions, design). They survive a
 * style switch; everything else comes from the new style's defaults.
 */
const SHARED_KEYS = new Set<string>([
  'id',
  'name',
  'module_name',
  'display_mode',
  'display_conditions',
  'user_visibility',
  'hidden_on_devices',
  'hide_when_empty',
  'background_color',
  'background_image',
  'background_image_type',
  'background_image_entity',
  'background_size',
  'background_position',
  'background_repeat',
  'margin',
  'padding',
  'border',
  'border_radius',
  'custom_css',
  'intro_animation',
  'outro_animation',
  'animation_duration',
  'animation_delay',
  'animation_timing',
  'design',
  'stack_layer',
  'tap_action',
  'hold_action',
  'double_tap_action',
  'confirm_action',
  'confirm_action_show_confirm_button',
  'confirm_action_show_cancel_button',
  'confirm_action_confirm_text',
  'confirm_action_cancel_text',
  'close_popup_after_action',
  'unified_template_mode',
  'unified_template',
  // Content most styles in a family have in common
  'entity',
  'modules',
  'gap',
  'gap_unit',
  'text',
  'content',
  'link',
  'weather_entity',
  'entities',
  'hidden_entities',
]);

/** Carries container alignment over when flipping between Row and Column. */
function mapFlexAlignment(from: Record<string, any>, toType: string): Record<string, any> {
  const out: Record<string, any> = {};
  const fromType = from.type;
  if (fromType === 'horizontal' && toType === 'vertical') {
    if (['top', 'center', 'bottom'].includes(from.vertical_alignment)) {
      out.alignment = from.vertical_alignment;
    }
    if (['left', 'center', 'right'].includes(from.alignment)) {
      out.horizontal_alignment = from.alignment;
    } else if (from.vertical_alignment === 'stretch') {
      out.horizontal_alignment = 'stretch';
    }
  } else if (fromType === 'vertical' && toType === 'horizontal') {
    if (['top', 'center', 'bottom'].includes(from.alignment)) {
      out.vertical_alignment = from.alignment;
    }
    if (['left', 'center', 'right'].includes(from.horizontal_alignment)) {
      out.alignment = from.horizontal_alignment;
    }
  }
  return out;
}

/**
 * Builds the partial update that turns `module` into `toType`.
 *
 * Keys the old style owned are cleared (explicit `undefined`, which the editor's
 * update path deletes), the new style's defaults fill in, and shared keys keep
 * the user's values. `newDefault` is `registry.createDefaultModule(toType)`.
 */
export function buildVariantSwitchUpdates(
  module: CardModule,
  toType: string,
  newDefault: CardModule
): Partial<CardModule> {
  const from = module as unknown as Record<string, any>;
  const defaults = newDefault as unknown as Record<string, any>;
  const updates: Record<string, any> = {};

  for (const key of Object.keys(from)) {
    if (!SHARED_KEYS.has(key)) updates[key] = undefined;
  }
  for (const [key, value] of Object.entries(defaults)) {
    if (key === 'id') continue;
    if (SHARED_KEYS.has(key) && from[key] !== undefined) continue;
    updates[key] = value;
  }
  // Keep shared values the user set (defaults never overwrite them).
  for (const key of SHARED_KEYS) {
    if (key !== 'id' && from[key] !== undefined) updates[key] = from[key];
  }
  // Children only belong to container styles.
  if (from.modules !== undefined && !Array.isArray(defaults.modules)) {
    updates.modules = undefined;
  }
  Object.assign(updates, mapFlexAlignment(from, toType));
  // Text and Markdown keep the words when flipping format.
  if (from.type === 'text' && toType === 'markdown' && typeof from.text === 'string' && from.text) {
    updates.markdown_content = from.text;
  } else if (
    from.type === 'markdown' &&
    toType === 'text' &&
    typeof from.markdown_content === 'string' &&
    from.markdown_content
  ) {
    updates.text = from.markdown_content;
  }
  updates.type = toType;
  return updates as Partial<CardModule>;
}

/**
 * Types no longer offered in Add Module. They still load, so older exports and
 * presets import, and saved configs convert on load (Drawer becomes a Popup
 * panel, see migrateDrawerToPopup).
 */
export const RETIRED_MODULE_TYPES: ReadonlySet<string> = new Set(['drawer']);
