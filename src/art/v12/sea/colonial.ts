// V12 the sea kit, encrusting and colonial life, every piece grown from its anatomy:
//
//   seaTulip      Pyura pachydermatina (kaeo): a long wrinkled stalk nodding under a warty club body
//                 with its two siphons, red-purple or cream
//   gorgonian     a sea fan: a short shaded trunk forking into a flat lattice, polyps studding every
//                 branch, paler tips, a few cross-links; red-orange or gold
//   blackCoral    Antipathes fiordensis: a dark skeleton tree furred white with polyps (deep only)
//   cupCorals     Monomyces rubrum: a cluster of orange-red cups, tentacle knobs round each dark mouth
//   bryozoan      lace coral (Hippomenella / Triphyllozoon): folded brittle plates pierced with fenestrae
//   spongeCrust   an encrusting sponge: a lumpy skin over the rock raised into chimneys (oscula)
//   deepSponge    the deep garden's sponges: a barrel, a glass vase (pale lattice), a fan, fingers
//   staghorn / tableCoral / brainCoral: warm-reef corals for the Glass Reef, re-grown (reef10.ts)
//   whaleFall     a whale's bones on the deep floor: vertebrae, the arching ribs, the jaw, the mat and
//                 red bone-worm plumes feeding on them
//
// And the painters that bake life straight into a floor or wall buffer (no sprite, no per-frame cost):
// jewelCarpet (Corynactis jewel anemones), zoanthidMat, crustPatch (sponge skin with oscula), turfTufts.

import { PixelBuffer } from '../../pixel';
import { C, hex, mix } from '../../color';
import { Rng, clamp, noise1, noise2 } from '../../../core/math';
import { tube } from '../../jungle-core';
import { Mask, P, SeaO, Sprite, at, dt, finish, h01, path, ramp, shadeForm, spline } from './kit';

// ------------------------------------------------------------------ palettes
const TULIP = [
  ramp('#22081a', '#3a0e28', '#561638', '#74204a', '#92305e', '#ae4674', '#c8648c', '#de8ca8', '#eeb8c8'),
  ramp('#2a221c', '#40342a', '#5a4a3c', '#766450', '#927e66', '#ae9a80', '#c8b69c', '#ded0ba', '#f0e8da'),
];
const STALK = ramp('#2a2018', '#40322a', '#5a4a3e', '#766452', '#928068', '#ac9c84', '#c6b8a2');
export const FANS = [
  ramp('#260606', '#40100c', '#5e1a12', '#80261a', '#a23822', '#c2502c', '#dc703c', '#f09658', '#fcc08a'),
  ramp('#2e2004', '#4a3608', '#684e0e', '#886814', '#a8841e', '#c4a02c', '#dcbc44', '#ecd66c', '#f8eca4'),
  ramp('#1e0a2a', '#321244', '#4a1c62', '#642a80', '#80409c', '#9c5cb6', '#b87ccc', '#d2a2e0', '#ead0f2'),
];
const BLACK = ramp('#0a0806', '#16120e', '#221c16', '#30281e');
const POLYP_W = ramp('#2a3440', '#465462', '#687884', '#8c9ca4', '#b2bec2', '#d6dedc', '#f2f6f0');
const CUP = ramp('#300806', '#4e100a', '#701a10', '#962818', '#b83c22', '#d45a32', '#ea8048', '#f6aa6e', '#fcd4a0');
const LACE = ramp('#2c1208', '#46200e', '#643016', '#844420', '#a45a2c', '#c0743c', '#d89252', '#eab474', '#f6d6a4');
export const SPONGES = [
  ramp('#3a1206', '#5e1e0a', '#842e10', '#aa4418', '#cc5e22', '#e67c30', '#f6a04a', '#fcc678'),
  ramp('#3a2c06', '#5c460a', '#806610', '#a48618', '#c4a424', '#dcc236', '#eedc58', '#faf096'),
  ramp('#22103a', '#381a58', '#50287a', '#6a3a98', '#8452b2', '#a070c8', '#bc94dc', '#dabcec'),
  ramp('#3a0a10', '#5c121c', '#80202a', '#a2303a', '#c0464c', '#d86462', '#ec8a80', '#f8b6a8'),
];
const GLASS = ramp('#1c2a30', '#2e4048', '#465a62', '#62767c', '#829498', '#a4b4b4', '#c6d2ce', '#e4ece6');
const BONE = ramp('#2a2620', '#403a30', '#5a5244', '#766c5a', '#928874', '#ada48e', '#c6bea8', '#dcd6c2', '#eeeadc');
const STAG = [ramp('#3a2016', '#5a3422', '#7c4c30', '#a06842', '#c08858', '#d8a874', '#ecc898', '#f8e4c0'), ramp('#1a2c3a', '#284256', '#385c72', '#4c788e', '#6694a8', '#88b2c2', '#b0d0da', '#dcecee')];
const TABLE = ramp('#1e2a16', '#2e4020', '#40582c', '#54703a', '#6a8a4a', '#84a45e', '#a0bc78', '#c0d69a', '#e0eec4');
const BRAIN = ramp('#2a2a10', '#404018', '#5a5a22', '#74762c', '#8e9238', '#a8ac48', '#c0c45c', '#d6da7a', '#eaeea4');
const JEWEL = [
  ramp('#5a1030', '#a02858', '#e45a8c', '#f8a0c4', '#fff0f6'),
  ramp('#5a2408', '#a24812', '#e47a2a', '#f8b06a', '#fff0dc'),
  ramp('#3a1460', '#6a2aa0', '#9c56d4', '#c890ee', '#f4e8ff'),
  ramp('#5a0a10', '#a01a22', '#e0383c', '#f68478', '#ffe6e0'),
  ramp('#0e4a2a', '#1e7a48', '#3cb06c', '#84dca0', '#eafff0'),
  ramp('#5a4808', '#a08214', '#dcb82a', '#f4dc6a', '#fffae0'),
];
const ZOA = ramp('#3a2a0a', '#5c4412', '#80621c', '#a4822a', '#c4a23c', '#dcc058', '#eed882');

