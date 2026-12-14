import type {
  UcThemeCardChrome,
  UcThemeDefinition,
  UcThemeDensity,
  UcThemeModuleDefaults,
  UcThemeSource,
  UcThemeSurface,
  UcThemeTokens,
} from './uc-theme-types';
import { UC_THEME_CARD_CHROME_KEYS, UC_THEME_MODULE_STYLE_KEYS } from './uc-theme-types';
import {
  UC_ROLE_RECIPES,
  UC_SURFACE_ROLES,
  normalizeRecipe,
  type UcSurfaceRecipe,
  type UcSurfaceRole,
} from '../utils/uc-surface-recipes';

/**
 * Turn untrusted JSON (a download, an import, a hand-edited file) into a
 * theme definition Ultra Card is willing to apply, or null when it cannot be
 * trusted at all. Everything not on an allow-list is dropped rather than
 * rejected, so a slightly-off theme still loads with the parts that are fine.
 */

const SURFACES: readonly UcThemeSurface[] = ['flat', 'glass', 'neumorphic', 'glossy', 'outline', 'minimal'];
const DENSITIES: readonly UcThemeDensity[] = ['compact', 'regular', 'comfortable'];
const SOURCES: readonly UcThemeSource[] = ['builtin', 'official', 'community', 'local'];
const PALETTE_KEYS = ['primary', 'accent', 'card_bg', 'text', 'text_secondary', 'divider', 'on_primary'] as const;

export const UC_THEME_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,63}$/;
/**
 * Size budget for inline artwork. A theme is stored in the browser, synced
 * through Connect and listed in the catalog, so it has to stay small, but a
 * wallpaper needs room for a real picture: ~150 KB of WebP as base64 is
 * 200k characters, enough for a 1600px photo at good quality. Panes and CSS
 * get room for compact SVG props (frames, grain, shells), not photos.
 */
export const UC_THEME_MAX_CSS_LENGTH = 60_000;
export const UC_THEME_MAX_PAGE_BACKGROUND_LENGTH = 200_000;
export const UC_THEME_MAX_PANE_BACKGROUND_LENGTH = 20_000;
/** Whole-definition ceiling; a theme at the wallpaper cap plus CSS still fits. */
export const UC_THEME_MAX_DEFINITION_LENGTH = 320_000;

