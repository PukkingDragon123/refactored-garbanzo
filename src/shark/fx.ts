// Mangō: the feel of a hit. Blood clouds and scale flecks, bubble bursts, silt puffs, the electro pulse
// ring, hitstop and shake, and the sounds. Everything is hard pixels: dithered puffs, single-pixel
// flecks and bubbles.

import { rand } from '../core/math';
import { audio } from '../core/audio';
import type { Sfx } from '../core/audio';
import { G, A, hitstop } from './core';
import type { SeaScene } from './scene';

let SC: SeaScene | null = null;
export const setFxScene = (s: SeaScene | null) => { SC = s; };

export function sfx(s: Sfx, vol = 1, pitch = 1, x?: number) {
  const pan = x !== undefined && SC ? Math.max(-1, Math.min(1, (x - SC.st.cam.x) / 300)) : 0;
  audio.play(s, { vol, pitch: pitch * rand.range(0.94, 1.06), pan });
}

export function blood(x: number, y: number, n = 10, k = 1, vx = 0, vy = 0) {
  if (!SC) return;
  const P = SC.main.particles;
  for (let i = 0; i < n; i++) {
    const a = rand.range(0, Math.PI * 2), s = rand.range(6, 30) * k;
    P.spawn({ frame: A.puff[rand.int(0, 2)], x: x + rand.range(-2, 2), y: y + rand.range(-2, 2), vx: Math.cos(a) * s + vx * 0.3, vy: Math.sin(a) * s + vy * 0.3, drag: 2.4, life: rand.range(1.2, 2.6), size: rand.range(0.5, 1) * k, size1: rand.range(1.2, 2) * k, color: [0.46, 0.06, 0.08], color1: [0.3, 0.1, 0.12], alpha: 0.9, alpha1: 0 });
  }
  for (let i = 0; i < n / 2; i++) {
    const a = rand.range(0, Math.PI * 2), s = rand.range(30, 80) * k;
    P.spawn({ frame: A.fleck, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 3, ay: 18, life: rand.range(0.6, 1.4), rot: rand.range(0, 6), vrot: rand.range(-9, 9), color: [0.95, 0.9, 0.82], alpha: 1, alpha1: 0 });
  }
}

export function bubbles(x: number, y: number, n = 6, spread = 4) {
  if (!SC) return;
  const P = SC.main.particles;
  for (let i = 0; i < n; i++) P.spawn({ frame: rand.chance(0.3) ? A.bubble : A.bubbleS, x: x + rand.range(-spread, spread), y: y + rand.range(-spread, spread), vx: rand.range(-8, 8), vy: rand.range(-30, -12), ay: -14, drag: 1.2, life: rand.range(1.2, 2.6), wobble: 3, wobbleF: 3, color: [0.85, 0.96, 1], alpha: 0.95, alpha1: 0.2, floorY: (SC.map.surf ?? -1e9) + 1, onFloor: 'die' });
}

export function silt(x: number, y: number, n = 8, k = 1) {
  if (!SC) return;
  const P = SC.main.particles;
  const c = SC.map.rock === 'reef' ? [0.6, 0.56, 0.44] as [number, number, number] : [0.34, 0.38, 0.4] as [number, number, number];
  for (let i = 0; i < n; i++) P.spawn({ frame: A.puff[rand.int(0, 2)], x: x + rand.range(-6, 6) * k, y: y + rand.range(-2, 2), vx: rand.range(-14, 14) * k, vy: rand.range(-14, -2) * k, drag: 1.6, life: rand.range(1.5, 3), size: 0.6 * k, size1: 1.8 * k, color: c, alpha: 0.7, alpha1: 0 });
}

/** a sharp glint where the teeth meet */
export function snap(x: number, y: number, k = 1) {
  if (!SC) return;
  const P = SC.main.glowParticles;
  for (let i = 0; i < 5; i++) {
    const a = rand.range(0, Math.PI * 2);
    P.spawn({ frame: A.dot2, x, y, vx: Math.cos(a) * 50 * k, vy: Math.sin(a) * 50 * k, drag: 6, life: 0.25, color: [1, 0.96, 0.86], alpha: 1, alpha1: 0, glow: true, intensity: 2 });
  }
}

/** a hit that lands: freeze, shake, blood, sound */
export function impact(x: number, y: number, power: number, o: { blood?: boolean; vx?: number; vy?: number; big?: boolean } = {}) {
  if (!SC) return;
  hitstop(0.035 + power * 0.05);
  SC.st.shake(1 + power * 3.5, 0.18 + power * 0.18);
  if (o.blood !== false) blood(x, y, Math.round(5 + power * 10), 0.7 + power * 0.6, o.vx, o.vy);
  snap(x, y, 0.6 + power);
  bubbles(x, y, 3 + Math.round(power * 4));
  G.r.post.flash = Math.max(G.r.post.flash, power > 0.7 ? 0.18 : 0);
}

/** the electro pulse: a ring of hard light rolling out */
export function ring(x: number, y: number, R: number, col: [number, number, number] = [0.6, 0.95, 1]) {
  if (!SC) return;
  const P = SC.main.glowParticles;
  const n = Math.round(R * 0.5);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    P.spawn({ frame: A.dot, x, y, vx: Math.cos(a) * R * 1.6, vy: Math.sin(a) * R * 1.6, drag: 1.6, life: 0.9, color: col, alpha: 1, alpha1: 0, glow: true, intensity: 2.2 });
  }
}

/** the yolk and shreds of the egg case when the pup tears out */
export function burst(x: number, y: number, col: [number, number, number], n = 18) {
  if (!SC) return;
  const P = SC.main.particles;
  for (let i = 0; i < n; i++) {
    const a = rand.range(0, Math.PI * 2), s = rand.range(10, 60);
    P.spawn({ frame: rand.chance(0.5) ? A.puff[0] : A.fleck, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 2, ay: 6, life: rand.range(1, 2.4), rot: rand.range(0, 6), vrot: rand.range(-6, 6), color: col, alpha: 1, alpha1: 0 });
  }
}
