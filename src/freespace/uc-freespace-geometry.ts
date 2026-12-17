/**
 * Pure geometry helpers for FreeSpace (snap, resize, rotate, auto-place).
 */

import {
  DEFAULT_CARD_H,
  DEFAULT_CARD_W,
  MIN_CARD_H,
  MIN_CARD_W,
  FREESPACE_LAYOUT_FLAGS,
  type FreeSpaceAlign,
  type FreeSpaceCardLayout,
  type FreeSpacePin,
  type ResizeHandle,
} from './types';

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function snap(value: number, grid: number): number {
  if (!grid || grid <= 0) return value;
  return Math.round(value / grid) * grid;
}

export function snapLayout(layout: FreeSpaceCardLayout, grid: number): FreeSpaceCardLayout {
  if (!grid || grid <= 0) return clampLayout(layout);
  return clampLayout({
    ...layout,
    x: snap(layout.x, grid),
    y: snap(layout.y, grid),
    w: Math.max(MIN_CARD_W, snap(layout.w, grid)),
    h: Math.max(MIN_CARD_H, snap(layout.h, grid)),
  });
}

export function clampLayout(layout: FreeSpaceCardLayout): FreeSpaceCardLayout {
  const out: FreeSpaceCardLayout = {
    x: Number.isFinite(layout.x) ? layout.x : 0,
    y: Number.isFinite(layout.y) ? Math.max(0, layout.y) : 0,
    w: Number.isFinite(layout.w) ? Math.max(MIN_CARD_W, layout.w) : DEFAULT_CARD_W,
    h: Number.isFinite(layout.h) ? Math.max(MIN_CARD_H, layout.h) : DEFAULT_CARD_H,
    r: Number.isFinite(layout.r) ? normalizeAngle(layout.r) : 0,
    z: Number.isFinite(layout.z) ? Math.round(layout.z) : 0,
  };
  if (layout.pin && layout.pin !== 'left' && Number.isFinite(layout.ref_w) && layout.ref_w! > 0) {
    out.pin = layout.pin;
    out.ref_w = Math.round(layout.ref_w!);
  }
  for (const flag of FREESPACE_LAYOUT_FLAGS) {
    if (layout[flag] === true) out[flag] = true;
  }
  if (typeof layout.group === 'string' && layout.group) out.group = layout.group;
  return out;
}

/**
 * Position a pinned card for the current artboard width. Returns layout in
 * current-width coordinates with `ref_w` set to `width`, so it can be saved
 * as-is after the user edits it.
 */
export function resolvePinnedLayout(
  layout: FreeSpaceCardLayout,
  width: number
): FreeSpaceCardLayout {
  if (!layout.pin || layout.pin === 'left' || !layout.ref_w || !(width > 0)) return layout;
  const delta = width - layout.ref_w;
  if (delta === 0) return layout;
  const next: FreeSpaceCardLayout = { ...layout, ref_w: Math.round(width) };
  if (layout.pin === 'right') next.x = layout.x + delta;
  else if (layout.pin === 'center') next.x = layout.x + delta / 2;
  else if (layout.pin === 'stretch') {
    // Grow and shrink in proportion: the card keeps its share of the width
    // and its place, so a narrower screen never leaves a skinny sliver.
    const ratio = width / layout.ref_w;
    next.x = Math.round(layout.x * ratio);
    next.w = Math.max(MIN_CARD_W, Math.round(layout.w * ratio));
  }
  return next;
}

export function resolvePinnedLayouts(
  layouts: FreeSpaceCardLayout[],
  width: number
): FreeSpaceCardLayout[] {
  return layouts.map(l => resolvePinnedLayout(l, width));
}

/** Set (or clear, for `left`) a card's pin at the current artboard width. */
export function withPin(
  layout: FreeSpaceCardLayout,
  pin: FreeSpacePin,
  width: number
): FreeSpaceCardLayout {
  const { pin: _p, ref_w: _r, ...rest } = layout;
  if (pin === 'left' || !(width > 0)) return rest;
  return { ...rest, pin, ref_w: Math.round(width) };
}

/** Inset used when aligning a card to the artboard edges. */
export const ALIGN_INSET = 16;

