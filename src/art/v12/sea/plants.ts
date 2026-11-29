// V12 the sea kit, the seaweeds of a northern New Zealand reef. Every one is grown, not stamped:
// fronds follow growth paths, blades are contours drawn through their landmarks and lit as solids,
// beads and ramuli are placed one cluster at a time. Light comes from the surface (above, a little
// left): upper margins take the lit lip, undersides roll into shadow, and the tips (newest growth) are
// paler. All are drawn upright with the anchor at the holdfast, to sway as kelp-style Strands.
//
//   ecklonia      Ecklonia radiata, the reef's kelp beds (the dive's own stalked kelp painter)
//   flapjack      Carpophyllum flexuosum: flat, wavy straps with a midrib off a short stipe, a few bladders
//   necklace      Hormosira banksii, Neptune's necklace: drooping chains of glossy olive beads
//   caulerpa      Caulerpa geminata, grape weed: a creeping runner, uprights crowded with paired beads
//   featherAlgae  Plocamium / Euptilota: fine red fronds, alternately branched combs, pale tips
//   seaLettuce    Ulva: thin, ruffled, bright green sheets, translucent where they overlap
//   corallineTurf Corallina officinalis: pink jointed tufts, chalky white at the joints and tips

import { PixelBuffer } from '../../pixel';
import { mix } from '../../color';
import { Rng, noise1 } from '../../../core/math';
import { Mask, P, SeaO, Sprite, at, dt, finish, h01, path, ramp, shadeForm, spline } from './kit';
import { stalkedKelp } from '../dive/kelp';

const FLAP = ramp('#120e06', '#1f180a', '#2e240e', '#403212', '#534116', '#67511b', '#7c6221', '#92742a', '#a88836', '#bc9e4a', '#d2b868');
const BEAD = ramp('#14120a', '#221e0e', '#342e13', '#463f18', '#5a521d', '#6e6524', '#83792e', '#998e3c', '#b0a652', '#cec67e');
const GRAPE = ramp('#08180c', '#0e2612', '#163a1a', '#1f5022', '#2a682c', '#378236', '#489c40', '#62b44e', '#86ca66', '#b2e08e');
const PLOC = ramp('#1e040a', '#360812', '#520e1a', '#701622', '#8e202a', '#ac3034', '#c84840', '#de6a54', '#ee9272', '#f8bea0');
const ULVA = ramp('#0c1e0e', '#142e16', '#1e401e', '#285428', '#346a30', '#428238', '#549846', '#6cae56', '#8cc26e', '#b2d892');
const CORA = ramp('#2e0e1a', '#4a1828', '#6a263a', '#8c384e', '#ac5066', '#c86e82', '#de94a2', '#eebcc4', '#f8e2e2');

export interface PlantO extends SeaO { lean?: number }

/** Ecklonia radiata (the kelp beds): the dive's stalked kelp */
export function ecklonia(seed: number, h: number, o: PlantO = {}): Sprite {
  return stalkedKelp(seed, h, { lean: o.lean, haze: o.hz, water: o.water });
}

/** the contour of a strap along a centreline with a half-width profile (left edge out, right edge back) */
function strap(pts: P[], hw: (t: number) => number): P[] {
  const L: P[] = [], R: P[] = [];
  const n = pts.length - 1;
  for (let i = 0; i <= n; i++) {
    const a = pts[Math.min(n, i + 1)], b = pts[Math.max(0, i - 1)];
    const tx = a[0] - b[0], ty = a[1] - b[1], tl = Math.hypot(tx, ty) || 1;
    const nx = -ty / tl, ny = tx / tl, w = hw(i / n);
    L.push([pts[i][0] + nx * w, pts[i][1] + ny * w]);
    R.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
  }
  return L.concat(R.reverse());
}

/** a small holdfast: a knot of haptera gripping the rock, dark, lit on its crown */
function holdfast(b: PixelBuffer, x: number, y: number, w: number, rp: typeof FLAP, seed: number) {
  for (let i = -w; i <= w; i++) {
    const hh = Math.round((1 - Math.abs(i) / (w + 1)) * 2.2 + h01(i, 1, seed) * 1.2);
    for (let k = 0; k < hh; k++) b.set(x + i, y - k, at(rp, 1.5 + k * 0.9 - i * 0.15 + (h01(i, k, seed) < 0.3 ? -0.8 : 0)));
  }
}

