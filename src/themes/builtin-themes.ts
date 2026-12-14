import type { UcThemeDefinition } from './uc-theme-types';
import { UC_THEME_HA_NATIVE } from './uc-theme-types';
import { svgDataUrl, svgFilterUrl } from './uc-theme-artwork';
import { lgRefractionFilter, LG_DEFAULTS } from './uc-liquid-glass-filter';
import { DOOM_HALL_PHOTO, DOOM_HALL_DAY_PHOTO } from './uc-doom-hall-photo';
import { M3E_SPRING_FAST, M3E_SPRING_FAST_MS } from './uc-m3-motion';

/**
 * Built-in themes. The first group (Glass / Bold / Monochrome / Material)
 * layers on the active HA theme by referencing its variables; the rest pin a
 * full palette and are "the room" regardless of HA light or dark mode.
 */

const HA_CARD_BG = 'var(--ha-card-background, var(--card-background-color, white))';

/**
 * One theme with a light and a dark version. The light one is the base; the
 * dark one's tokens, card chrome and CSS apply while Home Assistant is dark
 * (see ucThemeService.forMode). Module style defaults come from the light one.
 */
function lightDark(light: UcThemeDefinition, dark: UcThemeDefinition): UcThemeDefinition {
  // forMode spreads the dark values over the light ones, so a key only the
  // light version sets (an on_primary, a colour filter) would leak into dark.
  // Spell every such key out as undefined so dark is exactly the dark version.
  const only = <T extends object>(base: T | undefined, over: T | undefined): T => {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(base || {})) out[k] = undefined;
    return { ...out, ...(over || {}) } as T;
  };
  const tokens = only(light.tokens, dark.tokens);
  tokens.palette = only(light.tokens.palette, dark.tokens.palette);
  return { ...light, dark: { tokens, card: only(light.card, dark.card), css: dark.css } };
}

/**
 * No-op theme. Reproduces exactly what Ultra Card rendered before the theme
 * engine existed: HA variables for chrome, every module on its own default.
 */
export const HA_NATIVE_THEME: UcThemeDefinition = {
  id: UC_THEME_HA_NATIVE,
  name: 'HA Native',
  version: 1,
  author: 'Ultra Card',
  description: 'Follows your Home Assistant theme exactly. Modules use their own defaults.',
  icon: 'mdi:home-assistant',
  source: 'builtin',
  tokens: { surface: 'flat', radius: 12, border_width: 1, border_color: 'var(--divider-color)' },
};

export const GLASS_THEME: UcThemeDefinition = {
  id: 'glass',
  name: 'Glass',
  version: 1,
  author: 'Ultra Card',
  description:
    'Translucent panels with a fine border and backdrop blur. Made for wallpaper backgrounds.',
  icon: 'mdi:blur',
  source: 'builtin',
  tokens: {
    surface: 'glass',
    radius: 18,
    radius_sm: 12,
    blur: 12,
    border_width: 1,
    border_color: 'rgba(var(--rgb-primary-text-color, 0, 0, 0), 0.12)',
    shadow: '0 8px 24px rgba(0, 0, 0, 0.18)',
    density: 'regular',
  },
  card: {
    // `--rgb-primary-text-color` flips with the theme, so the tint reads on
    // light and dark backgrounds alike.
    card_background: 'rgba(var(--rgb-primary-text-color, 0, 0, 0), 0.05)',
    card_border_radius: 18,
    card_border_color: 'rgba(var(--rgb-primary-text-color, 0, 0, 0), 0.12)',
    card_border_width: 1,
    card_padding: 16,
    card_shadow_enabled: true,
    card_shadow_color: 'rgba(0, 0, 0, 0.18)',
    card_shadow_horizontal: 0,
    card_shadow_vertical: 8,
    card_shadow_blur: 24,
    card_shadow_spread: 0,
  },
  modules: {
    button: { style: 'glass' },
    bar: { bar_style: 'glass', glass_blur_amount: 8 },
    slider_control: { slider_style: 'glass', glass_blur_amount: 8 },
    spinbox: { button_style: 'glass' },
    popup: { trigger_button_style: 'glass' },
    grid: { grid_style: 'style_16' },
    navigation: { nav_style: 'uc_ios_glass' },
    area_summary: { style_preset: 'graph_glow' },
    auto_entity_list: { row_style: 'slim' },
    unifi: { rack_style: 'glass' },
    activity_feed: { feed_card_style: 'flat' },
  },
  css: `.card-container { backdrop-filter: blur(var(--uc-blur, 12px)) saturate(160%) !important; -webkit-backdrop-filter: blur(var(--uc-blur, 12px)) saturate(160%) !important; }`,
};

export const BOLD_THEME: UcThemeDefinition = {
  id: 'bold',
  name: 'Bold',
  version: 1,
  author: 'Ultra Card',
  description: 'Large radius, deep shadow and your theme accent on every control.',
  icon: 'mdi:palette',
  source: 'builtin',
  tokens: {
    surface: 'glossy',
    radius: 24,
    radius_sm: 14,
    border_width: 0,
    shadow: '0 10px 30px rgba(0, 0, 0, 0.16)',
    accent: 'var(--primary-color)',
    density: 'comfortable',
  },
  card: {
    card_background: HA_CARD_BG,
    card_border_radius: 24,
    card_border_width: 0,
    card_padding: 20,
    card_shadow_enabled: true,
    card_shadow_color: 'rgba(0, 0, 0, 0.16)',
    card_shadow_horizontal: 0,
    card_shadow_vertical: 10,
    card_shadow_blur: 30,
    card_shadow_spread: 0,
  },
  modules: {
    button: { style: 'glossy' },
    bar: { bar_style: 'gradient-overlay' },
    slider_control: { slider_style: 'glossy' },
    spinbox: { button_style: 'glossy' },
    popup: { trigger_button_style: 'glossy' },
    grid: { grid_style: 'style_17' },
    navigation: { nav_style: 'uc_gradient' },
    area_summary: { style_preset: 'graph_glow', accent_color: 'var(--primary-color)' },
    auto_entity_list: { row_style: 'card' },
    unifi: { rack_style: 'dark' },
    activity_feed: { feed_card_style: 'elevated' },
  },
};

export const MONOCHROME_THEME: UcThemeDefinition = {
  id: 'monochrome',
  name: 'Monochrome',
  version: 1,
  author: 'Ultra Card',
  description:
    'Black, white and grey only. Every module is desaturated, including ones with their own colours. Thin outlines, no shadows, text does the talking.',
  icon: 'mdi:contrast-box',
  source: 'builtin',
  tokens: {
    surface: 'outline',
    radius: 6,
    radius_sm: 4,
    border_width: 1,
    border_color: 'rgba(var(--rgb-primary-text-color, 0, 0, 0), 0.35)',
    shadow: 'none',
    accent: 'var(--primary-text-color)',
    density: 'compact',
    grayscale: 1,
    palette: {
      primary: 'var(--primary-text-color)',
      accent: 'var(--primary-text-color)',
      // Primary is the ink colour, so anything drawn on primary must be paper.
      on_primary: 'var(--ha-card-background, var(--card-background-color, white))',
      divider: 'rgba(var(--rgb-primary-text-color, 0, 0, 0), 0.35)',
    },
  },
  card: {
    card_background: HA_CARD_BG,
    card_border_radius: 6,
    card_border_color: 'rgba(var(--rgb-primary-text-color, 0, 0, 0), 0.35)',
    card_border_width: 1,
    card_padding: 14,
    card_shadow_enabled: false,
  },
  modules: {
    button: { style: 'outline' },
    bar: { bar_style: 'outline' },
    slider_control: { slider_style: 'outline' },
    spinbox: { button_style: 'outline', button_shape: 'square' },
    popup: { trigger_button_style: 'outline' },
    grid: { grid_style: 'style_8' },
    navigation: { nav_style: 'uc_minimal' },
    area_summary: { style_preset: 'compact_controls', accent_color: 'var(--primary-text-color)' },
    auto_entity_list: { row_style: 'slim' },
    unifi: { rack_style: 'blueprint' },
    activity_feed: { feed_card_style: 'outlined' },
    tabs: { style: 'simple' },
  },
};

// Material Design 3 elevation level 1 (elevated card): key + ambient shadow.
const MD3_ELEVATION_1 = '0 1px 2px 0 rgba(0, 0, 0, 0.3), 0 1px 3px 1px rgba(0, 0, 0, 0.15)';
// Material 3 baseline scheme (light), as on m3.material.io.
const M3_PRIMARY = '#6750a4'; // white on it 6.4:1
const M3_ON_PRIMARY = '#ffffff';
const M3_PRIMARY_CONTAINER = '#eaddff';
const M3_SECONDARY_CONTAINER = '#e8def8';
const M3_TERTIARY_CONTAINER = '#ffd8e4';
const M3_SURFACE = '#fef7ff';
const M3_SURFACE_CONTAINER_LOW = '#f7f2fa'; // elevated cards
const M3_SURFACE_CONTAINER = '#f3edf7';
const M3_SURFACE_CONTAINER_HIGH = '#ece6f0'; // nested panes
const M3_ON_SURFACE = '#1d1b20'; // 15.6:1 on container-low
const M3_ON_SURFACE_VARIANT = '#49454f'; // 8.3:1 on container-low
const M3_OUTLINE_VARIANT = '#cac4d0';
// Material 3 baseline scheme (dark).
const M3_DARK_PRIMARY = '#d0bcff'; // on-primary on it 8.4:1
const M3_DARK_ON_PRIMARY = '#381e72';
const M3_DARK_PRIMARY_CONTAINER = '#4f378b';
const M3_DARK_SECONDARY_CONTAINER = '#4a4458';
const M3_DARK_TERTIARY_CONTAINER = '#633b48';
const M3_DARK_SURFACE = '#141218';
const M3_DARK_SURFACE_CONTAINER_LOW = '#1d1b20';
const M3_DARK_SURFACE_CONTAINER = '#211f26';
const M3_DARK_SURFACE_CONTAINER_HIGH = '#2b2930';
const M3_DARK_ON_SURFACE = '#e6e0e9'; // 13.4:1 on container-low
const M3_DARK_ON_SURFACE_VARIANT = '#cac4d0'; // 9.6:1 on container-low
const M3_DARK_OUTLINE_VARIANT = '#49454f';
/** M3 key colours at tone 40: room accents that sit in the baseline scheme. */
export const M3_ROOM_PALETTE: readonly string[] = [
  M3_PRIMARY,
  '#7d5260', // tertiary
  '#0061a4', // blue
  '#006a6a', // teal
  '#386a20', // green
  '#7c5800', // amber
  '#b3261e', // error red
  '#625b71', // secondary
];
/**
 * M3 Expressive shape scale (androidx material3 ShapeTokens): extra-large
 * (28dp) for cards, medium (12dp) for a pressed button, full for buttons at
 * rest. Expressive buttons morph from round to square-ish while pressed.
 */
const M3E_CARD_RADIUS = 28;
const M3E_PRESSED_RADIUS = 12;
// The get-started hero, loosely: Expressive shapes in container tones on the
// surface. A primary-container sunny, a tertiary pill and arch, a secondary
// clover, and one bold primary cookie. Cards are opaque, so these live
// between them.
const M3_COOKIE =
  'M 108.5 0.0 L 107.7 6.0 L 105.3 11.9 L 101.8 17.3 L 97.5 22.3 L 93.0 26.8 L 88.7 31.0 L 85.1 35.3 L 82.4 39.7 L 80.6 44.6 L 79.6 50.0 L 78.9 56.0 L 78.2 62.3 L 77.0 68.8 L 75.0 75.0 L 71.9 80.4 L 67.6 84.8 L 62.4 88.0 L 56.4 89.8 L 49.9 90.4 L 43.4 90.1 L 37.0 89.4 L 31.0 88.7 L 25.5 88.5 L 20.4 89.2 L 15.4 90.8 L 10.5 93.4 L 5.4 96.6 L 0.0 100.0 L -5.8 103.1 L -11.9 105.3 L -18.1 106.3 L -24.1 105.8 L -29.9 103.6 L -35.0 100.1 L -39.5 95.4 L -43.4 90.1 L -46.8 84.7 L -50.0 79.6 L -53.3 75.2 L -57.0 71.5 L -61.4 68.7 L -66.5 66.5 L -72.1 64.5 L -78.2 62.3 L -84.2 59.7 L -89.8 56.4 L -94.4 52.2 L -97.8 47.1 L -99.6 41.3 L -100.1 35.0 L -99.2 28.6 L -97.5 22.3 L -95.4 16.2 L -93.4 10.5 L -92.0 5.2 L -91.5 0.0 L -92.0 -5.2 L -93.4 -10.5 L -95.4 -16.2 L -97.5 -22.3 L -99.2 -28.6 L -100.1 -35.0 L -99.6 -41.3 L -97.8 -47.1 L -94.4 -52.2 L -89.8 -56.4 L -84.2 -59.7 L -78.2 -62.3 L -72.1 -64.5 L -66.5 -66.5 L -61.4 -68.7 L -57.0 -71.5 L -53.3 -75.2 L -50.0 -79.6 L -46.8 -84.7 L -43.4 -90.1 L -39.5 -95.4 L -35.0 -100.1 L -29.9 -103.6 L -24.1 -105.8 L -18.1 -106.3 L -11.9 -105.3 L -5.8 -103.1 L -0.0 -100.0 L 5.4 -96.6 L 10.5 -93.4 L 15.4 -90.8 L 20.4 -89.2 L 25.5 -88.5 L 31.0 -88.7 L 37.0 -89.4 L 43.4 -90.1 L 49.9 -90.4 L 56.4 -89.8 L 62.4 -88.0 L 67.6 -84.8 L 71.9 -80.4 L 75.0 -75.0 L 77.0 -68.8 L 78.2 -62.3 L 78.9 -56.0 L 79.6 -50.0 L 80.6 -44.6 L 82.4 -39.7 L 85.1 -35.3 L 88.7 -31.0 L 93.0 -26.8 L 97.5 -22.3 L 101.8 -17.3 L 105.3 -11.9 L 107.7 -6.0 Z';
/** The Expressive "sunny" shape: a circle with eight soft scallops. */
const M3_SUNNY = (() => {
  const pts: string[] = [];
  for (let i = 0; i < 96; i++) {
    const a = (Math.PI * 2 * i) / 96;
    const r = 100 + 10 * Math.cos(8 * a);
    pts.push(`${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`);
  }
  return `M ${pts.join(' L ')} Z`;
})();
interface M3Tones {
  primary: string;
  primaryContainer: string;
  secondaryContainer: string;
  tertiaryContainer: string;
}
const m3Shapes = (c: M3Tones): string =>
  svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice">
  <path d="${M3_SUNNY}" fill="${c.primaryContainer}" transform="translate(860 120) scale(2.5)"/>
  <rect x="-80" y="720" width="540" height="210" rx="105" fill="${c.tertiaryContainer}" transform="rotate(-18 190 825)"/>
  <g fill="${c.secondaryContainer}" transform="translate(170 400)">
    <circle cx="-58" cy="-58" r="88"/><circle cx="58" cy="-58" r="88"/><circle cx="-58" cy="58" r="88"/><circle cx="58" cy="58" r="88"/>
  </g>
  <path d="${M3_COOKIE}" fill="${c.primary}" transform="translate(760 790) scale(1.15)"/>
  <path d="M 500 500 m -70 0 a 70 70 0 0 1 140 0 v 90 h -140 z" fill="${c.tertiaryContainer}" transform="rotate(12 500 545)"/>
</svg>`);
const M3_SHAPES = m3Shapes({
  primary: M3_PRIMARY,
  primaryContainer: M3_PRIMARY_CONTAINER,
  secondaryContainer: M3_SECONDARY_CONTAINER,
  tertiaryContainer: M3_TERTIARY_CONTAINER,
});
const M3_SHAPES_DARK = m3Shapes({
  primary: M3_DARK_PRIMARY_CONTAINER,
  primaryContainer: M3_DARK_SURFACE_CONTAINER_HIGH,
  secondaryContainer: M3_DARK_SECONDARY_CONTAINER,
  tertiaryContainer: M3_DARK_TERTIARY_CONTAINER,
});

interface M3ModeColors {
  card: string;
  container: string;
  high: string;
}
const m3Css = (c: M3ModeColors): string =>
  `