// ------------------------------------------------------------------ sea tulip
/** Pyura pachydermatina: a long wrinkled stalk, nodding, and the warty club of the body on top */
export function seaTulip(seed: number, h: number, o: SeaO & { kind?: 0 | 1; lean?: number } = {}): Sprite {
  const rng = new Rng(seed * 43 + 17);
  const rp = TULIP[o.kind ?? seed % 2];
  const lean = o.lean ?? rng.sign() * rng.range(0.3, 0.9);
  const W = Math.round(h * 0.9 + 12), H = Math.round(h + 6), ax = Math.round(W / 2), base = H - 1;
  const b = new PixelBuffer(W, H);
  const sl = h * rng.range(0.55, 0.68);
  // the stalk: stiff at the foot, nodding over at the top under the body's weight
  const sp = path(ax, base, -Math.PI / 2 + rng.range(-0.1, 0.1), sl, lean * 0.9, 0.04, seed);
  tube(b, sp, t => 1.05 - t * 0.3, STALK, 3.4, { texture: (x, y) => (Math.sin(y * 1.3 + x * 0.4) > 0.6 ? 0.6 : 0) - (h01(x, y, seed) < 0.15 ? 0.7 : 0) });
  // the body: a club drawn through its landmarks along the stalk's heading (neck, belly, the siphon end)
  const [tx, ty] = sp[sp.length - 1], [qx, qy] = sp[sp.length - 5];
  const a = Math.atan2(ty - qy, tx - qx), ca = Math.cos(a), sa = Math.sin(a);
  const L = h - sl + rng.range(1, 3), Wd = L * rng.range(0.3, 0.38);
  const pt = (u: number, v: number): P => [tx + ca * u - sa * v, ty + sa * u + ca * v];
  const k: P[] = [pt(-1, -0.9), pt(L * 0.2, -Wd * 0.55), pt(L * 0.55, -Wd), pt(L * 0.85, -Wd * 0.85), pt(L, -Wd * 0.35), pt(L * 1.04, Wd * 0.1), pt(L * 0.96, Wd * 0.55), pt(L * 0.7, Wd * 0.95), pt(L * 0.35, Wd * 0.7), pt(L * 0.1, Wd * 0.4), pt(-1, 0.9)];
  const mk = new Mask(W, H);
  mk.fill(spline(k, true, 0.4));
  // wrinkled leathery skin: wrinkles around the body, warts that catch the light
  shadeForm(b, mk, {
    rp, base: 4.4, light: 2.6, round: Wd * 0.8, lip: 1.4, vert: 0.6,
    tex: (x, y) => { const u = (x - tx) * ca + (y - ty) * sa; const w = Math.sin(u * 1.1 + noise1((x - tx) * sa * 0.5, seed) * 3); return (w > 0.75 ? 0.7 : w < -0.8 ? -0.8 : 0) + (h01(x, y, seed + 3) < 0.07 ? 1.2 : 0); },
  });
  // the two siphons at the far end, each a little lip round a dark opening
  for (const sv of [-0.45, 0.35]) {
    const [sx, sy] = pt(L * (sv < 0 ? 0.86 : 0.97), Wd * sv);
    const ox = Math.round(sx - sa * sv * 1.5), oy = Math.round(sy - 1);
    b.set(ox, oy, rp[1]); b.set(ox - 1, oy, rp[6]); b.set(ox + 1, oy, rp[4]); b.set(ox, oy - 1, rp[7]);
  }
  for (let i = -2; i <= 2; i++) b.set(ax + i, base, at(STALK, 2 + (i < 0 ? 1 : 0)));
  return finish(b, ax, base, o.water, o.hz);
}

// ------------------------------------------------------------------ gorgonian fan
/**
 * A gorgonian sea fan, grown: a short trunk (a shaded tube) forks again and again in one plane, each
 * branch thinner than its parent, studded with polyps on alternate sides, paler toward the tips; where
 * two twigs nearly touch they fuse. `dir` is the way it grows: up off a ledge, or out from a wall.
 */
