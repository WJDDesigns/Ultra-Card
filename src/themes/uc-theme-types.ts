import type { UltraCardConfig } from '../types';
import type { UcSurfaceRecipe, UcSurfaceRole } from '../utils/uc-surface-recipes';

/**
 * Ultra Card theme format.
 *
 * A theme owns the layer Home Assistant themes cannot express: the surface
 * treatment (glass, neumorphic, flat...), density, and the per-module style
 * presets that Ultra Card modules expose. Colours default to HA theme
 * variables so a theme layers on top of whatever HACS theme is active; a
 * theme may optionally pin its own palette.
 *
 * Resolution order (most specific wins):
 *   explicit module value → card `uc_theme` → global default → HA Native
 */

export type UcThemeSurface = 'flat' | 'glass' | 'neumorphic' | 'glossy' | 'outline' | 'minimal';

export type UcThemeDensity = 'compact' | 'regular' | 'comfortable';

export type UcThemeSource = 'builtin' | 'official' | 'community' | 'local';

export type UcThemePaletteKey =
  | 'primary'
  | 'accent'
  | 'card_bg'
  | 'text'
  | 'text_secondary'
  | 'divider'
  /** Text drawn on top of `primary` (HA's `--text-primary-color`). Derived from `primary` when omitted. */
  | 'on_primary';

export interface UcThemeTokens {
  surface: UcThemeSurface;
  /** Card / large control radius in px. */
  radius: number;
  /** Small control radius (buttons, chips) in px. Defaults to `radius / 2`. */
  radius_sm?: number | undefined;
  /** Backdrop blur in px for glass surfaces. */
  blur?: number | undefined;
  border_width?: number | undefined;
  /** Any CSS colour; may reference HA variables. */
  border_color?: string | undefined;
  /** Full `box-shadow` value. */
  shadow?: string | undefined;
  density?: UcThemeDensity | undefined;
  /** Accent handed to modules that take one (`accent_color`). */
  accent?: string | undefined;
  font_family?: string | undefined;
  /** Optional palette overrides mapped onto HA variables on the card host. */
  palette?: Partial<Record<UcThemePaletteKey, string>> | undefined;
  /**
   * 0..1 desaturation applied to the whole card (1 = true monochrome). This
   * is the only token that reaches into module colours a user set explicitly
   * (bar colours, gauge gradients, icon colours), which is exactly what a
   * monochrome theme is for. Images and camera feeds are desaturated too.
   */
  grayscale?: number | undefined;
  /**
   * Full CSS `filter` chain applied to the whole card, for looks a single
   * grayscale cannot express (a phosphor tint: `grayscale(1) sepia(1)
   * hue-rotate(80deg) saturate(2.5)`). Only colour functions are accepted:
   * grayscale, sepia, saturate, hue-rotate, brightness, contrast, invert,
   * opacity. Takes precedence over `grayscale` when both are set.
   */
  color_filter?: string | undefined;
  /**
   * Inner panes: the rows, tiles, chips and tracks modules draw inside the
   * card. Modules read `--uc-pane-bg`, `--uc-pane-border` and
   * `--uc-pane-shadow` with their own look as the fallback, so a theme owns
   * every layer, not just the card chrome. Unset tokens are derived from
   * `surface`. A background may be a colour or gradient list.
   */
  pane_background?: string | undefined;
  pane_border?: string | undefined;
  pane_shadow?: string | undefined;
  /**
   * The Lovelace view behind the card. Materials that only read against a
   * matching page (neumorphism, wood, metal) set this; it is written as
   * `--lovelace-background` on the view root while a themed card is on
   * screen and removed when the last one leaves. A view `background:` in
   * the dashboard config still wins, and the Hub has a switch to turn page
   * painting off. A colour or gradient list.
   */
  page_background?: string | undefined;
  /**
   * Optional page background for tall, narrow (portrait) screens such as
   * phones. A wide photo cropped to fill a phone shows only a zoomed-in
   * slice of it, so photo themes can supply a portrait framing here.
   * Falls back to `page_background`.
   */
  page_background_portrait?: string | undefined;
  /**
   * Surface recipe per role for modules that defer to the theme
   * (`'theme'`): what a button, a bar track, a bar fill and an inner pane
   * are painted like. Unset roles derive from `surface`
   * (`recipesFromSurface`). A per-module value in `modules` still wins, so
   * a theme can say "controls are glass" once and override one module.
   */
  recipes?: Partial<Record<UcSurfaceRole, UcSurfaceRecipe>> | undefined;
  /**
   * The theme paints its rim light and specular from the shared light
   * (`--uc-light-*`, see uc-light-source-service). `angle` is the theme's
   * own light when the card leaves the source on Fixed (CSS gradient angle;
   * 135 = from the top-left). Only themes that declare this show the
   * "Light & glass" settings in the card editor.
   */
  light?: { angle?: number | undefined } | undefined;
  /**
   * The theme reads the shared light (`--uc-light-*`) like a glass theme but
   * has no glass (Metallic): its sectors and rim turn with the light. The
   * light comes from the same Hub settings, Fixed angle or the Sun only, and
   * no glass variables are written for it.
   */
  light_only?: { angle?: number | undefined } | undefined;
}

