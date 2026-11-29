// V12 the sea kit, the living props: each a handful of frames baked once, played back by the cheap
// drawables in ./live.ts.
//
//   anemone      a column (pedal disc, waist, flaring capitulum) and a crown of tapering tentacles that
//                sway with the surge; the closing frames pull the crown in to a puckered knob.
//                Kinds: 0 red (Isactinia), 1 cream white-striped (Actinothoe), 2 olive-gold (Anthopleura)
//   tubeWorm     a fan worm (Sabellidae): a muddy parchment tube and a banded feather crown that sways,
//                then snaps down into the tube
//   kinaFrames   Evechinus chloroticus: a low test bristling with spines that slowly swivel, the odd
//                scrap of drift weed held on top
//   seaCucumber  Australostichopus mollis: a soft, warty brown body that crawls by stretching and bunching
//   nudibranch   0 clown (Ceratosoma amoenum), 1 Tambja verconis, 2 Jason mira (an aeolid with cerata)
//   hermitCrab   Pagurus novaezelandiae in a turban shell: walking frames, and hidden in the shell
//   brittleStar  Ophionereis fasciata on the floor: a small disc and five long banded arms rowing

import { PixelBuffer } from '../../pixel';
import { hex, mix } from '../../color';
import { Rng } from '../../../core/math';
import { Mask, P, SeaO, Sprite, at, dt, finish, h01, ramp, shadeForm, spline } from './kit';

const fin = (b: PixelBuffer, ax: number, ay: number, o: SeaO) => finish(b, ax, ay, o.water, o.hz, { trim: false });

// ------------------------------------------------------------------ anemone
const ANEM = [
  { col: ramp('#2a0610', '#4a0c1c', '#6e142a', '#94223a', '#b8344a', '#d4505e', '#e87a80', '#f6aaa8'), ten: ramp('#4a0c1c', '#7a1830', '#b02c48', '#d8506a', '#f08a98', '#fcc4c8'), tip: '#ffe4e4' },
  { col: ramp('#2a2a24', '#424038', '#5e5a50', '#7c786a', '#9c9686', '#bab4a4', '#d6d0c2', '#ece8dc'), ten: ramp('#5a5246', '#8a8070', '#b4ac9a', '#d4cebe', '#ece8dc', '#fffcf4'), tip: '#ffb070' },
  { col: ramp('#141e0c', '#223014', '#34461c', '#4a5e26', '#627832', '#7c9240', '#98aa54', '#b8c47a'), ten: ramp('#2a3a14', '#46601e', '#6a842c', '#94a840', '#c0c660', '#e8e4a0'), tip: '#f4e070' },
];
/**
 * An anemone's frames: `n` sway frames fully open, then 3 closing (the last closed). Seen from the side,
 * a little from above: the column, the oral disc as a lens over it, tentacles round its rim (the back
 * row darker, behind the disc; the front row over it).
 */