export function gorgonian(seed: number, h: number, kind = 0, dir = -Math.PI / 2, o: SeaO = {}): Sprite {
  const rng = new Rng(seed * 41 + 3);
  const rp = FANS[kind % FANS.length];
  const S = Math.ceil(h * 2.3) + 6;
  const b = new PixelBuffer(S, S);
  const ox = Math.round(S / 2 - Math.cos(dir) * h * 0.95), oy = Math.round(S / 2 - Math.sin(dir) * h * 0.95);
  const rim = (aa: number) => h * (0.8 + 0.2 * noise1(aa * 2.6, seed)) * (1 - Math.pow(Math.abs(aa) / 1.1, 4) * 0.4);
  const inFan = (x: number, y: number) => {
    const dx = x - ox, dy = y - oy, d = Math.hypot(dx, dy);
    let aa = Math.atan2(dy, dx) - dir; aa = Math.atan2(Math.sin(aa), Math.cos(aa));
    return Math.abs(aa) < 1.1 && d < rim(aa);
  };
  const tips: P[] = [];
  const twigs: { pts: P[]; depth: number }[] = [];
  const grow = (x: number, y: number, a: number, depth: number) => {
    const pts: P[] = [[x, y]];
    let n = 0;
    while (n < h * 2.6) {
      const nx = x + Math.cos(a) * 0.5, ny = y + Math.sin(a) * 0.5;
      if (!inFan(nx, ny) && n > 2) break;
      x = nx; y = ny; n++;
      a += rng.range(-0.06, 0.06) + Math.sin(n * 0.2 + seed) * 0.01;
      pts.push([x, y]);
      if (depth < 3 && n > 6 && rng.chance(depth === 0 ? 0.075 : 0.05)) grow(x, y, a + rng.sign() * rng.range(0.38, 0.7), depth + 1);
    }
    twigs.push({ pts, depth });
    tips.push([x, y]);
  };
  const nMain = rng.int(3, 5);
  for (let i = 0; i < nMain; i++) grow(ox, oy, dir + ((i + 0.5) / nMain - 0.5) * 1.4 + rng.range(-0.08, 0.08), 0);
  twigs.sort((a, c) => c.depth - a.depth);
  // the finest behind, the main branches over them, each lit along its upper side
  for (const tw of twigs) {
    const r0 = tw.depth === 0 ? 1.3 : tw.depth === 1 ? 0.85 : 0.6;
    if (r0 >= 0.8) tube(b, tw.pts, t => r0 * (1 - t * 0.45), rp, 4 - tw.depth * 0.2 + 0.5, { spread: 1.8 });
    else for (let i = 0; i < tw.pts.length; i += 2) { const [x, y] = tw.pts[i]; b.set(x, y, dt(rp, 4.6 + (i / tw.pts.length) * 1.6, Math.round(x), Math.round(y))); }
  }
  // polyps: a pale knob on alternate sides along every twig, thicker toward the rim
  for (const tw of twigs) for (let i = 3; i < tw.pts.length; i += 3) {
    const [x, y] = tw.pts[i], [px, py] = tw.pts[i - 1];
    const a = Math.atan2(y - py, x - px), s = (i / 3) % 2 ? 1 : -1;
    const qx = Math.round(x - Math.sin(a) * s * 1.2), qy = Math.round(y + Math.cos(a) * s * 1.2);
    if (!(b.get(qx, qy) >>> 24)) b.set(qx, qy, at(rp, 6.4 + (i / tw.pts.length) + (s < 0 ? 0.6 : -0.4)));
  }
  for (const [x, y] of tips) b.set(x, y, rp[8]);
  // anastomoses: near twig tips fuse across
  for (let i = 0; i < tips.length; i++) for (let j = i + 1; j < tips.length; j++) {
    const [ax2, ay2] = tips[i], [bx, by] = tips[j], d = Math.hypot(ax2 - bx, ay2 - by);
    if (d > 2 && d < 4.5 && rng.chance(0.25)) b.line(Math.round(ax2), Math.round(ay2), Math.round(bx), Math.round(by), rp[5]);
  }
  // the holdfast: a spread foot crusted to the rock
  for (let i = -2; i <= 2; i++) b.set(ox + i, oy + (Math.abs(i) > 1 ? 0 : 0), at(rp, 2 + (i < 0 ? 1 : 0)));
  b.set(ox, oy - 1, rp[3]);
  return finish(b, ox, oy, o.water, o.hz, { outline: 0.45, lit: 0 });
}

// ------------------------------------------------------------------ black coral
/** Antipathes fiordensis: a dark skeleton tree, every branch furred with white polyps, bottlebrush-like */
export function blackCoral(seed: number, h: number, o: SeaO & { dir?: number } = {}): Sprite {
  const rng = new Rng(seed * 29 + 31);
  const dir = o.dir ?? -Math.PI / 2;
  const S = Math.ceil(h * 2.2) + 8;
  const b = new PixelBuffer(S, S);
  const ox = Math.round(S / 2 - Math.cos(dir) * h * 0.92), oy = Math.round(S / 2 - Math.sin(dir) * h * 0.92);
  const brs: { pts: P[]; depth: number }[] = [];
  const grow = (x: number, y: number, a: number, len: number, depth: number) => {
    const pts = path(x, y, a, len, rng.range(-0.4, 0.4), 0.1, seed + depth * 9 + Math.round(x * 3));
    brs.push({ pts, depth });
    if (depth >= 3) return;
    for (let i = 6; i < pts.length - 4; i += rng.int(5, 9)) {
      const [px, py] = pts[i], t = i / pts.length;
      grow(px, py, a + rng.sign() * rng.range(0.5, 0.95), len * (0.62 - t * 0.25), depth + 1);
    }
  };
  grow(ox, oy, dir + rng.range(-0.15, 0.15), h * 0.95, 0);
  // the skeleton (black-brown, showing at the trunk and between the polyps)
  for (const br of brs) tube(b, br.pts, t => (br.depth === 0 ? 1.4 - t * 0.6 : 0.55), BLACK, 1.6, { spread: 1, rim: false });
  // the polyps: little white pinnules standing off both sides of every fine branch, lit above
  for (const br of brs) {
    if (br.depth === 0 && br.pts.length > 10) continue;
    for (let i = 1; i < br.pts.length; i += 2) {
      const [x, y] = br.pts[i], [px, py] = br.pts[i - 1];
      const a = Math.atan2(y - py, x - px), t = i / br.pts.length;
      for (const s of [-1, 1]) {
        if (h01(i, s + br.depth * 7, seed + Math.round(x)) < 0.22) continue;
        const L = 1 + (h01(i, s, seed) < 0.25 && t < 0.6 ? 1 : 0);
        for (let k = 1; k <= L; k++) {
          const qx = Math.round(x - Math.sin(a) * s * k), qy = Math.round(y + Math.cos(a) * s * k);
          const up = -Math.cos(a) * s; // the side facing the surface
          if (!(b.get(qx, qy) >>> 24) || k === 1) b.set(qx, qy, at(POLYP_W, 3.8 + up * 1.4 + k * 0.4 + t * 0.6));
        }
      }
    }
  }
  return finish(b, ox, oy, o.water, o.hz, { outline: 0.6, lit: 0 });
}

