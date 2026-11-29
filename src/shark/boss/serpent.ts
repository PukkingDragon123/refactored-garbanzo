// Mangō, the last fight: the Finned Leviathan, the great sea serpent of the trench, in three phases.
//   I   COILS   it loops round the floor of the trench; its gill fronds flare red (the tell) and the head
//               strikes out of the coil at you. After a strike the head hangs low a moment: bite the gills.
//   II  CHARGE  it pulls back to one wall; a line of light marks the depth it will charge at and the
//               trench rumbles; it comes across the whole trench and hits the far wall, stunned (bite!).
//   III LURE    the light goes. Lures drift in the dark; only one is its head. A wrong bite and it strikes
//               from the dark. The electro pulse shows its body for a while.

import type { Renderer } from '../../gfx/renderer';
import { packColor } from '../../gfx/renderer';
import { clamp, damp, rand } from '../../core/math';
import { Boss } from './base';
import { SnakeBody } from './snakebody';
import { SERPENT } from '../art/snakes';
import { W } from '../world';
import type { HitKind, Target } from '../world';
import { has } from '../skills';
import { sfx, bubbles, silt, blood, impact } from '../fx';
import { say } from '../ui/text';
import { A, G } from '../core';

type St = 'rise' | 'coil' | 'tell' | 'strike' | 'recover' | 'pull' | 'aim' | 'charge' | 'stunned' | 'lurk' | 'dark-tell' | 'dark-strike' | 'dead';
interface Lure extends Target { vx: number; vy: number; real: boolean; t: number }

