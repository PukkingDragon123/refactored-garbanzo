// Mangō: the pause words, the death (painted: the water darkens, a cracked tooth sinks, the words) and
// the ending: the old shark's body comes to rest on the trench floor and becomes a whale fall. The
// scavengers come (hagfish, crabs, worms), the flesh goes, the jaws and the backbone stay, the bacterial
// mats glow on the bones, and the life's numbers float up over it. Life feeding life.

import type { Renderer } from '../../gfx/renderer';
import { packColor } from '../../gfx/renderer';
import { PixelBuffer } from '../../art/pixel';
import { hex } from '../../art/color';
import { clamp, rand, hash2 } from '../../core/math';
import { audio } from '../../core/audio';
import { G, A } from '../core';
import { W } from '../world';
import { RUN, SKILLS } from '../skills';
import { sharkSprites } from '../shark';
import { handFrames } from '../prey';
import { blit, blitK, big, text } from './overlay';
import { WordMenu } from './menu';
import { ramp, rd, fill, ink, spline } from './paint';
import { silt } from '../fx';
import type { Life } from '../life';
import { Custom } from '../../world/props';
import { playTrack, stopTrack } from '../music';

function dim(alpha: number) {
  const g = G.ctx, VW = G.r.VW, VH = G.r.VH;
  g.fillStyle = `rgba(2,5,8,${alpha})`;
  for (let y = 0; y < VH; y++) g.fillRect(y % 2, y, VW, 1);
}

export class PauseMenu {
  menu: WordMenu;
  constructor(readonly L: Life) {
    this.menu = new WordMenu([
      { label: 'RESUME', act: () => { L.pause = null; } },
      { label: 'SKILL TREE', act: () => { L.pause = null; L.tree.open(); } },
      { label: 'RESTART THE STAGE', act: () => L.restartStage() },
      { label: 'TO THE TITLE', act: () => L.toTitle() },
    ], () => G.r.VW / 2, () => G.r.VH * 0.36, 22);
  }
  update(dt: number) {
    if (G.input.keyHit('Escape') || G.input.keyHit('KeyP')) { this.L.pause = null; return; }
    this.menu.update(dt);
  }
  ui(_dt: number) {
    dim(0.5);
    const b = big('STILL WATER', { face: 'jersey', color: '#e8f0dc', outline: '#04080a', depth: 2 });
    blitK(b, Math.round(G.r.VW / 2 - b.w), Math.round(G.r.VH * 0.12), 2);
    this.menu.draw();
    const lines = ['WASD / ARROWS  swim        SHIFT  sprint', 'SPACE / J / CLICK  bite (hold: death roll)', 'K / RIGHT CLICK  dash     Q  tail slap', 'F  electro-sense     TAB  skill tree'];
    lines.forEach((l, i) => { const t = text(l, { font: 'tiny', color: '#9ab8b0', outline: '#04080a' }); blit(t, Math.round(G.r.VW / 2 - t.w / 2), Math.round(G.r.VH * 0.74 + i * 9)); });
  }
}

/** a cracked tooth, sinking */
let crackT: PixelBuffer | null = null;
function crackedTooth(): PixelBuffer {
  if (!crackT) {
    const b = new PixelBuffer(30, 38);
    const IV = ramp('#2a2016', '#4a3e2c', '#6e6046', '#968662', '#bcae86', '#dcd0aa');
    fill(b, spline([[3, 2], [15, 1], [27, 2], [28, 7], [24, 15], [20, 24], [16, 35], [14, 35], [10, 24], [6, 15], [2, 7]], 5), (x, y, e, nx) => {
      // the crack running down through it
      const cx = 15 + Math.sin(y * 0.6) * 2 + (y > 18 ? (y - 18) * 0.2 : 0);
      if (Math.abs(x - cx) < 0.7 && y > 3) return 0;
      if (Math.abs(x - cx) < 1.6 && y > 3) return IV[0];
      return rd(IV, 3 - nx * 1.4 + (e < 1.2 ? 1 : 0) - y * 0.03, x, y);
    });
    ink(b, 0xff06080a);
    crackT = b;
  }
  return crackT;
}

export class DeathScreen {
  menu: WordMenu;
  private t = 0;
  constructor(readonly L: Life) {
    this.menu = new WordMenu([
      { label: 'LIVE IT AGAIN', act: () => L.restartStage() },
      { label: 'TO THE TITLE', act: () => L.toTitle() },
    ], () => G.r.VW / 2, () => G.r.VH * 0.64, 22);
    audio.setMusic('none');
  }
  update(dt: number) { this.t += dt; if (this.t > 1) this.menu.update(dt); }
  ui(_dt: number) {
    const k = clamp(this.t / 1.2);
    dim(0.6 * k);
    const VW = G.r.VW, VH = G.r.VH;
    blit(crackedTooth(), Math.round(VW / 2 - 15), Math.round(VH * 0.1 + Math.min(this.t, 2) * 12));
    if (this.t > 0.5) {
      const b = big('TAKEN BEFORE YOUR TIME', { face: 'jersey', color: '#e8c8b0', outline: '#04080a', depth: 2, depthColor: '#2a0608' });
      blit(b, Math.round(VW / 2 - b.w / 2), Math.round(VH * 0.42));
      const s = text('the sea gives every life a chance. take it again from the start of this stage.', { font: 'body', color: '#9ab8b0', outline: '#04080a' });
      blit(s, Math.round(VW / 2 - s.w / 2), Math.round(VH * 0.42) + b.h + 4);
    }
    if (this.t > 1) this.menu.draw();
  }
}

