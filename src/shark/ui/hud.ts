// Mangō: the HUD, a shark-tooth necklace strung across the top of the view. A braided cord sags from
// corner to corner and the body's gauges hang off it, each a physical thing painted pixel by pixel:
//   - a carved tooth with the level cut into it (it glows when there are skill points to spend)
//   - a patch of shark skin with five gill slits: health, the slits flush red from the gill arches
//   - the stomach, a sac of pale membrane filling with a meal: hunger
//   - a dorsal fin, its ember edge burning along it: stamina
//   - a vertebra on a thong, notched: the growth to the next life stage
// The pieces swing on the cord when something hits; the stomach shivers and growls when it is empty.
// The boss's bar is a serpent's backbone laid along the bottom with its name over it.

import { PixelBuffer } from '../../art/pixel';
import type { C } from '../../art/color';
import { G } from '../core';
import { RUN, STAGES, hpMax, stamMax, xpNeed } from '../skills';
import { blit, text, big } from './overlay';
import { ramp, rd, fill, ink, spline, line } from './paint';
import type { P2 } from './paint';
import { W } from '../world';

const IVORY = ramp('#3a2c1c', '#5e4a32', '#8a7454', '#b49e78', '#d6c49c', '#eee0be', '#fff6dc');
const ROOT = ramp('#24160c', '#3a2414', '#563820', '#74502e', '#946a40');
const SKIN = ramp('#0a1216', '#121e24', '#1c2c34', '#273c46', '#345058', '#46646c');
const FLUSH = ramp('#2a0608', '#4e0a0e', '#7c1218', '#aa2226', '#d84038', '#f8705a', '#ffb090');
const SAC = ramp('#3a1a1e', '#5a2a2e', '#7e4044', '#a45a5c', '#c87e7a', '#e2a8a0');
const MEAL = ramp('#2a1406', '#4a240a', '#703810', '#985018', '#c06c22', '#e49036');
const FIN = ramp('#060b0e', '#0c1418', '#142028', '#1e3038', '#2a404a', '#3a545e');
const STAM = ramp('#0a2a2a', '#0e4442', '#14625c', '#1e8478', '#36a894', '#62ccb0', '#a4ecd0');
const EMB = ramp('#4a1608', '#7a240c', '#ad3c14', '#d85e22', '#f2863a', '#ffb466');
const BONE = ramp('#2a2218', '#4a3e2c', '#6e6046', '#968662', '#bcae86', '#dcd0aa', '#f4ecd0');
const CORD = ramp('#1a1008', '#2e1e10', '#4a3218', '#684a26', '#8a6636');
const INK = ramp('#04080a')[0];

const cache = new Map<string, PixelBuffer>();
function memo(k: string, f: () => PixelBuffer) { let b = cache.get(k); if (!b) { b = f(); cache.set(k, b); if (cache.size > 400) cache.delete(cache.keys().next().value!); } return b; }

function tooth(level: number, glow: boolean): PixelBuffer {
  return memo(`t${level}${glow}`, () => {
    const b = new PixelBuffer(24, 30);
    const pts = spline([[3, 1], [12, 0], [21, 1], [22, 5], [19, 11], [16, 18], [13, 27], [11, 27], [8, 18], [5, 11], [2, 5]], 5);
    fill(b, pts, (x, y, e, nx, ny) => {
      if (y < 6) return rd(ROOT, 2.4 + (e < 1.5 ? 1 : 0) - nx * 0.8 + (x % 3 === 0 ? -0.5 : 0), x, y);
      // serrated edges: a notch every two pixels on the cutting edges
      if (e < 1.1 && y > 8 && (y & 1) && Math.abs(nx) > 0.5) return 0;
      let t = 3.6 - nx * 1.4 - ny * 0.6 + (e < 1.2 ? 1 : 0) - (y / 30) * 0.6;
      if (glow) t += 0.8 + Math.sin(G.time * 5) * 0.3;
      return rd(IVORY, t, x, y);
    });
    ink(b, INK);
    // the level carved in: dark cut, a lit lower lip
    const s = String(level);
    const tb = text(s, { font: 'bold', color: '#3a2a18' });
    const tx = Math.round(12 - tb.w / 2), ty = 9;
    for (let y = 0; y < tb.h; y++) for (let x = 0; x < tb.w; x++) {
      if (!(tb.data[y * tb.w + x] >>> 24)) continue;
      b.set(tx + x, ty + y, IVORY[1]);
      if (!(tb.data[(y + 1) * tb.w + x] >>> 24) && b.get(tx + x, ty + y + 1) >>> 24) b.set(tx + x, ty + y + 1, IVORY[6]);
    }
    return b;
  });
}

