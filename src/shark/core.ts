// Mangō: the shared runtime context (renderer, input, atlases, the UI canvas, the clock and the feel:
// hitstop, slow motion, screen shake). Every module reaches the engine through G.

import type { Frame, Renderer } from '../gfx/renderer';
import { Atlas } from '../gfx/atlas';
import type { Input } from '../core/input';
import { PixelBuffer } from '../art/pixel';
import * as FX from '../art/fx';
import { rgba } from '../art/color';
import { bayer } from '../core/math';

export interface Params {
  stage: number | null;
  boss: string | null;
  god: boolean;
  skillsAll: boolean;
  title: boolean;
  tree: boolean;
  seed: number;
}

export const G = {
  r: null as unknown as Renderer,
  input: null as unknown as Input,
  /** sprites that live for the whole session (the shark's frames, the critters, FX) */
  atlas: null as unknown as Atlas,
  /** per-level sprites (kelp, props), recreated when a level is built */
  local: null as unknown as Atlas,
  ui: null as unknown as HTMLCanvasElement,
  ctx: null as unknown as CanvasRenderingContext2D,
  params: null as unknown as Params,
  time: 0,
  /** seconds of hitstop left (the world freezes on a heavy hit) */
  stop: 0,
  /** time scale (slow motion for a kill or a boss's last blow) */
  slow: 1,
  slowT: 0,
  /** the UI owns the input (skill tree, pause, death) */
  modal: false,
};

export const A = {
  glow: null as unknown as Frame,
  soft: null as unknown as Frame,
  dot: null as unknown as Frame,
  dot2: null as unknown as Frame,
  bubble: null as unknown as Frame,
  bubbleS: null as unknown as Frame,
  caustics: null as unknown as Frame,
  shaft: null as unknown as Frame,
  spark: null as unknown as Frame,
  /** dithered blood / silt puffs (3 sizes) */
  puff: [] as Frame[],
  /** a fleck of scale or shell */
  fleck: null as unknown as Frame,
};

/** a dithered cloud: hard pixels thinning out from the middle */
function puffTex(r: number): PixelBuffer {
  const s = r * 2 + 1, b = new PixelBuffer(s, s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const d = Math.hypot(x - r, y - r) / (r + 0.5);
    const k = (1 - d) * 1.5 + Math.sin(x * 2.1 + y * 1.3) * 0.15;
    if (k > bayer(x, y)) b.set(x, y, rgba(255, 255, 255, 255));
  }
  return b;
}

export function bakeCore(r: Renderer) {
  G.atlas = new Atlas(r, 2048);
  const at = G.atlas;
  A.glow = at.add('glow', FX.glowTex(64, 2.2), 32, 32);
  A.soft = at.add('soft', FX.softTex(32), 16, 16);
  A.dot = at.add('dot', FX.dot(1), 0.5, 0.5);
  A.dot2 = at.add('dot2', FX.dot(2), 1, 1);
  A.bubble = at.add('bubble', FX.bubbleTex(3), 3.5, 3.5);
  A.bubbleS = at.add('bubbleS', FX.bubbleTex(1), 1.5, 1.5);
  A.caustics = at.add('caustics', FX.causticsTex(128), 64, 64);
  A.shaft = at.add('shaft', FX.shaftTex(48, 256), 24, 0);
  A.spark = at.add('spark', FX.sparkTex(), 3.5, 3.5);
  A.puff = [2, 3, 5].map(k => at.add('puff' + k, puffTex(k), k + 0.5, k + 0.5));
  const fl = new PixelBuffer(2, 1);
  fl.set(0, 0, rgba(255, 255, 255)); fl.set(1, 0, rgba(200, 200, 200));
  A.fleck = at.add('fleck', fl, 1, 0.5);
}

export function newLocal() {
  G.local?.dispose();
  G.local = new Atlas(G.r, 2048);
  return G.local;
}

/** a scene-local sprite cache keyed by name */
const cache = new Map<string, Frame>();
let cacheOwner: Atlas | null = null;
export function spr(key: string, gen: () => { buf: PixelBuffer; ax: number; ay: number }): Frame {
  if (cacheOwner !== G.local) { cache.clear(); cacheOwner = G.local; }
  let f = cache.get(key);
  if (!f) {
    const s = gen();
    f = G.local.add('l:' + key, s.buf, s.ax, s.ay);
    cache.set(key, f);
  }
  return f;
}

export function hitstop(s: number) { G.stop = Math.max(G.stop, s); }
export function slowmo(k: number, s: number) { G.slow = k; G.slowT = s; }

/** load / save: best life, unlocks, the inherited bonus and settings */
export interface Save {
  bestStage: number;
  lives: number;
  /** eggs laid by the last life: the next pup starts with a little of its parent */
  heir: number;
  sound: boolean;
  best: { time: number; eaten: number; level: number } | null;
}
const KEY = 'mango-save';
export function loadSave(): Save {
  const d: Save = { bestStage: 1, lives: 0, heir: 0, sound: true, best: null };
  try {
    const s = localStorage.getItem(KEY);
    if (s) return { ...d, ...JSON.parse(s) };
  } catch { /* private mode */ }
  return d;
}
export function writeSave(s: Save) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* */ }
}
