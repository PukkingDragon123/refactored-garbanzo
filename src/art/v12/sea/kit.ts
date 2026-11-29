// V12 the sea kit, shared tools: the pieces every sea painter is built from.
//
// Nothing here is a final look on its own. A `Mask` is the shape (filled from a spline contour drawn
// through landmarks, or brushed along a growth path); `shadeForm` lights it as a solid (the edge facing
// the surface takes a lit lip, the far edge rolls into shadow, the middle faces the viewer), quantised
// to the ramp with a dither only at the seams; `seaOutline` gives it the dark, water-tinted outline
// (the lit side takes the part's own deep colour); `finish` hazes it toward the water at its distance.

import { PixelBuffer } from '../../pixel';
import { C, hex, mix, shade } from '../../color';
import { bayer, clamp } from '../../../core/math';
import type { Sprite } from '../../jungle-core';
import { trimSprite } from '../../jungle-core';

export type { Sprite };
export type P = [number, number];

/** the light comes down from the surface, a little from the left */
export const TO_LIGHT: P = [-0.5, -0.866];
/** the deep, water-tinted ink every outline leans toward */
export const INK = hex('#081620');

export const ramp = (...h: string[]) => h.map(x => hex(x));
export const at = (rp: C[], i: number) => rp[i <= 0 ? 0 : i >= rp.length - 1 ? rp.length - 1 : Math.round(i)];
/** a ramp tone with a narrow ordered dither at the seam between two steps (never a noisy speckle) */
export const dt = (rp: C[], f: number, x: number, y: number, k = 0.55) => at(rp, Math.floor(f + 0.5 + (bayer(x, y) - 0.5) * k));
export const h01 = (x: number, y: number, s: number) => {
  let n = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

/** pull every pixel toward the water's colour (the plant standing back in the haze) */
export function haze(b: PixelBuffer, water: C | undefined, k: number) {
  if (water === undefined || k <= 0) return b;
  const d = b.data;
  for (let i = 0; i < d.length; i++) if (d[i] >>> 24) d[i] = mix(d[i], water, k);
  return b;
}

/**
 * The outline: transparent pixels against the shape. Below and right of it (the shadow side) a deep
 * colour leaning to the water's ink; above and left (the lit side) only the part's own deep colour.
 * `lit` 0 leaves the lit side open (for fine growth that must not thicken).
 */
export function seaOutline(b: PixelBuffer, k = 0.5, lit = 0.42) {
  const w = b.w, h = b.h, d = b.data, src = d.slice();
  const op = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && src[y * w + x] >>> 24 > 200;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (src[y * w + x] >>> 24) continue;
    if (op(x, y - 1)) d[y * w + x] = mix(shade(src[(y - 1) * w + x], -0.62), INK, k);
    else if (op(x - 1, y)) d[y * w + x] = mix(shade(src[y * w + x - 1], -0.58), INK, k);
    else if (lit > 0 && op(x + 1, y)) d[y * w + x] = shade(src[y * w + x + 1], -lit);
    else if (lit > 0 && op(x, y + 1)) d[y * w + x] = shade(src[(y + 1) * w + x], -lit);
  }
  return b;
}

/** outline, haze, trim: the sprite ready for the atlas (anchor kept) */
export function finish(b: PixelBuffer, ax: number, ay: number, water?: C, hz = 0, o: { outline?: number; lit?: number; trim?: boolean } = {}): Sprite {
  if (o.outline !== 0) seaOutline(b, o.outline ?? 0.5, o.lit ?? 0.42);
  haze(b, water, hz);
  const s = { buf: b, ax, ay };
  return o.trim === false ? s : trimSprite(s, 1);
}

// ------------------------------------------------------------------ curves
/** Catmull-Rom through the knots, sampled about every `step` px (closed: a loop back to the first) */
export function spline(k: P[], closed: boolean, step = 0.5): P[] {
  const n = k.length;
  const out: P[] = [];
  const get = (i: number) => (closed ? k[((i % n) + n) % n] : k[clamp(i, 0, n - 1)]);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const m = Math.max(2, Math.ceil(len / step));
    for (let j = 0; j < m; j++) {
      const t = j / m, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) out.push(k[n - 1]);
  return out;
}

/** a growth path: from (x, y) heading `a`, turning `bend` radians over `len` (more toward the tip), wandering */
export function path(x: number, y: number, a: number, len: number, bend: number, wander = 0, seed = 0): P[] {
  const pts: P[] = [[x, y]];
  const n = Math.max(2, Math.ceil(len * 2));
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    a += (bend / n) * (0.4 + 1.2 * t) + (wander ? (h01(i, seed, 77) - 0.5) * wander : 0);
    x += Math.cos(a) * 0.5; y += Math.sin(a) * 0.5;
    pts.push([x, y]);
  }
  return pts;
}