function gills(f: number): PixelBuffer {
  const q = Math.round(f * 40);
  return memo(`g${q}`, () => {
    const b = new PixelBuffer(58, 24);
    const pts = spline([[2, 3], [14, 1], [30, 2], [46, 1], [56, 4], [57, 12], [55, 21], [40, 23], [24, 22], [8, 23], [1, 19], [0, 10]], 5);
    fill(b, pts, (x, y, e, nx, ny) => {
      let t = 3 - ny * 1.2 - nx * 0.5 + (e < 1.2 ? 0.8 : 0);
      // dermal denticles: a faint diagonal grain
      if ((x + y * 2) % 5 === 0) t -= 0.5;
      return rd(SKIN, t, x, y);
    });
    ink(b, INK);
    const fill5 = q / 40 * 5;
    for (let i = 0; i < 5; i++) {
      const cx = 12 + i * 9, k = Math.max(0, Math.min(1, fill5 - i));
      // a slit: a curved cleft, the gill arches showing red inside it, filling from the bottom
      for (let y = 4; y <= 19; y++) {
        const v = (y - 4) / 15, x = Math.round(cx + Math.sin(v * Math.PI) * -2.2);
        const lit = 1 - v < k;
        b.set(x, y, lit ? rd(FLUSH, 3.2 + Math.sin(G.time * 3 + i) * 0.2 + (1 - v) * 1.6, x, y) : SKIN[0]);
        b.set(x + 1, y, lit ? rd(FLUSH, 2 + (1 - v), x + 1, y) : SKIN[1]);
        b.set(x + 2, y, SKIN[5]);
        b.set(x - 1, y, SKIN[1]);
      }
    }
    return b;
  });
}

function stomach(f: number, shiver: number): PixelBuffer {
  const q = Math.round(f * 24);
  return memo(`s${q}:${shiver}`, () => {
    const b = new PixelBuffer(30, 28);
    const s = shiver ? 1 : 0;
    const pts = spline([[6 + s, 2], [12, 3], [14, 8], [22, 9], [28, 14], [27, 22], [20, 26], [11, 26], [4, 21], [3, 13], [5, 7]], 5);
    const level = 25 - (q / 24) * 18;
    fill(b, pts, (x, y, e, nx, ny) => {
      // the membrane: thin, a lit rim; the meal inside it from the bottom up
      if (y > level && e > 1.2) return rd(MEAL, 2.4 + (y - level) * -0.05 - nx * 0.6 + (y < level + 1.5 ? 1.6 : 0), x, y);
      return rd(SAC, 2.6 - ny * 1 - nx * 0.6 + (e < 1.3 ? 1.2 : 0) + ((x * 3 + y) % 7 === 0 ? -0.6 : 0), x, y);
    });
    ink(b, INK);
    // the gullet up to the cord
    line(b, 8 + s, 0, 8, 3, SAC[1]);
    return b;
  });
}

