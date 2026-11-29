// Mangō: a snake's body for the bosses: a spine of points the head drags along (follow the leader),
// painted each frame by the serpent painter into a sprite just big enough for where the body is.

import type { Renderer } from '../../gfx/renderer';
import { packColor } from '../../gfx/renderer';
import { DynamicSprite } from '../../gfx/atlas';
import { SerpentPainter, followSpine, makeSpine } from '../../art/serpent';
import type { SerpentLook, SerpentState, EyeState } from '../../art/serpent';
import { G } from '../core';

export class SnakeBody {
  painter: SerpentPainter;
  pts: [number, number][];
  spacing: number;
  spr: DynamicSprite;
  facing = 1;
  jaw = 0;
  tongue = 0;
  eye: EyeState = 'open';
  wave = 0;
  glow = 1;
  private ox = 0;
  private oy = 0;
  private skip = 0;
  /** repaint every n frames (the big serpent) */
  every = 1;
  /** pixels where this is true are not drawn (the body inside the rock) */
  mask: ((x: number, y: number) => boolean) | null = null;
  constructor(readonly look: SerpentLook, x: number, y: number, facing: number, w: number, h: number) {
    this.painter = new SerpentPainter(look);
    this.spacing = look.length > 300 ? 3 : look.length > 150 ? 2 : 1.5;
    this.pts = makeSpine(x, y, facing, look.length, this.spacing);
    this.facing = facing;
    this.spr = new DynamicSprite(G.r, w, h, 0, 0);
  }
  get hx() { return this.pts[0][0]; }
  get hy() { return this.pts[0][1]; }
  /** move the head; the body follows; swim: a sideways wave sent down the body */
  moveHead(x: number, y: number, stiff = 0.12) {
    const d = Math.hypot(x - this.hx, y - this.hy);
    this.pts[0][0] = x; this.pts[0][1] = y;
    this.wave += d * 0.09;
    followSpine(this.pts, this.spacing, stiff);
    if (Math.abs(x - this.pts[3][0]) > 0.2) this.facing = x > this.pts[3][0] ? 1 : -1;
  }
  /** lay the whole body along a function of arc length (coils, dens) */
  layAlong(f: (s: number) => [number, number]) {
    for (let i = 0; i < this.pts.length; i++) { const [x, y] = f(i * this.spacing); this.pts[i][0] = x; this.pts[i][1] = y; }
    this.facing = this.pts[0][0] > this.pts[2][0] ? 1 : -1;
  }
  /** the spine point in [a, b) nearest (x, y): [index, distance] */
  nearest(x: number, y: number, a = 0, b = this.pts.length): [number, number] {
    let bi = a, bd = 1e9;
    for (let i = a; i < Math.min(b, this.pts.length); i += 2) { const d = Math.hypot(this.pts[i][0] - x, this.pts[i][1] - y); if (d < bd) { bd = d; bi = i; } }
    return [bi, bd];
  }
  radiusAt(i: number) { return this.painter.radiusAt(i / (this.pts.length - 1)) ; }
  draw(r: Renderer, o: { flash?: number; tint?: number; submerge?: number } = {}) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < this.pts.length; i += 3) { const [x, y] = this.pts[i]; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    if (x1 < r.visibleX0(80) || x0 > r.visibleX1(80)) return;
    const b = this.spr.buf;
    if (this.skip <= 0) {
      this.skip = this.every;
      this.ox = Math.floor((x0 + x1) / 2 - b.w / 2); this.oy = Math.floor((y0 + y1) / 2 - b.h / 2);
      const st: SerpentState = {
        pts: this.pts, facing: this.facing, jaw: this.jaw, tongue: this.tongue, legPhase: 0, legLift: 0, grounded: false,
        groundY: () => 1e9, flatten: 0, eye: this.eye, glow: this.glow, submerge: o.submerge, wet: 1,
      };
      this.painter.paint(b, st, this.ox, this.oy, G.time);
      if (this.mask) {
        const d = b.data, w = b.w;
        for (let i = 0; i < d.length; i++) if (d[i] >>> 24 && this.mask(this.ox + (i % w), this.oy + ((i / w) | 0))) d[i] = 0;
      }
      this.spr.upload();
    }
    this.skip--;
    r.draw(this.spr.frame, this.ox, this.oy, 1, 1, 0, o.tint ?? 0xffffffff);
    if (o.flash && o.flash > 0) r.fxDraw(this.spr.frame, this.ox, this.oy, 1, 1, 0, packColor(1, 0.95, 0.9, 1), 1.1, true);
  }
  glowPoints() { return this.painter.glowPoints({ pts: this.pts, facing: this.facing, jaw: this.jaw, tongue: 0, legPhase: 0, legLift: 0, grounded: false, groundY: () => 1e9, flatten: 0 }); }
}