// ------------------------------------------------------------------ flapjack
/** Carpophyllum flexuosum: from a short stipe, flat wavy straps fork and fan out, each with a midrib */
export function flapjack(seed: number, h: number, o: PlantO = {}): Sprite {
  const rng = new Rng(seed * 61 + 7);
  const lean = o.lean ?? rng.range(-0.6, 0.6);
  const W = Math.round(h * 1.3 + 16), H = Math.round(h + 6), ax = Math.round(W / 2), base = H - 1;
  const b = new PixelBuffer(W, H);
  const mk = new Mask(W, H);
  type S = { pts: P[]; hw: (t: number) => number; tone: number; id: number };
  const straps: S[] = [];
  let id = 1;
  const sh = h * rng.range(0.1, 0.16);
  const sx = ax + lean * 1.5, sy = base - 2 - sh;
  const n = rng.int(3, 5);
  for (let i = 0; i < n; i++) {
    const sp = (i / (n - 1) - 0.5) * 1.5 + rng.range(-0.15, 0.15);
    const a = -Math.PI / 2 + sp * 0.75 + lean * 0.25;
    const len = h * rng.range(0.55, 0.92) * (1 - Math.abs(sp) * 0.25);
    const pts = path(sx, sy, a, len, (lean * 0.9 + sp * 0.9) * rng.range(0.6, 1.3), 0.06, seed + i);
    const wmax = rng.range(2.4, 3.3), ph = rng.range(0, 6), fq = rng.range(0.45, 0.7);
    // a strap: narrow at the fork, broadening, its margin waving (flexuous), a blunt tip
    const hw = (t: number) => wmax * Math.min(1, t * 5 + 0.35) * (1 - Math.pow(t, 3) * 0.55) * (0.82 + 0.18 * Math.sin(t * len * fq + ph));
    straps.push({ pts, hw, tone: 5.6 + rng.range(-0.8, 0.6) - (i % 2) * 0.9, id: id++ });
    // a lateral or two forking off it
    for (let k = 0; k < 2; k++) {
      if (!rng.chance(0.75)) continue;
      const t0 = rng.range(0.3, 0.6), p = pts[Math.floor(t0 * (pts.length - 1))], q = pts[Math.floor(t0 * (pts.length - 1)) + 1] ?? p;
      const pa = Math.atan2(q[1] - p[1], q[0] - p[0]), side = k ? 1 : -1;
      const ll = len * rng.range(0.3, 0.5);
      const lp = path(p[0], p[1], pa + side * rng.range(0.35, 0.7), ll, lean * 0.5 + side * 0.3, 0.05, seed + i * 7 + k);
      const lw = wmax * 0.75;
      straps.push({ pts: lp, hw: t => lw * Math.min(1, t * 4 + 0.3) * (1 - t * t * 0.5) * (0.85 + 0.15 * Math.sin(t * ll * 0.7 + ph)), tone: 5 + rng.range(-0.6, 0.6), id: id++ });
    }
  }
  // the ones behind first (darker), drawn into the mask back to front so the near ones cut over them
  straps.sort((a, c) => a.tone - c.tone);
  for (const s of straps) mk.fill(strap(s.pts, s.hw), s.id);
  for (const s of straps) {
    shadeForm(b, mk, { rp: FLAP, base: s.tone, light: 2.2, round: 1.6, lip: 1.6, vert: 1.2, id: s.id, tex: (x, y) => (h01(x >> 1, y, seed) < 0.12 ? -0.7 : 0) });
    // the midrib: a darker line down the broad parts, lit where the strap curls over it
    for (let i = 2; i < s.pts.length - 4; i += 1) {
      const t = i / (s.pts.length - 1);
      if (s.hw(t) < 1.5) continue;
      const [x, y] = s.pts[i];
      if (mk.get(x, y) === s.id) b.set(x, y, at(FLAP, s.tone - 1.6 + t * 1.2));
    }
    // the odd bladder at a lateral's foot (C. maschalocarpum-like), glossy
    const bl = s.pts[Math.floor(s.pts.length * 0.12)];
    if (s.id % 3 === 0 && bl) { b.set(bl[0] + 1, bl[1], FLAP[8]); b.set(bl[0] + 1, bl[1] + 1, FLAP[5]); b.set(bl[0] + 2, bl[1] + 1, FLAP[4]); }
  }
  // the stipe and holdfast
  for (let k = 0; k <= sh + 1; k++) { const x = Math.round(ax + lean * 1.5 * (k / sh)); b.set(x, base - 2 - k, FLAP[4]); b.set(x + 1, base - 2 - k, FLAP[2]); }
  holdfast(b, ax, base, 3, FLAP, seed);
  return finish(b, ax, base, o.water, o.hz);
}

