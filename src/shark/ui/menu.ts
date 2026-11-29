// Mangō: floating-word menus (the title, the pause, the death). The options are words in the water,
// no boxes: the chosen one burns ember and bobs, a little carved tooth points at it. W/S or the arrows
// and ENTER, or the mouse.

import { PixelBuffer } from '../../art/pixel';
import { G } from '../core';
import { blit, big } from './overlay';
import { sfx } from '../fx';
import { ramp, rd, fill, ink, spline } from './paint';

export interface Item { label: string; act: () => void; dim?: boolean }
let toothB: PixelBuffer | null = null;
function tooth(): PixelBuffer {
  if (!toothB) {
    const b = new PixelBuffer(9, 11);
    const IV = ramp('#5e4a32', '#8a7454', '#b49e78', '#d6c49c', '#eee0be', '#fff6dc');
    fill(b, spline([[1, 1], [8, 1], [7, 4], [5, 9], [4, 9], [2, 4]], 3), (x, y, _e, nx) => rd(IV, 3.4 - nx * 1.2 - y * 0.15, x, y));
    ink(b, 0xff0a0806);
    toothB = b;
  }
  return toothB;
}

export class WordMenu {
  sel = 0;
  private t = 0;
  private boxes: [number, number, number, number][] = [];
  private lm = [-1, -1];
  constructor(public items: Item[], public cx: () => number, public y0: () => number, public gap = 22) {}
  update(dt: number) {
    this.t += dt;
    const inp = G.input;
    const n = this.items.length;
    if (inp.hitRaw('down')) { this.sel = (this.sel + 1) % n; sfx('pageTurn', 0.2, 1.5); }
    if (inp.hitRaw('up')) { this.sel = (this.sel + n - 1) % n; sfx('pageTurn', 0.2, 1.5); }
    let clicked = false;
    if (inp.mx !== this.lm[0] || inp.my !== this.lm[1] || inp.mousePressed[0]) {
      this.lm = [inp.mx, inp.my];
      this.boxes.forEach(([x, y, w, h], i) => {
        if (inp.mx >= x - 6 && inp.mx < x + w + 6 && inp.my >= y - 3 && inp.my < y + h + 3) {
          if (this.sel !== i) sfx('pageTurn', 0.2, 1.5);
          this.sel = i;
          if (inp.mousePressed[0]) clicked = true;
        }
      });
    }
    if (inp.keyHit('Enter') || inp.keyHit('Space') || clicked) { sfx('uiOpen', 0.5); this.items[this.sel].act(); }
  }
  draw() {
    this.boxes = [];
    this.items.forEach((it, i) => {
      const on = i === this.sel;
      const b = big(it.label, { face: 'silk2', color: on ? '#ffc86a' : it.dim ? '#7a8a86' : '#e8f0dc', outline: '#04080a', depth: on ? 1 : 0, depthColor: '#4a1608' });
      const x = Math.round(this.cx() - b.w / 2), y = Math.round(this.y0() + i * this.gap + (on ? Math.sin(this.t * 5) * 1.5 : Math.sin(this.t * 1.5 + i) * 0.8));
      blit(b, x, y);
      if (on) blit(tooth(), x - 14, y + 1 + Math.round(Math.sin(this.t * 6)));
      this.boxes.push([x, y, b.w, b.h]);
    });
  }
}
