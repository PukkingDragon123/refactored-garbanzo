// Mangō: the seabed painter. It reads a SeaMap cell by cell and paints the rock, the sand and the caves
// as pixel art in hand-picked ramps: form shading from the direction of the open water (lit lips facing
// up toward the light, undercuts in shadow), strata that wander through the rock, cracks, pocks, a crust
// of turf and coralline paint on the lit tops (sponges and lace in the caves, pale mats in the trench),
// rippled sand with shell grit, the cave walls behind the tunnels, and the water's haze pulled into the
// rock with depth. Tones step through their ramps on an ordered dither, never smooth gradients.
//
// The scene draws the chunks on the gameplay plane. The far bands (paintBand) are silhouettes of reef and
// kelp in the haze for the parallax layers behind.

import { PixelBuffer } from '../../art/pixel';
import { hex, rgba } from '../../art/color';
import type { C } from '../../art/color';
import { bayer, clamp, fbm1, fbm2, hash2, noise2 } from '../../core/math';
import type { RGB, SeaMap } from '../map';

const R = (...h: string[]) => h.map(x => hex(x));
const ROCKS = {
  reef: R('#0e0d0c', '#181614', '#23201c', '#302b25', '#3e3830', '#4e463b', '#605648', '#746857', '#8a7c68', '#a2937c'),
  cave: R('#0c1116', '#141b21', '#1c252c', '#253039', '#2f3c46', '#3b4954', '#485863', '#566873', '#687b85', '#7e9299'),
  trench: R('#030405', '#06080a', '#0a0d10', '#0f1317', '#15191e', '#1c2228', '#242b32', '#2e363e', '#3a434b', '#48525a'),
};
const SAND = R('#2c2a20', '#403c2c', '#58523a', '#706848', '#887e58', '#9e946a', '#b2a87e', '#c4bc94');
const TURF = R('#1a1e0c', '#283012', '#384418', '#4c5a20', '#627028', '#7a8834');
const CORALLINE = R('#3a1824', '#5a2436', '#7c344a', '#a04c62', '#c26e80', '#de96a2');
const SPONGE = R('#3a1a06', '#5e2c0a', '#8a4410', '#b8621a', '#e08a2a', '#f8b44a');
const MAT = R('#1a2024', '#2a3438', '#3e4c50', '#587074', '#7a9a98', '#a8c8c0');
const BACK = {
  reef: R('#050404', '#0a0807', '#110e0c', '#181411', '#211b16'),
  cave: R('#121b21', '#19242b', '#212e36', '#2a3a44', '#344752'),
  trench: R('#04060a', '#070a0e', '#0b0f14', '#10161c', '#161e26'),
};

const toC = (c: RGB): C => rgba(Math.round(clamp(c[0]) * 255), Math.round(clamp(c[1]) * 255), Math.round(clamp(c[2]) * 255));
function mixC(a: C, b: C, t: number): C {
  const m = (s: number) => Math.round(((a >>> s) & 255) * (1 - t) + ((b >>> s) & 255) * t);
  return rgba(m(0), m(8), m(16), 255);
}
/** pick a ramp tone on the dither: t's fraction decides between two neighbouring steps */
function rampD(r: C[], t: number, x: number, y: number): C {
  const i = Math.floor(t), f = t - i;
  const k = f > bayer(x, y) ? i + 1 : i;
  return r[Math.max(0, Math.min(r.length - 1, k))];
}

export interface Chunk { x0: number; y0: number; buf: PixelBuffer }