// ------------------------------------------------------------------ masks
/** a shape: which pixels belong to it (several parts can share one mask by id) */
export class Mask {
  readonly m: Uint8Array;
  constructor(readonly w: number, readonly h: number) { this.m = new Uint8Array(w * h); }
  get(x: number, y: number) { x |= 0; y |= 0; return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.m[y * this.w + x]; }
  set(x: number, y: number, v = 1) { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.m[y * this.w + x] = v; }
  /** fill a closed contour (even-odd scanlines through pixel centres) */
  fill(pts: P[], v = 1) {
    let y0 = 1e9, y1 = -1e9;
    for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const n = pts.length;
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(this.h - 1, Math.ceil(y1)); y++) {
      const cy = y + 0.5, xs: number[] = [];
      for (let i = 0; i < n; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % n];
        if ((ay <= cy && by > cy) || (by <= cy && ay > cy)) xs.push(ax + ((cy - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.ceil(xs[i] - 0.5); x <= Math.floor(xs[i + 1] - 0.5); x++) this.set(x, y, v);
    }
  }
  /** brush along a path with a radius profile over its length (a stalk, a branch, an arm) */
  brush(pts: P[], rad: (t: number) => number, v = 1) {
    const n = pts.length - 1;
    for (let i = 0; i <= n; i++) {
      const [x, y] = pts[i], r = Math.max(0.5, rad(i / Math.max(1, n)));
      for (let yy = Math.floor(y - r); yy <= y + r; yy++) for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
        const dx = xx + 0.5 - x, dy = yy + 0.5 - y;
        if (dx * dx + dy * dy <= r * r) this.set(xx, yy, v);
      }
    }
  }
  /** pixels of a part (v), or of any part (v = 0) */
  is(x: number, y: number, v = 0) { const g = this.get(x, y); return v ? g === v : g > 0; }
}

/** how far (px) inside the shape every pixel is: a chamfer distance to the nearest outside pixel */
export function depthIn(mk: Mask, v = 0): Float32Array {
  const { w, h } = mk, D = new Float32Array(w * h), INF = 1e6;
  const inside = (i: number) => (v ? mk.m[i] === v : mk.m[i] > 0);
  for (let i = 0; i < w * h; i++) D[i] = inside(i) ? INF : 0;
  const A = 1, Bd = 1.414;
  const g = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : D[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!D[i]) continue;
    D[i] = Math.min(D[i], g(x - 1, y) + A, g(x, y - 1) + A, g(x - 1, y - 1) + Bd, g(x + 1, y - 1) + Bd);
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x; if (!D[i]) continue;
    D[i] = Math.min(D[i], g(x + 1, y) + A, g(x, y + 1) + A, g(x + 1, y + 1) + Bd, g(x - 1, y + 1) + Bd);
  }
  return D;
}

export interface FormO {
  rp: C[];
  /** the ramp index of a surface facing the viewer */
  base: number;
  /** how many steps the light swings across the form (lit edge up, shadow edge down) */
  light?: number;
  /** px over which the edge rolls round (beyond it the surface faces the viewer) */
  round?: number;
  /** extra steps on the lit lip (the one or two px along the lit edge) */
  lip?: number;
  /** steps the top of the shape is brighter than its foot (the light from above) */
  vert?: number;
  /** per-pixel tone offset (texture, folds, pores) */
  tex?: (x: number, y: number, d: number) => number;
  /** only this mask id */
  id?: number;
  /** dither width at the seams (0: none) */
  dither?: number;
  /** a pixel not to be painted (already detailed) */
  skip?: (x: number, y: number) => boolean;
}
/** light a shape as a solid seen from the side: edge normals from its depth field, a lit lip, a shadow side */
export function shadeForm(b: PixelBuffer, mk: Mask, o: FormO) {
  const D = depthIn(mk, o.id ?? 0);
  const { w, h } = mk;
  const R = o.round ?? 3, L = o.light ?? 2.2, lip = o.lip ?? 1.2, vert = o.vert ?? 0;
  let top = h, bot = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (D[y * w + x]) { top = Math.min(top, y); bot = Math.max(bot, y); }
  const span = Math.max(1, bot - top);
  const g = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : D[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = D[y * w + x];
    if (!d || (o.skip && o.skip(x, y))) continue;
    // the outward normal: down the depth field's slope (blurred a little so it reads as a form)
    const gx = g(x + 1, y) - g(x - 1, y) + 0.5 * (g(x + 1, y - 1) - g(x - 1, y - 1) + g(x + 1, y + 1) - g(x - 1, y + 1));
    const gy = g(x, y + 1) - g(x, y - 1) + 0.5 * (g(x - 1, y + 1) - g(x - 1, y - 1) + g(x + 1, y + 1) - g(x + 1, y - 1));
    const gl = Math.hypot(gx, gy) || 1;
    const face = (-gx / gl) * TO_LIGHT[0] + (-gy / gl) * TO_LIGHT[1];
    const edge = 1 - clamp((d - 1) / R);
    let f = o.base + face * L * edge + (1 - edge) * 0.25 + vert * (0.5 - (y - top) / span);
    if (d < 1.6) f += face > 0.25 ? lip : face < -0.3 ? -0.7 : 0;
    if (o.tex) f += o.tex(x, y, d);
    b.set(x, y, o.dither === 0 ? at(o.rp, f) : dt(o.rp, f, x, y, o.dither ?? 0.55));
  }
}

/** paint a sprite into a buffer at (x, y) by its anchor, optionally hazed and only over opaque ground */
export function stamp(b: PixelBuffer, s: Sprite, x: number, y: number, o: { flip?: boolean; water?: C; hz?: number; onGround?: boolean } = {}) {
  const src = s.buf, hz = o.hz ?? 0;
  for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) {
    const c = src.data[j * src.w + i];
    if (!(c >>> 24)) continue;
    const dx = Math.round(x + (o.flip ? s.ax - i : i - s.ax)), dy = Math.round(y + j - s.ay);
    if (dx < 0 || dy < 0 || dx >= b.w || dy >= b.h) continue;
    if (o.onGround && !(b.data[dy * b.w + dx] >>> 24)) continue;
    b.data[dy * b.w + dx] = o.water !== undefined && hz > 0 ? mix(c, o.water, hz) : c;
  }
}

/** a sprite painter's common options: the water it stands in and how far into it (0..1) */
export interface SeaO { water?: C; hz?: number }