// ------------------------------------------------------------------ cup corals
/** Monomyces rubrum: a cluster of solitary cups, each a flaring column, a dark mouth, knobbed tentacles */
export function cupCorals(seed: number, n: number, o: SeaO & { dir?: number } = {}): Sprite {
  const rng = new Rng(seed * 13 + 41);
  const W = n * 5 + 8, H = 12, base = H - 2;
  const b = new PixelBuffer(W, H);
  const cups: { x: number; h: number; w: number; lean: number }[] = [];
  for (let i = 0; i < n; i++) cups.push({ x: 4 + i * 5 + rng.range(-1, 1), h: rng.range(3.5, 6.5), w: rng.range(1.6, 2.4), lean: rng.range(-0.3, 0.3) });
  cups.sort((a, c) => c.h - a.h);
  for (const c of cups) {
    const mk = new Mask(W, H);
    const top = base - c.h, tx = c.x + c.lean * c.h;
    const k: P[] = [[c.x - c.w * 0.55, base + 0.5], [c.x - c.w * 0.7, base - c.h * 0.45], [tx - c.w, top + 0.6], [tx - c.w * 0.4, top - 0.2], [tx + c.w * 0.4, top - 0.2], [tx + c.w, top + 0.6], [c.x + c.w * 0.75, base - c.h * 0.45], [c.x + c.w * 0.55, base + 0.5]];
    mk.fill(spline(k, true, 0.3));
    // septa: faint vertical ridges down the column
    shadeForm(b, mk, { rp: CUP, base: 4.2, light: 2.4, round: 1.5, lip: 0.8, vert: 1.2, tex: x => ((x + Math.round(seed)) % 2 ? 0.35 : -0.35) });
    // the mouth seen a little from above: lit rim, dark gullet; tentacle knobs round it
    const my = Math.round(top), mx = Math.round(tx);
    for (let i = -1; i <= 1; i++) b.set(mx + i, my, i === 0 ? CUP[0] : CUP[1]);
    b.set(mx - 2, my, CUP[7]); b.set(mx + 2, my, CUP[5]);
    for (let i = -2; i <= 2; i++) if (h01(i, c.x, seed) < 0.75) b.set(mx + i, my - 1, at(CUP, i < 0 ? 8 : 7));
  }
  return finish(b, Math.round(W / 2), base, o.water, o.hz);
}

// ------------------------------------------------------------------ lace coral (bryozoan)
/** a mound of folded, brittle bryozoan plates: each a curving sheet seen at an angle, its upper lip lit,
 *  its face pierced by a staggered grid of fenestrae, its underside in shadow */
export function bryozoan(seed: number, w: number, h: number, o: SeaO = {}): Sprite {
  const rng = new Rng(seed * 59 + 23);
  const W = Math.round(w + 8), H = Math.round(h + 6), base = H - 2;
  const b = new PixelBuffer(W, H);
  // the plates: thin crinkled sheets, the inner ones standing higher (a mound), each a wavy lip with its
  // face below it (seen a little from above) and a dark gap under that
  const plates: { cx: number; top: number; hw: number; ph: number; fq: number; face: number; tone: number }[] = [];
  const n = Math.max(4, Math.round(w / 3.2));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const mound = Math.sin(Math.PI * u);
    plates.push({ cx: 4 + u * w + rng.range(-1.5, 1.5), top: base - h * (0.25 + 0.75 * mound) * rng.range(0.85, 1.05), hw: rng.range(3, 5.5), ph: rng.range(0, 6), fq: rng.range(0.5, 0.9), face: rng.range(2.5, 4.5), tone: rng.range(-0.6, 0.6) });
  }
  plates.sort((a2, c) => a2.top - c.top);
  for (const p of plates) {
    for (let x = Math.round(p.cx - p.hw); x <= p.cx + p.hw; x++) {
      const t = (x - p.cx) / p.hw;
      const lip = Math.round(p.top + Math.sin(x * p.fq + p.ph) * 1.3 + t * t * 2);
      const fh = Math.round(p.face * (1 - t * t * 0.5));
      for (let k = 0; k <= base - lip; k++) {
        const y = lip + k;
        let f: number;
        if (k === 0) f = 7.2 - t * 0.6;
        else if (k <= fh) f = 5 + p.tone - k * 0.35 - t * 0.5 + ((y % 2 === 0) && ((x + (y >> 1)) % 3 === 0) && k > 1 ? -2.4 : 0);
        else f = 1.4 - (k - fh) * 0.1;
        b.set(x, y, dt(LACE, f, x, y, 0.4));
      }
    }
  }
  return finish(b, Math.round(W / 2), base, o.water, o.hz);
}

