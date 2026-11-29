// Mangō, boss 2: the ember-lipped krait. A banded sea snake that lives in the holes of the far reef.
// It comes out of one hole (bubbles and a puff of silt at the hole first: that is where), hunts you in
// the open with a weaving swim, rears back with its jaw open (the tell) and strikes: the bite is venom,
// hurting over time. It tires in the open and makes for the nearest hole; get to that hole first and it
// is cornered, coiling in a panic where every bite counts double. Bitten in the open it bolts for a hole
// and comes out of a different one.

import type { Renderer } from '../../gfx/renderer';
import { packColor } from '../../gfx/renderer';
import { clamp, rand } from '../../core/math';
import { Boss } from './base';
import { SnakeBody } from './snakebody';
import { KRAIT } from '../art/snakes';
import { W } from '../world';
import type { HitKind } from '../world';
import type { Den } from '../map';
import { has } from '../skills';
import { sfx, bubbles, silt, blood } from '../fx';
import { say } from '../ui/text';
import { G, A } from '../core';

type St = 'hide' | 'tell' | 'emerge' | 'hunt' | 'rear' | 'strike' | 'flee' | 'cornered' | 'dead';

export class Krait extends Boss {
  name = 'The Ember-lipped Krait';
  sub = 'venom - corner it at its holes';
  body: SnakeBody;
  st: St = 'hide';
  stT = 0;
  cur: Den;
  next: Den | null = null;
  private out = 0;
  private hitsOut = 0;
  private aim: [number, number] = [0, 0];
  private wob = 0;
  constructor(readonly dens: Den[]) {
    super(130);
    this.cur = dens[0];
    this.body = new SnakeBody(KRAIT, this.cur.x, this.cur.y, 1, 200, 200);
    this.stack(this.cur);
    this.body.mask = (x, y) => W.sc.map.cell(x, y) === 1;
    this.shielded = true;
    this.rad = 6;
    this.xp = 120; this.food = 16;
  }
  private stack(d: Den) { for (const p of this.body.pts) { p[0] = d.x; p[1] = d.y; } }
  private mouth(d: Den): [number, number] { return [d.x + Math.cos(d.face) * d.r * 1.6, d.y + Math.sin(d.face) * d.r * 1.6]; }
  protected mult(_k: HitKind) { return this.st === 'cornered' ? 2 : 1; }
  protected onHit(_d: number, kind: HitKind) {
    if (kind === 'bleed') return;
    this.hitsOut++;
    sfx('hiss', 0.6, 1.4, this.x);
    if (this.st !== 'cornered' && (this.hitsOut >= 2 || rand.chance(0.35))) this.flee();
  }
  protected onDefeat() {
    this.st = 'dead'; this.stT = 0; this.shielded = false;
    say('The krait goes limp.', () => [this.x, this.y - 14], { style: 'tell', life: 3 });
    blood(this.x, this.y, 14, 1);
  }
  private flee() {
    // the nearest hole to it
    let best = this.dens[0], bd = 1e9;
    for (const d of this.dens) { const [mx, my] = this.mouth(d); const dd = Math.hypot(mx - this.body.hx, my - this.body.hy); if (dd < bd) { bd = dd; best = d; } }
    this.next = best; this.st = 'flee'; this.stT = 0;
  }
  update(dt: number) {
    this.tick(dt);
    this.stT += dt;
    const b = this.body, p = W.pl;
    const fear = has('fear') ? 0.4 : 0;
    const speed = 78 * clamp(1.1 - this.out / 16, 0.5, 1) * (this.stagger > 0 ? 0.3 : 1);
    b.jaw = 0;
    switch (this.st) {
      case 'hide':
        this.shielded = true;
        if (this.stT > 1.6) {
          // out of a different hole, not too far from you
          const opts = this.dens.filter(d => d !== this.cur).sort((a, c) => Math.abs(a.x - p.x) - Math.abs(c.x - p.x));
          this.next = opts[rand.int(0, Math.min(2, opts.length - 1))];
          this.st = 'tell'; this.stT = 0;
        }
        break;
      case 'tell': {
        // the hole it will come out of fizzes
        const [mx, my] = this.mouth(this.next!);
        if (rand.chance(dt * 18)) bubbles(mx, my, 1, 4);
        if (rand.chance(dt * 4)) silt(mx, my + 3, 2, 0.6);
        if (this.stT > 1.1 + fear) { this.cur = this.next!; this.stack(this.cur); this.st = 'emerge'; this.stT = 0; this.out = 0; this.hitsOut = 0; sfx('hiss', 0.5, 1.2, mx); }
        break;
      }
      case 'emerge': {
        this.shielded = false;
        const [mx, my] = this.mouth(this.cur);
        const tx = mx + Math.cos(this.cur.face) * 30, ty = my + Math.sin(this.cur.face) * 30;
        this.headTo(tx, ty, 90, dt);
        if (this.stT > 0.6) { this.st = 'hunt'; this.stT = 0; }
        break;
      }
      case 'hunt': {
        this.out += dt;
        this.wob += dt * 5;
        const dx = p.x - b.hx, dy = p.y - b.hy, d = Math.hypot(dx, dy) || 1;
        // weave toward you, keeping a little off
        const side = Math.sin(this.wob) * 18;
        this.headTo(p.x - (dx / d) * 30 + (-dy / d) * side, p.y - (dy / d) * 30 + (dx / d) * side, speed, dt);
        if (d < 56 && this.stT > 0.8 && this.stagger <= 0) { this.st = 'rear'; this.stT = 0; this.aim = [p.x, p.y]; sfx('hiss', 0.7, 0.9, b.hx); }
        if (this.out > 9 + rand.range(0, 2)) this.flee();
        break;
      }
      case 'rear': {
        // pulls its head back in an S, jaw open: the tell
        const dx = this.aim[0] - b.hx, dy = this.aim[1] - b.hy, d = Math.hypot(dx, dy) || 1;
        this.headTo(b.hx - (dx / d) * 14, b.hy - (dy / d) * 14 - 4, 40, dt);
        this.aim[0] += (p.x - this.aim[0]) * dt * 2; this.aim[1] += (p.y - this.aim[1]) * dt * 2;
        b.jaw = 0.6;
        if (this.stT > 0.45 + fear) { this.st = 'strike'; this.stT = 0; sfx('whoosh', 0.6, 1.6, b.hx); }
        break;
      }
      case 'strike': {
        b.jaw = 1;
        const dx = this.aim[0] - b.hx, dy = this.aim[1] - b.hy, d = Math.hypot(dx, dy) || 1;
        const step = Math.min(d, 300 * dt);
        b.moveHead(b.hx + (dx / d) * step, b.hy + (dy / d) * step);
        if (Math.hypot(p.x - b.hx, p.y - b.hy) < p.rad + 6) {
          if (p.hurt(6, b.hx, b.hy, { venom: 4, knock: 90 })) say('venom!', () => [p.x, p.y - p.len * 0.6], { style: 'scared', life: 1.2 });
          this.st = 'hunt'; this.stT = 0;
        }
        if (this.stT > 0.32 || d < 3) { this.st = 'hunt'; this.stT = -0.4; }
        break;
      }
      case 'flee': {
        const d = this.next!;
        const [mx, my] = this.mouth(d);
        // cornered: you hold the hole
        if (Math.hypot(p.x - mx, p.y - my) < 34 + p.len * 0.3 && Math.hypot(b.hx - mx, b.hy - my) < 70) {
          this.st = 'cornered'; this.stT = 0;
          say('CORNERED!', () => [b.hx, b.hy - 14], { style: 'shout', life: 1.4 });
          sfx('emoteSurprise', 0.5, 0.8);
          break;
        }
        this.headTo(mx, my, speed * 1.5, dt);
        if (Math.hypot(b.hx - mx, b.hy - my) < 5) {
          this.headTo(d.x, d.y, speed * 1.5, dt);
          this.cur = d; this.stack(d); this.st = 'hide'; this.stT = 0;
          bubbles(mx, my, 8, 4); silt(mx, my, 6);
        }
        break;
      }
      case 'cornered': {
        // panicking in the open, coiling round on itself
        const a = this.stT * 7;
        this.headTo(b.hx + Math.cos(a) * 10, b.hy + Math.sin(a) * 6, 60, dt);
        b.jaw = Math.sin(this.stT * 12) > 0 ? 0.5 : 0;
        if (this.stT > 2.2) {
          const others = this.dens.filter(q => q !== this.next).sort((q, c) => Math.hypot(q.x - b.hx, q.y - b.hy) - Math.hypot(c.x - b.hx, c.y - b.hy));
          this.next = others[0]; this.st = 'flee'; this.stT = 0;
        }
        break;
      }
      case 'dead':
        this.shielded = true;
        b.moveHead(b.hx + Math.sin(this.stT) * 0.2, b.hy + dt * 12);
        if (this.stT > 2.5) this.dead = true;
        break;
    }
    // the bite lands anywhere on the body: track the point nearest your snout
    const [hx, hy] = p.head();
    const [i] = b.nearest(hx, hy);
    this.x = b.pts[i][0]; this.y = b.pts[i][1];
    this.rad = Math.max(5, b.radiusAt(i) * 1.6);
    // touching the body is harmless, but the snake pushes you off it
  }
  private headTo(tx: number, ty: number, sp: number, dt: number) {
    const b = this.body;
    const dx = tx - b.hx, dy = ty - b.hy, d = Math.hypot(dx, dy);
    if (d < 0.5) return;
    const st = Math.min(d, sp * dt);
    let nx = b.hx + (dx / d) * st, ny = b.hy + (dy / d) * st;
    if (this.st !== 'tell' && this.st !== 'hide' && W.sc.solid(nx, ny) && this.st !== 'flee') { nx = b.hx; ny = b.hy - st; }
    b.moveHead(nx, ny);
  }
  draw(r: Renderer) {
    if (this.dead) return;
    if (this.st === 'hide' || this.st === 'tell') {
      // the eyes in the dark of the hole
      if (this.st === 'tell') {
        const [mx, my] = this.mouth(this.next!);
        if (Math.floor(this.stT * 6) % 2 === 0) { r.emissive(1); r.rect(Math.round(mx - 1), Math.round(my - 1), 1, 1, packColor(1, 0.6, 0.2, 1)); r.rect(Math.round(mx + 2), Math.round(my - 1), 1, 1, packColor(1, 0.6, 0.2, 1)); r.emissive(); }
        r.fxDraw(A.glow, mx, my, 0.3, 0.3, 0, packColor(1, 0.5, 0.2, 1), 0.5 + Math.sin(this.stT * 20) * 0.3);
      }
      return;
    }
    this.body.draw(r, { flash: this.flash });
    if (this.st === 'rear') r.fxDraw(A.glow, this.body.hx, this.body.hy, 0.25, 0.25, 0, packColor(1, 0.5, 0.2, 1), 1.4);
    if (this.st === 'cornered' && has('cunning')) r.fxDraw(A.glow, this.x, this.y, 0.2, 0.2, 0, packColor(1, 0.9, 0.4, 1), 1.2);
    void G;
  }
}
