// Mangō: the UI canvas. It runs at the game's own art resolution (one canvas pixel per art pixel,
// stretched with nearest-neighbour by CSS), so every HUD piece, word and diagram lands on the same
// pixel grid as the world. PixelBuffers are turned into canvases once and blitted.

import { PixelBuffer } from '../../art/pixel';
import { pxTextBuf, pxBigBuf } from '../../ui/pxfont';
import type { PxTextOpts, PxBigOpts } from '../../ui/pxfont';
import { G } from '../core';

const canv = new WeakMap<PixelBuffer, HTMLCanvasElement>();
export function cv(b: PixelBuffer): HTMLCanvasElement {
  let c = canv.get(b);
  if (!c) {
    c = document.createElement('canvas');
    c.width = b.w; c.height = b.h;
    c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(b.bytes), b.w, b.h), 0, 0);
    canv.set(b, c);
  }
  return c;
}
/** the buffer changed: upload it again */
export function refresh(b: PixelBuffer) {
  const c = canv.get(b);
  if (c) c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(b.bytes), b.w, b.h), 0, 0);
}
export function blit(b: PixelBuffer, x: number, y: number, flip = false) {
  const g = G.ctx;
  if (flip) {
    g.save(); g.translate(Math.round(x) + b.w, Math.round(y)); g.scale(-1, 1); g.drawImage(cv(b), 0, 0); g.restore();
  } else g.drawImage(cv(b), Math.round(x), Math.round(y));
}
/** blit at a whole-number scale */
export function blitK(b: PixelBuffer, x: number, y: number, k: number) {
  G.ctx.drawImage(cv(b), Math.round(x), Math.round(y), b.w * k, b.h * k);
}

const textCache = new Map<string, PixelBuffer>();
export function text(s: string, o: PxTextOpts = {}): PixelBuffer {
  const k = 's|' + s + '|' + JSON.stringify(o);
  let b = textCache.get(k);
  if (!b) { b = pxTextBuf(s, o); textCache.set(k, b); if (textCache.size > 900) textCache.delete(textCache.keys().next().value!); }
  return b;
}
export function big(s: string, o: PxBigOpts = {}): PixelBuffer {
  const k = 'b|' + s + '|' + JSON.stringify(o);
  let b = textCache.get(k);
  if (!b) { b = pxBigBuf(s, o); textCache.set(k, b); }
  return b;
}
/** forget the cached words (the web font arrived: the big words can be redrawn in it) */
export function dropTextCache() { textCache.clear(); }

export function fitUI() {
  const c = G.ui, r = G.r;
  if (c.width !== r.VW || c.height !== r.VH) {
    c.width = r.VW; c.height = r.VH;
    G.ctx = c.getContext('2d')!;
    G.ctx.imageSmoothingEnabled = false;
  }
}

/** world -> UI pixel */
export const toScreen = (x: number, y: number): [number, number] => [G.r.projectX(x, 1), G.r.projectY(y, 1)];