/** paint the map's rock and sand in [x0, x0 + w) x [y0, y0 + h); null when it holds nothing */
export function paintTerrain(m: SeaMap, x0: number, y0: number, w: number, h: number): Chunk | null {
  const M = 16, gw = w + M * 2, gh = h + M * 2;
  const cell = new Uint8Array(gw * gh);
  let any = false;
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const x = x0 + i - M, y = y0 + j - M;
    const c = x < 0 || x >= m.W ? m.cell(clamp(x, 0, m.W - 1), y) : m.cell(x, y);
    cell[j * gw + i] = c;
    if (c && i >= M && j >= M && i < gw - M && j < gh - M) any = true;
  }
  if (!any) return null;
  // distance into the rock from the open water / cave (chamfer, capped)
  const CAP = 14;
  const dist = new Float32Array(gw * gh);
  for (let k = 0; k < gw * gh; k++) dist[k] = cell[k] === 1 ? CAP : 0;
  const relax = (i: number, j: number, di: number, dj: number, c: number) => {
    const ii = i + di, jj = j + dj;
    if (ii < 0 || jj < 0 || ii >= gw || jj >= gh) return;
    const k = j * gw + i, v = dist[jj * gw + ii] + c;
    if (v < dist[k]) dist[k] = v;
  };
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) if (cell[j * gw + i] === 1) { relax(i, j, -1, 0, 1); relax(i, j, 0, -1, 1); relax(i, j, -1, -1, 1.41); relax(i, j, 1, -1, 1.41); }
  for (let j = gh - 1; j >= 0; j--) for (let i = gw - 1; i >= 0; i--) if (cell[j * gw + i] === 1) { relax(i, j, 1, 0, 1); relax(i, j, 0, 1, 1); relax(i, j, 1, 1, 1.41); relax(i, j, -1, 1, 1.41); }
  const kind = m.rock;
  const ROCK = ROCKS[kind], BK = BACK[kind];
  const buf = new PixelBuffer(w, h);
  const Lx = -0.35, Ly = -0.94;
  const seed = m.id.length * 13;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const gi = i + M, gj = j + M, k = gj * gw + gi;
    const c = cell[k];
    if (!c) continue;
    const x = x0 + i, y = y0 + j;
    const water = m.water(y);
    const haze = clamp(0.12 + (y / Math.max(400, m.H)) * 0.3);
    let col: C;
    if (c === 2) {
      // the back wall of a cave: dark, a faint texture, darkest in the middle of the opening
      let near = 9;
      for (let d = 1; d <= 8; d += 1) {
        if (cell[k - d] === 1 || cell[k + d] === 1 || cell[k - d * gw] === 1 || cell[k + d * gw] === 1) { near = d; break; }
      }
      const tex = fbm2(x / 7, y / 7, 2, seed + 5);
      const t = 1.2 + (near < 3 ? (3 - near) * 0.5 : 0) + (tex - 0.5) * 1.6 - (near > 6 ? 0.6 : 0);
      col = rampD(BK, t, x, y);
      buf.data[j * w + i] = mixC(col, toC(water), haze * 0.4);
      continue;
    }
    const d = dist[k];
    // the direction to the open water (the surface normal), from the cells around
    let nx = 0, ny = 0;
    if (d < 6) {
      for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) {
        if (cell[(gj + dj) * gw + gi + di] !== 1) { nx += di; ny += dj; }
      }
      const nn = Math.hypot(nx, ny) || 1;
      nx /= nn; ny /= nn;
    }
    const fl = m.floor(x);
    const sandD = m.sand(x);
    const onFloor = y >= fl - 0.5 && y - fl < sandD + (fbm1(x / 9, 2, seed) - 0.5) * 3;
    if (onFloor && d < sandD + 3) {
      // sand: rippled, the crests lit, shell grit and dark grains, deeper sand darker
      const dd = y - fl;
      const rip = Math.sin(x * 0.42 + Math.sin(x * 0.05) * 3 + dd * 0.9);
      let t = 4.6 - dd * 0.32 + (dd < 1.5 ? 1 : 0) + rip * 0.45 + (fbm2(x / 16, y / 5, 2, seed + 9) - 0.5) * 1.4;
      const g = hash2(x, y, seed);
      if (g > 0.975) t += 1.6; else if (g < 0.03) t -= 1.4;
      col = rampD(SAND, t, x, y);
      if (dd < 1 && hash2(x >> 1, 3, seed) > 0.86) col = SAND[7];
    } else {
      // rock: strata wandering through it, lit lips, undercuts, the inside darker
      const strata = Math.sin(y * 0.34 + fbm1(x / 60, 3, seed + 2) * 9 + fbm2(x / 30, y / 30, 2, seed) * 4);
      const big = fbm2(x / 26, y / 18, 3, seed + 1);
      const lam = d < 6 ? nx * Lx + ny * Ly : 0;
      let t = 3.4 + (big - 0.5) * 2.4 + strata * 0.55 - Math.min(d, CAP) * (kind === 'reef' ? 0.16 : 0.24);
      if (d < 6) t += lam * (2.4 - d * 0.34) + (d < 1.5 ? (kind === 'reef' ? 0.6 : 1.4) : 0);
      // undercuts (the rock facing down) fall into shadow
      if (d < 4 && ny > 0.55) t -= 1.4 * (1 - d / 4);
      // cracks: dark seams following the ridges of the noise, a lit lip on their lower side
      const cr = Math.abs(noise2(x / 22, y / 13, seed + 4) - 0.5);
      if (cr < 0.022 && d > 1.5) t -= 2.2;
      else if (cr < 0.04 && d > 1.5 && noise2(x / 22, (y - 1) / 13, seed + 4) > noise2(x / 22, y / 13, seed + 4)) t += 0.7;
      // pocks
      if (hash2(x >> 1, y >> 1, seed + 6) > 0.985 && d > 2) t -= 1.6;
      col = rampD(ROCK, t, x, y);
      // the living crust on the lit tops
      if (d < 3.5 && ny < -0.35 && y > (m.surf ?? -1e9)) {
        const n = noise2(x / 9, y / 6, seed + 7), n2 = noise2(x / 4, y / 4, seed + 8);
        const tt = 2.4 + lam * 1.6 - d * 0.6 + (n2 - 0.5) * 1.4;
        if (kind === 'reef') col = n > 0.56 ? rampD(CORALLINE, tt + 0.6, x, y) : n > 0.3 ? rampD(TURF, tt + 0.4, x, y) : col;
        else if (kind === 'cave') { if (n > 0.7 && d < 2.5) col = rampD(SPONGE, tt, x, y); else if (n > 0.48) col = rampD(TURF, tt - 0.6, x, y); }
        else if (n > 0.62 && d < 2) col = rampD(MAT, tt, x, y);
      } else if (kind === 'cave' && d < 2.5 && ny > 0.3 && noise2(x / 6, y / 6, seed + 11) > 0.74) {
        // sponges hanging in the undercuts of the caves
        col = rampD(SPONGE, 1.6 + (1 - d) * 0.8, x, y);
      }
    }
    buf.data[j * w + i] = mixC(col, toC(water), kind === 'reef' ? haze : haze * 0.5);
  }
  return { x0, y0, buf };
}