// ------------------------------------------------------------------ Neptune's necklace
/** Hormosira banksii: chains of hollow glossy beads, forking, floating up and drooping over */
export function necklace(seed: number, h: number, o: PlantO = {}): Sprite {
  const rng = new Rng(seed * 37 + 11);
  const lean = o.lean ?? rng.range(-0.7, 0.7);
  const W = Math.round(h * 1.4 + 14), H = Math.round(h + 6), ax = Math.round(W / 2), base = H - 1;
  const b = new PixelBuffer(W, H);
  const mk = new Mask(W, H);
  const beads: { x: number; y: number; a: number; r: number; id: number }[] = [];
  let id = 1;
  const chain = (x: number, y: number, a: number, len: number, r0: number, depth: number) => {
    let s = 0, i = 0;
    while (s < len) {
      const t = s / len;
      // beads swell from the foot to the middle of the chain, then shrink to the tip
      const r = Math.max(1.05, r0 * (0.65 + 0.7 * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.1))) * rng.range(0.88, 1.08));
      x += Math.cos(a) * r; y += Math.sin(a) * r;
      beads.push({ x, y, a, r, id: id++ });
      x += Math.cos(a) * (r + 1.1); y += Math.sin(a) * (r + 1.1);
      s += r * 2 + 1.1;
      // up off the rock, then over with the drift and down under the beads' weight
      a += (lean * 0.12 + (a < -Math.PI / 2 ? 0.06 : 0.1) * Math.sign(lean || 1)) * (0.6 + t) + rng.range(-0.12, 0.12);
      if (depth < 2 && i > 1 && rng.chance(0.2)) chain(x, y, a + rng.sign() * rng.range(0.4, 0.8), (len - s) * rng.range(0.6, 0.9), r * 0.9, depth + 1);
      i++;
    }
  };
  const n = rng.int(3, 5);
  for (let i = 0; i < n; i++) chain(ax + rng.range(-1.5, 1.5), base - 1, -Math.PI / 2 + (i / (n - 1) - 0.5) * 1.3 + lean * 0.3, h * rng.range(0.6, 1.05), rng.range(1.7, 2.2), 0);
  // each bead a hand-shaped little contour: plump, a touch pear-shaped toward its stalk, never a circle
  for (const bd of beads) {
    const k: P[] = [];
    const ca = Math.cos(bd.a), sa = Math.sin(bd.a);
    for (let j = 0; j < 7; j++) {
      const th = (j / 7) * Math.PI * 2;
      const rr = bd.r * (0.92 + h01(bd.id, j, seed) * 0.16) * (Math.cos(th) < 0 ? 0.9 : 1);
      const u = Math.cos(th) * rr * 1.08, v = Math.sin(th) * rr * 0.9;
      k.push([bd.x + 0.5 + u * ca - v * sa, bd.y + 0.5 + u * sa + v * ca]);
    }
    mk.fill(spline(k, true, 0.4), bd.id);
  }
  for (const bd of beads) shadeForm(b, mk, { rp: BEAD, base: 5 + (bd.id % 3) * 0.3, light: 2.8, round: bd.r, lip: 1, vert: 0, id: bd.id, dither: 0.3 });
  // a glossy glint on the lit shoulder of the bigger beads, the dark pinch between beads
  for (const bd of beads) {
    if (bd.r > 1.6) b.set(Math.round(bd.x - bd.r * 0.35), Math.round(bd.y - bd.r * 0.45), BEAD[9]);
    const px = Math.round(bd.x - Math.cos(bd.a) * (bd.r + 0.2)), py = Math.round(bd.y - Math.sin(bd.a) * (bd.r + 0.2));
    if (!(b.get(px, py) >>> 24)) b.set(px, py, BEAD[2]);
  }
  holdfast(b, ax, base, 2, BEAD, seed);
  return finish(b, ax, base, o.water, o.hz);
}

