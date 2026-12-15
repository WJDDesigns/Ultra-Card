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
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { fitHouse, Fp3dFit } from './fp3d-fit';
import { buildObject } from './fp3d-objects';
import { finishSpec, finishTexture, finishTile, scaleUvs, wallGeometry } from './fp3d-materials';
import type { FloorplanObjectKind } from '../../types';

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
  /** This room's own wall finish (else the house finish). */
  wallMaterial?: string | undefined;
  /** This room's own floor finish and colour (else the house floor shows through). */
  floorMaterial?: string | undefined;
  floorColor?: string | undefined;
  /** Light colour [r,g,b] when the room's light is on, for a room glow. */
  lightRgb?: [number, number, number] | undefined;
  lightLevel?: number | undefined;
  /** Motion seen: the floor fill pulses. */
  motion?: boolean | undefined;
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

/** A 3D object standing in the house (furniture, or a lamp / TV / fan that follows an entity). */
export interface Fp3dObject {
  id: string;
  kind: FloorplanObjectKind;
  /** Percent of the plan. */
  x: number;
  y: number;
  /** Degrees. */
  rotation: number;
  /** Overall size, 1 = real size. */
  scale: number;
  /** Stretch along width / height / depth, 1 = as built. */
  sx: number;
  sy: number;
  sz: number;
  /** Metres above the floor (or below the ceiling for hanging objects). */
  lift: number;
  ceiling: boolean;
  /** Main colour (CSS), empty = the object's own. */
  color: string;
  active: boolean;
  level: number;
  rgb: [number, number, number];
  /** Artwork for a TV screen. */
  picture?: string | undefined;
  unavailable?: boolean | undefined;
  selected?: boolean | undefined;
  gestures?: Fp3dGestures | undefined;
}