// ------------------------------------------------------------------ the ending
const BONE = ramp('#3a3226', '#5c5240', '#827660', '#a89c82', '#cac0a4', '#e8e0c8');
/** the shark's skeleton as a whale fall leaves it: the jaws, the gill arches, the long string of vertebrae */
function skeleton(len: number): PixelBuffer {
  const b = new PixelBuffer(len + 8, 26);
  const y0 = 17;
  for (let i = 0; i < len * 0.78; i += 3) {
    const x = 4 + i, h = Math.max(2, 5 - Math.abs(i - len * 0.35) / (len * 0.18));
    for (let k = 0; k < 2; k++) for (let j = 0; j < h; j++) b.set(x + k, y0 - Math.floor(h / 2) + j + Math.round(Math.sin(i * 0.05) * 1.5), BONE[k ? 3 : 4 - (j === 0 ? -1 : 0)]);
    // the neural spines
    if (i < len * 0.6) b.set(x, y0 - Math.floor(h / 2) - 2 + Math.round(Math.sin(i * 0.05) * 1.5), BONE[2]);
  }
  // the jaws, gaping a little, the teeth still in them
  const jx = Math.round(len * 0.8);
  for (let i = 0; i < 14; i++) {
    b.set(jx + i, y0 - 6 + Math.round(i * 0.18), BONE[4]); b.set(jx + i, y0 - 5 + Math.round(i * 0.18), BONE[2]);
    b.set(jx + i, y0 + 3 + Math.round(i * 0.05), BONE[4]); b.set(jx + i, y0 + 4 + Math.round(i * 0.05), BONE[2]);
    if (i % 2 === 0) { b.set(jx + i, y0 - 4 + Math.round(i * 0.18), hex('#fff8e8')); b.set(jx + i, y0 + 2, hex('#fff8e8')); }
  }
  // gill arches
  for (let k = 0; k < 5; k++) for (let j = 0; j < 7; j++) b.set(jx - 4 - k * 2, y0 - 3 + j, BONE[j % 2 ? 2 : 3]);
  ink(b, 0xff120e0a);
  return b;
}

