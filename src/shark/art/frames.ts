// Posed sprite caches: a fish-kit creature rasterised on demand at whole pitch steps (so a shark
// diving or climbing is painted at that angle pixel by pixel, never a rotated quad), swim phases and
// jaw states, kept in the session atlas.

import type { Frame } from '../../gfx/renderer';
import { renderFish } from '../../art/v12/dive/fishkit';
import type { FishArt, FishPose } from '../../art/v12/dive/fishkit';
import { PixelBuffer } from '../../art/pixel';
import { G } from '../core';

export const PITCH_STEP = Math.PI / 12;
export const PITCH_MAX = 5;
export const PHASES = 8;

let uid = 0;
export interface PoseKey { pitch: number; phase: number; gape: number; eye?: 'white' | 'shut' | 'open'; turn?: number; roll?: number }

/** a posable fish-kit creature: frames by (pitch step, swim phase, gape step, eye, turn) */
export class PoseSprites {
  private cache = new Map<string, Frame>();
  private bufs = new Map<string, PixelBuffer>();
  readonly id = ++uid;
  readonly w: number;
  readonly h: number;
  constructor(
    readonly art: FishArt, readonly len: number,
    readonly pose: (k: PoseKey) => FishPose,
    /** the fish point at the anchor (the body's middle on the axis) */
    readonly anchor: [number, number] = [0.55, 0],
  ) {
    art.parts.sort((p, q) => p.z - q.z);
    this.w = Math.ceil(len * 1.32) + 8;
    this.h = Math.ceil(len * 1.32) + 8;
  }
  private key(k: PoseKey) {
    return `${k.pitch}|${k.phase}|${k.gape}|${k.eye ?? 'o'}|${k.turn ?? 0}|${k.roll ?? 0}`;
  }
  /** the posed pixels (for the skill tree's dioramas and the UI) */
  buf(k: PoseKey): PixelBuffer {
    const kk = this.key(k);
    let b = this.bufs.get(kk);
    if (!b) {
      const ps = this.pose(k);
      ps.rot = k.pitch * PITCH_STEP;
      const r = renderFish(this.art, this.len, this.w, this.h, Math.round(this.w / 2), Math.round(this.h / 2), this.anchor, ps);
      b = r.buf;
      this.bufs.set(kk, b);
    }
    return b;
  }
  frame(k: PoseKey): Frame {
    const kk = this.key(k);
    let f = this.cache.get(kk);
    if (!f) {
      const b = this.buf(k);
      f = G.atlas.add(`ps${this.id}:${kk}`, b, Math.round(this.w / 2), Math.round(this.h / 2));
      this.cache.set(kk, f);
    }
    return f;
  }
  /** paint the common frames ahead of time (level load) */
  warm(phases = PHASES, pitches = PITCH_MAX) {
    for (let p = -pitches; p <= pitches; p++) for (let i = 0; i < phases; i++) this.frame({ pitch: p, phase: i, gape: 0 });
  }
}

/** quantise a pitch (radians, + nose down) to the cache's steps */
export const pitchStep = (a: number, max = PITCH_MAX) => Math.max(-max, Math.min(max, Math.round(a / PITCH_STEP)));

const TAU = Math.PI * 2;
/** the shark's swim: the tail sweep, a travelling wave down the body, the pectorals sculling */
export function sharkPose(k: PoseKey): FishPose {
  const t = k.phase / PHASES, s = Math.sin(t * TAU), c = Math.cos(t * TAU);
  const g = k.gape / 2;
  const wave = (amp: number) => (u: number) => amp * Math.sin((t - u * 0.7) * TAU) * (1 - u) * (1 - u);
  const ps: FishPose = {
    sweep: s * (0.55 + g * 0.3), pec: 0.04 + c * 0.05 - g * 0.1, bend: wave(0.007), gape: g,
    eye: k.eye ?? (g > 0.6 ? 'white' : 'open'),
  };
  if (k.turn) { ps.sx = k.turn === 1 ? 0.62 : 0.36; ps.far = true; ps.pec2 = 0.25; }
  if (k.roll) {
    // the death roll: the body arched and the far side showing
    ps.far = true; ps.sx = 0.75 + Math.cos(k.roll * 1.5) * 0.25; ps.bend = u => -((u - 0.5) ** 2) * 0.2;
  }
  return ps;
}

/** the orca's swim: the flukes beat up and down (a vertical wave), never side to side */
export function orcaPose(k: PoseKey): FishPose {
  const t = k.phase / PHASES;
  return { bend: u => 0.03 * Math.sin((t - u * 0.5) * TAU) * Math.pow(1 - u, 2.2), pec: 0.1 + Math.cos(t * TAU) * 0.05 };
}