.card-container {
  --secondary-background-color: ${c.high};
  --primary-background-color: ${c.container};
  --input-fill-color: ${c.high};
  --mdc-select-fill-color: ${c.high};
  --mdc-text-field-fill-color: ${c.high};
  --mdc-theme-surface: ${c.card};
  /* Expressive buttons: full round at rest, medium corners while pressed. */
  --uc-button-radius: ${M3E_CARD_RADIUS}px;
  /* Emphasized label-large (M3 Expressive type scale): bold actions. */
  --uc-button-weight: 700;
  --uc-m3e-spring-fast: ${M3E_SPRING_FAST};
  /* Background, corners and elevation come from the theme's card chrome,
     so a colour set in the card's appearance settings still wins. */
  /* MD3 body-medium tracking. */
  letter-spacing: 0.25px;
}
/* Nested surfaces read as surface-container-high. */
[style*="--uc-design-surface"] {
  background-color: ${c.high};
  background-image: none;
  border: none;
  box-shadow: none;
}
/* Shape morph on press, on the fast spatial spring. */
.card-container .ultra-button {
  transition-property: border-radius, transform, box-shadow, filter !important;
  transition-duration: ${M3E_SPRING_FAST_MS}ms !important;
  transition-timing-function: var(--uc-m3e-spring-fast) !important;
}
.card-container .ultra-button:active {
  --uc-button-radius: ${M3E_PRESSED_RADIUS}px;
}
.card-container .spinbox-button {
  transition: border-radius ${M3E_SPRING_FAST_MS}ms var(--uc-m3e-spring-fast), transform ${M3E_SPRING_FAST_MS}ms var(--uc-m3e-spring-fast), background-color 150ms linear !important;
}
.card-container .spinbox-button:active {
  border-radius: ${M3E_PRESSED_RADIUS}px !important;
}
`.trim();

/**
 * Material 3 Expressive (I/O 2025), built on the M3 baseline scheme with a
 * matching dark scheme: tonal surfaces (no outlines), 28dp extra-large card
 * corners, pill buttons that morph to 12dp corners while pressed, motion on
 * the Expressive springs, Google Sans Flex, and the Expressive shape library
 * (sunny, cookie, clover, pill, arch) on the page. Tokens from androidx
 * material3 (ShapeTokens, ExpressiveMotionTokens, ColorLight/DarkTokens).
 */
export const MATERIAL_THEME: UcThemeDefinition = {
  id: 'material',
  name: 'Material',
  version: 3,
  author: 'Ultra Card',
  description:
    'Material 3 Expressive: tonal surfaces in light and dark, the M3 purple, rounder 28dp cards, pill buttons that change shape when pressed, springy motion, Google Sans, and expressive shapes on the page.',
  icon: 'mdi:material-design',
  source: 'builtin',
  tokens: {
    surface: 'flat',
    radius: M3E_CARD_RADIUS,
    radius_sm: 16,
    border_width: 0,
    border_color: 'transparent',
    shadow: MD3_ELEVATION_1,
    page_background: `${M3_SHAPES} center / cover no-repeat fixed, ${M3_SURFACE}`,
    // MD3 groups content with tonal surfaces, not outlines.
    pane_background: M3_SURFACE_CONTAINER_HIGH,
    pane_border: 'none',
    pane_shadow: 'none',
    density: 'regular',
    font_family:
      '"Google Sans Flex", "Google Sans Text", "Google Sans", Roboto, "Roboto Flex", system-ui, sans-serif',
    palette: {
      primary: M3_PRIMARY,
      on_primary: M3_ON_PRIMARY,
      accent: M3_PRIMARY,
      card_bg: M3_SURFACE_CONTAINER_LOW,
      text: M3_ON_SURFACE,
      text_secondary: M3_ON_SURFACE_VARIANT,
      divider: M3_OUTLINE_VARIANT,
    },
  },
  card: {
    card_background: M3_SURFACE_CONTAINER_LOW,
    card_border_radius: M3E_CARD_RADIUS,
    card_border_color: 'transparent',
    card_border_width: 0,
    card_padding: 16,
    card_shadow_enabled: true,
    card_shadow_color: 'rgba(0, 0, 0, 0.3)',
    card_shadow_horizontal: 0,
    card_shadow_vertical: 1,
    card_shadow_blur: 2,
    card_shadow_spread: 0,
  },
  modules: {
    button: { style: 'flat' },
    bar: { bar_style: 'flat' },
    slider_control: { slider_style: 'flat' },
    spinbox: { button_style: 'flat', button_shape: 'circle' },
    popup: { trigger_button_style: 'flat' },
    grid: { grid_style: 'style_14' },
    navigation: { nav_style: 'uc_material' },
    area_summary: { style_preset: 'iconic_soft', tile_border_radius: 20 },
    auto_entity_list: { row_style: 'detailed' },
    unifi: { rack_style: 'light' },
    activity_feed: { feed_card_style: 'elevated' },
    tabs: { style: 'simple' },
  },
  css: m3Css({
    card: M3_SURFACE_CONTAINER_LOW,
    container: M3_SURFACE_CONTAINER,
    high: M3_SURFACE_CONTAINER_HIGH,
  }),
  dark: {
    tokens: {
      page_background: `${M3_SHAPES_DARK} center / cover no-repeat fixed, ${M3_DARK_SURFACE}`,
      pane_background: M3_DARK_SURFACE_CONTAINER_HIGH,
      palette: {
        primary: M3_DARK_PRIMARY,
        on_primary: M3_DARK_ON_PRIMARY,
        accent: M3_DARK_PRIMARY,
        card_bg: M3_DARK_SURFACE_CONTAINER_LOW,
        text: M3_DARK_ON_SURFACE,
        text_secondary: M3_DARK_ON_SURFACE_VARIANT,
        divider: M3_DARK_OUTLINE_VARIANT,
      },
    },
    card: { card_background: M3_DARK_SURFACE_CONTAINER_LOW },
    css: m3Css({
      card: M3_DARK_SURFACE_CONTAINER_LOW,
      container: M3_DARK_SURFACE_CONTAINER,
      high: M3_DARK_SURFACE_CONTAINER_HIGH,
    }),
  },
};

// Fluent 2 (Microsoft), web tokens from microsoft/fluentui packages/tokens:
// alias light/dark colours, the web brand ramp, borderRadius, durations,
// curves, fontFamilies and shadow4.
const FL_BRAND = '#0f6cbd'; // brand 80, colorBrandBackground; white on it 5.2:1
const FL_BRAND_DARK = '#479ef5'; // brand 100, colorBrandForeground1 (dark)
const FL_ON_BRAND_DARK = '#061724'; // brand 10 on brand 100: 7.4:1
const FL_BG1 = '#ffffff'; // colorNeutralBackground1
const FL_BG3 = '#f5f5f5'; // colorNeutralBackground3
const FL_FG1 = '#242424'; // colorNeutralForeground1
const FL_FG3 = '#616161'; // colorNeutralForeground3
const FL_STROKE2 = '#e0e0e0'; // colorNeutralStroke2
const FL_DARK_BG1 = '#292929';
const FL_DARK_BG2 = '#1f1f1f';
const FL_DARK_BG3 = '#141414';
const FL_DARK_FG1 = '#ffffff';
const FL_DARK_FG3 = '#adadad';
const FL_DARK_STROKE2 = '#525252';
const FL_SHADOW4 = '0 0 2px rgba(0, 0, 0, 0.12), 0 2px 4px rgba(0, 0, 0, 0.14)';
const FL_SHADOW4_DARK = '0 0 2px rgba(0, 0, 0, 0.24), 0 2px 4px rgba(0, 0, 0, 0.28)';
const FL_SHADOW8 = '0 0 2px rgba(0, 0, 0, 0.12), 0 4px 8px rgba(0, 0, 0, 0.14)';
const FL_SHADOW8_DARK = '0 0 2px rgba(0, 0, 0, 0.24), 0 4px 8px rgba(0, 0, 0, 0.28)';
/** borderRadiusXLarge for layers (cards), borderRadiusMedium for controls. */
const FL_CARD_RADIUS = 8;
const FL_CONTROL_RADIUS = 4;
/** durationFaster + curveEasyEase: Fluent's hover and press feedback. */
const FL_MOTION = '100ms cubic-bezier(0.33, 0, 0.67, 1)';
// A soft brand bloom on the base layer, like the Windows 11 backdrop behind
// Mica: depth from light and colour, not pattern.
const flBloom = (base: string, a: string, b: string): string =>
  `radial-gradient(1200px 800px at 0% 0%, ${a}, transparent 60%), radial-gradient(1000px 700px at 100% 100%, ${b}, transparent 60%), ${base}`;

interface FluentModeColors {
  card: string;
  layer: string;
  shadow8: string;
  focus: string;
}
const fluentCss = (c: FluentModeColors): string =>
  `
.card-container {
  --secondary-background-color: ${c.layer};
  --primary-background-color: ${c.layer};
  --input-fill-color: ${c.layer};
  --mdc-select-fill-color: ${c.layer};
  --mdc-text-field-fill-color: ${c.layer};
  --mdc-theme-surface: ${c.card};
  /* Fluent controls: 4px corners and semibold labels. */
  --uc-button-radius: ${FL_CONTROL_RADIUS}px;
  --uc-button-weight: 600;
}
/* Nested surfaces are a lower layer: no stroke, no shadow. */
[style*="--uc-design-surface"] {
  background-color: ${c.layer};
  background-image: none;
  border: none;
  box-shadow: none;
}
/* Elevation rises from shadow4 to shadow8 on hover; a press settles back. */
.card-container .ultra-button {
  transition-property: transform, box-shadow, filter !important;
  transition-duration: 100ms !important;
  transition-timing-function: cubic-bezier(0.33, 0, 0.67, 1) !important;
}
.card-container .ultra-button:hover {
  box-shadow: ${c.shadow8};
}
.card-container .ultra-button:active {
  box-shadow: none;
  filter: brightness(0.92);
}
.card-container .spinbox-button {
  transition: transform ${FL_MOTION}, filter ${FL_MOTION} !important;
}
.card-container .spinbox-button:active {
  filter: brightness(0.92);
}
/* Fluent focus indicator: a 2px stroke in the foreground colour. */
.card-container :focus-visible {
  outline: 2px solid ${c.focus};
  outline-offset: 1px;
}
`.trim();

/**
 * Fluent 2 (Microsoft's design system), built on the web tokens with the
 * matching dark scheme: white layers on a neutral base with a soft brand
 * bloom, 8px layer corners and 4px controls, shadow4 elevation, the
 * Communication Blue brand ramp, Segoe UI Variable, quick eased motion and
 * Fluent's 2px focus stroke.
 */
export const FLUENT_THEME: UcThemeDefinition = {
  id: 'fluent',
  name: 'Fluent',
  version: 1,
  author: 'Ultra Card',
  description:
    'Fluent 2: calm layered surfaces in light and dark, Fluent blue, 8px cards with soft depth, 4px controls with semibold labels, Segoe UI, quick eased motion and clear focus outlines.',
  icon: 'mdi:layers-outline',
  source: 'builtin',
  tokens: {
    surface: 'flat',
    radius: FL_CARD_RADIUS,
    radius_sm: FL_CONTROL_RADIUS,
    border_width: 0,
    border_color: 'transparent',
    shadow: FL_SHADOW4,
    page_background: flBloom(FL_BG3, 'rgba(15, 108, 189, 0.10)', 'rgba(71, 158, 245, 0.10)'),
    pane_background: FL_BG3,
    pane_border: 'none',
    pane_shadow: 'none',
    density: 'regular',
    font_family:
      '"Segoe UI Variable Text", "Segoe UI Variable", "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, "Helvetica Neue", sans-serif',
    palette: {
      primary: FL_BRAND,
      on_primary: FL_BG1,
      accent: FL_BRAND,
      card_bg: FL_BG1,
      text: FL_FG1,
      text_secondary: FL_FG3,
      divider: FL_STROKE2,
    },
  },
  card: {
    card_background: FL_BG1,
    card_border_radius: FL_CARD_RADIUS,
    card_border_color: 'transparent',
    card_border_width: 0,
    card_padding: 16,
    card_shadow_enabled: true,
    card_shadow_color: 'rgba(0, 0, 0, 0.14)',
    card_shadow_horizontal: 0,
    card_shadow_vertical: 2,
    card_shadow_blur: 4,
    card_shadow_spread: 0,
  },
  modules: {
    button: { style: 'flat' },
    bar: { bar_style: 'flat' },
    slider_control: { slider_style: 'flat' },
    spinbox: { button_style: 'flat', button_shape: 'rounded' },
    popup: { trigger_button_style: 'flat' },
    grid: { grid_style: 'style_14' },
    navigation: { nav_style: 'uc_docked' },
    area_summary: { style_preset: 'iconic_soft', tile_border_radius: FL_CARD_RADIUS },
    auto_entity_list: { row_style: 'card' },
    unifi: { rack_style: 'light' },
    activity_feed: { feed_card_style: 'elevated' },
    tabs: { style: 'simple' },
  },
  css: fluentCss({ card: FL_BG1, layer: FL_BG3, shadow8: FL_SHADOW8, focus: FL_FG1 }),
  dark: {
    tokens: {
      shadow: FL_SHADOW4_DARK,
      page_background: flBloom(FL_DARK_BG3, 'rgba(71, 158, 245, 0.10)', 'rgba(15, 108, 189, 0.12)'),
      pane_background: FL_DARK_BG2,
      palette: {
        primary: FL_BRAND_DARK,
        on_primary: FL_ON_BRAND_DARK,
        accent: FL_BRAND_DARK,
        card_bg: FL_DARK_BG1,
        text: FL_DARK_FG1,
        text_secondary: FL_DARK_FG3,
        divider: FL_DARK_STROKE2,
      },
    },
    card: { card_background: FL_DARK_BG1, card_shadow_color: 'rgba(0, 0, 0, 0.28)' },
    css: fluentCss({
      card: FL_DARK_BG1,
      layer: FL_DARK_BG2,
      shadow8: FL_SHADOW8_DARK,
      focus: FL_DARK_FG1,
    }),
  },
};

// Doom: an original citadel look. Stone and iron lit by emerald and amber
// stained glass, art deco lines, green fog. Drawn from scratch; no film
// artwork, logos or glyphs.
interface DoomColors {
  primary: string;
  onPrimary: string;
  gold: string;
  corner: string;
  iron: string;
  pane: string;
  text: string;
  textSoft: string;
  line: string;
  paneLine: string;
  paneLip: string;
  edge: string;
  glow: string;
  glowColor: string;
  page: string;
}

/** A stone hall lit by stained glass: the page behind the cards (night and day). */
const DOOM_HALL = `url("${DOOM_HALL_PHOTO}")`;
const DOOM_HALL_DAY = `url("${DOOM_HALL_DAY_PHOTO}")`;
/**
 * Film grain over the photo: a fine speckle of light and dark that breaks up
 * the soft gradients, so wide screens don't show banding (Wayne, Dec 13 2026).
 */
const DOOM_GRAIN = `${svgDataUrl(`
<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'>
  <filter id='n' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'>
    <feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' seed='4' stitchTiles='stitch'/>
    <feColorMatrix type='matrix' values='1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 1'/>
  </filter>
  <rect width='100%' height='100%' filter='url(#n)' opacity='0.07'/>
</svg>`)} 0 0 / 180px 180px repeat fixed`;

const DOOM_DARK: DoomColors = {
  primary: '#1fd38a', // on the iron card 9.6:1
  onPrimary: '#03140b',
  gold: '#d9a93a',
  corner: '#d9a93a',
  iron: '#0c120f',
  pane: '#111a15',
  text: '#e4ede6',
  textSoft: '#9fb5a8',
  line: 'rgba(31, 211, 138, 0.28)',
  paneLine: 'rgba(31, 211, 138, 0.18)',
  paneLip: 'rgba(217, 169, 58, 0.10)',
  edge: 'rgba(31, 211, 138, 0.07)',
  glow: '0 0 0 1px rgba(217, 169, 58, 0.12), 0 0 28px rgba(31, 211, 138, 0.14), 0 14px 34px rgba(0, 0, 0, 0.6)',
  glowColor: 'rgba(31, 211, 138, 0.16)',
  page: `${DOOM_GRAIN}, linear-gradient(rgba(2, 4, 3, 0.25), rgba(2, 4, 3, 0.25)) fixed, ${DOOM_HALL} center / cover no-repeat fixed, #030504`,
};

/** Daylight: pale limestone cards, deep emerald controls, dark iron type. */
const DOOM_LIGHT: DoomColors = {
  primary: '#0b6b40', // white on it 6.9:1, on the limestone card 6.1:1
  onPrimary: '#ffffff',
  gold: '#7d5c10',
  corner: '#b8892a',
  iron: '#f4f0e6',
  pane: '#e9e3d4',
  text: '#18201b',
  textSoft: '#45524a',
  line: 'rgba(11, 107, 64, 0.32)',
  paneLine: 'rgba(11, 107, 64, 0.2)',
  paneLip: 'rgba(255, 255, 255, 0.7)',
  edge: 'rgba(184, 137, 42, 0.10)',
  glow: '0 0 0 1px rgba(184, 137, 42, 0.18), 0 10px 28px rgba(40, 32, 12, 0.22)',
  glowColor: 'rgba(40, 32, 12, 0.18)',
  page: `${DOOM_GRAIN}, linear-gradient(rgba(250, 246, 236, 0.18), rgba(250, 246, 236, 0.18)) fixed, ${DOOM_HALL_DAY} center / cover no-repeat fixed, #e9e3d4`,
};

/** Gold deco corner brackets plus a faint lit edge along the top of the card. */
const DOOM_CORNERS = [
  'left 6px top 6px',
  'right 6px top 6px',
  'left 6px bottom 6px',
  'right 6px bottom 6px',
];
const doomCardLayers = (c: DoomColors) => [
  ...DOOM_CORNERS.flatMap(pos => [
    { img: `linear-gradient(${c.corner}, ${c.corner})`, pos, size: '14px 2px' },
    { img: `linear-gradient(${c.corner}, ${c.corner})`, pos, size: '2px 14px' },
  ]),
  {
    img: `linear-gradient(180deg, ${c.edge}, transparent 38%)`,
    pos: '0 0',
    size: '100% 100%',
  },
];

const doomTheme = (c: DoomColors): UcThemeDefinition => {
  const layers = doomCardLayers(c);
  return {
    id: 'doom',
    name: 'Doom',
    version: 3,
    author: 'Ultra Card',
    description:
      'A citadel: gold deco corners and an emerald edge on every card, a stained-glass stone hall behind them, emerald controls and gold accents. Sunlit limestone in light mode, iron by night in dark mode.',
    icon: 'mdi:shield-crown-outline',
    source: 'builtin',
    tokens: {
      surface: 'flat',
      radius: 4,
      radius_sm: 2,
      border_width: 1,
      border_color: c.line,
      shadow: c.glow,
      page_background: c.page,
      pane_background: c.pane,
      pane_border: `1px solid ${c.paneLine}`,
      pane_shadow: `inset 0 1px 0 ${c.paneLip}`,
      density: 'regular',
      font_family:
        '"Josefin Sans", "Futura", "Century Gothic", "Avenir Next", "Trebuchet MS", system-ui, sans-serif',
      palette: {
        primary: c.primary,
        on_primary: c.onPrimary,
        accent: c.gold,
        card_bg: c.iron,
        text: c.text,
        text_secondary: c.textSoft,
        divider: c.line,
      },
    },
    card: {
      card_background: c.iron,
      card_border_radius: 4,
      card_border_color: c.line,
      card_border_width: 1,
      card_padding: 18,
      card_shadow_enabled: true,
      card_shadow_color: c.glowColor,
      card_shadow_horizontal: 0,
      card_shadow_vertical: 0,
      card_shadow_blur: 28,
      card_shadow_spread: 0,
    },
    modules: {
      button: { style: 'neon-glow' },
      bar: { bar_style: 'neon-glow' },
      slider_control: { slider_style: 'neon-glow' },
      spinbox: { button_style: 'outline', button_shape: 'square' },
      popup: { trigger_button_style: 'neon-glow' },
      grid: { grid_style: 'style_8' },
      navigation: { nav_style: 'uc_minimal' },
      area_summary: { style_preset: 'graph_glow', accent_color: c.primary, tile_border_radius: 4 },
      auto_entity_list: { row_style: 'card' },
      unifi: { rack_style: 'dark' },
      activity_feed: { feed_card_style: 'outlined' },
      tabs: { style: 'simple_2' },
    },
    css: `
.card-container {
  --secondary-background-color: ${c.pane};
  --primary-background-color: ${c.pane};
  --input-fill-color: ${c.pane};
  --mdc-select-fill-color: ${c.pane};
  --mdc-text-field-fill-color: ${c.pane};
  --mdc-theme-surface: ${c.iron};
  --uc-button-radius: 2px;
  --uc-button-weight: 700;
  letter-spacing: 0.03em;
}
[style*="--uc-design-surface"] {
  background-color: ${c.pane};
  background-image: none;
  border: 1px solid ${c.paneLine};
  box-shadow: inset 0 1px 0 ${c.paneLip};
}
/* Gold corners and a lit top edge laid over the card colour, so a colour
   from the Design tab still shows through. A card background image or a
   transparent card replaces them. */
.card-container:not([style*="background-image"]):not([style*="transparent"]) {
  background-image: ${layers.map(l => l.img).join(', ')} !important;
  background-position: ${layers.map(l => l.pos).join(', ')} !important;
  background-size: ${layers.map(l => l.size).join(', ')} !important;
  background-repeat: no-repeat !important;
}
.card-container .ultra-button {
  text-transform: uppercase;
  letter-spacing: 0.12em;
}
`.trim(),
  };
};

/**
 * Doom: an original citadel look (no film artwork, logos or glyphs). Gold deco
 * corner brackets and an emerald edge on every card, a photographed-style
 * stained-glass stone hall behind them. Light mode is the hall by day with
 * limestone cards; dark mode is iron by night. Colours follow the Design tab.
 */
export const DOOM_THEME: UcThemeDefinition = lightDark(doomTheme(DOOM_LIGHT), doomTheme(DOOM_DARK));

const PHOSPHOR = '#33ff66';
const PHOSPHOR_DIM = 'rgba(51, 255, 102, 0.6)';
const PHOSPHOR_LINE = 'rgba(51, 255, 102, 0.35)';

/**
 * Green phosphor CRT. Square corners, hairline borders, monospace type, a
 * soft glow, and a colour filter that tints everything on the card green,
 * so icons, images and modules with their own colours all read as one
 * terminal. Popups portal out of the card and stay in colour.
 */
