/**
 * Floor and wall finishes for the 3D Floorplan view.
 *
 * Each finish is a small canvas painted in code (no image files), tinted with the
 * chosen colour and tiled across the surface at real-world size.
 */
import * as THREE from 'three';
import type { FloorplanFloorMaterial, FloorplanWallMaterial } from '../../types';

export type Fp3dFinish = FloorplanFloorMaterial | FloorplanWallMaterial;

interface FinishSpec {
  /** Real size of one texture tile in metres. */
  tile: number;
  /** Colour used when none is picked. */
  color: string;
  roughness: number;
  metalness?: number;
  paint: (g: CanvasRenderingContext2D, size: number, base: THREE.Color, rnd: () => number) => void;
}

const SIZE = 512;

function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function css(c: THREE.Color, light = 0): string {
  const out = c.clone();
  if (light > 0) out.lerp(new THREE.Color(1, 1, 1), light);
  else if (light < 0) out.multiplyScalar(1 + light);
  return `#${out.getHexString()}`;
}

function noise(g: CanvasRenderingContext2D, size: number, rnd: () => number, amount: number, dots = 9000): void {
  for (let i = 0; i < dots; i++) {
    const v = rnd() < 0.5 ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${amount * rnd()})`;
    g.fillRect(rnd() * size, rnd() * size, 1 + rnd() * 2, 1 + rnd() * 2);
  }
}

function planks(g: CanvasRenderingContext2D, size: number, base: THREE.Color, rnd: () => number, rows: number): void {
  const h = size / rows;
  const len = size / 2;
  g.fillStyle = css(base);
  g.fillRect(0, 0, size, size);
  for (let r = 0; r < rows; r++) {
    // Staggered board ends; boards repeat every half tile so the texture wraps cleanly.
    const off = rnd() * len;
    const shades = [(rnd() - 0.5) * 0.22, (rnd() - 0.5) * 0.22];
    for (let k = -1; k < 2; k++) {
      const x0 = off + k * len;
      g.fillStyle = css(base, shades[(k + 2) % 2]);
      g.fillRect(x0, r * h, len, h);
      // Grain lines along the board.
      for (let l = 0; l < 6; l++) {
        g.strokeStyle = `rgba(60,35,15,${0.04 + rnd() * 0.07})`;
        g.lineWidth = 0.6 + rnd() * 1.1;
        g.beginPath();
        const y = r * h + 2 + rnd() * (h - 4);
        g.moveTo(x0, y);
        for (let x = 0; x <= len; x += 32) g.lineTo(x0 + x, y + Math.sin((x + l * 40) / 55) * h * 0.05);
        g.stroke();
      }
      g.fillStyle = 'rgba(40,25,10,0.3)';
      g.fillRect(x0, r * h, 1.5, h);
    }
    g.fillStyle = 'rgba(40,25,10,0.28)';
    g.fillRect(0, r * h, size, 1.5);
  }
}

const SPECS: Record<string, FinishSpec> = {
  wood: { tile: 2, color: '#b98a5a', roughness: 0.6, paint: (g, s, b, r) => planks(g, s, b, r, 8) },
  light_wood: { tile: 2, color: '#d9bc8f', roughness: 0.6, paint: (g, s, b, r) => planks(g, s, b, r, 8) },
  dark_wood: { tile: 2, color: '#6e4b32', roughness: 0.55, paint: (g, s, b, r) => planks(g, s, b, r, 8) },
  herringbone: {
    tile: 1.2,
    color: '#c09366',
    roughness: 0.6,
    paint: (g, s, b, r) => {
      g.fillStyle = css(b);
      g.fillRect(0, 0, s, s);
      const w = s / 8;
      const l = w * 4;
      for (let y = -l; y < s + l; y += w * 2) {
        for (let x = -l; x < s + l; x += l) {
          for (const dir of [1, -1]) {
            g.save();
            g.translate(x + (dir < 0 ? w * 2 : 0), y);
            g.rotate((dir * Math.PI) / 4);
            g.fillStyle = css(b, (r() - 0.5) * 0.24);
            g.fillRect(0, 0, l, w);
            g.strokeStyle = 'rgba(40,25,10,0.35)';
            g.lineWidth = 1.2;
            g.strokeRect(0, 0, l, w);
            g.restore();
          }
        }
      }
    },
  },
  tile: {
    tile: 1.2,
    color: '#e6e3dc',
    roughness: 0.35,
    paint: (g, s, b, r) => {
      const n = 2;
      const t = s / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          g.fillStyle = css(b, (r() - 0.5) * 0.06);
          g.fillRect(i * t, j * t, t, t);
        }
      noise(g, s, r, 0.05, 4000);
      g.strokeStyle = css(b, -0.25);
      g.lineWidth = 5;
      for (let i = 0; i <= n; i++) {
        g.beginPath();
        g.moveTo(i * t, 0);
        g.lineTo(i * t, s);
        g.moveTo(0, i * t);
        g.lineTo(s, i * t);
        g.stroke();
      }
    },
  },
  marble: {
    tile: 1.6,
    color: '#efefec',
    roughness: 0.18,
    paint: (g, s, b, r) => {
      g.fillStyle = css(b);
      g.fillRect(0, 0, s, s);
      for (let v = 0; v < 14; v++) {
        g.strokeStyle = `rgba(90,95,105,${0.06 + r() * 0.14})`;
        g.lineWidth = 0.6 + r() * 2;
        g.beginPath();
        let x = r() * s;
        let y = 0;
        g.moveTo(x, y);
        while (y < s) {
          x += (r() - 0.5) * 60;
          y += 12 + r() * 30;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      g.strokeStyle = 'rgba(0,0,0,0.12)';
      g.lineWidth = 2;
      g.strokeRect(0, 0, s, s);
    },
  },
  carpet: {
    tile: 1,
    color: '#8e9096',
    roughness: 1,
    paint: (g, s, b, r) => {
      g.fillStyle = css(b);
      g.fillRect(0, 0, s, s);
      noise(g, s, r, 0.16, 26000);
    },
  },
  concrete: {
    tile: 3,
    color: '#a9a8a3',
    roughness: 0.85,
    paint: (g, s, b, r) => {
      g.fillStyle = css(b);
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 40; i++) {
        const cx = r() * s, cy = r() * s;
        const grd = g.createRadialGradient(cx, cy, 0, cx, cy, 40 + r() * 120);
        const v = r() < 0.5 ? '0,0,0' : '255,255,255';
        grd.addColorStop(0, `rgba(${v},0.06)`);
        grd.addColorStop(1, `rgba(${v},0)`);
        g.fillStyle = grd;
        g.fillRect(0, 0, s, s);
      }
      noise(g, s, r, 0.08, 9000);
    },
  },
  plain: {
    tile: 4,
    color: '#eef0f5',
    roughness: 0.9,
    paint: (g, s, b) => {
      g.fillStyle = css(b);
      g.fillRect(0, 0, s, s);
    },
  },
  // Walls.
  paint: {
    tile: 3,
    color: '#ffffff',
    roughness: 0.85,
    paint: (g, s, b, r) => {
      g.fillStyle = css(b);
      g.fillRect(0, 0, s, s);
      noise(g, s, r, 0.02, 3000);
    },
  },
  plaster: {
    tile: 2,
    color: '#efe9df',
    roughness: 0.95,
    paint: (g, s, b, r) => {
      g.fillStyle = css(b);
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 26; i++) {
        const x = r() * s, y = r() * s, rad = 60 + r() * 140;
        const grd = g.createRadialGradient(x, y, 0, x, y, rad);
        const v = r() < 0.5 ? '0,0,0' : '255,255,255';
        grd.addColorStop(0, `rgba(${v},0.035)`);
        grd.addColorStop(1, `rgba(${v},0)`);
        g.fillStyle = grd;
        g.fillRect(0, 0, s, s);
      }
      noise(g, s, r, 0.05, 6000);
    },
  },
  brick: {
    tile: 1.2,
    color: '#a2553b',
    roughness: 0.9,
    paint: (g, s, b, r) => {
      g.fillStyle = '#cfc8bc';
      g.fillRect(0, 0, s, s);
      const rows = 16;
      const h = s / rows;
      const w = s / 4;
      for (let y = 0; y < rows; y++) {
        const off = y % 2 ? w / 2 : 0;
        for (let x = -1; x < 5; x++) {
          g.fillStyle = css(b, (r() - 0.5) * 0.3);
          g.fillRect(off + x * w + 2, y * h + 2, w - 4, h - 4);
        }
      }
      noise(g, s, r, 0.08, 8000);
    },
  },
  stone: {
    tile: 1.5,
    color: '#9c968b',
    roughness: 0.95,
    paint: (g, s, b, r) => {
      g.fillStyle = css(b, -0.35);
      g.fillRect(0, 0, s, s);
      let y = 0;
      while (y < s) {
        const h = 40 + r() * 40;
        let x = -r() * 60;
        while (x < s) {
          const w = 60 + r() * 90;
          g.fillStyle = css(b, (r() - 0.5) * 0.35);
          g.beginPath();
          g.roundRect(x + 3, y + 3, w - 6, h - 6, 10);
          g.fill();
          x += w;
        }
        y += h;
      }
      noise(g, s, r, 0.08, 8000);
    },
  },
  wood_panel: {
    tile: 1.6,
    color: '#a97c52',
    roughness: 0.6,
    paint: (g, s, b, r) => {
      // Vertical boards.
      g.save();
      g.translate(s, 0);
      g.rotate(Math.PI / 2);
      planks(g, s, b, r, 6);
      g.restore();
    },
  },
  glass: {
    tile: 2,
    color: '#cfe6f2',
    roughness: 0.05,
    metalness: 0.1,
    paint: (g, s, b) => {
      g.fillStyle = css(b);
      g.fillRect(0, 0, s, s);
      g.fillStyle = 'rgba(80,90,100,0.6)';
      g.fillRect(0, 0, s, 6);
      g.fillRect(0, 0, 6, s);
    },
  },
};

export function finishSpec(kind: string): FinishSpec | undefined {
  return SPECS[kind];
}

/** Real size of one tile in metres (for laying out UVs). */
export function finishTile(kind: string): number {
  return SPECS[kind]?.tile ?? 2;
}

const cache = new Map<string, THREE.CanvasTexture>();

/** A tiling texture for a finish, tinted with the colour (cached per finish + colour). */
export function finishTexture(kind: string, color: THREE.Color | null): THREE.CanvasTexture | null {
  const spec = SPECS[kind];
  if (!spec || typeof document === 'undefined') return null;
  const base = color ? color.clone() : new THREE.Color(spec.color);
  const key = `${kind}|${base.getHexString()}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext('2d');
  if (!g) return null;
  let seed = 7;
  for (const ch of kind) seed = seed * 31 + ch.charCodeAt(0);
  spec.paint(g, SIZE, base, seeded(seed));
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.userData.fpKeep = true;
  cache.set(key, tex);
  return tex;
}

/** Scale a geometry's UVs so one texture repeat covers `tile` world units. */
export function scaleUvs(geo: THREE.BufferGeometry, sx: number, sy: number): void {
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute | undefined;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy);
  uv.needsUpdate = true;
}

/**
 * A wall box with UVs laid out at world size on each face, so bricks and boards
 * keep their real size whatever the wall length.
 */
export function wallGeometry(len: number, h: number, thick: number, tile: number): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(len, h, thick);
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z; 4 vertices each.
  const dims: Array<[number, number]> = [
    [thick, h],
    [thick, h],
    [len, thick],
    [len, thick],
    [len, h],
    [len, h],
  ];
  for (let f = 0; f < 6; f++)
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, (uv.getX(i) * dims[f][0]) / tile, (uv.getY(i) * dims[f][1]) / tile);
    }
  uv.needsUpdate = true;
  return geo;
}
