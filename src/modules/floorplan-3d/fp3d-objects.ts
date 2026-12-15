/**
 * Builders for the Floorplan 3D objects. Every builder draws its object at
 * real size in metres, standing on y = 0 (ceiling objects hang down from
 * y = 0), centred on x/z, with its front facing +z (towards the start view).
 * The 3D element scales the group into the house.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { FloorplanObjectKind } from '../../types';

export interface Fp3dObjectState {
  active: boolean;
  /** 0..1: light brightness, fan speed, blind openness. */
  level: number;
  /** Lit colour (lamp shade, screen, LED ring). */
  rgb: [number, number, number];
  /** Main colour override (CSS colour already resolved), or null for the object's own. */
  body: THREE.Color | null;
  /** Picture for a TV screen (media artwork), already loaded. */
  picture?: THREE.Texture | null | undefined;
  unavailable?: boolean | undefined;
}

export interface Fp3dGlow {
  /** Local position of the light, metres. */
  pos: THREE.Vector3;
  rgb: [number, number, number];
  level: number;
}

export interface Fp3dBuilt {
  group: THREE.Group;
  glows: Fp3dGlow[];
  /** Called every frame while it moves (fans, drums, vacuums). dt in seconds. */
  animate?: ((dt: number) => void) | undefined;
}

// ── small helpers ─────────────────────────────────────────────────────────

function std(color: THREE.ColorRepresentation | THREE.Color, rough = 0.7, metal = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

function rgbColor(rgb: [number, number, number]): THREE.Color {
  return new THREE.Color().setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace);
}

/** A glowing material: bright in the lit colour while on, plain while off. */
function lit(rgb: [number, number, number], on: boolean, level: number, offColor: THREE.ColorRepresentation, rough = 0.6) {
  const m = std(on ? rgbColor(rgb).lerp(new THREE.Color(0xffffff), 0.35) : offColor, rough);
  if (on) {
    m.emissive = rgbColor(rgb);
    m.emissiveIntensity = 0.6 + 1.6 * Math.max(0.15, level);
  }
  return m;
}

function rbox(w: number, h: number, d: number, r: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const rr = Math.max(0.001, Math.min(r, w / 2 - 0.0005, h / 2 - 0.0005, d / 2 - 0.0005));
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, rr), mat);
  mesh.position.set(x, y, z);
  return mesh;
}

function cyl(rTop: number, rBottom: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 28, open = false) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg, 1, open), mat);
  mesh.position.set(x, y, z);
  return mesh;
}

function legs(g: THREE.Group, w: number, d: number, h: number, r: number, mat: THREE.Material, inset = 0.05) {
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) g.add(cyl(r, r * 0.8, h, mat, sx * (w / 2 - inset), h / 2, sz * (d / 2 - inset), 12));
}

const WOOD = 0x9a7552;
const DARK_WOOD = 0x5c4433;
const METAL = 0x8d939c;
const BLACK = 0x1b1d22;
const WHITE = 0xf1f2f4;
const FABRIC = 0x868c97;

const COOL_WHITE: [number, number, number] = [225, 238, 255];

// ── builders ──────────────────────────────────────────────────────────────

type Builder = (s: Fp3dObjectState) => Fp3dBuilt;

const floorLamp: Builder = s => {
  const g = new THREE.Group();
  const metal = std(s.body ?? 0x2b2e34, 0.35, 0.8);
  g.add(cyl(0.17, 0.18, 0.03, metal, 0, 0.015));
  g.add(cyl(0.012, 0.012, 1.34, metal, 0, 0.68));
  const on = s.active;
  const shadeMat = lit(s.rgb, on, s.level, 0xece6da, 0.85);
  shadeMat.side = THREE.DoubleSide;
  g.add(cyl(0.14, 0.21, 0.3, shadeMat, 0, 1.44, 0, 36, true));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), lit(s.rgb, on, 1, 0xdddddd, 0.3)).translateY(1.38));
  return { group: g, glows: on ? [{ pos: new THREE.Vector3(0, 1.4, 0), rgb: s.rgb, level: s.level }] : [] };
};

