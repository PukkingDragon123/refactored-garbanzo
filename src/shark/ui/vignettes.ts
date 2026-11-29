// Mangō: the skill tree's dioramas. Each skill has a 64 x 40 scene painted live every frame with the
// game's own art (the shark's posed sprites, the island's fish, the hand-placed crab, the serpent
// painter's snakes): water graded by its depth, a floor of sand or rock, kelp blades on the surge, and
// the ability being done, looping: the dash zipping through a school, the death roll spinning a fish,
// the breach out through the surface, the electro pulse finding a dab under the sand.

import { PixelBuffer } from '../../art/pixel';
import { hex, rgba, mix } from '../../art/color';
import type { C } from '../../art/color';
import { bayer, hash2 } from '../../core/math';
import { fishSide } from '../../art/v9/fish';
import * as PR from '../../art/v12/dive/props';
import { sharkSprites } from '../shark';
import { gridBuf, CRAB } from '../art/hand';
import { SerpentPainter, makeSpine } from '../../art/serpent';
import { KRAIT, MORAY } from '../art/snakes';
import type { PoseKey } from '../art/frames';

export const VW_ = 64, VH_ = 40;
type Bg = 'kelp' | 'reef' | 'deep' | 'dark' | 'blue' | 'surface';
const WATER: Record<Bg, [C, C]> = {
  kelp: [hex('#5e9a7c'), hex('#1a3a34')], reef: [hex('#4e9aa4'), hex('#14384a')], deep: [hex('#24526a'), hex('#06141e')],
  dark: [hex('#0e1a26'), hex('#020408')], blue: [hex('#3a7ab0'), hex('#0a2244')], surface: [hex('#6ab8c4'), hex('#1a4a5e')],
};
const SAND = [hex('#4a4430'), hex('#6e6648'), hex('#948b64'), hex('#b2a87e')];
const ROCK = [hex('#1c1a16'), hex('#302b25'), hex('#4e463b'), hex('#746857')];
const KELP = [hex('#2a2a10'), hex('#4c4a18'), hex('#7a7024'), hex('#a89434')];

function bg(b: PixelBuffer, kind: Bg, t: number, floor: 'sand' | 'rock' | null = 'sand', kelp = 2) {
  const [top, bot] = WATER[kind];
  for (let y = 0; y < VH_; y++) {
    const k = y / VH_;
    for (let x = 0; x < VW_; x++) {
      const q = Math.floor(k * 6 + bayer(x, y)) / 6;
      b.data[y * VW_ + x] = mix(top, bot, q);
    }
  }
  // light rays from the top (dithered), not in the dark
  if (kind !== 'dark' && kind !== 'deep') for (let y = 0; y < 26; y++) for (let x = 0; x < VW_; x++) {
    const u = x + y * 0.3 - t * 2;
    if (Math.sin(u * 0.25) > 0.86 && (1 - y / 26) > bayer(x, y) * 1.3) b.data[y * VW_ + x] = mix(b.data[y * VW_ + x], hex('#f4fff0'), 0.22);
  }
  // kelp blades on the surge
  for (let i = 0; i < kelp; i++) {
    const kx = 6 + i * 44 + (i % 2) * 7;
    for (let y = VH_ - 1; y > 4; y--) {
      const u = (VH_ - y) / VH_;
      const x = Math.round(kx + Math.sin(t * 1.4 + y * 0.12 + i) * u * 3);
      b.set(x, y, KELP[1]);
      if ((y + i) % 6 === 0) { b.set(x + 1, y, KELP[2]); b.set(x + 2, y - 1, KELP[2]); b.set(x + 3, y - 1, KELP[3]); }
      if ((y + i) % 6 === 3) { b.set(x - 1, y, KELP[1]); b.set(x - 2, y - 1, KELP[2]); }
    }
  }
  if (floor) {
    const R = floor === 'sand' ? SAND : ROCK;
    for (let x = 0; x < VW_; x++) {
      const fy = 35 + Math.round(Math.sin(x * 0.21) * 1 + Math.sin(x * 0.07 + 1) * 1.5);
      for (let y = fy; y < VH_; y++) b.set(x, y, R[Math.max(0, Math.min(3, 3 - (y - fy) + (hash2(x, y, 3) > 0.8 ? -1 : 0)))]);
    }
  }
}
function put(b: PixelBuffer, s: PixelBuffer, cx: number, cy: number, flip = false, flipY = false) {
  const x0 = Math.round(cx - s.w / 2), y0 = Math.round(cy - s.h / 2);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const c = s.data[(flipY ? s.h - 1 - y : y) * s.w + (flip ? s.w - 1 - x : x)];
    if (c >>> 24 > 127) b.set(x0 + x, y0 + y, c);
  }
}
const SH = () => sharkSprites('mango', 2, 30);
const shark = (b: PixelBuffer, x: number, y: number, face: number, k: Partial<PoseKey> & { phase: number }, flipY = false) =>
  put(b, SH().buf({ pitch: 0, gape: 0, ...k }), x, y, face < 0, flipY);
