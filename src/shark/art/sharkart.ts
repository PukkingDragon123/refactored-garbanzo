// Mangō: the player's species, an egg-laying reef shark (invented), painted with the dive's fish kit
// (src/art/v12/dive/fishkit.ts): one body contour through the snout, nape, dorsal origin, peduncle and
// belly landmarks, fins as membranes with their own radials, a hinged jaw with a row of teeth, a cat's
// slit-pupilled eye, five gill slits.
//
// The design: a slender catshark build that fills out into a heavy-headed hunter. Slate-teal above,
// cream below, dark saddles across the back edged darker still, pale freckles, and the species' mark:
// an ember-orange trailing edge on the first dorsal. The life shows on the body:
//   0 pup       big head and eye, short fat body, bold saddles right down the flanks, the yolk scar
//   1 juvenile  saddles still bold, the body lengthening
//   2 sub-adult the saddles breaking into rings, the first scars
//   3 adult     full girth, a heavy head, the saddles only dark rims now, a bite scar over the gills
//   4 old       faded and grey, scarred all over, a notch torn from the dorsal, a clouded eye ring
// The sister is the same species in rust and sand with a white-tipped dorsal; grown up she carries the
// scar of the nursery fight across her eye. The mate is paler, with gold freckles.

import { hex, mix } from '../../art/color';
import type { C } from '../../art/color';
import { pal, tone, body, fin, blob, fan, pose, smooth, segDist, hash } from '../../art/v12/dive/fishkit';
import type { FishArt, Pt, Part, Ramp } from '../../art/v12/dive/fishkit';

export type Kin = 'mango' | 'sister' | 'mate';
export interface SharkLook { stage: number; kin: Kin; len?: number }

const grey = (r: Ramp, k: number): Ramp => r.map(c => mix(c, hex('#5a5e5c'), k));

function ramps(l: SharkLook) {
  let back: Ramp, side: Ramp, belly: Ramp, finM: Ramp, finD: Ramp, saddle: Ramp;
  if (l.kin === 'sister') {
    back = pal('#170f0a', '#25180f', '#352416', '#48321e', '#5e4428', '#775a36');
    side = pal('#33251a', '#463424', '#5c4630', '#755c40', '#8f7552', '#ab926a');
    belly = pal('#8c8678', '#ada594', '#c8bfaa', '#ddd4bc', '#ece4cc', '#f8f2de');
    finM = pal('#140d08', '#20150d', '#2e1f14', '#3f2c1c', '#533b26', '#6b4e33');
    finD = pal('#0b0705', '#120c08', '#1b120c', '#251a11', '#302216', '#3d2c1c');
    saddle = pal('#0e0806', '#1a100a', '#26180e', '#332214');
  } else if (l.kin === 'mate') {
    back = pal('#101618', '#1a2426', '#253336', '#334448', '#43575a', '#566c6e');
    side = pal('#2c3a3a', '#3a4c4a', '#4c605c', '#617670', '#788e86', '#93a89e');
    belly = pal('#8e908a', '#b0b0a4', '#cbc9b8', '#e0dcc8', '#eee9d6', '#faf6e8');
    finM = pal('#10181a', '#1a2426', '#253234', '#324244', '#425456', '#56686a');
    finD = pal('#090e10', '#0f1517', '#161e20', '#1e282a', '#273234', '#303e40');
    saddle = pal('#0a1012', '#121a1c', '#1a2426', '#223032');
  } else {
    back = pal('#0b1216', '#121d24', '#1a2a33', '#243843', '#2f4955', '#3f5d6a');
    side = pal('#1f2f37', '#2a3f49', '#38535d', '#486972', '#5b7f86', '#73989c');
    belly = pal('#868880', '#a7a698', '#c4c0ad', '#dad4c0', '#eae4d0', '#f7f3e2');
    finM = pal('#0d151a', '#162128', '#1f2e37', '#2a3c46', '#374c57', '#48606a');
    finD = pal('#070c0f', '#0d1316', '#131b20', '#1a242a', '#212d34', '#2a3840');
    saddle = pal('#060b0e', '#0c1418', '#121d23', '#18262d');
  }
  if (l.stage >= 4) {
    back = grey(back, 0.34); side = grey(side, 0.4); finM = grey(finM, 0.3); finD = grey(finD, 0.25); saddle = grey(saddle, 0.3); belly = grey(belly, 0.18);
  }
  return { back, side, belly, finM, finD, saddle };
}