// ------------------------------------------------------------------ encrusting sponge (sprite)
/** a lumpy encrusting sponge, its skin raised into chimneys each with a dark osculum and lit rim */
export function spongeCrust(seed: number, w: number, h: number, o: SeaO & { kind?: number } = {}): Sprite {
  const rng = new Rng(seed * 67 + 1);
  const rp = SPONGES[(o.kind ?? seed) % SPONGES.length];
  const W = Math.round(w + 6), H = Math.round(h + 8), base = H - 2;
  const b = new PixelBuffer(W, H);
  const mk = new Mask(W, H);
  const k: P[] = [[3, base + 0.6]];
  const m = Math.max(5, Math.round(w / 3));
  for (let j = 0; j <= m; j++) { const t = j / m; k.push([3 + t * w, base - h * (0.35 + 0.65 * Math.sin(Math.PI * t)) * (0.7 + 0.5 * noise1(t * 4 + seed, seed))]); }
  k.push([3 + w, base + 0.6]);
  mk.fill(spline(k, true, 0.4));
  // chimneys: short, slightly flaring towers off the crown
  const chim: P[] = [];
  for (let i = 0; i < Math.max(1, Math.round(w / 7)); i++) {
    const x = 3 + w * rng.range(0.15, 0.85);
    let y = base; while (y > 0 && mk.get(x, y - 1)) y--;
    const ch = rng.range(1, 2.2);
    for (let k2 = 0; k2 <= ch; k2++) for (let dx = -1; dx <= 1; dx++) mk.set(x + dx, y - k2);
    chim.push([Math.floor(x), Math.floor(y - ch)]);
  }
  shadeForm(b, mk, { rp, base: 4, light: 2.4, round: 2.5, lip: 1.3, vert: 0.8, tex: (x, y) => (h01(x, y, seed) < 0.1 ? -1 : 0) + (noise2(x * 0.3, y * 0.3, seed) > 0.68 ? 0.6 : 0) });
  for (const [x, y] of chim) { b.set(x, y, rp[0]); b.set(x - 1, y, at(rp, 6.5)); b.set(x + 1, y, rp[4]); b.set(x, y + 1, rp[2]); }
  return finish(b, Math.round(W / 2), base, o.water, o.hz);
}

// ------------------------------------------------------------------ the deep sponge garden
/** a deep sponge: 0 barrel (thick-walled, a gaping osculum), 1 glass vase (a pale lattice), 2 fan, 3 fingers */
export function deepSponge(seed: number, h: number, kind: number, o: SeaO = {}): Sprite {
  const rng = new Rng(seed * 97 + kind);
  const W = Math.round(h * 1.4 + 8), H = Math.round(h + 6), ax = Math.round(W / 2), base = H - 2;
  const b = new PixelBuffer(W, H);
  const mk = new Mask(W, H);
  const lean = rng.range(-0.15, 0.15);
  if (kind === 3) {
    // fingers: a clump of lumpy upright lobes
    const rp = SPONGES[(seed + 1) % SPONGES.length];
    const n = rng.int(3, 5);
    for (let i = 0; i < n; i++) {
      const x0 = ax + (i / (n - 1) - 0.5) * h * 0.6, L = h * rng.range(0.5, 1);
      const pts = path(x0, base, -Math.PI / 2 + (x0 - ax) * 0.04 + rng.range(-0.15, 0.15), L, rng.range(-0.3, 0.3), 0.1, seed + i);
      const r0 = rng.range(1.3, 2);
      mk.brush(pts, t => r0 * (1 - t * 0.2) * (1 + 0.15 * Math.sin(t * 9 + i)), i + 1);
    }
    for (let i = 1; i <= n; i++) shadeForm(b, mk, { rp, base: 4, light: 2.4, round: 2, lip: 1.2, vert: 1, id: i, tex: (x, y) => (h01(x, y, seed) < 0.12 ? -1 : 0) });
    return finish(b, ax, base, o.water, o.hz);
  }
  // the profile: a barrel bulges and turns its lip in, a glass vase waists and flares, a fan spreads wide
  const prof = (t: number) => kind === 0 ? 0.2 + 0.16 * Math.sin(Math.PI * Math.min(1, t * 1.05)) - 0.05 * Math.pow(t, 6) : kind === 1 ? 0.13 + 0.07 * Math.sin(Math.PI * t * 1.3) + 0.26 * Math.pow(t, 3) - 0.04 * Math.sin(Math.PI * t * 2.6) : 0.05 + 0.5 * Math.pow(Math.sin(Math.PI * 0.5 * Math.min(1, t * 1.35)), 0.8);
  const k: P[] = [];
  const m = 12;
  const wob = (j: number, s2: number) => 1 + (noise1(j * 0.7 + s2 * 9, seed) - 0.5) * (kind === 2 ? 0.35 : kind === 1 ? 0.4 : 0.22);
  for (let j = 0; j <= m; j++) { const t = j / m; k.push([ax + lean * t * h - h * prof(t) * wob(j, 1), base - t * h * (kind === 2 ? 0.82 : 1)]); }
  if (kind === 2) {
    // the fan's crown: a broad rounded edge in lobes
    const R = h * prof(1);
    for (let j = 1; j < 8; j++) { const th = Math.PI - (j / 8) * Math.PI; const rr = R * (1 + (noise1(j * 1.3, seed + 4) - 0.5) * 0.3); k.push([ax + lean * h + Math.cos(th) * rr, base - h * 0.82 - Math.sin(th) * rr * 0.42]); }
  }
  for (let j = m; j >= 0; j--) { const t = j / m; k.push([ax + lean * t * h + h * prof(t) * wob(j, 2), base - t * h * (kind === 2 ? 0.82 : 1)]); }
  mk.fill(spline(k, true, 0.4));
  const rp = kind === 1 ? GLASS : kind === 0 ? SPONGES[(seed + 2) % 4].map(c => mix(c, GLASS[3], 0.25)) : SPONGES[seed % 4];
  shadeForm(b, mk, {
    rp, base: kind === 1 ? 4.4 : 3.8, light: 2.2, round: kind === 2 ? 1.5 : 3, lip: 1.4, vert: 1,
    tex: (x, y) => kind === 1 ? ((x + y) % 3 === 0 || (x - y + 300) % 3 === 0 ? 0.9 : -0.5) : kind === 2 ? (Math.sin(Math.hypot(x - ax, (y - base) * 1.4) * 0.8) > 0.75 ? -0.9 : 0) + (h01(x, y, seed) < 0.06 ? -1 : 0) : (Math.sin((x - ax) * 1.1 + noise1(y * 0.2, seed) * 2) > 0.7 ? -0.9 : 0) + (h01(x, y, seed) < 0.08 ? -1.3 : 0),
  });
  if (kind !== 2) {
    // the open top: the dark inside of the cup over its lit lip
    const ty = base - h, hw = h * prof(1) * (kind === 0 ? 0.6 : 0.75), tx = ax + lean * h;
    for (let x = Math.round(tx - hw); x <= tx + hw; x++) { b.set(x, Math.round(ty) + 1, rp[0]); if (Math.abs(x - tx) < hw - 1) b.set(x, Math.round(ty) + 2, rp[1]); b.set(x, Math.round(ty), at(rp, 6.5 - (x - tx) * 0.2)); }
  }
  return finish(b, ax, base, o.water, o.hz);
}

