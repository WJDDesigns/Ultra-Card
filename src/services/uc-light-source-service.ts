/**
 * Shared light for glass themes.
 *
 * Themes that declare `tokens.light` (Liquid Glass) paint their rim light and
 * specular from a handful of custom properties instead of a fixed top-left
 * light. This service owns those properties on <html>, so every card on the
 * page is lit by the same light and moves together:
 *
 *   --uc-light-angle      CSS gradient angle for the rim (points away from the light)
 *   --uc-light-x / -y     where the specular sits on a card, in %
 *   --uc-light-rgb        light colour as "r, g, b"
 *   --uc-light-intensity  0..1 multiplier on the rim and specular alpha
 *   --uc-lg-backdrop      `none` in Matte quality (no blur, no refraction)
 *   --uc-lg-card-filter / --uc-lg-pane-filter
 *                         the Chromium backdrop for card and panes: plain blur
 *                         when refraction is off (Auto on weak devices), none
 *                         in Matte; unset = the theme's refraction filter
 *   --uc-lg-matte-tint    a more opaque glass tint in Matte so text stays readable
 *
 * Sources:
 *   fixed   the theme's own angle (135deg = light from the top-left). Free.
 *   sun     follows sun.sun: east in the morning, overhead at noon, west in
 *           the evening; warm at sunrise/sunset, cool and dim at night, and
 *           dimmer when the weather entity says it is cloudy or raining. Pro.
 *   pointer follows the mouse / finger across the page. Pro.
 *   tilt    follows the phone's tilt (deviceorientation). Pro.
 *   auto    the Metallic theme's own moving light, free: follows the mouse on
 *           a desktop, the phone's tilt where the browser shares it without
 *           asking (never prompts, so not on iPhone), nudges gently with
 *           scrolling, and drifts very slowly when nothing moves. Eased, so
 *           it never jumps. Reduce Motion keeps it still.
 *
 * Several cards can register; the first card that asks for a moving source
 * wins, so one dashboard has one light. Nothing is written while no
 * registered card uses a light-aware theme.
 */

import { LG_DEFAULTS, lgRefractionUrls, type LgRefraction } from '../themes/uc-liquid-glass-filter';
import type { HomeAssistant } from '../ha/types';

export type UcLightSource = 'fixed' | 'sun' | 'pointer' | 'tilt' | 'auto';
export type UcGlassQuality = 'auto' | 'full' | 'matte';

export interface UcLightSettings {
  source: UcLightSource;
  /** Fixed source: CSS gradient angle in degrees. */
  angle?: number | undefined;
  sunEntity?: string | undefined;
  weatherEntity?: string | undefined;
  quality: UcGlassQuality;
  /** Glass opacity 10–100 (100 = the theme's frosted look). */
  opacity?: number | undefined;
  /** Backdrop blur, px. */
  blur?: number | undefined;
  refraction?: LgRefraction | undefined;
  /** Rim light brightness, 0–200 %. */
  rim?: number | undefined;
  /**
   * false for a theme that only wants the light (Metallic), not the glass
   * variables. The glass settings then come from a glass card on the page.
   */
  glass?: boolean | undefined;
}

export interface UcLightState {
  angle: number;
  x: number;
  y: number;
  rgb: [number, number, number];
  intensity: number;
}

const VARS = [
  '--uc-light-angle',
  '--uc-light-x',
  '--uc-light-y',
  '--uc-light-rgb',
  '--uc-light-intensity',
  '--uc-lg-backdrop',
  '--uc-lg-card-filter',
  '--uc-lg-pane-filter',
  '--uc-lg-matte-tint',
  '--uc-lg-opacity',
  '--uc-lg-blur',
  '--uc-lg-blur-extra',
  '--uc-lg-refract-card',
  '--uc-lg-refract-pane',
] as const;

const WHITE: [number, number, number] = [255, 255, 255];
const WARM: [number, number, number] = [255, 196, 140];
const MOON: [number, number, number] = [176, 196, 255];

const DIM_WEATHER = new Set([
  'cloudy',
  'fog',
  'rainy',
  'pouring',
  'snowy',
  'snowy-rainy',
  'hail',
  'lightning',
  'lightning-rainy',
  'exceptional',
]);

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function mix(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  const k = clamp(t, 0, 1);
  return [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * k)) as [number, number, number];
}

/**
 * Light from a point on the card (x, y in %), as a rim gradient angle. CSS
 * gradient angles run clockwise from "to top", and the rim is brightest at
 * the gradient's start, so the angle points from the light through the
 * centre.
 */