export function anemone(seed: number, kind = 0, size = 1, n = 6, o: SeaO = {}): Sprite[] {
  const rng = new Rng(seed * 31 + kind);
  const K = ANEM[kind % ANEM.length];
  const colH = Math.round((6 + rng.range(0, 2)) * size), colW = (3.4 + rng.range(0, 0.8)) * size;
  const nT = Math.round((16 + rng.int(0, 6)) * Math.min(1.3, size));
  const tl = (6 + rng.range(0, 2)) * size;
  const W = Math.ceil(colW * 2 + tl * 2.4 + 8), H = Math.ceil(colH + tl * 1.4 + 6), ax = Math.round(W / 2), base = H - 2;
  const tens = Array.from({ length: nT }, (_, i) => ({ a: (i / nT) * Math.PI * 2, len: tl * rng.range(0.75, 1.1), ph: rng.range(0, 6), w: rng.range(0.9, 1.3) }));
  const frame = (open: number, sway: number): Sprite => {
    const b = new PixelBuffer(W, H);
    const mk = new Mask(W, H);
    // the column: wide pedal disc, a waist, the capitulum flaring under the disc (closed: a squat dome)
    const ch = colH * (0.62 + 0.38 * open), top = base - ch;
    const cw = colW * (1.05 - 0.15 * open);
    const k: P[] = [[ax - cw * 1.1, base + 0.6], [ax - cw * 0.92, base - ch * 0.35], [ax - cw * (0.82 + 0.2 * open), top + 1 + (1 - open) * 1.5], [ax - cw * 0.5 * (1 - open * 0.3), top - (1 - open) * 1.2], [ax + cw * 0.5 * (1 - open * 0.3), top - (1 - open) * 1.2], [ax + cw * (0.82 + 0.2 * open), top + 1 + (1 - open) * 1.5], [ax + cw * 0.92, base - ch * 0.35], [ax + cw * 1.1, base + 0.6]];
    mk.fill(spline(k, true, 0.3));
    const stripe = kind === 1;
    shadeForm(b, mk, { rp: K.col, base: 4, light: 2.4, round: cw * 0.7, lip: 1, vert: 1, tex: (x, y) => (stripe && (x - ax + 40) % 3 === 0 ? 1.2 : 0) + (kind !== 1 && h01(x, y, seed) < 0.1 ? 0.9 : 0) + ((y - top) % 3 === 1 && kind === 2 ? -0.4 : 0) });
    if (open < 0.15) {
      // closed: the puckered top, folds converging
      b.set(ax, Math.round(top - 0.5), K.col[1]); b.set(ax - 1, Math.round(top), K.col[2]); b.set(ax + 1, Math.round(top), K.col[2]);
      return fin(b, ax, base, o);
    }
    const dy = top, rx = cw * (0.9 + 0.35 * open), ry = Math.max(1, rx * 0.32);
    const lean = Math.sin(sway) * 0.35;
    const ten = (t: typeof tens[0], front: boolean) => {
      const ca = Math.cos(t.a), sa = Math.sin(t.a);
      const x0 = ax + ca * rx * 0.9, y0 = dy + sa * ry * 0.9;
      // up and out from the rim, the outer ones arching over; each waves on its own phase with the sway
      let a = -Math.PI / 2 + ca * (0.5 + 0.9 * open) + lean + Math.sin(sway * 1.3 + t.ph) * 0.18;
      const L = t.len * (0.35 + 0.65 * open);
      let x = x0, y = y0;
      for (let s = 0; s < L; s += 0.5) {
        const u = s / L;
        const tone = (front ? 2.6 : 1.3) + u * 2.2 - (front ? 0 : 0.6) + (ca < 0 ? 0.4 : -0.2);
        const px = Math.round(x), py = Math.round(y);
        b.set(px, py, dt(K.ten, tone, px, py, 0.4));
        if (u < 0.35 * t.w && front) b.set(px + (ca > 0 ? 1 : -1), py, at(K.ten, tone - 1));
        x += Math.cos(a) * 0.5; y += Math.sin(a) * 0.5;
        a += ca * 0.035 * (0.6 + open) + 0.012;
      }
      b.set(Math.round(x), Math.round(y), mix(at(K.ten, 5), hex(K.tip), 0.6));
    };
    for (const t of tens) if (Math.sin(t.a) < 0) ten(t, false);
    // the oral disc: a lens, its centre the dark mouth, a pale rim
    for (let x = Math.floor(ax - rx); x <= ax + rx; x++) {
      const u = (x - ax) / rx, hh = Math.sqrt(Math.max(0, 1 - u * u)) * ry;
      for (let y = Math.round(dy - hh); y <= Math.round(dy + hh); y++) b.set(x, y, Math.abs(u) < 0.22 && Math.abs(y - dy) < 1 ? K.col[1] : at(K.col, 5.5 - (y - dy + hh) * 0.6 - u * 0.4));
    }
    for (const t of tens) if (Math.sin(t.a) >= 0) ten(t, true);
    return fin(b, ax, base, o);
  };
  const out: Sprite[] = [];
  for (let i = 0; i < n; i++) out.push(frame(1, (i / n) * Math.PI * 2));
  for (const op of [0.6, 0.3, 0]) out.push(frame(op, 0));
  return out;
}