const tableLamp: Builder = s => {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        [0, 0],
        [0.07, 0.005],
        [0.1, 0.06],
        [0.1, 0.16],
        [0.06, 0.24],
        [0.02, 0.27],
        [0, 0.27],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      32
    ),
    std(s.body ?? 0x3f6f7a, 0.25, 0.05)
  );
  g.add(base);
  const shadeMat = lit(s.rgb, s.active, s.level, 0xf1ebdf, 0.85);
  shadeMat.side = THREE.DoubleSide;
  g.add(cyl(0.1, 0.16, 0.2, shadeMat, 0, 0.38, 0, 36, true));
  return { group: g, glows: s.active ? [{ pos: new THREE.Vector3(0, 0.36, 0), rgb: s.rgb, level: s.level }] : [] };
};

const ceilingLight: Builder = s => {
  const g = new THREE.Group();
  const metal = std(0x2b2e34, 0.4, 0.7);
  g.add(cyl(0.05, 0.05, 0.02, metal, 0, -0.01));
  g.add(cyl(0.004, 0.004, 0.18, metal, 0, -0.1, 0, 8));
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 36, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    std(s.body ?? 0x23262c, 0.45, 0.4)
  );
  (dome.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  dome.scale.set(1, 0.55, 1);
  dome.position.y = -0.33;
  g.add(dome);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), lit(s.rgb, s.active, 1, 0xd8d8d8, 0.3)).translateY(-0.33));
  return { group: g, glows: s.active ? [{ pos: new THREE.Vector3(0, -0.36, 0), rgb: s.rgb, level: s.level }] : [] };
};

