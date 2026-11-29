// V12 the sea kit, the light on the floor: a caustic net made of pixels. The ripples overhead focus the
// sun into a moving web of bright lines; here it is baked as a few frames of a tileable net (the cells of
// a slowly turning Voronoi field, their edges lit, foreshortened as the floor plane runs toward the
// viewer, thinning out down the plane in a dither), and a drawable lays it along the floor line in
// narrow columns, brightest in the shallows and gone by the deep floor.

import { PixelBuffer } from '../../pixel';
import { bayer, clamp, hash2 } from '../../../core/math';
import type { Frame, Renderer } from '../../../gfx/renderer';
import { packColor } from '../../../gfx/renderer';
import type { Drawable, Stage } from '../../../world/stage';
import type { SeaMap } from './seamap';

export const CAUSTIC_W = 96, CAUSTIC_H = 56;

/** `n` frames of the caustic net (white, alpha in dithered steps), tileable across */
export function causticFrames(n = 8, seed = 3): PixelBuffer[] {
  const W = CAUSTIC_W, H = CAUSTIC_H, cw = 16, ch = 10;
  const gx = W / cw;
  const out: PixelBuffer[] = [];
  for (let f = 0; f < n; f++) {
    const ph = (f / n) * Math.PI * 2;
    const b = new PixelBuffer(W, H);
    for (let y = 0; y < H; y++) {
      // the plane foreshortened: rows near the floor line are squeezed, nearer ones open out
      const v = Math.pow(y + 1, 0.8) * 1.3;
      for (let x = 0; x < W; x++) {
        let d1 = 1e9, d2 = 1e9;
        const cx0 = Math.floor(x / cw), cy0 = Math.floor(v / ch);
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
          const ci = cx0 + i, cj = cy0 + j, wi = ((ci % gx) + gx) % gx;
          const a = hash2(wi, cj, seed) * 6.28, r = 2.5 + hash2(wi, cj, seed + 1) * 2.5;
          // each seed circles on its own: the net swims, and loops after n frames
          const sx = ci * cw + cw * 0.5 + Math.cos(ph + a) * r, sy = cj * ch + ch * 0.5 + Math.sin(ph * (hash2(wi, cj, seed + 2) < 0.5 ? 1 : -1) + a) * r * 0.7;
          const dx = x - sx, dy = (v - sy) * 1.2, d = dx * dx + dy * dy;
          if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
        }
        const gap = Math.sqrt(d2) - Math.sqrt(d1);
        const fade = 1 - clamp(y / H);
        const a = clamp(1.4 - gap * 0.7) * fade;
        // two steps of light, the seam between them (and the fade) dithered
        const q = Math.floor(a * 2.4 + bayer(x, y) * 0.9 - 0.2);
        if (q <= 0) continue;
        b.set(x, y, (0xfff8f0e0 & 0x00ffffff | ((q >= 2 ? 200 : 110) << 24)) >>> 0);
      }
    }
    out.push(b);
  }
  return out;
}

/** the net laid along the floor line (columns `col` px wide), brightest in the shallows */
export class Caustics implements Drawable {
  constructor(public z: number, readonly map: SeaMap, readonly frames: Frame[], readonly o: { col?: number; strength?: number; fadeDepth?: number } = {}) {}
  draw(r: Renderer, st: Stage) {
    const col = this.o.col ?? 6, k0 = this.o.strength ?? 0.5, fd = this.o.fadeDepth ?? 22;
    const t = st.time, n = this.frames.length;
    const fr = this.frames[Math.floor(t * 5) % n];
    const drift = Math.floor(t * 3);
    const x0 = Math.floor(r.visibleX0(4) / col) * col, x1 = r.visibleX1(4);
    r.emissive(0.55);
    for (let x = x0; x < x1; x += col) {
      const fy = Math.round(this.map.floorAt(x + col / 2));
      const k = clamp(1.15 - this.map.depthAt(fy) / fd) * k0;
      if (k <= 0.03) continue;
      const sx = (((x + drift) % CAUSTIC_W) + CAUSTIC_W) % CAUSTIC_W;
      const w = Math.min(col, CAUSTIC_W - sx);
      const c = packColor(1, 1, 0.94, k);
      r.drawSub(fr, sx, 0, w, CAUSTIC_H, x, fy - 1, 1, 1, c);
      if (w < col) r.drawSub(fr, 0, 0, col - w, CAUSTIC_H, x + w, fy - 1, 1, 1, c);
    }
    r.emissive();
  }
}
