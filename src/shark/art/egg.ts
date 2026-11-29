// Mangō: the egg case, a mermaid's purse. A leathery capsule (a pillow with ridged keels down its sides,
// pinched at the ends), its four horns drawn out into tendrils that coil round the kelp stipe, amber
// where it is thin, dark brown where it is thick, the light coming through the middle so the pup can be
// seen moving inside. Painted pixel by pixel from its contour: rim shading, the ridges, growth lines,
// scuffs and a few hitch-hiking specks of bryozoan. The torn case has a ragged split at the front.

import { PixelBuffer } from '../../art/pixel';
import { hex, rgba } from '../../art/color';
import type { C } from '../../art/color';
import { bayer, clamp, hash2, noise2 } from '../../core/math';

const R = (...h: string[]) => h.map(x => hex(x));
const CASE = R('#120804', '#24120a', '#3a1e0e', '#542c12', '#704018', '#8e5820', '#ae742e', '#cc9446', '#e4b466');
const pick = (r: C[], t: number, x: number, y: number) => r[Math.max(0, Math.min(r.length - 1, Math.floor(t + bayer(x, y) - 0.5 + 0.5)))];

export interface EggSprite { buf: PixelBuffer; ax: number; ay: number; /** the window over the pup, case coords */ win: [number, number, number, number] }

/** the case, w x h body plus its tendrils; torn: the front split open */
export function eggCase(w: number, h: number, torn = false): EggSprite {
  const pad = 16;
  const W = w + pad * 2, H = h + pad * 2 + 6;
  const b = new PixelBuffer(W, H);
  const cx = W / 2, cy = pad + h / 2;
  // the outline: a pillow pinched at the ends, through the corners' landmarks
  const half = (u: number) => {
    const a = Math.abs(u);
    // waisted ends, fuller in the middle, flat-ish sides
    return h / 2 * (Math.pow(1 - Math.pow(a, 3.2), 0.5) * 0.9 + 0.1) * (1 - 0.08 * Math.cos(u * Math.PI * 3));
  };
  const inside = (x: number, y: number) => {
    const u = (x - cx) / (w / 2);
    if (Math.abs(u) > 1) return false;
    return Math.abs(y - cy) <= half(u);
  };
  const tear = (x: number, y: number) => torn && x > cx + w * 0.22 && Math.abs(y - cy) < h * 0.34 + noise2(x / 2, y / 2, 3) * 3;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!inside(x, y) || tear(x, y)) continue;
    const u = (x - cx) / (w / 2), hv = half(u), v = (y - cy) / hv;
    // thick at the rim and the keels, thin (bright) in the middle where the light comes through
    const rim = 1 - Math.abs(v);
    let t = 2 + rim * 3.6 - Math.abs(u) * 1.4;
    // the keels: ridges a third of the way in from top and bottom
    if (Math.abs(Math.abs(v) - 0.66) < 0.07) t -= 1.6;
    if (Math.abs(Math.abs(v) - 0.58) < 0.06 && v < 0) t += 1;
    // growth lines across the case
    if (Math.abs(Math.sin(x * 0.9 + Math.sin(y * 0.4))) > 0.96) t -= 0.7;
    // light from above: the top edge lit, the bottom in shade
    t += -v * 0.8;
    if (Math.abs(v) > 0.86) t = v < 0 ? 5.2 : 1.4;
    if (hash2(x, y, 9) > 0.97) t += 1.2;
    let c = pick(CASE, t, x, y);
    // bryozoan specks hitching a ride
    if (noise2(x / 3, y / 3, 5) > 0.82 && Math.abs(v) > 0.5) c = hex('#c8c0a0');
    // the window: thin enough to see through
    const winA = Math.abs(v) < 0.5 && Math.abs(u) < 0.7;
    b.data[y * W + x] = winA ? (c & 0x00ffffff) | ((Math.abs(v) < 0.3 && Math.abs(u) < 0.5 ? 96 : 140) << 24) : c;
  }
  // the ragged lip of the tear
  if (torn) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!(b.data[y * W + x] >>> 24) || !tear(x + 1, y)) continue;
    b.data[y * W + x] = CASE[8];
  }
  // the horns and their tendrils: from each corner, curling
  const horn = (sx: number, sy: number, dir: number, up: number, seed: number) => {
    let x = sx, y = sy, a = dir > 0 ? (up < 0 ? -0.5 : 0.5) : (up < 0 ? Math.PI + 0.5 : Math.PI - 0.5);
    for (let i = 0; i < 34; i++) {
      const k = i / 34;
      a += (0.05 + k * 0.18) * up * dir;
      x += Math.cos(a) * 0.9; y += Math.sin(a) * 0.9;
      const xi = Math.round(x), yi = Math.round(y);
      if (xi < 0 || yi < 0 || xi >= W || yi >= H) break;
      const th = k < 0.3 ? 2 : 1;
      for (let d = 0; d < th; d++) b.set(xi, yi + d, pick(CASE, 4.2 - k * 2.6 + (d ? -1 : 0), xi, yi));
      if (hash2(i, seed, 2) > 0.92) b.set(xi, yi - 1, CASE[7]);
    }
  };
  horn(cx + w / 2 - 1, cy - h * 0.08, 1, -1, 1);
  horn(cx + w / 2 - 1, cy + h * 0.08, 1, 1, 2);
  horn(cx - w / 2 + 1, cy - h * 0.08, -1, -1, 3);
  horn(cx - w / 2 + 1, cy + h * 0.08, -1, 1, 4);
  // ink the outline: a dark rim one pixel out (lit side warmer)
  const src = b.data.slice();
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (src[i] >>> 24) continue;
    const up = src[i - W] >>> 24, dn = src[i + W] >>> 24, le = src[i - 1] >>> 24, ri = src[i + 1] >>> 24;
    if (up || dn || le || ri) b.data[i] = dn && !up ? rgba(60, 34, 14) : rgba(14, 7, 3);
  }
  const ww = w * 0.7, hh = h * 0.5;
  return { buf: b, ax: Math.round(cx), ay: Math.round(cy), win: [-ww / 2, -hh / 2, ww, hh] };
}

/** a pale yolk sac and torn membrane bits (the inside of the case) */
export function yolk(r: number): PixelBuffer {
  const s = r * 2 + 2, b = new PixelBuffer(s, s);
  const Y = R('#6a4a10', '#a07a1c', '#d0a832', '#f0d060', '#fff0a0');
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const dx = (x - r) / r, dy = (y - r) / (r * 0.85), d = Math.hypot(dx, dy) + (noise2(x, y, 4) - 0.5) * 0.25;
    if (d > 1) continue;
    const t = 3.2 - d * 2 - dx * 0.6 - dy * 0.9;
    b.set(x, y, pick(Y, clamp(t, 0, 4), x, y));
  }
  return b;
}
