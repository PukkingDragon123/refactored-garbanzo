// Mangō: the title. The egg in the kelp at the edge of the nursery, the pup turning inside it; the
// name (MANGŌ, the macron cut by hand) hangs in the water over it, and the options float below.

import { audio } from '../../core/audio';
import { G, writeSave } from '../core';
import { W } from '../world';
import { EggCase } from '../egg';
import { blit, blitK, big, text } from './overlay';
import { WordMenu } from './menu';
import { STAGES } from '../skills';
import type { Life } from '../life';

export class Title {
  menu: WordMenu;
  egg: EggCase;
  private t = 0;
  constructor(readonly L: Life) {
    const sc = W.sc;
    const x = 150, fy = sc.root(x, 6);
    this.egg = new EggCase(x + 8, fy - 46);
    sc.main.add(this.egg);
    W.pl.visible = false; W.pl.locked = true;
    sc.focus.x = x + 90; sc.focus.y = fy - 60; sc.focus.lead = 0;
    const s = L.save;
    const items = [{ label: s.lives > 0 && s.heir ? 'A NEW LIFE (YOUR EGG)' : 'BEGIN A LIFE', act: () => L.newLife() }];
    if (s.bestStage > 1) items.push({ label: `CONTINUE - ${STAGES[s.bestStage].name.toUpperCase()}`, act: () => L.continueFrom(s.bestStage) });
    items.push({ label: s.sound ? 'SOUND  ON' : 'SOUND  OFF', act: () => this.sound() });
    this.menu = new WordMenu(items, () => G.r.VW / 2, () => G.r.VH * 0.6, 22);
    audio.masterVolume = s.sound ? 0.8 : 0;
  }
  private sound() {
    const s = this.L.save;
    s.sound = !s.sound;
    writeSave(s);
    audio.masterVolume = s.sound ? 0.8 : 0;
    const it = this.menu.items.find(i => i.label.startsWith('SOUND'))!;
    it.label = s.sound ? 'SOUND  ON' : 'SOUND  OFF';
  }
  update(dt: number) {
    this.t += dt;
    this.egg.update(dt);
    if (Math.floor(this.t * 0.5) !== Math.floor((this.t - dt) * 0.5)) this.egg.wriggle = 0.6;
    const sc = W.sc;
    sc.focus.x = this.egg.x + 100 + Math.sin(this.t * 0.07) * 12;
    this.menu.update(dt);
  }
  ui(_dt: number) {
    const VW = G.r.VW, VH = G.r.VH;
    // the name: Jersey at three pixels a pixel, the macron over the O laid by hand
    const word = big('MANGO', { face: 'jersey', color: '#fff0cc', outline: '#06121a', depth: 2, depthColor: '#06121a' });
    const k = 3;
    const x = Math.round(VW / 2 - (word.w * k) / 2), y = Math.round(VH * 0.16 + Math.sin(this.t * 1.1) * 2);
    blitK(word, x, y, k);
    const o = big('O', { face: 'jersey', color: '#fff0cc', outline: '#06121a', depth: 2, depthColor: '#06121a' });
    // the O's ink column span: find it in the word's own pixels (the last glyph)
    let top = word.h;
    for (let yy = 0; yy < word.h && top === word.h; yy++) for (let xx = word.w - o.w; xx < word.w; xx++) if (word.data[yy * word.w + xx] >>> 24) { top = yy; break; }
    const mx = x + (word.w - o.w + 3) * k, mw = (o.w - 8) * k, my = y + (top - 5) * k;
    const g = G.ctx;
    g.fillStyle = '#06121a'; g.fillRect(mx - k, my - k, mw + k * 2, k * 4);
    g.fillStyle = '#fff0cc'; g.fillRect(mx, my, mw, k);
    g.fillStyle = '#f2863a'; g.fillRect(mx, my + k, mw, k);
    const sub = big("a shark's life", { face: 'silk', color: '#bfeee0', outline: '#04080a' });
    blit(sub, Math.round(VW / 2 - sub.w / 2), y + word.h * k + 4);
    this.menu.draw();
    const keys = text('WASD swim   SPACE bite   SHIFT sprint   K dash   Q tail   F sense   TAB skills', { font: 'tiny', color: '#8fb0a8', outline: '#04080a' });
    blit(keys, Math.round(VW / 2 - keys.w / 2), VH - 16);
  }
}