const GREEN_TERMINAL_DARK: UcThemeDefinition = {
  id: 'green_terminal',
  name: 'Green Terminal',
  version: 1,
  author: 'Ultra Card',
  description:
    'Green phosphor on black. Monospace type, square corners, hairline borders and a glow. Everything on the card is tinted green.',
  icon: 'mdi:console',
  source: 'builtin',
  tokens: {
    surface: 'outline',
    radius: 0,
    radius_sm: 0,
    border_width: 1,
    border_color: PHOSPHOR_LINE,
    shadow: `0 0 14px rgba(51, 255, 102, 0.18)`,
    page_background: '#020503',
    accent: PHOSPHOR,
    density: 'compact',
    font_family:
      "'JetBrains Mono', 'Fira Code', 'SF Mono', Menlo, Consolas, 'Courier New', monospace",
    palette: {
      primary: PHOSPHOR,
      accent: PHOSPHOR,
      card_bg: '#050a06',
      text: PHOSPHOR,
      text_secondary: PHOSPHOR_DIM,
      divider: PHOSPHOR_LINE,
    },
    // grey → sepia → rotate the warm tone onto green → boost. Black stays black.
    color_filter: 'grayscale(1) sepia(1) hue-rotate(80deg) saturate(2.5) brightness(1.05)',
  },
  card: {
    card_background: '#050a06',
    card_border_radius: 0,
    card_border_color: PHOSPHOR_LINE,
    card_border_width: 1,
    card_padding: 14,
    card_shadow_enabled: true,
    card_shadow_color: 'rgba(51, 255, 102, 0.18)',
    card_shadow_horizontal: 0,
    card_shadow_vertical: 0,
    card_shadow_blur: 14,
    card_shadow_spread: 0,
  },
  modules: {
    button: { style: 'outline' },
    bar: { bar_style: 'outline' },
    slider_control: { slider_style: 'outline' },
    spinbox: { button_style: 'outline', button_shape: 'square' },
    popup: { trigger_button_style: 'outline' },
    grid: { grid_style: 'style_8' },
    navigation: { nav_style: 'uc_minimal' },
    area_summary: {
      style_preset: 'compact_controls',
      accent_color: PHOSPHOR,
      tile_border_radius: 0,
    },
    auto_entity_list: { row_style: 'slim' },
    unifi: { rack_style: 'blueprint' },
    activity_feed: { feed_card_style: 'outlined' },
    tabs: { style: 'simple' },
  },
  css: `
.card-container {
  text-shadow: 0 0 6px rgba(51, 255, 102, 0.45);
  letter-spacing: 0.02em;
}
`.trim(),
};
/** Green Terminal in light mode: plain pale green paper, dark green ink (no stripes: Wayne, Dec 13 2026). */
const GREENBAR_INK = '#0d4a1f'; // 9.1:1 on the paper
const GREENBAR_LINE = 'rgba(13, 74, 31, 0.35)';
const GREEN_TERMINAL_LIGHT: UcThemeDefinition = {
  ...GREEN_TERMINAL_DARK,
  tokens: {
    ...GREEN_TERMINAL_DARK.tokens,
    border_color: GREENBAR_LINE,
    shadow: '0 1px 3px rgba(13, 40, 20, 0.14)',
    page_background: '#dde8d8',
    accent: '#0d6b2b',
    palette: {
      primary: '#0d6b2b', // white on it 6.9:1
      on_primary: '#ffffff',
      accent: '#0d6b2b',
      card_bg: '#eef5ea',
      text: GREENBAR_INK,
      text_secondary: '#2d5f39', // 6.6:1
      divider: GREENBAR_LINE,
    },
    // Same green cast, but paper stays paper.
    color_filter: 'grayscale(1) sepia(1) hue-rotate(80deg) saturate(1.8) brightness(0.97)',
  },
  card: {
    ...GREEN_TERMINAL_DARK.card,
    card_background: '#eef5ea',
    card_border_color: GREENBAR_LINE,
    card_shadow_color: 'rgba(13, 40, 20, 0.14)',
    card_shadow_vertical: 1,
    card_shadow_blur: 3,
  },
  css: `
.card-container {
  letter-spacing: 0.02em;
}
`.trim(),
};
/** Green phosphor on black in dark mode, pale green paper in light mode. */
export const GREEN_TERMINAL_THEME: UcThemeDefinition = {
  ...lightDark(GREEN_TERMINAL_LIGHT, GREEN_TERMINAL_DARK),
  version: 3,
  description:
    'A terminal: green phosphor on black in dark mode, dark green type on pale green paper in light mode. Monospace type, square corners, hairline borders. Everything on the card is tinted green.',
};

// Liquid Glass (iOS 26). The wallpaper is in the spirit of Apple's: a pale
// sky that drifts from cornflower into lavender and pink, with a few huge
// glass lenses drawn by their rims and a soft specular. Type is dark ink,
// as in iOS light mode; the glass itself stays white and clear.
const LG_INK = '#10224d';
const LG_INK_SOFT = 'rgba(16, 34, 77, 0.7)';
const LG_TINT = 'rgba(255, 255, 255, 0.62)';
const LG_PRIMARY = '#1b5fd6'; // white on it 5.7:1
const LG_ACCENT = '#3d8bff';
const LG_SHADOW_TINT = '30, 60, 140';
// Three lenses, laid out for a portrait screen and stretched to whatever
// the screen is (rims keep their width): a great circle whose lower arc
// crosses the top third, a wide lens across the middle, and a tall rounded
// slab filling the lower half. Each is a faint white fill, a crisp rim, a
// darker refraction line inside the lower edge and a blurred specular along
// the top. `fixed` pins the wallpaper to the viewport, so long dashboards
// scroll over it instead of stretching it.
const LG_LENSES = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" preserveAspectRatio="none">
  <defs>
    <linearGradient id="fa" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.3"/>
      <stop offset="0.45" stop-color="#fff" stop-opacity="0.08"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0.2"/>
    </linearGradient>
    <linearGradient id="fb" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.38"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0.08"/>
    </linearGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.95"/>
      <stop offset="0.6" stop-color="#fff" stop-opacity="0.5"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0.85"/>
    </linearGradient>
    <filter id="s" x="-20%" y="-300%" width="140%" height="700%"><feGaussianBlur stdDeviation="6"/></filter>
    <filter id="r" x="-10%" y="-100%" width="120%" height="300%"><feGaussianBlur stdDeviation="5"/></filter>
    <clipPath id="ca"><rect x="20" y="380" width="960" height="580" rx="330"/></clipPath>
    <clipPath id="cb"><ellipse cx="500" cy="420" rx="520" ry="110"/></clipPath>
    <clipPath id="cc"><circle cx="500" cy="-300" r="730"/></clipPath>
  </defs>
  <circle cx="500" cy="-300" r="730" fill="#fff" fill-opacity="0.12" stroke="#fff" stroke-opacity="0.65" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
  <path d="M 40 300 Q 500 480 960 300" fill="none" stroke="#3f6fe0" stroke-opacity="0.3" stroke-width="9" filter="url(#r)" clip-path="url(#cc)"/>
  <rect x="20" y="380" width="960" height="580" rx="330" fill="url(#fa)" stroke="url(#rim)" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
  <path d="M 60 930 Q 500 1000 940 930" fill="none" stroke="#3f6fe0" stroke-opacity="0.35" stroke-width="10" filter="url(#r)" clip-path="url(#ca)"/>
  <path d="M 250 386 Q 500 374 750 386" fill="none" stroke="#fff" stroke-opacity="0.95" stroke-width="5" filter="url(#s)" clip-path="url(#ca)"/>
  <ellipse cx="500" cy="420" rx="520" ry="110" fill="url(#fb)" stroke="url(#rim)" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
  <path d="M 20 440 Q 500 560 980 440" fill="none" stroke="#3f6fe0" stroke-opacity="0.4" stroke-width="9" filter="url(#r)" clip-path="url(#cb)"/>
  <path d="M 120 340 Q 500 296 880 340" fill="none" stroke="#fff" stroke-opacity="0.95" stroke-width="5" filter="url(#s)" clip-path="url(#cb)"/>
</svg>`);
/** The wallpaper without `fixed`, for previews inside a box. */
export const LG_WALLPAPER_BOX = (dark = false) =>
  (dark ? LG_WALLPAPER_DARK : LG_WALLPAPER).replace(/ fixed/g, '');
const LG_WALLPAPER = [
  `${LG_LENSES} center / 100% 100% no-repeat fixed`,
  'radial-gradient(60% 28% at 50% 100%, rgba(150, 225, 245, 0.55) 0%, rgba(150, 225, 245, 0) 70%) fixed',
  'radial-gradient(70% 32% at 50% 80%, rgba(242, 200, 230, 0.8) 0%, rgba(242, 200, 230, 0) 70%) fixed',
  'linear-gradient(180deg, #5e9bf3 0%, #86b5ff 28%, #b3c6fb 52%, #d6c8f2 74%, #e8cfe9 100%) fixed',
].join(', ');
// The specular: a rim light whose intensity follows the angle between the
// edge normal and a fixed light (top-left), so it is bright at the corners
// that face the light, nearly clear along the sides.
export const LG_RIM = (() => {
  // The rim follows the shared light (uc-light-source-service): its angle,
  // colour and strength; without the service it is the fixed top-left light.
  const a = (alpha: number) =>
    `rgba(var(--uc-light-rgb, 255, 255, 255), calc(${alpha} * var(--uc-light-intensity, 1)))`;
  return `linear-gradient(var(--uc-light-angle, 135deg), ${a(0.95)} 0%, ${a(0.35)} 18%, ${a(0.08)} 42%, ${a(0.06)} 58%, ${a(0.4)} 84%, ${a(0.85)} 100%)`;
})();
export const LG_RIM_MASK = 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)';
const LG_SHADOW = `0 14px 36px rgba(${LG_SHADOW_TINT}, 0.22), 0 2px 6px rgba(${LG_SHADOW_TINT}, 0.12)`;
const LG_INNER =
  'inset 0 1px 0 rgba(255, 255, 255, 0.5), inset 0 -1px 0 rgba(255, 255, 255, 0.14), inset 0 0 18px rgba(255, 255, 255, 0.05)';
const LG_PANE_SHADOW = `inset 0 1px 0 rgba(255, 255, 255, 0.5), inset 1px 0 0 rgba(255, 255, 255, 0.18), inset 0 -1px 0 rgba(255, 255, 255, 0.1), 0 4px 12px rgba(${LG_SHADOW_TINT}, 0.12)`;

const LG_FILTERS = `<svg xmlns="http://www.w3.org/2000/svg">${lgRefractionFilter('card', 26, 5, 40)}${lgRefractionFilter('pane', 12, 3, 20)}</svg>`;
const LG_REFRACT_CARD = svgFilterUrl(LG_FILTERS, 'card');
const LG_REFRACT_PANE = svgFilterUrl(LG_FILTERS, 'pane');

/** Liquid Glass CSS for one mode: the same glass, tinted and lit for light or dark. */
interface LgModeColors {
  fill: string;
  fillSoft: string;
  cardRgb: string;
  inkRgb: string;
  ink: string;
  tintRgb: string;
  tintAlpha: number;
  /** Readable minimum tint, whatever the global opacity. */
  tintFloor: number;
  halo: string;
  specular: number;
  glow: number;
  wash: [string, string, string];
  shadow: string;
  rim: number;
  pane: string;
  paneGlow: number;
  paneShadow: string;
  hairline: string;
}
const lgCss = (c: LgModeColors): string =>
  `
.card-container {
  position: relative;
  isolation: isolate;
  --secondary-background-color: ${c.fill};
  --primary-background-color: ${c.fillSoft};
  --input-fill-color: ${c.fill};
  --mdc-select-fill-color: ${c.fill};
  --mdc-text-field-fill-color: ${c.fill};
  --rgb-card-background-color: ${c.cardRgb};
  --rgb-primary-text-color: ${c.inkRgb};
  color: ${c.ink};
  background-color: var(--uc-lg-tint, var(--uc-lg-matte-tint, rgba(${c.tintRgb}, max(${c.tintFloor}, calc(${c.tintAlpha} * var(--uc-lg-opacity, ${LG_DEFAULTS.opacity / 100})))))) !important;
  /* A light halo (or shade) behind type so it reads over busy wallpapers too. */
  text-shadow: ${c.halo};
  /* Soft sky wash keeps dark ink readable when the page wallpaper is owned by
     another card (theme galleries). Specular highlights sit on top. */
  background-image:
    radial-gradient(120% 70% at var(--uc-light-x, 8%) var(--uc-light-y, 0%), rgba(var(--uc-light-rgb, 255, 255, 255), calc(${c.specular} * var(--uc-light-intensity, 1))) 0%, rgba(255, 255, 255, 0) 48%),
    radial-gradient(80% 50% at 96% 100%, rgba(255, 255, 255, ${c.glow}) 0%, rgba(255, 255, 255, 0) 55%),
    linear-gradient(165deg, rgba(${c.wash[0]}, var(--uc-lg-opacity, ${LG_DEFAULTS.opacity / 100})) 0%, rgba(${c.wash[1]}, var(--uc-lg-opacity, ${LG_DEFAULTS.opacity / 100})) 48%, rgba(${c.wash[2]}, var(--uc-lg-opacity, ${LG_DEFAULTS.opacity / 100})) 100%) !important;
  /* See-through: a moderate blur keeps the wallpaper's shapes legible through the pane. */
  backdrop-filter: var(--uc-lg-backdrop, blur(var(--uc-lg-blur, ${LG_DEFAULTS.blur}px)) saturate(150%)) !important;
  -webkit-backdrop-filter: var(--uc-lg-backdrop, blur(var(--uc-lg-blur, ${LG_DEFAULTS.blur}px)) saturate(150%)) !important;
  border: none !important;
  box-shadow: ${c.shadow} !important;
}
/* Chromium accepts an SVG filter as backdrop-filter: blur, then bend the
   backdrop at the bezel. Other engines keep the blur above. */
@supports (-webkit-app-region: no-drag) {
  .card-container {
    backdrop-filter: var(--uc-lg-card-filter, blur(var(--uc-lg-blur-extra, 0px)) saturate(150%) var(--uc-lg-refract-card, ${LG_REFRACT_CARD})) !important;
    -webkit-backdrop-filter: var(--uc-lg-card-filter, blur(var(--uc-lg-blur-extra, 0px)) saturate(150%) var(--uc-lg-refract-card, ${LG_REFRACT_CARD})) !important;
  }
  [style*="--uc-design-surface"] {
    backdrop-filter: var(--uc-lg-pane-filter, saturate(130%) var(--uc-lg-refract-pane, ${LG_REFRACT_PANE}));
    -webkit-backdrop-filter: var(--uc-lg-pane-filter, saturate(130%) var(--uc-lg-refract-pane, ${LG_REFRACT_PANE}));
  }
}
/* The refraction rim: a 1.5px ring painted with the lensing gradient,
   masked to the border zone so it is an edge, not a fill. */