/** CSS constructs that can reach outside the card or the browser. */
const CSS_FORBIDDEN = [
  /@import/i,
  /url\s*\(/i,
  /expression\s*\(/i,
  /javascript:/i,
  /behavior\s*:/i,
  /-moz-binding/i,
  /<\s*\/?\s*(script|style|iframe)/i,
  /@font-face/i,
];

/**
 * Inline artwork a theme may ship: `url()` whose argument is an image data
 * URI. SVG-as-image cannot run script or load external resources, so this
 * never reaches the network; the payload is still checked for markup that
 * only makes sense in a live document.
 */
const INLINE_IMAGE_URL =
  /url\(\s*(["']?)data:image\/(svg\+xml|png|jpeg|gif|webp)((?:;[a-z0-9=-]+)*),([^)"']*)\1\s*\)/gi;
/**
 * Only SVG can carry markup worth scanning. Raster payloads are opaque bytes
 * that the browser decodes as pixels; running text patterns over them would
 * only produce false positives.
 */
function inlineImageProblems(mime: string, params: string, payload: string): boolean {
  if (!/svg/i.test(mime)) return false;
  let decoded = payload;
  try {
    decoded = /;base64/i.test(params) ? atob(payload) : decodeURIComponent(payload);
  } catch {
    /* keep raw */
  }
  return SVG_PAYLOAD_FORBIDDEN.some(re => re.test(decoded));
}
const SVG_PAYLOAD_FORBIDDEN = [
  /<\s*script/i,
  /\bon[a-z]+\s*=/i,
  /javascript:/i,
  /<\s*foreignObject/i,
  /(?:xlink:)?href\s*=\s*["']?\s*(?:https?:|\/\/)/i,
  // url(#gradient) refers to a paint server inside the same SVG; anything else is external.
  /url\s*\(\s*["']?\s*(?!#)/i,
];

export interface UcThemeCssScan {
  ok: boolean;
  reasons: string[];
}

export function scanThemeCss(css: string | undefined): UcThemeCssScan {
  if (!css) return { ok: true, reasons: [] };
  const reasons: string[] = [];
  if (css.length > UC_THEME_MAX_CSS_LENGTH) reasons.push(`css longer than ${UC_THEME_MAX_CSS_LENGTH} chars`);

  // Lift inline artwork out before the forbidden scan so only other url() forms trip it.
  const stripped = css.replace(
    INLINE_IMAGE_URL,
    (_m, _q, mime: string, params: string, payload: string) => {
      if (inlineImageProblems(mime, params, payload)) {
        reasons.push('inline svg contains script, event handlers or external references');
      }
      return 'inline-image';
    }
  );

  for (const re of CSS_FORBIDDEN) {
    if (re.test(stripped)) reasons.push(`css contains forbidden pattern ${re.source}`);
  }
  return { ok: reasons.length === 0, reasons };
}

function str(v: unknown, max = 500): string | undefined {
  if (typeof v !== 'string') return undefined;
  const t = v.trim();
  if (!t) return undefined;
  return t.length > max ? t.slice(0, max) : t;
}

/** A CSS colour/length-ish value: no braces, no semicolons, no url(). */
function cssValue(v: unknown, max = 300): string | undefined {
  const s = str(v, max);
  if (!s) return undefined;
  if (/[{};<>]/.test(s) || /url\s*\(/i.test(s) || /expression\s*\(/i.test(s)) return undefined;
  return s;
}

/**
 * A background value that may also carry inline artwork: the same `url()`
 * allowance as theme CSS (image data URIs only, payload scanned), nothing
 * else. Rejected rather than truncated when over `max`, because a cut data
 * URI is garbage.
 */
function cssBackground(v: unknown, max: number): string | undefined {
  if (typeof v !== 'string') return undefined;
  const s = v.trim();
  if (!s || s.length > max) return undefined;
  let bad = false;
  const stripped = s.replace(
    INLINE_IMAGE_URL,
    (_m, _q, mime: string, params: string, payload: string) => {
      if (inlineImageProblems(mime, params, payload)) bad = true;
      return 'inline-image';
    }
  );
  if (bad) return undefined;
  return cssValue(stripped, max) === undefined ? undefined : s;
}

/**
 * A `filter` chain made only of colour functions. `url()`, `drop-shadow()` and
 * `blur()` are rejected: the first can reach the network, the others change
 * layout/legibility rather than colour.
 */
const COLOR_FILTER_FN = /^(grayscale|sepia|saturate|hue-rotate|brightness|contrast|invert|opacity)\(\s*-?\d*\.?\d+\s*(deg|turn|rad|%)?\s*\)$/;

export function colorFilter(v: unknown): string | undefined {
  const s = str(v, 200);
  if (!s || s === 'none') return undefined;
  const parts = s.split(/\)\s+(?=[a-z])/i).map((p, i, arr) => (i < arr.length - 1 ? `${p})` : p));
  if (!parts.every(p => COLOR_FILTER_FN.test(p.trim()))) return undefined;
  return parts.map(p => p.trim()).join(' ');
}

function num(v: unknown, min: number, max: number): number | undefined {
  const n = typeof v === 'string' ? parseFloat(v) : v;
  if (typeof n !== 'number' || !isFinite(n)) return undefined;
  return Math.min(max, Math.max(min, n));
}

function bool(v: unknown): boolean | undefined {
  return typeof v === 'boolean' ? v : undefined;
}

function sanitizeTokens(raw: unknown): UcThemeTokens | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const surface = SURFACES.includes(r.surface as UcThemeSurface) ? (r.surface as UcThemeSurface) : 'flat';
  const radius = num(r.radius, 0, 200) ?? 12;
  const tokens: UcThemeTokens = { surface, radius };
  const radiusSm = num(r.radius_sm, 0, 200);
  if (radiusSm !== undefined) tokens.radius_sm = radiusSm;
  const blur = num(r.blur, 0, 100);
  if (blur !== undefined) tokens.blur = blur;
  const bw = num(r.border_width, 0, 20);
  if (bw !== undefined) tokens.border_width = bw;
  const bc = cssValue(r.border_color);
  if (bc) tokens.border_color = bc;
  // Layered materials (bevel + chamfer + drop) legitimately run past 300 chars.
  const shadow = cssValue(r.shadow, 600);
  if (shadow) tokens.shadow = shadow;
  const paneBackground = cssBackground(r.pane_background, UC_THEME_MAX_PANE_BACKGROUND_LENGTH);
  if (paneBackground) tokens.pane_background = paneBackground;
  const paneBorder = cssValue(r.pane_border);
  if (paneBorder) tokens.pane_border = paneBorder;
  const paneShadow = cssValue(r.pane_shadow, 600);
  if (paneShadow) tokens.pane_shadow = paneShadow;
  const pageBackground = cssBackground(r.page_background, UC_THEME_MAX_PAGE_BACKGROUND_LENGTH);
  if (pageBackground) tokens.page_background = pageBackground;
  const pageBackgroundPortrait = cssBackground(r.page_background_portrait, UC_THEME_MAX_PAGE_BACKGROUND_LENGTH);
  if (pageBackgroundPortrait) tokens.page_background_portrait = pageBackgroundPortrait;
  if (DENSITIES.includes(r.density as UcThemeDensity)) tokens.density = r.density as UcThemeDensity;
  const accent = cssValue(r.accent);
  if (accent) tokens.accent = accent;
  const font = cssValue(r.font_family, 200);
  if (font) tokens.font_family = font;
  const grayscale = typeof r.grayscale === 'boolean' ? (r.grayscale ? 1 : undefined) : num(r.grayscale, 0, 1);
  if (grayscale !== undefined && grayscale > 0) tokens.grayscale = grayscale;
  const filter = colorFilter(r.color_filter);
  if (filter) tokens.color_filter = filter;
  if (r.palette && typeof r.palette === 'object') {
    const palette: Record<string, string> = {};
    for (const key of PALETTE_KEYS) {
      const v = cssValue((r.palette as Record<string, unknown>)[key]);
      if (v) palette[key] = v;
    }
    if (Object.keys(palette).length) tokens.palette = palette as UcThemeTokens['palette'];
  }
  if (r.recipes && typeof r.recipes === 'object') {
    const recipes: Partial<Record<UcSurfaceRole, UcSurfaceRecipe>> = {};
    for (const role of UC_SURFACE_ROLES) {
      const recipe = normalizeRecipe((r.recipes as Record<string, unknown>)[role]);
      if (recipe && UC_ROLE_RECIPES[role].includes(recipe)) recipes[role] = recipe;
    }
    if (Object.keys(recipes).length) tokens.recipes = recipes;
  }
  if (r.light === true) tokens.light = {};
  else if (r.light && typeof r.light === 'object') {
    const angle = num((r.light as Record<string, unknown>).angle, 0, 360);
    tokens.light = angle !== undefined ? { angle } : {};
  }
  if (r.light_only === true) tokens.light_only = {};
  else if (r.light_only && typeof r.light_only === 'object') {
    const angle = num((r.light_only as Record<string, unknown>).angle, 0, 360);
    tokens.light_only = angle !== undefined ? { angle } : {};
  }
  return tokens;
}

function sanitizeCard(raw: unknown): UcThemeCardChrome | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of UC_THEME_CARD_CHROME_KEYS) {
    if (!(key in r)) continue;
    const v = r[key];
    switch (key) {
      case 'card_transparent':
      case 'card_shadow_enabled': {
        const b = bool(v);
        if (b !== undefined) out[key] = b;
        break;
      }
      case 'card_background':
      case 'card_border_color':
      case 'card_shadow_color': {
        const s = cssValue(v);
        if (s) out[key] = s;
        break;
      }
      default: {
        const n = num(v, -200, 400);
        if (n !== undefined) out[key] = n;
      }
    }
  }
  return Object.keys(out).length ? (out as UcThemeCardChrome) : undefined;
}

function sanitizeModules(raw: unknown): UcThemeModuleDefaults | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: UcThemeModuleDefaults = {};
  for (const [moduleType, allowed] of Object.entries(UC_THEME_MODULE_STYLE_KEYS)) {
    const entry = (raw as Record<string, unknown>)[moduleType];
    if (!entry || typeof entry !== 'object') continue;
    const clean: Record<string, unknown> = {};
    for (const key of allowed) {
      const v = (entry as Record<string, unknown>)[key];
      if (typeof v === 'number' && isFinite(v)) clean[key] = v;
      else {
        const s = cssValue(v, 100);
        if (s) clean[key] = s;
      }
    }
    if (Object.keys(clean).length) out[moduleType] = clean;
  }
  return Object.keys(out).length ? out : undefined;
}

export interface UcThemeSanitizeResult {
  theme: UcThemeDefinition | null;
  /** Non-fatal things that were dropped. */
  warnings: string[];
}

export function sanitizeThemeDefinition(
  raw: unknown,
  opts?: { source?: UcThemeSource | undefined; idPrefix?: string | undefined }
): UcThemeSanitizeResult {
  const warnings: string[] = [];
  if (!raw || typeof raw !== 'object') return { theme: null, warnings: ['not an object'] };
  const r = raw as Record<string, unknown>;

  let id = str(r.id, 80)?.toLowerCase().replace(/[^a-z0-9_-]/g, '-') ?? '';
  if (opts?.idPrefix && !id.startsWith(opts.idPrefix)) id = `${opts.idPrefix}${id}`;
  if (!UC_THEME_ID_PATTERN.test(id)) return { theme: null, warnings: ['invalid id'] };

  const name = str(r.name, 80);
  if (!name) return { theme: null, warnings: ['missing name'] };

  const tokens = sanitizeTokens(r.tokens);
  if (!tokens) return { theme: null, warnings: ['missing tokens'] };

  const theme: UcThemeDefinition = {
    id,
    name,
    version: num(r.version, 1, 1_000_000) ?? 1,
    tokens,
  };
  const author = str(r.author, 80);
  if (author) theme.author = author;
  const description = str(r.description, 600);
  if (description) theme.description = description;
  const preview = str(r.preview, 4000);
  if (preview && /^(https:\/\/|data:image\/(png|jpe?g|webp);base64,)/i.test(preview)) theme.preview = preview;
  else if (preview) warnings.push('preview dropped (must be https or data:image)');
  const icon = str(r.icon, 60);
  if (icon && /^mdi:[a-z0-9-]+$/.test(icon)) theme.icon = icon;
  const source = opts?.source ?? (SOURCES.includes(r.source as UcThemeSource) ? (r.source as UcThemeSource) : undefined);
  if (source) theme.source = source;

  const card = sanitizeCard(r.card);
  if (card) theme.card = card;
  const modules = sanitizeModules(r.modules);
  if (modules) theme.modules = modules;

  const css = str(r.css, UC_THEME_MAX_CSS_LENGTH + 1);
  if (css) {
    const scan = scanThemeCss(css);
    if (scan.ok) theme.css = css;
    else warnings.push(...scan.reasons.map(x => `css dropped: ${x}`));
  }

  return { theme, warnings };
}