// ------------------------------------------------------------------ fan worm
const TUBE = ramp('#241c14', '#382c20', '#4e4030', '#665642', '#806e56', '#9a886e');
const CROWN = [ramp('#4a1a06', '#82300e', '#c0541c', '#ea8a3c', '#f8c082', '#fff0dc'), ramp('#2a1240', '#4c226c', '#7a3e9e', '#a66cc8', '#d2a8e8', '#f8eefc'), ramp('#3a2a14', '#5e4826', '#8a6e40', '#b8986a', '#dccaa4', '#fbf6e8')];
/** a fan worm's frames: `n` open sway frames, then 3 snapping shut into the tube (the last: tube only) */
export function tubeWorm(seed: number, h: number, kind = 0, n = 4, o: SeaO = {}): Sprite[] {
  const rng = new Rng(seed * 47 + kind);
  const rp = CROWN[kind % CROWN.length];
  const fr = Math.max(5, h * rng.range(0.7, 0.9));
  const W = Math.ceil(fr * 2.4 + 6), H = Math.ceil(h + fr + 5), ax = Math.round(W / 2), base = H - 2;
  const tubeLean = rng.range(-0.15, 0.15);
  const nR = rng.int(9, 13);
  const frame = (open: number, sway: number): Sprite => {
    const b = new PixelBuffer(W, H);
    // the tube: a muddy parchment cylinder, sediment grains stuck to it
    let tx = ax, ty = base;
    for (let k = 0; k < h; k++) {
      tx = ax + tubeLean * k + Math.sin(k * 0.25 + seed) * 0.3; ty = base - k;
      const g = h01(k, 1, seed) < 0.2 ? -1 : h01(k, 2, seed) < 0.15 ? 1 : 0;
      b.set(Math.round(tx) - 1, ty, at(TUBE, 4 + g)); b.set(Math.round(tx), ty, at(TUBE, 3 + g)); b.set(Math.round(tx) + 1, ty, at(TUBE, 1.4));
    }
    b.set(Math.round(tx), ty - 1, TUBE[0]);
    if (open <= 0) return fin(b, ax, base, o);
    // the crown: radioles spreading from the tube's mouth in a funnel, banded, curling at the tips
    const lean = Math.sin(sway) * 0.25;
    for (let i = 0; i < nR; i++) {
      const u = i / (nR - 1) - 0.5;
      let a = -Math.PI / 2 + u * 2.2 * open + lean + Math.sin(sway * 1.5 + i) * 0.06;
      const L = fr * (0.4 + 0.6 * open) * (1 - Math.abs(u) * 0.25);
      let x = tx, y = ty - 1;
      const back = i % 2 === 1;
      for (let s = 0; s < L; s += 0.5) {
        const t = s / L;
        const band = Math.floor(s * 0.9) % 3 === 0;
        const px = Math.round(x), py = Math.round(y);
        b.set(px, py, at(rp, (band ? 4.6 : 2.4) + (back ? -1 : 0) + t * 0.6));
        x += Math.cos(a) * 0.5; y += Math.sin(a) * 0.5;
        a += u * 0.06 * open;
      }
      b.set(Math.round(x), Math.round(y), rp[5]);
    }
    return fin(b, ax, base, o);
  };
  const out: Sprite[] = [];
  for (let i = 0; i < n; i++) out.push(frame(1, (i / n) * Math.PI * 2));
  for (const op of [0.55, 0.2, 0]) out.push(frame(op, 0));
  return out;
}

