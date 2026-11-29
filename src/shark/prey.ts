// Mangō: the sea's life. Prey that wanders its patch and bolts from a hunting shark (shrimp flick away
// tail-first, crabs walk the floor and pinch back, reef fish dart, puffers swell and prick, buried dabs
// burst from the sand), schools that turn together and scatter, and hunters bigger than you that stalk
// anything they can see in the open, telegraph their lunge and come back for more.

import type { Frame, Renderer } from '../gfx/renderer';
import { packColor } from '../gfx/renderer';
import { Rng, clamp, damp, rand } from '../core/math';
import { fishSide } from '../art/v9/fish';
import { KINGFISH } from '../art/v12/dive/bigfish';
import { GLASSEYE } from '../art/v12/dive/shark';
import * as PR from '../art/v12/dive/props';
import { PixelBuffer } from '../art/pixel';
import { hex } from '../art/color';
import { G, A } from './core';
import { PoseSprites, PHASES, pitchStep, orcaPose } from './art/frames';
import { shrimpArt, crabArt, crayfishArt, critterPose } from './art/critters';
import { orcaArt } from './art/sharkart';
import { SHRIMP, CRAB, gridBuf } from './art/hand';
import { W } from './world';
import type { Target, HitKind } from './world';
import { RUN, has, STAGES } from './skills';
import { blood, bubbles, silt, sfx, impact } from './fx';
import { say } from './ui/text';

// ------------------------------------------------------------------ sprites
const frameCache = new Map<string, Frame[]>();
/** a v9 fish's swim cycle (the tail swings) as session frames, facing right */
export function fishFrames(id: string, len: number): Frame[] {
  const k = `f:${id}:${len}`;
  let f = frameCache.get(k);
  if (!f) {
    f = [-0.55, -0.2, 0.2, 0.55, 0.2, -0.2].map((s, i) => { const b = fishSide(id, len, { swing: s }); return G.atlas.add(`${k}#${i}`, b, Math.round(b.w / 2), Math.round(b.h / 2)); });
    frameCache.set(k, f);
  }
  return f;
}
function defFrames(key: string, def: { render(anim: string, f: number): { buf: PixelBuffer } }, anim: string, n: number): Frame[] {
  const k = `d:${key}:${anim}`;
  let f = frameCache.get(k);
  if (!f) {
    f = Array.from({ length: n }, (_, i) => { const b = def.render(anim, i).buf; return G.atlas.add(`${k}#${i}`, b, Math.round(b.w / 2), Math.round(b.h / 2)); });
    frameCache.set(k, f);
  }
  return f;
}
export const kingFrames = () => defFrames('king', KINGFISH, 'swim', 6);
export const kingFast = () => defFrames('king', KINGFISH, 'fast', 4);
export const whalerFrames = () => defFrames('whaler', GLASSEYE, 'swim', 8);
export const whalerCharge = () => defFrames('whaler', GLASSEYE, 'charge', 6);
export const whalerBite = () => defFrames('whaler', GLASSEYE, 'bite', 6);
const poseCache = new Map<string, PoseSprites>();
export function critterSprites(kind: 'shrimp' | 'crab' | 'crayfish' | 'orca', len: number) {
  const k = kind + len;
  let s = poseCache.get(k);
  if (!s) {
    const art = kind === 'shrimp' ? shrimpArt() : kind === 'crab' ? crabArt() : kind === 'crayfish' ? crayfishArt() : orcaArt();
    s = new PoseSprites(art, len, kind === 'orca' ? orcaPose : critterPose, kind === 'crab' ? [0.6, 0] : [0.55, 0]);
    poseCache.set(k, s);
  }
  return s;
}
/** the hand-placed critters (shrimp, crab) as session frames */
export function handFrames(kind: 'shrimp' | 'crab'): Frame[] {
  const k = 'h:' + kind;
  let f = frameCache.get(k);
  if (!f) {
    f = (kind === 'shrimp' ? SHRIMP : CRAB).map((g, i) => { const b = gridBuf(g); return G.atlas.add(`${k}#${i}`, b, Math.round(b.w / 2), kind === 'crab' ? b.h - 1 : Math.round(b.h / 2)); });
    frameCache.set(k, f);
  }
  return f;
}
let schoolF: Record<string, Frame[]> = {};
export function schoolFrames(kind: PR.SchoolKind): Frame[] {
  if (!schoolF[kind]) schoolF[kind] = PR.schoolFish(kind).map((b, i) => G.atlas.add(`sch:${kind}:${i}`, b, Math.floor(b.w / 2), 1));
  return schoolF[kind];
}
export function resetPreyCaches() { schoolF = {}; frameCache.clear(); poseCache.clear(); }