// ------------------------------------------------------------------ grape weed
/** Caulerpa geminata: a runner creeping over the rock, uprights crowded with paired grape-like ramuli */
export function caulerpa(seed: number, w: number, h: number, o: PlantO = {}): Sprite {
  const rng = new Rng(seed * 53 + 3);
  const W = Math.round(w + 10), H = Math.round(h + 6), base = H - 2;
  const b = new PixelBuffer(W, H);
  const run = (x: number) => base - Math.round(noise1(x * 0.12, seed) * 1.6);
  // the stolon with its rhizoids
  for (let x = 4; x < W - 4; x++) {
    const y = run(x);
    b.set(x, y, at(GRAPE, 4 + (x % 3 === 0 ? 0.6 : 0)));
    b.set(x, y + 1, GRAPE[2]);
    if (h01(x, 3, seed) < 0.18) b.set(x, y + 2, GRAPE[3]);
  }
  // the uprights, the far ones first and darker
  const ups: { x: number; len: number; lean: number; tone: number }[] = [];
  for (let x = 5 + rng.int(0, 2); x < W - 5; x += rng.int(4, 7)) ups.push({ x, len: h * rng.range(0.45, 1), lean: (o.lean ?? 0) * 0.5 + rng.range(-0.35, 0.35), tone: rng.range(-0.9, 0.4) });
  ups.sort((a, c) => a.tone - c.tone);
  for (const u of ups) {
    const pts = path(u.x, run(u.x) - 1, -Math.PI / 2 + u.lean * 0.4, u.len, u.lean * 0.6, 0.08, seed + u.x);
    for (let i = 0; i < pts.length; i += 2) b.set(pts[i][0], pts[i][1], at(GRAPE, 3.5 + u.tone));
    // paired ramuli up the upright: each a 2 px grape, lit top-left, the near one over the far one
    let alt = 1;
    for (let i = 4; i < pts.length - 1; i += 5) {
      const [x, y] = pts[i], t = i / pts.length;
      alt = -alt;
      for (const side of [alt, -alt]) {
        if (side === -alt && h01(i, u.x, seed) < 0.4) continue;
        const gx = Math.round(x + (side > 0 ? 1 : -2)), gy = Math.round(y - (side === alt ? 0 : 2));
        const tn = 5.4 + u.tone + t * 1.5 + (side < 0 ? 0.5 : -0.4);
        b.set(gx, gy, at(GRAPE, tn + 1)); b.set(gx + 1, gy, at(GRAPE, tn)); b.set(gx, gy + 1, at(GRAPE, tn - 0.8)); b.set(gx + 1, gy + 1, at(GRAPE, tn - 1.8));
      }
    }
    const tip = pts[pts.length - 1];
    b.set(tip[0], tip[1] - 1, GRAPE[8]); b.set(tip[0] + 1, tip[1] - 1, GRAPE[7]); b.set(tip[0], tip[1], GRAPE[6]);
  }
  return finish(b, Math.round(W / 2), base + 1, o.water, o.hz);
}