export function angleFromPoint(x: number, y: number): number {
  const dx = 50 - x;
  const dy = 50 - y;
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return 180;
  const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
  return Math.round(((deg % 360) + 360) % 360);
}

/** The theme's own light: a fixed angle, specular placed on the side it comes from. */
export function fixedLight(angle = 135): UcLightState {
  const rad = (angle * Math.PI) / 180;
  // Opposite of the gradient direction = where the light is.
  const x = clamp(50 - Math.sin(rad) * 60, 0, 100);
  const y = clamp(50 + Math.cos(rad) * 60, 0, 100);
  return { angle, x: Math.round(x), y: Math.round(y), rgb: WHITE, intensity: 1 };
}

/**
 * Sun position mapped onto the screen, as if the dashboard faces south:
 * azimuth 90 (east) puts the light on the left, 180 overhead-centre,
 * 270 (west) on the right. Elevation lifts it toward the top edge. Below
 * the horizon the light is a dim, cool moon from the top.
 */
export function sunLight(
  azimuth: number | undefined,
  elevation: number | undefined,
  weatherState?: string | undefined
): UcLightState {
  if (typeof azimuth !== 'number' || typeof elevation !== 'number' || !isFinite(azimuth) || !isFinite(elevation)) {
    return fixedLight();
  }
  let state: UcLightState;
  if (elevation <= -6) {
    state = { angle: 180, x: 50, y: 0, rgb: MOON, intensity: 0.35 };
  } else {
    const x = clamp(((azimuth - 90) / 180) * 100, 0, 100);
    const y = clamp((1 - clamp(elevation, 0, 60) / 60) * 55, 0, 55);
    // Warm near the horizon, white from ~20 degrees up, blend in between.
    const warmth = elevation < 0 ? 1 : 1 - clamp(elevation / 20, 0, 1);
    const twilight = elevation < 0 ? 1 - clamp((elevation + 6) / 6, 0, 1) : 0;
    const rgb = twilight > 0 ? mix(WARM, MOON, twilight) : mix(WHITE, WARM, warmth);
    const intensity = elevation < 0 ? 0.55 - twilight * 0.2 : 0.75 + 0.25 * clamp(elevation / 30, 0, 1);
    state = { angle: angleFromPoint(x, y), x: Math.round(x), y: Math.round(y), rgb, intensity };
  }
  if (weatherState && DIM_WEATHER.has(weatherState)) {
    state = { ...state, intensity: Math.round(state.intensity * 0.6 * 100) / 100 };
  } else if (weatherState === 'partlycloudy') {
    state = { ...state, intensity: Math.round(state.intensity * 0.85 * 100) / 100 };
  }
  return state;
}

/** Devices that should not refract: few cores, little memory, or a user who asked for less. */
export function isLowPowerDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { deviceMemory?: number };
  if (typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency > 0 && nav.hardwareConcurrency <= 4) return true;
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory > 0 && nav.deviceMemory <= 2) return true;
  return false;
}

function prefersLessTransparency(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  try {
    return window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
  } catch {
    return false;
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** Resolved quality: Auto becomes Matte when the user asked for less transparency, no refraction on weak devices. */
export function resolveQuality(q: UcGlassQuality): { matte: boolean; refract: boolean } {
  if (q === 'matte') return { matte: true, refract: false };
  if (q === 'full') return { matte: false, refract: true };
  if (prefersLessTransparency()) return { matte: true, refract: false };
  return { matte: false, refract: !isLowPowerDevice() };
}

/** Light for the auto source: the specular sits on the side the light comes from. */
export function autoLight(angle: number, x?: number, y?: number): UcLightState {
  const f = fixedLight(angle);
  return {
    angle: Math.round(angle * 10) / 10,
    x: Math.round(typeof x === 'number' ? x : f.x),
    y: Math.round(typeof y === 'number' ? y : f.y),
    rgb: WHITE,
    intensity: 1,
  };
}

/** Degrees the auto light turns per pixel scrolled, and the most one scroll event can turn it. */
export const AUTO_SCROLL_DEG_PER_PX = 0.03;
export const AUTO_SCROLL_MAX_STEP = 3;

/** Mouse position on the page (in %) as an offset from the theme's angle. */
export function autoPointerOffset(x: number, y: number): number {
  return (x - 50) * 1.0 + (y - 50) * 0.5;
}

/** Phone tilt as an offset from the theme's angle (gamma left/right, beta front/back). */
export function autoTiltOffset(gamma: number, beta: number): number {
  return clamp(gamma, -45, 45) * 1.5 + (clamp(beta, 0, 90) - 50) * 0.8;
}

/** Tilt is used only where the browser shares it without asking (not iOS). */
function tiltWithoutPrompt(): boolean {
  if (typeof window === 'undefined') return false;
  const DOE = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: unknown } }).DeviceOrientationEvent;
  return !!DOE && typeof DOE.requestPermission !== 'function';
}