/** Card chrome keys a theme may set. Same shape as `UltraCardConfig.card_*`. */
export type UcThemeCardChromeKey =
  | 'card_transparent'
  | 'card_background'
  | 'card_border_radius'
  | 'card_border_color'
  | 'card_border_width'
  | 'card_padding'
  | 'card_shadow_enabled'
  | 'card_shadow_color'
  | 'card_shadow_horizontal'
  | 'card_shadow_vertical'
  | 'card_shadow_blur'
  | 'card_shadow_spread';

export type UcThemeCardChrome = Partial<Pick<UltraCardConfig, UcThemeCardChromeKey>>;

export const UC_THEME_CARD_CHROME_KEYS: readonly UcThemeCardChromeKey[] = [
  'card_transparent',
  'card_background',
  'card_border_radius',
  'card_border_color',
  'card_border_width',
  'card_padding',
  'card_shadow_enabled',
  'card_shadow_color',
  'card_shadow_horizontal',
  'card_shadow_vertical',
  'card_shadow_blur',
  'card_shadow_spread',
];

/**
 * Per-module defaults keyed by module `type`, e.g.
 * `{ button: { style: 'glass' }, bar: { bar_style: 'glass' } }`.
 * Only style-preset keys are honoured (see `UC_THEME_MODULE_STYLE_KEYS`).
 */
export type UcThemeModuleDefaults = Partial<Record<string, Record<string, unknown>>>;

export interface UcThemeDefinition {
  /** Stable id: `[a-z0-9_-]+`. Built-ins are unprefixed; downloads use `wp-<id>`, local `local-<id>`. */
  id: string;
  name: string;
  version: number;
  author?: string | undefined;
  description?: string | undefined;
  /** Preview image URL or data URI. */
  preview?: string | undefined;
  /** MDI icon shown in pickers when there is no preview image. */
  icon?: string | undefined;
  source?: UcThemeSource | undefined;
  tokens: UcThemeTokens;
  card?: UcThemeCardChrome | undefined;
  modules?: UcThemeModuleDefaults | undefined;
  /**
   * Extra CSS injected into the card shadow root. Scoped by authors to
   * `.card-container` and module classes. Trust-scanned before use.
   */
  css?: string | undefined;
  /**
   * What changes while Home Assistant is in dark mode. Tokens (and the
   * palette inside them) and card chrome merge over the base; `css`, when
   * given, replaces the base CSS. Themes without it look the same in both modes.
   */
  dark?: UcThemeModeVariant | undefined;
  /** Set on the resolved copy used in dark mode; never authored. */
  mode?: 'dark' | undefined;
}

export interface UcThemeModeVariant {
  tokens?: Partial<UcThemeTokens> | undefined;
  card?: UcThemeCardChrome | undefined;
  css?: string | undefined;
}

/**
 * Module style keys a theme may default. Anything else in `modules` is ignored
 * so a downloaded theme cannot rewrite entities, actions or templates.
 */
export const UC_THEME_MODULE_STYLE_KEYS: Readonly<Record<string, readonly string[]>> = {
  button: ['style'],
  bar: ['bar_style', 'glass_blur_amount'],
  slider_control: ['slider_style', 'glass_blur_amount'],
  spinbox: ['button_style', 'button_shape'],
  popup: ['trigger_button_style'],
  grid: ['grid_style'],
  navigation: ['nav_style'],
  area_summary: ['style_preset', 'accent_color', 'tile_border_radius'],
  auto_entity_list: ['row_style'],
  unifi: ['rack_style'],
  bambu: ['style'],
  printer_3d: ['style'],
  tabs: ['style'],
  activity_feed: ['feed_card_style'],
  button_input: ['button_style'],
  light: ['button_style'],
};

/** Sentinel a module style field can hold to defer to the active theme. */
export const UC_THEME_INHERIT = 'theme';

/** `uc_theme` value that opts a card out of every theme, including the global default. */
export const UC_THEME_NONE = 'none';

/** Id of the built-in no-op theme that reproduces pre-theme-engine rendering. */
export const UC_THEME_HA_NATIVE = 'ha_native';

export function isUcThemeInherit(value: unknown): boolean {
  return value === undefined || value === null || value === '' || value === UC_THEME_INHERIT;
}