// ------------------------------------------------------------------ warm-reef corals (the Glass Reef)
/** staghorn: thick branches forking upward, shaded tubes, corallite bumps, pale growing tips */
export function staghorn(seed: number, h: number, o: SeaO & { kind?: number } = {}): Sprite {
  const rng = new Rng(seed * 7 + 3);
  const rp = STAG[(o.kind ?? seed) % STAG.length];
  const W = Math.round(h * 1.4 + 10), H = Math.round(h + 6), ax = Math.round(W / 2), base = H - 2;
  const b = new PixelBuffer(W, H);
  const brs: { pts: P[]; r: number }[] = [];
  const grow = (x: number, y: number, a: number, len: number, r: number, depth: number) => {
    const pts = path(x, y, a, len, rng.range(-0.3, 0.3) - (a + Math.PI / 2) * 0.4, 0.06, seed + Math.round(x * 5 + y));
    brs.push({ pts, r });
    if (depth >= 3) return;
    for (let i = 8; i < pts.length - 6; i += rng.int(7, 12)) grow(pts[i][0], pts[i][1], a + rng.sign() * rng.range(0.4, 0.8), len * 0.6, r * 0.82, depth + 1);
  };
  const n = rng.int(3, 5);
  for (let i = 0; i < n; i++) grow(ax + rng.range(-3, 3), base, -Math.PI / 2 + (i / (n - 1) - 0.5) * 1.3, h * rng.range(0.6, 0.95), rng.range(1.5, 2), 0);
  for (const br of brs) tube(b, br.pts, t => br.r * (1 - t * 0.35), rp, 4.2, { spread: 2.2, texture: (x, y) => (h01(x, y, seed) < 0.15 ? 0.8 : 0) });
  for (const br of brs) { const [x, y] = br.pts[br.pts.length - 1]; b.set(x, y, rp[7]); b.set(x, y + 1, rp[6]); }
  return finish(b, ax, base, o.water, o.hz);
}

/** a table coral: a stalk, a broad plate seen a little from above (its rough top, a lit rim, a shadowed
 *  underside), tiny upturned branchlets along the rim; one or two tiers */
export function tableCoral(seed: number, w: number, o: SeaO = {}): Sprite {
  const rng = new Rng(seed * 11 + 5);
  const W = Math.round(w + 6), H = Math.round(w * 0.5 + 6), ax = Math.round(W / 2), base = H - 2;
  const b = new PixelBuffer(W, H);
  const stalkTop = base - w * 0.32;
  tube(b, [[ax, base], [ax + 0.5, stalkTop]], () => 2.2, TABLE, 3, {});
  const mk = new Mask(W, H);
  const k: P[] = [];
  const m = 12;
  for (let j = 0; j <= m; j++) { const t = j / m; k.push([3 + t * w, stalkTop - 2 - Math.sin(Math.PI * t) * 2.5 + (h01(j, 0, seed) - 0.5) * 1.5]); }
  for (let j = m; j >= 0; j--) { const t = j / m; k.push([3 + t * w + (t - 0.5) * -2, stalkTop + 1.5 + Math.sin(Math.PI * t) * 1.5]); }
  mk.fill(spline(k, true, 0.4));
  shadeForm(b, mk, { rp: TABLE, base: 4.4, light: 2.6, round: 2, lip: 1.8, vert: 2.4, tex: (x, y) => (h01(x, y, seed) < 0.22 ? 0.8 : 0) - ((x + y) % 4 === 0 ? 0.5 : 0) });
  // the upturned branchlets along the top and rim
  for (let x = 4; x < W - 4; x += 2) { let y = 0; while (y < H && !mk.get(x, y)) y++; if (y < H && rng.chance(0.7)) b.set(x, y - 1, at(TABLE, 6.5 + rng.range(0, 1.5))); }
  return finish(b, ax, base, o.water, o.hz);
}

/** a brain coral: an irregular dome (no circle), its surface meandering in ridges and grooves */
export function brainCoral(seed: number, w: number, o: SeaO = {}): Sprite {
  const h = w * 0.55;
  const W = Math.round(w + 6), H = Math.round(h + 5), ax = Math.round(W / 2), base = H - 2;
  const b = new PixelBuffer(W, H);
  const mk = new Mask(W, H);
  const k: P[] = [[3, base + 0.6]];
  const m = 10;
  for (let j = 0; j <= m; j++) { const t = j / m; k.push([3 + t * w, base - h * Math.pow(Math.sin(Math.PI * t), 0.7) * (0.88 + 0.24 * noise1(t * 3 + seed, seed + 1))]); }
  k.push([3 + w, base + 0.6]);
  mk.fill(spline(k, true, 0.4));
  shadeForm(b, mk, {
    rp: BRAIN, base: 4.2, light: 2.6, round: h * 0.6, lip: 1.2, vert: 1.2,
    tex: (x, y) => { const v = noise2(x * 0.22 + Math.sin(y * 0.4) * 0.8, y * 0.3, seed); const g = Math.abs(v - 0.5); return g < 0.05 ? -2 : g < 0.09 ? -0.8 : g > 0.2 ? 0.7 : 0; },
  });
  return finish(b, ax, base, o.water, o.hz);
}