// ------------------------------------------------------------------ the water
/** the water behind everything, one column per world row from y0 (dithered steps), `w` wide to tile */
export function waterStrip(m: SeaMap, y0: number, y1: number, w = 64): PixelBuffer {
  const h = Math.max(1, Math.ceil(y1 - y0));
  const b = new PixelBuffer(w, h);
  for (let j = 0; j < h; j++) {
    const y = y0 + j;
    const c = m.water(y);
    for (let i = 0; i < w; i++) {
      // the rows step in tones of 1/48; the step between is dithered
      const q = (v: number) => { const s = v * 48, f = s - Math.floor(s); return (Math.floor(s) + (f > bayer(i, j) ? 1 : 0)) / 48; };
      b.data[j * w + i] = rgba(Math.round(q(c[0]) * 255), Math.round(q(c[1]) * 255), Math.round(q(c[2]) * 255));
    }
  }
  return b;
}

// ------------------------------------------------------------------ far bands
/**
 * A band of reef in the haze for a parallax layer: a broken ridge of rock (its lit top edge, fissures,
 * outcrops) with stands of kelp and sea whips as silhouettes on it, all pulled toward the water colour.
 */
export function paintBand(m: SeaMap, o: { w: number; x0: number; top: number; bot: number; haze: number; seed: number; kelp: number; spires?: number }): PixelBuffer {
  const w = o.w, h = Math.ceil(o.bot - o.top);
  const b = new PixelBuffer(w, h);
  const ridge = (x: number) => h * 0.45 + (fbm1((x + o.x0) / 90, 4, o.seed) - 0.5) * h * 0.7 - Math.max(0, fbm1((x + o.x0) / 37, 2, o.seed + 3) - 0.62) * h * 1.2 * (o.spires ?? 1);
  const ROCK = ROCKS[m.rock];
  for (let x = 0; x < w; x++) {
    const ry = ridge(x), ry1 = ridge(x + 1), ry0 = ridge(x - 1);
    for (let y = Math.max(0, Math.floor(ry)); y < h; y++) {
      const wy = o.top + y;
      const d = y - ry;
      const slope = (ry1 - ry0) * 0.5;
      let t = 3 - d * 0.05 + (fbm2((x + o.x0) / 20, y / 14, 2, o.seed + 1) - 0.5) * 2;
      if (d < 2) t += 1.2 - slope * 0.4;
      const cr = Math.abs(noise2((x + o.x0) / 18, y / 10, o.seed + 4) - 0.5);
      if (cr < 0.03) t -= 1.4;
      const c = rampD(ROCK, t, x, y);
      b.data[y * w + x] = mixC(c, toC(m.water(wy)), clamp(o.haze + d / h * 0.25));
    }
  }
  // kelp silhouettes: stipes rising from the ridge with blades along them
  const rng = (i: number) => hash2(i, 7, o.seed);
  for (let i = 0; i < w / 14 * o.kelp; i++) {
    const kx = Math.floor(rng(i) * w), base = Math.floor(ridge(kx)) + 2;
    const hh = Math.floor(base * (0.5 + rng(i + 99) * 0.5));
    const col = mixC(hex('#2a3a18'), toC(m.water(o.top + base - hh / 2)), clamp(o.haze + 0.15));
    let sx = kx;
    for (let y = base; y > base - hh && y > 0; y--) {
      const k = (base - y) / hh;
      sx = kx + Math.round(Math.sin(k * 3 + i) * 4 * k);
      if (sx >= 0 && sx < w) b.data[y * w + sx] = col;
      // blades off the stipe, alternating
      if ((base - y) % 7 === 3) {
        const dir = ((base - y) / 7) % 2 ? 1 : -1;
        for (let q = 1; q <= 4; q++) { const bx = sx + dir * q, by = y + (q >> 1); if (bx >= 0 && bx < w && by < h) b.data[by * w + bx] = col; }
      }
    }
  }
  return b;
}