function finGauge(f: number, winded: boolean): PixelBuffer {
  const q = Math.round(f * 40);
  return memo(`f${q}${winded}`, () => {
    const b = new PixelBuffer(52, 26);
    const pts = spline([[2, 24], [10, 18], [20, 10], [32, 4], [42, 1], [47, 2], [44, 7], [42, 12], [44, 18], [50, 24], [26, 25]], 6);
    const lim = 2 + (q / 40) * 48;
    fill(b, pts, (x, y, e, nx, ny) => {
      const on = x < lim;
      // the trailing edge burns ember; the leading edge lit
      const trailing = nx > 0.35 && ny > -0.6 && e < 2.2 && y < 22;
      if (on && trailing) return rd(EMB, 3 + (2.2 - e) + (winded ? -2 : 0), x, y);
      if (on) return rd(winded ? FIN : STAM, 3 - ny * 1.2 - nx * 0.4 + (e < 1.2 ? 1 : 0) + (x > lim - 2 ? 1.5 : 0), x, y);
      return rd(FIN, 2 - ny * 0.8 + (e < 1.2 ? 1 : 0), x, y);
    });
    ink(b, INK);
    return b;
  });
}

function vertebra(f: number): PixelBuffer {
  const q = Math.round(f * 10);
  return memo(`v${q}`, () => {
    const b = new PixelBuffer(46, 14);
    const pts = spline([[1, 6], [4, 2], [10, 3], [16, 1], [30, 1], [36, 3], [42, 2], [45, 7], [42, 12], [36, 11], [30, 13], [16, 13], [10, 11], [4, 12]], 4);
    fill(b, pts, (x, y, e, nx, ny) => rd(BONE, 3.2 - ny * 1.2 - nx * 0.4 + (e < 1.2 ? 0.9 : 0) + (x % 4 === 0 ? -0.4 : 0), x, y));
    ink(b, INK);
    for (let i = 0; i < 10; i++) {
      const x = 6 + i * 3.6, on = i < q;
      for (let y = 4; y <= 9; y++) b.set(Math.round(x), y, on ? (y < 6 ? EMB[5] : EMB[3]) : BONE[1]);
    }
    return b;
  });
}

/** the braided cord across the top, sagging; pieces hang at the given x */
function cordAt(x: number, W0: number) { const u = x / W0; return 4 + Math.sin(u * Math.PI) * 10; }

let swingT = 0, lastHp = -1;
export function drawHud(dt: number, o: { boss?: { name: string; frac: number; sub?: string } | null; hide?: boolean } = {}) {
  if (o.hide) return;
  const R = RUN.r, g = G.ctx;
  const span = 300;
  if (lastHp >= 0 && R.hp < lastHp - 0.5) swingT = 1;
  lastHp = R.hp;
  swingT = Math.max(0, swingT - dt * 1.6);
  const sw = (i: number) => Math.round(Math.sin(G.time * 9 + i) * swingT * 3);
  // the cord: braided, a twist every two pixels
  for (let x = 0; x < span; x++) {
    const y = Math.round(cordAt(x, span) + sw(x * 0.02) * 0.3);
    g.fillStyle = (x >> 1) % 2 ? cssOf(CORD[3]) : cssOf(CORD[2]);
    g.fillRect(x, y, 1, 1);
    g.fillStyle = cssOf(CORD[0]);
    g.fillRect(x, y + 1, 1, 1);
  }
  const hang = (b: PixelBuffer, x: number, i: number, drop = 2) => {
    const cy = Math.round(cordAt(x + b.w / 2, span));
    const s = sw(i);
    // the loop of cord it hangs from
    g.fillStyle = cssOf(CORD[1]);
    g.fillRect(Math.round(x + b.w / 2) + s, cy + 1, 1, drop);
    blit(b, x + s, cy + drop);
  };
  hang(tooth(R.level, R.pts > 0), 10, 0, 1);
  hang(gills(Math.max(0, R.hp) / hpMax()), 40, 1);
  hang(stomach(R.hunger / 100, R.hunger < 20 && Math.floor(G.time * 12) % 2 === 0 ? 1 : 0), 104, 2);
  hang(finGauge(R.stam / stamMax(), (W.pl?.winded ?? 0) > 0), 140, 3);
  const st = R.stage;
  if (st >= 2 && st <= 4) hang(vertebra(R.growth), 200, 4, 3);
  // the XP: a thread of light along the cord, filling toward the next level
  const xpk = R.xp / xpNeed(R.level);
  for (let x = 2; x < 2 + Math.round(xpk * (span - 4)); x++) {
    const y = Math.round(cordAt(x, span));
    g.fillStyle = (x + Math.floor(G.time * 20)) % 9 === 0 ? '#fff4c0' : '#e8b85a';
    g.fillRect(x, y, 1, 1);
  }
  // labels in the menu font, floating under the pieces
  const lab = text(STAGES[st].name.toUpperCase() + (st >= 2 && st <= 4 ? ' - GROWING' : ''), { font: 'tiny', color: '#bcd8cc', outline: '#04080a' });
  blit(lab, 200, Math.round(cordAt(220, span)) + 20);
  if (R.pts > 0) {
    const t = text(`${R.pts} SKILL POINT${R.pts > 1 ? 'S' : ''} - TAB`, { font: 'tiny', color: Math.floor(G.time * 3) % 2 ? '#ffe08a' : '#fff6d0', outline: '#04080a' });
    blit(t, 8, Math.round(cordAt(20, span)) + 34);
  }
  if (W.pl?.hidden) {
    const t = text('HIDDEN', { font: 'tiny', color: '#8fd8b0', outline: '#04080a' });
    blit(t, 146, Math.round(cordAt(160, span)) + 30);
  }
  if (W.pl && W.pl.venom > 0) {
    const t = text('VENOM', { font: 'tiny', color: Math.floor(G.time * 6) % 2 ? '#c8ff7a' : '#7ad048', outline: '#04080a' });
    blit(t, 52, Math.round(cordAt(60, span)) + 30);
  }
  if (o.boss) drawBossBar(o.boss.name, o.boss.frac, o.boss.sub);
}

