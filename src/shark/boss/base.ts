// Mangō: what every boss shares (the bar, the hit bookkeeping, the stagger), and SharkBody, a swimming
// shark puppet for the sister (and the mate): steering with momentum, pitch, the swim phase and the jaw.

import type { Renderer } from '../../gfx/renderer';
import { packColor } from '../../gfx/renderer';
import { clamp, damp } from '../../core/math';
import { PoseSprites, PHASES, pitchStep } from '../art/frames';
import { sharkSprites, gainXP } from '../shark';
import type { Kin } from '../art/sharkart';
import type { Target, HitKind } from '../world';
import { W } from '../world';
import { blood } from '../fx';
import { has } from '../skills';

export abstract class Boss implements Target {
  z = 29;
  x = 0; y = 0;
  vx = 0; vy = 0;
  rad = 10;
  hp: number;
  maxHp: number;
  dead = false;
  food = 10;
  xp = 60;
  big = true;
  boss = true;
  shielded = false;
  bleed = 0;
  /** beaten (the director moves on) */
  defeated = false;
  flash = 0;
  stagger = 0;
  t = 0;
  abstract name: string;
  sub?: string;
  constructor(hp: number) { this.hp = this.maxHp = hp; }
  frac() { return clamp(this.hp / this.maxHp); }
  /** how hard a hit lands on it right now (vulnerable windows double it) */
  protected mult(_kind: HitKind) { return 1; }
  protected onHit(_dmg: number, _kind: HitKind) {}
  protected onDefeat() {}
  hit(dmg: number, fx: number, fy: number, kind: HitKind) {
    if (this.dead || this.defeated || this.shielded) return false;
    const d = dmg * this.mult(kind);
    this.hp -= d;
    this.flash = 0.14;
    if (has('crush') && kind === 'bite') this.stagger = Math.max(this.stagger, 0.35);
    const a = Math.atan2(this.y - fy, this.x - fx);
    this.vx += Math.cos(a) * 40; this.vy += Math.sin(a) * 40;
    this.onHit(d, kind);
    if (this.hp <= 0) { this.hp = 0; this.defeated = true; gainXP(this.xp); this.onDefeat(); }
    return true;
  }
  tick(dt: number) {
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.stagger = Math.max(0, this.stagger - dt);
    if (this.bleed > 0) { this.bleed -= dt; if (Math.floor(this.t * 2) !== Math.floor((this.t - dt) * 2)) { this.hp = Math.max(1, this.hp - this.maxHp * 0.01); blood(this.x, this.y, 2, 0.6); } }
  }
  abstract update(dt: number): void;
  abstract draw(r: Renderer): void;
}

export class SharkBody {
  x: number; y: number;
  vx = 0; vy = 0;
  facing = 1;
  pitch = 0;
  phase = 0;
  gape = 0;
  turnT = 0;
  spr: PoseSprites;
  len: number;
  constructor(kin: Kin, stage: number, len: number, x: number, y: number) {
    this.spr = sharkSprites(kin, stage, len);
    this.len = len;
    this.x = x; this.y = y;
  }
  /** swim toward (tx, ty) at speed, accelerating with acc */
  steer(tx: number, ty: number, speed: number, acc: number, dt: number) {
    const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy) || 1;
    const want = Math.min(speed, d * 3);
    this.vx = damp(this.vx, (dx / d) * want, acc, dt);
    this.vy = damp(this.vy, (dy / d) * want, acc, dt);
  }
  move(dt: number) {
    this.x += this.vx * dt; this.y += this.vy * dt;
    const sc = W.sc;
    const hit = sc.collide(this.x, this.y, this.len * 0.18);
    if (hit) { this.x = hit.x; this.y = hit.y; const vn = this.vx * hit.nx + this.vy * hit.ny; if (vn < 0) { this.vx -= vn * hit.nx * 1.4; this.vy -= vn * hit.ny * 1.4; } }
    if (sc.map.surf !== null) this.y = Math.max(this.y, sc.map.surf + 5);
    const sp = Math.hypot(this.vx, this.vy);
    if (Math.abs(this.vx) > 10) { const f = this.vx > 0 ? 1 : -1; if (f !== this.facing) { this.facing = f; this.turnT = 0.14; } }
    this.turnT = Math.max(0, this.turnT - dt);
    this.pitch = damp(this.pitch, sp > 10 ? clamp(Math.atan2(this.vy, Math.abs(this.vx) + 4), -1.2, 1.2) : this.pitch * 0.9, 7, dt);
    this.phase += dt * (1.6 + sp / this.len * 1.6);
    return hit;
  }
  head(): [number, number] { return [this.x + Math.cos(this.pitch) * this.facing * this.len * 0.46, this.y + Math.sin(this.pitch) * this.len * 0.46]; }
  draw(r: Renderer, flash = 0, tint = 0xffffffff, glow: [number, number, number] | null = null) {
    const turn = this.turnT > 0 ? (this.turnT > 0.07 ? 1 : 2) : 0;
    const ph = ((Math.floor(this.phase * PHASES / (Math.PI * 2) * 2.2) % PHASES) + PHASES) % PHASES;
    const fr = this.spr.frame({ pitch: pitchStep(this.pitch), phase: this.gape ? ph & 6 : ph, gape: this.gape, turn });
    r.draw(fr, Math.round(this.x), Math.round(this.y), this.facing, 1, 0, tint);
    if (flash > 0) r.fxDraw(fr, Math.round(this.x), Math.round(this.y), this.facing, 1, 0, packColor(1, 0.95, 0.9, 1), 1.1, true);
    if (glow) r.fxDraw(fr, Math.round(this.x), Math.round(this.y), this.facing, 1, 0, packColor(glow[0], glow[1], glow[2], 1), 0.5, true);
  }
}