// ------------------------------------------------------------------ kina
const KTEST = ramp('#0e0a12', '#1a1222', '#281c32', '#382844', '#4a3656', '#5e486a', '#76607e');
const KSPINE = ramp('#0c100a', '#162014', '#22301c', '#344428', '#4c5a34', '#6c7848', '#909c68');
/** a kina's frames: the test (a low dome drawn through its landmarks), spines swivelling in a slow wave */
export function kinaFrames(seed: number, n = 3, o: SeaO = {}): Sprite[] {
  const rng = new Rng(seed * 31 + 1);
  const W = 23, H = 15, cx = 11, base = H - 2;
  const rx = rng.range(3.2, 3.9), ry = rng.range(2.6, 3.2);
  const spines = Array.from({ length: 22 }, (_, i) => ({ a: Math.PI * 1.04 + (i / 21) * Math.PI * 0.92 + rng.range(-0.06, 0.06), len: rng.range(4.2, 6.2), front: i % 2 === 0, ph: rng.range(0, 6) }));
  const drift = rng.chance(0.4);
  const frame = (ph: number) => {
    const b = new PixelBuffer(W, H);
    const spine = (s: typeof spines[0], tone: number) => {
      const a = s.a + Math.sin(ph + s.ph) * 0.12;
      const x0 = cx + 0.5 + Math.cos(s.a) * rx * 0.85, y0 = base + 0.3 + Math.sin(s.a) * ry * 0.85;
      for (let t = 0; t <= s.len; t += 0.5) {
        const x = Math.round(x0 + Math.cos(a) * t), y = Math.round(y0 + Math.sin(a) * t);
        b.set(x, y, at(KSPINE, tone + t * 0.45 + (t > s.len - 1.2 ? 1.2 : 0) + (Math.cos(a) < 0 ? 0.6 : -0.3)));
      }
    };
    for (const s of spines) if (!s.front) spine(s, 1.4);
    const mk = new Mask(W, H);
    const k: P[] = [[cx - rx, base + 0.6], [cx - rx * 0.95, base - ry * 0.5], [cx - rx * 0.5, base - ry * 0.98], [cx + 0.5, base - ry * 1.05], [cx + rx * 0.6, base - ry * 0.92], [cx + rx, base - ry * 0.4], [cx + rx + 0.5, base + 0.6]];
    mk.fill(spline(k, true, 0.3));
    // the test between the spines: the ambulacral rows of tube feet showing as fine dots
    shadeForm(b, mk, { rp: KTEST, base: 3.2, light: 2.4, round: 2.5, lip: 0.8, tex: (x, y) => ((x * 2 + y) % 4 === 0 ? 0.8 : 0) });
    for (const s of spines) if (s.front) spine(s, 2.8);
    if (drift) { b.set(cx - 1, base - Math.round(ry) - 1, hex('#8a6e27')); b.set(cx, base - Math.round(ry) - 1, hex('#b39634')); b.set(cx + 1, base - Math.round(ry) - 2, hex('#9a8029')); }
    return fin(b, cx, base, o);
  };
  return Array.from({ length: n }, (_, i) => frame((i / n) * Math.PI * 2));
}

// ------------------------------------------------------------------ sea cucumber
const CUKE = ramp('#140c06', '#22160c', '#342212', '#48321a', '#5e4424', '#765830', '#8e6e40', '#a88a58');
/** a sea cucumber's crawl: 4 frames from stretched long to bunched up (facing right) */
export function seaCucumber(seed: number, len = 18, o: SeaO = {}): Sprite[] {
  const W = Math.ceil(len * 1.25 + 6), H = 10, base = H - 2;
  const frame = (k: number) => {
    // k 0 stretched .. 1 bunched: shorter, taller
    const L = len * (1.12 - 0.24 * k), hh = 3.4 + 1.6 * k;
    const x0 = 3, b = new PixelBuffer(W, H), mk = new Mask(W, H);
    const kn: P[] = [[x0, base + 0.6], [x0 - 0.5, base - hh * 0.5], [x0 + L * 0.15, base - hh * 0.95], [x0 + L * 0.45, base - hh * (1.02 - 0.15 * k)], [x0 + L * 0.72, base - hh * 0.9], [x0 + L * 0.95, base - hh * 0.55], [x0 + L + 0.8, base - 0.4], [x0 + L, base + 0.6]];
    mk.fill(spline(kn, true, 0.3));
    // soft mottled skin, its papillae lit on top
    shadeForm(b, mk, { rp: CUKE, base: 3.6, light: 2.2, round: 2.4, lip: 0.6, vert: 1, tex: (x, y) => (h01(x >> 1, y, seed) < 0.25 ? -0.8 : 0) });
    for (let x = x0 + 1; x < x0 + L; x += 2) {
      let y = 0; while (y < H && !mk.get(x, y)) y++;
      if (y < H && h01(x, 3, seed) < 0.7) { b.set(x, y - 1, CUKE[6]); if (h01(x, 4, seed) < 0.3) b.set(x, y - 2, CUKE[7]); }
    }
    // the sole (pale tube feet) and the feeding tentacles dabbing the sand at the front
    for (let x = x0 + 1; x < x0 + L; x++) if (mk.get(x, base)) b.set(x, base, CUKE[5]);
    const fx = Math.round(x0 + L + 1);
    b.set(fx, base, CUKE[2]); b.set(fx + 1, base - (k > 0.5 ? 1 : 0), CUKE[4]); b.set(fx, base - 1, CUKE[3]);
    return fin(b, Math.round(x0 + len * 0.5), base, o);
  };
  return [0, 0.35, 0.75, 1].map(frame);
}