const fish = (id: string, len: number, sw: number) => fishSide(id, len, { swing: sw });
const px = (b: PixelBuffer, x: number, y: number, c: C) => b.set(Math.round(x), Math.round(y), c);
const BLOOD = [hex('#5a0a0e'), hex('#8a1418'), hex('#b82a26')];
const WHITE = hex('#f4f8f0');
function blood(b: PixelBuffer, x: number, y: number, k: number, seed: number) {
  for (let i = 0; i < 10; i++) {
    const a = hash2(i, seed, 1) * 6.28, d = k * (2 + hash2(i, seed, 2) * 6);
    px(b, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, BLOOD[i % 3]);
  }
}
const fr = (t: number, n = 8) => ((Math.floor(t * 10) % n) + n) % n;
let spCache: { k: SerpentPainter; m: SerpentPainter } | null = null;
function snakeInto(b: PixelBuffer, which: 'k' | 'm', pts: [number, number][], jaw = 0) {
  if (!spCache) spCache = { k: new SerpentPainter({ ...KRAIT, length: 60, radius: 2.4 }), m: new SerpentPainter({ ...MORAY, length: 70, radius: 4, headLen: 10, dorsalFin: { ...MORAY.dorsalFin!, h: 3 } }) };
  const tmp = new PixelBuffer(VW_, VH_);
  spCache[which].paint(tmp, { pts, facing: pts[0][0] > pts[2][0] ? 1 : -1, jaw, tongue: 0, legPhase: 0, legLift: 0, grounded: false, groundY: () => 1e9, flatten: 0 }, 0, 0, 0);
  put(b, tmp, VW_ / 2, VH_ / 2);
}

