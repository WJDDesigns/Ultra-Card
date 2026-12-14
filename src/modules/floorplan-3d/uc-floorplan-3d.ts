/**
 * <uc-floorplan-3d>: the Floorplan module's 3D view (Pro).
 *
 * The floor-plan picture becomes the floor, every room zone is raised into
 * low "cutaway" walls with its live fill on the floor, and lights that are on
 * cast a coloured glow. Markers stay the module's own HTML (same icons,
 * labels, colours and tap/hold actions): they are slotted children with
 * `data-fp-x / data-fp-y / data-fp-h` and this element pins each one to the
 * screen position of its 3D point after every render.
 *
 * Rendering is on demand: a frame is drawn only when the scene, the view or
 * the size changes, never in a loop, and not at all while off screen. Drag
 * sideways to turn the house, drag up/down to tilt, pinch or ctrl+wheel to
 * zoom. Taps on a room run that zone's actions (raycast to its floor).
 *
 * three.js is imported here only, so it loads with this chunk, when a
 * Floorplan is switched to 3D.
 */
import { LitElement, css, html, PropertyValues } from 'lit';
import * as THREE from 'three';
import { fitHouse, Fp3dFit } from './fp3d-fit';

export interface Fp3dGestures {
  onPointerDown: (e: PointerEvent) => void;
  onPointerMove: (e: PointerEvent) => void;
  onPointerUp: (e: PointerEvent) => void;
  onPointerLeave: (e: PointerEvent) => void;
  onPointerCancel: (e: PointerEvent) => void;
}

export interface Fp3dZone {
  id: string;
  /** Outline in percent of the picture (x, y pairs). */
  points: Array<{ x: number; y: number }>;
  /** Floor fill colour (any CSS colour) and opacity 0..1. */
  color: string;
  opacity: number;
  /** Wall colour; defaults to a soft white. */
  wallColor?: string | undefined;
  /** Light colour [r,g,b] when the room's light is on, for a room glow. */
  lightRgb?: [number, number, number] | undefined;
  lightLevel?: number | undefined;
  gestures?: Fp3dGestures | undefined;
}

export interface Fp3dLight {
  x: number;
  y: number;
  /** Height above the floor in percent of the wall height (default 90). */
  h?: number | undefined;
  rgb: [number, number, number];
  /** 0..1 */
  level: number;
}

export interface Fp3dView {
  /** Turn around the house, degrees. 0 = looking from the bottom edge of the plan. */
  azimuth: number;
  /** Tilt above the floor, degrees (15 = low, 90 = straight down). */
  elevation: number;
  /** 0.5 .. 2.5 (1 = the whole plan fits). */
  zoom: number;
}

export interface Fp3dScene {
  image: string;
  zones: Fp3dZone[];
  lights: Fp3dLight[];
  /** Wall height in percent of the plan width. */
  wallHeight: number;
  wallOpacity: number;
  view: Fp3dView;
  interactive: boolean;
  quality: 'auto' | 'low' | 'high';
  /** Hide markers that a wall covers from the current angle. */
  hideBehindWalls?: boolean | undefined;
  /** Zoom out while turning, whenever an edge of the house would be cut off. */
  autoZoom?: boolean | undefined;
  /** Darken the floor (0..0.9), e.g. when everything is off. */
  dim: number;
  dark: boolean;
}

const FLOOR_W = 10;
/** A wall this close to a marker is the one it hangs on, and does not hide it. */
const WALL_REACH = FLOOR_W * 0.025;

function cssColor(c: string, fallback = '#3d8bff'): THREE.Color {
  const out = new THREE.Color(fallback);
  if (!c) return out;
  try {
    // Resolve var(...) and named colours through the browser.
    if (/var\(|^[a-z]+$/i.test(c.trim()) && typeof document !== 'undefined') {
      const probe = document.createElement('span');
      probe.style.color = c;
      probe.style.display = 'none';
      document.body.appendChild(probe);
      const resolved = getComputedStyle(probe).color;
      probe.remove();
      if (resolved) c = resolved;
    }
    const m = /rgba?\(([^)]+)\)/.exec(c);
    if (m) {
      const [r, g, b] = m[1].split(/[ ,/]+/).map(Number);
      out.setRGB((r || 0) / 255, (g || 0) / 255, (b || 0) / 255, THREE.SRGBColorSpace);
      return out;
    }
    out.set(c);
  } catch {
    /* keep fallback */
  }
  return out;
}