/** a broken coral twig lying on the sand, bleached: a fork of shaded tube, a snapped stub, pink tips */
export function coralRubble(seed: number, o: SeaO = {}): Sprite {
  const rng = new Rng(seed * 17 + 3);
  const b = new PixelBuffer(18, 8);
  const pts = path(2, 5.5, -0.18 + rng.range(-0.08, 0.08), 13, 0.1, 0.04, seed);
  tube(b, pts, t => 1.25 - t * 0.35, STAG[0], 5.4, { spread: 1.6 });
  const m = pts[Math.floor(pts.length * 0.5)];
  tube(b, path(m[0], m[1], -1.1, 4, 0.2, 0, seed + 1), () => 0.8, STAG[0], 5.6, { spread: 1.4 });
  const tip = pts[pts.length - 1];
  b.set(Math.round(tip[0]), Math.round(tip[1]), hex('#f8a0c0'));
  return finish(b, 8, 7, o.water, o.hz);
}

// ------------------------------------------------------------------ whale fall
/**
 * A whale's bones on the deep floor, `len` px long: the skull's rostrum and a jaw, the spine as a run of
 * vertebrae (each a centrum with its spine up), ribs arching up in front of and behind it (some broken,
 * fallen), the whole skeleton furred in places with a white bacterial mat and the red plumes of bone
 * worms (Osedax).
 */
export function whaleFall(seed: number, len: number, o: SeaO = {}): Sprite {
  const rng = new Rng(seed * 101 + 7);
  const W = Math.round(len + 10), H = Math.round(len * 0.32 + 8), base = H - 2;
  const b = new PixelBuffer(W, H);
  const mk = new Mask(W, H);
  let id = 1;
  const bones: number[] = [];
  // the spine: a line of vertebrae along the floor, rising a little at the back
  const sp0 = 6 + len * 0.22, sp1 = 6 + len * 0.98;
  const spineY = (x: number) => base - 2 - Math.sin(clamp((x - sp0) / (sp1 - sp0)) * Math.PI) * 2;
  for (let x = sp0; x < sp1; x += rng.range(3.2, 4.2)) {
    const t = (x - sp0) / (sp1 - sp0), s = 1.6 - t * 0.8, y = spineY(x);
    const k: P[] = [[x - s, y + s * 0.8], [x - s * 1.1, y - s * 0.5], [x - 0.4, y - s - 2.4 * (1 - t)], [x + 0.6, y - s - 2.2 * (1 - t)], [x + s * 1.1, y - s * 0.4], [x + s, y + s * 0.8]];
    if (!rng.chance(0.12)) { mk.fill(spline(k, true, 0.3), id); bones.push(id++); }
  }
  // the ribs: arcs up from the spine, the far ones behind, broken ones lying flat
  const ribs: P[][] = [];
  for (let x = sp0 + 3; x < sp0 + (sp1 - sp0) * 0.55; x += rng.range(4, 6)) {
    const y = spineY(x), hgt = len * rng.range(0.16, 0.24), lean = rng.range(0.4, 0.8);
    if (rng.chance(0.3)) { ribs.push(path(x, base - 0.5, rng.chance(0.5) ? -0.08 : Math.PI + 0.08, hgt * 0.9, rng.range(-0.15, 0.15), 0.05, seed + Math.round(x))); continue; }
    const pts: P[] = [];
    for (let i = 0; i <= 18; i++) { const t = i / 18, th = t * Math.PI * 0.8; pts.push([x + lean * hgt * (1 - Math.cos(th)) * 0.75, y - hgt * Math.sin(th)]); }
    if (rng.chance(0.3)) pts.length = rng.int(7, 11);
    ribs.push(pts);
  }
  for (const r of ribs) { mk.brush(r, t => 1.25 - t * 0.4, id); bones.push(id++); }
  // the skull: a long flat rostrum ahead of the spine, and the lower jaw bowed beside it
  const sk: P[] = [[sp0 + 1, base + 0.6], [sp0 + 1, base - 5], [sp0 - 4, base - 6], [6 + len * 0.05, base - 3.4], [4, base - 1.4], [5, base + 0.6]];
  mk.fill(spline(sk, true, 0.4), id); bones.push(id++);
  const jaw: P[] = [];
  for (let i = 0; i <= 16; i++) { const t = i / 16; jaw.push([5 + t * len * 0.3, base - 0.5 - Math.sin(t * Math.PI) * 2.5]); }
  mk.brush(jaw, () => 0.9, id); bones.push(id++);
  for (const i of bones) shadeForm(b, mk, { rp: BONE, base: 4.4 + h01(i, 1, seed) * 0.8 - 0.4, light: 2.4, round: 1.4, lip: 1.5, vert: 0.5, id: i, tex: (x, y) => (h01(x, y, seed) < 0.12 ? -1.2 : 0) });
  // the mat and the bone worms
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!mk.get(x, y) || mk.get(x, y - 1)) continue;
    const n = noise1(x * 0.18, seed + 5);
    if (n > 0.62) b.set(x, y - 1, BONE[8]);
    else if (n < 0.25 && h01(x, y, seed + 9) < 0.45) { b.set(x, y - 1, CUP[5]); if (h01(x, 1, seed) < 0.5) b.set(x, y - 2, CUP[7]); }
  }
  return finish(b, Math.round(W / 2), base, o.water, o.hz);
}

// ------------------------------------------------------------------ baked into a floor / wall buffer
/** the pixel a painter may cover: opaque ground, in this region */
type Ok = (x: number, y: number) => boolean;
/**
 * Jewel anemones (Corynactis haddoni) carpeting a patch of rock: polyps packed on a jittered grid, one
 * clone colour per patch with its own lit disc and white-knobbed tentacle tips, the rock showing dark
 * between. Painted straight into `b` (buffer coords), only where `ok`.
 */
