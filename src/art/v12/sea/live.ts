// V12 the sea kit, the living props as cheap drawables. Frames are baked once (./critters.ts); per frame
// each costs a frame pick and one draw, and only while it is near the camera:
//
//   Patch      a group of drawables on one z, kept sorted by x: draws (and updates) only the run that is
//              on screen, so a seabed can carry thousands of plants and animals for a few dozen draws
//   Anemone    sways with the surge; pulls its crown in when a swimmer comes close, opens again slowly
//   TubeWorm   sways; snaps down into its tube when anything passes, creeps back out after a while
//   Loop       a slow frame loop (kina spines, a brittle star's arms)
//   Crawler    creeps along the floor between two x (sea cucumber, nudibranch, hermit crab, brittle
//              star), pausing now and then, turning at the ends; a hermit crab ducks into its shell
//
// Movers are the stage's own (st.foliage.movers: Mori and every animal the scene lists).

import type { Frame, Renderer } from '../../../gfx/renderer';
import type { Drawable, Stage } from '../../../world/stage';

export interface LiveItem { x: number; draw(r: Renderer, st: Stage): void; update?(dt: number, st: Stage): void }

/** the nearest mover to (x, y) within R (px), or null */
function moverNear(st: Stage, x: number, y: number, R: number) {
  for (const m of st.foliage.movers) {
    const dx = m.x - x, dy = (m.y - m.h * 0.4) - y;
    if (dx * dx + dy * dy < R * R) return m;
  }
  return null;
}

/** a group of drawables culled together by x */
export class Patch implements Drawable {
  private items: LiveItem[] = [];
  private sorted = true;
  constructor(public z: number, readonly margin = 70) {}
  add<T extends LiveItem>(d: T): T {
    this.items.push(d);
    this.sorted = false;
    return d;
  }
  get size() { return this.items.length; }
  private first(x: number) {
    if (!this.sorted) { this.items.sort((a, b) => a.x - b.x); this.sorted = true; }
    let lo = 0, hi = this.items.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (this.items[m].x < x) lo = m + 1; else hi = m; }
    return lo;
  }
  update(dt: number, st: Stage) {
    const x0 = st.cam.x - 520, x1 = st.cam.x + 520;
    for (let i = this.first(x0); i < this.items.length; i++) {
      const d = this.items[i];
      if (d.x > x1) break;
      d.update?.(dt, st);
    }
  }
  draw(r: Renderer, st: Stage) {
    const x0 = r.visibleX0(this.margin), x1 = r.visibleX1(this.margin);
    for (let i = this.first(x0); i < this.items.length; i++) {
      const d = this.items[i];
      if (d.x > x1) break;
      d.draw(r, st);
    }
  }
}

/** a slow frame loop, ping-ponged, each on its own phase */
export class Loop implements LiveItem {
  private ph = Math.random() * 10;
  constructor(readonly frames: Frame[], public x: number, public y: number, readonly period = 3, readonly sx = 1, readonly tint = 0xffffffff) {}
  draw(r: Renderer, st: Stage) {
    const n = this.frames.length;
    const k = Math.floor(((st.time + this.ph) / this.period) * (2 * n - 2)) % Math.max(1, 2 * n - 2);
    r.draw(this.frames[k < n ? k : 2 * n - 2 - k], Math.round(this.x), Math.round(this.y), this.sx, 1, 0, this.tint);
  }
}

/**
 * An animal with a crown that sways open and shuts when something comes near: `sway` open frames (a full
 * sway cycle) then `shut` closing frames (the last fully shut). `snap` how fast it closes (per s), `reopen`
 * how fast it opens again, `hold` seconds it stays shut once nothing is near.
 */
