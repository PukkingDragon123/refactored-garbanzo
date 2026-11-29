// Mangō: the sister. Born from the next case along the same stipe, the same species in rust and sand.
//
// As a pup (boss 1, the nursery duel over the crayfish): she circles, then goes still and arches (her
// body flashes, a dotted line shows where she is aiming) and lunges. Slip aside and she overshoots; if
// she hits the rock or misses badly she is dazed for a moment (stars round her head) and every bite
// counts double. Hurt enough, she starts feinting. Beaten, she flees with a torn fin.
//
// Grown (boss 4, the rival over the mating grounds): wider circles, feints (a short tell and a dart that
// stops short), real charges (a long tell, a red flash, a run right across the arena) that leave her
// flank open as she turns, and snapping passes when you are close.

import type { Renderer } from '../../gfx/renderer';
import { packColor } from '../../gfx/renderer';
import { clamp, rand } from '../../core/math';
import { Boss, SharkBody } from './base';
import { W } from '../world';
import type { HitKind } from '../world';
import { has } from '../skills';
import { sfx, impact, bubbles, silt, blood } from '../fx';
import { say } from '../ui/text';
import { G } from '../core';

type St = 'circle' | 'tell' | 'lunge' | 'recover' | 'dazed' | 'feint' | 'flee' | 'snap';