// ------------------------------------------------------------------ nudibranchs
/** a nudibranch's glide: 2 frames (rhinophores and gills nod), facing right */
export function nudibranch(kind: number, o: SeaO = {}): Sprite[] {
  const W = 16, H = 9, base = H - 2;
  const pal = kind === 0
    ? { body: ramp('#5a2a34', '#946070', '#c896a2', '#ecd0d4', '#fff6f4'), spot: hex('#e84a20'), gill: hex('#f07a3a'), rhino: hex('#e8501e') }
    : kind === 1
      ? { body: ramp('#06202a', '#0c3a4a', '#16586a', '#24788a', '#3c9aa8'), spot: hex('#f4d23a'), gill: hex('#2a8a9a'), rhino: hex('#0c3040') }
      : { body: ramp('#4a4e56', '#7a7e88', '#a8acb4', '#d4d6dc', '#f8f8fa'), spot: hex('#7a5ad8'), gill: hex('#e89a3a'), rhino: hex('#e0d8ea') };
  const frame = (f: number) => {
    const b = new PixelBuffer(W, H), mk = new Mask(W, H);
    const L = 11 + f * 0.6, hh = kind === 2 ? 2.2 : 3;
    const kn: P[] = [[1, base + 0.6], [2, base - hh * 0.6], [L * 0.4, base - hh], [L * 0.8, base - hh * 0.85], [L + 1, base - hh * 0.3], [L + 1.5, base + 0.6]];
    mk.fill(spline(kn, true, 0.3));
    shadeForm(b, mk, { rp: pal.body, base: 2.6, light: 1.8, round: 1.5, lip: 1, tex: (x, y) => (kind === 1 && y === base - 2 ? 99 : 0) });
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!mk.get(x, y)) continue;
      if (kind === 1 && (y === base - 2 || y === base) && x > 2 && x < L) b.set(x, y, pal.spot);
      if (kind === 0 && h01(x, y, 7) < 0.14) b.set(x, y, pal.spot);
      if (kind === 2 && x % 2 === 0 && y === base - 1) b.set(x, y, pal.spot);
    }
    // the rhinophores at the head, nodding, and the gills / cerata on the back
    const rx = Math.round(L - 1);
    b.set(rx, base - Math.round(hh) - 1, pal.rhino); b.set(rx + f, base - Math.round(hh) - 2, pal.rhino);
    if (kind === 2) for (let x = 3; x < L - 2; x += 2) { b.set(x, base - 3, pal.gill); b.set(x + (f ? 1 : 0), base - 4, mix(pal.gill, hex('#ffffff'), 0.4)); }
    else { const gx = 3; b.set(gx, base - Math.round(hh) - 1, pal.gill); b.set(gx - 1 + f, base - Math.round(hh) - 2, pal.gill); b.set(gx + 1, base - Math.round(hh) - 2 + f, pal.gill); if (kind === 0) b.set(gx - 1, base - 1, pal.rhino); }
    return fin(b, 8, base, o);
  };
  return [frame(0), frame(1)];
}