export function isWebGLAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Lower quality on small/weak devices unless asked otherwise. */
function pixelRatio(quality: Fp3dScene['quality']): number {
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  if (quality === 'low') return 1;
  if (quality === 'high') return Math.min(dpr, 2);
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : undefined;
  const weak =
    (nav?.hardwareConcurrency && nav.hardwareConcurrency <= 4) || (nav?.deviceMemory && nav.deviceMemory <= 2);
  return weak ? 1 : Math.min(dpr, 1.5);
}

export class UcFloorplan3d extends LitElement {
  static override properties = {
    scene: { attribute: false },
  };

  declare scene: Fp3dScene | undefined;

  private _renderer: THREE.WebGLRenderer | null = null;
  private _three: THREE.Scene | null = null;
  private _camera: THREE.PerspectiveCamera | null = null;
  private _root: THREE.Group | null = null;
  private _floor: THREE.Mesh | null = null;
  private _zoneMeshes: Array<{ mesh: THREE.Mesh; zone: Fp3dZone }> = [];
  private _walls: THREE.Mesh[] = [];
  /** Corners of the house, for auto zoom. */
  private _corners: Array<[number, number, number]> = [];
  /** Someone pinched in past the fit: leave their zoom alone until the next view. */
  private _zoomedIn = false;
  private _texture: THREE.Texture | null = null;
  private _textureSrc = '';
  private _depth = FLOOR_W * 0.75;
  private _view: Fp3dView = { azimuth: 0, elevation: 55, zoom: 1 };
  private _viewKey = '';
  private _resize: ResizeObserver | null = null;
  private _io: IntersectionObserver | null = null;
  private _mo: MutationObserver | null = null;
  private _visible = true;
  private _raf = 0;
  private _drag: { x: number; y: number; az: number; el: number; moved: boolean; zone: Fp3dZone | null; id: number } | null =
    null;
  private _pinch: { d: number; zoom: number } | null = null;
  private _pointers = new Map<number, { x: number; y: number }>();
  private _raycaster = new THREE.Raycaster();

  static override styles = css`
    :host {
      display: block;
      position: relative;
      width: 100%;
      height: 100%;
      overflow: hidden;
      border-radius: inherit;
    }
    canvas {
      position: absolute;
      inset: 0;
      width: 100% !important;
      height: 100% !important;
      display: block;
      touch-action: pan-y;
      cursor: grab;
    }
    canvas.static {
      cursor: default;
    }
    .markers {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }
    ::slotted([data-fp-x]) {
      pointer-events: auto;
    }
  `;