const cssCache = new Map<C, string>();
export function cssOf(c: C) {
  let s = cssCache.get(c);
  if (!s) { s = `rgb(${c & 255},${(c >>> 8) & 255},${(c >>> 16) & 255})`; cssCache.set(c, s); }
  return s;
}

/** the boss's backbone along the bottom: one vertebra per segment, the lost ones cracked and dark */
function drawBossBar(name: string, frac: number, sub?: string) {
  const VW = G.r.VW, VH = G.r.VH;
  const n = 20, segW = 11, w = n * segW;
  const x0 = Math.round(VW / 2 - w / 2), y0 = VH - 26;
  const on = frac * n;
  const seg = (lit: number) => memo(`bs${lit}`, () => {
    const b = new PixelBuffer(13, 12);
    const pts = spline([[1, 4], [4, 1], [9, 1], [12, 4], [12, 8], [9, 11], [4, 11], [1, 8]], 3);
    fill(b, pts, (x, y, e, nx, ny) => {
      if (lit <= 0) return rd(BONE, 1.2 - ny * 0.6 + (e < 1 ? 0.4 : 0), x, y);
      const t = 3 - ny * 1.3 - nx * 0.4 + (e < 1.2 ? 1 : 0);
      return lit < 1 && x > 13 * lit ? rd(BONE, t - 1.8, x, y) : rd(BONE, t, x, y);
    });
    if (lit <= 0) { line(b, 4, 2, 7, 9, BONE[0]); line(b, 7, 9, 9, 7, BONE[0]); }
    // the neural spine over it, blood-red when lit
    line(b, 6, 0, 6, 3, lit > 0 ? FLUSH[4] : BONE[1]);
    ink(b, INK);
    return b;
  });
  for (let i = 0; i < n; i++) {
    const k = Math.max(0, Math.min(1, on - i));
    blit(seg(k >= 1 ? 1 : k <= 0 ? 0 : Math.round(k * 4) / 4), x0 + i * segW, y0 + Math.round(Math.sin(G.time * 2 + i * 0.5)));
  }
  const nb = big(name.toUpperCase(), { face: 'silk2', color: '#f2d6a0', outline: '#04080a' });
  blit(nb, Math.round(VW / 2 - nb.w / 2), y0 - nb.h - 1);
  if (sub) { const sb = text(sub, { font: 'tiny', color: '#bcd8cc', outline: '#04080a' }); blit(sb, Math.round(VW / 2 - sb.w / 2), y0 + 13); }
}