// ------------------------------------------------------------------ prey
export type PreyKind = 'fish' | 'shrimp' | 'crab' | 'dab' | 'puffer' | 'crayfish' | 'carcass';
export interface PreyOpts {
  kind: PreyKind;
  id?: string;
  len: number;
  x: number; y: number;
  home?: [number, number, number, number];
  hp?: number;
  food?: number;
  xp?: number;
  speed?: number;
  /** flees from the shark inside this radius */
  shy?: number;
}

export class Prey implements Target {
  z: number;
  x: number; y: number;
  vx = 0; vy = 0;
  facing = 1;
  rad: number;
  hp: number;
  dead = false;
  food: number;
  xp: number;
  big = false;
  hidden = false;
  bleed = 0;
  kind: PreyKind;
  len: number;
  home: [number, number, number, number];
  speed: number;
  shy: number;
  private t = rand.range(0, 10);
  private goal: [number, number];
  private frames: Frame[] = [];
  private ps: PoseSprites | null = null;
  private flick = 0;
  private pinch = 0;
  private puff = 0;
  private flash = 0;
  /** the crayfish / carcass: something the director watches */
  onEaten: (() => void) | null = null;
  constructor(o: PreyOpts) {
    this.kind = o.kind;
    this.x = o.x; this.y = o.y;
    this.len = o.len;
    this.rad = o.len * (o.kind === 'crab' ? 0.4 : 0.3);
    this.hp = o.hp ?? Math.max(1, o.len * 0.4);
    this.food = o.food ?? Math.max(1, o.len / 6);
    this.xp = o.xp ?? Math.round(o.len / 2 + 2);
    this.speed = o.speed ?? 40 + o.len;
    this.shy = o.shy ?? 50 + o.len;
    this.home = o.home ?? [o.x - 140, o.x + 140, o.y - 60, o.y + 60];
    this.goal = [o.x, o.y];
    this.z = 25 + rand.next();
    if (o.kind === 'fish' || o.kind === 'puffer') this.frames = fishFrames(o.id ?? 'snoutbass', o.len);
    else if (o.kind === 'shrimp' || o.kind === 'crab') this.frames = handFrames(o.kind);
    else if (o.kind === 'crayfish') this.ps = critterSprites(o.kind, o.len);
    if (o.kind === 'dab') { this.hidden = true; this.z = -3; }
    if (o.kind === 'carcass') this.frames = fishFrames(o.id ?? 'snoutbass', o.len);
  }
  update(dt: number) {
    if (this.dead) return;
    this.t += dt;
    const sc = W.sc, pl = W.pl, m = sc.map;
    if (this.bleed > 0) { this.bleed -= dt; if (Math.floor(this.t * 3) !== Math.floor((this.t - dt) * 3)) { this.hit(STAGES[RUN.r.stage].bite * 0.25, this.x, this.y, 'bleed'); blood(this.x, this.y, 2, 0.6); } }
    const dx = this.x - pl.x, dy = this.y - pl.y, d = Math.hypot(dx, dy);
    const hunting = !pl.hidden || d < 22;
    const fear = has('fear') && d < 90;
    this.flash = Math.max(0, this.flash - dt);
    if (this.kind === 'crab' || this.kind === 'crayfish') {
      // walking the floor, turning at its patch's ends; the crab pinches what comes at its claws
      const fy = this.kind === 'crab' ? sc.root(this.x, 6) + 1 : sc.root(this.x, 3) - this.len * 0.22;
      this.y = damp(this.y, fy, 8, dt);
      if (this.pinch > 0) {
        this.pinch -= dt;
        if (this.pinch < 0.25 && this.pinch + dt >= 0.25 && d < this.len * 0.9 && Math.sign(-dx) === this.facing) pl.hurt(this.kind === 'crab' ? 4 : 6, this.x, this.y, { knock: 90 });
      } else {
        if (d < this.len * 0.9 && Math.sign(-dx) === this.facing && !fear && rand.chance(dt * 3)) { this.pinch = 0.6; sfx('qteTick', 0.3, 0.7, this.x); }
        const walk = (this.kind === 'crab' ? 10 : 7) * (d < this.shy && hunting && !fear ? 2.2 : 1);
        if (d < this.shy && hunting && !fear) this.facing = dx > 0 ? -1 : 1;
        if (this.x < this.home[0]) this.facing = 1;
        if (this.x > this.home[1]) this.facing = -1;
        if (this.kind === 'crab' && d < this.shy && hunting) this.vx = (dx > 0 ? 1 : -1) * walk; else this.vx = this.facing * walk * (Math.sin(this.t * 0.7) > -0.4 ? 1 : 0);
        this.x += this.vx * dt;
        if (sc.solid(this.x + Math.sign(this.vx) * this.len * 0.5, this.y - 2)) { this.x -= this.vx * dt; this.facing = -this.facing as 1 | -1; }
      }
      return;
    }
    if (this.kind === 'dab') {
      // buried; it bursts out if something comes right over it
      if (d < 20 && this.hidden) { this.hidden = false; this.kind = 'fish'; this.frames = fishFrames('mirrordory', this.len); this.vy = -40; this.vx = (dx > 0 ? 1 : -1) * 60; silt(this.x, this.y, 12); this.z = 25; }
      return;
    }
    if (this.kind === 'carcass') { this.vy = damp(this.vy, 6, 1, dt); this.y = Math.min(this.y + this.vy * dt, sc.root(this.x, 4) - 3); return; }
    // swimmers: wander toward a goal in the patch, bolt from the shark
    if (Math.hypot(this.goal[0] - this.x, this.goal[1] - this.y) < 8 || rand.chance(dt * 0.25)) {
      this.goal = [rand.range(this.home[0], this.home[1]), rand.range(this.home[2], this.home[3])];
    }
    let ax = (this.goal[0] - this.x), ay = (this.goal[1] - this.y);
    const an = Math.hypot(ax, ay) || 1;
    ax = (ax / an) * this.speed * 0.5; ay = (ay / an) * this.speed * 0.35;
    let sp = this.speed * 0.4;
    if (d < this.shy && hunting && !fear) {
      // flee: away from the shark, a little upward bias into the open
      ax = (dx / (d || 1)) * this.speed * 3; ay = (dy / (d || 1)) * this.speed * 3 - 8;
      sp = this.speed * (this.kind === 'puffer' ? 0.6 : 1.4);
      if (this.kind === 'shrimp' && this.flick <= 0) {
        // the tail flick: a backward jump
        this.flick = 0.9;
        this.vx = (dx / (d || 1)) * this.speed * 2.6; this.vy = (dy / (d || 1)) * this.speed * 2.6 - 10;
        bubbles(this.x, this.y, 2, 1);
      }
      if (this.kind === 'puffer' && this.puff <= 0 && d < 40) { this.puff = 3; sfx('bubblePop', 0.5, 0.8, this.x); }
    }
    if (fear && d < 90) { ax *= 0.1; ay *= 0.1; sp *= 0.2; }
    this.flick = Math.max(0, this.flick - dt);
    this.puff = Math.max(0, this.puff - dt);
    this.vx += ax * dt * 2; this.vy += ay * dt * 2;
    const v = Math.hypot(this.vx, this.vy);
    if (v > sp && this.flick < 0.6) { this.vx *= sp / v; this.vy *= sp / v; }
    this.vx *= Math.exp(-0.8 * dt); this.vy *= Math.exp(-1.2 * dt);
    const nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
    if (sc.solid(nx, ny) || (m.surf !== null && ny < m.surf + 6)) { this.vx *= -0.6; this.vy = -Math.abs(this.vy) * 0.5 - 10; this.goal = [this.x + rand.range(-60, 60), this.y - 30]; }
    else { this.x = nx; this.y = ny; }
    if (Math.abs(this.vx) > 3) this.facing = this.vx > 0 ? 1 : -1;
  }
  hit(dmg: number, fx: number, fy: number, kind: HitKind) {
    if (this.dead) return false;
    if (this.kind === 'puffer' && this.puff > 0 && kind === 'bite' && !has('crush')) {
      W.pl.hurt(6, this.x, this.y, { knock: 80 });
      say('spines!', () => [this.x, this.y - 10], { style: 'scared', life: 1 });
    }
    this.hp -= dmg;
    this.flash = 0.12;
    this.hidden = false;
    if (this.kind === 'dab') { this.kind = 'fish'; this.frames = fishFrames('mirrordory', this.len); this.z = 25; }
    const a = Math.atan2(this.y - fy, this.x - fx);
    this.vx += Math.cos(a) * 80; this.vy += Math.sin(a) * 80;
    if (this.hp <= 0) {
      this.dead = true;
      if (kind === 'bite' || kind === 'roll' || kind === 'bleed') {
        W.pl.eat(this.food, this.xp);
        blood(this.x, this.y, 8, 0.9);
        bubbles(this.x, this.y, 4);
      } else { W.pl.eat(this.food * 0.6, this.xp); blood(this.x, this.y, 6); }
      RUN.r.kills++;
      this.onEaten?.();
    }
    return true;
  }
  draw(r: Renderer) {
    if (this.dead) return;
    const pulse = W.pulse > 0;
    if (this.kind === 'dab' && this.hidden) {
      // two eyes in the sand, and the glow of its life when the pulse runs
      const ex = Math.round(this.x), ey = Math.round(this.y);
      r.rect(ex - 2, ey, 1, 1, packColor(0.1, 0.1, 0.08, 1)); r.rect(ex + 1, ey, 1, 1, packColor(0.1, 0.1, 0.08, 1));
      if (Math.floor(G.time * 0.5 + this.t) % 5 === 0) r.rect(ex - 2, ey, 1, 1, packColor(0.8, 0.8, 0.6, 1));
      if (pulse) r.fxDraw(A.glow, ex, ey, 0.25, 0.15, 0, packColor(0.4, 0.9, 1, 1), 1.4);
      return;
    }
    let fr: Frame;
    if (this.kind === 'crab') {
      fr = this.frames[this.pinch > 0 ? 2 : Math.abs(this.vx) > 1 ? Math.floor(this.t * 7) % 2 : 0];
      r.draw(fr, Math.round(this.x), Math.round(this.y), 1, 1);
      if (this.flash > 0) r.fxDraw(fr, Math.round(this.x), Math.round(this.y), 1, 1, 0, packColor(1, 0.9, 0.85, 1), 1.2, true);
      return;
    }
    if (this.ps) {
      const ph = Math.floor(this.t * 8) % PHASES;
      fr = this.ps.frame({ pitch: 0, phase: ph, gape: this.pinch > 0 ? 2 : 0 });
    } else {
      const n = this.frames.length;
      fr = this.frames[this.kind === 'carcass' ? 0 : Math.floor(this.t * (6 + Math.hypot(this.vx, this.vy) * 0.1)) % n];
    }
    const k = this.kind === 'puffer' && this.puff > 0 ? 1.35 : 1;
    const sy = this.kind === 'carcass' ? -1 : 1;
    r.draw(fr, Math.round(this.x), Math.round(this.y), this.facing * k, sy * k);
    if (this.flash > 0) r.fxDraw(fr, Math.round(this.x), Math.round(this.y), this.facing * k, sy * k, 0, packColor(1, 0.9, 0.85, 1), 1.2, true);
    if (pulse) r.fxDraw(A.glow, this.x, this.y, 0.18, 0.12, 0, packColor(0.4, 0.9, 1, 1), 0.6);
  }
}

