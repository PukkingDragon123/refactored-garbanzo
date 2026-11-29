// Mangō: the skill tree. A slab of old whalebone, kelp lashed round its edge, three branches carved into
// it (JAWS, FINS, SENSES), six skills each. Every skill is a little diorama seen through a ring of carved
// teeth, playing that ability live (./vignettes.ts). Hover or step onto one and it plays large below,
// with its name and what it does; spend a point and it is stamped LEARNED in a burst of bone chips.
// Mouse or arrows + ENTER; TAB or ESC closes.

import { PixelBuffer } from '../../art/pixel';
import { hex, mix } from '../../art/color';
import type { C } from '../../art/color';
import { bayer, hash2, noise2, fbm2 } from '../../core/math';
import { G } from '../core';
import { SKILLS, RUN, canBuy, buy } from '../skills';
import type { Branch, Skill } from '../skills';
import { vignette, VW_, VH_ } from './vignettes';
import { blit, blitK, text, big, cv, refresh } from './overlay';
import { ramp, rd, fill, ink, spline } from './paint';
import { sfx } from '../fx';

const BONE = ramp('#1e1a14', '#2e2820', '#40382c', '#564c3c', '#6e6250', '#887a64', '#a29478', '#bcae8e', '#d6caa8');
const IVORY = ramp('#3a2c1c', '#5e4a32', '#8a7454', '#b49e78', '#d6c49c', '#eee0be', '#fff6dc');
const KELP = ramp('#141808', '#262c0e', '#3a4214', '#525a1c', '#6e7428', '#8c8c36');
const EMBER = ramp('#4a1608', '#7a240c', '#ad3c14', '#d85e22', '#f2863a', '#ffb466');
const INK: C = hex('#06080a');
const BR: Branch[] = ['jaws', 'fins', 'senses'];
const BR_NAME: Record<Branch, string> = { jaws: 'JAWS', fins: 'FINS', senses: 'SENSES' };

interface Chip { x: number; y: number; vx: number; vy: number; t: number; c: string }

export class Tree {
  isOpen = false;
  seen = false;
  sel = 0;
  private t = 0;
  private board: PixelBuffer | null = null;
  private boardKey = '';
  private vbufs = new Map<string, PixelBuffer>();
  private chips: Chip[] = [];
  private stamps = new Map<string, number>();
  private lastMouse = [-1, -1];
  open() { this.isOpen = true; this.seen = true; this.t = 0; G.modal = true; this.lastMouse = [G.input.mx, G.input.my]; }
  close() { this.isOpen = false; G.modal = false; }

  /** where node i sits (its diorama's top left) */
  private layout() {
    const VW = G.r.VW, VH = G.r.VH;
    const bw = Math.min(VW - 16, 640), bh = Math.min(VH - 12, 348);
    const bx = Math.round((VW - bw) / 2), by = Math.round((VH - bh) / 2);
    const colW = bw / 3;
    const nodes = SKILLS.map((s, i) => {
      const b = BR.indexOf(s.branch);
      const cx = bx + colW * b + colW / 2;
      const x = Math.round(cx + (s.tier % 2 === 0 ? -VW_ - 6 : 6));
      const y = Math.round(by + 34 + Math.floor(s.tier / 2) * 60);
      return { s, i, x, y };
    });
    return { bx, by, bw, bh, colW, nodes };
  }