/** Align a card within the artboard (ignores rotation; uses the unrotated box). */
export function alignInArtboard(
  layout: FreeSpaceCardLayout,
  align: FreeSpaceAlign,
  width: number
): FreeSpaceCardLayout {
  let { x, y } = layout;
  if (align === 'left') x = ALIGN_INSET;
  else if (align === 'right') x = width - layout.w - ALIGN_INSET;
  else if (align === 'center') x = (width - layout.w) / 2;
  else if (align === 'top') y = ALIGN_INSET;
  return clampLayout({ ...layout, x: Math.round(x), y: Math.round(y) });
}

/** Bounding box of several layouts (unrotated boxes). */
export function selectionBounds(layouts: FreeSpaceCardLayout[]): {
  left: number;
  top: number;
  right: number;
  bottom: number;
} {
  return {
    left: Math.min(...layouts.map(l => l.x)),
    top: Math.min(...layouts.map(l => l.y)),
    right: Math.max(...layouts.map(l => l.x + l.w)),
    bottom: Math.max(...layouts.map(l => l.y + l.h)),
  };
}

/** Align the cards at `indices` to their shared bounding box. */
export function alignGroup(
  layouts: FreeSpaceCardLayout[],
  indices: number[],
  align: FreeSpaceAlign
): FreeSpaceCardLayout[] {
  const picked = indices.map(i => layouts[i]).filter(Boolean) as FreeSpaceCardLayout[];
  if (picked.length < 2) return layouts;
  const b = selectionBounds(picked);
  const set = new Set(indices);
  return layouts.map((l, i) => {
    if (!set.has(i)) return l;
    let { x, y } = l;
    if (align === 'left') x = b.left;
    else if (align === 'right') x = b.right - l.w;
    else if (align === 'center') x = (b.left + b.right) / 2 - l.w / 2;
    else if (align === 'top') y = b.top;
    else if (align === 'bottom') y = b.bottom - l.h;
    else if (align === 'middle') y = (b.top + b.bottom) / 2 - l.h / 2;
    return clampLayout({ ...l, x: Math.round(x), y: Math.round(y) });
  });
}

/**
 * Move the cards at `indices` as one block against the artboard (left, center,
 * right or top), keeping their spacing.
 */
export function alignGroupToArtboard(
  layouts: FreeSpaceCardLayout[],
  indices: number[],
  align: FreeSpaceAlign,
  width: number
): FreeSpaceCardLayout[] {
  const picked = indices.map(i => layouts[i]).filter(Boolean) as FreeSpaceCardLayout[];
  if (!picked.length) return layouts;
  const b = selectionBounds(picked);
  let dx = 0;
  let dy = 0;
  if (align === 'left') dx = ALIGN_INSET - b.left;
  else if (align === 'center') dx = (width - (b.right - b.left)) / 2 - b.left;
  else if (align === 'right') dx = width - ALIGN_INSET - b.right;
  else if (align === 'top') dy = ALIGN_INSET - b.top;
  else return layouts;
  const set = new Set(indices);
  return layouts.map((l, i) =>
    set.has(i) ? clampLayout({ ...l, x: Math.round(l.x + dx), y: Math.round(l.y + dy) }) : l
  );
}

/** Space the cards at `indices` evenly between the outermost two (needs 3+). */
export function distributeGroup(
  layouts: FreeSpaceCardLayout[],
  indices: number[],
  axis: 'horizontal' | 'vertical'
): FreeSpaceCardLayout[] {
  if (indices.length < 3) return layouts;
  const pos = axis === 'horizontal' ? 'x' : 'y';
  const size = axis === 'horizontal' ? 'w' : 'h';
  const order = [...indices]
    .filter(i => layouts[i])
    .sort((a, b) => layouts[a][pos] - layouts[b][pos]);
  const first = layouts[order[0]];
  const last = layouts[order[order.length - 1]];
  const span = last[pos] + last[size] - first[pos];
  const total = order.reduce((sum, i) => sum + layouts[i][size], 0);
  const gap = (span - total) / (order.length - 1);
  const next = [...layouts];
  let cursor = first[pos];
  for (const i of order) {
    next[i] = clampLayout({ ...layouts[i], [pos]: Math.round(cursor) });
    cursor += layouts[i][size] + gap;
  }
  return next;
}

/** Space kept around the cards when a layout is fitted to a narrower width. */
export const FIT_PADDING = 16;