// ------------------------------------------------------------------ schools
interface SFish extends Target { vx: number; vy: number; ox: number; oy: number; ph: number; dir: number }
/** a school: little fish in a loose formation round a wandering centre; they scatter and close up */
export class School {
  z = 24;
  fish: SFish[] = [];
  cx: number; cy: number;
  private t = rand.next() * 50;
  private frames: Frame[];
  constructor(kind: PR.SchoolKind, n: number, readonly box: [number, number, number, number], readonly tight = 1, food = 1, xp = 2) {
    this.frames = schoolFrames(kind);
    const rng = new Rng(n * 31 + box[0]);
    this.cx = rng.range(box[0], box[1]); this.cy = rng.range(box[2], box[3]);
    for (let i = 0; i < n; i++) {
      const a = rng.range(0, Math.PI * 2), d = Math.sqrt(rng.next()) * tight;
      const f: SFish = {
        x: this.cx + Math.cos(a) * d * 40, y: this.cy + Math.sin(a) * d * 16, vx: 0, vy: 0, ox: Math.cos(a) * d * 42, oy: Math.sin(a) * d * 18, ph: rng.range(0, 6), dir: 1,
        rad: 2, hp: 1, dead: false, food, xp,
        hit(dmg, _fx, _fy, kind) { if (f.dead) return false; f.hp -= dmg; if (f.hp <= 0) { f.dead = true; if (kind !== 'slap') W.pl.eat(f.food, f.xp); else W.pl.eat(f.food * 0.5, f.xp); blood(f.x, f.y, 3, 0.4); RUN.r.kills++; } return true; },
      };
      this.fish.push(f);
      W.targets.push(f);
    }
  }
  get alive() { return this.fish.filter(f => !f.dead).length; }
  update(dt: number) {
    this.t += dt;
    const [x0, x1, y0, y1] = this.box, t = this.t;
    const tx = (x0 + x1) / 2 + Math.sin(t * 0.05) * (x1 - x0) * 0.45;
    const ty = (y0 + y1) / 2 + Math.sin(t * 0.12 + 1.3) * (y1 - y0) * 0.45;
    this.cx += (tx - this.cx) * Math.min(1, dt * 0.3);
    this.cy += (ty - this.cy) * Math.min(1, dt * 0.3);
    const p = W.pl, sc = W.sc;
    const R0 = (p.speed > 50 ? 70 : 44) * (has('silent') ? 0.7 : 1);
    const rot = t * 0.15, cr = Math.cos(rot), sr = Math.sin(rot);
    for (const f of this.fish) {
      if (f.dead) continue;
      const fx = this.cx + f.ox * cr - f.oy * sr * 0.4, fy = this.cy + f.oy * cr + f.ox * sr * 0.25;
      let ax = (fx - f.x) * 1.1 + Math.sin(t * 1.3 + f.ph) * 10, ay = (fy - f.y) * 1.4 + Math.sin(t * 0.9 + f.ph) * 5;
      const dx = f.x - p.x, dy = f.y - p.y, d = Math.hypot(dx, dy);
      if (d < R0 && !(has('fear') && d < 60)) { const k = (1 - d / R0) * 1100 / (d + 4); ax += dx * k; ay += dy * k; }
      f.vx = clamp(f.vx + ax * dt, -80, 80); f.vy = clamp(f.vy + ay * dt, -50, 50);
      f.vx *= 0.985; f.vy *= 0.96;
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (sc.solid(f.x, f.y)) { f.y -= 3; f.vy = -20; }
      if (sc.map.surf !== null) f.y = Math.max(f.y, sc.map.surf + 5);
      if (f.vx > 2) f.dir = 1; else if (f.vx < -2) f.dir = -1;
    }
  }
  draw(r: Renderer) {
    const x0 = r.visibleX0(10), x1 = r.visibleX1(10);
    const t = this.t, pulse = W.pulse > 0 && has('scent');
    for (const f of this.fish) {
      if (f.dead || f.x < x0 || f.x > x1) continue;
      const fi = Math.sin(t * 2.2 + f.ph * 3) > 0.97 ? 2 : Math.floor(t * 7 + f.ph) % 2;
      r.draw(this.frames[fi], Math.round(f.x), Math.round(f.y), f.dir, 1);
      void pulse;
    }
  }
}

