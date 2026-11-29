// Mangō, boss 3: the tukutuku moray, in the dark of the caves under the drop-off. It waits in one of the
// crevices round its chamber with only its head out, mouth working. Pass in front and its eyes catch
// the light (the tell) and it lunges: if it gets you it grips, and you twist free (mash A and D in
// turn) or it shakes you hard. A lunge that misses leaves its neck stretched out of the crevice: bite
// behind the head. Bait works better: drop a dead fish by a crevice and it comes out to feed on it,
// neck exposed, and goes back into a different crevice after.

import type { Renderer } from '../../gfx/renderer';
import { packColor } from '../../gfx/renderer';
import { clamp, rand } from '../../core/math';
import { Boss } from './base';
import { SnakeBody } from './snakebody';
import { MORAY } from '../art/snakes';
import { W } from '../world';
import type { HitKind } from '../world';
import type { Den } from '../map';
import { has } from '../skills';
import { sfx, bubbles, silt, blood } from '../fx';
import { say } from '../ui/text';
import { Mash } from '../ui/qte';
import { A } from '../core';

type St = 'lurk' | 'tell' | 'lunge' | 'grip' | 'over' | 'stunned' | 'feed' | 'retreat' | 'move' | 'dead';
export interface Bait { x: number; y: number; eaten: boolean; resting: boolean }