.card-container::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
  border-radius: inherit;
  padding: 1.5px;
  pointer-events: none;
  opacity: ${c.rim};
  background: ${LG_RIM};
  -webkit-mask: ${LG_RIM_MASK};
  -webkit-mask-composite: xor;
  mask: ${LG_RIM_MASK};
  mask-composite: exclude;
}
/* Nested surfaces are smaller lenses of the same glass. */
[style*="--uc-design-surface"] {
  background-color: ${c.pane};
  background-image: radial-gradient(120% 80% at 10% 0%, rgba(255, 255, 255, ${c.paneGlow}) 0%, rgba(255, 255, 255, 0) 50%);
  border: none;
  box-shadow: ${c.paneShadow};
  backdrop-filter: var(--uc-lg-backdrop, blur(6px) saturate(130%));
  -webkit-backdrop-filter: var(--uc-lg-backdrop, blur(6px) saturate(130%));
}
/* Hairlines are ink at low opacity, never solid. */
/* Only empty elements are lines: a flip clock's ":" separator is text. */
.card-container hr,
.card-container [class*="divider"]:empty,
.card-container [class*="separator"]:empty {
  border-color: ${c.hairline};
  background-color: ${c.hairline};
}
`.trim();

const LG_LIGHT: LgModeColors = {
  fill: 'rgba(255, 255, 255, 0.1)',
  fillSoft: 'rgba(255, 255, 255, 0.06)',
  cardRgb: '255, 255, 255',
  inkRgb: '16, 34, 77',
  ink: LG_INK,
  tintRgb: '255, 255, 255',
  tintAlpha: 0.62,
  // = the default opacity's tint: lower settings stop thinning the glass here.
  tintFloor: 0.22,
  halo: '0 0 6px rgba(255, 255, 255, 0.45)',
  specular: 0.55,
  glow: 0.28,
  wash: ['212, 230, 250', '232, 221, 245', '243, 213, 232'],
  shadow: `${LG_INNER}, ${LG_SHADOW}`,
  rim: 1,
  pane: 'rgba(255, 255, 255, 0.1)',
  paneGlow: 0.16,
  paneShadow: LG_PANE_SHADOW,
  hairline: 'rgba(16, 34, 77, 0.12)',
};

// Dark mode, as iOS 26 does it: the same clear glass, smoked instead of
// frosted, white type, a softer specular and rim, deeper shadows.
const LG_DARK_INK = '#f4f6ff';
const LG_DARK_PRIMARY = '#2f7bff'; // white on it 4.2:1, Apple's dark-mode blue
const LG_DARK_ACCENT = '#6aa8ff';
const LG_DARK_INNER =
  'inset 0 1px 0 rgba(255, 255, 255, 0.22), inset 0 -1px 0 rgba(255, 255, 255, 0.06), inset 0 0 18px rgba(255, 255, 255, 0.03)';
const LG_DARK_SHADOW = '0 14px 36px rgba(0, 0, 0, 0.45), 0 2px 6px rgba(0, 0, 0, 0.3)';
const LG_DARK_PANE_SHADOW =
  'inset 0 1px 0 rgba(255, 255, 255, 0.18), inset 1px 0 0 rgba(255, 255, 255, 0.06), inset 0 -1px 0 rgba(255, 255, 255, 0.04), 0 4px 12px rgba(0, 0, 0, 0.3)';
const LG_DARK: LgModeColors = {
  fill: 'rgba(255, 255, 255, 0.08)',
  fillSoft: 'rgba(0, 0, 0, 0.14)',
  cardRgb: '28, 30, 40',
  inkRgb: '244, 246, 255',
  ink: LG_DARK_INK,
  tintRgb: '18, 20, 28',
  tintAlpha: 0.9,
  tintFloor: 0.25,
  halo: '0 1px 6px rgba(0, 0, 0, 0.45)',
  specular: 0.22,
  glow: 0.08,
  wash: ['34, 44, 72', '42, 36, 66', '54, 34, 58'],
  shadow: `${LG_DARK_INNER}, ${LG_DARK_SHADOW}`,
  rim: 0.55,
  pane: 'rgba(255, 255, 255, 0.06)',
  paneGlow: 0.07,
  paneShadow: LG_DARK_PANE_SHADOW,
  hairline: 'rgba(255, 255, 255, 0.14)',
};
// Night sky after Apple's dark wallpapers: deep navy into violet and plum,
// with the same lenses drawn in white.
const LG_WALLPAPER_DARK = [
  `${LG_LENSES} center / 100% 100% no-repeat fixed`,
  'radial-gradient(60% 28% at 50% 100%, rgba(70, 110, 190, 0.45) 0%, rgba(70, 110, 190, 0) 70%) fixed',
  'radial-gradient(70% 32% at 50% 80%, rgba(150, 70, 140, 0.45) 0%, rgba(150, 70, 140, 0) 70%) fixed',
  'linear-gradient(180deg, #0a1230 0%, #14225a 30%, #262a68 55%, #36244f 78%, #43203f 100%) fixed',
].join(', ');

/**
 * Apple's Liquid Glass (iOS 26): clear, thick glass that lenses whatever is
 * behind it. The theme brings its own wallpaper (after Apple's: pale sky into
 * lavender and pink, with glass lenses), because glass on a flat page is
 * just paper. The backdrop is blurred and, in
 * Chromium, refracted at the bezel by an SVG displacement filter; the edge
 * is a rim light (bright at the corners facing the light, clear along the
 * sides) rather than a stroke; a soft specular sits top-left; type is dark
 * ink as in iOS light mode. Controls are capsules of the same glass.
 */
export const LIQUID_GLASS_THEME: UcThemeDefinition = {
  id: 'liquid_glass',
  name: 'Liquid Glass',
  version: 10,
  author: 'Ultra Card',
  description:
    'Apple Liquid Glass: clear glass over a pale blue-to-pink wallpaper that bends what is behind it at the edge. Blur, refraction, a rim light that can follow the real sun, capsule controls.',
  icon: 'mdi:water-opacity',
  source: 'builtin',
  tokens: {
    surface: 'glass',
    radius: 32,
    radius_sm: 22,
    light: { angle: 135 },
    blur: 10,
    border_width: 0,
    border_color: 'transparent',
    shadow: `${LG_INNER}, ${LG_SHADOW}`,
    page_background: LG_WALLPAPER,
    pane_background: 'rgba(255, 255, 255, 0.1)',
    pane_border: 'none',
    pane_shadow: LG_PANE_SHADOW,
    density: 'comfortable',
    accent: LG_ACCENT,
    font_family:
      "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'SF Pro Display', 'Helvetica Neue', Inter, system-ui, sans-serif",
    palette: {
      primary: LG_PRIMARY,
      on_primary: '#ffffff',
      accent: LG_ACCENT,
      card_bg: 'rgba(232, 236, 248, 0.92)',
      text: LG_INK,
      text_secondary: LG_INK_SOFT,
      divider: 'rgba(16, 34, 77, 0.12)',
    },
  },
  card: {
    card_background: LG_TINT,
    card_border_radius: 32,
    card_border_color: 'transparent',
    card_border_width: 0,
    card_padding: 18,
  },
  modules: {
    button: { style: 'glass' },
    bar: { bar_style: 'glass', glass_blur_amount: 16 },
    slider_control: { slider_style: 'glass', glass_blur_amount: 16 },
    spinbox: { button_style: 'glass', button_shape: 'circle' },
    popup: { trigger_button_style: 'glass' },
    grid: { grid_style: 'style_16' },
    navigation: { nav_style: 'uc_ios_glass' },
    area_summary: { style_preset: 'graph_glow', accent_color: LG_ACCENT, tile_border_radius: 22 },
    auto_entity_list: { row_style: 'card' },
    unifi: { rack_style: 'glass' },
    activity_feed: { feed_card_style: 'flat' },
    tabs: { style: 'switch_2' },
  },
  css: lgCss(LG_LIGHT),
  dark: {
    tokens: {
      shadow: `${LG_DARK_INNER}, ${LG_DARK_SHADOW}`,
      page_background: LG_WALLPAPER_DARK,
      pane_background: 'rgba(255, 255, 255, 0.06)',
      pane_shadow: LG_DARK_PANE_SHADOW,
      accent: LG_DARK_ACCENT,
      palette: {
        primary: LG_DARK_PRIMARY,
        on_primary: '#ffffff',
        accent: LG_DARK_ACCENT,
        card_bg: 'rgba(30, 32, 44, 0.92)',
        text: LG_DARK_INK,
        text_secondary: 'rgba(235, 240, 255, 0.68)',
        divider: 'rgba(255, 255, 255, 0.14)',
      },
    },
    card: { card_background: 'rgba(18, 20, 28, 0.56)' },
    css: lgCss(LG_DARK),
  },
};

// Michiana Mahjong Club brand palette.
const HILLARY_PINE = '#1f3b2e'; // pine: primary + ink (9.5:1 on linen)
const HILLARY_NAVY = '#1e2f4b'; // navy: shadow tint
const HILLARY_GOLD = '#d4af6c'; // gold: accent + piping
const HILLARY_LINEN = '#eae2d6'; // linen card
const HILLARY_TAUPE = '#8b7355'; // taupe: hairlines (3.5:1, too light for body text)
const HILLARY_TAUPE_INK = '#6f5a40'; // taupe deepened for secondary text (5.1:1 on linen)
const HILLARY_HAIRLINE = 'rgba(139, 115, 85, 0.35)'; // taupe hairline
const HILLARY_SHADOW = 'rgba(30, 47, 75, 0.14)'; // navy-tinted shadow

// Hydrangea heads for Hillary: a mophead of four-petal florets over two sage
// leaves, in a dusty blue and a blush. Florets are laid out by hand so the
// cluster reads as one bloom, with a darker shade toward the shadow side.
type HydrangeaShades = {
  light: string;
  mid: string;
  deep: string;
  eye: string;
  leaf?: string;
  leafDeep?: string;
  vein?: string;
};
const HYDRANGEA_FLORETS: ReadonlyArray<readonly [number, number, number, 0 | 1 | 2]> = [
  [60, 34, 9, 0],
  [44, 40, 9, 0],
  [76, 40, 9, 1],
  [30, 52, 9, 1],
  [58, 50, 10, 0],
  [88, 54, 9, 1],
  [40, 64, 10, 1],
  [70, 64, 10, 0],
  [26, 74, 8, 2],
  [52, 76, 9, 1],
  [82, 76, 9, 2],
  [38, 86, 8, 2],
  [64, 88, 9, 2],
  [92, 66, 7, 2],
  [48, 28, 6, 0],
  [74, 28, 6, 0],
  [20, 62, 6, 2],
];
function hydrangeaSvg(c: HydrangeaShades): string {
  const shade = [c.light, c.mid, c.deep];
  const florets = HYDRANGEA_FLORETS.map(([x, y, r, k]) => {
    const p = r * 0.62;
    return `<g transform='translate(${x} ${y})' fill='${shade[k]}' fill-opacity='.92'><circle cx='${-p}' cy='0' r='${p}'/><circle cx='${p}' cy='0' r='${p}'/><circle cx='0' cy='${-p}' r='${p}'/><circle cx='0' cy='${p}' r='${p}'/><circle r='${(p * 0.4).toFixed(1)}' fill='${c.eye}'/></g>`;
  }).join('');
  return svgDataUrl(`
<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'>
  <g fill='${c.leaf ?? '#8a9a7b'}'>
    <path d='M14 98 C30 70 62 78 78 100 C56 116 28 116 14 98Z'/>
    <path d='M70 104 C80 84 106 84 114 100 C102 112 82 114 70 104Z' fill='${c.leafDeep ?? '#7c8d6e'}'/>
  </g>
  <g stroke='${c.vein ?? '#6c7c5f'}' stroke-width='1' fill='none' stroke-linecap='round'>
    <path d='M18 99 C40 92 58 92 76 100 M74 104 C86 96 100 96 112 100'/>
  </g>
  ${florets}
</svg>`);
}
const HILLARY_HYDRANGEA_BLUE = hydrangeaSvg({
  light: '#a7bad6',
  mid: '#8fa5c4',
  deep: '#7489a8',
  eye: '#e4ebf5',
});
const HILLARY_HYDRANGEA_BLUSH = hydrangeaSvg({
  light: '#e6c9cc',
  mid: '#d9b3b8',
  deep: '#c497a0',
  eye: '#f7ecec',
});
/**
 * The same heads by night: dusky indigo and mauve over deep sage, dark enough
 * that the linen type stays readable where a bloom sits behind it.
 */
const HILLARY_HYDRANGEA_BLUE_NIGHT = hydrangeaSvg({
  light: '#4d5f7c',
  mid: '#435470',
  deep: '#384763',
  eye: '#7d90ad',
  leaf: '#3f4c38',
  leafDeep: '#364231',
  vein: '#2d3829',
});
const HILLARY_HYDRANGEA_BLUSH_NIGHT = hydrangeaSvg({
  light: '#6e4f58',
  mid: '#62454f',
  deep: '#553b45',
  eye: '#a98691',
  leaf: '#3f4c38',
  leafDeep: '#364231',
  vein: '#2d3829',
});

/**
 * "Hillary": a Nancy Meyers kitchen in Ralph Lauren tailoring. Linen
 * surfaces, pine ink for text, gold for the accent, a navy-tinted shadow and
 * an editorial serif. Cards carry a fine gold piping along the top edge, and
 * here and there a hydrangea head (dusty blue or blush over sage leaves)
 * tucks into a corner, placed by the card's seeds so no two cards match and
 * some carry none. The palette is pinned, so it reads the same over light and
 * dark HA themes: this one is the room, not a filter on it.
 */
interface HillaryColors {
  card: string;
  /** Laid over the blooms so card text reads where a head sits behind it (dark cards: pale petals under pale type). */
  bloomVeil?: string;
  page: string;
  pane: string;
  ink: string;
  inkSoft: string;
  primary: string;
  onPrimary: string;
  gold: string;
  hairline: string;
  shadow: string;
  shadowSoft: string;
  paneLip: string;
  bloomBlue: string;
  bloomBlush: string;
}
const hillaryTheme = (c: HillaryColors): UcThemeDefinition => ({
  id: 'hillary',
  name: 'Hillary',
  version: 2,
  author: 'Ultra Card',
  description:
    'Linen, pine ink and taupe with gold accents, a hydrangea tucked into the odd corner. A Nancy Meyers palette in Ralph Lauren tailoring: warm, elevated, unhurried.',
  icon: 'mdi:flower-tulip-outline',
  source: 'builtin',
  tokens: {
    surface: 'flat',
    radius: 14,
    radius_sm: 10,
    border_width: 1,
    border_color: c.hairline,
    shadow: `0 8px 24px ${c.shadow}, 0 1px 2px ${c.shadowSoft}`,
    page_background: c.page,
    pane_background: c.pane,
    pane_border: `1px solid ${c.hairline}`,
    pane_shadow: `inset 0 1px 0 ${c.paneLip}`,
    density: 'comfortable',
    accent: c.gold,
    font_family:
      "'Playfair Display', 'Didot', 'Bodoni 72', 'Cormorant Garamond', 'Libre Baskerville', Georgia, 'Times New Roman', serif",
    palette: {
      primary: c.primary,
      on_primary: c.onPrimary,
      accent: c.gold,
      card_bg: c.card,
      text: c.ink,
      text_secondary: c.inkSoft,
      divider: c.hairline,
    },
  },
  card: {
    card_background: c.card,
    card_border_radius: 14,
    card_border_color: c.hairline,
    card_border_width: 1,
    card_padding: 20,
    card_shadow_enabled: true,
    card_shadow_color: c.shadow,
    card_shadow_horizontal: 0,
    card_shadow_vertical: 8,
    card_shadow_blur: 24,
    card_shadow_spread: 0,
  },
  modules: {
    button: { style: 'outline' },
    bar: { bar_style: 'flat' },
    slider_control: { slider_style: 'flat' },
    spinbox: { button_style: 'outline', button_shape: 'rounded' },
    popup: { trigger_button_style: 'outline' },
    grid: { grid_style: 'style_20' },
    navigation: { nav_style: 'uc_minimal' },
    area_summary: {
      style_preset: 'iconic_soft',
      accent_color: c.gold,
      tile_border_radius: 12,
    },
    auto_entity_list: { row_style: 'card' },
    unifi: { rack_style: 'light' },
    activity_feed: { feed_card_style: 'elevated' },
    tabs: { style: 'simple_2' },
  },
  css: `
.card-container {
  /* Which corners get a bloom, from the card's seeds. */
  --h-s1: var(--uc-card-seed-1, 0.5);
  --h-s2: var(--uc-card-seed-2, 0.5);
  --h-s3: var(--uc-card-seed-3, 0.5);
  --h-size: calc(96px + var(--h-s3) * 40px);
  /* 0 or 1: the blue head sits top-right or bottom-right; the blush head keeps to the bottom-left, clear of titles. */
  --h-side: clamp(0, (var(--h-s2) - 0.5) * 100, 1);
  /* Each head shows only when its seed clears the bar; otherwise its size collapses to 0. */
  --h-blue: calc(clamp(0, (var(--h-s1) - 0.35) * 20, 1) * var(--h-size));
  --h-blush: calc(clamp(0, (var(--h-s3) - 0.55) * 20, 1) * var(--h-size) * 0.85);
  background-color: ${c.card} !important;
  /* Blue head off the right edge, blush head off the bottom-left, each cropped by the corner. */
  background-image: ${c.bloomVeil ? `linear-gradient(${c.bloomVeil}, ${c.bloomVeil})` : 'none'}, ${c.bloomBlue}, ${c.bloomBlush} !important;
  background-repeat: no-repeat !important;
  background-size: 100% 100%, var(--h-blue) var(--h-blue), var(--h-blush) var(--h-blush) !important;
  background-position:
    0 0,
    calc(100% + var(--h-size) * 0.3 - var(--h-s2) * 12px) calc(var(--h-size) * -0.3 + var(--h-side) * (100% + var(--h-size) * 0.55)),
    calc(var(--h-size) * -0.3 + var(--h-s1) * 10px) calc(100% + var(--h-size) * 0.22) !important;
  /* Gold piping along the top edge, then the navy-tinted shadow. */
  box-shadow:
    inset 0 2px 0 ${c.gold},
    0 8px 24px ${c.shadow},
    0 1px 2px ${c.shadowSoft} !important;
  letter-spacing: 0.01em;
}
`.trim(),
});
const HILLARY_DARK_GOLD = '#d9b675'; // gold on the night card 8.4:1
/**
 * Hillary has both rooms: linen by day; by night the same kitchen after dark,
 * a deep pine card with linen type and the gold doing the lifting.
 */
export const HILLARY_THEME: UcThemeDefinition = {
  ...lightDark(
    hillaryTheme({
      card: HILLARY_LINEN,
      page: '#f5f0e8',
      pane: '#e1d8c9',
      ink: HILLARY_PINE,
      inkSoft: HILLARY_TAUPE_INK,
      primary: HILLARY_PINE,
      onPrimary: '#ffffff',
      gold: HILLARY_GOLD,
      hairline: HILLARY_HAIRLINE,
      shadow: HILLARY_SHADOW,
      shadowSoft: 'rgba(30, 47, 75, 0.06)',
      paneLip: 'rgba(255, 255, 255, 0.5)',
      bloomBlue: HILLARY_HYDRANGEA_BLUE,
      bloomBlush: HILLARY_HYDRANGEA_BLUSH,
    }),
    hillaryTheme({
      card: '#1d2b25', // deep pine
      bloomVeil: 'rgba(29, 43, 37, 0.62)',
      page: '#121b17',
      pane: '#263830',
      ink: '#efe6d8', // linen type, 12.6:1
      inkSoft: '#c9b89e', // taupe, 7.6:1
      primary: HILLARY_DARK_GOLD,
      onPrimary: '#1d2b25',
      gold: HILLARY_DARK_GOLD,
      hairline: 'rgba(217, 182, 117, 0.26)',
      shadow: 'rgba(0, 0, 0, 0.45)',
      shadowSoft: 'rgba(0, 0, 0, 0.3)',
      paneLip: 'rgba(239, 230, 216, 0.06)',
      bloomBlue: HILLARY_HYDRANGEA_BLUE_NIGHT,
      bloomBlush: HILLARY_HYDRANGEA_BLUSH_NIGHT,
    })
  ),
  version: 3,
};

// Moose: hide, antler and mud. Every colour is a brown.
const MOOSE_HIDE = '#2b1d14'; // dark cocoa card
const MOOSE_ANTLER = '#e8d9c3'; // pale antler: text (11.8:1 on hide)
const MOOSE_TAN = '#b89a74'; // sun-bleached tan: secondary text (6.1:1 on hide)
const MOOSE_SADDLE = '#8b5a2b'; // saddle brown: primary (white on it 5.8:1)
const MOOSE_VELVET = '#c2a37c'; // antler velvet: accent
const MOOSE_HAIRLINE = 'rgba(194, 163, 124, 0.22)';
const MOOSE_SHADOW = 'rgba(12, 7, 3, 0.45)';

/**
 * "Moose": a dark cocoa hide with antler-cream text, saddle-brown controls
 * and a warm tan accent. Nothing in the palette leaves the brown family, so
 * it holds together on any HA theme. Rounded, a touch heavier than Soft,
 * with a low-slung shadow like something big standing in the shade.
 */
interface MooseColors {
  card: string;
  page: string;
  text: string;
  textSoft: string;
  primary: string;
  onPrimary: string;
  accent: string;
  hairline: string;
  shadow: string;
  shadowSoft: string;
  sheen: string;
  sheenFade: string;
  lip: string;
}
const mooseTheme = (c: MooseColors): UcThemeDefinition => ({
  id: 'moose',
  name: 'Moose',
  version: 1,
  author: 'Ultra Card',
  description:
    'All browns, like a moose: dark cocoa hide, antler-cream text, saddle-brown controls and a warm tan accent.',
  icon: 'mdi:pine-tree',
  source: 'builtin',
  tokens: {
    surface: 'flat',
    radius: 18,
    radius_sm: 12,
    border_width: 1,
    border_color: c.hairline,
    shadow: `0 10px 28px ${c.shadow}, 0 1px 2px ${c.shadowSoft}`,
    page_background: c.page,
    density: 'regular',
    accent: c.accent,
    font_family: "'Bitter', 'Merriweather', 'Source Serif 4', 'Roboto Slab', Georgia, serif",
    palette: {
      primary: c.primary,
      on_primary: c.onPrimary,
      accent: c.accent,
      card_bg: c.card,
      text: c.text,
      text_secondary: c.textSoft,
      divider: c.hairline,
    },
  },
  card: {
    card_background: c.card,
    card_border_radius: 18,
    card_border_color: c.hairline,
    card_border_width: 1,
    card_padding: 18,
    card_shadow_enabled: true,
    card_shadow_color: c.shadow,
    card_shadow_horizontal: 0,
    card_shadow_vertical: 10,
    card_shadow_blur: 28,
    card_shadow_spread: 0,
  },
  modules: {
    button: { style: 'flat' },
    bar: { bar_style: 'flat' },
    slider_control: { slider_style: 'flat' },
    spinbox: { button_style: 'flat', button_shape: 'rounded' },
    popup: { trigger_button_style: 'flat' },
    grid: { grid_style: 'style_20' },
    navigation: { nav_style: 'uc_minimal' },
    area_summary: {
      style_preset: 'iconic_soft',
      accent_color: c.accent,
      tile_border_radius: 14,
    },
    auto_entity_list: { row_style: 'card' },
    unifi: { rack_style: 'dark' },
    activity_feed: { feed_card_style: 'elevated' },
    tabs: { style: 'simple_2' },
  },
  css: `