const EMBER = pal('#4a1608', '#7a240c', '#ad3c14', '#d85e22', '#f2863a', '#ffb466');
const SCAR = pal('#5c5648', '#7e7664', '#a49a86', '#c6bca6', '#e0d8c2', '#f4eedc');
const MOUTH = pal('#160507', '#2a0a0e', '#441216', '#621c22', '#862c30', '#ac4444');

/** the shape for a life stage: girth (y scale), head size, eye size */
function build(stage: number) {
  return [
    { g: 1.36, head: 1.18, eye: 1.7, fin: 1.2 },
    { g: 1.22, head: 1.1, eye: 1.3, fin: 1.05 },
    { g: 1.14, head: 1.04, eye: 1.1, fin: 1.15 },
    { g: 1.22, head: 1.08, eye: 1.0, fin: 1.25 },
    { g: 1.18, head: 1.07, eye: 0.98, fin: 1.2 },
  ][Math.max(0, Math.min(4, stage))];
}

export function sharkArt(l: SharkLook): FishArt {
  const { back, side, belly, finM, finD, saddle } = ramps(l);
  const B0 = build(l.stage);
  const st = l.stage, kin = l.kin;
  const ink = kin === 'sister' ? hex('#0b0705') : hex('#05090b');
  // the head reaches further back on a pup (a bigger head), the body is fuller
  const hk = B0.head, g = B0.g;
  const ys = (p: Pt[]): Pt[] => p.map(([x, y]) => [x, y * g * (x > 0.78 ? 1 + (hk - 1) * smooth(0.78, 0.9, x) : 1)]);
  const top = ys([[0.235, -0.024], [0.3, -0.031], [0.38, -0.043], [0.46, -0.056], [0.54, -0.067], [0.62, -0.074], [0.7, -0.076], [0.77, -0.073], [0.83, -0.066], [0.88, -0.056], [0.92, -0.045], [0.952, -0.033], [0.975, -0.021], [0.991, -0.009], [1.0, 0.004]]);
  const bot = ys([[0.235, 0.017], [0.3, 0.023], [0.38, 0.035], [0.46, 0.049], [0.54, 0.06], [0.62, 0.066], [0.7, 0.066], [0.77, 0.062], [0.83, 0.056], [0.87, 0.051], [0.905, 0.046], [0.935, 0.039], [0.962, 0.029], [0.984, 0.016], [1.0, 0.007]]);
  // five gill slits, shortening backward
  const SL: [number, number][] = [[0.842, 0.03], [0.83, 0.033], [0.818, 0.034], [0.806, 0.033], [0.794, 0.03]].map(([x, h]) => [x, h * g] as [number, number]);
  const slitX = (k: number, y: number) => SL[k][0] - Math.pow((y - 0.012 * g) / SL[k][1], 2) * 0.006;
  // saddles: across the back from the nape to the tail (centre, half-width)
  const SAD: [number, number][] = (st < 2 ? [] as [number, number][] : [[0.875, 0.018]] as [number, number][]).concat([ [0.765, 0.026], [0.655, 0.028], [0.548, 0.027], [0.448, 0.025], [0.36, 0.022], [0.285, 0.019], [0.225, 0.016]]);
  const fk = B0.fin;
  const parts: Part[] = [];
  const pivot: Pt = [0.77, 0.05 * g];
  const pecPts: Pt[] = ([[0.792, 0.04], [0.783, 0.07], [0.766, 0.098], [0.742, 0.124], [0.712, 0.146], [0.684, 0.158], [0.668, 0.16], [0.672, 0.15], [0.688, 0.13], [0.706, 0.104], [0.72, 0.082], [0.73, 0.066]] as Pt[]).map(([x, y]) => [x, pivot[1] + (y - 0.05) * fk * (st === 0 ? 0.85 : 1)] as Pt);
  // the far pectoral, behind the body (turns)
  parts.push(fin({
    ...fan([0.77, 0.04 * g], [0.736, 0.052 * g], pecPts.slice(2, 9).map(([x, y]) => [x + 0.012, y - 0.006] as Pt), 6),
    ramp: finD, z: 2, t: 2.2, grad: 0.6, alpha: 255, rayK: 0.25, ink: true,
    move: () => ({ cx: pivot[0], cy: pivot[1], a: -(pose().pec2 ?? pose().pec ?? 0) + 0.1, dy: -0.004 }),
    when: () => !!pose().far,
  }));
  // the tail: long and low, the upper lobe with its terminal lobe, a small lower lobe
  const tu = fk * 1.05;
  parts.push(fin({
    pts: ([[0.26, -0.03], [0.2, -0.04], [0.14, -0.054], [0.085, -0.07], [0.042, -0.084], [0.012, -0.094], [-0.004, -0.09], [0.004, -0.076], [0.024, -0.066], [0.03, -0.05], [0.05, -0.04], [0.08, -0.026], [0.11, -0.008], [0.124, 0.012], [0.11, 0.03], [0.094, 0.054], [0.106, 0.058], [0.14, 0.042], [0.19, 0.028], [0.23, 0.02], [0.26, 0.018]] as Pt[]).map(([x, y]) => [x, y * tu * g] as Pt),
    rays: ([[[0.25, -0.026], [0.01, -0.088]], [[0.24, -0.018], [0.04, -0.06]], [[0.23, -0.008], [0.1, -0.012]], [[0.23, 0.006], [0.115, 0.02]], [[0.23, 0.014], [0.1, 0.052]]] as [Pt, Pt][]).map(([a, b]) => [[a[0], a[1] * tu * g], [b[0], b[1] * tu * g]] as [Pt, Pt]),
    ramp: finM, z: 4, t: 2.4, grad: 0.9, alpha: 255, rayK: 0.3, ink: false,
    mark: (p, f) => {
      // the terminal lobe and the lower lobe's tip dusky; the trailing edge freckled
      if (p.x < 0.04 && f.a > 0.6) return tone(finD, f.t - 0.5);
      if (p.y > 0.035 * g && f.a > 0.75) return tone(finD, f.t - 0.4);
      // a saddle band runs on across the tail's upper lobe (bold on the young)
      if (st < 3 && Math.abs(p.x - 0.14) < 0.016 && p.y < -0.02) return tone(saddle, 2);
      return null;
    },
  }));
  // second dorsal and anal: small, set far back
  parts.push(fin({ pts: ([[0.405, -0.044], [0.392, -0.066], [0.376, -0.078], [0.364, -0.076], [0.362, -0.064], [0.35, -0.046], [0.342, -0.04], [0.37, -0.038]] as Pt[]).map(([x, y]) => [x, -0.04 * g + (y + 0.04) * fk] as Pt), rays: [[[0.39, -0.044 * g], [0.37, -0.074]]], ramp: finM, z: 4, t: 2.4, alpha: 255, rayK: 0.3, ink: true }));
  parts.push(fin({ pts: ([[0.37, 0.03], [0.356, 0.048], [0.342, 0.058], [0.332, 0.057], [0.33, 0.046], [0.318, 0.033], [0.31, 0.029], [0.34, 0.027]] as Pt[]).map(([x, y]) => [x, y * g] as Pt), rays: [[[0.35, 0.032 * g], [0.338, 0.055 * g]]], ramp: finM, z: 4, t: 2.6, alpha: 255, rayK: 0.3 }));
  // pelvic fins (the claspers trail under a grown male)
  parts.push(fin({ pts: ([[0.5, 0.054], [0.482, 0.074], [0.46, 0.088], [0.442, 0.09], [0.444, 0.08], [0.45, 0.068], [0.44, 0.056], [0.47, 0.052]] as Pt[]).map(([x, y]) => [x, y * g] as Pt), rays: [[[0.48, 0.056 * g], [0.45, 0.088 * g]]], ramp: finM, z: 4, t: 2.6, alpha: 255, rayK: 0.3 }));
  if (kin === 'mango' && st >= 3) parts.push(fin({ pts: [[0.47, 0.06 * g], [0.43, 0.074 * g], [0.4, 0.08 * g], [0.398, 0.075 * g], [0.43, 0.064 * g], [0.452, 0.058 * g]], rays: [], ramp: finM, z: 3.5, t: 2.2, alpha: 255, rayK: 0 }));
  // the first dorsal: falcate, the ember trailing edge; the old one's torn notch
  const dk = fk * (st === 0 ? 0.95 : 1);
  const D = (x: number, y: number): Pt => [x, -0.07 * g + (y + 0.07) * dk];
  parts.push(fin({
    pts: [D(0.66, -0.072), D(0.648, -0.1), D(0.632, -0.128), D(0.612, -0.152), D(0.594, -0.168), D(0.582, -0.174), D(0.577, -0.168), D(0.578, -0.152), D(0.582, -0.138), D(0.574, -0.126), D(0.57, -0.108), D(0.562, -0.09), D(0.548, -0.076), D(0.532, -0.07), D(0.56, -0.066), D(0.62, -0.068)],
    rays: [[D(0.645, -0.074), D(0.592, -0.166)], [D(0.62, -0.074), D(0.58, -0.16)], [D(0.595, -0.074), D(0.572, -0.122)], [D(0.572, -0.074), D(0.558, -0.088)]],
    ramp: finM, z: 4, t: 2.2, grad: 0.8, alpha: 255, rayK: 0.32, ink: true,
    mark: (p, f) => {
      const yy = (p.y + 0.07 * g) / dk;
      // the old one's notch, torn out of the trailing edge
      if (st >= 4 && p.x < 0.585 && yy < -0.1 && yy > -0.13) return 0;
      // white tip on the sister's dorsal
      if (kin === 'sister' && yy < -0.15 && f.a > 0.7) return tone(belly, 4);
      // the ember edge: the trailing margin glows orange (brightest on the young)
      if (f.a > 0.5 && p.x < 0.605 && yy < -0.085) return tone(EMBER, (st >= 4 ? 1.4 : 2.6) + f.a * 1.8);
      if (f.s < 0.12 && f.a > 0.2 && f.d < 1.1) return tone(finM, f.t + 1.1);
      if (st < 2 && Math.abs(p.x - 0.6) < 0.014) return tone(saddle, 2);
      return null;
    },
  }));
  // the mouth: hinged at its corner, the upper jaw under the snout
  const HX = 0.868, HY = 0.054 * g, UA = Math.atan2(0.03 * g - HY, 0.955 - HX), JL = 0.094;
  parts.push({
    z: 9, ink: true, bounds: [[HX, HY - 0.04], [HX + JL, HY + 0.06]],
    when: () => (pose().gape ?? 0) > 0.04,
    hit(x, y) {
      const dx = x - HX, dy = y - HY, r = Math.hypot(dx, dy);
      if (r > JL || dx < -0.004) return false;
      const a = Math.atan2(dy, dx);
      return a >= UA - 0.02 && a <= UA + (pose().gape ?? 0) * 0.66;
    },
    paint(p) {
      const dx = p.x - HX, dy = p.y - HY, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      const dpx = (a - UA) * r * p.S;
      if (r > 0.018 && r < JL - 0.004 && dpx < 2.4) {
        const k = ((r * p.S) / 2.2) % 1;
        if (dpx < 2.4 - Math.abs(k - 0.5) * 4.4) return dpx < 0.8 ? hex('#cdc4ac') : hex('#f6f1e2');
      }
      return tone(MOUTH, 1.2 + (1 - r / JL) * 1.4 - (a - UA) * 2);
    },
  });
  parts.push(blob({
    pts: [[0.866, 0.052 * g], [0.898, 0.046 * g], [0.926, 0.039 * g], [0.95, 0.032 * g], [0.958, 0.035 * g], [0.95, 0.045 * g], [0.928, 0.054 * g], [0.9, 0.061 * g], [0.876, 0.064 * g], [0.86, 0.061 * g]],
    ramp: belly, z: 11, t: 3.2, dome: 0.9, ink: true,
    move: () => { const gp = pose().gape ?? 0; return gp > 0 ? { cx: HX, cy: HY, a: gp * 0.66 } : null; },
    mark: (p, t) => {
      const gp = pose().gape ?? 0;
      const dTop = (p.y - (HY + (p.x - HX) * Math.tan(UA))) * p.S;
      if (gp > 0.06 && p.x > 0.878 && dTop < 2.1 && dTop > -1) {
        const k = ((p.x * p.S) / 2.1 + 0.5) % 1;
        if (dTop < 2.1 - Math.abs(k - 0.5) * 4.2) return hex('#f0ead8');
      }
      return tone(belly, t - (p.y < 0.04 * g ? 0.8 : 0));
    },
  }));
  // scars: pale healed strokes (more with age); the sister's across her eye once she is grown
  const scars: [Pt, Pt][] = [];
  if (st >= 2) scars.push([[0.94, -0.028 * g], [0.962, -0.012 * g]]);
  if (st >= 3) scars.push([[0.69, -0.05 * g], [0.73, -0.02 * g]], [[0.7, -0.054 * g], [0.742, -0.026 * g]]);
  if (st >= 4) scars.push([[0.5, -0.04 * g], [0.56, 0.0]], [[0.86, -0.05 * g], [0.88, -0.016 * g]], [[0.33, -0.024 * g], [0.36, 0.0]]);
  if (kin === 'sister' && st >= 3) scars.push([[0.9, -0.058 * g], [0.93, -0.004 * g]]);
  const spec = (x: number, y: number, k: number) => hash(Math.floor(x * 260), Math.floor(y * 260) + k * 7);
  parts.push(body({
    top, bot, back, side, belly, zb: 0.44, zl: 0.64, light: 1.05, spec: 0.7, headRound: 0.8, z: 10,
    lat: [0.36, 0.44, 0.04],
    mark: (p, b) => {
      const S = p.S;
      // gill slits: a dark cleft, the flap's lit back edge behind it
      for (let k = 0; k < SL.length; k++) {
        const hy = SL[k][1];
        if (Math.abs(p.y - 0.012 * g) > hy) continue;
        const d = (p.x - slitX(k, p.y)) * S;
        if (d > -0.45 && d < 0.5) return tone(back, Math.abs(p.y - 0.012 * g) > hy * 0.75 ? 2 : 1);
        if (d >= 0.5 && d < 1.3) return tone(b.ramp, b.t + 0.7);
      }
      // the nostril
      if (Math.hypot((p.x - 0.968) * 0.6, p.y - 0.012 * g) * S < 0.75) return tone(back, 0);
      // scars
      for (const [a, c] of scars) {
        const [d, s] = segDist(p.x, p.y, a, c);
        if (s > 0 && s < 1 && d * S < 0.6) return tone(SCAR, st >= 4 ? 2.4 : 1.8);
        if (s > 0 && s < 1 && d * S < 1.3 && p.y > a[1] + (c[1] - a[1]) * s) return tone(b.ramp, b.t - 0.7);
      }
      // the pup's yolk scar: a pale crease on the belly between the pectorals
      if (st === 0 && b.zone === 2 && Math.abs(p.x - 0.7) < 0.012 && b.v > 0.8) return tone(EMBER, 4);
      // saddles: across the back; bold and reaching the flank on the young, rings on the grown
      if (b.zone < 2) {
        const reach = st === 0 ? 0.6 : st === 1 ? 0.58 : st === 2 ? 0.52 : 0.44;
        for (const [cx, hw0] of SAD) {
          const hw = hw0 * (1 - b.v * 0.45);
          const dx = Math.abs(p.x - cx + Math.sin(p.y * 90 + cx * 40) * 0.003);
          if (dx > hw || b.v > reach) continue;
          const rim = dx > hw - 1.15 / S || b.v > reach - 0.9 / Math.max(4, b.Hpx);
          if (st >= 3) return rim ? tone(saddle, 1 + b.t * 0.3) : null;
          if (st === 2 || st === 0) return rim ? tone(saddle, 0.8 + b.t * 0.3) : tone(b.ramp, b.t - 1.1);
          return rim ? tone(saddle, 0.6 + b.t * 0.25) : tone(saddle, 1.8 + b.t * 0.35);
        }
      }
      // freckles: pale specks between the saddles (gold on the mate)
      if (b.zone < 2 && S > 30 && b.v > 0.1 && b.v < 0.62 && p.x < 0.9) {
        const h = spec(p.x, p.y, st);
        const fr = st === 0 ? 0.03 : 0.045;
        if (h < fr) return kin === 'mate' ? tone(EMBER, 4.6) : tone(b.ramp, b.t + 1.6);
      }
      // the white belly pushes a pale tongue forward along the flank
      const tongueV = 0.64 - 0.08 * smooth(0.4, 0.5, b.u) * (1 - smooth(0.56, 0.66, b.u)) + Math.sin(p.x * 60) * 0.01;
      if (b.zone === 1 && b.v > tongueV) return tone(belly, b.t - 0.4);
      if (b.zone === 2 && p.x > 0.85 && b.v < 0.72) return tone(side, b.t + 0.4);
      return null;
    },
  }));
  // the near pectoral
  parts.push(fin({
    ...fan([0.783, 0.036 * g], [0.74, 0.05 * g], pecPts.slice(1, 11), 7),
    pts: pecPts,
    ramp: finM, z: 14, t: 2.4, grad: 0.7, alpha: 255, rayK: 0.3, ink: true,
    move: () => ({ cx: pivot[0], cy: pivot[1], a: -(pose().pec ?? 0) }),
    mark: (p, f) => {
      if (f.a > 0.8 && p.x < 0.69) return tone(finD, f.t - 0.5);
      if (f.s < 0.15 && f.a > 0.12) return tone(finM, f.t + 1);
      return null;
    },
  }));
  const iris: C = l.kin === 'sister' ? hex('#c8b048') : l.kin === 'mate' ? hex('#b8d070') : st >= 4 ? hex('#a8a28a') : hex('#e09038');
  return {
    x0: 0, x1: 1, ink, parts, sweepX: 0.6, sweepA: 0.9, head: [0.97, 0.01],
    eye: { x: 0.912, y: -0.022 * g, r: Math.max(0.0125 * B0.eye, l.len ? 1.25 / l.len : 0), iris, ring: st >= 4 ? hex('#8a8a82') : hex('#3a2410'), pupil: hex('#030405'), slit: true, pupilR: 0.36 },
  };
}