/** A soft "picture on" screen when there is no artwork. */
function screenTexture(rgb: [number, number, number]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 72;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (!ctx) return tex;
  const g = ctx.createLinearGradient(0, 0, 128, 72);
  g.addColorStop(0, `rgb(${rgb[0] * 0.25},${rgb[1] * 0.3},${rgb[2] * 0.55})`);
  g.addColorStop(0.55, `rgb(${rgb[0] * 0.6},${rgb[1] * 0.55},${rgb[2] * 0.85})`);
  g.addColorStop(1, `rgb(${Math.min(255, rgb[0] * 1.1)},${rgb[1] * 0.7},${rgb[2] * 0.6})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 72);
  tex.needsUpdate = true;
  return tex;
}

const tv: Builder = s => {
  const g = new THREE.Group();
  // Low media unit.
  const wood = std(s.body ?? DARK_WOOD, 0.6);
  g.add(rbox(1.45, 0.42, 0.4, 0.015, wood, 0, 0.23, 0));
  for (const sx of [-0.48, 0, 0.48]) g.add(rbox(0.46, 0.34, 0.01, 0.004, std(0x4a372a, 0.5), sx, 0.23, 0.2));
  legs(g, 1.4, 0.36, 0.03, 0.015, std(BLACK, 0.4, 0.6), 0.06);
  // Screen on a slim stand.
  const frame = std(0x15161a, 0.35, 0.5);
  g.add(rbox(0.3, 0.012, 0.18, 0.005, frame, 0, 0.45, -0.02));
  g.add(rbox(0.05, 0.1, 0.03, 0.006, frame, 0, 0.5, -0.04));
  g.add(rbox(1.3, 0.76, 0.035, 0.008, frame, 0, 0.93, -0.04));
  const screenGeo = new THREE.PlaneGeometry(1.26, 0.72);
  let screen: THREE.Material;
  if (s.active) {
    const map = s.picture || screenTexture(s.rgb);
    screen = new THREE.MeshBasicMaterial({ map, color: 0xffffff, toneMapped: false });
  } else {
    screen = new THREE.MeshPhysicalMaterial({ color: 0x050608, roughness: 0.12, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 });
  }
  const panel = new THREE.Mesh(screenGeo, screen);
  panel.position.set(0, 0.93, -0.021);
  g.add(panel);
  return {
    group: g,
    glows: s.active ? [{ pos: new THREE.Vector3(0, 0.9, 0.35), rgb: s.rgb, level: 0.35 }] : [],
  };
};

const speaker: Builder = s => {
  const g = new THREE.Group();
  const body = cyl(0.1, 0.11, 0.9, std(s.body ?? 0x2d3036, 0.95), 0, 0.45, 0, 36);
  g.add(body);
  g.add(cyl(0.1, 0.1, 0.012, std(0x111215, 0.4, 0.3), 0, 0.906, 0, 36));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.008, 10, 48), lit(s.rgb, s.active, Math.max(0.6, s.level), 0x3a3d44, 0.3));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.914;
  g.add(ring);
  return { group: g, glows: s.active ? [{ pos: new THREE.Vector3(0, 0.6, 0), rgb: s.rgb, level: 0.25 }] : [] };
};

const ceilingFan: Builder = s => {
  const g = new THREE.Group();
  const metal = std(s.body ? 0x2b2e34 : 0xb9bcc2, 0.35, 0.75);
  g.add(cyl(0.012, 0.012, 0.2, metal, 0, -0.1, 0, 10));
  g.add(cyl(0.11, 0.13, 0.1, metal, 0, -0.24, 0, 32));
  const rotor = new THREE.Group();
  rotor.position.y = -0.28;
  const bladeMat = std(s.body ?? WOOD, 0.55);
  for (let i = 0; i < 5; i++) {
    const arm = new THREE.Group();
    arm.rotation.y = (i / 5) * Math.PI * 2;
    const blade = rbox(0.5, 0.012, 0.13, 0.005, bladeMat, 0.36, 0, 0);
    blade.rotation.x = 0.12;
    arm.add(blade);
    rotor.add(arm);
  }
  g.add(rotor);
  // A light kit under the motor glows when the fan is on.
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), std(0xf3f0ea, 0.3)).translateY(-0.3));
  const speed = s.active ? 2 + 7 * Math.max(0.2, s.level) : 0;
  return { group: g, glows: [], animate: speed ? dt => void (rotor.rotation.y += speed * dt) : undefined };
};

const standingFan: Builder = s => {
  const g = new THREE.Group();
  const shell = std(s.body ?? WHITE, 0.35, 0.05);
  g.add(cyl(0.17, 0.19, 0.035, shell, 0, 0.018));
  g.add(cyl(0.016, 0.018, 0.88, std(METAL, 0.3, 0.8), 0, 0.46));
  const head = new THREE.Group();
  head.position.y = 0.98;
  g.add(head);
  head.add(rbox(0.1, 0.1, 0.14, 0.04, shell, 0, 0, -0.06));
  const cageMat = std(0xcfd3d8, 0.3, 0.7);
  for (const z of [0.02, 0.1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.006, 8, 48), cageMat);
    ring.position.z = z;
    head.add(ring);
  }
  for (let i = 0; i < 12; i++) {
    const spoke = cyl(0.002, 0.002, 0.4, cageMat, 0, 0, 0.1, 6);
    spoke.rotation.z = (i / 12) * Math.PI;
    head.add(spoke);
  }
  const rotor = new THREE.Group();
  rotor.position.z = 0.06;
  head.add(rotor);
  const bladeMat = std(0xa9c4dd, 0.25);
  (bladeMat as THREE.MeshStandardMaterial).transparent = true;
  (bladeMat as THREE.MeshStandardMaterial).opacity = 0.85;
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20, 0, Math.PI / 2.4), bladeMat);
    blade.rotation.z = (i / 3) * Math.PI * 2;
    (blade.material as THREE.Material).side = THREE.DoubleSide;
    rotor.add(blade);
  }
  rotor.add(cyl(0.03, 0.03, 0.03, shell, 0, 0, 0.01).rotateX(Math.PI / 2));
  const speed = s.active ? 8 + 14 * Math.max(0.2, s.level) : 0;
  let t = 0;
  return {
    group: g,
    glows: [],
    animate: speed
      ? dt => {
          rotor.rotation.z -= speed * dt;
          t += dt;
          head.rotation.y = Math.sin(t * 0.5) * 0.6;
        }
      : undefined,
  };
};

const bin: Builder = s => {
  const g = new THREE.Group();
  const body = std(s.body ?? 0x2f5d3a, 0.55, 0.02);
  const dark = std(0x18191c, 0.8);
  // Tapered body: wider at the top.
  const shape = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.95, 0.66, 3, 0.04), body);
  const pos = shape.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const k = 0.86 + 0.14 * ((pos.getY(i) + 0.475) / 0.95);
    pos.setX(i, pos.getX(i) * k);
    pos.setZ(i, pos.getZ(i) * k);
  }
  shape.geometry.computeVertexNormals();
  shape.position.y = 0.555;
  g.add(shape);
  // Wheels and axle at the back.
  for (const sx of [-0.25, 0.25]) {
    const w = cyl(0.1, 0.1, 0.05, dark, sx, 0.1, -0.29, 24);
    w.rotation.z = Math.PI / 2;
    g.add(w);
  }
  // Lid, hinged at the back; opens while active (e.g. collection day).
  const hinge = new THREE.Group();
  hinge.position.set(0, 1.035, -0.33);
  hinge.add(rbox(0.6, 0.04, 0.7, 0.015, body, 0, 0.02, 0.35));
  hinge.add(rbox(0.5, 0.03, 0.05, 0.01, body, 0, 0.0, 0.7));
  if (s.active) hinge.rotation.x = -0.55;
  g.add(hinge);
  g.add(rbox(0.5, 0.035, 0.04, 0.012, dark, 0, 1.02, -0.36));
  // A band in the lit colour shows the active bin at a glance.
  if (s.active) {
    const band = rbox(0.6, 0.06, 0.7, 0.02, lit(s.rgb, true, 1, 0xffffff, 0.4), 0, 0.82, 0);
    const bp = band.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bp.count; i++) {
      bp.setX(i, bp.getX(i) * 0.96);
      bp.setZ(i, bp.getZ(i) * 0.96);
    }
    g.add(band);
  }
  return { group: g, glows: s.active ? [{ pos: new THREE.Vector3(0, 0.3, 0), rgb: s.rgb, level: 0.7 }] : [] };
};

const door: Builder = s => {
  const g = new THREE.Group();
  const frameMat = std(0xe9e7e2, 0.6);
  g.add(rbox(0.06, 2.1, 0.12, 0.01, frameMat, -0.48, 1.05, 0));
  g.add(rbox(0.06, 2.1, 0.12, 0.01, frameMat, 0.48, 1.05, 0));
  g.add(rbox(1.02, 0.06, 0.12, 0.01, frameMat, 0, 2.08, 0));
  const hinge = new THREE.Group();
  hinge.position.set(-0.45, 0, 0);
  const leaf = std(s.body ?? 0xc9a27c, 0.55);
  hinge.add(rbox(0.9, 2.02, 0.045, 0.006, leaf, 0.45, 1.02, 0));
  // Panels and handle.
  for (const y of [0.55, 1.45]) hinge.add(rbox(0.66, 0.7, 0.01, 0.004, std(0xb8916c, 0.6), 0.45, y, 0.026));
  const handle = std(0xd6d8dc, 0.25, 0.9);
  hinge.add(cyl(0.012, 0.012, 0.12, handle, 0.8, 1.0, 0.05, 12).rotateZ(Math.PI / 2));
  hinge.add(cyl(0.025, 0.025, 0.02, handle, 0.82, 1.0, 0.03, 16).rotateX(Math.PI / 2));
  if (s.active) hinge.rotation.y = 1.25;
  g.add(hinge);
  return { group: g, glows: [] };
};

const windowBlind: Builder = s => {
  const g = new THREE.Group();
  const frameMat = std(WHITE, 0.5);
  const w = 1.2;
  const h = 1.4;
  g.add(rbox(w, 0.05, 0.12, 0.01, frameMat, 0, 0.025, 0));
  g.add(rbox(w, 0.05, 0.12, 0.01, frameMat, 0, h - 0.025, 0));
  g.add(rbox(0.05, h, 0.12, 0.01, frameMat, -w / 2 + 0.025, h / 2, 0));
  g.add(rbox(0.05, h, 0.12, 0.01, frameMat, w / 2 - 0.025, h / 2, 0));
  g.add(rbox(0.03, h, 0.06, 0.008, frameMat, 0, h / 2, 0));
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xbfd8ef,
    roughness: 0.05,
    metalness: 0,
    transparent: true,
    opacity: 0.28,
    clearcoat: 1,
  });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, h - 0.08), glass);
  pane.position.set(0, h / 2, 0);
  g.add(pane);
  // Roller blind: s.level = how far open (1 = fully up).
  const open = Math.max(0, Math.min(1, s.level));
  const drop = (h - 0.12) * (1 - open);
  const fabric = std(s.body ?? 0xe4ddd0, 0.95);
  g.add(cyl(0.045, 0.045, w - 0.04, fabric, 0, h + 0.03, 0.08, 20).rotateZ(Math.PI / 2));
  if (drop > 0.01) {
    g.add(rbox(w - 0.08, drop, 0.012, 0.003, fabric, 0, h + 0.01 - drop / 2, 0.08));
    g.add(rbox(w - 0.06, 0.025, 0.025, 0.008, std(0x9a9ea6, 0.4, 0.6), 0, h + 0.01 - drop, 0.08));
  }
  return { group: g, glows: [] };
};

const washer: Builder = s => {
  const g = new THREE.Group();
  g.add(rbox(0.6, 0.85, 0.6, 0.03, std(s.body ?? WHITE, 0.35, 0.05), 0, 0.425, 0));
  g.add(rbox(0.56, 0.1, 0.01, 0.004, std(0xd9dbe0, 0.3), 0, 0.76, 0.3));
  g.add(rbox(0.12, 0.05, 0.01, 0.006, lit(s.rgb, s.active, 1, 0x2c2f35, 0.3), 0.17, 0.76, 0.306));
  const chrome = std(0xd0d4da, 0.2, 0.9);
  const door = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 16, 48), chrome);
  door.position.set(0, 0.4, 0.31);
  g.add(door);
  const drum = new THREE.Group();
  drum.position.set(0, 0.4, 0.27);
  drum.add(cyl(0.16, 0.16, 0.04, std(0x2a2d33, 0.5, 0.6), 0, 0, 0, 32).rotateX(Math.PI / 2));
  const clothes = std(s.active ? 0x6f8fbf : 0x34373d, 0.9);
  for (let i = 0; i < 3; i++) {
    const lump = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), clothes);
    lump.position.set(Math.cos(i * 2.1) * 0.07, Math.sin(i * 2.1) * 0.07, 0.02);
    lump.scale.set(1, 0.7, 0.5);
    drum.add(lump);
  }
  g.add(drum);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x9fb4c8, transparent: true, opacity: 0.35, roughness: 0.05, clearcoat: 1 });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.16, 40), glass);
  disc.position.set(0, 0.4, 0.315);
  g.add(disc);
  return { group: g, glows: [], animate: s.active ? dt => void (drum.rotation.z += 5 * dt) : undefined };
};

const fridge: Builder = s => {
  const g = new THREE.Group();
  const steel = std(s.body ?? 0xc3c7cd, 0.3, 0.75);
  g.add(rbox(0.7, 1.8, 0.62, 0.03, steel, 0, 0.9, -0.04));
  const handle = std(0x9a9fa7, 0.2, 0.9);
  // Freezer drawer.
  g.add(rbox(0.68, 0.55, 0.05, 0.02, steel, 0, 0.3, 0.29));
  g.add(rbox(0.4, 0.025, 0.03, 0.01, handle, 0, 0.52, 0.33));
  // Fridge door, hinged on the right; swings open while active.
  const hinge = new THREE.Group();
  hinge.position.set(0.34, 0, 0.29);
  hinge.add(rbox(0.68, 1.2, 0.05, 0.02, steel, -0.34, 1.19, 0));
  hinge.add(rbox(0.025, 0.5, 0.03, 0.01, handle, -0.62, 1.1, 0.04));
  if (s.active) hinge.rotation.y = 1.1;
  g.add(hinge);
  if (s.active) {
    // Lit inside.
    g.add(rbox(0.6, 1.1, 0.02, 0.005, lit(COOL_WHITE, true, 0.8, 0xffffff), 0, 1.19, 0.26));
  }
  return { group: g, glows: s.active ? [{ pos: new THREE.Vector3(0, 1.1, 0.45), rgb: COOL_WHITE, level: 0.6 }] : [] };
};

const robotVacuum: Builder = s => {
  const g = new THREE.Group();
  const bot = new THREE.Group();
  g.add(bot);
  bot.add(cyl(0.17, 0.175, 0.08, std(s.body ?? 0x23252b, 0.35, 0.3), 0, 0.045, 0, 40));
  bot.add(cyl(0.12, 0.12, 0.012, std(0x3a3d44, 0.2, 0.5), 0, 0.09, 0, 40));
  bot.add(cyl(0.035, 0.035, 0.02, std(0x50545c, 0.3, 0.4), 0, 0.1, -0.06, 20));
  const led = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.004, 8, 24), lit(s.rgb, s.active, 1, 0x3a3d44, 0.3));
  led.rotation.x = Math.PI / 2;
  led.position.set(0, 0.108, -0.06);
  bot.add(led);
  bot.add(rbox(0.16, 0.03, 0.03, 0.01, std(0x111215, 0.6), 0, 0.06, 0.16));
  let t = 0;
  return {
    group: g,
    glows: [],
    animate: s.active
      ? dt => {
          t += dt * 0.6;
          bot.position.set(Math.cos(t) * 0.35, 0, Math.sin(t) * 0.35);
          bot.rotation.y = -t;
        }
      : undefined,
  };
};

const sofa: Builder = s => {
  const g = new THREE.Group();
  const fabric = std(s.body ?? FABRIC, 0.95);
  const w = 2.1;
  const d = 0.92;
  legs(g, w - 0.1, d - 0.1, 0.08, 0.02, std(DARK_WOOD, 0.5));
  g.add(rbox(w, 0.3, d, 0.06, fabric, 0, 0.23, 0));
  g.add(rbox(w, 0.5, 0.22, 0.08, fabric, 0, 0.58, -d / 2 + 0.11));
  g.add(rbox(0.2, 0.32, d, 0.08, fabric, -w / 2 + 0.1, 0.52, 0));
  g.add(rbox(0.2, 0.32, d, 0.08, fabric, w / 2 - 0.1, 0.52, 0));
  const cushion = std(s.body ? s.body.clone().multiplyScalar(1.08) : 0x939aa5, 0.95);
  const seats = 3;
  const sw = (w - 0.4) / seats;
  for (let i = 0; i < seats; i++) {
    const x = -w / 2 + 0.2 + sw * (i + 0.5);
    g.add(rbox(sw - 0.02, 0.14, d - 0.26, 0.06, cushion, x, 0.45, 0.08));
    const back = rbox(sw - 0.04, 0.42, 0.16, 0.07, cushion, x, 0.66, -d / 2 + 0.28);
    back.rotation.x = -0.12;
    g.add(back);
  }
  return { group: g, glows: [] };
};

const armchair: Builder = s => {
  const g = new THREE.Group();
  const fabric = std(s.body ?? 0x6d7f74, 0.95);
  legs(g, 0.75, 0.75, 0.1, 0.02, std(DARK_WOOD, 0.5));
  g.add(rbox(0.85, 0.3, 0.85, 0.06, fabric, 0, 0.25, 0));
  g.add(rbox(0.85, 0.5, 0.2, 0.08, fabric, 0, 0.6, -0.33));
  g.add(rbox(0.16, 0.3, 0.85, 0.07, fabric, -0.345, 0.52, 0));
  g.add(rbox(0.16, 0.3, 0.85, 0.07, fabric, 0.345, 0.52, 0));
  g.add(rbox(0.52, 0.14, 0.6, 0.06, std(s.body ? s.body.clone().multiplyScalar(1.08) : 0x788b80, 0.95), 0, 0.46, 0.08));
  return { group: g, glows: [] };
};

const bed: Builder = s => {
  const g = new THREE.Group();
  const wood = std(DARK_WOOD, 0.55);
  const w = 1.6;
  const d = 2.1;
  g.add(rbox(w, 0.28, d, 0.03, wood, 0, 0.18, 0));
  g.add(rbox(w + 0.06, 0.95, 0.08, 0.03, std(s.body ? s.body.clone().multiplyScalar(0.7) : 0x6b5a4b, 0.85), 0, 0.48, -d / 2 + 0.04));
  g.add(rbox(w - 0.06, 0.22, d - 0.12, 0.07, std(WHITE, 0.9), 0, 0.42, 0.03));
  const duvet = std(s.body ?? 0x9fb1c9, 0.95);
  g.add(rbox(w - 0.02, 0.1, d * 0.66, 0.05, duvet, 0, 0.54, d / 2 - (d * 0.66) / 2 - 0.02));
  g.add(rbox(w - 0.02, 0.06, 0.25, 0.03, duvet, 0, 0.52, -d / 2 + 0.85).rotateX(-0.05));
  for (const sx of [-0.38, 0.38]) g.add(rbox(0.62, 0.14, 0.38, 0.07, std(0xf6f5f2, 0.95), sx, 0.6, -d / 2 + 0.32));
  return { group: g, glows: [] };
};

const table: Builder = s => {
  const g = new THREE.Group();
  const wood = std(s.body ?? WOOD, 0.5);
  g.add(rbox(1.6, 0.045, 0.9, 0.012, wood, 0, 0.73, 0));
  legs(g, 1.6, 0.9, 0.71, 0.025, wood, 0.08);
  return { group: g, glows: [] };
};

const chair: Builder = s => {
  const g = new THREE.Group();
  const wood = std(s.body ?? WOOD, 0.5);
  legs(g, 0.42, 0.42, 0.45, 0.015, wood, 0.03);
  g.add(rbox(0.45, 0.04, 0.45, 0.012, wood, 0, 0.465, 0));
  for (const sx of [-0.19, 0.19]) g.add(cyl(0.014, 0.014, 0.42, wood, sx, 0.69, -0.2, 10));
  g.add(rbox(0.44, 0.16, 0.025, 0.01, wood, 0, 0.82, -0.205));
  return { group: g, glows: [] };
};

const desk: Builder = s => {
  const g = new THREE.Group();
  const top = std(s.body ?? 0xe8e4dc, 0.5);
  const metal = std(0x2b2e34, 0.35, 0.8);
  g.add(rbox(1.4, 0.03, 0.7, 0.01, top, 0, 0.735, 0));
  for (const sx of [-0.62, 0.62]) {
    g.add(rbox(0.05, 0.72, 0.05, 0.01, metal, sx, 0.36, 0));
    g.add(rbox(0.06, 0.03, 0.62, 0.01, metal, sx, 0.015, 0));
  }
  g.add(rbox(0.4, 0.5, 0.55, 0.015, top, 0.4, 0.29, 0.02));
  for (const y of [0.17, 0.4]) g.add(rbox(0.12, 0.015, 0.015, 0.005, metal, 0.4, y, 0.3));
  return { group: g, glows: [] };
};

const cabinet: Builder = s => {
  const g = new THREE.Group();
  const body = std(s.body ?? 0xd8cfc2, 0.6);
  legs(g, 1.15, 0.4, 0.12, 0.015, std(DARK_WOOD, 0.5), 0.06);
  g.add(rbox(1.2, 0.68, 0.45, 0.015, body, 0, 0.46, 0));
  const metal = std(0x9a9ea6, 0.3, 0.8);
  for (const sx of [-0.3, 0.3]) {
    g.add(rbox(0.58, 0.64, 0.01, 0.004, std(s.body ? s.body.clone().multiplyScalar(0.94) : 0xcfc5b7, 0.6), sx, 0.46, 0.226));
    g.add(rbox(0.012, 0.12, 0.02, 0.005, metal, sx > 0 ? 0.05 : -0.05, 0.5, 0.24));
  }
  return { group: g, glows: [] };
};

const plant: Builder = s => {
  const g = new THREE.Group();
  g.add(cyl(0.2, 0.15, 0.38, std(0xb86b48, 0.85), 0, 0.19, 0, 32));
  g.add(cyl(0.185, 0.185, 0.02, std(0x3b2c22, 1), 0, 0.37, 0, 32));
  const leaf = std(s.body ?? 0x3f7a45, 0.7);
  leaf.side = THREE.DoubleSide;
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (i % 2) * 0.3;
    const stem = new THREE.Group();
    stem.position.y = 0.38;
    stem.rotation.y = a;
    const tilt = 0.25 + (i % 3) * 0.22;
    const len = 0.35 + ((i * 37) % 10) / 30;
    const blade = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), leaf);
    blade.scale.set(0.09, len, 0.025);
    blade.position.set(Math.sin(tilt) * len * 0.5, Math.cos(tilt) * len * 0.5, 0);
    blade.rotation.z = -tilt;
    stem.add(blade);
    g.add(stem);
  }
  return { group: g, glows: [] };
};

const rug: Builder = s => {
  const g = new THREE.Group();
  const base = s.body ?? new THREE.Color(0xb8a58c);
  g.add(rbox(2.0, 0.015, 1.4, 0.006, std(base, 1), 0, 0.0075, 0));
  g.add(rbox(1.8, 0.016, 1.2, 0.006, std(base.clone().multiplyScalar(0.82), 1), 0, 0.008, 0));
  g.add(rbox(1.6, 0.017, 1.0, 0.006, std(base, 1), 0, 0.0085, 0));
  return { group: g, glows: [] };
};

const box: Builder = s => {
  const g = new THREE.Group();
  g.add(rbox(1, 1, 1, 0.02, std(s.body ?? 0xcdd2da, 0.6), 0, 0.5, 0));
  return { group: g, glows: [] };
};

const BUILDERS: Record<FloorplanObjectKind, Builder> = {
  floor_lamp: floorLamp,
  table_lamp: tableLamp,
  ceiling_light: ceilingLight,
  tv,
  speaker,
  ceiling_fan: ceilingFan,
  standing_fan: standingFan,
  bin,
  door,
  window_blind: windowBlind,
  washer,
  fridge,
  robot_vacuum: robotVacuum,
  sofa,
  armchair,
  bed,
  table,
  chair,
  desk,
  cabinet,
  plant,
  rug,
  box,
};

export function buildObject(kind: FloorplanObjectKind, state: Fp3dObjectState): Fp3dBuilt {
  const built = (BUILDERS[kind] || box)(state);
  built.group.traverse(o => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = kind !== 'rug';
      mesh.receiveShadow = true;
    }
  });
  if (state.unavailable) {
    built.group.traverse(o => {
      const mesh = o as THREE.Mesh;
      const mat = mesh.material as THREE.Material | undefined;
      if (mesh.isMesh && mat) {
        mat.transparent = true;
        mat.opacity = Math.min(mat.opacity, 0.45);
      }
    });
  }
  return built;
}