export class Sister extends Boss {
  name: string;
  body: SharkBody;
  st: St = 'circle';
  stT = 0;
  private aim: [number, number] = [0, 0];
  private orbit = rand.range(0, 6);
  private charge = false;
  private lunges = 0;
  private evadeCd = 0;
  constructor(x: number, y: number, readonly grown: boolean) {
    super(grown ? 360 : 90);
    this.name = grown ? 'Your sister, grown' : 'Your sister';
    this.sub = grown ? 'the rival for the mating grounds' : 'the nursery duel';
    this.body = new SharkBody('sister', grown ? 3 : 0, grown ? 70 : 24, x, y);
    this.x = x; this.y = y;
    this.rad = this.body.len * 0.22;
    this.food = 0; this.xp = grown ? 160 : 50;
  }
  get dmg() { return this.grown ? 16 : 7; }
  protected mult(_k: HitKind) { return this.st === 'dazed' ? 2 : 1; }
  protected onHit(_d: number, kind: HitKind) {
    if (kind === 'bite') {
      sfx('emoteAngry', 0.25, this.grown ? 0.7 : 1.2, this.x);
      // a bite in the middle of her tell knocks her out of it
      if (this.st === 'tell' || this.st === 'circle') {
        // she twists away from the bite
        this.st = 'recover'; this.stT = 0.3;
        const p = W.pl, a = Math.atan2(this.body.y - p.y, this.body.x - p.x);
        this.body.vx += Math.cos(a) * (this.grown ? 160 : 110); this.body.vy += Math.sin(a) * (this.grown ? 160 : 110);
      }
    }
  }
  protected onDefeat() {
    this.st = 'flee'; this.stT = 0;
    say(this.grown ? 'She turns away. The grounds are yours.' : 'She bolts, a fin torn.', () => [this.x, this.y - 20], { style: 'tell', life: 3 });
    blood(this.x, this.y, 16, 1);
  }
  update(dt: number) {
    this.tick(dt);
    const b = this.body, p = W.pl;
    this.stT += dt;
    const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy);
    const sp = this.grown ? 120 : 70;
    const R0 = this.grown ? 120 : 60;
    const tellT = (this.charge ? 0.95 : this.grown ? 0.55 : 0.7) + (has('fear') ? 0.3 : 0);
    b.gape = 0;
    switch (this.st) {
      case 'circle': {
        this.evadeCd -= dt;
        // too close: she slips aside
        if (d < (this.grown ? 60 : 34) && this.evadeCd <= 0 && rand.chance(0.6)) {
          this.evadeCd = this.grown ? 1.1 : 1.5;
          const s = rand.chance(0.5) ? 1 : -1, n = d || 1;
          b.vx += (-dy / n) * s * sp * 2.2 - (dx / n) * sp; b.vy += (dx / n) * s * sp * 2.2 - (dy / n) * sp;
          bubbles(b.x, b.y, 4, 3);
        }
        this.orbit += dt * (this.grown ? 0.9 : 1.2);
        const tx = p.x + Math.cos(this.orbit) * R0, ty = p.y + Math.sin(this.orbit) * R0 * 0.6;
        b.steer(tx, ty, sp, 3, dt);
        const wait = this.grown ? 1.6 : 2.1;
        if (this.stagger > 0) break;
        if (this.stT > wait + rand.range(0, 0.8)) {
          this.stT = 0;
          const feint = this.frac() < (this.grown ? 0.8 : 0.5) && rand.chance(0.4);
          this.charge = this.grown && !feint && rand.chance(0.5);
          if (this.grown && d < 70 && rand.chance(0.5)) { this.st = 'snap'; break; }
          this.st = feint ? 'feint' : 'tell';
          this.aim = [p.x + p.vx * 0.25, p.y + p.vy * 0.25];
          sfx('alert', 0.3, this.grown ? 0.7 : 1.3, b.x);
        }
        break;
      }
      case 'tell':
      case 'feint': {
        // she goes still and arches, nose on you; the line of her aim shows
        b.vx *= Math.exp(-5 * dt); b.vy *= Math.exp(-5 * dt);
        this.aim[0] += (p.x - this.aim[0]) * dt * 1.5; this.aim[1] += (p.y - this.aim[1]) * dt * 1.5;
        b.facing = this.aim[0] > b.x ? 1 : -1;
        b.pitch = clamp(Math.atan2(this.aim[1] - b.y, Math.abs(this.aim[0] - b.x)), -1.1, 1.1);
        b.gape = this.stT > tellT * 0.6 ? 1 : 0;
        const T = this.st === 'feint' ? 0.4 : tellT;
        if (this.stT > T) {
          const ax = this.aim[0] - b.x, ay = this.aim[1] - b.y, an = Math.hypot(ax, ay) || 1;
          const L = this.st === 'feint' ? sp * 2 : this.charge ? sp * 4.2 : sp * 3.4;
          b.vx = (ax / an) * L; b.vy = (ay / an) * L;
          sfx('whoosh', 0.8, this.grown ? 0.8 : 1.3, b.x);
          bubbles(b.x, b.y, 6, 4);
          this.st = this.st === 'feint' ? 'recover' : 'lunge';
          if (this.st === 'recover') { this.stT = -0.2; }
          else this.stT = 0;
          this.lunges++;
        }
        break;
      }
      case 'lunge': {
        b.gape = 2;
        const [hx, hy] = b.head();
        if (Math.hypot(p.x - hx, p.y - hy) < this.rad + p.rad + 2) {
          if (p.hurt(this.dmg, b.x, b.y, { knock: this.grown ? 200 : 140 })) { this.st = 'recover'; this.stT = 0.3; sfx('croc', 0.6, this.grown ? 1 : 1.6, b.x); }
        }
        b.vx *= Math.exp(-(this.charge ? 1.1 : 2.2) * dt); b.vy *= Math.exp(-(this.charge ? 1.1 : 2.2) * dt);
        if (this.stT > (this.charge ? 0.9 : 0.55)) { this.st = 'recover'; this.stT = 0; }
        break;
      }
      case 'snap': {
        // a close snapping pass (grown): a quick bite as she slides by
        b.steer(p.x, p.y, sp * 1.6, 5, dt);
        b.gape = this.stT > 0.2 ? 2 : 1;
        const [hx, hy] = b.head();
        if (this.stT > 0.2 && Math.hypot(p.x - hx, p.y - hy) < this.rad + p.rad) { p.hurt(this.dmg * 0.7, b.x, b.y); this.st = 'recover'; this.stT = 0.3; }
        if (this.stT > 0.7) { this.st = 'recover'; this.stT = 0.3; }
        break;
      }
      case 'recover':
        b.vx *= Math.exp(-2 * dt); b.vy *= Math.exp(-2 * dt);
        if (this.stT > (this.grown ? 1.1 : 0.9)) { this.st = 'circle'; this.stT = 0; }
        break;
      case 'dazed':
        b.vx *= Math.exp(-3 * dt); b.vy = b.vy * Math.exp(-3 * dt) + 6 * dt;
        if (this.stT > 1.6) { this.st = 'circle'; this.stT = 0; }
        break;
      case 'flee':
        b.steer(b.x + (b.x > p.x ? 300 : -300), b.y - 80, sp * 1.4, 2, dt);
        if (this.stT > 3) this.dead = true;
        break;
    }
    const hit = b.move(dt);
    // a lunge into the rock dazes her
    if (hit && this.st === 'lunge' && Math.hypot(b.vx, b.vy) > sp * 1.2) {
      this.st = 'dazed'; this.stT = 0;
      W.sc.st.shake(3, 0.25); silt(b.x, b.y, 10); sfx('land', 0.8, 0.7, b.x);
      say('dazed!', () => [this.x, this.y - this.rad - 10], { style: 'shout', life: 1.2 });
    }
    // overshooting a charge leaves her flank open while she turns
    if (this.st === 'recover' && this.charge && this.stT < 0.05 && !this.grown) this.st = 'dazed';
    this.x = b.x; this.y = b.y;
  }
  draw(r: Renderer) {
    if (this.dead) return;
    const b = this.body;
    const tell = this.st === 'tell' || this.st === 'feint';
    const pulse = tell && Math.floor(this.stT * (this.charge ? 14 : 9)) % 2 === 0;
    b.draw(r, this.flash, 0xffffffff, pulse ? (this.charge ? [1, 0.25, 0.15] : [1, 0.85, 0.5]) : null);
    if (tell) {
      // the aim: a dotted line from her snout to where she is going
      const [hx, hy] = b.head();
      const ax = this.aim[0] - hx, ay = this.aim[1] - hy, n = Math.hypot(ax, ay) || 1;
      r.emissive(0.9);
      const col = this.charge ? packColor(1, 0.3, 0.2, 1) : packColor(1, 0.9, 0.6, 1);
      const off = (G.time * 30) % 6;
      for (let s = off; s < Math.min(n, 200); s += 6) r.rect(Math.round(hx + (ax / n) * s), Math.round(hy + (ay / n) * s), 1, 1, col);
      r.emissive();
    }
    if (this.st === 'dazed') {
      // stars round her head
      for (let i = 0; i < 3; i++) {
        const a = G.time * 6 + i * 2.1;
        r.emissive(0.9);
        r.rect(Math.round(b.x + Math.cos(a) * 9), Math.round(b.y - this.rad - 5 + Math.sin(a) * 3), 1, 1, packColor(1, 0.95, 0.6, 1));
        r.emissive();
      }
    }
    void impact;
  }
}