/** paint skill id's diorama at time t (seconds) */
export function vignette(id: string, t: number, b: PixelBuffer) {
  const c = t % 3, u = c / 3;
  switch (id) {
    case 'bite': {
      bg(b, 'kelp', t);
      const fx = 46 + Math.sin(t * 3) * 1;
      const sx = 8 + u * 34;
      const gape = u > 0.55 && u < 0.72 ? 2 : u > 0.45 && u < 0.8 ? 1 : 0;
      if (u < 0.68) put(b, fish('snoutbass', 12, Math.sin(t * 8) * 0.5), fx, 20);
      else blood(b, fx, 20, (u - 0.68) * 4, 1);
      shark(b, sx, 21, 1, { phase: fr(t), gape });
      break;
    }
    case 'frenzy': {
      bg(b, 'kelp', t);
      for (let i = 0; i < 3; i++) { const fx = 16 + i * 18, gone = u * 3 > i + 0.7; if (!gone) put(b, fish('glassmaomao', 9, Math.sin(t * 9 + i)), fx, 14 + i * 6); else blood(b, fx, 14 + i * 6, 1, i); }
      const sx = -6 + u * 76, sy = 14 + Math.sin(u * 9) * 6;
      shark(b, sx, sy, 1, { phase: fr(t * 2), gape: Math.floor(t * 8) % 3 === 0 ? 2 : 0 });
      if (Math.floor(t * 8) % 2) for (let i = 0; i < 6; i++) px(b, sx - 8 - i * 2, sy + (i % 3) - 1, hex('#ff5a3a'));
      break;
    }
    case 'serrated': {
      bg(b, 'reef', t);
      const fx = 60 - u * 70;
      put(b, fish('snoutbass', 14, Math.sin(t * 10) * 0.6), fx, 18, true);
      for (let i = 0; i < 8; i++) { const dx = fx + 6 + i * 4, dy = 19 + i * 1.6 + Math.sin(t * 3 + i) * 0.6; if (dx < VW_) px(b, dx, dy, BLOOD[(i + 1) % 3]); }
      shark(b, 12 + Math.sin(t) * 2, 30, 1, { phase: fr(t), gape: 0 });
      break;
    }
    case 'roll': {
      bg(b, 'reef', t);
      const k = Math.floor(t * 8) % 4;
      put(b, fish('hammersnapper', 20, 0.3), 42, 20, k % 2 === 0, k >= 2);
      shark(b, 26, 21, 1, { phase: 2, gape: 1, roll: k + 1 }, k === 1 || k === 2);
      for (let i = 0; i < 6; i++) { const a = t * 6 + i; px(b, 36 + Math.cos(a) * 12, 20 + Math.sin(a) * 7, BLOOD[i % 3]); }
      break;
    }
    case 'crush': {
      bg(b, 'reef', t, 'rock');
      const crab = gridBuf(CRAB[u > 0.5 ? 2 : 0]);
      if (u < 0.62) put(b, crab, 44, 30);
      else for (let i = 0; i < 12; i++) { const a = hash2(i, 4, 1) * 6.28, d = (u - 0.62) * 40; px(b, 44 + Math.cos(a) * d, 30 + Math.sin(a) * d * 0.6, i % 2 ? hex('#c8783a') : hex('#6a3418')); }
      shark(b, 10 + Math.min(u, 0.6) * 40, 26 - Math.min(u, 0.6) * 4, 1, { phase: fr(t), gape: u > 0.5 && u < 0.66 ? 2 : 0, pitch: 1 });
      break;
    }
    case 'scent': {
      bg(b, 'deep', t);
      // the scent trail: drifting blood from a wounded fish off to the left, the shark turning into it
      for (let i = 0; i < 14; i++) { const x = (i * 5 + t * 8) % 64, y = 12 + Math.sin(x * 0.15 + t) * 4; px(b, 63 - x, y, BLOOD[i % 3]); }
      shark(b, 44, 24, -1, { phase: fr(t), gape: 0 });
      if (Math.floor(t * 2) % 2) { px(b, 37, 20, WHITE); px(b, 38, 21, WHITE); }
      break;
    }
    case 'dash': {
      bg(b, 'blue', t, null, 0);
      const fishes = PR.schoolFish('sprat');
      const sx = -16 + ((t * 70) % 110);
      for (let i = 0; i < 14; i++) {
        let x = 14 + (i % 7) * 6, y = 12 + Math.floor(i / 7) * 10 + (i % 2) * 3;
        const dx = x - sx, dy = y - 20;
        if (Math.abs(dx) < 14) { x += Math.sign(dx || 1) * (14 - Math.abs(dx)) * 0.6; y += Math.sign(dy || 1) * (14 - Math.abs(dx)) * 0.7; }
        put(b, fishes[i % 2], x, y);
      }
      for (let k = 3; k >= 1; k--) { const ghost = SH().buf({ pitch: 0, phase: 2, gape: 0 }); const gx = sx - k * 7; for (let y = 0; y < ghost.h; y++) for (let x = 0; x < ghost.w; x++) { const c0 = ghost.data[y * ghost.w + x]; if (c0 >>> 24 > 127 && (x + y + k) % (k + 1) === 0) px(b, gx - ghost.w / 2 + x, 20 - ghost.h / 2 + y, hex('#8ad0e0')); } }
      shark(b, sx, 20, 1, { phase: fr(t * 2), gape: 0 });
      break;
    }
    case 'turn': {
      bg(b, 'reef', t);
      const p = (t * 0.8) % 2, right = p < 1, x = right ? 10 + p * 44 : 54 - (p - 1) * 44;
      const near = Math.min(p, Math.abs(p - 1), 2 - p);
      shark(b, x, 20, right ? 1 : -1, { phase: fr(t * 1.5), turn: near < 0.06 ? 2 : near < 0.12 ? 1 : 0 });
      if (near < 0.15) for (let i = 0; i < 8; i++) { const a = i * 0.8; px(b, x + Math.cos(a) * 12, 20 + Math.sin(a) * 6, hex('#d8f4f0')); }
      break;
    }
    case 'breach': {
      bg(b, 'surface', t, null, 0);
      // the surface line at y 12, the sky over it
      for (let x = 0; x < VW_; x++) { const sy = 12 + Math.round(Math.sin(x * 0.3 + t * 3) * 0.6); for (let y = 0; y < sy; y++) b.set(x, y, y < 4 ? hex('#f0e0b0') : hex('#a8d8e0')); b.set(x, sy, WHITE); }
      const k = (t % 2.4) / 2.4, x = 8 + k * 50, y = 34 - Math.sin(k * Math.PI) * 30;
      const pitch = k < 0.5 ? -3 : 3;
      shark(b, x, y, 1, { phase: fr(t), pitch: Math.round(pitch * (1 - Math.abs(k - 0.5) * 0.8)) });
      if (Math.abs(y - 12) < 6) for (let i = 0; i < 8; i++) px(b, x - 6 + i * 2, 11 - (i % 3) * 2 - Math.random() * 2, WHITE);
      break;
    }
    case 'glide': {
      bg(b, 'blue', t, null, 1);
      shark(b, 30 + Math.sin(t * 0.7) * 6, 18 + Math.sin(t * 0.5) * 3, 1, { phase: Math.floor(t * 2) % 8 });
      for (let i = 0; i < 6; i++) { const x = ((-t * 20 + i * 11) % 64 + 64) % 64; px(b, x, 30 + (i % 3) * 3, hex('#7ab8d0')); }
      break;
    }
    case 'silent': {
      bg(b, 'kelp', t);
      put(b, fish('spinnaker', 26, Math.sin(t * 2) * 0.3), 22, 14);
      const sx = 70 - ((t * 18) % 90);
      shark(b, sx, 30, -1, { phase: fr(t * 0.6) });
      // the hunter's "?" while it looks the wrong way
      if (Math.floor(t * 2) % 2) { const q = ['.##.', '#..#', '..#.', '.#..', '....', '.#..']; q.forEach((r, y) => { for (let x = 0; x < 4; x++) if (r[x] === '#') px(b, 30 + x, 2 + y, WHITE); }); }
      break;
    }
    case 'migrate': {
      bg(b, t % 6 < 3 ? 'blue' : 'deep', t, null, 0);
      for (let i = 0; i < 5; i++) { const x = ((-t * 30 + i * 17) % 80 + 80) % 80 - 8; for (let y = 34; y < 40; y++) px(b, x + (y - 34), y, ROCK[1]); }
      shark(b, 30, 20 + Math.sin(t * 1.5) * 2, 1, { phase: fr(t) });
      // the sun and moon going over
      const s = (t % 6) / 6; px(b, s * 64, 3, s < 0.5 ? hex('#fff0a0') : hex('#d0e0f0')); px(b, s * 64 + 1, 3, s < 0.5 ? hex('#fff0a0') : hex('#d0e0f0'));
      break;
    }
    case 'pulse': {
      bg(b, 'reef', t);
      shark(b, 18, 18, 1, { phase: fr(t) });
      const R = (t * 30) % 46;
      for (let a = 0; a < 6.28; a += 0.12) px(b, 28 + Math.cos(a) * R, 18 + Math.sin(a) * R * 0.7, hex('#a8f0ff'));
      const glow = R > 22;
      px(b, 46, 36, glow ? hex('#c0ffff') : SAND[1]); px(b, 49, 36, glow ? hex('#c0ffff') : SAND[1]);
      if (glow) for (let x = 42; x < 54; x++) if (bayer(x, 37) > 0.5) px(b, x, 37, hex('#5ab8c8'));
      break;
    }
    case 'lateral': {
      bg(b, 'deep', t, null, 1);
      shark(b, 32, 20, 1, { phase: fr(t) });
      for (let k = 0; k < 3; k++) { const R = ((t * 20 + k * 10) % 30); for (let a = -0.9; a < 0.9; a += 0.15) px(b, 4 + R * Math.cos(a) * -1 + 26, 20 + Math.sin(a) * R, mix(hex('#ff8a5a'), WATER.deep[1], R / 30)); }
      if (Math.floor(t * 4) % 2) for (let i = -2; i <= 2; i++) { px(b, 1 + Math.abs(i), 20 + i, hex('#ff6a4a')); px(b, 2 + Math.abs(i), 20 + i, hex('#ff6a4a')); }
      break;
    }
    case 'night': {
      bg(b, 'dark', t, 'rock', 0);
      const sx = 20 + Math.sin(t * 0.8) * 10;
      put(b, fish('lanterncod', 14, Math.sin(t * 5) * 0.3), 46, 26);
      shark(b, sx, 18, 1, { phase: fr(t) });
      // the dark beyond the eyes' reach, dithered
      for (let y = 0; y < VH_; y++) for (let x = 0; x < VW_; x++) { const d = Math.hypot(x - sx - 10, (y - 20) * 1.4) / 30; if (d > bayer(x, y) + 0.4) b.data[y * VW_ + x] = mix(b.data[y * VW_ + x], rgba(0, 2, 6), 0.75); }
      break;
    }
    case 'dapple': {
      bg(b, 'reef', t, 'sand', 1);
      const k = (Math.sin(t * 0.9) + 1) / 2;
      const s = SH().buf({ pitch: 0, phase: 0, gape: 0 });
      const x0 = 32 - s.w / 2, y0 = 33 - s.h / 2;
      for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const c0 = s.data[y * s.w + x]; if (c0 >>> 24 > 127 && bayer(x, y) > k * 0.85) px(b, x0 + x, y0 + y, c0); }
      put(b, fish('glassmaomao', 10, Math.sin(t * 7) * 0.5), ((t * 14) % 80) - 8, 22);
      break;
    }
    case 'fear': {
      bg(b, 'kelp', t);
      shark(b, 32, 22, 1, { phase: fr(t * 0.5) });
      const R = 14 + Math.sin(t * 3) * 2;
      for (let a = 0; a < 6.28; a += 0.2) if (Math.floor(a * 5 + t * 6) % 2) px(b, 32 + Math.cos(a) * R * 1.5, 22 + Math.sin(a) * R, hex('#d84a3a'));
      put(b, fish('glassmaomao', 9, Math.sin(t * 30) * 0.1), 8 + Math.sin(t * 40), 12, true);
      put(b, fish('snoutbass', 10, 0), 56 + Math.sin(t * 37), 30, true);
      break;
    }
    case 'cunning': {
      bg(b, 'dark', t, 'rock', 0);
      // a moray out of its hole, the weak point behind its head marked
      for (let y = 6; y < 26; y++) for (let x = 0; x < 10; x++) px(b, x, y, ROCK[x < 8 ? 0 : 1]);
      const pts: [number, number][] = makeSpine(30 + Math.sin(t) * 3, 16, 1, 70, 1.5).map(([x, y], i) => [x, y + Math.sin(i * 0.15 + t) * 2] as [number, number]);
      snakeInto(b, 'm', pts, 0.4);
      const R = 4 + (Math.floor(t * 4) % 2);
      for (let a = 0; a < 6.28; a += 0.4) px(b, 20 + Math.cos(a) * R, 16 + Math.sin(a) * R, hex('#ffe08a'));
      void snakeInto;
      break;
    }
    default: bg(b, 'reef', t);
  }
}

/** a krait for the title (unused elsewhere) */
export function kraitDemo(b: PixelBuffer, t: number) {
  const pts: [number, number][] = makeSpine(40, 20, 1, 60, 1.5).map(([x, y], i) => [x, y + Math.sin(i * 0.3 - t * 4) * 3] as [number, number]);
  snakeInto(b, 'k', pts);
}
