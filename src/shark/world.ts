// Mangō: what lives in the current area: the scene, the player, everything that can be bitten, the
// threats (for the lateral line and the hiding), and the floating words.

import type { SeaScene } from './scene';
import type { Shark } from './shark';

export type HitKind = 'bite' | 'slap' | 'slam' | 'roll' | 'bleed';
export interface Target {
  x: number;
  y: number;
  /** body radius for the jaws */
  rad: number;
  hp: number;
  dead: boolean;
  /** growth and hunger when eaten */
  food: number;
  xp: number;
  /** too big to swallow: bites wound it (the death roll grips it) */
  big?: boolean;
  boss?: boolean;
  /** buried or camouflaged: shown by the electro pulse */
  hidden?: boolean;
  /** can't be bitten right now (a snake in its hole) */
  shielded?: boolean;
  /** bleeding (serrated teeth) seconds left */
  bleed?: number;
  /** take a hit; returns true if it landed */
  hit(dmg: number, fx: number, fy: number, kind: HitKind): boolean;
  /** grip point for a death roll (follows the target) */
  grip?(): [number, number];
}
/** something the jaws can pick up and carry (bait, egg cases) */
export interface Carry { drop(x: number, y: number): void; draw(r: import('../gfx/renderer').Renderer, x: number, y: number, f: number): void }
export interface Pickup { x: number; y: number; gone: boolean; take(): Carry }
export interface Threat { x: number; y: number; danger: number; seen?: boolean }

export const W = {
  sc: null as unknown as SeaScene,
  pl: null as unknown as Shark,
  targets: [] as Target[],
  threats: [] as Threat[],
  pickups: [] as Pickup[],
  /** the electro pulse's glow (seconds left) */
  pulse: 0,
};

export function clearWorld() {
  W.targets.length = 0;
  W.threats.length = 0;
  W.pickups.length = 0;
  W.pulse = 0;
}
