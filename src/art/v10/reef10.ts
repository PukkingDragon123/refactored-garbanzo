// V10 art: Glass Reef from below. Pale rippled sand with coral rubble, bommies (coral-crusted rock
// outcrops with a shady overhang), staghorn and table corals, brain-coral domes, sea fans,
// anemones and urchins, all a little blue with depth. Geometry lives here too (RF, groundReef).

import { PixelBuffer } from '../pixel';
import { C, hex, mix, shade } from '../color';
import { bayer, clamp, hash2, noise1, noise2 } from '../../core/math';
import * as SEA from '../v12/sea';

export const RF = { W: 1900, FLOOR: 300, BOT: 420, SURF: -40 };
/** the bommies: [x centre, half-width, height] */
export const BOMMIES: [number, number, number][] = [[420, 70, 70], [980, 96, 96], [1520, 80, 60]];
export function groundReef(x: number): number {
  let y = RF.FLOOR + Math.sin(x * 0.006) * 8 + Math.sin(x * 0.031) * 2;
  for (const [cx, hw, h] of BOMMIES) {
    const u = (x - cx) / hw;
    if (Math.abs(u) < 1) y = Math.min(y, RF.FLOOR + 4 - h * Math.sqrt(1 - u * u) * (0.85 + noise1(x / 9, cx) * 0.15));
  }
  return y;
}

const SAND = ['#8a9a98', '#a2b2ac', '#bac8be', '#d2dccc'].map(h => hex(h));
const ROCK = ['#3a4a52', '#4a5c64', '#5c7076', '#70868a'].map(h => hex(h));
const pick = (r: C[], f: number) => r[clamp(Math.floor(f), 0, r.length - 1)];
const deep = (c: C, k: number) => mix(c, hex('#2a5a7a'), k);

export interface RChunk { x0: number; y0: number; buf: PixelBuffer }
export function paintReefFloor(x0: number, w: number): RChunk {
  let top = 1e9;
  for (let x = x0; x < x0 + w; x++) top = Math.min(top, groundReef(x));
  const y0 = Math.floor(top) - 2, h = RF.BOT - y0;
  const b = new PixelBuffer(w, h);
  for (let x = x0; x < x0 + w; x++) {
    const gy = groundReef(x);
    const onRock = BOMMIES.some(([cx, hw]) => Math.abs(x - cx) < hw);
    for (let y = Math.max(y0, Math.floor(gy)); y < RF.BOT; y++) {
      const d = y - gy;
      let c: C;
      const rockHere = onRock && y < RF.FLOOR + 6;
      if (rockHere) {
        // coral-crusted rock: purple and orange encrusting patches on grey-blue stone
        c = pick(ROCK, 1.6 + noise2(x / 5, y / 4, 3) * 1.6 + (bayer(x, y) - 0.5) * 0.6);
        const n = noise2(x / 7, y / 6, 4);
        if (n > 0.66) c = mix(hex('#9a5a8a'), hex('#c87aa8'), noise1(x / 2 + y, 5));
        else if (n < 0.24) c = mix(hex('#c8783a'), hex('#e8a050'), noise1(x / 2 - y, 6));
        if (d < 2) c = shade(c, 0.15);
      } else {
        // sand ripples, rubble, the odd shell
        const rip = Math.sin(x * 0.35 + noise1(x / 30, 7) * 4 + y * 0.2) * 0.5;
        c = pick(SAND, 1.6 + rip + (bayer(x, y) - 0.5) * 0.7 - Math.min(1.2, d * 0.012));
        const g = hash2(x, y, 8);
        if (g < 0.01) c = hex('#e8e0d8');
        else if (g < 0.03) c = pick(ROCK, 2);
        if (d < 1.2) c = SAND[3];
      }
      b.set(x - x0, y - y0, deep(c, clamp(0.15 + d * 0.004)));
    }
  }
  return { x0, y0, buf: b };
}

export interface RSpr { buf: PixelBuffer; ax: number; ay: number }
export type CoralKind = 'staghorn' | 'table' | 'brain' | 'fan' | 'anemone' | 'urchin' | 'rubble';
/** the Glass Reef's corals, grown by the sea kit's painters (src/art/v12/sea): branching staghorn, a
 *  table on its stalk, a meandering brain dome, a purple gorgonian, an anemone, an urchin, rubble */
export function coralSprite(kind: CoralKind, seed: number): RSpr {
  const o = { water: REEF_WATER, hz: 0.12 };
  if (kind === 'staghorn') return SEA.staghorn(seed, 30, { ...o, kind: seed % 2 });
  if (kind === 'table') return SEA.tableCoral(seed, 46, o);
  if (kind === 'brain') return SEA.brainCoral(seed, 28, o);
  if (kind === 'fan') return SEA.gorgonian(seed, 20, 2, -Math.PI / 2, o);
  if (kind === 'anemone') return SEA.anemone(seed, 0, 1.4, 1, o)[0];
  if (kind === 'urchin') return SEA.kinaFrames(seed, 1, o)[0];
  return SEA.coralRubble(seed, o);
}
const REEF_WATER = hex('#2a5a7a');

/** the depth gradient behind everything */
export function paintDeepBg(w: number, h: number): PixelBuffer {
  const b = new PixelBuffer(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b.set(x, y, mix(hex('#6ac0d8'), hex('#0e3650'), clamp(y / (h * 0.9) + (bayer(x, y) - 0.5) * 0.04)));
  return b;
}
/** far bommies as soft silhouettes */
export function paintFarReef(w: number, h: number, seed: number, fill = 0): PixelBuffer {
  // (`fill` rows of the reef's body carry on under the silhouette, so a band seen from high up never
  //  shows its bottom edge)
  const b = new PixelBuffer(w, h + fill);
  for (let x = 0; x < w; x++) {
    const t = h - 10 - Math.max(0, noise1(x / 60, seed) - 0.35) * h * 1.3 - noise1(x / 9, seed + 1) * 4;
    for (let y = Math.max(0, Math.floor(t)); y < h + fill; y++) b.set(x, y, mix(hex('#2a6a86'), hex('#1c4e68'), clamp((y - t) / 40)));
  }
  return b;
}