export interface LayoutFit {
  /** Scale applied to the layout (never above 1). */
  scale: number;
  /** Horizontal offset, in target px, applied after scaling. */
  tx: number;
  /** Right edge of the cards plus padding, in layout units. */
  right: number;
}

/**
 * Shrink a layout's cards to fit `width` and centre them horizontally.
 * A point `x` lands at `x * scale + tx`.
 */
export function fitLayoutsToWidth(layouts: FreeSpaceCardLayout[], width: number): LayoutFit {
  if (!layouts.length || !(width > 0)) return { scale: 1, tx: 0, right: 0 };
  const boxes = layouts.map(layoutAabb);
  const left = Math.min(...boxes.map(b => b.left)) - FIT_PADDING;
  const right = Math.max(...boxes.map(b => b.right)) + FIT_PADDING;
  const contentW = right - left;
  const scale = contentW > width ? width / contentW : 1;
  const tx = (width - contentW * scale) / 2 - left * scale;
  return { scale, tx, right };
}

/** A layout mapped through a fit, in target-width coordinates. */
export function applyFit(layout: FreeSpaceCardLayout, fit: LayoutFit, width: number): FreeSpaceCardLayout {
  const next: FreeSpaceCardLayout = {
    ...layout,
    x: Math.round(layout.x * fit.scale + fit.tx),
    y: Math.round(layout.y * fit.scale),
    w: Math.round(layout.w * fit.scale),
    h: Math.round(layout.h * fit.scale),
  };
  if (next.pin && next.pin !== 'left') next.ref_w = Math.round(width);
  return clampLayout(next);
}

/** Indices of cards whose box intersects a rectangle (marquee selection). */
export function cardsInRect(
  layouts: FreeSpaceCardLayout[],
  rect: { left: number; top: number; right: number; bottom: number }
): number[] {
  const out: number[] = [];
  layouts.forEach((l, i) => {
    const a = layoutAabb(l);
    if (a.left < rect.right && a.right > rect.left && a.top < rect.bottom && a.bottom > rect.top) {
      out.push(i);
    }
  });
  return out;
}

/** Normalise degrees into (-180, 180]. */
export function normalizeAngle(deg: number): number {
  let d = deg % 360;
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return d;
}

export function snapAngle(deg: number, step = 15): number {
  return snap(deg, step);
}

/** Angle in degrees from centre to a point (artboard units). */
export function angleFromCentre(
  centreX: number,
  centreY: number,
  pointX: number,
  pointY: number
): number {
  return (Math.atan2(pointY - centreY, pointX - centreX) * 180) / Math.PI;
}

export function cardCentre(layout: FreeSpaceCardLayout): { cx: number; cy: number } {
  return { cx: layout.x + layout.w / 2, cy: layout.y + layout.h / 2 };
}

/**
 * Apply a pointer delta (artboard units) for a move.
 */
export function applyMove(
  origin: FreeSpaceCardLayout,
  dx: number,
  dy: number
): FreeSpaceCardLayout {
  return clampLayout({
    ...origin,
    x: origin.x + dx,
    y: Math.max(0, origin.y + dy),
  });
}

/**
 * Apply a resize from a handle. Rotation is kept; resize is axis-aligned in
 * the card's local box (sufficient for v1; corners stay rectangular).
 */
export function applyResize(
  origin: FreeSpaceCardLayout,
  handle: ResizeHandle,
  dx: number,
  dy: number,
  keepRatio = false
): FreeSpaceCardLayout {
  if (keepRatio) return applyRatioResize(origin, handle, dx, dy);
  let { x, y, w, h } = origin;

  if (handle.includes('e')) w = origin.w + dx;
  if (handle.includes('w')) {
    w = origin.w - dx;
    x = origin.x + dx;
  }
  if (handle.includes('s')) h = origin.h + dy;
  if (handle.includes('n')) {
    h = origin.h - dy;
    y = origin.y + dy;
  }

  // Prevent flipping through min size: lock the opposite edge.
  if (w < MIN_CARD_W) {
    if (handle.includes('w')) x = origin.x + origin.w - MIN_CARD_W;
    w = MIN_CARD_W;
  }
  if (h < MIN_CARD_H) {
    if (handle.includes('n')) y = origin.y + origin.h - MIN_CARD_H;
    h = MIN_CARD_H;
  }

  return clampLayout({ ...origin, x, y, w, h });
}

