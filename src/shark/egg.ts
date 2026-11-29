// Mangō: the egg in the kelp (life stage 1). The case hangs tangled by its tendrils on a kelp stipe;
// the pup turns inside it, seen through the thin middle of the case. Wriggle (mash), twist the tendrils
// loose (steer), see off the crab that comes to eat the case (dodge its claw), then tear out.

import type { Renderer } from '../gfx/renderer';
import { packColor } from '../gfx/renderer';
import { rand } from '../core/math';
import { G, spr } from './core';
import { eggCase } from './art/egg';
import { sharkSprites } from './shark';
import { handFrames } from './prey';
import { PHASES } from './art/frames';
import { W } from './world';

export class EggCase {
  z = 26;
  shake = 0;
  tilt = 0;
  torn = false;
  wriggle = 0;
  /** the crab on the case: its x offset and the claw's raise 0..1 */
  crab: { x: number; raise: number; on: boolean; fall: number } = { x: -60, raise: 0, on: false, fall: 0 };
  cracks = 0;
  hidden = false;
  private t = 0;
  constructor(public x: number, public y: number) {}
  update(dt: number) {
    this.t += dt;
    this.shake = Math.max(0, this.shake - dt * 3);
    this.wriggle = Math.max(0, this.wriggle - dt * 1.5);
    if (this.crab.fall > 0) { this.crab.fall += dt; }
  }
  draw(r: Renderer) {
    if (this.hidden) return;
    const f = spr(this.torn ? 'egg:torn' : 'egg', () => eggCase(34, 16, this.torn));
    const sx = Math.round(Math.sin(this.t * 31) * this.shake * 2), sy = Math.round(Math.cos(this.t * 27) * this.shake);
    const x = Math.round(this.x + sx + Math.sin(this.t * 0.8) * 1), y = Math.round(this.y + sy);
    if (!this.torn) {
      // the pup curled inside, turning: dark through the case's window
      const pup = sharkSprites('mango', 0, 18);
      const ph = Math.floor(this.t * (4 + this.wriggle * 14)) % PHASES;
      const fr = pup.frame({ pitch: 0, phase: ph, gape: 0, roll: 1 + (Math.floor(this.t * 0.7) % 2) });
      r.draw(fr, x + Math.round(Math.sin(this.t * 1.7) * 2), y, Math.sin(this.t * 0.5) > 0 ? 1 : -1, 1, 0, packColor(0.62, 0.5, 0.38, 1));
    }
    r.draw(f, x, y, 1, 1, 0);
    // the crab climbing onto it, its claw raised to strike
    const c = this.crab;
    if (c.on || c.fall > 0) {
      const F = handFrames('crab');
      const fr = F[c.raise > 0.5 ? 2 : Math.floor(this.t * 6) % 2];
      const fy = c.fall > 0 ? c.fall * c.fall * 120 : 0;
      r.draw(fr, Math.round(this.x + c.x), Math.round(this.y + 4 + fy), 1, c.fall > 0 ? -1 : 1, 0);
    }
    void rand; void G; void W;
  }
}
