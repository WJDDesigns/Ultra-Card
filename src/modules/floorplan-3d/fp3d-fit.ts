/**
 * Camera distance that keeps the whole 3D house in view from a given angle.
 * Plain maths, no three.js, so it can be tested and reused anywhere.
 */
export interface Fp3dFit {
  /** Distance from the middle of the plan to the camera. */
  dist: number;
  /** Middle of the house on screen at that distance (-1..1), to centre it. */
  cx: number;
  cy: number;
}

export function fitHouse(
  points: Array<[number, number, number]>,
  azimuth: number,
  elevation: number,
  fovY: number,
  aspect: number,
  /** Share of the picture the house may fill. */
  fill = 0.94
): Fp3dFit {
  const sa = Math.sin(azimuth), ca = Math.cos(azimuth);
  const se = Math.sin(elevation), ce = Math.cos(elevation);
  const ty = Math.tan(fovY / 2);
  const tx = ty * aspect;
  // Each corner as seen by the camera: right, up, and how far towards it.
  const seen = points.map(([x, y, z]) => ({
    r: x * ca - z * sa,
    u: -x * se * sa + y * ce - z * se * ca,
    n: x * ce * sa + y * se + z * ce * ca,
  }));
  const box = (dist: number) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of seen) {
      const depth = dist - p.n;
      const x = p.r / (depth * tx);
      const y = p.u / (depth * ty);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    return { size: Math.max(x1 - x0, y1 - y0) / 2, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  };
  // The house shrinks steadily with distance, so halve the gap until it fits.
  let near = Math.max(0, ...seen.map(p => p.n)) + 0.01;
  let far = near + 1;
  while (box(far).size > fill && far < 1e4) far *= 2;
  for (let i = 0; i < 30; i++) {
    const mid = (near + far) / 2;
    if (box(mid).size > fill) near = mid;
    else far = mid;
  }
  const { cx, cy } = box(far);
  return { dist: far, cx, cy };
}