export function jewelCarpet(b: PixelBuffer, x0: number, y0: number, w: number, h: number, seed: number, ok: Ok, fade: (c: C) => C) {
  const rp = JEWEL[Math.floor(h01(seed, 3, 5) * JEWEL.length)];
  for (let gy = 0; gy < h; gy += 3) for (let gx = 0; gx < w; gx += 3) {
    const px = Math.round(x0 + gx + ((gy / 3) % 2) * 1.5 + h01(gx, gy, seed) * 1.2), py = Math.round(y0 + gy + h01(gy, gx, seed) * 1.2);
    // (the carpet's edge is ragged: an organic patch, not a box)
    const ex = (gx / w - 0.5) * 2, ey = (gy / h - 0.5) * 2;
    if (ex * ex + ey * ey > 0.75 + noise2(px * 0.2, py * 0.2, seed) * 0.6) continue;
    if (!ok(px, py) || !ok(px + 1, py)) continue;
    const big = h01(px, py, seed + 1) < 0.45;
    // tentacle knobs catch the light on top, the disc under them, a dark mouth on the big ones, shade under
    b.set(px, py - 1, fade(rp[4]));
    if (big) b.set(px + 1, py - 1, fade(rp[3]));
    b.set(px, py, fade(rp[3])); b.set(px + 1, py, fade(big ? rp[1] : rp[2]));
    if (big) b.set(px + 2, py, fade(rp[2]));
    if (ok(px, py + 1)) b.set(px, py + 1, fade(rp[1]));
    if (ok(px + 1, py + 1)) b.set(px + 1, py + 1, fade(rp[0]));
  }
}

/** yellow zoanthids matting a patch: short columns, each crowned with a ring of tentacles */
export function zoanthidMat(b: PixelBuffer, x0: number, y0: number, w: number, h: number, seed: number, ok: Ok, fade: (c: C) => C) {
  for (let gy = 0; gy < h; gy += 3) for (let gx = 0; gx < w; gx += 2) {
    if (h01(gx, gy, seed) < 0.25) continue;
    const ex = (gx / w - 0.5) * 2, ey = (gy / h - 0.5) * 2;
    if (ex * ex + ey * ey > 0.8 + noise2(gx * 0.2, gy * 0.2, seed) * 0.5) continue;
    const px = x0 + gx + ((gy / 3) % 2), py = y0 + gy;
    if (!ok(px, py)) continue;
    b.set(px, py, fade(ZOA[2])); b.set(px, py - 1, fade(ZOA[3]));
    b.set(px - 1, py - 2, fade(ZOA[5])); b.set(px, py - 2, fade(ZOA[1])); b.set(px + 1, py - 2, fade(ZOA[4]));
    if (h01(px, py, seed) < 0.5) b.set(px, py - 3, fade(ZOA[6]));
  }
}

/** a sponge's skin spreading over a patch of rock: lumpy, lit along its upper lumps, oscula as dark pits
 *  with a lit rim on little raised cones */
export function crustPatch(b: PixelBuffer, x0: number, y0: number, w: number, h: number, seed: number, ok: Ok, fade: (c: C) => C, kind = seed) {
  const rp = SPONGES[((kind % SPONGES.length) + SPONGES.length) % SPONGES.length];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = x0 + x, py = y0 + y;
    const ex = (x / w - 0.5) * 2, ey = (y / h - 0.5) * 2;
    const n = noise2(px * 0.25, py * 0.3, seed);
    if (ex * ex + ey * ey > 0.55 + n * 0.7 || !ok(px, py)) continue;
    // lumps: the noise's rises lit on top, its falls shaded
    const up = noise2(px * 0.25, (py - 1) * 0.3, seed);
    let f = 3.6 + (n - up) * 14 + (n > 0.6 ? 0.6 : 0) + (ey < -0.6 ? 0.8 : 0);
    if (!ok(px, py - 1) || !(b.get(px, py - 1) >>> 24)) f = 6;
    b.set(px, py, fade(dt(rp, f, px, py)));
  }
  // the oscula
  for (let i = 0; i < Math.max(1, Math.round(w * h / 60)); i++) {
    const px = Math.round(x0 + w * (0.2 + h01(i, 1, seed) * 0.6)), py = Math.round(y0 + h * (0.2 + h01(i, 2, seed) * 0.5));
    if (!ok(px, py) || !ok(px, py - 1)) continue;
    b.set(px, py, fade(rp[0])); b.set(px - 1, py, fade(rp[6])); b.set(px + 1, py, fade(rp[3])); b.set(px, py - 1, fade(rp[6])); b.set(px, py + 1, fade(rp[2]));
  }
}

/** turf: little algal strands (olive, or red) standing off a lit edge, up from (x, y) */
export function turfTuft(b: PixelBuffer, x: number, y: number, n: number, seed: number, fade: (c: C) => C, red = false) {
  const rp = red ? TURF_RED : TURF;
  for (let i = 0; i < n; i++) {
    const px = x + i, hh = 1 + Math.floor(h01(px, 5, seed) * 3.2);
    const lean = h01(px, 7, seed) < 0.5 ? 0 : 1;
    for (let k = 1; k <= hh; k++) b.set(px + (k > 2 ? lean : 0), y - k, fade(at(rp, rp.length - 1 - (hh - k) * 0.9 - (px % 2) * 0.6)));
  }
}
const TURF = ramp('#22300e', '#304014', '#44561a', '#5c7020', '#788c2c', '#94a63c');
const TURF_RED = ramp('#2e0e10', '#4a161a', '#6a2224', '#8c342e', '#ac4c3a');