/**
 * Resize keeping the card's width:height ratio. Corner handles follow
 * whichever axis moved further; edge handles drive their own axis and grow
 * the other one around the card's centre line.
 */
function applyRatioResize(
  origin: FreeSpaceCardLayout,
  handle: ResizeHandle,
  dx: number,
  dy: number
): FreeSpaceCardLayout {
  const ratio = origin.w / Math.max(1, origin.h);
  const dw = handle.includes('e') ? dx : handle.includes('w') ? -dx : 0;
  const dh = handle.includes('s') ? dy : handle.includes('n') ? -dy : 0;
  const byWidth =
    handle === 'e' || handle === 'w' || (handle.length === 2 && Math.abs(dw) >= Math.abs(dh * ratio));
  let w = byWidth ? origin.w + dw : (origin.h + dh) * ratio;
  w = Math.max(w, MIN_CARD_W, MIN_CARD_H * ratio);
  const h = w / ratio;
  let x = origin.x;
  let y = origin.y;
  if (handle.includes('w')) x = origin.x + origin.w - w;
  else if (handle === 'n' || handle === 's') x = origin.x + (origin.w - w) / 2;
  if (handle.includes('n')) y = origin.y + origin.h - h;
  else if (handle === 'e' || handle === 'w') y = origin.y + (origin.h - h) / 2;
  return clampLayout({ ...origin, x, y, w, h });
}

/**
 * Apply rotation: startAngle is the pointer angle at pointer-down relative to
 * card centre; currentAngle is the live pointer angle. Shift snaps to 15°.
 */
export function applyRotate(
  origin: FreeSpaceCardLayout,
  startAngle: number,
  currentAngle: number,
  shiftKey: boolean
): FreeSpaceCardLayout {
  let r = origin.r + (currentAngle - startAngle);
  if (shiftKey) r = snapAngle(r, 15);
  return clampLayout({ ...origin, r });
}

