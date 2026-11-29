// Mangō: a shark's life. The page's boot and main loop (modelled on the Zealandia game's loop, without
// its save, scenes or HUD): the Renderer, the Input, the session atlas and the UI canvas, then the life
// director (./life.ts) runs every frame. Dev params: ?stage=1..7, ?boss=sister|krait|moray|sister2|serpent,
// ?god=1, ?skills=all, ?tree=1 (opens the skill tree), ?title=0 (skips the title).

import { Renderer } from '../gfx/renderer';
import { Input } from '../core/input';
import { audio } from '../core/audio';
import { clamp } from '../core/math';
import { warmBigFonts } from '../ui/pxfont';
import { G, bakeCore } from './core';
import type { Params } from './core';
import { fitUI, dropTextCache } from './ui/overlay';
import { clearGlyphs } from './ui/text';
import { Life } from './life';
import { W } from './world';
import { RUN } from './skills';

const q = new URLSearchParams(location.search);
const num = (k: string) => (q.has(k) ? +(q.get(k) ?? 0) : null);
const params: Params = {
  stage: num('stage'),
  boss: q.get('boss'),
  god: q.get('god') === '1',
  skillsAll: q.get('skills') === 'all',
  title: q.get('title') !== '0' && !q.has('stage') && !q.has('boss'),
  tree: q.get('tree') === '1',
  seed: num('seed') ?? 1,
};

function boot() {
  const canvas = document.getElementById('gl') as HTMLCanvasElement;
  const ui = document.getElementById('ui') as HTMLCanvasElement;
  let r: Renderer;
  try { r = new Renderer(canvas); } catch (e) {
    (document.getElementById('boot') as HTMLElement).textContent = 'MANGO NEEDS WEBGL2';
    console.error(e);
    return;
  }
  G.r = r;
  if (q.get('gfx') === 'low' || q.get('gfx') === 'medium') r.setGfx(q.get('gfx') as 'low' | 'medium');
  G.ui = ui;
  G.ctx = ui.getContext('2d')!;
  G.params = params;
  G.input = new Input(canvas, () => ({ w: r.VW, h: r.VH }));
  // the UI canvas sits over the GL canvas: pointer events go to the GL canvas below it
  const fit = () => {
    const w = window.innerWidth, h = window.innerHeight;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    r.resize(w, h, Math.min(window.devicePixelRatio || 1, 2));
    fitUI();
  };
  fit();
  window.addEventListener('resize', fit);
  warmBigFonts();
  try { void document.fonts?.ready.then(() => { dropTextCache(); clearGlyphs(); }); } catch { /* */ }
  const unlock = () => { audio.unlock(); };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  bakeCore(r);
  (document.getElementById('boot') as HTMLElement).remove();
  if (q.get('gallery')) { void import('./debug').then(m => m.gallery(q.get('gallery')!)); return; }
  const life = new Life();
  Object.assign(window as object, { __mango: life, __W: W, __RUN: RUN, __G: G });
  life.start();
  let last = performance.now();
  const frame = (now: number) => {
    const rdt = Math.max(0, Math.min((window as unknown as { __dtCap?: number }).__dtCap ?? 0.05, (now - last) / 1000));
    last = now;
    G.time += rdt;
    const ww = window as unknown as { __frames?: number; __gt?: number };
    ww.__frames = (ww.__frames ?? 0) + 1; ww.__gt = G.time;
    let dt = rdt;
    if (G.stop > 0) { G.stop -= rdt; dt = 0; }
    if (G.slowT > 0) { G.slowT -= rdt; dt *= G.slow; if (G.slowT <= 0) G.slow = 1; }
    if (life.paused) dt = 0;
    const post = r.post;
    post.flash = Math.max(0, post.flash - rdt * 4);
    r.beforeFlush = () => { G.atlas.upload(); G.local?.upload(); };
    r.begin(dt, rdt);
    const t0 = performance.now();
    try {
      life.update(dt, rdt);
      life.render(r, dt);
    } catch (e) { console.error(e); }
    const t1 = performance.now();
    r.end();
    const t2 = performance.now();
    const wp = window as unknown as { __cpu?: number; __gpu?: number };
    wp.__cpu = (wp.__cpu ?? 0) * 0.9 + (t1 - t0) * 0.1; wp.__gpu = (wp.__gpu ?? 0) * 0.9 + (t2 - t1) * 0.1;
    fitUI();
    G.ctx.clearRect(0, 0, G.ui.width, G.ui.height);
    try { life.ui(rdt); } catch (e) { console.error(e); }
    G.input.endFrame();
    audio.update(rdt);
    post.fade = clamp(post.fade, 0, 1);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
boot();