export class Shy implements LiveItem {
  private open = 1;
  private wait = 0;
  private ph = Math.random() * 10;
  constructor(readonly frames: Frame[], readonly sway: number, public x: number, public y: number, readonly o: { R: number; snap: number; reopen: number; hold: number; period: number; sx?: number; tint?: number }) {}
  update(dt: number, st: Stage) {
    const m = moverNear(st, this.x, this.y - 6, this.o.R);
    if (m && Math.hypot(m.vx, m.vy) > 4) this.wait = this.o.hold * (0.8 + Math.random() * 0.4);
    if (this.wait > 0) { this.wait -= dt; this.open = Math.max(0, this.open - dt * this.o.snap); }
    else this.open = Math.min(1, this.open + dt * this.o.reopen);
  }
  draw(r: Renderer, st: Stage) {
    let f: Frame;
    const shut = this.frames.length - this.sway;
    if (this.open >= 0.98) {
      // (the sway follows the surge at this x, so a bed of them leans together)
      const s = st.windField.surgeAt(this.x) * 0.5 + 0.5;
      const k = Math.floor((s * 0.6 + ((st.time + this.ph) / this.o.period) % 1 * 0.4) * this.sway * 2) % this.sway;
      f = this.frames[k];
    } else f = this.frames[this.sway + Math.min(shut - 1, Math.floor((1 - this.open) * shut))];
    r.draw(f, Math.round(this.x), Math.round(this.y), this.o.sx ?? 1, 1, 0, this.o.tint ?? 0xffffffff);
  }
}
/** an anemone: closes when a swimmer comes within reach, opens slowly */
export const anemoneLive = (frames: Frame[], x: number, y: number, sx = 1, tint?: number) => new Shy(frames, frames.length - 3, x, y, { R: 26, snap: 2.4, reopen: 0.35, hold: 2.5, period: 4.5, sx, tint });
/** a fan worm: snaps down at anything passing, creeps back out */
export const tubeWormLive = (frames: Frame[], x: number, y: number, sx = 1, tint?: number) => new Shy(frames, frames.length - 3, x, y, { R: 34, snap: 9, reopen: 0.45, hold: 3.5, period: 3.2, sx, tint });

/**
 * Something that creeps along the floor between xa and xb at `speed` px/s (walk frames facing right; a
 * hermit crab's last frame is it hidden in its shell). `ground(x)` the floor's y there.
 */
export class Crawler implements LiveItem {
  private dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
  private pause = Math.random() * 4;
  private hide = 0;
  private t = Math.random() * 10;
  y: number;
  constructor(readonly frames: Frame[], public x: number, readonly xa: number, readonly xb: number, readonly ground: (x: number) => number, readonly o: { speed: number; fps: number; dy?: number; hides?: boolean; tint?: number }) {
    this.y = ground(x) + (o.dy ?? 0);
  }
  private get walk() { return this.o.hides ? this.frames.length - 1 : this.frames.length; }
  update(dt: number, st: Stage) {
    if (this.o.hides && moverNear(st, this.x, this.y, 30)) this.hide = 3;
    if (this.hide > 0) { this.hide -= dt; return; }
    if (this.pause > 0) { this.pause -= dt; return; }
    this.t += dt;
    this.x += this.dir * this.o.speed * dt;
    if (this.x < this.xa) { this.x = this.xa; this.dir = 1; }
    else if (this.x > this.xb) { this.x = this.xb; this.dir = -1; }
    this.y = this.ground(this.x) + (this.o.dy ?? 0);
    if (Math.random() < dt * 0.08) this.pause = 1 + Math.random() * 5;
    if (Math.random() < dt * 0.02) this.dir = this.dir > 0 ? -1 : 1;
  }
  draw(r: Renderer) {
    const f = this.hide > 0 ? this.frames[this.frames.length - 1] : this.frames[this.pause > 0 ? 0 : Math.floor(this.t * this.o.fps) % this.walk];
    r.draw(f, Math.round(this.x), Math.round(this.y), this.dir, 1, 0, this.o.tint ?? 0xffffffff);
  }
}