// ------------------------------------------------------------------ red feather algae
/** Plocamium: fine flattened red fronds, alternately branched into combs of pinnules, paler at the tips */
export function featherAlgae(seed: number, h: number, o: PlantO = {}): Sprite {
  const rng = new Rng(seed * 71 + 13);
  const lean = o.lean ?? rng.range(-0.5, 0.5);
  const W = Math.round(h * 1.3 + 10), H = Math.round(h + 4), ax = Math.round(W / 2), base = H - 1;
  const b = new PixelBuffer(W, H);
  const put = (x: number, y: number, f: number) => { x = Math.round(x); y = Math.round(y); b.set(x, y, dt(PLOC, f, x, y)); };
  const grow = (x: number, y: number, a: number, len: number, depth: number, tone: number, side: number) => {
    const pts = path(x, y, a, len, (lean * 0.6 - side * 0.5) * (depth ? 1.2 : 0.7), 0.05, seed + depth * 13 + Math.round(x * 7));
    let alt = side || 1;
    for (let i = 0; i < pts.length; i++) {
      const t = i / pts.length, [px, py] = pts[i];
      const lit = Math.cos(a) < 0 ? 0.4 : -0.2;
      put(px, py, tone + t * 2.2 + lit);
      if (depth === 0 && t < 0.7) put(px + 1, py, tone - 1.2 + t);
      // alternate branchlets every couple of px, combed toward the tip (the Plocamium comb)
      if (depth < 2 && i > 3 && i % (depth ? 3 : 4) === 0 && t < 0.92) {
        const q = pts[Math.min(pts.length - 1, i + 1)], pa = Math.atan2(q[1] - py, q[0] - px);
        grow(px, py, pa + alt * rng.range(0.55, 0.9), len * (depth ? 0.32 : 0.36) * (1 - t * 0.6), depth + 1, tone + 0.7, alt);
        alt = -alt;
      }
    }
    const [tx, ty] = pts[pts.length - 1];
    put(tx, ty, 9);
  };
  const n = rng.int(2, 4);
  for (let i = 0; i < n; i++) grow(ax + rng.range(-1, 1), base, -Math.PI / 2 + (i / Math.max(1, n - 1) - 0.5) * 1.1 + lean * 0.25, h * rng.range(0.7, 1), 0, 3.6 + rng.range(-0.5, 0.4), 0);
  holdfast(b, ax, base, 1, PLOC, seed);
  return finish(b, ax, base, o.water, o.hz, { outline: 0.55, lit: 0 });
}

// ------------------------------------------------------------------ sea lettuce
/** Ulva: a few thin, ruffled sheets off a tiny holdfast, folds catching the light, translucent overlaps */
export function seaLettuce(seed: number, h: number, o: PlantO = {}): Sprite {
  const rng = new Rng(seed * 89 + 5);
  const lean = o.lean ?? rng.range(-0.5, 0.5);
  const W = Math.round(h * 1.5 + 12), H = Math.round(h + 5), ax = Math.round(W / 2), base = H - 1;
  const b = new PixelBuffer(W, H);
  const mk = new Mask(W, H);
  const n = rng.int(3, 5);
  const sheets: { id: number; tone: number; a: number; cx: number; cy: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * 1.6 + lean * 0.35 + rng.range(-0.15, 0.15);
    const len = h * rng.range(0.55, 1), wid = len * rng.range(0.38, 0.55);
    // landmarks: the stalk at the holdfast, the sheet broadening to lobed shoulders, a ragged crown
    const ca = Math.cos(a), sa = Math.sin(a);
    const L = (u: number, v: number): P => [ax + ca * u - sa * v, base - 1 + sa * u + ca * v];
    const k: P[] = [L(0, -0.6)];
    const m = 16;
    for (let j = 0; j <= m; j++) {
      const t = j / m;
      const th = -1 + 2 * t;
      // a lobed, ruffled margin: broad lobes from noise, a frill on top of them
      const lobe = 1 + (noise1(t * 3.2 + i * 5, seed + 3) - 0.5) * 0.5 + (j % 2 ? -0.07 : 0.05);
      const u = len * (0.3 + 0.7 * Math.cos(th * 1.15)) * lobe;
      const v = wid * Math.sin(th * 1.35) * (0.9 + 0.2 * lobe);
      k.push(L(u, v));
    }
    k.push(L(0, 0.6));
    mk.fill(spline(k, true, 0.4), i + 1);
    sheets.push({ id: i + 1, tone: 5.2 + rng.range(-0.6, 0.6) - (i % 2) * 0.8, a, cx: ax + ca * len * 0.5, cy: base + sa * len * 0.5 });
  }
  for (const s of sheets) {
    // the ruffles: folds running out along the sheet, each a lit crest and a shadowed trough
    const ca = Math.cos(s.a), sa = Math.sin(s.a);
    shadeForm(b, mk, {
      rp: ULVA, base: s.tone, light: 2, round: 2, lip: 1.8, vert: 1, id: s.id,
      tex: (x, y) => { const u = (x - ax) * ca + (y - base) * sa, v = -(x - ax) * sa + (y - base) * ca; const f = Math.sin(v * 0.9 + noise1(u * 0.25, seed + s.id) * 4 + u * 0.15); return f > 0.55 ? 0.9 : f < -0.5 ? -1 : 0; },
    });
  }
  // where a sheet lies over another the light comes through two layers: a darker band along the seam
  for (let y = 1; y < H; y++) for (let x = 1; x < W; x++) {
    const v = mk.get(x, y);
    if (v && mk.get(x, y - 1) && mk.get(x, y - 1) !== v) b.set(x, y, mix(b.get(x, y), ULVA[1], 0.45));
  }
  holdfast(b, ax, base, 1, ULVA, seed);
  return finish(b, ax, base, o.water, o.hz);
}

