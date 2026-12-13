/**
 * Slides the highlight of a tab strip from the old tab to the new one, the way
 * Apple's segmented controls do: the front edge leaves first, the back edge
 * catches up, and it settles with a small spring. Under glass themes it also
 * lifts into a clear lens on the way.
 *
 * The moving piece only exists while it moves. It copies the active tab's own
 * look, so any style or theme works and nothing changes at rest.
 */
import { noChange } from 'lit';
import { directive, Directive, ElementPart, PartInfo, PartType } from 'lit/directive.js';

export interface TabGlideOptions {
  /** Changes when another tab becomes active. */
  activeKey: string;
  /** The tab strip this belongs to; another strip never glides into it. */
  ownerKey: string;
  /** The strip's "Transition Duration" setting, e.g. "0.2s". 0 turns the glide off. */
  duration?: string | undefined;
  /** Lift into a clear glass lens while moving. */
  lens?: boolean | undefined;
}

export interface GlideBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

const STEPS = 30;

/** Glide time in ms from the CSS setting: a spring needs longer than a fade to read. */
export function glideMs(duration: string | undefined): number {
  const m = /^\s*([\d.]+)\s*(ms|s)?\s*$/.exec(duration || '0.2s');
  if (!m) return 480;
  const ms = Number(m[1]) * (m[2] === 'ms' ? 1 : 1000);
  return ms > 0 ? Math.min(1200, Math.max(160, ms * 2.4)) : 0;
}

/** Damped spring from 0 to 1, forced to land exactly at t = 1. */
function spring(t: number, speed: number, damping: number): number {
  if (t >= 1) return 1;
  const wd = speed * Math.sqrt(1 - damping * damping);
  const e = Math.exp(-damping * speed * t);
  const x = 1 - e * (Math.cos(wd * t) + ((damping * speed) / wd) * Math.sin(wd * t));
  return x + (1 - x) * t ** 6;
}

/** Positions along the way. `lift` grows the piece by that many px while it travels. */
export function glideFrames(from: GlideBox, to: GlideBox, lift = 0): GlideBox[] {
  const axis = (a0: number, a1: number, b0: number, b1: number, t: number): [number, number] => {
    const lead = spring(t, 11, 0.78);
    const trail = spring(t, 7.5, 0.86);
    const forward = a1 + b1 >= a0 + b0;
    const a = a0 + (a1 - a0) * (forward ? trail : lead);
    const b = b0 + (b1 - b0) * (forward ? lead : trail);
    return [a, b];
  };
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = i / STEPS;
    const up = lift * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 2;
    const [l, r] = axis(from.left, to.left, from.left + from.width, to.left + to.width, t);
    const [top, bottom] = axis(from.top, to.top, from.top + from.height, to.top + to.height, t);
    return { left: l - up, top: top - up, width: Math.max(0, r - l) + up * 2, height: Math.max(0, bottom - top) + up * 2 };
  });
}

/** Rules the strip needs; `.ultra-tabs-header` and `.ultra-tab-btn` are the Tabs module's own classes. */
export const TAB_GLIDE_CSS = `
  .ultra-tabs-header { position: relative; }
  .ultra-tabs-header[data-uc-glide] .ultra-tab-btn { transition: color 0.16s ease 0.08s !important; }
  .ultra-tabs-header[data-uc-glide='run'] .ultra-tab-btn {
    position: relative;
    z-index: 1;
  }
  .ultra-tabs-header[data-uc-glide='run'] .ultra-tab-btn.active {
    background: transparent !important;
    border-color: transparent !important;
    box-shadow: none !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
  }
  .ultra-tabs-header[data-uc-glide-free] { overflow: visible !important; }
  .uc-tab-glider {
    position: absolute;
    z-index: 0;
    box-sizing: border-box;
    margin: 0;
    pointer-events: none;
  }
`;

const COPIED = [
  'background-color',
  'background-image',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'border-radius',
  'box-shadow',
  'backdrop-filter',
  '-webkit-backdrop-filter',
];

const boxOf = (el: HTMLElement): GlideBox => ({
  left: el.offsetLeft,
  top: el.offsetTop,
  width: el.offsetWidth,
  height: el.offsetHeight,
});