  override render() {
    return html`<canvas class=${this.scene?.interactive === false ? 'static' : ''}></canvas>
      <div class="markers"><slot></slot></div>`;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this._renderer) this._observe();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._resize?.disconnect();
    this._io?.disconnect();
    this._mo?.disconnect();
    this._resize = this._io = this._mo = null;
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = 0;
  }

  protected override firstUpdated(): void {
    const canvas = this.renderRoot.querySelector('canvas') as HTMLCanvasElement;
    try {
      this._renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch {
      this.dispatchEvent(new CustomEvent('fp3d-unsupported', { bubbles: true, composed: true }));
      return;
    }
    this._renderer.outputColorSpace = THREE.SRGBColorSpace;
    this._renderer.setClearColor(0x000000, 0);
    this._three = new THREE.Scene();
    this._camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
    this._root = new THREE.Group();
    this._three.add(this._root);
    canvas.addEventListener('pointerdown', this._onDown);
    canvas.addEventListener('pointermove', this._onMove);
    canvas.addEventListener('pointerup', this._onUp);
    canvas.addEventListener('pointercancel', this._onCancel);
    canvas.addEventListener('pointerleave', this._onLeave);
    canvas.addEventListener('wheel', this._onWheel, { passive: false });
    this._observe();
    this._build();
  }

  protected override updated(changed: PropertyValues): void {
    if (changed.has('scene') && this._renderer) this._build();
  }

  /** The view currently shown (after the user turned or zoomed it). */
  get view(): Fp3dView {
    return { ...this._view };
  }

  /** Glide the camera to a view (camera preset chips). */
  flyTo(target: Fp3dView): void {
    const from = { ...this._view };
    // From a pinched-in view, glide to the zoom that will be shown, then hand back to auto zoom.
    const endZoom = this._zoomedIn ? Math.min(target.zoom, this._fitZoom(target)) : target.zoom;
    const reduce =
      typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Take the short way round.
    let dAz = (((target.azimuth - from.azimuth) % 360) + 540) % 360 - 180;
    if (reduce) dAz = target.azimuth - from.azimuth;
    const start = performance.now();
    const ms = reduce ? 0 : 450;
    const step = (now: number) => {
      const t = ms ? Math.min(1, (now - start) / ms) : 1;
      const e = 1 - Math.pow(1 - t, 3);
      this._view = {
        azimuth: from.azimuth + dAz * e,
        elevation: from.elevation + (target.elevation - from.elevation) * e,
        zoom: from.zoom + (endZoom - from.zoom) * e,
      };
      if (t === 1) {
        this._view.zoom = target.zoom;
        this._zoomedIn = false;
      }
      this._frame();
      if (t < 1) requestAnimationFrame(step);
      else
        this.dispatchEvent(new CustomEvent('fp3d-view-changed', { detail: this.view, bubbles: true, composed: true }));
    };
    requestAnimationFrame(step);
  }

  private _observe(): void {
    this._resize = new ResizeObserver(() => this._schedule());
    this._resize.observe(this);
    this._io = new IntersectionObserver(entries => {
      this._visible = entries.some(e => e.isIntersecting);
      if (this._visible) this._schedule();
    });
    this._io.observe(this);
    // Markers are re-rendered by Lit (their style is rewritten): pin them again.
    this._mo = new MutationObserver(() => this._placeMarkers());
    this._mo.observe(this, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'data-fp-x', 'data-fp-y'] });
  }

  // ── scene ──────────────────────────────────────────────────────────────

  private _build(): void {
    const s = this.scene;
    if (!s || !this._root || !this._three) return;
    const viewKey = JSON.stringify(s.view);
    if (viewKey !== this._viewKey) {
      this._viewKey = viewKey;
      this._view = { ...s.view };
      this._zoomedIn = false;
    }
    this._renderer?.setPixelRatio(pixelRatio(s.quality));

    if (s.image !== this._textureSrc) {
      this._textureSrc = s.image;
      this._texture?.dispose();
      this._texture = null;
      if (s.image) {
        new THREE.TextureLoader().load(
          s.image,
          tex => {
            if (this._textureSrc !== s.image) return tex.dispose();
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = 4;
            this._texture = tex;
            const img = tex.image as { width?: number; height?: number } | undefined;
            if (img?.width && img?.height) this._depth = (FLOOR_W * img.height) / img.width;
            this._build();
          },
          undefined,
          () => {
            /* picture failed: keep a plain floor */
          }
        );
      }
    }

    // Rebuild the house: cheap (a few dozen meshes) and only on change.
    for (const child of [...this._root.children]) {
      this._root.remove(child);
      child.traverse(o => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose?.();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        const free = (m: THREE.Material) => {
          // Glow pools own their canvas texture; the plan picture is kept.
          const map = (m as THREE.MeshBasicMaterial).map;
          if (map && map !== this._texture) map.dispose();
          m.dispose();
        };
        if (Array.isArray(mat)) mat.forEach(free);
        else if (mat) free(mat);
      });
    }
    const three = this._three;
    three.children.filter(c => (c as THREE.Light).isLight).forEach(l => three.remove(l));
    this._zoneMeshes = [];
    this._walls = [];

    const W = FLOOR_W;
    const D = this._depth;
    const wallH = (Math.max(2, Math.min(40, s.wallHeight)) / 100) * W;
    const toX = (px: number) => (px / 100 - 0.5) * W;
    const toZ = (py: number) => (py / 100 - 0.5) * D;
    this._corners = [];
    for (const x of [-W / 2, W / 2])
      for (const z of [-D / 2, D / 2]) this._corners.push([x, 0, z], [x, -W * 0.02, z]);

    // Lighting: soft sky + a key light; darker when "dimmed".
    const ambient = (s.dark ? 0.55 : 0.85) * (1 - s.dim);
    this._three.add(new THREE.HemisphereLight(0xffffff, 0x9aa2b2, ambient + 0.6));
    const key = new THREE.DirectionalLight(0xffffff, 0.9 * (1 - s.dim * 0.7));
    key.position.set(-W * 0.6, W * 1.2, D * 0.8);
    this._three.add(key);

    // Floor: the plan picture.
    const floorMat = new THREE.MeshStandardMaterial({
      color: this._texture ? 0xffffff : s.dark ? 0x2a2f3a : 0xeef0f5,
      map: this._texture,
      roughness: 0.95,
      metalness: 0,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
    floor.rotation.x = -Math.PI / 2;
    this._root.add(floor);
    this._floor = floor;
    // Slab edge under the floor, so the house reads as a model.
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(W, W * 0.02, D),
      new THREE.MeshStandardMaterial({ color: s.dark ? 0x1c2028 : 0xd9dde6, roughness: 1 })
    );
    slab.position.y = -W * 0.01 - 0.001;
    this._root.add(slab);

    // Rooms: floor fill + walls along every edge.
    const wallThick = W * 0.008;
    for (const zone of s.zones) {
      if (zone.points.length < 3) continue;
      const shape = new THREE.Shape(zone.points.map(p => new THREE.Vector2(toX(p.x), -toZ(p.y))));
      const fillMat = new THREE.MeshBasicMaterial({
        color: cssColor(zone.color),
        transparent: true,
        opacity: Math.max(0, Math.min(1, zone.opacity)),
        depthWrite: false,
      });
      const fill = new THREE.Mesh(new THREE.ShapeGeometry(shape), fillMat);
      fill.rotation.x = -Math.PI / 2;
      fill.position.y = 0.004;
      this._root.add(fill);
      this._zoneMeshes.push({ mesh: fill, zone });

      const wallMat = new THREE.MeshStandardMaterial({
        color: cssColor(zone.wallColor || '', s.dark ? '#c9cfdb' : '#ffffff'),
        roughness: 0.8,
        transparent: s.wallOpacity < 1,
        opacity: s.wallOpacity,
      });
      for (let i = 0; i < zone.points.length; i++) {
        const a = zone.points[i];
        const b = zone.points[(i + 1) % zone.points.length];
        this._corners.push([toX(a.x), wallH, toZ(a.y)]);
        const ax = toX(a.x), az = toZ(a.y), bx = toX(b.x), bz = toZ(b.y);
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 0.01) continue;
        const wall = new THREE.Mesh(new THREE.BoxGeometry(len + wallThick, wallH, wallThick), wallMat);
        wall.position.set((ax + bx) / 2, wallH / 2, (az + bz) / 2);
        wall.rotation.y = -Math.atan2(bz - az, bx - ax);
        this._root.add(wall);
        this._walls.push(wall);
      }
      // A room light that is on also washes its floor.
      if (zone.lightRgb && (zone.lightLevel ?? 0) > 0) {
        const c = zone.points.reduce((acc, p) => ({ x: acc.x + p.x / zone.points.length, y: acc.y + p.y / zone.points.length }), { x: 0, y: 0 });
        this._addLight(toX(c.x), wallH * 0.9, toZ(c.y), zone.lightRgb, zone.lightLevel ?? 1, W);
      }
    }

    for (const l of s.lights) {
      if (l.level <= 0) continue;
      const h = ((l.h ?? 90) / 100) * wallH;
      this._addLight(toX(l.x), Math.max(0.05, h), toZ(l.y), l.rgb, l.level, W);
    }

    this._schedule();
  }

  private _addLight(x: number, y: number, z: number, rgb: [number, number, number], level: number, W: number): void {
    const color = new THREE.Color().setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace);
    const light = new THREE.PointLight(color, 6 * level, W * 0.45, 1.6);
    light.position.set(x, y, z);
    this._three?.add(light);
    // Visible glow pool on the floor (additive), so it reads even on a bright plan.
    const size = W * 0.28;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${0.75 * level})`);
    g.addColorStop(0.45, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${0.25 * level})`);
    g.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, 0.006, z);
    this._root?.add(pool);
  }

  // ── camera + frame ─────────────────────────────────────────────────────

  /** Distance at zoom 1: fits the plan's diagonal in the narrower field of view. */
  private _baseDistance(aspect: number): number {
    const vFov = ((this._camera?.fov ?? 35) * Math.PI) / 180;
    const span = Math.max(FLOOR_W, this._depth);
    return (span * 0.46) / Math.tan(Math.min(vFov, 2 * Math.atan(Math.tan(vFov / 2) * aspect)) / 2);
  }

  private _fit(view: Fp3dView, aspect: number): Fp3dFit | null {
    if (!this.scene?.autoZoom || !this._camera || !this._corners.length) return null;
    const { az, el } = this._angles(view);
    return fitHouse(this._corners, az, el, (this._camera.fov * Math.PI) / 180, aspect);
  }

  private _angles(v: Fp3dView): { az: number; el: number } {
    return {
      az: (v.azimuth * Math.PI) / 180,
      el: (Math.max(12, Math.min(90, v.elevation)) * Math.PI) / 180,
    };
  }

  private get _aspect(): number {
    return (this.clientWidth || 1) / (this.clientHeight || 1);
  }

  /** The closest zoom that still shows the whole house (no limit without auto zoom). */
  private _fitZoom(view: Fp3dView): number {
    const fit = this._fit(view, this._aspect);
    return fit ? this._baseDistance(this._aspect) / fit.dist : Infinity;
  }

  /** The zoom on screen, after auto zoom. */
  private _shownZoom(): number {
    return this._zoomedIn ? this._view.zoom : Math.min(this._view.zoom, this._fitZoom(this._view));
  }

  private _setZoom(zoom: number): void {
    // Auto zoom may already be further out than 0.5 on a narrow card.
    const fit = this._fitZoom(this._view);
    this._view.zoom = Math.max(Math.min(0.5, fit), Math.min(2.5, zoom));
    this._zoomedIn = this._view.zoom > fit;
    this._schedule();
  }

  private _placeCamera(aspect: number): void {
    const cam = this._camera;
    if (!cam) return;
    const { az, el } = this._angles(this._view);
    const fit = this._fit(this._view, aspect);
    const asked = this._baseDistance(aspect) / Math.max(fit ? 0.05 : 0.4, Math.min(3, this._view.zoom || 1));
    const dist = fit && !this._zoomedIn ? Math.max(asked, fit.dist) : asked;
    cam.aspect = aspect;
    cam.position.set(dist * Math.cos(el) * Math.sin(az), dist * Math.sin(el), dist * Math.cos(el) * Math.cos(az));
    cam.up.set(0, 1, 0);
    if (el > 1.55) cam.up.set(-Math.sin(az), 0, -Math.cos(az));
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    if (fit) {
      // Slide the picture so the house sits in the middle; the near side looks bigger than the far side.
      cam.projectionMatrix.elements[8] = fit.cx;
      cam.projectionMatrix.elements[9] = fit.cy;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    }
  }

  private _schedule(): void {
    if (this._raf || !this._renderer) return;
    this._raf = requestAnimationFrame(() => {
      this._raf = 0;
      this._frame();
    });
  }

  private _frame(): void {
    if (!this._renderer || !this._three || !this._camera || !this._visible) return;
    const w = this.clientWidth || 1;
    const h = this.clientHeight || 1;
    const size = this._renderer.getSize(new THREE.Vector2());
    if (size.x !== w || size.y !== h) this._renderer.setSize(w, h, false);
    this._placeCamera(w / h);
    this._renderer.render(this._three, this._camera);
    this._placeMarkers();
  }

  /** Pin every slotted marker to the screen point of its 3D position. */
  private _placeMarkers(): void {
    if (!this._camera || !this.scene) return;
    const w = this.clientWidth || 1;
    const h = this.clientHeight || 1;
    const W = FLOOR_W;
    const D = this._depth;
    const wallH = (Math.max(2, Math.min(40, this.scene.wallHeight)) / 100) * W;
    const v = new THREE.Vector3();
    this._mo?.disconnect();
    for (const el of Array.from(this.querySelectorAll<HTMLElement>('[data-fp-x]'))) {
      const x = Number(el.dataset.fpX);
      const y = Number(el.dataset.fpY);
      const hh = Number(el.dataset.fpH ?? 0);
      v.set((x / 100 - 0.5) * W, (hh / 100) * wallH, (y / 100 - 0.5) * D);
      el.toggleAttribute('data-fp-behind', this._isBehindWall(v));
      v.project(this._camera);
      const sx = ((v.x + 1) / 2) * w;
      const sy = ((1 - v.y) / 2) * h;
      el.style.left = `${sx}px`;
      el.style.top = `${sy}px`;
      el.style.visibility = v.z > 1 ? 'hidden' : '';
    }
    if (this._mo) this._mo.observe(this, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'data-fp-x', 'data-fp-y'] });
  }

  /** Whether a wall stands between the camera and a point of the house. */
  private _isBehindWall(point: THREE.Vector3): boolean {
    if (!this.scene?.hideBehindWalls || this.scene.wallOpacity <= 0 || !this._camera) return false;
    const dir = point.clone().sub(this._camera.position);
    const far = dir.length() - WALL_REACH;
    const ray = new THREE.Raycaster(this._camera.position, dir.normalize(), 0, far);
    return ray.intersectObjects(this._walls, false).length > 0;
  }

  // ── input ──────────────────────────────────────────────────────────────

  private _zoneAt(e: PointerEvent): Fp3dZone | null {
    if (!this._camera || !this._zoneMeshes.length) return null;
    const r = (e.target as HTMLElement).getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this._raycaster.setFromCamera(ndc, this._camera);
    const hits = this._raycaster.intersectObjects(this._zoneMeshes.map(z => z.mesh), false);
    if (!hits.length) return null;
    return this._zoneMeshes.find(z => z.mesh === hits[0].object)?.zone ?? null;
  }

  private _onDown = (e: PointerEvent) => {
    this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this._pointers.size === 2 && this.scene?.interactive !== false) {
      const [a, b] = [...this._pointers.values()];
      this._pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: this._shownZoom() };
      if (this._drag?.zone?.gestures) this._drag.zone.gestures.onPointerCancel(e);
      this._drag = null;
      return;
    }
    const zone = this._zoneAt(e);
    this._drag = { x: e.clientX, y: e.clientY, az: this._view.azimuth, el: this._view.elevation, moved: false, zone, id: e.pointerId };
    zone?.gestures?.onPointerDown(e);
  };

  private _onMove = (e: PointerEvent) => {
    if (this._pointers.has(e.pointerId)) this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this._pinch && this._pointers.size === 2) {
      const [a, b] = [...this._pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      this._setZoom(this._pinch.zoom * (d / Math.max(1, this._pinch.d)));
      return;
    }
    const d = this._drag;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) > 6) {
      if (this.scene?.interactive === false) return;
      // Mostly vertical drags on touch scroll the page instead.
      if (e.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx) * 1.5) {
        d.zone?.gestures?.onPointerCancel(e);
        this._drag = null;
        return;
      }
      d.moved = true;
      d.zone?.gestures?.onPointerCancel(e);
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    }
    if (d.moved) {
      this._view.azimuth = d.az - dx * 0.4;
      if (e.pointerType !== 'touch') this._view.elevation = Math.max(15, Math.min(90, d.el + dy * 0.3));
      this._schedule();
      this.dispatchEvent(new CustomEvent('fp3d-view-changed', { detail: this.view, bubbles: true, composed: true }));
    } else {
      d.zone?.gestures?.onPointerMove(e);
    }
  };

  private _onUp = (e: PointerEvent) => {
    this._pointers.delete(e.pointerId);
    if (this._pointers.size < 2) this._pinch = null;
    const d = this._drag;
    this._drag = null;
    if (d && !d.moved) d.zone?.gestures?.onPointerUp(e);
  };

  private _onCancel = (e: PointerEvent) => {
    this._pointers.delete(e.pointerId);
    this._pinch = null;
    this._drag?.zone?.gestures?.onPointerCancel(e);
    this._drag = null;
  };

  private _onLeave = (e: PointerEvent) => {
    if (this._drag && !this._drag.moved) this._drag.zone?.gestures?.onPointerLeave(e);
  };

  private _onWheel = (e: WheelEvent) => {
    // Plain wheel scrolls the dashboard; ctrl/⌘ + wheel (and trackpad pinch) zooms.
    if (!(e.ctrlKey || e.metaKey) || this.scene?.interactive === false) return;
    e.preventDefault();
    this._setZoom(this._shownZoom() * Math.exp(-e.deltaY * 0.002));
  };
}

if (!customElements.get('uc-floorplan-3d')) customElements.define('uc-floorplan-3d', UcFloorplan3d);
