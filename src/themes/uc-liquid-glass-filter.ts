import { svgFilterUrl } from './uc-theme-artwork';

/**
 * Refraction as a backdrop filter (after kube.io, "Liquid Glass in the
 * Browser"): the backdrop is pushed through an SVG displacement map so the
 * bezel bends what is behind it toward the centre, the way a convex glass
 * edge does.
 *
 * The map is not a pre-rendered image (cards come in every size); it is
 * built inside the filter from primitives, so it fits any box. The filter
 * region is exactly the element (bounding-box fractions; percentages would
 * resolve against the viewport for HTML elements), so floods default to the
 * element box. Four edge bands of bezel width push the red (x) or green (y)
 * channel to 1 or 0 (offset the box by the bezel, keep the band colour only
 * where the offset box is not), each pair is blurred into a convex falloff,
 * alpha is forced opaque (the arithmetic composite works on premultiplied
 * colour and would otherwise corrupt the neutral channel at the edges), and
 * R is taken from the x map, G from the y map. 0.5 is rest; `scale` px is
 * the swing at full deflection.
 *
 * The frost is progressive, as on Apple's panels: the interior is blurred by
 * `frost`, the bezel stays near-sharp so the bend reads. The heavy blur is
 * masked to the inset box (the four offset boxes intersected, then blurred),
 * which also hides its transparent edge fringe; the sharp layer underneath
 * fills the rim. Displacement samples inward, so nothing is read from
 * outside the element.
 */
export function lgRefractionFilter(id: string, bezel: number, frost: number, scale: number): string {
  const soft = Math.max(2, Math.round(bezel * 0.45));
  const opaque = '1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 0 1';
  return `
<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
  <feFlood flood-color="#808080" result="mid"/>
  <feFlood flood-color="#ffffff" result="box"/>
  <feFlood flood-color="#ff8080" result="cl"/>
  <feFlood flood-color="#008080" result="cr"/>
  <feFlood flood-color="#80ff80" result="ct"/>
  <feFlood flood-color="#800080" result="cb"/>
  <feOffset in="box" dx="${bezel}" dy="0" result="bxp"/>
  <feOffset in="box" dx="-${bezel}" dy="0" result="bxm"/>
  <feOffset in="box" dx="0" dy="${bezel}" result="byp"/>
  <feOffset in="box" dx="0" dy="-${bezel}" result="bym"/>
  <feComposite in="cl" in2="bxp" operator="out" result="l"/>
  <feComposite in="cr" in2="bxm" operator="out" result="r"/>
  <feComposite in="ct" in2="byp" operator="out" result="t"/>
  <feComposite in="cb" in2="bym" operator="out" result="b"/>
  <feMerge result="mx"><feMergeNode in="mid"/><feMergeNode in="l"/><feMergeNode in="r"/></feMerge>
  <feGaussianBlur in="mx" stdDeviation="${soft}" result="mxs"/>
  <feColorMatrix in="mxs" type="matrix" values="${opaque}" result="mxo"/>
  <feMerge result="my"><feMergeNode in="mid"/><feMergeNode in="t"/><feMergeNode in="b"/></feMerge>
  <feGaussianBlur in="my" stdDeviation="${soft}" result="mys"/>
  <feColorMatrix in="mys" type="matrix" values="${opaque}" result="myo"/>
  <feComposite in="mxo" in2="myo" operator="arithmetic" k1="0" k2="1" k3="1" k4="-0.5" result="map"/>
  <feComposite in="bxp" in2="bxm" operator="in" result="ix"/>
  <feComposite in="byp" in2="bym" operator="in" result="iy"/>
  <feComposite in="ix" in2="iy" operator="in" result="inset"/>
  <feGaussianBlur in="inset" stdDeviation="${soft}" result="interior"/>
  <feGaussianBlur in="SourceGraphic" stdDeviation="${frost}" result="frost"/>
  <feComposite in="frost" in2="interior" operator="in" result="frostIn"/>
  <feGaussianBlur in="SourceGraphic" stdDeviation="1" result="clear"/>
  <feMerge result="glass"><feMergeNode in="clear"/><feMergeNode in="frostIn"/></feMerge>
  <feDisplacementMap in="glass" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/>
</filter>`;
}

export type LgRefraction = 'off' | 'soft' | 'normal' | 'strong';

/**
 * Glass defaults, tuned to Apple's Liquid Glass (regular variant): mostly
 * clear, a light frost, lensing at the edge and a full-strength specular rim.
 * Saved settings hold only what differs from these, so Reset clears them and
 * a later change here reaches everyone who never touched a control.
 */
export const LG_DEFAULTS = {
  opacity: 35,
  blur: 10,
  refraction: 'normal' as LgRefraction,
  rim: 100,
} as const;

/** Strength of a hand-picked glass tint colour when no opacity is set. */
export const LG_TINT_OPACITY_DEFAULT = 30;

/** Bezel bend (px swing) per level; 'normal' is the theme's own look. */
const LEVELS: Record<Exclude<LgRefraction, 'off'>, { card: number; pane: number }> = {
  soft: { card: 20, pane: 10 },
  normal: { card: 40, pane: 20 },
  strong: { card: 70, pane: 34 },
};

const cache = new Map<string, { card: string; pane: string }>();

/**
 * backdrop-filter url()s for a refraction level, or null for 'off'. `blur` is
 * the glass blur in CSS px; the filter frosts the interior at half of it (the
 * filter's stdDeviation), so the default 10px matches the theme's own look.
 */
export function lgRefractionUrls(level: LgRefraction, blur: number = LG_DEFAULTS.blur): { card: string; pane: string } | null {
  if (level === 'off') return null;
  const frost = Math.max(0, Math.round(Math.min(40, blur) * 5) / 10);
  const key = `${level}:${frost}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const l = LEVELS[level];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg">${lgRefractionFilter('card', 26, frost, l.card)}${lgRefractionFilter('pane', 12, Math.round(frost * 6) / 10, l.pane)}</svg>`;
  const out = { card: svgFilterUrl(svg, 'card'), pane: svgFilterUrl(svg, 'pane') };
  cache.set(key, out);
  return out;
}