.card-container {
  /* A faint antler highlight on the top edge over a warm hide gradient. */
  background-image: linear-gradient(180deg, ${c.sheen} 0%, ${c.sheenFade} 40%) !important;
  box-shadow:
    inset 0 1px 0 ${c.lip},
    0 10px 28px ${c.shadow},
    0 1px 2px ${c.shadowSoft} !important;
}
`.trim(),
});
/**
 * Moose in both lights: by day a pale antler card with cocoa type and saddle
 * controls; by night the dark cocoa hide with antler-cream type.
 */
export const MOOSE_THEME: UcThemeDefinition = {
  ...lightDark(
    mooseTheme({
      card: '#f1e7d8', // antler
      page: '#e3d4bf',
      text: '#2b1d14', // cocoa, 14.2:1
      textSoft: '#6a4e33', // 7.0:1
      primary: MOOSE_SADDLE, // white on it 5.8:1
      onPrimary: '#ffffff',
      accent: '#8b6a42',
      hairline: 'rgba(139, 90, 43, 0.24)',
      shadow: 'rgba(60, 35, 15, 0.18)',
      shadowSoft: 'rgba(60, 35, 15, 0.1)',
      sheen: 'rgba(255, 255, 255, 0.45)',
      sheenFade: 'rgba(255, 255, 255, 0)',
      lip: 'rgba(255, 255, 255, 0.7)',
    }),
    mooseTheme({
      card: MOOSE_HIDE,
      page: '#1a110b',
      text: MOOSE_ANTLER,
      textSoft: MOOSE_TAN,
      primary: MOOSE_SADDLE,
      onPrimary: '#ffffff',
      accent: MOOSE_VELVET,
      hairline: MOOSE_HAIRLINE,
      shadow: MOOSE_SHADOW,
      shadowSoft: 'rgba(12, 7, 3, 0.3)',
      sheen: 'rgba(232, 217, 195, 0.05)',
      sheenFade: 'rgba(232, 217, 195, 0)',
      lip: 'rgba(232, 217, 195, 0.1)',
    })
  ),
  version: 2,
  description:
    'All browns, like a moose: a pale antler card with cocoa type by day, a dark cocoa hide with antler-cream type by night, saddle-brown controls and a warm tan accent.',
};

// Metallic: a hi-fi front panel. The plate is brushed metal with a real
// grain; the knobs and keys mounted on it are spun aluminium.
const METAL_TRACK = '#2a2e32'; // sunk track behind fills (white on it 13.7:1)
/**
 * Brushed grain: fractal noise stretched hundreds of times wider than it is
 * tall, so it reads as the fine, uneven streaks a brush leaves in metal. It
 * is a mid-grey texture blended with "overlay", so it shades whatever colour
 * the plate is (the theme's, or one picked in the Design tab) without
 * changing it. Wayne (Dec 13 2026) wanted it to look real, not repeat.
 */
const metalGrain = (strength: number) =>
  svgDataUrl(`
<svg xmlns='http://www.w3.org/2000/svg' width='640' height='320'>
  <filter id='g' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'>
    <feTurbulence type='fractalNoise' baseFrequency='0.002 0.8' numOctaves='3' seed='7' stitchTiles='stitch'/>
    <feColorMatrix type='matrix' values='1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 1'/>
    <feComponentTransfer>
      <feFuncR type='linear' slope='1.6' intercept='-0.3'/>
      <feFuncG type='linear' slope='1.6' intercept='-0.3'/>
      <feFuncB type='linear' slope='1.6' intercept='-0.3'/>
    </feComponentTransfer>
  </filter>
  <rect width='100%' height='100%' filter='url(#g)' opacity='${strength}'/>
</svg>`);
/**
 * Controls are polished chrome keys, both modes: a curved-tube reflection top
 * to bottom (bright lip, a dark horizon band just under the middle, a lit
 * floor), crisp side reflections like the swatch Wayne sent, and a faint spun
 * sweep over the face so knobs still turn the light. Mounted in a dark
 * bevelled rim with a lit inner edge.
 */
const METAL_SPUN =
  'linear-gradient(90deg, rgba(255, 255, 255, 0) 4%, rgba(255, 255, 255, 0.45) 18%, rgba(255, 255, 255, 0) 32%, rgba(0, 0, 0, 0.07) 58%, rgba(255, 255, 255, 0.32) 80%, rgba(255, 255, 255, 0) 94%), conic-gradient(from 20deg, rgba(255, 255, 255, 0.22), rgba(0, 0, 0, 0.06) 12%, rgba(255, 255, 255, 0.26) 25%, rgba(0, 0, 0, 0.06) 38%, rgba(255, 255, 255, 0.22) 50%, rgba(0, 0, 0, 0.06) 63%, rgba(255, 255, 255, 0.26) 76%, rgba(0, 0, 0, 0.06) 88%, rgba(255, 255, 255, 0.22)), linear-gradient(180deg, #fbfcfd 0%, #e4e7ea 12%, #c6cbd0 38%, #a3a9b0 50%, #b9bfc5 58%, #dfe3e6 82%, #f1f3f5 92%, #c3c8cd 100%)';
const METAL_SPUN_SHADOW =
  'inset 0 1px 0 rgba(255, 255, 255, 0.95), inset 0 0 0 1px rgba(255, 255, 255, 0.35), inset 0 -2px 2px rgba(0, 0, 0, 0.18), 0 0 0 1px rgba(0, 0, 0, 0.35), 0 2px 3px rgba(0, 0, 0, 0.4), 0 6px 12px rgba(0, 0, 0, 0.18)';
const METAL_SPUN_PRESSED =
  'linear-gradient(180deg, #a3a9b0 0%, #c6cbd0 30%, #dfe3e6 55%, #c3c8cd 100%)';
const METAL_SPUN_INK = '#1f2327';

interface MetalColors {
  plate: string;
  ink: string;
  inkSoft: string;
  primary: string;
  onPrimary: string;
  edge: string;
  /**
   * Polished-metal reflections over the plate: a soft glare up top, then
   * crisp light and dark bands running across it (the anisotropic streaks
   * brushed metal throws), and a darker floor.
   */
  sheen: string;
  grain: number;
  plateShadow: string;
  pane: string;
  paneSheen: string;
  paneBorder: string;
  paneShadow: string;
  engrave: string;
  divider: string;
  trackLip: string;
  page: string;
  rack: 'light' | 'dark';
}

/** Silver: a bright aluminium plate with dark engraved type. */
const METAL_LIGHT: MetalColors = {
  plate: '#b9bec4',
  ink: '#1f2327', // 8.1:1 on the plate
  inkSoft: '#363e47', // 5.5:1 on the plate
  primary: '#1f6aa8', // the lit blue (white on it 5.7:1)
  onPrimary: '#ffffff',
  edge: '#858c93',
  sheen:
    'radial-gradient(120% 60% at 30% -12%, rgba(255, 255, 255, 0.45), rgba(255, 255, 255, 0) 60%), linear-gradient(180deg, rgba(255, 255, 255, 0.2), rgba(255, 255, 255, 0) 30%, rgba(255, 255, 255, 0) 70%, rgba(0, 0, 0, 0.1)), linear-gradient(96deg, rgba(255, 255, 255, 0.34) 0%, rgba(255, 255, 255, 0) 9%, rgba(0, 0, 0, 0.12) 18%, rgba(255, 255, 255, 0) 27%, rgba(255, 255, 255, 0.5) 37%, rgba(255, 255, 255, 0.14) 44%, rgba(0, 0, 0, 0.14) 57%, rgba(0, 0, 0, 0.03) 66%, rgba(255, 255, 255, 0.34) 78%, rgba(0, 0, 0, 0.1) 90%, rgba(255, 255, 255, 0.2) 100%)',
  grain: 0.22,
  plateShadow:
    'inset 0 1px 0 rgba(255, 255, 255, 0.9), inset 0 0 0 1px rgba(255, 255, 255, 0.3), inset 0 2px 0 rgba(255, 255, 255, 0.35), inset 0 -2px 0 rgba(0, 0, 0, 0.16), 0 0 0 1px rgba(0, 0, 0, 0.3), 0 10px 24px rgba(0, 0, 0, 0.3), 0 1px 2px rgba(0, 0, 0, 0.3)',
  pane: '#dde1e4',
  paneSheen:
    'linear-gradient(180deg, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0.1) 30%, rgba(0, 0, 0, 0.06) 52%, rgba(255, 255, 255, 0.08) 70%, rgba(255, 255, 255, 0.3) 100%), linear-gradient(90deg, rgba(255, 255, 255, 0) 10%, rgba(255, 255, 255, 0.28) 26%, rgba(255, 255, 255, 0) 42%, rgba(0, 0, 0, 0.05) 66%, rgba(255, 255, 255, 0.2) 84%, rgba(255, 255, 255, 0) 96%)',
  paneBorder: '#8f969d',
  paneShadow:
    'inset 0 1px 0 rgba(255, 255, 255, 0.95), inset 0 0 0 1px rgba(255, 255, 255, 0.35), inset 0 -1px 0 rgba(0, 0, 0, 0.2), 0 0 0 1px rgba(0, 0, 0, 0.12), 0 2px 3px rgba(0, 0, 0, 0.28), 0 5px 10px rgba(0, 0, 0, 0.14)',
  engrave: '0 1px 0 rgba(255, 255, 255, 0.6)',
  divider: 'rgba(0, 0, 0, 0.14)',
  trackLip: 'rgba(255, 255, 255, 0.95)',
  page: 'linear-gradient(180deg, #e3e6e9 0%, #d3d7db 60%, #c6cbd0 100%)',
  rack: 'light',
};

/** Gunmetal: a dark brushed plate with light type; the knobs stay silver. */
const METAL_DARK: MetalColors = {
  plate: '#34383e',
  ink: '#eef1f4', // 10.2:1 on the plate
  inkSoft: '#c3c9cf', // 7.0:1 on the plate
  primary: '#5aa9f0', // the lit blue, brighter on dark metal
  onPrimary: '#0a1826',
  edge: '#5b6067',
  sheen:
    'radial-gradient(120% 60% at 30% -12%, rgba(255, 255, 255, 0.14), rgba(255, 255, 255, 0) 60%), linear-gradient(180deg, rgba(255, 255, 255, 0.06), rgba(255, 255, 255, 0) 30%, rgba(255, 255, 255, 0) 70%, rgba(0, 0, 0, 0.22)), linear-gradient(96deg, rgba(255, 255, 255, 0.1) 0%, rgba(255, 255, 255, 0) 9%, rgba(0, 0, 0, 0.26) 18%, rgba(255, 255, 255, 0) 27%, rgba(255, 255, 255, 0.12) 37%, rgba(255, 255, 255, 0.03) 44%, rgba(0, 0, 0, 0.3) 57%, rgba(0, 0, 0, 0.08) 66%, rgba(255, 255, 255, 0.1) 78%, rgba(0, 0, 0, 0.22) 90%, rgba(255, 255, 255, 0.06) 100%)',
  grain: 0.26,
  plateShadow:
    'inset 0 1px 0 rgba(255, 255, 255, 0.28), inset 0 0 0 1px rgba(255, 255, 255, 0.08), inset 0 -2px 0 rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(0, 0, 0, 0.6), 0 14px 30px rgba(0, 0, 0, 0.55), 0 1px 2px rgba(0, 0, 0, 0.5)',
  pane: '#4d5259',
  paneSheen:
    'linear-gradient(180deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.03) 30%, rgba(0, 0, 0, 0.16) 52%, rgba(255, 255, 255, 0.02) 70%, rgba(255, 255, 255, 0.1) 100%), linear-gradient(90deg, rgba(255, 255, 255, 0) 10%, rgba(255, 255, 255, 0.09) 26%, rgba(255, 255, 255, 0) 42%, rgba(0, 0, 0, 0.12) 66%, rgba(255, 255, 255, 0.07) 84%, rgba(255, 255, 255, 0) 96%)',
  paneBorder: 'rgba(255, 255, 255, 0.16)',
  paneShadow:
    'inset 0 1px 0 rgba(255, 255, 255, 0.24), inset 0 0 0 1px rgba(255, 255, 255, 0.05), inset 0 -1px 0 rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(0, 0, 0, 0.45), 0 2px 6px rgba(0, 0, 0, 0.45)',
  engrave: '0 -1px 0 rgba(0, 0, 0, 0.55)',
  divider: 'rgba(255, 255, 255, 0.12)',
  trackLip: 'rgba(255, 255, 255, 0.14)',
  page: 'linear-gradient(180deg, #1f2327 0%, #16191c 60%, #101214 100%)',
  rack: 'dark',
};

const metallicTheme = (c: MetalColors): UcThemeDefinition => {
  const grain = metalGrain(c.grain);
  // One entry per top-level gradient in the sheen, so sizes and blend modes line up.
  const sheenLayers = c.sheen.split(/,\s*(?=(?:radial|linear|conic)-gradient\()/);
  return {
    id: 'metallic',
    name: 'Metallic',
    version: 7,
    author: 'Ultra Card',
    description:
      'A hi-fi front panel: a polished, brushed metal plate with a real grain and spun-aluminium buttons mounted on it. Silver with engraved dark type in light mode, gunmetal with light type in dark mode, near-black tracks with a lit blue fill.',
    icon: 'mdi:anvil',
    source: 'builtin',
    tokens: {
      surface: 'glossy',
      radius: 18,
      radius_sm: 12,
      border_width: 1,
      border_color: c.edge,
      shadow: c.plateShadow,
      page_background: c.page,
      pane_background: `${c.paneSheen}, ${grain} 0 0 / 640px 320px, ${c.pane}`,
      pane_border: `1px solid ${c.paneBorder}`,
      pane_shadow: c.paneShadow,
      density: 'regular',
      accent: c.primary,
      recipes: { control: 'metallic', track: 'metallic', fill: 'metallic', pane: 'metallic' },
      font_family:
        "'Rajdhani', 'Barlow Semi Condensed', 'Roboto Condensed', 'Oswald', system-ui, sans-serif",
      palette: {
        primary: c.primary,
        on_primary: c.onPrimary,
        accent: c.primary,
        card_bg: c.plate,
        text: c.ink,
        text_secondary: c.inkSoft,
        divider: c.divider,
      },
    },
    card: {
      card_background: c.plate,
      card_border_radius: 18,
      card_border_color: c.edge,
      card_border_width: 1,
      card_padding: 18,
      card_shadow_enabled: true,
      card_shadow_color: 'rgba(0, 0, 0, 0.3)',
      card_shadow_horizontal: 0,
      card_shadow_vertical: 10,
      card_shadow_blur: 24,
      card_shadow_spread: 0,
    },
    modules: {
      button: { style: 'metallic' },
      bar: { bar_style: 'metallic' },
      slider_control: { slider_style: 'metallic' },
      spinbox: { button_style: 'metallic', button_shape: 'circle' },
      popup: { trigger_button_style: 'metallic' },
      grid: { grid_style: 'style_12' },
      navigation: { nav_style: 'uc_minimal' },
      area_summary: {
        style_preset: 'compact_controls',
        accent_color: c.primary,
        tile_border_radius: 12,
      },
      auto_entity_list: { row_style: 'detailed' },
      unifi: { rack_style: c.rack },
      activity_feed: { feed_card_style: 'outlined' },
      tabs: { style: 'switch_1' },
    },
    css: `
.card-container {
  box-shadow: ${c.plateShadow};
  /* Engraved type: a hairline of light (or shadow, on gunmetal) on each glyph. */
  text-shadow: ${c.engrave};
  letter-spacing: 0.02em;
  /* Bar value text sits on the dark well and the lit fill, so it stays white here. */
  --uc-bar-text: #ffffff;
  --uc-bar-text-shadow: 0 1px 2px rgba(0, 0, 0, 0.6);
  /* Module backdrops (the flat grey wells many modules draw with HA's
     secondary background) would sit as dull slabs on the plate; make them a
     faint glaze so the metal shows through. */
  --secondary-background-color: rgba(255, 255, 255, 0.1);
  --primary-background-color: rgba(255, 255, 255, 0.06);
}
/* The brushed grain and one long reflection, laid over the card colour, so a
   colour from the Design tab is brushed too. A card background image or a
   transparent card replaces them. */
.card-container:not([style*="background-image"]):not([style*="transparent"]) {
  background-image: ${c.sheen}, ${grain} !important;
  background-size: ${sheenLayers.map(() => '100% 100%').join(', ')}, 640px 320px !important;
  background-repeat: ${sheenLayers.map(() => 'no-repeat').join(', ')}, repeat !important;
  background-blend-mode: ${sheenLayers.map(() => 'normal').join(', ')}, overlay !important;
}
/* Every metallic control is spun aluminium with dark type, in both modes.
   Only the metallic recipe is touched, so a control a user has switched to
   another style keeps it. */
[data-uc-surface="metallic"][data-uc-role="control"] {
  background: ${METAL_SPUN} !important;
  border: 1px solid #555b61 !important;
  box-shadow: ${METAL_SPUN_SHADOW} !important;
  color: ${METAL_SPUN_INK} !important;
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.7);
}
[data-uc-surface="metallic"][data-uc-role="control"]:active {
  background: ${METAL_SPUN_PRESSED} !important;
  box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(0, 0, 0, 0.35), 0 1px 0 ${c.trackLip} !important;
}
/* Tracks are sunk into the plate: a near-black well with a lit lip below it.
   The bar's white value text reads on the well and on the lit fill alike. */
[data-uc-surface="metallic"][data-uc-role="track"]:not([data-uc-palette]) {
  background: linear-gradient(180deg, #14171a, ${METAL_TRACK} 45%, #3a3f44) !important;
  box-shadow: inset 0 3px 5px rgba(0, 0, 0, 0.8), inset 0 0 0 1px rgba(0, 0, 0, 0.55), 0 -1px 0 rgba(0, 0, 0, 0.18), 0 1px 0 ${c.trackLip} !important;
}
/* Fills are anodised metal: the fill keeps its own colour (theme, Design tab
   or colour-by-state) and this glossy tube reflection and brushed grain sit
   on top. Animated fills keep their own effect. */
[data-uc-surface="metallic"][data-uc-role="fill"]:not([class*="bar-anim-"])::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background-image: linear-gradient(180deg, rgba(255, 255, 255, 0.5) 0%, rgba(255, 255, 255, 0.16) 34%, rgba(0, 0, 0, 0.14) 56%, rgba(255, 255, 255, 0.12) 100%), linear-gradient(90deg, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.18) 30%, rgba(255, 255, 255, 0) 55%, rgba(255, 255, 255, 0.1) 82%, rgba(255, 255, 255, 0) 100%), ${grain};
  background-size: 100% 100%, 100% 100%, 640px 320px;
  /* Overlay keeps the fill's hue: light bands brighten it, dark ones deepen it. */
  mix-blend-mode: overlay;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.55), inset 0 -1px 0 rgba(0, 0, 0, 0.35);
}
`.trim(),
  };
};

/**
 * "Metallic": a hi-fi front panel. The card is a brushed metal plate (a real
 * stretched-noise grain, one long angled reflection, a lit top lip, a drop
 * shadow). Panes are a lighter brushed alloy raised off the plate; controls
 * are spun aluminium knobs and keys, the only round shine on the card. Bar
 * tracks are sunk near-black with a lit blue fill. Silver in light mode,
 * gunmetal in dark mode.
 */
export const METALLIC_THEME: UcThemeDefinition = lightDark(
  metallicTheme(METAL_LIGHT),
  metallicTheme(METAL_DARK)
);

// Beach: sand, sea, driftwood and a lick of coral.
const BEACH_SAND = '#f3e9d2';
const BEACH_SEA = '#1f3a4d'; // deep water: text (9.8:1 on sand)
const BEACH_DRIFTWOOD = '#6b5d4a'; // secondary text (5.3:1 on sand)
const BEACH_OCEAN = '#186a7a'; // primary (white on it 6.2:1)
const BEACH_CORAL = '#c9543a'; // accent
const BEACH_WAVES = svgDataUrl(`
<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 24' preserveAspectRatio='none'>
  <path d='M0 11 C30 3 50 19 80 11 S130 3 160 11 S210 19 240 11 V24 H0Z' fill='${BEACH_OCEAN}' fill-opacity='.18'/>
  <path d='M0 16 C30 8 50 24 80 16 S130 8 160 16 S210 24 240 16 V24 H0Z' fill='${BEACH_OCEAN}' fill-opacity='.3'/>
  <path d='M0 11 C30 3 50 19 80 11 S130 3 160 11 S210 19 240 11' fill='none' stroke='#ffffff' stroke-opacity='.75' stroke-width='1.5'/>