export interface Fp3dView {
  /** Turn around the house, degrees. 0 = looking from the bottom edge of the plan. */
  azimuth: number;
  /** Tilt above the floor, degrees (15 = low, 90 = straight down). */
  elevation: number;
  /** 0.5 .. 4 (1 = the whole plan fits). */
  zoom: number;
  /** Point the camera looks at, percent of the plan (default the middle). */
  cx?: number | undefined;
  cy?: number | undefined;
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
  /** 3D objects in the house. */
  objects?: Fp3dObject[] | undefined;
  /** Real width of the plan in metres (objects are built at real size). */
  houseWidth?: number | undefined;
  /** Soft shadows from the key light. */
  shadows?: boolean | undefined;
  /** Editor: drag objects to move them, tap to pick them. */
  editObjects?: boolean | undefined;
  /** Real sun: compass azimuth and elevation in degrees (sun.sun), plus which way north is on the plan. */
  sun?: { azimuth: number; elevation: number; north: number } | undefined;
  /** Raise walls along every room zone edge (default true). */
  zoneWalls?: boolean | undefined;
  /** Hand-drawn walls, percent of the plan; an optional door gap at doorAt % along it, doorWidth % wide. */
  walls?: Array<{ x1: number; y1: number; x2: number; y2: number; door: boolean; doorAt: number; doorWidth: number }> | undefined;
  /** Editor: objects dragged near a wall snap against it and turn to face the room. */
  snap?: boolean | undefined;
  /** Tapping a room without its own actions flies the camera into it. */
  flyToRooms?: boolean | undefined;
  /** Double-tap on the floor glides back to the start view. */
  doubleTapReset?: boolean | undefined;
  /** House floor finish ('plan' = the picture), its colour and how much plan shows over it (0..1). */
  floorMaterial?: string | undefined;
  floorColor?: string | undefined;
  floorPlanOpacity?: number | undefined;
  /** House wall finish and colour. */
  wallMaterial?: string | undefined;
  wallColor?: string | undefined;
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
  private _objectRoots: Array<{ group: THREE.Group; obj: Fp3dObject }> = [];
  private _animators: Array<(dt: number) => void> = [];
  private _animRaf = 0;
  private _animLast = 0;
  private _pictures = new Map<string, THREE.Texture | null>();
  private _lastTap: { t: number; x: number; y: number } | null = null;
  private _objDrag: { id: number; obj: Fp3dObject; group: THREE.Group; dx: number; dz: number; moved: boolean; sx: number; sy: number } | null = null;
  private _walls: THREE.Mesh[] = [];
  /** Wall lines on the floor (world x/z), for snapping objects. */
  private _segments: Array<{ ax: number; az: number; bx: number; bz: number }> = [];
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
    this._stopAnim();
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
    this._renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this._three = new THREE.Scene();
    try {
      // Soft studio reflections, so metal, glass and screens read as real materials.
      const pmrem = new THREE.PMREMGenerator(this._renderer);
      this._three.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this._three.environmentIntensity = 0.35;
      pmrem.dispose();
    } catch {
      /* plain lighting */
    }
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
      const fcx = from.cx ?? 50;
      const fcy = from.cy ?? 50;
      this._view = {
        azimuth: from.azimuth + dAz * e,
        elevation: from.elevation + (target.elevation - from.elevation) * e,
        zoom: from.zoom + (endZoom - from.zoom) * e,
        cx: fcx + ((target.cx ?? 50) - fcx) * e,
        cy: fcy + ((target.cy ?? 50) - fcy) * e,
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
      this._syncAnim();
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
          if (map && map !== this._texture && !map.userData?.fpKeep) map.dispose();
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
    this._objectRoots = [];
    this._animators = [];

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
    const key = new THREE.DirectionalLight(0xffffff, 0.9 * (1 - s.dim * 0.7));
    key.position.set(-W * 0.6, W * 1.2, D * 0.8);
    if (s.sun) {
      // The real sun: warm and low at dawn and dusk, white at noon, moonlight at night.
      const el = s.sun.elevation;
      const day = Math.max(0, Math.min(1, (el + 4) / 20));
      const az = ((s.sun.azimuth - s.sun.north) * Math.PI) / 180;
      const h = Math.max(4, el);
      const r = W * 1.6;
      // Compass: 0 = north = top of the plan (-z), 90 = east = right (+x).
      key.position.set(
        Math.sin(az) * r * Math.cos((h * Math.PI) / 180),
        r * Math.sin((h * Math.PI) / 180),
        -Math.cos(az) * r * Math.cos((h * Math.PI) / 180)
      );
      const warm = new THREE.Color(0xffb36b);
      const noon = new THREE.Color(0xfff6e8);
      const moon = new THREE.Color(0x8fa6d8);
      key.color = day > 0 ? warm.lerp(noon, Math.min(1, Math.max(0, (el - 2) / 25))) : moon;
      key.intensity = (day > 0 ? 0.35 + 1.25 * day : 0.25) * (1 - s.dim * 0.7);
      const sky = new THREE.Color(0xffffff).lerp(new THREE.Color(0x4a5a8a), 1 - day);
      this._three.add(new THREE.HemisphereLight(sky, 0x4b5160, (ambient + 0.6) * (0.45 + 0.55 * day)));
    } else {
      this._three.add(new THREE.HemisphereLight(0xffffff, 0x9aa2b2, ambient + 0.6));
    }
    const shadows = s.shadows !== false && s.quality !== 'low';
    if (this._renderer) this._renderer.shadowMap.enabled = shadows;
    if (shadows) {
      key.castShadow = true;
      const size = s.quality === 'high' ? 2048 : 1024;
      key.shadow.mapSize.set(size, size);
      const r = Math.max(W, D) * 0.75;
      Object.assign(key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.5, far: W * 4 });
      key.shadow.camera.updateProjectionMatrix();
      key.shadow.bias = -0.0008;
      key.shadow.normalBias = 0.02;
      key.shadow.radius = 4;
    }
    this._three.add(key);

    // Real-size tiles: world units per metre.
    const unit = W / Math.max(1, s.houseWidth || 12);
    const finishMat = (kind: string | undefined, color: string | undefined, fallback?: string) => {
      const spec = kind ? finishSpec(kind) : undefined;
      if (!spec || !kind) return null;
      const tint = color ? cssColor(color, fallback || spec.color) : null;
      const map = finishTexture(kind, tint);
      return new THREE.MeshStandardMaterial({
        color: map ? 0xffffff : tint || new THREE.Color(spec.color),
        map,
        roughness: spec.roughness,
        metalness: spec.metalness ?? 0,
        envMapIntensity: 0.6,
      });
    };

