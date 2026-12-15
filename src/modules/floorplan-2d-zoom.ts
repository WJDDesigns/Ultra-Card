/**
 * Pinch / Ctrl+wheel zoom and drag-to-pan for the Floorplan's 2D plan.
 * Double-tap zooms in where you tap, and back out when already zoomed.
 *
 * The plan's picture, zones, glows and markers sit in one `.uc-fp-zoom`
 * layer that gets a CSS transform; markers counter-scale so their icons stay
 * the same size on screen. State is kept per module so a re-render keeps the
 * zoom.
 */

export interface Fp2dZoomState {
  z: number;
  tx: number;
  ty: number;
}

const MAX_ZOOM = 5;
const DOUBLE_TAP_MS = 320;

export function zoomTransform(s: Fp2dZoomState | undefined): string {
  if (!s || s.z <= 1.001) return '';
  return `transform:translate(${s.tx}px,${s.ty}px) scale(${s.z});--uc-fp-zoom:${s.z};`;
}

export class Fp2dZoom {
  state: Fp2dZoomState = { z: 1, tx: 0, ty: 0 };
  private _pointers = new Map<number, { x: number; y: number }>();
  private _pinch: { d: number; z: number; cx: number; cy: number } | null = null;
  private _pan: { x: number; y: number; tx: number; ty: number; moved: boolean } | null = null;
  private _lastTap: { t: number; x: number; y: number } | null = null;
  /** Double-tap at normal size zooms in (off when the module has its own double-tap action). */
  doubleTapZoomIn = true;
  /** Set while a drag or pinch moved the plan, so the tap that ends it does nothing else. */
  suppressTap = false;

  private _layer(stage: HTMLElement): HTMLElement | null {
    return stage.querySelector(':scope > .uc-fp-zoom');
  }

  private _apply(stage: HTMLElement, animate = false): void {
    const layer = this._layer(stage);
    const w = stage.clientWidth || 1;
    const h = stage.clientHeight || 1;
    const s = this.state;
    s.z = Math.max(1, Math.min(MAX_ZOOM, s.z));
    s.tx = Math.min(0, Math.max(w - w * s.z, s.tx));
    s.ty = Math.min(0, Math.max(h - h * s.z, s.ty));
    if (s.z <= 1.001) Object.assign(s, { z: 1, tx: 0, ty: 0 });
    stage.classList.toggle('zoomed', s.z > 1);
    if (!layer) return;
    layer.classList.toggle('animate', animate);
    layer.style.transform = s.z > 1 ? `translate(${s.tx}px,${s.ty}px) scale(${s.z})` : '';
    layer.style.setProperty('--uc-fp-zoom', String(s.z));
  }

  /** Zoom to `z` keeping the stage point (px, py) still. */
  private _zoomAt(stage: HTMLElement, z: number, px: number, py: number, animate = false): void {
    const s = this.state;
    const nz = Math.max(1, Math.min(MAX_ZOOM, z));
    const cx = (px - s.tx) / s.z;
    const cy = (py - s.ty) / s.z;
    s.z = nz;
    s.tx = px - cx * nz;
    s.ty = py - cy * nz;
    this._apply(stage, animate);
  }

  private _local(stage: HTMLElement, e: { clientX: number; clientY: number }) {
    const r = stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  onPointerDown = (e: PointerEvent): void => {
    const stage = e.currentTarget as HTMLElement;
    this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.suppressTap = false;
    if (this._pointers.size === 2) {
      const [a, b] = [...this._pointers.values()];
      const mid = this._local(stage, { clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 });
      this._pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: this.state.z, cx: mid.x, cy: mid.y };
      this._pan = null;
      this.suppressTap = true;
      return;
    }
    if (this.state.z > 1) {
      this._pan = { x: e.clientX, y: e.clientY, tx: this.state.tx, ty: this.state.ty, moved: false };
    }
  };

  onPointerMove = (e: PointerEvent): void => {
    if (!this._pointers.has(e.pointerId)) return;
    const stage = e.currentTarget as HTMLElement;
    this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this._pinch && this._pointers.size >= 2) {
      const [a, b] = [...this._pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = this._local(stage, { clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 });
      // Zoom around where the pinch started, and follow the fingers as they move.
      const p = this._pinch;
      const z = Math.max(1, Math.min(MAX_ZOOM, (p.z * d) / Math.max(1, p.d)));
      const s = this.state;
      const cx = (p.cx - s.tx) / s.z;
      const cy = (p.cy - s.ty) / s.z;
      s.z = z;
      s.tx = mid.x - cx * z;
      s.ty = mid.y - cy * z;
      p.cx = mid.x;
      p.cy = mid.y;
      this._apply(stage);
      e.preventDefault();
      return;
    }
    const pan = this._pan;
    if (pan) {
      const dx = e.clientX - pan.x;
      const dy = e.clientY - pan.y;
      if (!pan.moved && Math.hypot(dx, dy) < 6) return;
      if (!pan.moved) stage.setPointerCapture?.(e.pointerId);
      pan.moved = true;
      this.suppressTap = true;
      this.state.tx = pan.tx + dx;
      this.state.ty = pan.ty + dy;
      this._apply(stage);
      e.preventDefault();
    }
  };

  onPointerUp = (e: PointerEvent): void => {
    const stage = e.currentTarget as HTMLElement;
    const wasPinch = !!this._pinch;
    this._pointers.delete(e.pointerId);
    if (this._pointers.size < 2) this._pinch = null;
    const pan = this._pan;
    if (this._pointers.size === 0) this._pan = null;
    if (wasPinch || pan?.moved) {
      this._lastTap = null;
      return;
    }
    // Taps on markers belong to the markers.
    if ((e.target as HTMLElement | null)?.closest?.('.uc-fp-marker')) return;
    const now = performance.now();
    const last = this._lastTap;
    if (last && now - last.t < DOUBLE_TAP_MS && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 30) {
      this._lastTap = null;
      const p = this._local(stage, e);
      if (this.state.z > 1) this.reset(stage);
      else if (this.doubleTapZoomIn) this._zoomAt(stage, 2.5, p.x, p.y, true);
    } else {
      this._lastTap = { t: now, x: e.clientX, y: e.clientY };
    }
  };

  onPointerCancel = (e: PointerEvent): void => {
    this._pointers.delete(e.pointerId);
    this._pinch = null;
    this._pan = null;
  };

  onWheel = (e: WheelEvent): void => {
    // Plain wheel scrolls the dashboard; ctrl/⌘ + wheel (and trackpad pinch) zooms.
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    const stage = e.currentTarget as HTMLElement;
    const p = this._local(stage, e);
    this._zoomAt(stage, this.state.z * Math.exp(-e.deltaY * 0.0015), p.x, p.y);
  };

  reset(stage: HTMLElement): void {
    Object.assign(this.state, { z: 1, tx: 0, ty: 0 });
    this._apply(stage, true);
  }
}