</svg>`);
const BEACH_GRAIN = svgDataUrl(`
<svg xmlns='http://www.w3.org/2000/svg' width='56' height='56'>
  <g fill='${BEACH_DRIFTWOOD}' fill-opacity='.14'>
    <circle cx='6' cy='9' r='1'/><circle cx='23' cy='4' r='.8'/><circle cx='41' cy='12' r='1'/>
    <circle cx='14' cy='26' r='.8'/><circle cx='33' cy='30' r='1.1'/><circle cx='50' cy='27' r='.7'/>
    <circle cx='8' cy='45' r='1'/><circle cx='27' cy='49' r='.8'/><circle cx='45' cy='44' r='1'/><circle cx='52' cy='52' r='.7'/>
  </g>
</svg>`);
const BEACH_ROPE = svgDataUrl(`
<svg xmlns='http://www.w3.org/2000/svg' width='12' height='6'>
  <path d='M0 3 Q3 0 6 3 T12 3' fill='none' stroke='${BEACH_DRIFTWOOD}' stroke-opacity='.45' stroke-width='1.4'/>
</svg>`);

// Beach props. Each card scatters a few of these along the sand from its seeds:
// a prop shows only when its seed clears a threshold (size collapses to 0
// otherwise), so every card gets a different handful in different places.
const BEACH_CRAB = svgDataUrl(`
<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 28'>
  <g stroke='${BEACH_CORAL}' stroke-width='2' stroke-linecap='round' fill='none'>
    <path d='M11 20 L5 25 M14 22 L10 27 M26 22 L30 27 M29 20 L35 25 M14 11 L12 4 M26 11 L28 4'/>
  </g>
  <g fill='${BEACH_CORAL}'>
    <ellipse cx='20' cy='16' rx='11' ry='7'/>
    <circle cx='8' cy='9' r='4.5'/><circle cx='32' cy='9' r='4.5'/>
  </g>
  <g fill='${BEACH_SAND}'>
    <path d='M8 4.5 L10.5 9 L5.5 9 Z'/><path d='M32 4.5 L34.5 9 L29.5 9 Z'/>
  </g>
  <circle cx='12' cy='4' r='1.8' fill='${BEACH_SEA}'/><circle cx='28' cy='4' r='1.8' fill='${BEACH_SEA}'/>
  <circle cx='12.5' cy='3.5' r='.6' fill='#fff'/><circle cx='28.5' cy='3.5' r='.6' fill='#fff'/>
  <path d='M16 18 Q20 21 24 18' stroke='${BEACH_SEA}' stroke-width='1.2' fill='none' stroke-linecap='round'/>
</svg>`);
const BEACH_STARFISH = svgDataUrl(`
<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'>
  <path d='M16 2 L19.6 12 L30 12.5 L21.8 19 L24.7 29.5 L16 23.6 L7.3 29.5 L10.2 19 L2 12.5 L12.4 12 Z' fill='#e9a25b' stroke='#c77f3a' stroke-width='1.2' stroke-linejoin='round'/>
  <g fill='#c77f3a'>
    <circle cx='16' cy='8' r='1'/><circle cx='16' cy='13' r='1'/><circle cx='24' cy='14.5' r='1'/><circle cx='8' cy='14.5' r='1'/>
    <circle cx='20.5' cy='22.5' r='1'/><circle cx='11.5' cy='22.5' r='1'/><circle cx='16' cy='17.5' r='1.2'/>
  </g>
</svg>`);
const BEACH_SAND_DOLLAR = svgDataUrl(`
<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'>
  <circle cx='12' cy='12' r='11' fill='#efe3cc' stroke='#c8b797' stroke-width='1'/>
  <g fill='none' stroke='#c8b797' stroke-width='1'>
    <ellipse cx='12' cy='7' rx='2' ry='4.5'/>
    <ellipse cx='12' cy='7' rx='2' ry='4.5' transform='rotate(72 12 12)'/>
    <ellipse cx='12' cy='7' rx='2' ry='4.5' transform='rotate(144 12 12)'/>
    <ellipse cx='12' cy='7' rx='2' ry='4.5' transform='rotate(216 12 12)'/>
    <ellipse cx='12' cy='7' rx='2' ry='4.5' transform='rotate(288 12 12)'/>
  </g>
  <circle cx='12' cy='12' r='1.2' fill='#c8b797'/>
</svg>`);

/**
 * "Beach": a sand card with water lapping along the bottom edge, a sun glow
 * near the top-right, fine sand grain across the surface and a rope hairline
 * under the top edge. Each card scatters its own handful of beach finds along
 * the sand from its random seeds (a crab, a starfish, a sand dollar, each present or not and placed differently per card), and the tide
 * line and sun sit at different heights. All artwork is inline SVG, so nothing
 * is fetched. Deep-water text on sand, an ocean primary, a coral accent, and a
 * soft rounded sans.
 */
interface BeachColors {
  card: string;
  page: string;
  pane: string;
  paneLine: string;
  text: string;
  textSoft: string;
  primary: string;
  onPrimary: string;
  accent: string;
  hairline: string;
  lip: string;
  shadow: string;
  shadowSoft: string;
  /** "r, g, b" of the sun (or moon) glow. */
  sun: string;
  sky: string;
  waves: string;
  grain: string;
  rope: string;
}
const beachTheme = (c: BeachColors): UcThemeDefinition => ({
  id: 'beach',
  name: 'Beach',
  version: 2,
  author: 'Ultra Card',
  description:
    'Sand cards with waves lapping the bottom edge, a sun glow, sand grain and a rope hairline. Every card scatters its own crabs, starfish and sand dollars. Deep-water text, ocean controls, coral accents.',
  icon: 'mdi:beach',
  source: 'builtin',
  tokens: {
    surface: 'flat',
    radius: 22,
    radius_sm: 14,
    border_width: 1,
    border_color: c.hairline,
    shadow: `0 10px 26px ${c.shadow}, 0 1px 2px ${c.shadowSoft}`,
    page_background: c.page,
    pane_background: c.pane,
    pane_border: `1px solid ${c.paneLine}`,
    pane_shadow: `inset 0 1px 0 ${c.lip}`,
    density: 'comfortable',
    accent: c.accent,
    font_family:
      "'Nunito', 'Quicksand', 'Varela Round', 'Avenir Next Rounded', system-ui, sans-serif",
    palette: {
      primary: c.primary,
      on_primary: c.onPrimary,
      accent: c.accent,
      card_bg: c.card,
      text: c.text,
      text_secondary: c.textSoft,
      divider: c.hairline,
    },
  },
  card: {
    card_background: c.card,
    card_border_radius: 22,
    card_border_color: c.hairline,
    card_border_width: 1,
    card_padding: 22,
    card_shadow_enabled: true,
    card_shadow_color: c.shadow,
    card_shadow_horizontal: 0,
    card_shadow_vertical: 10,
    card_shadow_blur: 26,
    card_shadow_spread: 0,
  },
  modules: {
    button: { style: 'flat' },
    bar: { bar_style: 'flat' },
    slider_control: { slider_style: 'flat' },
    spinbox: { button_style: 'flat', button_shape: 'circle' },
    popup: { trigger_button_style: 'flat' },
    grid: { grid_style: 'style_14' },
    navigation: { nav_style: 'uc_minimal' },
    area_summary: {
      style_preset: 'iconic_soft',
      accent_color: c.accent,
      tile_border_radius: 16,
    },
    auto_entity_list: { row_style: 'card' },
    unifi: { rack_style: 'light' },
    activity_feed: { feed_card_style: 'elevated' },
    tabs: { style: 'simple' },
  },
  css: `
.card-container {
  /* This card's stretch of beach, from its seeds. */
  --b-s1: var(--uc-card-seed-1, 0.5);
  --b-s2: var(--uc-card-seed-2, 0.5);
  --b-s3: var(--uc-card-seed-3, 0.5);
  --b-tide: calc(16px + var(--b-s3) * 12px);
  --b-sun-x: calc(60% + var(--b-s1) * 40%);
  /* Each find is on the sand only when its seed clears the bar; otherwise its size collapses to 0. */
  /* Small, and down at the water's edge under the content, so a find never sits behind text. */
  --b-crab: calc(clamp(0, (var(--b-s1) - 0.45) * 20, 1) * 28px);
  --b-star: calc(clamp(0, (var(--b-s3) - 0.5) * 20, 1) * 20px);
  --b-dollar: calc(clamp(0, (0.5 - (var(--b-s1) + var(--b-s2)) / 2) * 20, 1) * 15px);
  --b-sand-line: calc(100% - 3px);
  background-color: ${c.card} !important;
  /* Layers, top to bottom: the finds (small, down in the card's bottom padding so they never sit behind text), waves at the foot, rope under the top edge, sun glow, sand grain, sky wash. */
  background-image:
    ${BEACH_CRAB},
    ${BEACH_STARFISH},
    ${BEACH_SAND_DOLLAR},
    ${c.waves},
    ${c.rope},
    radial-gradient(circle at var(--b-sun-x) -8%, rgba(${c.sun}, 0.55) 0%, rgba(${c.sun}, 0.18) 18%, rgba(${c.sun}, 0) 42%),
    ${c.grain},
    linear-gradient(180deg, ${c.sky} 0%, rgba(24, 106, 122, 0) 45%) !important;
  background-repeat: no-repeat, no-repeat, no-repeat, no-repeat, repeat-x, no-repeat, repeat, no-repeat !important;
  background-size:
    var(--b-crab) calc(var(--b-crab) * 0.7),
    var(--b-star) var(--b-star),
    var(--b-dollar) var(--b-dollar),
    100% var(--b-tide), 12px 6px, auto, 56px 56px, auto !important;
  background-position:
    calc(64% + var(--b-s2) * 34%) var(--b-sand-line),
    calc(30% + var(--b-s1) * 22%) var(--b-sand-line),
    calc(50% + var(--b-s3) * 18%) var(--b-sand-line),
    bottom center, left 9px, 0 0, 0 0, 0 0 !important;
  box-shadow:
    inset 0 1px 0 ${c.lip},
    0 10px 26px ${c.shadow},
    0 1px 2px ${c.shadowSoft} !important;
}
`.trim(),
});
const beachWaves = (sea: string, crest: string): string =>
  svgDataUrl(`
<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 24' preserveAspectRatio='none'>
  <path d='M0 11 C30 3 50 19 80 11 S130 3 160 11 S210 19 240 11 V24 H0Z' fill='${sea}' fill-opacity='.22'/>
  <path d='M0 16 C30 8 50 24 80 16 S130 8 160 16 S210 24 240 16 V24 H0Z' fill='${sea}' fill-opacity='.36'/>
  <path d='M0 11 C30 3 50 19 80 11 S130 3 160 11 S210 19 240 11' fill='none' stroke='${crest}' stroke-opacity='.6' stroke-width='1.5'/>
</svg>`);
const beachGrain = (speck: string): string =>
  svgDataUrl(`
<svg xmlns='http://www.w3.org/2000/svg' width='56' height='56'>
  <g fill='${speck}' fill-opacity='.16'>
    <circle cx='6' cy='9' r='1'/><circle cx='23' cy='4' r='.8'/><circle cx='41' cy='12' r='1'/>
    <circle cx='14' cy='26' r='.8'/><circle cx='33' cy='30' r='1.1'/><circle cx='50' cy='27' r='.7'/>
    <circle cx='8' cy='45' r='1'/><circle cx='27' cy='49' r='.8'/><circle cx='45' cy='44' r='1'/><circle cx='52' cy='52' r='.7'/>
  </g>
</svg>`);
const beachRope = (rope: string): string =>
  svgDataUrl(`
<svg xmlns='http://www.w3.org/2000/svg' width='12' height='6'>
  <path d='M0 3 Q3 0 6 3 T12 3' fill='none' stroke='${rope}' stroke-opacity='.5' stroke-width='1.4'/>
</svg>`);

/**
 * Beach by day and by night. Day: sand, sea and sun. Night: moonlit sand on
 * a deep blue sky, pale sand type, a bright sea-glass primary and the coral
 * warmed up so it still reads.
 */
export const BEACH_THEME: UcThemeDefinition = {
  ...lightDark(
    beachTheme({
      card: BEACH_SAND,
      page: 'linear-gradient(180deg, #c8e1ee 0%, #eaf2f4 55%, #e6dbc3 100%)',
      pane: 'rgba(255, 255, 255, 0.42)',
      paneLine: 'rgba(107, 93, 74, 0.22)',
      text: BEACH_SEA,
      textSoft: BEACH_DRIFTWOOD,
      primary: BEACH_OCEAN,
      onPrimary: '#ffffff',
      accent: BEACH_CORAL,
      hairline: 'rgba(107, 93, 74, 0.28)',
      lip: 'rgba(255, 255, 255, 0.7)',
      shadow: 'rgba(31, 58, 77, 0.14)',
      shadowSoft: 'rgba(31, 58, 77, 0.08)',
      sun: '255, 196, 110',
      sky: 'rgba(24, 106, 122, 0.06)',
      waves: BEACH_WAVES,
      grain: BEACH_GRAIN,
      rope: BEACH_ROPE,
    }),
    beachTheme({
      card: '#1c2a35', // moonlit wet sand
      page: 'linear-gradient(180deg, #08131d 0%, #0f2232 55%, #2a2b28 100%)',
      pane: 'rgba(255, 255, 255, 0.06)',
      paneLine: 'rgba(214, 200, 170, 0.16)',
      text: '#f1e7d0', // sand, 13.1:1
      textSoft: '#b5c0c6', // 8.2:1
      primary: '#58bccb', // sea glass; dark ink on it 8.3:1
      onPrimary: '#0b1e27',
      accent: '#ff8f70',
      hairline: 'rgba(214, 200, 170, 0.2)',
      lip: 'rgba(255, 255, 255, 0.07)',
      shadow: 'rgba(0, 0, 0, 0.45)',
      shadowSoft: 'rgba(0, 0, 0, 0.3)',
      sun: '210, 225, 255',
      sky: 'rgba(88, 188, 203, 0.06)',
      waves: beachWaves('#58bccb', '#dff4ff'),
      grain: beachGrain('#d6c8aa'),
      rope: beachRope('#b5a27f'),
    })
  ),
  version: 3,
};

// Vapor: a e s t h e t i c. Midnight purple, hot pink, cyan, a striped sun and a perspective grid.
const VAPOR_NIGHT = '#160b2b';
const VAPOR_TEXT = '#f3e8ff'; // 15.9:1 on night
const VAPOR_TEXT_SOFT = '#b8a3dc'; // 8.3:1 on night
const VAPOR_PINK = '#ff4fd8'; // primary (dark text on it 5.6:1)
const VAPOR_CYAN = '#4ff0ff'; // accent
const VAPOR_GLOW =
  '0 0 0 1px rgba(255, 79, 216, 0.55), 0 0 22px rgba(255, 79, 216, 0.28), 0 0 44px rgba(79, 240, 255, 0.14), 0 12px 30px rgba(0, 0, 0, 0.5)';
const VAPOR_SUN = svgDataUrl(`
<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'>
  <defs>
    <linearGradient id='g' x1='0' y1='0' x2='0' y2='1'>
      <stop offset='0' stop-color='${VAPOR_PINK}'/><stop offset='.55' stop-color='#ff7ac8'/><stop offset='1' stop-color='#ffb347'/>
    </linearGradient>
    <clipPath id='c'>
      <rect x='0' y='0' width='120' height='62'/><rect x='0' y='66' width='120' height='10'/><rect x='0' y='80' width='120' height='8'/>
      <rect x='0' y='92' width='120' height='6'/><rect x='0' y='102' width='120' height='4'/><rect x='0' y='110' width='120' height='3'/>
    </clipPath>
  </defs>
  <circle cx='60' cy='60' r='54' fill='url(#g)' clip-path='url(#c)' opacity='.6'/>
</svg>`);
const VAPOR_GRID = svgDataUrl(`
<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 90' preserveAspectRatio='none'>
  <defs>
    <linearGradient id='f' x1='0' y1='0' x2='0' y2='1'>
      <stop offset='0' stop-color='${VAPOR_CYAN}' stop-opacity='0'/><stop offset='1' stop-color='${VAPOR_CYAN}' stop-opacity='.5'/>
    </linearGradient>
  </defs>
  <path fill='none' stroke='url(#f)' stroke-width='1'
    d='M-160 90 L200 -70 M-80 90 L200 -70 M0 90 L200 -70 M60 90 L200 -70 M120 90 L200 -70 M160 90 L200 -70 M200 90 L200 -70 M240 90 L200 -70 M280 90 L200 -70 M340 90 L200 -70 M400 90 L200 -70 M480 90 L200 -70 M560 90 L200 -70 M0 6 H400 M0 14 H400 M0 24 H400 M0 36 H400 M0 50 H400 M0 67 H400 M0 88 H400'/>
</svg>`);

/**
 * "Vapor": vaporwave. A midnight-purple card with a striped sunset sun, a
 * cyan perspective grid running off the bottom edge, a faint VHS scanline, a
 * few stars and a pink neon rim. No two cards are the same frame: the card's
 * random seeds decide whether it gets a sun at all and whether the grid
 * shows, then put the sun anywhere from a corner to setting behind the grid
 * at any size, tint and place the haze and scatter the stars. Hot-pink primary with dark text on it, cyan accent,
 * neon-glow controls, a wide techno sans.
 */
interface VaporColors {
  card: string;
  cardDeep: string;
  page: string;
  text: string;
  textSoft: string;
  primary: string;
  onPrimary: string;
  accent: string;
  /** "r, g, b" of the pink neon and of the cyan. */
  pink: string;
  cyan: string;
  glow: string;
  grid: string;
  /** Saturation and lightness of the sky at the top of the card. */
  skySL: string;
}
const vaporTheme = (c: VaporColors): UcThemeDefinition => ({
  id: 'vapor',
  name: 'Vapor',
  version: 3,
  author: 'Ultra Card',
  description:
    'Vaporwave: midnight purple, a striped sunset sun, a cyan perspective grid, VHS scanlines and a hot-pink neon rim. Every card is a different frame: some get the sun, some the grid, some both, some just stars.',
  icon: 'mdi:weather-sunset',
  source: 'builtin',
  tokens: {
    surface: 'glass',
    radius: 14,
    radius_sm: 10,
    blur: 10,
    border_width: 1,
    border_color: `rgba(${c.pink}, 0.55)`,
    shadow: c.glow,
    page_background: c.page,
    pane_background: `rgba(${c.pink}, 0.08)`,
    pane_border: `1px solid rgba(${c.pink}, 0.35)`,
    pane_shadow: `0 0 10px rgba(${c.pink}, 0.15), inset 0 0 12px rgba(${c.cyan}, 0.06)`,
    density: 'regular',
    accent: c.accent,
    font_family:
      "'Orbitron', 'Exo 2', 'Michroma', 'Audiowide', 'Trebuchet MS', system-ui, sans-serif",
    palette: {
      primary: c.primary,
      on_primary: c.onPrimary,
      accent: c.accent,
      card_bg: c.card,
      text: c.text,
      text_secondary: c.textSoft,
      divider: `rgba(${c.pink}, 0.3)`,
    },
  },
  card: {
    card_background: c.card,
    card_border_radius: 14,
    card_border_color: `rgba(${c.pink}, 0.55)`,
    card_border_width: 1,
    card_padding: 18,
    card_shadow_enabled: true,
    card_shadow_color: `rgba(${c.pink}, 0.28)`,
    card_shadow_horizontal: 0,
    card_shadow_vertical: 0,
    card_shadow_blur: 22,
    card_shadow_spread: 0,
  },
  modules: {
    button: { style: 'neon-glow' },
    bar: { bar_style: 'neon-glow' },
    slider_control: { slider_style: 'neon-glow' },
    spinbox: { button_style: 'neon-glow', button_shape: 'rounded' },
    popup: { trigger_button_style: 'neon-glow' },
    grid: { grid_style: 'style_17' },
    navigation: { nav_style: 'uc_minimal' },
    area_summary: { style_preset: 'graph_glow', accent_color: c.accent, tile_border_radius: 12 },
    auto_entity_list: { row_style: 'slim' },
    unifi: { rack_style: 'blueprint' },
    activity_feed: { feed_card_style: 'flat' },
    tabs: { style: 'modern' },
  },
  css: `
