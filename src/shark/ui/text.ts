// Mangō: floating words. Every line in the game (prompts, barks, the narrator's few words, boss names)
// floats in the water by what it is about, letter by letter: letters pop in one after another and bob
// on their own phase; a shout shakes and stands taller, a whisper wavers, a scared line trembles; at the
// end they drop away one by one. No boxes.

import { PixelBuffer } from '../../art/pixel';
import { pxTextBuf, pxBigBuf } from '../../ui/pxfont';
import { blit, toScreen } from './overlay';
import { G } from '../core';

export type Style = 'say' | 'shout' | 'whisper' | 'scared' | 'prompt' | 'title' | 'tell';
export type Size = 's' | 'm' | 'l';
interface Line {
  chars: { b: PixelBuffer; w: number }[];
  w: number;
  h: number;
  t: number;
  life: number;
  style: Style;
  at: () => [number, number];
  screen: boolean;
  id?: string;
  rate: number;
  /** where it was last drawn (a fading line stays put and still holds its place) */
  py?: number;
  px?: number;
}
const lines: Line[] = [];
const glyphs = new Map<string, PixelBuffer>();
function glyph(ch: string, size: Size, color: string, outline: string): PixelBuffer {
  const k = ch + size + color + outline;
  let b = glyphs.get(k);
  if (!b) {
    if (size === 's') b = pxTextBuf(ch === ' ' ? '.' : ch, { font: 'bold', color, outline, pad: 0 });
    else b = pxBigBuf(ch === ' ' ? '.' : ch, { face: size === 'l' ? 'jersey' : 'silk2', color, outline, depth: size === 'l' ? 2 : 1, depthColor: '#03080a' });
    if (ch === ' ') b = new PixelBuffer(size === 's' ? 3 : size === 'm' ? 5 : 8, b.h);
    glyphs.set(k, b);
  }
  return b;
}
export function clearGlyphs() { glyphs.clear(); }

export interface SayOpts { style?: Style; size?: Size; life?: number; color?: string; outline?: string; id?: string; screen?: boolean; rate?: number }
const COL: Record<Style, string> = { say: '#f2ecd6', shout: '#ffd27a', whisper: '#a8d8d0', scared: '#e8f0ff', prompt: '#bfeee0', title: '#fff3d0', tell: '#f6d8a8' };

/** float a line by a world point (or a screen point with screen: true); `at` may follow something */
export function say(text: string, at: [number, number] | (() => [number, number]), o: SayOpts = {}) {
  const style = o.style ?? 'say', size = o.size ?? (style === 'shout' && text.length <= 18 ? 'm' : 's');
  if (o.id) for (const l of lines) if (l.id === o.id) l.life = Math.min(l.life, l.t + 0.01);
  const color = o.color ?? COL[style], outline = o.outline ?? '#04090b';
  const chars = [...text].map(ch => { const b = glyph(ch, size, color, outline); return { b, w: ch === ' ' ? b.w : b.w - (size === 's' ? 2 : 1) }; });
  const w = chars.reduce((a, c) => a + c.w, 0), h = chars.reduce((a, c) => Math.max(a, c.b.h), 0);
  const fn = typeof at === 'function' ? at : () => at;
  lines.push({ chars, w, h, t: 0, life: o.life ?? 2.6 + text.length * 0.045, style, at: fn, screen: !!o.screen, id: o.id, rate: o.rate ?? (style === 'whisper' ? 22 : 40) });
}
/** end a line early (prompts that are done) */
export function unsay(id: string) {
  for (const l of lines) if (l.id === id && l.life > l.t + 0.3) l.life = l.t + 0.3;
}
export function hasLine(id: string) { return lines.some(l => l.id === id && l.t < l.life); }
export function clearLines() { lines.length = 0; }

export function drawLines(dt: number) {
  const T = G.time;
  const placed: [number, number, number, number][] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    l.t += dt;
    const out = l.t - l.life;
    if (out > 0.04 * l.chars.length + 0.4) { lines.splice(i, 1); i--; continue; }
    let x: number, y: number;
    if (out > 0 && l.px !== undefined && l.py !== undefined) { x = l.px; y = l.py; }
    else {
      [x, y] = l.at();
      if (!l.screen) [x, y] = toScreen(x, y);
      x = Math.round(x - l.w / 2);
      y = Math.round(y - l.h);
      // stay on screen
      x = Math.max(4, Math.min(G.r.VW - l.w - 4, x));
      y = Math.max(4, Math.min(G.r.VH - l.h - 4, y));
      // lines never sit on each other (fading ones included): a newer one is pushed up clear of the older
      for (let k = 0; k < 8; k++) {
        const hit = placed.find(([px, py, pw, ph]) => x < px + pw + 3 && x + l.w + 3 > px && y < py + ph + 2 && y + l.h + 2 > py);
        if (!hit) break;
        y = hit[1] - l.h - 3;
        if (y < 4) { y = Math.max(4, hit[1] + hit[3] + 3); }
      }
      l.px = x; l.py = y;
    }
    placed.push([x, y, l.w, l.h]);
    let cx = x;
    l.chars.forEach((c, j) => {
      const tin = l.t * l.rate - j;
      if (tin < 0) { cx += c.w; return; }
      const tout = out > 0 ? out - j * 0.04 : -1;
      if (tout > 0.35) { cx += c.w; return; }
      let dx = 0, dy = Math.round(Math.sin(T * 3 + j * 0.6) * (l.style === 'title' ? 1.5 : 1));
      // pop in: a hop up then settle
      if (tin < 1) dy -= Math.round((1 - tin) * 3);
      if (l.style === 'shout') { dx = Math.round(Math.sin(T * 40 + j * 2.1) * 1); dy += Math.round(Math.cos(T * 37 + j) * 1); }
      if (l.style === 'scared') dx = (Math.floor(T * 22 + j * 3) % 3) - 1;
      if (l.style === 'whisper') dy = Math.round(Math.sin(T * 2 + j * 0.9) * 1.5);
      if (tout > 0) dy += Math.round(tout * tout * 60);
      blit(c.b, cx + dx, y + dy);
      cx += c.w;
    });
  }
}
