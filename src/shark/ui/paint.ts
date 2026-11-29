// Mangō: small helpers for painting UI objects pixel by pixel: a contour filled with form shading
// (lit from the top left, a dark rim, a lit lip), ramps stepped on the ordered dither.

import { PixelBuffer } from '../../art/pixel';
import { hex } from '../../art/color';
import type { C } from '../../art/color';
import { bayer } from '../../core/math';

export type P2 = [number, number];
export const ramp = (...h: string[]) => h.map(x => hex(x));
export function rd(r: C[], t: number, x: number, y: number): C {
  const i = Math.floor(t), f = t - i;
  return r[Math.max(0, Math.min(r.length - 1, f > bayer(x, y) ? i + 1 : i))];
}
export function inPoly(pts: P2[], x: number, y: number) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
/** Catmull-Rom through the landmarks, closed */
export function spline(pts: P2[], n = 6): P2[] {
  const out: P2[] = [];
  const L = pts.length;
  for (let i = 0; i < L; i++) {
    const p0 = pts[(i - 1 + L) % L], p1 = pts[i], p2 = pts[(i + 1) % L], p3 = pts[(i + 2) % L];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  return out;
}
/** fill a contour: fn(x, y, edge distance, nx, ny) gives the colour (0 to skip) */
export function fill(b: PixelBuffer, pts: P2[], fn: (x: number, y: number, e: number, nx: number, ny: number) => C) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(b.h - 1, Math.ceil(y1)); y++) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(b.w - 1, Math.ceil(x1)); x++) {
    if (!inPoly(pts, x + 0.5, y + 0.5)) continue;
    // distance to the edge and the direction out of it
    let e = 1e9, ex = 0, ey = 0;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [ax, ay] = pts[j], [bx, by] = pts[i];
      const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / l));
      const qx = ax + dx * t - (x + 0.5), qy = ay + dy * t - (y + 0.5), d = Math.hypot(qx, qy);
      if (d < e) { e = d; ex = qx; ey = qy; }
    }
    const n = Math.hypot(ex, ey) || 1;
    const c = fn(x, y, e, ex / n, ey / n);
    if (c) b.set(x, y, c);
  }
}
/** a 1px ink ring round everything opaque (warmer on the lit side) */
export function ink(b: PixelBuffer, dark: C, lit?: C) {
  const s = b.data.slice(), w = b.w, h = b.h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (s[i] >>> 24) continue;
    const up = y > 0 && s[i - w] >>> 24, dn = y < h - 1 && s[i + w] >>> 24, le = x > 0 && s[i - 1] >>> 24, ri = x < w - 1 && s[i + 1] >>> 24;
    if (up || dn || le || ri) b.data[i] = lit && (dn || ri) && !up && !le ? lit : dark;
  }
}
export function line(b: PixelBuffer, x0: number, y0: number, x1: number, y1: number, c: C | ((t: number, x: number, y: number) => C)) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t);
    b.set(x, y, typeof c === 'function' ? c(t, x, y) : c);
  }
}