.card-container {
  /* This card's frame, from its seeds. */
  --v-s1: var(--uc-card-seed-1, 0.5);
  --v-s2: var(--uc-card-seed-2, 0.5);
  --v-s3: var(--uc-card-seed-3, 0.5);
  /* Sky: a sun on about two cards in five (size collapses to 0 when the seed
     misses), anywhere from high in one corner to setting low behind the grid,
     at anything from a small distant disc to a huge close one. */
  --v-sun: calc(clamp(0, (var(--v-s3) - 0.6) * 20, 1) * (64px + (1 - var(--v-s3)) * 300px));
  --v-sun-x: calc(-6% + var(--v-s1) * 112%);
  --v-sun-y: calc(-14% + var(--v-s2) * 84%);
  --v-haze: calc(190 + var(--v-s2) * 130); /* cyan .. violet .. pink */
  --v-haze-x: calc(10% + var(--v-s3) * 80%);
  /* The grid runs off the foot of about two cards in three; the others end in haze. */
  --v-horizon: calc(clamp(0, (var(--v-s1) - 0.34) * 20, 1) * (48px + var(--v-s2) * 40px));
  --v-sky: hsl(calc(250 + var(--v-s1) * 40) ${c.skySL});
  background-color: ${c.card} !important;
  /* Layers, top to bottom: grid at the foot, sun, three stars, haze, scanlines, night gradient. */
  background-image:
    ${c.grid},
    ${VAPOR_SUN},
    radial-gradient(circle 1.2px at calc(var(--v-s2) * 100%) calc(6% + var(--v-s1) * 30%), rgba(255, 255, 255, 0.9) 0, rgba(255, 255, 255, 0) 100%),
    radial-gradient(circle 1px at calc(var(--v-s3) * 100%) calc(4% + var(--v-s2) * 34%), rgba(255, 255, 255, 0.8) 0, rgba(255, 255, 255, 0) 100%),
    radial-gradient(circle 1.5px at calc(100% - var(--v-s1) * 100%) calc(8% + var(--v-s3) * 26%), rgba(${c.cyan}, 0.9) 0, rgba(${c.cyan}, 0) 100%),
    radial-gradient(ellipse at var(--v-haze-x) 110%, hsl(var(--v-haze) 100% 65% / 0.3) 0%, hsl(var(--v-haze) 100% 65% / 0) 55%),
    repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.07) 0 1px, rgba(0, 0, 0, 0) 1px 3px),
    linear-gradient(180deg, var(--v-sky) 0%, ${c.card} 55%, ${c.cardDeep} 100%) !important;
  background-repeat: no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, repeat, no-repeat !important;
  background-size: 100% var(--v-horizon), var(--v-sun) var(--v-sun), auto, auto, auto, auto, auto, auto !important;
  background-position: bottom center, var(--v-sun-x) var(--v-sun-y), 0 0, 0 0, 0 0, 0 0, 0 0, 0 0 !important;
  box-shadow: ${c.glow} !important;
  text-shadow: 0 0 8px rgba(${c.pink}, 0.25);
  letter-spacing: 0.03em;
}
`.trim(),
});
const vaporGlow = (pink: string, cyan: string, drop: string): string =>
  `0 0 0 1px rgba(${pink}, 0.55), 0 0 22px rgba(${pink}, 0.28), 0 0 44px rgba(${cyan}, 0.14), 0 12px 30px ${drop}`;
const vaporGrid = (line: string): string =>
  svgDataUrl(`
<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 90' preserveAspectRatio='none'>
  <defs>
    <linearGradient id='f' x1='0' y1='0' x2='0' y2='1'>
      <stop offset='0' stop-color='${line}' stop-opacity='0'/><stop offset='1' stop-color='${line}' stop-opacity='.6'/>
    </linearGradient>
  </defs>
  <path fill='none' stroke='url(#f)' stroke-width='1'
    d='M-160 90 L200 -70 M-80 90 L200 -70 M0 90 L200 -70 M60 90 L200 -70 M120 90 L200 -70 M160 90 L200 -70 M200 90 L200 -70 M240 90 L200 -70 M280 90 L200 -70 M340 90 L200 -70 M400 90 L200 -70 M480 90 L200 -70 M560 90 L200 -70 M0 6 H400 M0 14 H400 M0 24 H400 M0 36 H400 M0 50 H400 M0 67 H400 M0 88 H400'/>
</svg>`);

/**
 * Vapor by day and by night. Night: the midnight-purple original. Day: a
 * pastel sunset sky (pink, lilac and pool blue) with deep purple type, a
 * magenta primary and a teal grid.
 */
export const VAPOR_THEME: UcThemeDefinition = {
  ...lightDark(
    vaporTheme({
      card: '#fbeaff',
      cardDeep: '#e9e2ff',
      page: 'linear-gradient(180deg, #ffd7f1 0%, #dccfff 55%, #bdf1fb 100%)',
      text: '#2a1052', // 14.6:1
      textSoft: '#5e3f8c', // 7.6:1
      primary: '#b0168f', // white on it 6.3:1
      onPrimary: '#ffffff',
      accent: '#007f94',
      pink: '176, 22, 143',
      cyan: '0, 127, 148',
      glow: vaporGlow('176, 22, 143', '0, 127, 148', 'rgba(90, 30, 120, 0.18)'),
      grid: vaporGrid('#007f94'),
      skySL: '85% 92%',
    }),
    vaporTheme({
      card: VAPOR_NIGHT,
      cardDeep: '#0e0821',
      page: 'linear-gradient(180deg, #08041a 0%, #180b3a 55%, #2d1058 100%)',
      text: VAPOR_TEXT,
      textSoft: VAPOR_TEXT_SOFT,
      primary: VAPOR_PINK,
      onPrimary: '#1a0626',
      accent: VAPOR_CYAN,
      pink: '255, 79, 216',
      cyan: '79, 240, 255',
      glow: VAPOR_GLOW,
      grid: VAPOR_GRID,
      skySL: '62% 15%',
    })
  ),
  version: 4,
  description:
    'Vaporwave: a pastel sunset sky by day, midnight purple by night, a striped sunset sun, a perspective grid, VHS scanlines and a neon rim. Every card is a different frame.',
};

// Gummy: every card is a different flavour. The card sets --uc-card-hue and
// three --uc-card-seed-N values per instance (see ucThemeService.cardSeed);
// the ink is one dark plum that clears AA on every hue at this lightness
// (worst case 5.2:1 on blue).
const GUMMY_H = 'var(--uc-card-hue, 340)';
const GUMMY_INK = '#2a1838';
const GUMMY_INK_SOFT = '#35243f'; // 4.6:1 worst case
const GUMMY_PRIMARY = '#3a2350'; // liquorice: white on it 13.7:1
const gummy = (s: number, l: number, a?: number) =>
  a === undefined ? `hsl(${GUMMY_H} ${s}% ${l}%)` : `hsl(${GUMMY_H} ${s}% ${l}% / ${a})`;

/**
 * "Gummy": gummy-bear cards. Each card gets its own candy hue (dealt so that
 * neighbours never match) rendered as translucent jelly. The gloss is not a
 * stamp: a soft specular bloom with a hot core, a diagonal sheen band, a
 * floor reflection and the position of the light pool are all driven by the
 * card's random seeds, so every card catches the light differently.
 * Subsurface glow deepens toward the rim, a refraction line runs along the
 * bottom edge and the drop shadow is the card's own colour. No border: the
 * edge is only the light catching it. Nested surfaces
 * are smaller gummies with their own gloss. Dark-plum ink and liquorice
 * controls read on every flavour. Big soft radii, rounded type.
 */
interface GummyColors {
  /** Scale on every jelly lightness: 1 for daylight candy, lower for dark jewel tones. */
  light: number;
  /** Scale on the white glare (core, bloom, sheen): full on candy with dark ink, low under light ink at night. */
  glare: number;
  page: string;
  ink: string;
  inkSoft: string;
  primary: string;
  onPrimary: string;
  divider: string;
}
const gummyTheme = (c: GummyColors): UcThemeDefinition => {
  const g = (sat: number, l: number, a?: number): string => gummy(sat, Math.round(l * c.light), a);
  const w = (a: number): string => `rgba(255, 255, 255, ${+(a * c.glare).toFixed(3)})`;
  const bodyShadow = `inset 0 1px 0 rgba(255, 255, 255, 0.45), inset 0 -2px 0 rgba(255, 255, 255, 0.55), inset 0 0 0 3px ${g(92, 56, 0.42)}, inset 0 0 36px ${g(96, 46, 0.62)}, inset 0 -16px 22px ${g(96, 44, 0.5)}, 0 12px 26px ${g(80, 40, 0.42)}, 0 2px 6px ${g(80, 35, 0.35)}`;
  return {
    id: 'gummy',
    name: 'Gummy',
    version: 4,
    author: 'Ultra Card',
    description:
      'Gummy-bear cards: every card its own candy colour, rendered as translucent jelly that catches the light differently on each card. Dark-plum ink, liquorice controls.',
    icon: 'mdi:candy',
    source: 'builtin',
    tokens: {
      surface: 'glossy',
      radius: 26,
      radius_sm: 18,
      border_width: 0,
      border_color: 'transparent',
      shadow: bodyShadow,
      page_background: c.page,
      pane_background: `linear-gradient(180deg, ${g(90, 88)}, ${g(92, 78)})`,
      pane_border: 'none',
      pane_shadow: `inset 0 -1px 0 ${w(0.6)}, inset 0 0 0 2px ${g(90, 66, 0.3)}, inset 0 0 12px ${g(95, 55, 0.45)}, inset 0 -6px 10px ${g(95, 50, 0.4)}, 0 3px 8px ${g(80, 40, 0.25)}`,
      density: 'comfortable',
      accent: `hsl(calc(${GUMMY_H} + 40) 90% 52%)`,
      font_family:
        "'Baloo 2', 'Fredoka', 'Nunito', 'Varela Round', 'Quicksand', system-ui, sans-serif",
      palette: {
        primary: c.primary,
        on_primary: c.onPrimary,
        accent: `hsl(calc(${GUMMY_H} + 40) 90% 52%)`,
        card_bg: g(88, 72),
        text: c.ink,
        text_secondary: c.inkSoft,
        divider: c.divider,
      },
    },
    card: {
      card_background: g(88, 72),
      card_border_radius: 26,
      card_border_color: 'transparent',
      card_border_width: 0,
      card_padding: 20,
      card_shadow_enabled: true,
      card_shadow_color: g(80, 40, 0.42),
      card_shadow_horizontal: 0,
      card_shadow_vertical: 12,
      card_shadow_blur: 26,
      card_shadow_spread: 0,
    },
    modules: {
      button: { style: 'glossy' },
      bar: { bar_style: 'glossy' },
      slider_control: { slider_style: 'glossy' },
      spinbox: { button_style: 'glossy', button_shape: 'circle' },
      popup: { trigger_button_style: 'glossy' },
      grid: { grid_style: 'style_14' },
      navigation: { nav_style: 'uc_ios_glass' },
      area_summary: { style_preset: 'iconic_soft', tile_border_radius: 20 },
      auto_entity_list: { row_style: 'card' },
      unifi: { rack_style: 'light' },
      activity_feed: { feed_card_style: 'elevated' },
      tabs: { style: 'switch_2' },
    },
    css: `
.card-container {
  /* Companions that must follow the per-card hue rather than a fixed palette. */
  --secondary-background-color: ${g(90, 86)};
  --primary-background-color: ${g(90, 82)};
  --input-fill-color: ${g(90, 86)};
  --mdc-select-fill-color: ${g(90, 86)};
  --mdc-text-field-fill-color: ${g(90, 86)};
  --mdc-theme-surface: ${g(88, 72)};
  /* Where this card catches the light, from its own seeds. */
  --g-s1: var(--uc-card-seed-1, 0.5);
  --g-s2: var(--uc-card-seed-2, 0.5);
  --g-s3: var(--uc-card-seed-3, 0.5);
  --g-x: calc(14% + var(--g-s1) * 56%);
  --g-y: calc(3% + var(--g-s2) * 14%);
  --g-w: calc(22% + var(--g-s3) * 26%);
  --g-h: calc(9% + var(--g-s2) * 10%);
  --g-a: calc(96deg + var(--g-s3) * 48deg);
  --g-p: calc(28% + var(--g-s1) * 30%);
  background-color: ${g(88, 72)} !important;
  /* Layers, top to bottom: hot core, specular bloom, sheen band, floor reflection, saturated pool, jelly body. */
  background-image:
    radial-gradient(ellipse calc(var(--g-w) * 0.32) calc(var(--g-h) * 0.42) at calc(var(--g-x) - var(--g-w) * 0.14) calc(var(--g-y) + 1%), ${w(0.9)} 0%, ${w(0.7)} 45%, rgba(255, 255, 255, 0) 100%),
    radial-gradient(ellipse var(--g-w) var(--g-h) at var(--g-x) var(--g-y), ${w(0.6)} 0%, ${w(0.2)} 45%, rgba(255, 255, 255, 0) 100%),
    linear-gradient(var(--g-a), rgba(255, 255, 255, 0) calc(var(--g-p) - 14%), ${w(0.2)} var(--g-p), rgba(255, 255, 255, 0) calc(var(--g-p) + 12%)),
    radial-gradient(ellipse calc(18% + var(--g-s2) * 16%) 8% at calc(56% + var(--g-s3) * 34%) 95%, rgba(255, 255, 255, 0.42) 0%, rgba(255, 255, 255, 0) 100%),
    radial-gradient(ellipse 70% 45% at calc(30% + var(--g-s1) * 40%) 108%, ${g(95, 58, 0.9)} 0%, ${g(95, 58, 0)} 70%),
    radial-gradient(ellipse 110% 75% at calc(35% + var(--g-s2) * 30%) 45%, ${g(86, 80)} 0%, ${g(90, 72)} 60%, ${g(94, 62)} 100%) !important;
  border: none !important;
  box-shadow: ${bodyShadow} !important;
}
/* Nested surfaces are smaller gummies: lighter body, their own bloom and sheen, the same glowing rim. */
[style*="--uc-design-surface"] {
  background-color: ${g(90, 84)};
  background-image:
    radial-gradient(ellipse calc(14% + var(--g-s3) * 14%) 45% at calc(10% + var(--g-s2) * 30%) 0%, ${w(0.65)} 0%, ${w(0)} 100%),
    linear-gradient(calc(100deg + var(--g-s1) * 40deg), ${w(0)} 35%, ${w(0.18)} 50%, ${w(0)} 62%),
    linear-gradient(180deg, ${g(90, 88)}, ${g(92, 78)});
  box-shadow: inset 0 -1px 0 ${w(0.6)}, inset 0 0 0 2px ${g(90, 66, 0.3)}, inset 0 0 12px ${g(95, 55, 0.45)}, inset 0 -6px 10px ${g(95, 50, 0.4)}, 0 3px 8px ${g(80, 40, 0.25)};
}
`.trim(),
  };
};

/**
 * Gummy by day and by night: bright candy jelly with plum ink in light mode,
 * deep jewel-toned jelly with cream ink in dark mode (the jelly is dark
 * enough on every hue, yellow included, for the cream to clear AA).
 */
export const GUMMY_THEME: UcThemeDefinition = {
  ...lightDark(
    gummyTheme({
      light: 1,
      glare: 1,
      page: '#f7f3ec',
      ink: GUMMY_INK,
      inkSoft: GUMMY_INK_SOFT,
      primary: GUMMY_PRIMARY,
      onPrimary: '#ffffff',
      divider: 'rgba(42, 24, 56, 0.18)',
    }),
    gummyTheme({
      light: 0.32,
      // White glare under cream type washed it out (1.1:1); a dimmer gleam keeps the jelly look.
      glare: 0.35,
      page: '#120d16',
      ink: '#fff1fb',
      inkSoft: '#f0dcf3',
      primary: '#ffd9f1', // candy cream; plum on it 13:1
      onPrimary: GUMMY_INK,
      divider: 'rgba(255, 241, 251, 0.18)',
    })
  ),
  version: 5,
};

// Wood: a wall of varnished mahogany planks with pale maple controls.
const WOOD_BASE = '#5a3218'; // mahogany (palette base)
const WOOD_INK = '#f3e4c8'; // cream (8.4:1 on mahogany)
const WOOD_INK_SOFT = '#d9bd97'; // sand (5.8:1 on mahogany)
const WOOD_MAPLE = '#e6c08f'; // primary: pale maple controls
const WOOD_ON_MAPLE = '#3a2210'; // 8.7:1 on maple
const WOOD_AMBER = '#e0953f'; // accent: amber indicator (5.2:1 on mahogany)
const WOOD_EDGE = '#2a160a'; // routed edge
const WOOD_PLANK_W = 52;
/**
 * Four planks, tiling both ways. Vertical grain is fractal noise stretched
 * along Y (high X frequency, very low Y frequency): dark figure, paler
 * streaks and a fine pore. Each seam is a dark gap with a lit edge; two
 * knots sit in the field so a sweep of cards shows them in different places.
 */
interface WoodPlankColors {
  base: string;
  /** feColorMatrix colour rows for the dark figure and the pale streaks. */
  figure: string;
  streak: string;
  knot: string;
  seam: string;
  seamLit: string;
}
/**
 * A knot: a dark rim around a paler heart with growth rings, edges roughened
 * with fine noise so no line is a perfect ellipse, and a long dark tail where
 * the grain gathers above and below it.
 */
const woodKnot = (cx: number, cy: number, s: number, k: string): string => `
  <g transform='translate(${cx} ${cy}) scale(${s})'>
    <ellipse rx='11' ry='46' fill='url(#kh)'/>
    <ellipse rx='8' ry='12.5' fill='url(#kc)' filter='url(#kr)'/>
    <g fill='none' stroke='${k}' filter='url(#kr)'>
      <ellipse rx='8' ry='12.5' stroke-opacity='.85' stroke-width='1.8'/>
      <ellipse rx='6.5' ry='10.5' stroke-opacity='.4' stroke-width='.9'/>
      <ellipse rx='4.6' ry='7.5' stroke-opacity='.45' stroke-width='.8'/>
      <ellipse rx='2.8' ry='4.6' stroke-opacity='.5' stroke-width='.7'/>
      <path d='M-0.6 -2.5 L0.4 0.5 L-0.3 3' stroke-opacity='.7' stroke-width='.6'/>
    </g>
  </g>`;
/**
 * Where the grain parts round a knot: a displacement map (red above 0.5
 * pulls from the right, below from the left) that bends the grain lines out
 * around each knot and back, like real timber.
 */
const woodKnotFlow = (cx: number, cy: number, s: number): string => `
  <g transform='translate(${cx} ${cy}) scale(${s})'>
    <ellipse cx='-10' rx='14' ry='70' fill='url(#kl)'/>
    <ellipse cx='10' rx='14' ry='70' fill='url(#kR)'/>
  </g>`;
const WOOD_KNOTS: ReadonlyArray<[number, number, number]> = [
  [78, 140, 1],
  [182, 420, 0.8],
];
const woodPlanks = (w: WoodPlankColors): string =>
  svgDataUrl(`