interface Registration {
  settings: UcLightSettings;
  pro: boolean;
}

class UcLightSourceService {
  private _regs = new Map<object, Registration>();
  private _hass: HomeAssistant | null = null;
  private _active: UcLightSettings | null = null;
  private _written = '';
  private _pointer: { x: number; y: number } | null = null;
  private _tilt: { x: number; y: number } | null = null;
  private _raf = 0;
  private _onPointer = (e: PointerEvent) => {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    this._pointer = { x: clamp((e.clientX / w) * 100, 0, 100), y: clamp((e.clientY / h) * 100, 0, 100) };
    this._schedule();
  };
  private _onTilt = (e: DeviceOrientationEvent) => {
    if (e.gamma === null || e.gamma === undefined || e.beta === null || e.beta === undefined) return;
    // gamma -45..45 left/right, beta 0..90 front/back (upright ≈ 60)
    const x = clamp(50 - (e.gamma / 45) * 50, 0, 100);
    const y = clamp(((e.beta - 20) / 60) * 50, 0, 100);
    this._tilt = { x, y };
    this._schedule();
  };
  private _listening: UcLightSource | null = null;
  /** Auto source: base angle (theme angle + scroll + drift), input offset, eased current. */
  private _auto = { base: 135, offset: 0, cur: 135, x: -1, y: -1, curX: -1, curY: -1, lastInput: 0, timer: 0, seen: false };
  private _scrollTops = new WeakMap<EventTarget, number>();
  private _onAutoPointer = (e: PointerEvent) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    const x = clamp((e.clientX / w) * 100, 0, 100);
    const y = clamp((e.clientY / h) * 100, 0, 100);
    this._autoInput(autoPointerOffset(x, y), x, y);
  };
  private _onAutoTilt = (e: DeviceOrientationEvent) => {
    if (typeof e.gamma !== 'number' || typeof e.beta !== 'number') return;
    const off = autoTiltOffset(e.gamma, e.beta);
    // A phone in the hand never sits still; only a real turn counts as input.
    if (Math.abs(off - this._auto.offset) < 0.6) return;
    this._autoInput(off);
  };
  private _onAutoScroll = (e: Event) => {
    const t = e.target === document ? document.scrollingElement || document.documentElement : (e.target as Element | null);
    if (!t || typeof (t as Element).scrollTop !== 'number') return;
    const top = (t as Element).scrollTop;
    const prev = this._scrollTops.get(t);
    this._scrollTops.set(t, top);
    if (prev === undefined) return;
    const step = clamp((top - prev) * AUTO_SCROLL_DEG_PER_PX, -AUTO_SCROLL_MAX_STEP, AUTO_SCROLL_MAX_STEP);
    if (!step) return;
    this._auto.base += step;
    this._auto.lastInput = Date.now();
    this._autoKick();
  };

  /** A card using a light-aware theme. `pro` gates the moving sources. */
  register(owner: object, settings: UcLightSettings, pro: boolean): void {
    this._regs.set(owner, { settings, pro });
    this._recompute();
  }

  unregister(owner: object): void {
    if (!this._regs.delete(owner)) return;
    this._recompute();
  }

  setHass(hass: HomeAssistant | null | undefined): void {
    if (!hass || hass === this._hass) return;
    const prev = this._hass;
    this._hass = hass;
    if (this._active?.source !== 'sun') return;
    const sun = this._active.sunEntity || 'sun.sun';
    const weather = this._active.weatherEntity;
    if (prev && prev.states?.[sun] === hass.states?.[sun] && (!weather || prev.states?.[weather] === hass.states?.[weather])) {
      return;
    }
    this._schedule();
  }

  /** The settings in force (after Pro gating), for the editor. */
  get active(): UcLightSettings | null {
    return this._active;
  }

  /** iOS asks before sharing motion; call from a tap. Resolves true when tilt can be used. */
  async requestTiltPermission(): Promise<boolean> {
    const DOE = (typeof window !== 'undefined' ? (window as unknown as { DeviceOrientationEvent?: unknown }).DeviceOrientationEvent : undefined) as
      | { requestPermission?: () => Promise<string> }
      | undefined;
    if (!DOE) return false;
    if (typeof DOE.requestPermission !== 'function') return true;
    try {
      return (await DOE.requestPermission()) === 'granted';
    } catch {
      return false;
    }
  }

  /** Current light, for tests and previews. */
  currentLight(): UcLightState {
    const s = this._active;
    if (!s) return fixedLight();
    switch (s.source) {
      case 'sun': {
        const st = this._hass?.states?.[s.sunEntity || 'sun.sun'];
        const attrs = (st?.attributes ?? {}) as Record<string, unknown>;
        const weather = s.weatherEntity ? this._hass?.states?.[s.weatherEntity]?.state : undefined;
        return sunLight(Number(attrs.azimuth), Number(attrs.elevation), weather);
      }
      case 'auto': {
        const a = this._auto;
        if (!a.seen) return autoLight(s.angle ?? 135);
        return autoLight(a.cur, a.curX >= 0 ? a.curX : undefined, a.curY >= 0 ? a.curY : undefined);
      }
      case 'pointer':
      case 'tilt': {
        const p = s.source === 'pointer' ? this._pointer : this._tilt;
        if (!p) return fixedLight(s.angle ?? 135);
        return { angle: angleFromPoint(p.x, p.y), x: Math.round(p.x), y: Math.round(p.y), rgb: WHITE, intensity: 1 };
      }
      default:
        return fixedLight(s.angle ?? 135);
    }
  }

  private _recompute(): void {
    let chosen: UcLightSettings | null = null;
    let glass: UcLightSettings | null = null;
    for (const { settings, pro } of this._regs.values()) {
      const free = settings.source === 'fixed' || settings.source === 'auto';
      const s: UcLightSettings = pro || free ? settings : { ...settings, source: 'fixed' };
      if (!chosen || (chosen.source === 'fixed' && s.source !== 'fixed')) chosen = s;
      if (!glass && s.glass !== false) glass = s;
    }
    if (chosen && prefersReducedMotion() && chosen.source !== 'fixed' && chosen.source !== 'sun') {
      chosen = { ...chosen, source: 'fixed' };
    }
    // One light per page, but the glass look always comes from a glass card.
    if (chosen && glass && chosen !== glass) {
      chosen = {
        ...glass,
        source: chosen.source,
        angle: chosen.angle,
        sunEntity: chosen.sunEntity,
        weatherEntity: chosen.weatherEntity,
      };
    }
    if (chosen?.source === 'auto' && this._active?.source !== 'auto') {
      const start = chosen.angle ?? 135;
      this._auto = { ...this._auto, base: start, offset: 0, cur: start, x: -1, y: -1, curX: -1, curY: -1, lastInput: Date.now(), seen: true };
    }
    this._active = chosen;
    this._listen(chosen?.source ?? null);
    this._schedule();
  }

  /** Mouse or tilt moved the auto light. */
  private _autoInput(offset: number, x?: number, y?: number): void {
    const a = this._auto;
    a.offset = offset;
    if (typeof x === 'number' && typeof y === 'number') {
      a.x = x;
      a.y = y;
    }
    a.lastInput = Date.now();
    this._autoKick();
  }

  /** Run the auto light's loop: eases toward the target, then drifts slowly. */
  private _autoKick(): void {
    if (typeof window === 'undefined' || this._listening !== 'auto' || this._auto.timer) return;
    const tick = () => {
      const a = this._auto;
      a.timer = 0;
      if (this._listening !== 'auto') return;
      const idle = Date.now() - a.lastInput > 2500;
      // Drift: about 2 degrees a second while nothing moves.
      if (idle) a.base += 0.5;
      const target = a.base + a.offset;
      const diff = target - a.cur;
      a.cur += Math.abs(diff) < 0.05 ? diff : diff * 0.12;
      if (a.x >= 0) {
        a.curX = a.curX < 0 ? a.x : a.curX + (a.x - a.curX) * 0.12;
        a.curY = a.curY < 0 ? a.y : a.curY + (a.y - a.curY) * 0.12;
      }
      this._write();
      const easing = Math.abs(target - a.cur) > 0.2;
      if (typeof document !== 'undefined' && document.hidden) return;
      // Smooth while easing; four slow steps a second while drifting, so a
      // still page isn't restyled every frame.
      if (easing && typeof requestAnimationFrame === 'function') {
        a.timer = requestAnimationFrame(tick) as unknown as number;
      } else {
        a.timer = setTimeout(tick, easing ? 16 : 250) as unknown as number;
      }
    };
    tick();
  }

  private _listen(source: UcLightSource | null): void {
    if (typeof window === 'undefined' || source === this._listening) return;
    if (this._listening === 'pointer') window.removeEventListener('pointermove', this._onPointer);
    if (this._listening === 'tilt') window.removeEventListener('deviceorientation', this._onTilt);
    if (this._listening === 'auto') {
      window.removeEventListener('pointermove', this._onAutoPointer);
      window.removeEventListener('deviceorientation', this._onAutoTilt);
      document.removeEventListener('scroll', this._onAutoScroll, true);
      document.removeEventListener('visibilitychange', this._onVisible);
    }
    this._listening = source;
    if (source === 'pointer') window.addEventListener('pointermove', this._onPointer, { passive: true });
    if (source === 'tilt') window.addEventListener('deviceorientation', this._onTilt, { passive: true });
    if (source === 'auto') {
      window.addEventListener('pointermove', this._onAutoPointer, { passive: true });
      if (tiltWithoutPrompt()) window.addEventListener('deviceorientation', this._onAutoTilt, { passive: true });
      // Scroll does not bubble; capture catches HA's inner scrollers too.
      document.addEventListener('scroll', this._onAutoScroll, { capture: true, passive: true });
      document.addEventListener('visibilitychange', this._onVisible);
      this._autoKick();
    }
  }

  private _onVisible = () => {
    if (!document.hidden) this._autoKick();
  };

  private _schedule(): void {
    if (typeof window === 'undefined') return;
    if (this._raf) return;
    const run = () => {
      this._raf = 0;
      this._write();
    };
    this._raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(run) : (setTimeout(run, 16) as unknown as number);
  }

  private _write(): void {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (!this._active) {
      if (this._written) {
        for (const v of VARS) root.style.removeProperty(v);
        this._written = '';
      }
      return;
    }
    const l = this.currentLight();
    const q = resolveQuality(this._active.quality);
    const vars: Record<string, string> = {
      '--uc-light-angle': `${l.angle}deg`,
      '--uc-light-x': `${l.x}%`,
      '--uc-light-y': `${l.y}%`,
      '--uc-light-rgb': l.rgb.join(', '),
      '--uc-light-intensity': String(Math.round(l.intensity * ((this._active.rim ?? LG_DEFAULTS.rim) / 100) * 100) / 100),
    };
    const a = this._active;
    if (a.glass === false) return this._commit(vars);
    if (typeof a.opacity === 'number') vars['--uc-lg-opacity'] = String(Math.min(1, Math.max(0.1, a.opacity / 100)));
    if (typeof a.blur === 'number') {
      const b = Math.min(40, Math.max(0, a.blur));
      vars['--uc-lg-blur'] = `${b}px`;
    }
    const level = a.refraction ?? 'normal';
    if (q.matte) {
      vars['--uc-lg-backdrop'] = 'none';
      vars['--uc-lg-card-filter'] = 'none';
      vars['--uc-lg-pane-filter'] = 'none';
      vars['--uc-lg-matte-tint'] = 'rgba(244, 246, 252, 0.94)';
    } else if (!q.refract || level === 'off') {
      vars['--uc-lg-card-filter'] = `blur(var(--uc-lg-blur, ${LG_DEFAULTS.blur}px)) saturate(150%)`;
      vars['--uc-lg-pane-filter'] = 'blur(6px) saturate(130%)';
    } else if (level !== 'normal' || typeof a.blur === 'number') {
      // The refraction filter does its own frost, sized from the blur setting.
      const urls = lgRefractionUrls(level, typeof a.blur === 'number' ? a.blur : LG_DEFAULTS.blur);
      if (urls) {
        vars['--uc-lg-refract-card'] = urls.card;
        vars['--uc-lg-refract-pane'] = urls.pane;
      }
    }
    this._commit(vars);
  }

  private _commit(vars: Record<string, string>): void {
    const root = document.documentElement;
    const key = JSON.stringify(vars);
    if (key === this._written) return;
    for (const v of VARS) if (!(v in vars)) root.style.removeProperty(v);
    for (const [p, v] of Object.entries(vars)) root.style.setProperty(p, v);
    this._written = key;
  }

  /** Test helper. */
  _resetForTests(): void {
    this._regs.clear();
    this._active = null;
    this._listen(null);
    this._hass = null;
    this._pointer = null;
    this._tilt = null;
    if (this._auto.timer) {
      clearTimeout(this._auto.timer);
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this._auto.timer);
    }
    this._auto = { base: 135, offset: 0, cur: 135, x: -1, y: -1, curX: -1, curY: -1, lastInput: 0, timer: 0, seen: false };
    if (this._raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this._raf);
    this._raf = 0;
    this._write();
  }

  /** Test helper: write synchronously. */
  _flushForTests(): void {
    this._raf = 0;
    this._write();
  }
}

export const ucLightSourceService = new UcLightSourceService();