class TabGlideDirective extends Directive {
  private _active: string | undefined;
  private _owner: string | undefined;
  private _run: { glider: HTMLElement; animation: Animation } | null = null;

  constructor(info: PartInfo) {
    super(info);
    if (info.type !== PartType.ELEMENT) throw new Error('tabGlide goes on the tab strip element');
  }

  override render(_options: TabGlideOptions) {
    return noChange;
  }

  override update(part: ElementPart, [options]: [TabGlideOptions]) {
    const moved = this._active !== undefined && this._active !== options.activeKey && this._owner === options.ownerKey;
    this._active = options.activeKey;
    this._owner = options.ownerKey;
    if (moved) {
      // The buttons still show the old tab here: this runs before Lit updates them.
      const strip = part.element as HTMLElement;
      const from = this._currentBox(strip);
      if (from) queueMicrotask(() => this._glide(strip, from, options));
    }
    return noChange;
  }

  /** Where the highlight is now, also in the middle of a glide. */
  private _currentBox(strip: HTMLElement): GlideBox | null {
    const el = this._run?.glider ?? strip.querySelector<HTMLElement>('.ultra-tab-btn.active');
    return el && el.offsetWidth ? boxOf(el) : null;
  }

  private _glide(strip: HTMLElement, from: GlideBox, options: TabGlideOptions): void {
    this._stop(strip);
    const button = strip.querySelector<HTMLElement>('.ultra-tab-btn.active');
    const ms = glideMs(options.duration);
    const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!button || !button.offsetWidth || !ms || calm || typeof strip.animate !== 'function') return;

    // Switch the button's fade off first, so its finished look can be copied.
    strip.setAttribute('data-uc-glide', 'measure');
    const look = getComputedStyle(button);
    const glider = document.createElement('div');
    glider.className = 'uc-tab-glider';
    glider.setAttribute('aria-hidden', 'true');
    for (const prop of COPIED) glider.style.setProperty(prop, look.getPropertyValue(prop));
    // Read now: `look` is live, and the button goes blank once the strip runs.
    // Only a filled highlight can be a lens; an underline just slides.
    const filled = !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(look.backgroundColor) || look.backgroundImage !== 'none';
    const lens = !!options.lens && filled;
    const shadow = look.boxShadow && look.boxShadow !== 'none' ? `, ${look.boxShadow}` : '';
    const to = boxOf(button);
    strip.toggleAttribute(
      'data-uc-glide-free',
      strip.scrollWidth <= strip.clientWidth && strip.scrollHeight <= strip.clientHeight
    );
    strip.setAttribute('data-uc-glide', 'run');
    strip.append(glider);

    const frames = glideFrames(from, to, lens ? 3 : 0).map((b, i, all) => {
      const frame: Keyframe = { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` };
      if (lens) {
        // Clear in the middle of the trip, solid at both ends.
        const clear = Math.sin((Math.PI * i) / (all.length - 1));
        frame.opacity = 1 - 0.3 * clear;
        frame.filter = `brightness(${1 + 0.14 * clear}) saturate(${1 + 0.25 * clear})`;
        frame.boxShadow =
          `0 4px 14px rgba(0, 0, 0, ${(0.2 * clear).toFixed(3)}), ` +
          `inset 0 1px 1px rgba(255, 255, 255, ${(0.75 * clear).toFixed(3)}), ` +
          `inset 0 -1px 1px rgba(255, 255, 255, ${(0.35 * clear).toFixed(3)})${shadow}`;
      }
      return frame;
    });
    const animation = glider.animate(frames, { duration: ms, fill: 'both' });
    this._run = { glider, animation };
    animation.onfinish = () => this._stop(strip);
  }

  private _stop(strip: HTMLElement): void {
    if (!this._run) return;
    this._run.animation.onfinish = null;
    this._run.animation.cancel();
    this._run.glider.remove();
    this._run = null;
    // Hand the highlight back to the button without its fade.
    strip.setAttribute('data-uc-glide', 'land');
    strip.removeAttribute('data-uc-glide-free');
    const button = strip.querySelector<HTMLElement>('.ultra-tab-btn.active');
    if (button) void getComputedStyle(button).backgroundColor;
    strip.removeAttribute('data-uc-glide');
  }
}

export const tabGlide = directive(TabGlideDirective);