/** Axis-aligned bounding box of a (possibly rotated) card for collision / height. */
export function layoutAabb(layout: FreeSpaceCardLayout): {
  left: number;
  top: number;
  right: number;
  bottom: number;
} {
  if (!layout.r) {
    return {
      left: layout.x,
      top: layout.y,
      right: layout.x + layout.w,
      bottom: layout.y + layout.h,
    };
  }
  const { cx, cy } = cardCentre(layout);
  const rad = (layout.r * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const hw = (layout.w * cos + layout.h * sin) / 2;
  const hh = (layout.w * sin + layout.h * cos) / 2;
  return { left: cx - hw, top: cy - hh, right: cx + hw, bottom: cy + hh };
}

function overlaps(
  a: FreeSpaceCardLayout,
  b: FreeSpaceCardLayout,
  gap = 8
): boolean {
  const aa = layoutAabb(a);
  const bb = layoutAabb(b);
  return !(
    aa.right + gap <= bb.left ||
    bb.right + gap <= aa.left ||
    aa.bottom + gap <= bb.top ||
    bb.bottom + gap <= aa.top
  );
}

/**
 * Place a new card at the first free grid slot (row-major).
 */
export function autoPlace(
  existing: FreeSpaceCardLayout[],
  canvasWidth: number,
  w = DEFAULT_CARD_W,
  h = DEFAULT_CARD_H,
  grid = 8
): FreeSpaceCardLayout {
  const stepX = Math.max(grid || 8, w);
  const stepY = Math.max(grid || 8, h);
  const maxCols = Math.max(1, Math.floor((canvasWidth - w) / stepX) + 1);
  const z = existing.length ? Math.max(...existing.map(l => l.z)) + 1 : 0;

  for (let row = 0; row < 200; row++) {
    for (let col = 0; col < maxCols; col++) {
      const candidate = clampLayout({
        x: col * stepX,
        y: row * stepY,
        w,
        h,
        r: 0,
        z,
      });
      if (!existing.some(e => overlaps(candidate, e))) {
        return grid > 0 ? snapLayout(candidate, grid) : candidate;
      }
    }
  }
  // Fallback: below everything
  const bottom = existing.reduce((m, l) => Math.max(m, layoutAabb(l).bottom), 0);
  return clampLayout({ x: 0, y: bottom + 16, w, h, r: 0, z });
}

/** Reading order for narrow stacked mode: y then x. */
export function stackOrder(layouts: FreeSpaceCardLayout[]): number[] {
  return layouts
    .map((l, i) => ({ i, y: l.y, x: l.x }))
    .sort((a, b) => a.y - b.y || a.x - b.x || a.i - b.i)
    .map(e => e.i);
}

/** Alignment guide candidates: edges and centres of other cards. */
export function alignmentGuides(
  layouts: FreeSpaceCardLayout[],
  excludeIndex: number
): { vertical: number[]; horizontal: number[] } {
  const vertical: number[] = [];
  const horizontal: number[] = [];
  layouts.forEach((l, i) => {
    if (i === excludeIndex) return;
    const box = layoutAabb(l);
    vertical.push(box.left, (box.left + box.right) / 2, box.right);
    horizontal.push(box.top, (box.top + box.bottom) / 2, box.bottom);
  });
  return { vertical, horizontal };
}

const GUIDE_THRESHOLD = 6;

/**
 * Nudge a layout toward nearby alignment guides. Returns the nudged layout
 * and which guide lines are active (for drawing).
 */
export function snapToGuides(
  layout: FreeSpaceCardLayout,
  guides: { vertical: number[]; horizontal: number[] },
  threshold = GUIDE_THRESHOLD
): { layout: FreeSpaceCardLayout; activeV: number[]; activeH: number[] } {
  const box = layoutAabb(layout);
  const edgesV = [box.left, (box.left + box.right) / 2, box.right];
  const edgesH = [box.top, (box.top + box.bottom) / 2, box.bottom];
  let dx = 0;
  let dy = 0;
  const activeV: number[] = [];
  const activeH: number[] = [];

  let bestV = threshold + 1;
  for (const g of guides.vertical) {
    for (const e of edgesV) {
      const d = g - e;
      if (Math.abs(d) < bestV) {
        bestV = Math.abs(d);
        dx = d;
        activeV.length = 0;
        activeV.push(g);
      } else if (Math.abs(d) === bestV && Math.abs(d) <= threshold) {
        activeV.push(g);
      }
    }
  }
  if (bestV > threshold) {
    dx = 0;
    activeV.length = 0;
  }

  let bestH = threshold + 1;
  for (const g of guides.horizontal) {
    for (const e of edgesH) {
      const d = g - e;
      if (Math.abs(d) < bestH) {
        bestH = Math.abs(d);
        dy = d;
        activeH.length = 0;
        activeH.push(g);
      } else if (Math.abs(d) === bestH && Math.abs(d) <= threshold) {
        activeH.push(g);
      }
    }
  }
  if (bestH > threshold) {
    dy = 0;
    activeH.length = 0;
  }

  return {
    layout: clampLayout({ ...layout, x: layout.x + dx, y: layout.y + dy }),
    activeV,
    activeH,
  };
}

/** Layouts that count for fitting and live height (hidden cards are skipped). */
export function visibleLayouts(layouts: FreeSpaceCardLayout[]): FreeSpaceCardLayout[] {
  const shown = layouts.filter(l => !l.hidden);
  return shown.length ? shown : layouts;
}

/**
 * Scale for "fit to screen": the whole design (width × content height) fits
 * inside the available box, enlarging or shrinking as needed.
 */
export function fitToScreenScale(
  designWidth: number,
  contentHeight: number,
  availWidth: number,
  availHeight: number
): number {
  if (!(designWidth > 0) || !(contentHeight > 0) || !(availWidth > 0) || !(availHeight > 0)) return 1;
  return Math.min(availWidth / designWidth, availHeight / contentHeight);
}

/** Bottom edge of the cards plus padding (ignores min height). */
export function contentBottom(layouts: FreeSpaceCardLayout[], padding = 16): number {
  if (!layouts.length) return 0;
  return Math.max(...layouts.map(l => layoutAabb(l).bottom)) + padding;
}

export interface SpacingGap {
  axis: 'x' | 'y';
  /** Start and end of the gap along `axis`. */
  from: number;
  to: number;
  /** Position of the measuring line on the other axis. */
  at: number;
}

/**
 * Gaps from a card to its nearest neighbour on each side (only neighbours
 * that overlap it on the other axis), for the spacing readout while dragging.
 */
export function neighbourGaps(
  layouts: FreeSpaceCardLayout[],
  index: number,
  skip: ReadonlySet<number> = new Set()
): SpacingGap[] {
  const self = layouts[index];
  if (!self) return [];
  const a = layoutAabb(self);
  const best: Record<'left' | 'right' | 'top' | 'bottom', SpacingGap | null> = {
    left: null,
    right: null,
    top: null,
    bottom: null,
  };
  const len = (g: SpacingGap | null) => (g ? g.to - g.from : Infinity);
  layouts.forEach((l, i) => {
    if (i === index || skip.has(i) || l.hidden) return;
    const b = layoutAabb(l);
    const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    if (overlapY > 0) {
      const at = (Math.max(a.top, b.top) + Math.min(a.bottom, b.bottom)) / 2;
      if (b.right <= a.left) {
        const g: SpacingGap = { axis: 'x', from: b.right, to: a.left, at };
        if (len(g) < len(best.left)) best.left = g;
      } else if (b.left >= a.right) {
        const g: SpacingGap = { axis: 'x', from: a.right, to: b.left, at };
        if (len(g) < len(best.right)) best.right = g;
      }
    }
    if (overlapX > 0) {
      const at = (Math.max(a.left, b.left) + Math.min(a.right, b.right)) / 2;
      if (b.bottom <= a.top) {
        const g: SpacingGap = { axis: 'y', from: b.bottom, to: a.top, at };
        if (len(g) < len(best.top)) best.top = g;
      } else if (b.top >= a.bottom) {
        const g: SpacingGap = { axis: 'y', from: a.bottom, to: b.top, at };
        if (len(g) < len(best.bottom)) best.bottom = g;
      }
    }
  });
  return Object.values(best).filter((g): g is SpacingGap => !!g && g.to - g.from > 0);
}


/**
 * Give the cards new layer numbers from a top-to-bottom list of card indices
 * (the Layers panel order). Cards missing from the list keep their order,
 * below the listed ones.
 */
export function reorderZ(layouts: FreeSpaceCardLayout[], topFirst: number[]): FreeSpaceCardLayout[] {
  const listed = topFirst.filter((i, pos) => layouts[i] && topFirst.indexOf(i) === pos);
  const rest = layouts
    .map((l, i) => ({ i, z: l.z }))
    .filter(e => !listed.includes(e.i))
    .sort((a, b) => b.z - a.z || b.i - a.i)
    .map(e => e.i);
  const order = [...listed, ...rest];
  const next = layouts.map(l => ({ ...l }));
  order.forEach((i, pos) => {
    const l = next[i];
    if (l) l.z = order.length - 1 - pos;
  });
  return next;
}

/** Card indices from the top layer to the bottom one. */
export function layerOrder(layouts: FreeSpaceCardLayout[]): number[] {
  return layouts
    .map((l, i) => ({ i, z: l.z }))
    .sort((a, b) => b.z - a.z || b.i - a.i)
    .map(e => e.i);
}

const EQUAL_GAP_THRESHOLD = 6;

/** Horizontal (`x`) or vertical (`y`) gaps between neighbouring cards. */
function gapsBetween(boxes: Array<ReturnType<typeof layoutAabb>>, axis: 'x' | 'y'): number[] {
  const out: number[] = [];
  boxes.forEach((a, i) => {
    let best = Infinity;
    boxes.forEach((b, j) => {
      if (i === j) return;
      const overlap =
        axis === 'x'
          ? Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
          : Math.min(a.right, b.right) - Math.max(a.left, b.left);
      if (overlap <= 0) return;
      const gap = axis === 'x' ? b.left - a.right : b.top - a.bottom;
      if (gap > 0 && gap < best) best = gap;
    });
    if (Number.isFinite(best)) out.push(best);
  });
  return out;
}

export interface EqualGapSnap {
  layout: FreeSpaceCardLayout;
  /** Gap length matched on each axis (for highlighting), if any. */
  x?: number;
  y?: number;
}

/**
 * Snap a dragged card so its spacing matches: the same gap on both sides when
 * it sits between two cards, or a gap that already exists between other cards
 * in the layout. `others` must not include the dragged card. Axes listed in
 * `lockedAxes` (already snapped to an alignment guide) are left alone.
 */
export function snapToEqualGaps(
  layout: FreeSpaceCardLayout,
  others: FreeSpaceCardLayout[],
  lockedAxes: { x?: boolean; y?: boolean } = {},
  threshold = EQUAL_GAP_THRESHOLD
): EqualGapSnap {
  const boxes = others.filter(o => !o.hidden).map(layoutAabb);
  const self = layoutAabb(layout);
  const result: EqualGapSnap = { layout };
  let dx = 0;
  let dy = 0;

  const axisSnap = (axis: 'x' | 'y'): { d: number; gap: number } | null => {
    const lo = axis === 'x' ? self.left : self.top;
    const hi = axis === 'x' ? self.right : self.bottom;
    let before: number | null = null; // far edge of the nearest card before
    let after: number | null = null; // near edge of the nearest card after
    for (const b of boxes) {
      const overlap =
        axis === 'x'
          ? Math.min(self.bottom, b.bottom) - Math.max(self.top, b.top)
          : Math.min(self.right, b.right) - Math.max(self.left, b.left);
      if (overlap <= 0) continue;
      const bLo = axis === 'x' ? b.left : b.top;
      const bHi = axis === 'x' ? b.right : b.bottom;
      if (bHi <= lo + threshold && (before === null || bHi > before)) before = bHi;
      if (bLo >= hi - threshold && (after === null || bLo < after)) after = bLo;
    }
    const candidates: Array<{ d: number; gap: number }> = [];
    if (before !== null && after !== null) {
      const gap = (after - before - (hi - lo)) / 2;
      if (gap > 0) candidates.push({ d: before + gap - lo, gap });
    }
    for (const gap of gapsBetween(boxes, axis)) {
      if (before !== null) candidates.push({ d: before + gap - lo, gap });
      if (after !== null) candidates.push({ d: after - gap - hi, gap });
    }
    let best: { d: number; gap: number } | null = null;
    for (const c of candidates) {
      if (Math.abs(c.d) <= threshold && (!best || Math.abs(c.d) < Math.abs(best.d))) best = c;
    }
    return best;
  };

  if (!lockedAxes.x) {
    const s = axisSnap('x');
    if (s) {
      dx = s.d;
      result.x = Math.round(s.gap);
    }
  }
  if (!lockedAxes.y) {
    const s = axisSnap('y');
    if (s) {
      dy = s.d;
      result.y = Math.round(s.gap);
    }
  }
  if (dx || dy) {
    result.layout = clampLayout({
      ...layout,
      x: Math.round(layout.x + dx),
      y: Math.round(layout.y + dy),
    });
  }
  return result;
}

/**
 * While resizing: pull the edges being dragged onto nearby alignment guides.
 * Turned cards are left alone, because their edges are not the box edges.
 */
export function snapResizeToGuides(
  layout: FreeSpaceCardLayout,
  handle: string,
  guides: { vertical: number[]; horizontal: number[] },
  threshold = GUIDE_THRESHOLD,
  minW = 80,
  minH = 60
): { layout: FreeSpaceCardLayout; activeV: number[]; activeH: number[] } {
  if (layout.r) return { layout, activeV: [], activeH: [] };
  const nearest = (lines: number[], at: number): number | null => {
    let best: number | null = null;
    for (const g of lines) {
      if (Math.abs(g - at) <= threshold && (best === null || Math.abs(g - at) < Math.abs(best - at)))
        best = g;
    }
    return best;
  };
  let { x, y, w, h } = layout;
  const activeV: number[] = [];
  const activeH: number[] = [];
  if (handle.includes('e')) {
    const g = nearest(guides.vertical, x + w);
    if (g !== null && g - x >= minW) {
      w = g - x;
      activeV.push(g);
    }
  } else if (handle.includes('w')) {
    const g = nearest(guides.vertical, x);
    if (g !== null && x + w - g >= minW) {
      w = x + w - g;
      x = g;
      activeV.push(g);
    }
  }
  if (handle.includes('s')) {
    const g = nearest(guides.horizontal, y + h);
    if (g !== null && g - y >= minH) {
      h = g - y;
      activeH.push(g);
    }
  } else if (handle.includes('n')) {
    const g = nearest(guides.horizontal, y);
    if (g !== null && y + h - g >= minH) {
      h = y + h - g;
      y = g;
      activeH.push(g);
    }
  }
  return { layout: { ...layout, x, y, w, h }, activeV, activeH };
}