// ------------------------------------------------------------------ coralline turf
/** Corallina officinalis: a tuft of jointed pink fronds, chalky at the joints, paler at the tips */
export function corallineTurf(seed: number, w: number, h: number, o: PlantO = {}): Sprite {
  const rng = new Rng(seed * 19 + 29);
  const W = Math.round(w + h + 6), H = Math.round(h + 3), ax = Math.round(W / 2), base = H - 1;
  const b = new PixelBuffer(W, H);
  const n = Math.max(3, Math.round(w * 0.9));
  const fronds: { x: number; a: number; len: number; tone: number }[] = [];
  for (let i = 0; i < n; i++) fronds.push({ x: ax + (i / Math.max(1, n - 1) - 0.5) * w + rng.range(-0.6, 0.6), a: -Math.PI / 2 + (i / Math.max(1, n - 1) - 0.5) * 0.9 + (o.lean ?? 0) * 0.3 + rng.range(-0.2, 0.2), len: h * rng.range(0.45, 1), tone: rng.range(-0.8, 0.6) });
  fronds.sort((a, c) => a.tone - c.tone);
  const grow = (x: number, y: number, a: number, len: number, tone: number, depth: number) => {
    const pts = path(x, y, a, len, rng.range(-0.5, 0.5), 0.1, seed + Math.round(x * 13 + y));
    for (let i = 0; i < pts.length; i++) {
      const [px, py] = pts[i], t = i / pts.length;
      // segments two or three px long, a pale joint between (the calcified intergenicula and the joints)
      const joint = i % 5 === 4;
      const f = joint ? 6.8 : 3.6 + tone + t * 2 + (Math.cos(a) < 0 ? 0.4 : 0);
      b.set(Math.round(px), Math.round(py), dt(CORA, f, Math.round(px), Math.round(py), 0.4));
      if (depth < 2 && i > 5 && i % 7 === 0 && rng.chance(0.55)) grow(px, py, a + rng.sign() * rng.range(0.35, 0.6), (len - i * 0.5) * 0.7, tone + 0.4, depth + 1);
    }
    const [tx, ty] = pts[pts.length - 1];
    b.set(Math.round(tx), Math.round(ty), CORA[8]);
  };
  for (const f of fronds) grow(f.x, base, f.a, f.len, f.tone, 0);
  for (let x = Math.round(ax - w / 2) - 1; x <= ax + w / 2 + 1; x++) b.set(x, base, at(CORA, 2 + h01(x, 0, seed)));
  return finish(b, ax, base, o.water, o.hz, { outline: 0.5, lit: 0 });
}

export const SEAWEED_RAMPS = { FLAP, BEAD, GRAPE, PLOC, ULVA, CORA };
