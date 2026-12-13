/**
 * Style variants the UI gallery renders next to each module's default, so a
 * theme is judged on every look a user can pick, not only the default one.
 * Values mirror the unions in src/types.ts ('theme' = follow the card theme).
 */
export const UI_GALLERY_VARIANTS: Record<string, { key: string; values: string[] }[]> = {
  bar: [
    {
      key: 'bar_style',
      values: ['flat', 'glossy', 'embossed', 'inset', 'gradient-overlay', 'neon-glow', 'outline', 'glass', 'metallic', 'neumorphic', 'dashed', 'dots', 'minimal'],
    },
  ],
  gauge: [
    {
      key: 'gauge_style',
      values: ['basic', 'speedometer', 'block', 'lines', 'modern', 'inset', '3d', 'neon', 'digital', 'minimal', 'arc', 'radial'],
    },
  ],
  slider_control: [
    {
      key: 'slider_style',
      values: ['flat', 'glossy', 'embossed', 'inset', 'gradient-overlay', 'neon-glow', 'outline', 'glass', 'metallic', 'neumorphic', 'minimal'],
    },
  ],
  animated_clock: [
    { key: 'clock_style', values: ['flip', 'digital', 'analog', 'binary', 'minimal', 'retro', 'word', 'neon', 'material', 'terminal'] },
  ],
  button: [
    {
      key: 'style',
      values: ['flat', 'glossy', 'embossed', 'inset', 'gradient-overlay', 'neon-glow', 'outline', 'glass', 'metallic', 'neumorphic', 'dashed', 'dots'],
    },
  ],
  tabs: [{ key: 'style', values: ['default', 'simple', 'simple_2', 'simple_3', 'switch_1', 'switch_2', 'switch_3', 'modern', 'trendy'] }],
  navigation: [
    {
      key: 'nav_style',
      values: ['uc_modern', 'uc_minimal', 'uc_ios_glass', 'uc_material', 'uc_floating', 'uc_docked', 'uc_neumorphic', 'uc_gradient', 'uc_sidebar', 'uc_compact'],
    },
  ],
  area_summary: [{ key: 'style_preset', values: ['iconic_soft', 'graph_glow', 'compact_controls', 'photo_overlay'] }],
  grid: [{ key: 'grid_style', values: Array.from({ length: 20 }, (_, i) => `style_${i + 1}`) }],
  auto_entity_list: [{ key: 'row_style', values: ['compact', 'detailed', 'slim', 'card'] }],
  unifi: [{ key: 'rack_style', values: ['dark', 'light', 'glass', 'blueprint', 'blank'] }],
  activity_feed: [{ key: 'feed_card_style', values: ['flat', 'elevated', 'outlined'] }],
  tv_remote: [{ key: 'layout', values: ['classic', 'compact', 'side'] }],
};