<svg xmlns='http://www.w3.org/2000/svg' width='${WOOD_PLANK_W * 4}' height='600'>
  <defs>
    <radialGradient id='kl'><stop offset='0' stop-color='rgb(235,128,0)'/><stop offset='1' stop-color='rgb(128,128,0)' stop-opacity='0'/></radialGradient>
    <radialGradient id='kR'><stop offset='0' stop-color='rgb(21,128,0)'/><stop offset='1' stop-color='rgb(128,128,0)' stop-opacity='0'/></radialGradient>
    <radialGradient id='kc'><stop offset='0' stop-color='${w.knot}' stop-opacity='.75'/><stop offset='.5' stop-color='${w.knot}' stop-opacity='.45'/><stop offset='.9' stop-color='${w.knot}' stop-opacity='.6'/><stop offset='1' stop-color='${w.knot}' stop-opacity='.2'/></radialGradient>
    <radialGradient id='kh'><stop offset='0' stop-color='${w.knot}' stop-opacity='.45'/><stop offset='.4' stop-color='${w.knot}' stop-opacity='.18'/><stop offset='1' stop-color='${w.knot}' stop-opacity='0'/></radialGradient>
    <filter id='kr' x='-50%' y='-50%' width='200%' height='200%'>
      <feTurbulence type='fractalNoise' baseFrequency='0.35' numOctaves='2' seed='3' result='n'/>
      <feDisplacementMap in='SourceGraphic' in2='n' scale='2.2' xChannelSelector='R' yChannelSelector='G'/>
    </filter>
    <filter id='d' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'>
      <feGaussianBlur in='SourceGraphic' stdDeviation='4' result='m'/>
      <feTurbulence type='fractalNoise' baseFrequency='0.16 0.0035' numOctaves='4' seed='5' stitchTiles='stitch'/>
      <feColorMatrix values='${w.figure}  1.7 0 0 0 -0.7' result='g'/>
      <feDisplacementMap in='g' in2='m' scale='44' xChannelSelector='R' yChannelSelector='G'/>
    </filter>
    <filter id='l' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'>
      <feGaussianBlur in='SourceGraphic' stdDeviation='4' result='m'/>
      <feTurbulence type='fractalNoise' baseFrequency='0.09 0.005' numOctaves='3' seed='13' stitchTiles='stitch'/>
      <feColorMatrix values='${w.streak}  1.4 0 0 0 -0.9' result='g'/>
      <feDisplacementMap in='g' in2='m' scale='44' xChannelSelector='R' yChannelSelector='G'/>
    </filter>
    <filter id='p' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'>
      <feTurbulence type='fractalNoise' baseFrequency='0.9 0.9' numOctaves='1' seed='2' stitchTiles='stitch'/>
      <feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.3 0 0 0 -0.08'/>
    </filter>
    <g id='m'><rect width='100%' height='100%' fill='rgb(128,128,0)'/>${WOOD_KNOTS.map(([x, y, k]) => woodKnotFlow(x, y, k)).join('')}</g>
  </defs>
  <rect width='100%' height='100%' fill='${w.base}'/>
  <g filter='url(#l)'><use href='#m'/></g>
  <g filter='url(#d)'><use href='#m'/></g>
  <rect width='100%' height='100%' filter='url(#p)'/>
  ${WOOD_KNOTS.map(([x, y, k]) => woodKnot(x, y, k, w.knot)).join('')}
  <g>
    <rect x='0' y='0' width='2' height='100%' fill='${w.seam}' fill-opacity='.85'/><rect x='2' y='0' width='1' height='100%' fill='${w.seamLit}' fill-opacity='.3'/>
    <rect x='52' y='0' width='2' height='100%' fill='${w.seam}' fill-opacity='.85'/><rect x='54' y='0' width='1' height='100%' fill='${w.seamLit}' fill-opacity='.3'/>
    <rect x='104' y='0' width='2' height='100%' fill='${w.seam}' fill-opacity='.85'/><rect x='106' y='0' width='1' height='100%' fill='${w.seamLit}' fill-opacity='.3'/>
    <rect x='156' y='0' width='2' height='100%' fill='${w.seam}' fill-opacity='.85'/><rect x='158' y='0' width='1' height='100%' fill='${w.seamLit}' fill-opacity='.3'/>
    <rect x='51' y='0' width='1' height='100%' fill='${w.seam}' fill-opacity='.35'/><rect x='103' y='0' width='1' height='100%' fill='${w.seam}' fill-opacity='.35'/>
    <rect x='155' y='0' width='1' height='100%' fill='${w.seam}' fill-opacity='.35'/><rect x='207' y='0' width='1' height='100%' fill='${w.seam}' fill-opacity='.35'/>
  </g>
</svg>`);
const WOOD_PLANKS = woodPlanks({
  base: WOOD_BASE,
  figure: '0 0 0 0 0.12  0 0 0 0 0.05  0 0 0 0 0.01',
  streak: '0 0 0 0 0.85  0 0 0 0 0.55  0 0 0 0 0.3',
  knot: '#1f0f05',
  seam: '#1a0d05',
  seamLit: '#c48a55',
});

/**
 * "Wood": a wall of varnished mahogany planks. Real procedural grain runs
 * down each board, seams are dark gaps with a lit edge, knots sit in the
 * field, and a varnish sheen and vignette sit over the whole card. The
 * planks are offset per card from its seeds, so a column of cards reads as
 * different stretches of the same wall. Controls are pale maple with dark
 * type, the accent an amber indicator, nested surfaces are dark routed
 * recesses. Cream ink, an editorial serif.
 */
interface WoodColors {
  base: string;
  edge: string;
  page: string;
  ink: string;
  inkSoft: string;
  primary: string;
  onPrimary: string;
  accent: string;
  divider: string;
  planks: string;
  /** Recess gradient stops and shadows. */
  recessTop: string;
  recessBottom: string;
  recessShadow: string;
  /** "r, g, b" of the warm light catch on edges and the varnish. */
  lit: string;
  litVarnish: string;
  drop: string;
  vignette: string;
  textShadow: string;
}
const woodTheme = (c: WoodColors): UcThemeDefinition => ({
  id: 'wood',
  name: 'Wood',
  version: 3,
  author: 'Ultra Card',
  description:
    'Varnished mahogany planks with real grain, seams and knots, offset per card. Pale maple controls, amber indicators, routed recesses.',
  icon: 'mdi:tree',
  source: 'builtin',
  tokens: {
    surface: 'neumorphic',
    radius: 12,
    radius_sm: 10,
    border_width: 1,
    border_color: c.edge,
    shadow: `inset 0 1px 0 rgba(${c.lit}, 0.18), inset 0 -1px 0 rgba(0, 0, 0, 0.5), 0 10px 24px ${c.drop}`,
    page_background: c.page,
    pane_background: `linear-gradient(180deg, ${c.recessTop} 0%, ${c.recessBottom} 100%)`,
    pane_border: `1px solid ${c.edge}`,
    pane_shadow: `inset 0 2px 6px ${c.recessShadow}, inset 0 -1px 0 rgba(${c.lit}, 0.12), 0 1px 0 rgba(${c.lit}, 0.16)`,
    density: 'regular',
    accent: c.accent,
    font_family: "'Lora', 'Merriweather', 'Source Serif 4', Georgia, 'Times New Roman', serif",
    palette: {
      primary: c.primary,
      on_primary: c.onPrimary,
      accent: c.accent,
      card_bg: c.base,
      text: c.ink,
      text_secondary: c.inkSoft,
      divider: c.divider,
    },
  },
  card: {
    card_background: c.base,
    card_border_radius: 12,
    card_border_color: c.edge,
    card_border_width: 1,
    card_padding: 18,
    card_shadow_enabled: true,
    card_shadow_color: `${c.drop}`,
    card_shadow_horizontal: 0,
    card_shadow_vertical: 10,
    card_shadow_blur: 24,
    card_shadow_spread: 0,
  },
  modules: {
    button: { style: 'embossed' },
    bar: { bar_style: 'embossed' },
    slider_control: { slider_style: 'embossed' },
    spinbox: { button_style: 'embossed', button_shape: 'rounded' },
    popup: { trigger_button_style: 'embossed' },
    grid: { grid_style: 'style_12' },
    navigation: { nav_style: 'uc_minimal' },
    area_summary: { style_preset: 'iconic_soft', accent_color: c.accent, tile_border_radius: 10 },
    auto_entity_list: { row_style: 'card' },
    unifi: { rack_style: 'dark' },
    activity_feed: { feed_card_style: 'elevated' },
    tabs: { style: 'simple_3' },
  },
  css: `
.card-container {
  /* Which stretch of the wall this card shows. */
  --w-s1: var(--uc-card-seed-1, 0.5);
  --w-s2: var(--uc-card-seed-2, 0.5);
  background-color: ${c.base} !important;
  /* Layers, top to bottom: vignette, varnish sheen, planks. */
  background-image:
    radial-gradient(ellipse 120% 95% at 50% 40%, rgba(0, 0, 0, 0) 55%, ${c.vignette} 100%),
    linear-gradient(180deg, rgba(${c.litVarnish}, 0.14) 0%, rgba(${c.litVarnish}, 0) 40%, rgba(0, 0, 0, 0) 70%, rgba(0, 0, 0, 0.16) 100%),
    ${c.planks} !important;
  background-repeat: no-repeat, no-repeat, repeat !important;
  background-size: auto, auto, ${WOOD_PLANK_W * 4}px 600px !important;
  background-position: 0 0, 0 0, calc(var(--w-s1) * ${WOOD_PLANK_W * 4}px) calc(var(--w-s2) * 600px) !important;
  border: 1px solid ${c.edge} !important;
  box-shadow:
    inset 0 1px 0 rgba(${c.lit}, 0.18),
    inset 0 -1px 0 rgba(0, 0, 0, 0.5),
    inset 1px 0 0 rgba(${c.lit}, 0.06),
    inset -1px 0 0 rgba(0, 0, 0, 0.3),
    0 10px 24px ${c.drop} !important;
  text-shadow: ${c.textShadow};
}
/* Nested surfaces are routed recesses: dark, with a lit lower lip like the slider tracks. */
[style*="--uc-design-surface"] {
  background-image: linear-gradient(180deg, ${c.recessTop} 0%, ${c.recessBottom} 100%);
  box-shadow: inset 0 2px 6px ${c.recessShadow}, inset 0 -1px 0 rgba(${c.lit}, 0.12), 0 1px 0 rgba(${c.lit}, 0.16);
}
`.trim(),
});
/**
 * Wood in both lights: pale oak planks with walnut ink and controls by day,
 * the varnished mahogany wall with maple controls by night.
 */
export const WOOD_THEME: UcThemeDefinition = {
  ...lightDark(
    woodTheme({
      base: '#d8b78c', // oak
      edge: '#9c7449',
      page: '#efe5d4',
      ink: '#2b170a', // 9.9:1 on oak
      inkSoft: '#4f3219', // 6.8:1
      primary: '#5a3218', // walnut; cream on it 8.4:1
      onPrimary: '#f3e4c8',
      accent: '#8a4a0f', // 4.9:1 on oak
      divider: 'rgba(43, 23, 10, 0.18)',
      planks: woodPlanks({
        base: '#d8b78c',
        figure: '0 0 0 0 0.45  0 0 0 0 0.27  0 0 0 0 0.12',
        streak: '0 0 0 0 1  0 0 0 0 0.93  0 0 0 0 0.8',
        knot: '#5a3518',
        seam: '#6b4423',
        seamLit: '#fff3dc',
      }),
      recessTop: '#c4a074',
      recessBottom: '#d6b58b',
      recessShadow: 'rgba(70, 40, 15, 0.45)',
      lit: '255, 248, 230',
      litVarnish: '255, 250, 235',
      drop: 'rgba(80, 50, 20, 0.22)',
      vignette: 'rgba(90, 55, 20, 0.22)',
      textShadow: '0 1px 0 rgba(255, 245, 225, 0.35)',
    }),
    woodTheme({
      base: WOOD_BASE,
      edge: WOOD_EDGE,
      page: '#1f120a',
      ink: WOOD_INK,
      inkSoft: WOOD_INK_SOFT,
      primary: WOOD_MAPLE,
      onPrimary: WOOD_ON_MAPLE,
      accent: WOOD_AMBER,
      divider: 'rgba(243, 228, 200, 0.16)',
      planks: WOOD_PLANKS,
      recessTop: '#24120a',
      recessBottom: '#3b2010',
      recessShadow: 'rgba(0, 0, 0, 0.75)',
      lit: '255, 200, 140',
      litVarnish: '255, 210, 150',
      drop: 'rgba(20, 8, 2, 0.55)',
      vignette: 'rgba(20, 8, 2, 0.5)',
      textShadow: '0 1px 0 rgba(0, 0, 0, 0.45)',
    })
  ),
  version: 3,
  description:
    'Wooden planks with real grain, seams and knots, offset per card: pale oak with walnut controls by day, varnished mahogany with maple controls by night.',
};

// Neumorphism: one material, lit from the top-left. Everything is the same
// colour as the surface it sits on and reads only through two shadows, a
// light one toward the light and a dark one away from it. Raised elements
// extrude, panels recess.
interface NeuPalette {
  surface: string;
  light: string;
  dark: string;
  text: string;
  textSoft: string;
  primary: string;
  onPrimary: string;
  accent: string;
}
const NEU_LIGHT: NeuPalette = {
  surface: '#e4e8ef',
  light: '#ffffff',
  dark: '#b8c2d3',
  text: '#3b4656', // 7.7:1
  textSoft: '#56637a', // 4.9:1
  primary: '#4f63d2', // white on it 5.5:1
  onPrimary: '#ffffff',
  accent: '#4f63d2',
};
const NEU_DARK: NeuPalette = {
  surface: '#2a2e35',
  light: '#3c424c',
  dark: '#131519',
  text: '#e8ecf2', // 11.5:1
  textSoft: '#aab3c2', // 6.5:1
  primary: '#8b9cff', // dark on it 7.5:1
  onPrimary: '#10142a',
  accent: '#8b9cff',
};

function neumorphicTheme(
  id: string,
  name: string,
  icon: string,
  mode: 'light' | 'dark',
  c: NeuPalette
): UcThemeDefinition {
  // Neumorphism is one material: the theme paints the page in the card
  // colour (page_background) so the card's shadows fall on the same surface
  // they are cut from. A faint 1px rim keeps the edge legible if someone
  // sets a different view background on purpose.
  const rim =
    mode === 'light'
      ? 'inset 1px 1px 0 rgba(255, 255, 255, 0.9), inset -1px -1px 0 rgba(0, 0, 0, 0.08)'
      : 'inset 1px 1px 0 rgba(255, 255, 255, 0.06), inset -1px -1px 0 rgba(0, 0, 0, 0.3)';
  const raised = `${rim}, 10px 10px 22px ${c.dark}, -10px -10px 22px ${c.light}`;
  const raisedSm = `5px 5px 12px ${c.dark}, -5px -5px 12px ${c.light}`;
  const recessed = `inset 5px 5px 10px ${c.dark}, inset -5px -5px 10px ${c.light}`;
  return {
    id,
    name,
    version: 1,
    author: 'Ultra Card',
    description:
      mode === 'light'
        ? 'Soft UI in a pale grey: one material lit from the top-left, raised cards and controls, recessed panels, no lines anywhere.'
        : 'Soft UI in charcoal: one material lit from the top-left, raised cards and controls, recessed panels, no lines anywhere.',
    icon,
    source: 'builtin',
    tokens: {
      surface: 'neumorphic',
      radius: 22,
      radius_sm: 16,
      border_width: 0,
      border_color: 'transparent',
      shadow: raised,
      page_background: c.surface,
      pane_background: c.surface,
      pane_border: 'none',
      pane_shadow: recessed,
      density: 'comfortable',
      accent: c.accent,
      font_family: "'Nunito', 'Poppins', 'Quicksand', 'Varela Round', system-ui, sans-serif",
      palette: {
        primary: c.primary,
        on_primary: c.onPrimary,
        accent: c.accent,
        card_bg: c.surface,
        text: c.text,
        text_secondary: c.textSoft,
        divider: 'transparent',
      },
    },
    card: {
      card_background: c.surface,
      card_border_radius: 22,
      card_border_color: 'transparent',
      card_border_width: 0,
      card_padding: 22,
      card_shadow_enabled: true,
      card_shadow_color: c.dark,
      card_shadow_horizontal: 10,
      card_shadow_vertical: 10,
      card_shadow_blur: 22,
      card_shadow_spread: 0,
    },
    modules: {
      button: { style: 'neumorphic' },
      bar: { bar_style: 'neumorphic' },
      slider_control: { slider_style: 'neumorphic' },
      spinbox: { button_style: 'neumorphic', button_shape: 'circle' },
      popup: { trigger_button_style: 'neumorphic' },
      grid: { grid_style: 'style_19' },
      navigation: { nav_style: 'uc_neumorphic' },
      area_summary: { style_preset: 'iconic_soft', accent_color: c.accent, tile_border_radius: 18 },
      auto_entity_list: { row_style: 'card' },
      unifi: { rack_style: mode === 'light' ? 'light' : 'dark' },
      activity_feed: { feed_card_style: 'flat' },
      tabs: { style: 'switch_2' },
    },
    css: `
.card-container {
  --secondary-background-color: ${c.surface};
  --primary-background-color: ${c.surface};
  --input-fill-color: ${c.surface};
  --mdc-select-fill-color: ${c.surface};
  --mdc-text-field-fill-color: ${c.surface};
  --divider-color: transparent;
  background-color: ${c.surface} !important;
  /* A barely-there sheen toward the light so the slab reads as a solid, not a flat fill. */
  background-image: linear-gradient(145deg, ${c.light}22 0%, ${c.surface}00 45%, ${c.dark}1f 100%) !important;
  border: none !important;
  box-shadow: ${raised} !important;
}
/* Nested surfaces are the same material, recessed into the slab. */
[style*="--uc-design-surface"] {
  background-image: linear-gradient(${c.surface}, ${c.surface});
  border: none;
  box-shadow: ${recessed};
}
/* Hairlines vanish: neumorphism draws edges with light, not lines. */
.card-container hr,
.card-container [class*="divider"]:empty,
.card-container [class*="separator"]:empty {
  border-color: transparent;
  background: transparent;
  box-shadow: ${raisedSm};
}
`.trim(),
  };
}

/** One Neumorphic theme: pale grey while HA is light, charcoal while it is dark. */
export const NEUMORPHIC_THEME: UcThemeDefinition = {
  ...lightDark(
    neumorphicTheme('neumorphic', 'Neumorphic', 'mdi:circle-opacity', 'light', NEU_LIGHT),
    neumorphicTheme('neumorphic', 'Neumorphic', 'mdi:circle-opacity', 'dark', NEU_DARK)
  ),
  version: 2,
  description:
    'Soft UI: one material lit from the top-left, raised cards and controls, recessed panels, no lines anywhere. Pale grey in light mode, charcoal in dark mode.',
};

/**
 * Retired built-in ids and the theme that replaced them, so cards saved with
 * an old id keep their look.
 */
export const UC_THEME_ID_ALIASES: Readonly<Record<string, string>> = {
  'neumorphic-light': 'neumorphic',
  'neumorphic-dark': 'neumorphic',
};

export const BUILTIN_THEMES: readonly UcThemeDefinition[] = [
  HA_NATIVE_THEME,
  GLASS_THEME,
  BOLD_THEME,
  MONOCHROME_THEME,
  MATERIAL_THEME,
  FLUENT_THEME,
  NEUMORPHIC_THEME,
  LIQUID_GLASS_THEME,
  HILLARY_THEME,
  MOOSE_THEME,
  METALLIC_THEME,
  BEACH_THEME,
  VAPOR_THEME,
  GUMMY_THEME,
  WOOD_THEME,
  GREEN_TERMINAL_THEME,
  DOOM_THEME,
];