export class Ending {
  private t = 0;
  private body: { x: number; y: number; fy: number };
  private skel: PixelBuffer;
  private eaters: { x: number; y: number; vx: number; ph: number; kind: 'hag' | 'crab' }[] = [];
  private menu: WordMenu | null = null;
  private skelF: import('../../gfx/renderer').Frame | null = null;
  constructor(readonly L: Life, readonly won: boolean) {
    const sc = W.sc, p = W.pl;
    p.locked = true; p.visible = false;
    W.targets.length = 0;
    const x = clamp(p.x, 400, sc.map.W - 400), fy = sc.root(x, 30);
    this.body = { x, y: Math.max(fy - 260, Math.min(p.y, fy - 160)), fy: fy - 6 };
    this.skel = skeleton(70);
    sc.focus.lead = 0;
    audio.setMusic('none');
    playTrack('next', 0.55);
    for (let i = 0; i < 10; i++) this.eaters.push({ x: x + rand.range(-260, 260), y: fy - rand.range(2, 30), vx: 0, ph: rand.range(0, 6), kind: i % 3 === 0 ? 'crab' : 'hag' });
    sc.main.add(new Custom(31, r => this.drawFall(r)));
  }
  private drawFall(r: Renderer) {
    const b = this.body, t = this.t;
    const flesh = clamp(1 - (t - 9) / 9);
    if (flesh > 0) {
      const s = sharkSprites('mango', 4, 70);
      const fr = s.frame({ pitch: 0, phase: 0, gape: 1, eye: 'shut' });
      const k = 0.35 + flesh * 0.65;
      r.draw(fr, Math.round(b.x), Math.round(b.y), 1, -1, 0, packColor(k, k * 0.95, k * 0.9, flesh > 0.3 ? 1 : flesh / 0.3));
    }
    if (t > 9) {
      if (!this.skelF) this.skelF = G.atlas.add('endskel', this.skel, 37, 17);
      r.draw(this.skelF, Math.round(b.x), Math.round(b.fy - 2), 1, 1);
      // the bacterial mats glowing on the bones
      const k = clamp((t - 14) / 4);
      if (k > 0) for (let i = 0; i < 9; i++) {
        const gx = b.x - 30 + i * 8, gy = b.fy - 2 + Math.sin(i * 2.1) * 2;
        r.fxDraw(A.glow, gx, gy, 0.16, 0.12, 0, packColor(0.4, 1, 0.8, 1), k * (0.8 + 0.4 * Math.sin(t * 2 + i)));
        r.light(gx, gy, 40, 0.4, 1, 0.8, k * 0.4);
      }
    }
    // the scavengers
    const HF = handFrames('crab');
    for (const e of this.eaters) {
      if (e.kind === 'crab') r.draw(HF[Math.floor(t * 6 + e.ph) % 2], Math.round(e.x), Math.round(e.y), 1, 1);
      else {
        // a hagfish: a pale wriggling string
        for (let i = 0; i < 12; i++) {
          const x = e.x - Math.sign(e.vx || 1) * i, y = e.y + Math.sin(t * 8 + e.ph - i * 0.6) * 1.5;
          r.rect(Math.round(x), Math.round(y), 1, 1, packColor(0.75, 0.55, 0.55, 1));
        }
      }
    }
    r.light(b.x, b.fy - 30, 160, 0.5, 0.7, 0.9, 0.5);
  }
  update(dt: number, rdt: number) {
    this.t += rdt;
    const sc = W.sc, b = this.body;
    // the body sinks and settles in a puff of silt
    if (b.y < b.fy) { b.y = Math.min(b.fy, b.y + rdt * (30 + (b.fy - b.y) * 0.5)); if (b.y >= b.fy) silt(b.x, b.fy + 4, 26, 2.2); }
    const eat = this.t > 4 && this.t < 22;
    for (const e of this.eaters) {
      const tx = eat ? b.x + Math.sin(e.ph * 7) * 30 : e.x;
      e.vx = (tx - e.x) * 0.4;
      e.x += e.vx * rdt;
      if (e.kind === 'hag') e.y += (b.fy - 4 + Math.sin(e.ph * 3) * 6 - e.y) * rdt * 0.5;
    }
    sc.focus.x = b.x; sc.focus.y = b.y - 30; sc.focus.vx = 0; sc.focus.vy = 0;
    sc.dark = 0.3;
    sc.update(dt);
    if (this.t > 26 && !this.menu) this.menu = new WordMenu([{ label: RUN.r.eggs > 0 ? 'A NEW LIFE - YOUR EGG HATCHES' : 'A NEW LIFE', act: () => { stopTrack(); this.L.toTitle(); } }], () => G.r.VW / 2, () => G.r.VH - 40, 20);
    this.menu?.update(rdt);
  }
  render(r: Renderer, dt: number) { W.sc.render(r, dt); }
  ui(_dt: number) {
    const VW = G.r.VW, t = this.t;
    const R = RUN.r;
    const lines: [number, string][] = [
      [2, this.won ? 'The great serpent is beaten. The old one goes down.' : 'The old one goes down, into the deep.'],
      [6, 'She comes to rest on the floor of the trench.'],
      [10, 'And the deep comes to her.'],
      [15, 'Life feeding life.'],
    ];
    for (const [at, s] of lines) {
      if (t < at || t > at + 4.5) continue;
      const b = text(s, { font: 'bold', color: '#e8f0dc', outline: '#04080a' });
      blit(b, Math.round(VW / 2 - b.w / 2), 40 + Math.round(Math.sin(t) * 1));
    }
    if (t > 19) {
      const k = clamp((t - 19) / 2);
      const title = big('MANGO', { face: 'jersey', color: '#fff0cc', outline: '#06121a', depth: 2, depthColor: '#06121a' });
      blitK(title, Math.round(VW / 2 - title.w), 26, 2);
      const mm = Math.floor(R.time / 60), ss = Math.floor(R.time % 60);
      const stats = [
        `LIVED  ${mm}:${String(ss).padStart(2, '0')}`,
        `EATEN  ${R.eaten}`,
        `LEVEL  ${R.level}`,
        `SKILLS  ${R.skills.size} / ${SKILLS.length}`,
        `GREAT FOES BEATEN  ${R.bosses.length}`,
        `EGGS LAID  ${R.eggs}`,
        `TAKEN TOO SOON  ${R.deaths}`,
      ];
      stats.forEach((s, i) => {
        if (k * stats.length < i) return;
        const b = big(s, { face: 'silk', color: i % 2 ? '#bfeee0' : '#f2d6a0', outline: '#04080a' });
        blit(b, Math.round(VW / 2 - b.w / 2), 80 + i * 16);
      });
      if (t > 23) {
        const e = text(R.eggs > 0 ? 'In the kelp far above, her egg cases sway. Something stirs.' : 'The sea will try again.', { font: 'body', color: '#9ab8b0', outline: '#04080a' });
        blit(e, Math.round(VW / 2 - e.w / 2), 80 + stats.length * 16 + 6);
      }
    }
    this.menu?.draw();
    void hash2;
  }
}