  private paintBoard(bw: number, bh: number): PixelBuffer {
    const b = new PixelBuffer(bw, bh);
    const pts: [number, number][] = [];
    const N = 28;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const k = Math.pow(Math.pow(Math.abs(ca), 6) + Math.pow(Math.abs(sa), 6), -1 / 6);
      const j = 1 - hash2(i, 9, 3) * 0.025;
      pts.push([bw / 2 + ca * k * (bw / 2 - 6) * j, bh / 2 + sa * k * (bh / 2 - 6) * j]);
    }
    fill(b, spline(pts, 4), (x, y, e, nx, ny) => {
      // weathered bone: pores, long grain, cracks, the lit rim
      const grain = fbm2(x / 40, y / 6, 3, 5);
      let t = 3.4 + (grain - 0.5) * 2.2 - ny * (e < 6 ? 1.4 : 0) - nx * (e < 6 ? 0.6 : 0) + (e < 2 ? 1.2 : 0) - Math.min(e, 30) * 0.02;
      if (hash2(x >> 1, y >> 1, 7) > 0.97) t -= 1.8;
      const cr = Math.abs(noise2(x / 50, y / 30, 8) - 0.5);
      if (cr < 0.012) t -= 2;
      return rd(BONE, t, x, y);
    });
    ink(b, INK, hex('#2a2418'));
    // kelp lashed round the edge: a twisted cord with blades
    const lash = (x0: number, y0: number, x1: number, y1: number, seed: number) => {
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
      for (let i = 0; i <= n; i++) {
        const u = i / n, x = Math.round(x0 + (x1 - x0) * u), y = Math.round(y0 + (y1 - y0) * u + Math.sin(i * 0.5) * 1.2);
        b.set(x, y, KELP[(i >> 1) % 2 ? 3 : 2]); b.set(x, y + 1, KELP[1]);
        if (i % 9 === seed % 9) for (let k = 1; k < 6; k++) { b.set(x + k, y - Math.round(k * 0.6), KELP[k < 3 ? 4 : 3]); b.set(x + k, y - Math.round(k * 0.6) + 1, KELP[1]); }
      }
    };
    lash(18, 4, bw - 18, 5, 1);
    lash(18, bh - 6, bw - 18, bh - 5, 4);
    // the branch dividers: carved grooves
    for (let k = 1; k < 3; k++) {
      const x = Math.round((bw / 3) * k);
      for (let y = 16; y < 214; y++) { b.set(x, y, BONE[1]); b.set(x + 1, y, BONE[6]); }
    }
    // the floor of the board under the big preview: a darker inset
    for (let y = 222; y < bh - 14; y++) for (let x = 14; x < bw - 14; x++) {
      const e = Math.min(x - 14, bw - 14 - x, y - 222, bh - 14 - y);
      b.set(x, y, e < 1 ? BONE[0] : e < 2 && (y === 223 || x === 15) ? BONE[1] : rd(BONE, 2 + fbm2(x / 30, y / 8, 2, 3) - 0.5 + (bayer(x, y) - 0.5) * 0.3, x, y));
    }
    return b;
  }

  /** the ring of teeth round a diorama: owned (ivory, an ember bead), open (pulsing), locked (dark) */
  private frame(state: 'own' | 'open' | 'lock', hot: boolean): PixelBuffer {
    const k = `fr:${state}:${hot}:${state === 'open' ? Math.floor(this.t * 4) % 2 : 0}`;
    let b = this.vbufs.get(k);
    if (!b) {
      b = new PixelBuffer(VW_ + 10, VH_ + 10);
      const R = state === 'lock' ? BONE : IVORY;
      const W = b.w, H = b.h;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const e = Math.min(x, W - 1 - x, y, H - 1 - y);
        if (e > 4) continue;
        if ((x < 2 || x > W - 3) && (y < 2 || y > H - 3)) continue;
        const t = (state === 'lock' ? 3 : 3.4) + (e === 1 ? 1.2 : e === 4 ? -1.2 : 0) - (y > H - 5 ? 0.8 : 0);
        b.set(x, y, rd(R, t, x, y));
      }
      // teeth along the top and bottom of the window, pointing in
      for (let i = 0; i < 9; i++) {
        const x0 = 7 + i * 7;
        for (let d = 0; d < 3; d++) for (let w = -2 + d; w <= 2 - d; w++) { b.set(x0 + w, 5 + d, R[Math.min(R.length - 1, 5 - d)]); b.set(x0 + w + 3, H - 6 - d, R[Math.min(R.length - 1, 4 - d)]); }
      }
      ink(b, INK);
      if (state === 'own') for (const [x, y] of [[W - 4, 2], [W - 5, 2], [W - 4, 3], [W - 5, 3]]) b.set(x, y, EMBER[4]);
      if (state === 'open' && Math.floor(this.t * 4) % 2) for (let x = 0; x < W; x++) { if (b.get(x, 0) >>> 24) b.set(x, 0, EMBER[5]); if (b.get(x, H - 1) >>> 24) b.set(x, H - 1, EMBER[5]); }
      if (hot) for (let x = 2; x < W - 2; x++) { b.set(x, 1, EMBER[5]); b.set(x, H - 2, EMBER[4]); }
      this.vbufs.set(k, b);
    }
    return b;
  }

  update(dt: number) {
    this.t += dt;
    const inp = G.input;
    if (inp.keyHit('Tab') || inp.keyHit('Escape') || inp.keyHit('KeyT')) { this.close(); sfx('bookClose', 0.5); return; }
    const L = this.layout();
    // mouse
    if (inp.mx !== this.lastMouse[0] || inp.my !== this.lastMouse[1]) {
      this.lastMouse = [inp.mx, inp.my];
      for (const n of L.nodes) if (inp.mx >= n.x - 5 && inp.mx < n.x + VW_ + 5 && inp.my >= n.y - 5 && inp.my < n.y + VH_ + 5) { if (this.sel !== n.i) sfx('pageTurn', 0.15, 1.6); this.sel = n.i; }
    }
    // arrows: across the six columns and down the three rows
    const s = SKILLS[this.sel];
    let col = BR.indexOf(s.branch) * 2 + (s.tier % 2), row = Math.floor(s.tier / 2);
    if (inp.hitRaw('left')) col = (col + 5) % 6;
    if (inp.hitRaw('right')) col = (col + 1) % 6;
    if (inp.hitRaw('up')) row = (row + 2) % 3;
    if (inp.hitRaw('down')) row = (row + 1) % 3;
    const ni = SKILLS.findIndex(q => BR.indexOf(q.branch) === Math.floor(col / 2) && q.tier === row * 2 + (col % 2));
    if (ni !== this.sel) { this.sel = ni; sfx('pageTurn', 0.15, 1.6); }
    const click = inp.mousePressed[0];
    if (inp.keyHit('Enter') || inp.keyHit('Space') || inp.keyHit('KeyE') || click) {
      const n = L.nodes[this.sel];
      const onIt = !click || (inp.mx >= n.x - 5 && inp.mx < n.x + VW_ + 5 && inp.my >= n.y - 5 && inp.my < n.y + VH_ + 5);
      if (onIt) this.tryBuy(SKILLS[this.sel], n.x + VW_ / 2, n.y + VH_ / 2);
    }
    for (const c of this.chips) { c.t += dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 160 * dt; }
    this.chips = this.chips.filter(c => c.t < 1.2);
  }

  private tryBuy(s: Skill, cx: number, cy: number) {
    if (RUN.r.skills.has(s.id)) return;
    if (!canBuy(s.id)) { sfx('wrong', 0.4); this.stamps.set('no:' + s.id, this.t); return; }
    buy(s.id);
    sfx('stamp', 0.8); sfx('skillUnlock', 0.6);
    this.stamps.set(s.id, this.t);
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      this.chips.push({ x: cx, y: cy, vx: Math.cos(a) * (40 + (i % 5) * 18), vy: Math.sin(a) * (40 + (i % 3) * 18) - 40, t: 0, c: ['#fff6dc', '#d6c49c', '#f2863a', '#ffb466'][i % 4] });
    }
  }

  private vig(id: string, scale: number): PixelBuffer {
    const k = id + scale;
    let b = this.vbufs.get(k);
    if (!b) { b = new PixelBuffer(VW_, VH_); this.vbufs.set(k, b); }
    vignette(id, this.t + id.length * 0.37, b);
    refresh(b);
    cv(b);
    return b;
  }

  ui(_dt: number) {
    const g = G.ctx, VW = G.r.VW, VH = G.r.VH;
    // the world behind dimmed by a dither of dark pixels
    g.fillStyle = 'rgba(2,6,8,0.55)';
    for (let y = 0; y < VH; y += 2) g.fillRect((y >> 1) % 2, y, VW, 1);
    const L = this.layout();
    const key = `${L.bw}x${L.bh}`;
    if (!this.board || this.boardKey !== key) { this.board = this.paintBoard(L.bw, L.bh); this.boardKey = key; }
    blit(this.board, L.bx, L.by);
    const R = RUN.r;
    // headers
    BR.forEach((br, i) => {
      const hb = big(BR_NAME[br], { face: 'silk2', color: '#1a140c', outline: null, depth: 1, depthColor: '#c8b894' });
      const x = Math.round(L.bx + L.colW * i + L.colW / 2 - hb.w / 2);
      blit(hb, x, L.by + 12);
    });
    const pts = text(`POINTS ${R.pts}   LEVEL ${R.level}`, { font: 'bold', color: R.pts > 0 ? '#ffd27a' : '#d6caa8', outline: '#06080a' });
    blit(pts, L.bx + L.bw - pts.w - 16, L.by + L.bh - 12);
    // the cords between the skills of a branch
    for (const n of L.nodes) {
      if (n.s.tier === 5) continue;
      const m = L.nodes[n.i + 1];
      const own = R.skills.has(n.s.id);
      const ax = n.x + VW_ / 2, ay = n.y + VH_ / 2, bx = m.x + VW_ / 2, by = m.y + VH_ / 2;
      const steps = Math.ceil(Math.hypot(bx - ax, by - ay));
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = Math.round(ax + (bx - ax) * u), y = Math.round(ay + (by - ay) * u + Math.sin(u * Math.PI) * 4);
        g.fillStyle = own ? ((i >> 1) % 2 ? '#f2863a' : '#ad3c14') : (i >> 1) % 2 ? '#525a1c' : '#2a300e';
        g.fillRect(x, y, 1, 2);
      }
    }
    // the dioramas
    for (const n of L.nodes) {
      const own = R.skills.has(n.s.id), open = canBuy(n.s.id);
      const hot = n.i === this.sel;
      const v = this.vig(n.s.id, 1);
      blit(v, n.x, n.y);
      if (!own) {
        // locked or unbought: the scene sits behind a dither of dark
        g.fillStyle = open ? 'rgba(6,10,12,0.35)' : 'rgba(6,10,12,0.75)';
        for (let y = 0; y < VH_; y++) for (let x = (y % 2); x < VW_; x += 2) g.fillRect(n.x + x, n.y + y, 1, 1);
      }
      blit(this.frame(own ? 'own' : open ? 'open' : 'lock', hot), n.x - 5, n.y - 5);
      const nm = text(n.s.name.toUpperCase(), { font: 'tiny', color: own ? '#fff0c8' : open ? '#e8d8b0' : '#8a7e68', outline: '#06080a' });
      blit(nm, Math.round(n.x + VW_ / 2 - nm.w / 2), n.y + VH_ + 6);
      const st = this.stamps.get(n.s.id);
      if (st !== undefined && this.t - st < 1.6) {
        const sb = big('LEARNED', { face: 'silk2', color: '#ffb466', outline: '#4a1608' });
        const k = 1;
        blitK(sb, Math.round(n.x + VW_ / 2 - (sb.w * k) / 2), Math.round(n.y + VH_ / 2 - (sb.h * k) / 2), k);
      }
      const no = this.stamps.get('no:' + n.s.id);
      if (no !== undefined && this.t - no < 0.8) {
        const sb = text(R.pts < n.s.cost ? 'NEED A POINT' : 'LEARN THE ONE BEFORE', { font: 'tiny', color: '#ff8a6a', outline: '#06080a' });
        blit(sb, Math.round(n.x + VW_ / 2 - sb.w / 2), n.y + 14);
      }
    }
    // the big preview of the selected skill, and its words
    const s = SKILLS[this.sel];
    const v = this.vig(s.id, 1);
    const px = L.bx + 22, py = L.by + 228;
    blitK(v, px, py, 2);
    blit(this.bigFrame(), px - 5, py - 5);
    const tx = px + VW_ * 2 + 14;
    const nb = big(s.name.toUpperCase(), { face: 'silk2', color: '#f2d6a0', outline: '#06080a' });
    blit(nb, tx, py);
    const own = R.skills.has(s.id);
    const meta = text(`${BR_NAME[s.branch]}  ${'I II III IV V VI'.split(' ')[s.tier]}  -  ${own ? 'LEARNED' : `COST ${s.cost}`}${s.key ? '  -  KEY ' + s.key : ''}`, { font: 'tiny', color: own ? '#ffb466' : '#bcd8cc', outline: '#06080a' });
    blit(meta, tx, py + nb.h + 2);
    const desc = text(s.text, { font: 'body', color: '#eee0be', outline: '#06080a', maxW: L.bx + L.bw - tx - 20 });
    blit(desc, tx, py + nb.h + 14);
    const hint = text(own ? '' : canBuy(s.id) ? 'ENTER / CLICK TO LEARN' : R.pts < s.cost ? 'LEVEL UP FOR POINTS' : 'LEARN THE SKILL BEFORE IT FIRST', { font: 'tiny', color: canBuy(s.id) && Math.floor(this.t * 3) % 2 ? '#ffd27a' : '#9a8e78', outline: '#06080a' });
    if (hint.w > 1) blit(hint, tx, py + 70);
    const close = text('TAB  CLOSE', { font: 'tiny', color: '#9a8e78', outline: '#06080a' });
    blit(close, L.bx + 18, L.by + L.bh - 12);
    // bone chips
    for (const c of this.chips) { g.fillStyle = c.c; g.fillRect(Math.round(c.x), Math.round(c.y), 1, 1); }
    void mix;
  }

  private bigFrame(): PixelBuffer {
    let b = this.vbufs.get('bigframe');
    if (!b) {
      const W = VW_ * 2 + 10, H = VH_ * 2 + 10;
      b = new PixelBuffer(W, H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const e = Math.min(x, W - 1 - x, y, H - 1 - y);
        if (e > 4) continue;
        if ((x < 2 || x > W - 3) && (y < 2 || y > H - 3)) continue;
        b.set(x, y, rd(IVORY, 3.4 + (e === 1 ? 1.2 : e === 4 ? -1.2 : 0) - (y > H - 5 ? 0.8 : 0), x, y));
      }
      for (let i = 0; i < 19; i++) {
        const x0 = 7 + i * 7;
        for (let d = 0; d < 4; d++) for (let w = -2 + Math.floor(d / 2); w <= 2 - Math.floor(d / 2); w++) { b.set(x0 + w, 5 + d, IVORY[Math.max(1, 5 - d)]); b.set(x0 + w + 3, H - 6 - d, IVORY[Math.max(1, 4 - d)]); }
      }
      ink(b, INK);
      this.vbufs.set('bigframe', b);
    }
    return b;
  }
}
