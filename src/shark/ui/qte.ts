// Mangō: the quick-time moments (the egg, the moray's grip, the courtship's beats). A key cap floats
// by the action with a ring of pixel beads around it that fill as you mash, a countdown of beads that
// burn out, and arrow caps that come in on the beat for the steering prompts.

import { PixelBuffer } from '../../art/pixel';
import { hex } from '../../art/color';
import { paintKey } from '../../ui/pxkit';
import { G } from '../core';
import { blit, toScreen } from './overlay';
import { sfx } from '../fx';

export type Dir = 'left' | 'right' | 'up' | 'down';
const keyCache = new Map<string, PixelBuffer>();
function cap(label: string, lit = false) {
  const k = label + lit;
  let b = keyCache.get(k);
  if (!b) { b = paintKey(label, { light: lit }); keyCache.set(k, b); }
  return b;
}
/** an arrow key cap, the arrow hand-drawn */
export function arrowCap(d: Dir, lit = false): PixelBuffer {
  const k = 'ar' + d + lit;
  let b = keyCache.get(k);
  if (!b) {
    b = new PixelBuffer(13, 13);
    const out = hex('#120e07'), top = hex(lit ? '#ffffff' : '#fff6dc'), face = hex(lit ? '#fff0b8' : '#e8d8b0'), side = hex('#a8946a'), ar = hex(lit ? '#b83a1a' : '#2a2414');
    for (let y = 0; y < 13; y++) for (let x = 0; x < 13; x++) {
      const cx = Math.min(x, 12 - x), cy = Math.min(y, 12 - y);
      if (cx === 0 && cy === 0) continue;
      if (cx === 0 || cy === 0) { b.set(x, y, out); continue; }
      b.set(x, y, y >= 10 ? side : y === 1 ? top : face);
    }
    // the arrow, pointing right, then turned
    const px: [number, number][] = [];
    for (let i = 0; i < 5; i++) px.push([3 + i, 5]);
    px.push([6, 3], [7, 4], [6, 6], [7, 5], [8, 5], [6, 7]);
    for (const [x, y] of px) {
      const [X, Y] = d === 'right' ? [x, y] : d === 'left' ? [12 - x, y] : d === 'up' ? [y + 1, 12 - x - 1] : [y + 1, x];
      b.set(X, Y, ar);
    }
    keyCache.set(k, b);
  }
  return b;
}
export const dirDown = (d: Dir) => G.input.down(d);
export const dirHit = (d: Dir) => G.input.hitRaw(d);

/** the bead ring round a key: n beads, k of them lit */
function beads(cx: number, cy: number, R: number, n: number, k: number, col: string, dim: string) {
  const g = G.ctx;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    g.fillStyle = i < k ? col : dim;
    g.fillRect(Math.round(cx + Math.cos(a) * R), Math.round(cy + Math.sin(a) * R), 2, 2);
  }
}

export interface MashOpts { key: string; label: string; code: string[]; need: number; time: number; at: () => [number, number]; decay?: number; alt?: string[] }
/** mash a key (or alternate two) to fill the ring before the time runs out */
export class Mash {
  prog = 0;
  t = 0;
  done = false;
  ok = false;
  private last = 0;
  private pop = 0;
  constructor(readonly o: MashOpts) {}
  update(dt: number) {
    if (this.done) return;
    this.t += dt;
    const inp = G.input;
    let hit = false;
    if (this.o.alt) {
      // alternate: each press must be the other side from the last
      const a = this.o.code.some(c => inp.keyHit(c)), b = this.o.alt.some(c => inp.keyHit(c));
      if (a && this.last !== 1) { this.last = 1; hit = true; }
      if (b && this.last !== 2) { this.last = 2; hit = true; }
    } else hit = this.o.code.some(c => inp.keyHit(c)) || (this.o.code.includes('Space') && inp.click(0));
    if (hit) { this.prog += 1; this.pop = 0.12; sfx('qteTick', 0.35, 0.9 + this.prog / this.o.need * 0.6); }
    this.prog = Math.max(0, this.prog - dt * (this.o.decay ?? 0));
    this.pop = Math.max(0, this.pop - dt);
    if (this.prog >= this.o.need) { this.done = true; this.ok = true; sfx('qteHit', 0.7); }
    else if (this.t >= this.o.time) { this.done = true; this.ok = false; sfx('qteMiss', 0.6); }
  }
  draw() {
    let [x, y] = this.o.at();
    [x, y] = toScreen(x, y);
    const c = this.o.alt ? cap(this.last === 1 ? this.o.label.split('|')[1] ?? 'D' : this.o.label.split('|')[0], this.pop > 0) : cap(this.o.label, this.pop > 0);
    const bob = this.pop > 0 ? 1 : 0;
    blit(c, Math.round(x - c.w / 2), Math.round(y - c.h / 2) + bob);
    beads(x, y, 13, 16, Math.floor((this.prog / this.o.need) * 16), '#ffd27a', '#26343a');
    // the time left: a row of beads burning out under it
    const left = Math.max(0, 1 - this.t / this.o.time), n = 12;
    for (let i = 0; i < n; i++) { G.ctx.fillStyle = i / n < left ? '#e8743a' : '#1a2226'; G.ctx.fillRect(Math.round(x - n + i * 2), Math.round(y + 18), 1, 1); }
  }
}

/** press the arrow shown before its beads burn out (n prompts in a row) */
export class Steer {
  i = 0;
  t = 0;
  done = false;
  ok = false;
  fails = 0;
  cur: Dir;
  flash = 0;
  constructor(readonly seq: Dir[], readonly window: number, readonly at: () => [number, number], readonly onStep?: (d: Dir, ok: boolean) => void) { this.cur = seq[0]; }
  update(dt: number) {
    if (this.done) return;
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);
    const dirs: Dir[] = ['left', 'right', 'up', 'down'];
    let pressed: Dir | null = null;
    for (const d of dirs) if (dirHit(d)) pressed = d;
    const next = (ok: boolean) => {
      this.onStep?.(this.cur, ok);
      if (!ok) this.fails++;
      this.flash = 0.2;
      this.i++; this.t = 0;
      if (this.i >= this.seq.length) { this.done = true; this.ok = this.fails <= Math.floor(this.seq.length / 3); }
      else this.cur = this.seq[this.i];
    };
    if (pressed) { const ok = pressed === this.cur; sfx(ok ? 'qteHit' : 'qteMiss', 0.5); next(ok); }
    else if (this.t > this.window) { sfx('qteMiss', 0.5); next(false); }
  }
  draw() {
    if (this.done) return;
    let [x, y] = this.at();
    [x, y] = toScreen(x, y);
    const c = arrowCap(this.cur, this.flash > 0);
    blit(c, Math.round(x - c.w / 2), Math.round(y - c.h / 2));
    const left = Math.max(0, 1 - this.t / this.window);
    beads(x, y, 12, 14, Math.ceil(left * 14), '#bfeee0', '#1a2226');
    for (let k = 0; k < this.seq.length; k++) { G.ctx.fillStyle = k < this.i ? '#ffd27a' : '#2a383e'; G.ctx.fillRect(Math.round(x - this.seq.length * 2 + k * 4), Math.round(y + 17), 2, 2); }
  }
}