// ------------------------------------------------------------------ the orca (the escape set piece)
export function orcaArt(): FishArt {
  const black = pal('#040506', '#08090b', '#0e1013', '#15181c', '#1e2328', '#2a3138');
  const white = pal('#8c949a', '#acb4b8', '#c8ced0', '#dde2e2', '#eef2f0', '#fbfdfc');
  const ink = hex('#020203');
  const parts: Part[] = [];
  // flukes, seen edge-on from the side: a thin blade
  parts.push(fin({ pts: [[0.16, -0.02], [0.08, -0.03], [0.02, -0.036], [-0.01, -0.03], [0.0, -0.012], [0.02, 0.0], [0.0, 0.014], [-0.01, 0.03], [0.02, 0.034], [0.08, 0.026], [0.16, 0.016]], rays: [], ramp: black, z: 4, t: 2.2, alpha: 255, rayK: 0 }));
  // the tall dorsal
  parts.push(fin({ pts: [[0.6, -0.11], [0.585, -0.17], [0.57, -0.24], [0.555, -0.3], [0.548, -0.32], [0.54, -0.3], [0.53, -0.24], [0.515, -0.17], [0.49, -0.12], [0.47, -0.1], [0.55, -0.1]], rays: [], ramp: black, z: 4, t: 2.4, grad: 0.6, alpha: 255, rayK: 0, ink: true }));
  const top: Pt[] = [[0.16, -0.022], [0.24, -0.034], [0.34, -0.058], [0.44, -0.085], [0.54, -0.104], [0.64, -0.11], [0.74, -0.104], [0.82, -0.09], [0.88, -0.072], [0.93, -0.05], [0.965, -0.03], [0.99, -0.01], [1.0, 0.01]];
  const bot: Pt[] = [[0.16, 0.016], [0.24, 0.03], [0.34, 0.054], [0.44, 0.08], [0.54, 0.098], [0.64, 0.104], [0.74, 0.1], [0.82, 0.09], [0.88, 0.076], [0.93, 0.06], [0.965, 0.044], [0.99, 0.028], [1.0, 0.012]];
  parts.push(body({
    top, bot, back: black, side: black, belly: white, zb: 0.5, zl: 0.72, light: 0.9, spec: 1, headRound: 1, z: 10,
    mark: (p, b) => {
      // the eye patch: a white teardrop above and behind the eye
      const ex = (p.x - 0.86) / 0.05, ey = (p.y + 0.03) / 0.018;
      if (ex * ex + ey * ey < 1 && ex > -0.9) return tone(white, 3 + b.lam * 1.5);
      // the saddle: a grey patch behind the dorsal
      if (b.v < 0.22 && p.x > 0.42 && p.x < 0.54) return tone(black, b.t + 1.4);
      // the white flank sweep up toward the tail
      if (p.x > 0.28 && p.x < 0.46 && b.v > 0.58 - (0.46 - p.x) * 1.6) return tone(white, b.t + 0.6);
      if (b.zone === 2 && p.x > 0.6) return tone(white, b.t);
      if (b.zone === 2) return tone(black, b.t - 1);
      return null;
    },
  }));
  parts.push(fin({ ...fan([0.79, 0.07], [0.75, 0.08], [[0.76, 0.12], [0.72, 0.15], [0.69, 0.16], [0.7, 0.13], [0.72, 0.1]], 4), ramp: black, z: 14, t: 2.3, grad: 0.5, alpha: 255, rayK: 0, ink: true, move: () => ({ cx: 0.77, cy: 0.07, a: -(pose().pec ?? 0) }) }));
  return { x0: 0, x1: 1, ink, parts, sweepX: 0.5, sweepA: 0.55, head: [0.99, 0.01], eye: { x: 0.9, y: -0.012, r: 0.008, iris: hex('#1a1a1a'), ring: hex('#000000'), pupil: hex('#000000') } };
}