// ------------------------------------------------------------------ hunters
export type HunterKind = 'kingfish' | 'whaler' | 'orca';
/** a predator bigger than you: it patrols, stalks what it can see, telegraphs and lunges */
export class Hunter implements Target {
  z = 28;
  x: number; y: number;
  vx = 0; vy = 0;
  facing = 1;
  rad: number;
  hp: number;
  dead = false;
  food = 8;
  xp = 30;
  big = true;
  bleed = 0;
  state: 'patrol' | 'stalk' | 'wind' | 'lunge' | 'leave' = 'patrol';
  st = 0;
  private t = rand.range(0, 10);
  private flash = 0;
  threat = { x: 0, y: 0, danger: 1, seen: false };
  /** this one was told off by a bite: it keeps off for a while */
  scared = 0;
  pitch = 0;
  constructor(readonly kind: HunterKind, x: number, y: number, readonly box: [number, number, number, number], readonly dmg = 12, readonly sight = 150) {
    this.x = x; this.y = y;
    this.rad = kind === 'kingfish' ? 9 : kind === 'whaler' ? 22 : 34;
    this.hp = kind === 'kingfish' ? 40 : kind === 'whaler' ? 140 : 9999;
    W.threats.push(this.threat);
  }
  update(dt: number) {
    if (this.dead) return;
    this.t += dt; this.st += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.scared = Math.max(0, this.scared - dt);
    const p = W.pl, sc = W.sc;
    const dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy);
    const sight = this.sight * (has('silent') ? 0.5 : 1);
    const sees = !p.hidden && d < sight && this.scared <= 0 && sc.clear(this.x, this.y, p.x, p.y);
    const base = this.kind === 'kingfish' ? 55 : this.kind === 'whaler' ? 60 : 90;
    let tx = this.x, ty = this.y, sp = base;
    if (this.bleed > 0) this.bleed -= dt;
    switch (this.state) {
      case 'patrol': {
        const [x0, x1, y0, y1] = this.box;
        tx = (x0 + x1) / 2 + Math.sin(this.t * 0.12) * (x1 - x0) * 0.5;
        ty = (y0 + y1) / 2 + Math.sin(this.t * 0.31) * (y1 - y0) * 0.4;
        if (sees) { this.state = 'stalk'; this.st = 0; }
        break;
      }
      case 'stalk':
        tx = p.x - Math.sign(dx) * 40; ty = p.y; sp = base * 1.3;
        if (!sees && this.st > 1.5) { this.state = 'patrol'; this.st = 0; }
        if (d < (this.kind === 'orca' ? 150 : 90) && this.st > 0.6) { this.state = 'wind'; this.st = 0; this.flash = 0.6; sfx('alert', 0.4, 0.8, this.x); }
        break;
      case 'wind':
        // the telegraph: it backs off a touch, flashing, then goes
        tx = this.x - Math.sign(dx) * 20; ty = this.y; sp = base * 0.3;
        if (this.st > (has('fear') ? 0.85 : 0.55)) {
          this.state = 'lunge'; this.st = 0;
          const n = d || 1; const L = base * (this.kind === 'orca' ? 4.2 : 4.6);
          this.vx = (dx / n) * L; this.vy = (dy / n) * L;
          sfx('whoosh', 0.9, 0.7, this.x);
        }
        break;
      case 'lunge':
        if (d < this.rad + p.rad + 4) {
          if (p.hurt(this.dmg, this.x, this.y, { knock: 180 })) this.state = 'leave';
        }
        if (this.st > 0.6) { this.state = 'leave'; this.st = 0; }
        break;
      case 'leave':
        tx = this.x - Math.sign(dx) * 100; ty = this.y - 20; sp = base;
        if (this.st > 2.4) { this.state = 'patrol'; this.st = 0; }
        break;
    }
    if (this.state !== 'lunge') {
      const ax = tx - this.x, ay = ty - this.y, an = Math.hypot(ax, ay) || 1;
      this.vx = damp(this.vx, (ax / an) * Math.min(sp, an * 2), 2.4, dt);
      this.vy = damp(this.vy, (ay / an) * Math.min(sp, an * 2), 2.4, dt);
    } else { this.vx *= Math.exp(-1.6 * dt); this.vy *= Math.exp(-1.6 * dt); }
    let nx = this.x + this.vx * dt, ny = this.y + this.vy * dt;
    const hit = sc.collide(nx, ny, this.rad * 0.6);
    if (hit) { nx = hit.x; ny = hit.y; }
    if (sc.map.surf !== null) ny = Math.max(ny, sc.map.surf + this.rad);
    this.x = nx; this.y = ny;
    if (Math.abs(this.vx) > 6) this.facing = this.vx > 0 ? 1 : -1;
    this.pitch = damp(this.pitch, clamp(Math.atan2(this.vy, Math.abs(this.vx) + 10), -0.6, 0.6), 4, dt);
    this.threat.x = this.x; this.threat.y = this.y; this.threat.seen = this.state !== 'patrol';
  }
  hit(dmg: number, fx: number, fy: number, kind: HitKind) {
    if (this.dead) return false;
    if (this.kind === 'orca') { this.scared = 0.6; return true; }
    this.hp -= dmg; this.flash = 0.15;
    // a hard bite tells it off
    this.scared = 4; this.state = 'leave'; this.st = 0;
    const a = Math.atan2(this.y - fy, this.x - fx);
    this.vx += Math.cos(a) * 60; this.vy += Math.sin(a) * 60;
    if (this.hp <= 0) {
      this.dead = true;
      W.pl.eat(this.food, this.xp); blood(this.x, this.y, 20, 1.4);
      const i = W.threats.indexOf(this.threat); if (i >= 0) W.threats.splice(i, 1);
      say('the hunter becomes the meal', () => [this.x, this.y - 20], { style: 'whisper' });
    } else if (kind === 'bite') say(this.kind === 'kingfish' ? 'it veers off!' : 'it backs away', () => [this.x, this.y - this.rad - 6], { style: 'say', life: 1.2 });
    return true;
  }
  draw(r: Renderer) {
    if (this.dead) return;
    let fr: Frame;
    const fast = this.state === 'lunge' || this.state === 'stalk';
    if (this.kind === 'kingfish') { const F = fast ? kingFast() : kingFrames(); fr = F[Math.floor(this.t * (fast ? 14 : 9)) % F.length]; }
    else if (this.kind === 'whaler') { const F = this.state === 'lunge' ? whalerBite() : fast ? whalerCharge() : whalerFrames(); fr = F[Math.floor(this.t * (fast ? 12 : 8)) % F.length]; }
    else fr = critterSprites('orca', 170).frame({ pitch: pitchStep(this.pitch, 2), phase: Math.floor(this.t * 6) % PHASES, gape: 0 });
    r.draw(fr, Math.round(this.x), Math.round(this.y), this.facing, 1);
    if (this.flash > 0 && Math.floor(this.flash * 20) % 2 === 0) r.fxDraw(fr, Math.round(this.x), Math.round(this.y), this.facing, 1, 0, packColor(1, 0.4, 0.3, 1), 0.8, true);
  }
}

/** a mound of sand over a buried dab (a cheap hand-placed sprite) */
export function dabMound(): PixelBuffer {
  const b = new PixelBuffer(14, 3);
  const c = [hex('#7c7452'), hex('#948b64'), hex('#a8a076')];
  for (let x = 1; x < 13; x++) { const h = x < 3 || x > 10 ? 1 : 2; for (let y = 3 - h; y < 3; y++) b.set(x, y, c[y === 3 - h ? 2 : 1]); }
  return b;
}
void impact;