export class Serpent extends Boss {
  name = 'The Finned Leviathan';
  sub = 'the great serpent of the trench';
  body: SnakeBody;
  st: St = 'rise';
  stT = 0;
  phase = 1;
  ang = 0;
  lures: Lure[] = [];
  private aim: [number, number] = [0, 0];
  private chargeY = 0;
  private chargeDir = 1;
  private charges = 0;
  private strikes = 0;
  constructor(readonly box: { x0: number; x1: number; y0: number; y1: number }) {
    super(620);
    const cx = (box.x0 + box.x1) / 2;
    this.body = new SnakeBody(SERPENT, cx, box.y1 + 120, 1, 720, 460);
    this.body.every = 2;
    this.body.layAlong(s => [cx - 200 + s * 0.6, box.y1 + 60 + Math.sin(s * 0.02) * 20]);
    this.rad = 16; this.xp = 400; this.food = 0;
  }
  get cx() { return (this.box.x0 + this.box.x1) / 2; }
  get cy() { return (this.box.y0 + this.box.y1) / 2; }
  protected mult(_k: HitKind) { return this.st === 'stunned' ? 2 : this.st === 'recover' ? 1.4 : 1; }
  protected onHit(_d: number, kind: HitKind) {
    if (kind === 'bleed') return;
    sfx('roar', 0.5, 0.6, this.x);
    const f = this.frac();
    if (this.phase === 1 && f < 0.66) { this.phase = 2; this.st = 'pull'; this.stT = 0; say('It pulls back to the wall...', () => [this.body.hx, this.body.hy - 30], { style: 'scared', life: 2.4 }); }
    else if (this.phase === 2 && f < 0.33) { this.phase = 3; this.st = 'lurk'; this.stT = 0; this.makeLures(); say('The light goes out.', () => [W.pl.x, W.pl.y - 40], { style: 'whisper', life: 3 }); }
    else if (this.phase === 3 && this.st === 'lurk') this.relocate();
  }
  protected onDefeat() {
    this.st = 'dead'; this.stT = 0;
    for (const l of this.lures) l.dead = true;
    say('The Leviathan sinks into the trench.', () => [this.body.hx, this.body.hy - 30], { style: 'tell', life: 4 });
    blood(this.body.hx, this.body.hy, 30, 2);
  }
  private makeLures() {
    for (const l of this.lures) l.dead = true;
    this.lures = [];
    for (let i = 0; i < 4; i++) {
      const real = i === 0;
      const l: Lure = {
        x: this.cx + rand.range(-400, 400), y: this.cy + rand.range(-120, 120), vx: rand.range(-20, 20), vy: rand.range(-10, 10), real, t: rand.range(0, 6),
        rad: 6, hp: 1, dead: false, food: 0, xp: 0, shielded: real,
        hit: () => {
          if (l.real || l.dead) return false;
          l.dead = true;
          sfx('bubblePop', 0.6, 0.6, l.x);
          bubbles(l.x, l.y, 10, 6);
          // a false light: it strikes from the dark
          if (this.st === 'lurk') { this.st = 'dark-tell'; this.stT = 0; this.aim = [W.pl.x, W.pl.y]; say('a false light!', () => [W.pl.x, W.pl.y - 30], { style: 'scared', life: 1.4 }); }
          setTimeout(() => { if (!this.defeated) this.addFake(); }, 3000);
          return true;
        },
      };
      this.lures.push(l);
      if (!real) W.targets.push(l);
    }
  }
  private addFake() {
    const l = this.lures.find(q => q.dead && !q.real);
    if (!l) return;
    l.dead = false; l.x = this.cx + rand.range(-400, 400); l.y = this.cy + rand.range(-120, 120);
  }
  private relocate() {
    const real = this.lures[0];
    real.x = this.cx + rand.range(-420, 420); real.y = this.cy + rand.range(-140, 120);
    bubbles(this.body.hx, this.body.hy, 16, 10);
  }
  private headTo(tx: number, ty: number, sp: number, dt: number, stiff = 0.1) {
    const b = this.body, dx = tx - b.hx, dy = ty - b.hy, d = Math.hypot(dx, dy);
    if (d < 0.5) return;
    const st = Math.min(d, sp * dt);
    b.moveHead(b.hx + (dx / d) * st, b.hy + (dy / d) * st, stiff);
  }
  update(dt: number) {
    this.tick(dt);
    this.stT += dt;
    const b = this.body, p = W.pl, bx = this.box;
    const fear = has('fear') ? 0.4 : 0;
    b.jaw = 0.1;
    this.shielded = false;
    const coilPt = (a: number): [number, number] => [this.cx + Math.cos(a) * (bx.x1 - bx.x0) * 0.36, this.cy + Math.sin(a * 2) * (bx.y1 - bx.y0) * 0.22 + Math.sin(a) * 40];
    switch (this.st) {
      case 'rise':
        this.shielded = true;
        this.headTo(this.cx, this.cy, 120, dt);
        if (this.stT > 2.6) { this.st = 'coil'; this.stT = 0; }
        break;
      case 'coil': {
        this.ang += dt * 0.55;
        const [tx, ty] = coilPt(this.ang);
        this.headTo(tx, ty, 190, dt);
        if (this.stT > 3.2 - this.phase * 0.4) { this.st = 'tell'; this.stT = 0; sfx('roar', 0.8, 0.5, b.hx); }
        break;
      }
      case 'tell':
        // the gill fronds flare (glow), the head draws back and turns to you
        b.jaw = 0.5;
        this.aim = [p.x, p.y];
        this.headTo(b.hx - Math.sign(p.x - b.hx) * 30, b.hy - 10, 50, dt);
        if (this.stT > 0.8 + fear) { this.st = 'strike'; this.stT = 0; sfx('whoosh', 1, 0.5, b.hx); }
        break;
      case 'strike': {
        b.jaw = 1;
        const dx = this.aim[0] - b.hx, dy = this.aim[1] - b.hy, d = Math.hypot(dx, dy);
        this.headTo(this.aim[0] + (dx / (d || 1)) * 40, this.aim[1] + (dy / (d || 1)) * 40, 460, dt, 0.25);
        if (Math.hypot(p.x - b.hx, p.y - b.hy) < p.rad + 14) { if (p.hurt(26, b.hx, b.hy, { knock: 260 })) { sfx('croc', 1, 0.5, b.hx); this.st = 'recover'; this.stT = 0; } }
        if (this.stT > 0.55) { this.st = 'recover'; this.stT = 0; this.strikes++; }
        break;
      }
      case 'recover':
        b.jaw = 0.3;
        this.headTo(b.hx, b.hy + 14, 30, dt);
        if (this.stT > 1.1 + fear) { this.st = this.phase >= 2 && this.strikes % 2 === 0 ? 'pull' : 'coil'; this.stT = 0; }
        break;
      case 'pull': {
        // to one wall, at the depth it will charge
        this.chargeDir = p.x > this.cx ? -1 : 1;
        const wx = this.chargeDir > 0 ? bx.x0 + 60 : bx.x1 - 60;
        if (this.stT < 0.05) this.chargeY = clamp(p.y, bx.y0 + 40, bx.y1 - 40);
        this.headTo(wx, this.chargeY, 260, dt);
        if (Math.hypot(b.hx - wx, b.hy - this.chargeY) < 8 || this.stT > 3) { this.st = 'aim'; this.stT = 0; sfx('thunder', 0.4, 0.5); }
        break;
      }
      case 'aim':
        // the trench rumbles; the line of light shows where it will come
        W.sc.st.shake(1.2, 0.1);
        b.jaw = 0.6;
        this.headTo(b.hx - this.chargeDir * 6, this.chargeY, 20, dt);
        if (this.stT > 1.2 + fear) { this.st = 'charge'; this.stT = 0; sfx('roar', 1, 0.4); }
        break;
      case 'charge': {
        b.jaw = 0.9;
        const tx = this.chargeDir > 0 ? bx.x1 - 50 : bx.x0 + 50;
        this.headTo(tx, this.chargeY + Math.sin(this.stT * 6) * 6, 560, dt, 0.3);
        if (Math.hypot(p.x - b.hx, p.y - b.hy) < p.rad + 18) p.hurt(30, b.hx, b.hy, { knock: 300 });
        if (W.sc.solid(b.hx + this.chargeDir * 20, b.hy) || Math.abs(b.hx - tx) < 8 || this.stT > 4) {
          this.st = 'stunned'; this.stT = 0; this.charges++;
          W.sc.st.shake(9, 0.7); silt(b.hx, b.hy, 30, 3); sfx('shipCrash', 0.6, 0.7);
          say('STUNNED - BITE!', () => [b.hx, b.hy - 30], { style: 'shout', life: 1.8 });
        }
        break;
      }
      case 'stunned':
        b.jaw = 0.5;
        this.headTo(b.hx - this.chargeDir * 2, b.hy + 10, 12, dt);
        if (this.stT > 2.8 + fear) { this.st = this.charges % 2 ? 'pull' : 'coil'; this.stT = 0; }
        break;
      case 'lurk': {
        // the dark phase: it drifts in the black behind its lure
        const L = this.lures[0];
        L.t += dt;
        L.x += Math.sin(L.t * 0.4) * 18 * dt; L.y += Math.cos(L.t * 0.5) * 10 * dt;
        this.headTo(L.x, L.y, 140, dt);
        this.shielded = Math.hypot(b.hx - L.x, b.hy - L.y) > 30;
        if (this.stT > 7) { this.st = 'dark-tell'; this.stT = 0; this.aim = [p.x, p.y]; }
        break;
      }
      case 'dark-tell':
        b.jaw = 0.6;
        if (this.stT > 0.7 + fear) { this.st = 'dark-strike'; this.stT = 0; sfx('roar', 1, 0.5); this.aim = [p.x, p.y]; }
        break;
      case 'dark-strike': {
        b.jaw = 1;
        this.headTo(this.aim[0], this.aim[1], 480, dt, 0.25);
        if (Math.hypot(p.x - b.hx, p.y - b.hy) < p.rad + 14) p.hurt(24, b.hx, b.hy, { knock: 240 });
        if (this.stT > 0.7) { this.st = 'lurk'; this.stT = 0; this.relocate(); }
        break;
      }
      case 'dead':
        this.shielded = true;
        b.jaw = 0.4;
        this.headTo(b.hx + 2, b.hy + 30, 30, dt, 0.05);
        if (this.stT > 4) this.dead = true;
        break;
    }
    // the lures drift
    for (const l of this.lures) {
      if (l.real || l.dead) continue;
      l.t += dt;
      l.vx = damp(l.vx, Math.sin(l.t * 0.6) * 20, 1, dt); l.vy = damp(l.vy, Math.cos(l.t * 0.4) * 12, 1, dt);
      l.x = clamp(l.x + l.vx * dt, bx.x0 + 30, bx.x1 - 30); l.y = clamp(l.y + l.vy * dt, bx.y0 + 20, bx.y1 - 20);
    }
    W.sc.dark = damp(W.sc.dark, this.phase === 3 && this.st !== 'dead' ? 0.86 : 0.15, 1.2, dt);
    // the body brushes you aside when it is moving fast
    if (this.st === 'coil' || this.st === 'charge') {
      const [i, d] = b.nearest(p.x, p.y, 20);
      if (d < b.radiusAt(i) + p.rad) { const q = b.pts[i]; p.vx += (p.x - q[0]) * 6; p.vy += (p.y - q[1]) * 6; if (this.st === 'charge') p.hurt(8, q[0], q[1], { knock: 120 }); }
    }
    // the bite lands on the head and the gills
    const [hx, hy] = p.head();
    const [i] = b.nearest(hx, hy, 0, 16);
    this.x = b.pts[i][0]; this.y = b.pts[i][1];
    this.rad = b.radiusAt(i) * 1.4;
    void impact; void G;
  }
  draw(r: Renderer) {
    if (this.dead) return;
    const b = this.body;
    const dark = W.sc.dark;
    const seen = W.pulse > 0;
    const tint = dark > 0.5 && !seen ? packColor(0.25, 0.28, 0.32, 1) : 0xffffffff;
    b.draw(r, { flash: this.flash, tint });
    // gill fronds flare on the tell
    if (this.st === 'tell' || this.st === 'aim' || this.st === 'dark-tell') r.fxDraw(A.glow, b.pts[6][0], b.pts[6][1], 0.8, 0.8, 0, packColor(1, 0.25, 0.25, 1), 1.6 + Math.sin(this.stT * 25) * 0.6);
    // the charge's line of light
    if (this.st === 'aim') {
      r.emissive(1);
      const off = (this.stT * 80) % 10;
      for (let x = this.box.x0 + off; x < this.box.x1; x += 10) r.rect(Math.round(x), Math.round(this.chargeY), 4, 1, packColor(1, 0.4, 0.3, 1));
      r.emissive();
    }
    if (this.st === 'stunned') for (let i = 0; i < 4; i++) { const a = G.time * 5 + i * 1.6; r.emissive(1); r.rect(Math.round(b.hx + Math.cos(a) * 16), Math.round(b.hy - 22 + Math.sin(a) * 5), 2, 2, packColor(1, 0.95, 0.6, 1)); r.emissive(); }
    // the lures (and the real one at its head)
    for (const l of this.lures) {
      if (l.dead) continue;
      const x = l.real ? b.hx + b.facing * 8 : l.x, y = l.real ? b.hy - 10 : l.y;
      const k = 1 + Math.sin(G.time * 3 + l.t) * 0.3;
      r.fxDraw(A.glow, x, y, 0.35, 0.35, 0, packColor(0.6, 1, 0.85, 1), 2.4 * k);
      r.light(x, y, 90, 0.5, 1, 0.8, 1.2 * k);
      r.emissive(1); r.rect(Math.round(x), Math.round(y), 2, 2, packColor(0.85, 1, 0.95, 1)); r.emissive();
      if (l.real && (seen || has('cunning'))) r.fxDraw(A.glow, this.x, this.y, 0.3, 0.3, 0, packColor(1, 0.85, 0.4, 1), 1.5);
    }
    if (this.phase < 3) for (const g of b.glowPoints()) r.light(g[0], g[1], 30, g[2], g[3], g[4], g[5] * 0.6);
  }
}