// ------------------------------------------------------------------ hermit crab
const SHELL = ramp('#2a2018', '#46362a', '#665040', '#86705a', '#a69076', '#c4b096', '#e0d0ba');
const CRAB = ramp('#3a0a06', '#64160c', '#902818', '#ba4024', '#dc6a3c', '#f0a070');
/** a hermit crab facing right: 3 walking frames, then 1 hidden in its shell */
export function hermitCrab(seed: number, o: SeaO = {}): Sprite[] {
  const W = 16, H = 11, base = H - 2;
  const frame = (step: number, hide: boolean) => {
    const b = new PixelBuffer(W, H), mk = new Mask(W, H);
    // the turban shell: a whorled cone drawn through its landmarks, the aperture to the right
    const kn: P[] = [[2, base + 0.3], [1.5, base - 3], [4, base - 6.5], [6.5, base - 7.5], [8.5, base - 5.5], [9.5, base - 2.5], [9, base + 0.3]];
    mk.fill(spline(kn, true, 0.3));
    shadeForm(b, mk, { rp: SHELL, base: 3.6, light: 2.4, round: 2.5, lip: 1.2, tex: (x, y) => (Math.sin((x + y * 1.4) * 0.9) > 0.6 ? -0.9 : 0) + (h01(x, y, seed) < 0.1 ? 0.8 : 0) });
    b.set(8, base - 2, SHELL[0]); b.set(8, base - 1, SHELL[0]); b.set(9, base - 1, SHELL[1]);
    if (hide) { b.set(9, base - 2, CRAB[2]); b.set(9, base - 1, CRAB[4]); return fin(b, 6, base, o); }
    // the crab: the big claw, the eyestalks, the walking legs (each two segments, banded)
    b.set(10, base - 2, CRAB[3]); b.set(11, base - 2, CRAB[4]); b.set(11, base - 3, CRAB[5]); b.set(12, base - 2, CRAB[3]); b.set(12, base - 1, CRAB[2]);
    b.set(10, base - 3, CRAB[2]); b.set(10, base - 4, CRAB[1]); b.set(11, base - 5 + (step === 1 ? 1 : 0), CRAB[0]);
    for (let l = 0; l < 2; l++) {
      const s = (step + l) % 3;
      const kx = 10 + l * 2, fy = base;
      b.set(kx, base - 1, CRAB[3 - l]); b.set(kx + 1, base - 1 - (s === 1 ? 1 : 0), CRAB[4]); b.set(kx + 1 + (s === 2 ? 1 : 0), fy, CRAB[2]);
    }
    return fin(b, 6, base, o);
  };
  return [frame(0, false), frame(1, false), frame(2, false), frame(0, true)];
}

// ------------------------------------------------------------------ brittle star
const BRIT = ramp('#1a1010', '#36201e', '#563630', '#7a5246', '#9c705e', '#c09882', '#e0c4ae');
/** a brittle star lying on the floor (seen from a low angle): 4 frames of its arms rowing */
export function brittleStar(seed: number, o: SeaO = {}): Sprite[] {
  const rng = new Rng(seed * 23 + 9);
  const W = 26, H = 9, cx = 13, cy = 5;
  const arms = Array.from({ length: 5 }, (_, i) => ({ a: (i / 5) * Math.PI * 2 + rng.range(-0.2, 0.2), len: rng.range(9, 12), ph: i * 1.3 }));
  const frame = (ph: number) => {
    const b = new PixelBuffer(W, H);
    // the far arms first, the near (lower) ones over them
    const order = arms.slice().sort((a, c) => Math.sin(a.a) - Math.sin(c.a));
    for (const arm of order) {
      let a = arm.a, x = cx + 0.5, y = cy + 0.5;
      const curl = Math.sin(ph + arm.ph) * 0.7;
      for (let s = 0; s < arm.len; s += 0.5) {
        const t = s / arm.len;
        // banded: light and dark rings along the arm
        const band = Math.floor(s * 0.8) % 2;
        const px = Math.round(x), py = Math.round(y);
        b.set(px, py, at(BRIT, (band ? 5 : 2.6) - t * 0.8 + (Math.sin(arm.a) > 0 ? 0.4 : -0.4)));
        x += Math.cos(a) * 0.5; y += Math.sin(a) * 0.5 * 0.38;
        a += curl * 0.05 * (0.4 + t);
      }
    }
    // the disc: a small lumpy pentagon, lit on top
    const disc: [number, number, number][] = [[0, -1, 5.5], [-1, 0, 4.4], [0, 0, 4], [1, 0, 3.4], [-1, 1, 2.6], [0, 1, 2.2], [1, 1, 1.6], [2, 0, 2.6], [-2, 0, 3]];
    for (const [dx, dy, f] of disc) b.set(cx + dx, cy + dy, at(BRIT, f));
    return fin(b, cx, cy + 2, o);
  };
  return Array.from({ length: 4 }, (_, i) => frame((i / 4) * Math.PI * 2));
}