export class Moray extends Boss {
  name = 'The Tukutuku Moray';
  sub = 'bait it out - bite behind the head';
  body: SnakeBody;
  st: St = 'lurk';
  stT = 0;
  cur: Den;
  qte: Mash | null = null;
  baits: Bait[] = [];
  private aim: [number, number] = [0, 0];
  private feedOn: Bait | null = null;
  private gripT = 0;
  constructor(readonly dens: Den[]) {
    super(280);
    this.cur = dens[0];
    this.body = new SnakeBody(MORAY, this.cur.x, this.cur.y, 1, 300, 300);
    this.tuck(this.cur);
    this.body.mask = (x, y) => W.sc.map.cell(x, y) === 1;
    this.rad = 8; this.xp = 200; this.food = 22;
  }
  private dir(d: Den): [number, number] { return [Math.cos(d.face), Math.sin(d.face)]; }
  private mouth(d: Den, out = 1.4): [number, number] { const [fx, fy] = this.dir(d); return [d.x + fx * d.r * out, d.y + fy * d.r * out]; }
  /** the body laid back into the crevice, the head at its mouth */
  private tuck(d: Den, out = 0.9) {
    const [fx, fy] = this.dir(d);
    const [mx, my] = this.mouth(d, out);
    this.body.layAlong(s => [mx - fx * s * 0.25, my - fy * s * 0.25 + Math.sin(s * 0.2) * 1]);
  }
  protected mult(_k: HitKind) { return this.st === 'over' || this.st === 'stunned' || this.st === 'feed' ? 2 : 1; }
  protected onHit(_d: number, kind: HitKind) {
    if (kind === 'bleed') return;
    sfx('roar', 0.3, 1.5, this.x);
    if (this.st === 'lunge') { this.st = 'over'; this.stT = 0.4; }
  }
  protected onDefeat() {
    this.st = 'dead'; this.stT = 0; this.qte = null; W.pl.held = false;
    say('The moray sags out of its crevice.', () => [this.x, this.y - 16], { style: 'tell', life: 3 });
    blood(this.x, this.y, 16, 1.2);
  }
  update(dt: number) {
    this.tick(dt);
    this.stT += dt;
    const b = this.body, p = W.pl;
    const fear = has('fear') ? 0.35 : 0;
    const d = this.cur, [fx, fy] = this.dir(d), [mx, my] = this.mouth(d);
    b.jaw = 0.15 + Math.max(0, Math.sin(this.t * 2.2)) * 0.2;
    this.shielded = true;
    // bait by a crevice draws it out
    if (this.st === 'lurk' || this.st === 'move') {
      for (const bt of this.baits) {
        if (bt.eaten || !bt.resting) continue;
        let best: Den | null = null, bd = 95;
        for (const q of this.dens) { const [qx, qy] = this.mouth(q); const dd = Math.hypot(bt.x - qx, bt.y - qy); if (dd < bd) { bd = dd; best = q; } }
        if (best) {
          if (best !== this.cur) { this.cur = best; this.tuck(best); const [qx, qy] = this.mouth(best); bubbles(qx, qy, 8, 5); }
          this.feedOn = bt; this.st = 'feed'; this.stT = 0;
          say('It smells the bait...', () => [bt.x, bt.y - 14], { style: 'whisper', life: 2 });
          break;
        }
      }
    }
    switch (this.st) {
      case 'lurk': {
        this.tuck(d, 0.9 + Math.sin(this.t * 1.3) * 0.25);
        const dx = p.x - mx, dy = p.y - my, dist = Math.hypot(dx, dy);
        const front = (dx * fx + dy * fy) / (dist || 1);
        if (dist < 92 && front > 0.2 && this.stT > 1 && p.visible) { this.st = 'tell'; this.stT = 0; sfx('roar', 0.4, 0.7, mx); bubbles(mx, my, 4, 3); }
        break;
      }
      case 'tell':
        this.tuck(d, 1.3);
        this.aim = [p.x, p.y];
        b.jaw = 0.7;
        if (this.stT > 0.55 + fear) {
          this.st = 'lunge'; this.stT = 0; sfx('whoosh', 0.8, 0.7, mx);
          // the reach of the lunge
          const ax = this.aim[0] - mx, ay = this.aim[1] - my, an = Math.hypot(ax, ay) || 1, L = Math.min(an + 10, 118);
          this.aim = [mx + (ax / an) * L, my + (ay / an) * L];
        }
        break;
      case 'lunge': {
        this.shielded = false;
        b.jaw = 1;
        const ax = this.aim[0] - b.hx, ay = this.aim[1] - b.hy, an = Math.hypot(ax, ay);
        const st = Math.min(an, 420 * dt);
        if (an > 0.5) b.moveHead(b.hx + (ax / an) * st, b.hy + (ay / an) * st, 0.4);
        this.unspool(d);
        if (Math.hypot(p.x - b.hx, p.y - b.hy) < p.rad + 8 && p.dashT <= 0) {
          // the grip
          this.st = 'grip'; this.stT = 0; this.gripT = 0;
          p.held = true; p.roll = null;
          W.sc.st.shake(5, 0.4); sfx('croc', 0.9, 0.7, b.hx);
          blood(p.x, p.y, 10, 1);
          this.qte = new Mash({ key: 'AD', label: 'A|D', code: ['KeyA', 'ArrowLeft'], alt: ['KeyD', 'ArrowRight'], need: 10, time: 3.2, at: () => [p.x, p.y + p.len * 0.75] });
          say('IT HAS YOU - TWIST FREE!', () => [p.x, p.y - p.len], { style: 'shout', life: 2 });
        } else if (an < 1 || this.stT > 0.5) { this.st = 'over'; this.stT = 0; say('overreached!', () => [b.hx, b.hy - 10], { life: 1 }); }
        break;
      }
      case 'grip': {
        this.shielded = false;
        b.jaw = 0.35;
        // shaking you side to side
        const sh = Math.sin(this.stT * 18) * 3;
        p.x = b.hx + sh; p.y = b.hy + Math.cos(this.stT * 14) * 2; p.vx = p.vy = 0;
        this.gripT += dt;
        if (this.gripT > 0.5) { this.gripT = 0; if (!p.locked) { p.hurtT = 0; p.hurt(5, b.hx, b.hy, { knock: 0 }); p.hurtT = 0; } }
        this.qte!.update(dt);
        if (this.qte!.done) {
          p.held = false;
          const ok = this.qte!.ok;
          this.qte = null;
          const [gx, gy] = [-fx, -fy];
          if (ok) {
            p.vx = -gx * -160; p.vy = -gy * -160;
            p.vx = fx * 160; p.vy = fy * 160;
            this.st = 'stunned'; this.stT = 0;
            say('Free! Bite behind its head!', () => [p.x, p.y - p.len], { style: 'shout', life: 1.6 });
          } else {
            p.hurtT = 0; p.hurt(18, b.hx, b.hy, { knock: 220 });
            this.st = 'retreat'; this.stT = 0;
          }
        }
        break;
      }
      case 'over':
      case 'stunned':
        this.shielded = false;
        b.jaw = 0.4;
        if (this.stT > (this.st === 'stunned' ? 1.9 : 1.4) + fear) { this.st = 'retreat'; this.stT = 0; }
        break;
      case 'feed': {
        this.shielded = this.stT < 0.4;
        const bt = this.feedOn!;
        const ax = bt.x - b.hx, ay = bt.y - b.hy, an = Math.hypot(ax, ay);
        if (an > 2) b.moveHead(b.hx + (ax / an) * Math.min(an, 160 * dt), b.hy + (ay / an) * Math.min(an, 160 * dt), 0.3);
        this.unspool(d);
        b.jaw = an < 6 ? 0.3 + Math.abs(Math.sin(this.stT * 8)) * 0.6 : 0.8;
        if (an < 6 && Math.floor(this.stT * 4) !== Math.floor((this.stT - dt) * 4)) { sfx('munch', 0.4, 0.7, bt.x); bubbles(bt.x, bt.y, 1); }
        if (this.stT > 3.2 + fear) { bt.eaten = true; this.feedOn = null; this.st = 'retreat'; this.stT = 0; }
        break;
      }
      case 'retreat': {
        this.shielded = this.stT > 0.3;
        const ax = mx - b.hx, ay = my - b.hy, an = Math.hypot(ax, ay);
        if (an > 2) b.moveHead(b.hx + (ax / an) * Math.min(an, 200 * dt), b.hy + (ay / an) * Math.min(an, 200 * dt), 0.3);
        if (an <= 2 || this.stT > 1.2) {
          // half the time it shifts to another crevice
          if (rand.chance(0.6)) { this.st = 'move'; this.stT = 0; bubbles(mx, my, 6, 4); }
          else { this.st = 'lurk'; this.stT = 0; this.tuck(d); }
        }
        break;
      }
      case 'move':
        // gone inside the rock, coming out somewhere else
        this.tuck(d, -2);
        if (this.stT > 1.4) {
          const opts = this.dens.filter(q => q !== this.cur);
          this.cur = opts[rand.int(0, opts.length - 1)];
          this.tuck(this.cur); this.st = 'lurk'; this.stT = 0;
          const [qx, qy] = this.mouth(this.cur); bubbles(qx, qy, 8, 4); silt(qx, qy, 4);
        }
        break;
      case 'dead':
        this.shielded = true;
        b.jaw = 0.5;
        b.moveHead(b.hx + Math.sin(this.stT * 2) * 0.3, b.hy + dt * 10, 0.2);
        if (this.stT > 3) this.dead = true;
        break;
    }
    // only the neck behind the head can be bitten
    const [hx, hy] = p.head();
    const [i] = b.nearest(hx, hy, 6, 26);
    this.x = b.pts[i][0]; this.y = b.pts[i][1];
    this.rad = b.radiusAt(i) * 1.5;
    void clamp;
  }
  /** the body pays out of the crevice behind the head (the tail stays inside) */
  private unspool(d: Den) {
    const [fx, fy] = this.dir(d);
    const pts = this.body.pts, n = pts.length;
    const [mx, my] = this.mouth(d, 0.2);
    // past the point where the body leaves the rock, it lies back along the crevice
    let out = 0;
    for (let i = 1; i < n; i++) {
      const p = pts[i];
      const along = (p[0] - mx) * fx + (p[1] - my) * fy;
      if (along < 0 || out > 0) { out++; p[0] = mx - fx * out * 0.3; p[1] = my - fy * out * 0.3; }
    }
  }
  draw(r: Renderer) {
    if (this.dead) return;
    const pulse = has('cunning') && !this.shielded;
    this.body.draw(r, { flash: this.flash });
    const [ex, ey] = [this.body.hx, this.body.hy];
    if (this.st === 'tell') {
      // the eyes catch the light
      r.fxDraw(A.glow, ex, ey - 2, 0.3, 0.3, 0, packColor(0.9, 1, 0.6, 1), 1.8 + Math.sin(this.stT * 30));
    } else if (this.st === 'lurk' && Math.floor(this.t * 0.8) % 3 === 0) r.fxDraw(A.glow, ex, ey - 2, 0.12, 0.12, 0, packColor(0.9, 1, 0.6, 1), 0.8);
    if (pulse || this.st === 'over' || this.st === 'stunned') {
      // the weak point behind the head, marked
      const R = 5 + (Math.floor(this.t * 6) % 2);
      r.emissive(1);
      for (let a = 0; a < 6.28; a += 0.5) r.rect(Math.round(this.x + Math.cos(a) * R), Math.round(this.y + Math.sin(a) * R), 1, 1, packColor(1, 0.85, 0.4, 1));
      r.emissive();
    }
  }
}
