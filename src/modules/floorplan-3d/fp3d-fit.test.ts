import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { fitHouse } from './fp3d-fit';

const corners: Array<[number, number, number]> = [];
for (const x of [-5, 5]) for (const z of [-4, 4]) corners.push([x, 0, z], [x, -0.2, z]);
corners.push([1, 1.5, -2], [4, 1.5, 3]);

describe('3D floor plan auto zoom', () => {
  it('keeps every corner in view, filling the picture, from any angle', () => {
    for (const aspect of [0.5, 1, 16 / 9])
      for (let az = 0; az < 360; az += 15)
        for (const el of [15, 35, 55, 80, 89]) {
          const a = (az * Math.PI) / 180;
          const e = (el * Math.PI) / 180;
          const fit = fitHouse(corners, a, e, (35 * Math.PI) / 180, aspect);
          const cam = new THREE.PerspectiveCamera(35, aspect, 0.1, 500);
          cam.position.set(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)).multiplyScalar(fit.dist);
          cam.lookAt(0, 0, 0);
          cam.projectionMatrix.elements[8] = fit.cx;
          cam.projectionMatrix.elements[9] = fit.cy;
          cam.updateMatrixWorld();
          const far = Math.max(
            ...corners.flatMap(c => {
              const p = new THREE.Vector3(...c).project(cam);
              return [Math.abs(p.x), Math.abs(p.y)];
            })
          );
          expect(far, `${az}/${el}/${aspect}`).toBeLessThanOrEqual(0.9401);
          expect(far, `${az}/${el}/${aspect}`).toBeGreaterThan(0.93);
        }
  });
});