    // Floor: the plan picture, or a finish with the plan faintly over it.
    const floorKind = s.floorMaterial && s.floorMaterial !== 'plan' ? s.floorMaterial : '';
    const floorFinish = floorKind ? finishMat(floorKind, s.floorColor) : null;
    let floor: THREE.Mesh;
    if (floorFinish) {
      const geo = new THREE.PlaneGeometry(W, D);
      const tile = finishTile(floorKind) * unit;
      scaleUvs(geo, W / tile, D / tile);
      floor = new THREE.Mesh(geo, floorFinish);
      const over = Math.max(0, Math.min(1, s.floorPlanOpacity ?? 0.35));
      if (this._texture && over > 0) {
        const plan = new THREE.Mesh(
          new THREE.PlaneGeometry(W, D),
          new THREE.MeshBasicMaterial({ map: this._texture, transparent: true, opacity: over, depthWrite: false })
        );
        plan.rotation.x = -Math.PI / 2;
        plan.position.y = 0.002;
        this._root.add(plan);
      }
    } else {
      const floorMat = new THREE.MeshStandardMaterial({
        color: this._texture ? 0xffffff : s.dark ? 0x2a2f3a : 0xeef0f5,
        map: this._texture,
        roughness: 0.95,
        metalness: 0,
      });
      floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
    }
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this._root.add(floor);
    this._floor = floor;
    const wallMaterialFor = (kind: string, color: string | undefined) => {
      const fallback = s.dark && kind === 'paint' ? '#c9cfdb' : undefined;
      const mat =
        finishMat(kind, color || fallback, fallback) ||
        new THREE.MeshStandardMaterial({ color: cssColor(color || '', s.dark ? '#c9cfdb' : '#ffffff'), roughness: 0.8 });
      const glass = kind === 'glass';
      const opacity = glass ? Math.min(s.wallOpacity, 0.35) : s.wallOpacity;
      mat.transparent = opacity < 1;
      mat.opacity = opacity;
      return { mat, tile: finishTile(kind) * unit };
    };
    const houseWall = () => wallMaterialFor(s.wallMaterial || 'paint', s.wallColor);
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
      if (zone.motion) {
        const base = Math.max(0.25, fillMat.opacity);
        let t = 0;
        this._animators.push(dt => {
          t += dt;
          fillMat.opacity = base * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 3.9)));
        });
      }
      this._zoneMeshes.push({ mesh: fill, zone });
      // The room's own floor finish, under the fill.
      if (zone.floorMaterial && zone.floorMaterial !== 'plan') {
        const mat = finishMat(zone.floorMaterial, zone.floorColor);
        if (mat) {
          const geo = new THREE.ShapeGeometry(shape);
          const tile = finishTile(zone.floorMaterial) * unit;
          scaleUvs(geo, 1 / tile, 1 / tile);
          const roomFloor = new THREE.Mesh(geo, mat);
          roomFloor.rotation.x = -Math.PI / 2;
          roomFloor.position.y = 0.002;
          roomFloor.receiveShadow = true;
          this._root.add(roomFloor);
        }
      }

      const ownWall = zone.wallMaterial || zone.wallColor;
      const { mat: wallMat, tile: wallTile } = ownWall
        ? wallMaterialFor(zone.wallMaterial || s.wallMaterial || 'paint', zone.wallColor || s.wallColor)
        : houseWall();
      const glassWall = (zone.wallMaterial || s.wallMaterial) === 'glass';
      for (let i = 0; s.zoneWalls !== false && i < zone.points.length; i++) {
        const a = zone.points[i];
        const b = zone.points[(i + 1) % zone.points.length];
        this._corners.push([toX(a.x), wallH, toZ(a.y)]);
        const ax = toX(a.x), az = toZ(a.y), bx = toX(b.x), bz = toZ(b.y);
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 0.01) continue;
        const wall = new THREE.Mesh(wallGeometry(len + wallThick, wallH, wallThick, wallTile), wallMat);
        wall.position.set((ax + bx) / 2, wallH / 2, (az + bz) / 2);
        wall.rotation.y = -Math.atan2(bz - az, bx - ax);
        wall.castShadow = s.wallOpacity >= 0.5 && !glassWall;
        wall.receiveShadow = true;
        this._root.add(wall);
        this._walls.push(wall);
      }
      // A room light that is on also washes its floor.
      if (zone.lightRgb && (zone.lightLevel ?? 0) > 0) {
        const c = zone.points.reduce((acc, p) => ({ x: acc.x + p.x / zone.points.length, y: acc.y + p.y / zone.points.length }), { x: 0, y: 0 });
        this._addLight(toX(c.x), wallH * 0.9, toZ(c.y), zone.lightRgb, zone.lightLevel ?? 1, W);
      }
    }

    // Hand-drawn walls, with a door gap where asked.
    this._segments = [];
    if (s.zoneWalls !== false)
      for (const zone of s.zones)
        for (let i = 0; i < zone.points.length; i++) {
          const a = zone.points[i];
          const b = zone.points[(i + 1) % zone.points.length];
          this._segments.push({ ax: toX(a.x), az: toZ(a.y), bx: toX(b.x), bz: toZ(b.y) });
        }
    if (s.walls?.length) {
      const { mat, tile: drawnTile } = houseWall();
      const drawnGlass = s.wallMaterial === 'glass';
      const piece = (ax: number, az: number, bx: number, bz: number, h = wallH, y0 = 0) => {
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 0.01) return;
        const wall = new THREE.Mesh(wallGeometry(len + wallThick, h, wallThick, drawnTile), mat);
        wall.position.set((ax + bx) / 2, y0 + h / 2, (az + bz) / 2);
        wall.rotation.y = -Math.atan2(bz - az, bx - ax);
        wall.castShadow = s.wallOpacity >= 0.5 && !drawnGlass;
        wall.receiveShadow = true;
        this._root?.add(wall);
        this._walls.push(wall);
      };
      for (const w of s.walls) {
        const ax = toX(w.x1), az = toZ(w.y1), bx = toX(w.x2), bz = toZ(w.y2);
        this._corners.push([ax, wallH, az], [bx, wallH, bz]);
        this._segments.push({ ax, az, bx, bz });
        if (!w.door) {
          piece(ax, az, bx, bz);
          continue;
        }
        const t0 = Math.max(0, (w.doorAt - w.doorWidth / 2) / 100);
        const t1 = Math.min(1, (w.doorAt + w.doorWidth / 2) / 100);
        const at = (t: number): [number, number] => [ax + (bx - ax) * t, az + (bz - az) * t];
        const [g0x, g0z] = at(t0);
        const [g1x, g1z] = at(t1);
        piece(ax, az, g0x, g0z);
        piece(g1x, g1z, bx, bz);
        // A lintel over the gap keeps the wall line readable.
        const lintel = wallH * 0.18;
        piece(g0x, g0z, g1x, g1z, lintel, wallH - lintel);
      }
    }

    for (const l of s.lights) {
      if (l.level <= 0) continue;
      const h = ((l.h ?? 90) / 100) * wallH;
      this._addLight(toX(l.x), Math.max(0.05, h), toZ(l.y), l.rgb, l.level, W);
    }

    this._buildObjects(s, wallH, toX, toZ);

    this._schedule();
    this._syncAnim();
  }

  /** Units per metre in the scene. */
  private _metre(s: Fp3dScene): number {
    return FLOOR_W / Math.max(2, Math.min(200, s.houseWidth || 12));
  }

  private _picture(url: string | undefined): THREE.Texture | null {
    if (!url) return null;
    if (this._pictures.has(url)) return this._pictures.get(url) ?? null;
    this._pictures.set(url, null);
    if (this._pictures.size > 12) {
      const [first] = this._pictures.keys();
      this._pictures.get(first)?.dispose();
      this._pictures.delete(first);
    }
    new THREE.TextureLoader().load(
      url,
      tex => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.userData.fpKeep = true;
        this._pictures.set(url, tex);
        this._build();
      },
      undefined,
      () => undefined
    );
    return null;
  }

  private _buildObjects(s: Fp3dScene, wallH: number, toX: (p: number) => number, toZ: (p: number) => number): void {
    if (!this._root || !s.objects?.length) return;
    const u = this._metre(s);
    // Hang from the top of the (cut-away) walls, so lights and fans stay inside the room.
    const ceilingY = Math.min(Math.max(wallH, 0.9 * u), 2.6 * u);
    for (const obj of s.objects) {
      const built = buildObject(obj.kind, {
        active: obj.active,
        level: obj.level,
        rgb: obj.rgb,
        body: obj.color ? cssColor(obj.color) : null,
        picture: obj.kind === 'tv' && obj.active ? this._picture(obj.picture) : null,
        unavailable: obj.unavailable,
      });
      const group = built.group;
      const k = u * Math.max(0.1, Math.min(5, obj.scale || 1));
      group.scale.set(k * (obj.sx || 1), k * (obj.sy || 1), k * (obj.sz || 1));
      group.rotation.y = (-(obj.rotation || 0) * Math.PI) / 180;
      const y = obj.ceiling ? ceilingY - obj.lift * u : obj.lift * u;
      group.position.set(toX(obj.x), Math.max(obj.ceiling ? 0.05 : 0, y), toZ(obj.y));
      group.userData.fpObjectId = obj.id;
      this._root.add(group);
      this._objectRoots.push({ group, obj });
      if (built.animate) this._animators.push(built.animate);
      group.updateMatrixWorld(true);
      for (const glow of built.glows) {
        const p = group.localToWorld(glow.pos.clone());
        this._addLight(p.x, p.y, p.z, glow.rgb, glow.level, FLOOR_W);
      }
      if (obj.selected) this._addSelection(group, obj);
    }
  }

  /** A ring on the floor around the object being edited. */
  private _addSelection(group: THREE.Group, obj: Fp3dObject): void {
    const box = new THREE.Box3().setFromObject(group);
    const size = box.getSize(new THREE.Vector3());
    const r = Math.max(size.x, size.z) * 0.62 + 0.05;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(r, r + FLOOR_W * 0.006, 64),
      new THREE.MeshBasicMaterial({ color: 0x3d8bff, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(group.position.x, obj.ceiling ? 0.01 : Math.max(0.01, box.min.y + 0.01), group.position.z);
    this._root?.add(ring);
  }

  // ── animation (only while something moves) ────────────────────────────

  private _syncAnim(): void {
    const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!this._animators.length || !this._visible || reduce) return this._stopAnim();
    if (this._animRaf) return;
    this._animLast = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - this._animLast) / 1000);
      this._animLast = now;
      for (const a of this._animators) a(dt);
      this._frame();
      this._animRaf = this._animators.length && this._visible ? requestAnimationFrame(tick) : 0;
    };
    this._animRaf = requestAnimationFrame(tick);
  }

  private _stopAnim(): void {
    if (this._animRaf) cancelAnimationFrame(this._animRaf);
    this._animRaf = 0;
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
    if (Math.abs((view.cx ?? 50) - 50) > 0.5 || Math.abs((view.cy ?? 50) - 50) > 0.5) return null;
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
    this._view.zoom = Math.max(Math.min(0.5, fit), Math.min(4, zoom));
    this._zoomedIn = this._view.zoom > fit;
    this._schedule();
  }

  private _placeCamera(aspect: number): void {
    const cam = this._camera;
    if (!cam) return;
    const { az, el } = this._angles(this._view);
    const fit = this._fit(this._view, aspect);
    const asked = this._baseDistance(aspect) / Math.max(fit ? 0.05 : 0.4, Math.min(4, this._view.zoom || 1));
    const dist = fit && !this._zoomedIn ? Math.max(asked, fit.dist) : asked;
    cam.aspect = aspect;
    const tx = (((this._view.cx ?? 50) - 50) / 100) * FLOOR_W;
    const tz = (((this._view.cy ?? 50) - 50) / 100) * this._depth;
    cam.position.set(
      tx + dist * Math.cos(el) * Math.sin(az),
      dist * Math.sin(el),
      tz + dist * Math.cos(el) * Math.cos(az)
    );
    cam.up.set(0, 1, 0);
    if (el > 1.55) cam.up.set(-Math.sin(az), 0, -Math.cos(az));
    cam.lookAt(tx, 0, tz);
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

  private _ndc(e: PointerEvent): THREE.Vector2 {
    const r = (e.target as HTMLElement).getBoundingClientRect();
    return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }

  private _objectAt(e: PointerEvent): { group: THREE.Group; obj: Fp3dObject } | null {
    if (!this._camera || !this._objectRoots.length) return null;
    this._raycaster.setFromCamera(this._ndc(e), this._camera);
    const hits = this._raycaster.intersectObjects(this._objectRoots.map(o => o.group), true);
    for (const hit of hits) {
      let o: THREE.Object3D | null = hit.object;
      while (o && o.userData.fpObjectId === undefined) o = o.parent;
      const found = o && this._objectRoots.find(r => r.group === o);
      if (found) return found;
    }
    return null;
  }

  /** The floor point (percent of the plan) under the pointer. */
  private _floorAt(e: PointerEvent): { x: number; y: number } | null {
    if (!this._camera) return null;
    this._raycaster.setFromCamera(this._ndc(e), this._camera);
    const p = new THREE.Vector3();
    if (!this._raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return null;
    return { x: (p.x / FLOOR_W + 0.5) * 100, y: (p.z / this._depth + 0.5) * 100 };
  }

  private _onDown = (e: PointerEvent) => {
    this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this._pointers.size === 1) {
      const hitObj = this._objectAt(e);
      if (hitObj && this.scene?.editObjects) {
        const at = this._floorAt(e);
        this._objDrag = {
          id: e.pointerId,
          obj: hitObj.obj,
          group: hitObj.group,
          dx: at ? hitObj.obj.x - at.x : 0,
          dz: at ? hitObj.obj.y - at.y : 0,
          moved: false,
          sx: e.clientX,
          sy: e.clientY,
        };
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        return;
      }
      if (hitObj?.obj.gestures) {
        this._drag = { x: e.clientX, y: e.clientY, az: this._view.azimuth, el: this._view.elevation, moved: false, zone: null, id: e.pointerId };
        this._objTap = hitObj.obj;
        hitObj.obj.gestures.onPointerDown(e);
        return;
      }
    }
    if (this._pointers.size === 2 && this.scene?.interactive !== false) {
      const [a, b] = [...this._pointers.values()];
      this._pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: this._shownZoom() };
      if (this._drag?.zone?.gestures) this._drag.zone.gestures.onPointerCancel(e);
      this._drag = null;
      this._objTap?.gestures?.onPointerCancel(e);
      this._objTap = null;
      this._objDrag = null;
      return;
    }
    this._objTap = null;
    const zone = this._zoneAt(e);
    this._drag = { x: e.clientX, y: e.clientY, az: this._view.azimuth, el: this._view.elevation, moved: false, zone, id: e.pointerId };
    zone?.gestures?.onPointerDown(e);
  };

  private _objTap: Fp3dObject | null = null;

  private _onMove = (e: PointerEvent) => {
    if (this._pointers.has(e.pointerId)) this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const od = this._objDrag;
    if (od && od.id === e.pointerId) {
      if (!od.moved && Math.hypot(e.clientX - od.sx, e.clientY - od.sy) < 4) return;
      od.moved = true;
      const at = this._floorAt(e);
      if (!at) return;
      let x = Math.max(0, Math.min(100, at.x + od.dx));
      let y = Math.max(0, Math.min(100, at.y + od.dz));
      const snapped = this.scene?.snap !== false && !od.obj.ceiling ? this._snap(od, x, y) : null;
      if (snapped) {
        x = snapped.x;
        y = snapped.y;
        od.obj.rotation = snapped.rotation;
        od.group.rotation.y = (-snapped.rotation * Math.PI) / 180;
      }
      od.obj.x = x;
      od.obj.y = y;
      od.group.position.x = (x / 100 - 0.5) * FLOOR_W;
      od.group.position.z = (y / 100 - 0.5) * this._depth;
      this._schedule();
      return;
    }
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
        this._objTap?.gestures?.onPointerCancel(e);
        this._objTap = null;
        this._drag = null;
        return;
      }
      d.moved = true;
      d.zone?.gestures?.onPointerCancel(e);
      this._objTap?.gestures?.onPointerCancel(e);
      this._objTap = null;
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
    const od = this._objDrag;
    if (od && od.id === e.pointerId) {
      this._objDrag = null;
      const detail = {
        id: od.obj.id,
        x: Math.round(od.obj.x * 10) / 10,
        y: Math.round(od.obj.y * 10) / 10,
        rotation: Math.round((((od.obj.rotation % 360) + 360) % 360) / 5) * 5,
        moved: od.moved,
      };
      this.dispatchEvent(new CustomEvent('fp3d-object-picked', { detail, bubbles: true, composed: true }));
      return;
    }
    const d = this._drag;
    this._drag = null;
    const obj = this._objTap;
    this._objTap = null;
    if (d && !d.moved && obj) {
      obj.gestures?.onPointerUp(e);
      return;
    }
    if (d && !d.moved) d.zone?.gestures?.onPointerUp(e);
    const roomTap = d && !d.moved && d.zone && !d.zone.gestures && this.scene?.flyToRooms !== false && this.scene?.interactive !== false;
    // Double-tap on the floor (not on something with its own actions) glides back to the start view.
    if (d && !d.moved && !d.zone?.gestures && this.scene?.doubleTapReset !== false && this.scene?.interactive !== false) {
      const now = performance.now();
      const last = this._lastTap;
      if (last && now - last.t < 320 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 30) {
        this._lastTap = null;
        if (this.scene) this.flyTo(this.scene.view);
        return;
      } else this._lastTap = { t: now, x: e.clientX, y: e.clientY };
    }
    if (roomTap && d?.zone) this._flyToZone(d.zone);
  };

  /**
   * Snap a dragged object against the nearest wall: its back touches the wall
   * and it turns to face away from it. Only within a short reach of the wall.
   */
  private _snap(
    od: { obj: Fp3dObject; group: THREE.Group },
    x: number,
    y: number
  ): { x: number; y: number; rotation: number } | null {
    if (!this._segments.length || !this.scene) return null;
    const px = (x / 100 - 0.5) * FLOOR_W;
    const pz = (y / 100 - 0.5) * this._depth;
    // Half the object's depth (its own front/back), from the unrotated size.
    const prev = od.group.rotation.y;
    od.group.rotation.y = 0;
    od.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(od.group);
    od.group.rotation.y = prev;
    const half = (box.max.z - box.min.z) / 2;
    const reach = Math.max(half * 1.2, this._metre(this.scene) * 0.45);
    let best: { d: number; qx: number; qz: number; nx: number; nz: number } | null = null;
    for (const sg of this._segments) {
      const vx = sg.bx - sg.ax, vz = sg.bz - sg.az;
      const len2 = vx * vx + vz * vz;
      if (len2 < 1e-6) continue;
      const t = Math.max(0, Math.min(1, ((px - sg.ax) * vx + (pz - sg.az) * vz) / len2));
      const qx = sg.ax + vx * t, qz = sg.az + vz * t;
      const d = Math.hypot(px - qx, pz - qz);
      if (d > reach || (best && d >= best.d)) continue;
      // Normal pointing to the side the object is on.
      const len = Math.sqrt(len2);
      let nx = -vz / len, nz = vx / len;
      if ((px - qx) * nx + (pz - qz) * nz < 0) {
        nx = -nx;
        nz = -nz;
      }
      best = { d, qx, qz, nx, nz };
    }
    if (!best) return null;
    const wallThick = FLOOR_W * 0.008;
    const off = half + wallThick / 2 + 0.005;
    const wx = best.qx + best.nx * off;
    const wz = best.qz + best.nz * off;
    // Front faces +z at rotation 0; turn so it faces along the normal (away from the wall).
    const rotation = ((Math.atan2(best.nx, best.nz) * 180) / Math.PI) * -1;
    return {
      x: (wx / FLOOR_W + 0.5) * 100,
      y: (wz / this._depth + 0.5) * 100,
      rotation: ((Math.round(rotation) % 360) + 360) % 360,
    };
  }

  /** Glide the camera in over a room. */
  private _flyToZone(zone: Fp3dZone): void {
    const xs = zone.points.map(p => p.x);
    const ys = zone.points.map(p => p.y);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const ext = Math.max(
      ((Math.max(...xs) - Math.min(...xs)) / 100) * FLOOR_W,
      ((Math.max(...ys) - Math.min(...ys)) / 100) * this._depth
    );
    const zoom = Math.max(1.1, Math.min(4, (Math.max(FLOOR_W, this._depth) / Math.max(0.5, ext)) * 0.75));
    this._zoomedIn = true;
    this.flyTo({ azimuth: this._view.azimuth, elevation: Math.max(35, this._view.elevation), zoom, cx, cy });
  }

  private _onCancel = (e: PointerEvent) => {
    this._pointers.delete(e.pointerId);
    this._pinch = null;
    this._objDrag = null;
    this._objTap?.gestures?.onPointerCancel(e);
    this._objTap = null;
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
