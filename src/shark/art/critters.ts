// Mangō: the small life a pup hunts, in the fish kit's shape language: contours through the animal's
// landmarks (the carapace's rostrum, orbit, cervical groove, the abdomen's segments, the telson), legs and
// feelers as jointed tubes, every part with its own shading. Facing right, x 0 (tail) .. 1 (head).
//
//   shrimp    a glass shrimp: a translucent arched body banded red, the tail fan, long feelers
//   crab      a paddle crab, side on: a broad lumpy carapace, eyes on stalks, two claws, walking legs
//   crayfish  a kōura: the spined carapace, the segmented tail and fan, long whips, the big claws
//   dab       a sand dab half buried: only its eyes and the edge of its fringe show (the pulse finds it)

import { hex } from '../../art/color';
import { pal, tone, body, fin, blob, tube, pose, pk, hash } from '../../art/v12/dive/fishkit';
import type { FishArt, Part, Pt, FishPose } from '../../art/v12/dive/fishkit';
import type { PoseKey } from './frames';
import { PHASES } from './frames';

const TAU = Math.PI * 2;

export function shrimpArt(): FishArt {
  const glass = pal('#3a1e1c', '#6a3a34', '#9a5a4e', '#c8846e', '#e8b090', '#f8dcc0');
  const band = pal('#4a0c0c', '#7a1414', '#a82420', '#d0402c');
  const ink = hex('#1a0806');
  const parts: Part[] = [];
  parts.push(fin({ pts: [[0.16, -0.04], [0.06, -0.1], [-0.02, -0.08], [0.0, 0.0], [-0.02, 0.08], [0.06, 0.1], [0.16, 0.04]], rays: [[[0.15, 0], [0, -0.07]], [[0.15, 0], [0.0, 0.07]]], ramp: glass, z: 4, t: 3, alpha: 220, rayK: 0.4 }));
  parts.push(body({
    top: [[0.14, -0.04], [0.3, -0.09], [0.5, -0.13], [0.7, -0.14], [0.85, -0.12], [0.95, -0.08], [1.0, -0.05]],
    bot: [[0.14, 0.03], [0.3, 0.05], [0.5, 0.05], [0.7, 0.06], [0.85, 0.05], [0.95, 0.02], [1.0, -0.03]],
    back: glass, side: glass, belly: glass, zb: 0.3, zl: 0.8, light: 1.1, spec: 1, z: 10, headRound: 0.4,
    mark: (p, b) => {
      // red bands across the abdomen's segments
      if (p.x < 0.7 && Math.abs(((p.x * 7) % 1) - 0.5) < 0.12) return tone(band, b.t - 0.5);
      if (p.x > 0.72 && b.v < 0.5 && hash(Math.floor(p.x * 90), Math.floor(p.y * 90)) < 0.2) return tone(band, b.t);
      return null;
    },
  }));
  // feelers and legs
  parts.push(tube({ pts: [[0.98, -0.06], [1.15, -0.16], [1.3, -0.2], [1.45, -0.18]], r: [0.012, 0.01, 0.008, 0.006], ramp: glass, z: 12, t: 3.5, minPx: 0.5, move: () => ({ cx: 0.98, cy: -0.06, a: Math.sin(pk('ph') * TAU) * 0.15 }) }));
  for (let i = 0; i < 4; i++) {
    const x = 0.5 + i * 0.1;
    parts.push(tube({ pts: [[x, 0.04], [x + 0.02, 0.12], [x - 0.02, 0.18]], r: [0.012, 0.01, 0.008], ramp: glass, z: 6, t: 2.5, minPx: 0.5, move: () => ({ cx: x, cy: 0.04, a: Math.sin(pk('ph') * TAU + i) * 0.4 }) }));
  }
  return { x0: -0.02, x1: 1.0, ink, parts, head: [1, -0.04], eye: { x: 0.93, y: -0.07, r: 0.03, iris: hex('#101010'), ring: hex('#202020') } };
}

export function crabArt(): FishArt {
  const shell = pal('#1e100a', '#3a1c10', '#5a2c16', '#7e421e', '#a45a28', '#c8783a', '#e09a5a');
  const leg = pal('#1a0e08', '#341a0e', '#522a14', '#73401c', '#965626');
  const claw = pal('#140a06', '#2e160c', '#4c2412', '#6e381a', '#924c22', '#b86a32', '#e8d0b0');
  const ink = hex('#0c0603');
  const parts: Part[] = [];
  // walking legs (four a side seen side on: the near ones bright, the far ones dark), stepping
  for (let i = 0; i < 4; i++) {
    const x = 0.28 + i * 0.13, near = i % 2 === 0;
    const swing = () => Math.sin(pk('ph') * TAU + i * 1.6) * 0.32;
    parts.push(tube({
      pts: [[x, 0.08], [x + (x - 0.5) * 0.4, 0.2], [x + (x - 0.5) * 0.9, 0.34]], r: [0.03, 0.024, 0.014], ramp: near ? leg : leg.map(c => c), z: near ? 14 : 3, t: near ? 2.6 : 1.2, rings: 2, ink: true,
      move: () => ({ cx: x, cy: 0.08, a: swing() }),
    }));
  }
  // the carapace: broad, its front edge toothed, a lumpy top
  parts.push(blob({
    pts: [[0.12, 0.06], [0.14, -0.04], [0.22, -0.12], [0.34, -0.17], [0.5, -0.19], [0.66, -0.17], [0.78, -0.12], [0.86, -0.05], [0.9, 0.02], [0.84, 0.08], [0.7, 0.12], [0.5, 0.13], [0.3, 0.12], [0.18, 0.1]],
    ramp: shell, z: 10, t: 3.2, dome: 0.6, ink: true,
    mark: (p, t) => {
      // granules and the paler rim
      if (hash(Math.floor(p.x * 60), Math.floor(p.y * 60)) < 0.12) return tone(shell, t + 1.2);
      if (p.y > 0.06) return tone(shell, t - 0.6);
      return null;
    },
  }));
  // claws: the near one raised (it rises to pinch)
  const raise = () => pk('pinch');
  parts.push(tube({ pts: [[0.84, 0.02], [0.96, -0.02], [1.04, -0.1]], r: [0.04, 0.04, 0.035], ramp: claw, z: 12, t: 2.8, ink: true, move: () => ({ cx: 0.84, cy: 0.02, a: -raise() * 0.6 }) }));
  parts.push(blob({
    pts: [[1.0, -0.08], [1.06, -0.18], [1.14, -0.22], [1.2, -0.2], [1.18, -0.14], [1.12, -0.12], [1.2, -0.1], [1.16, -0.04], [1.06, -0.03]],
    ramp: claw, z: 13, t: 3, dome: 0.7, ink: true,
    move: () => ({ cx: 0.84, cy: 0.02, a: -raise() * 0.6 }),
    mark: (p, t) => (p.x > 1.13 ? tone(claw, 6) : t > 4 ? tone(claw, t) : null),
  }));
  // eyes on stalks
  parts.push(tube({ pts: [[0.74, -0.16], [0.76, -0.24]], r: [0.016, 0.022], ramp: shell, z: 11, t: 2.2, ink: true }));
  return { x0: 0.1, x1: 1.2, ink, parts, head: [1.1, -0.1], eye: { x: 0.762, y: -0.25, r: 0.022, iris: hex('#0a0a0a'), ring: hex('#1a1a1a') } };
}

export function crayfishArt(): FishArt {
  const shell = pal('#1c0806', '#36100a', '#561a0e', '#7a2812', '#a03a18', '#c45422', '#de7a38', '#f0a85a');
  const pale = pal('#5a3a20', '#7a5230', '#9c6e44', '#c09060', '#dcb282');
  const ink = hex('#0e0403');
  const parts: Part[] = [];
  // tail fan
  parts.push(fin({ pts: [[0.12, -0.03], [0.04, -0.09], [-0.03, -0.08], [-0.05, 0.0], [-0.03, 0.08], [0.04, 0.09], [0.12, 0.03]], rays: [[[0.11, 0], [-0.03, -0.06]], [[0.11, 0], [-0.04, 0]], [[0.11, 0], [-0.03, 0.06]]], ramp: shell, z: 4, t: 3, alpha: 255, rayK: 0.6 }));
  // walking legs
  for (let i = 0; i < 4; i++) {
    const x = 0.5 + i * 0.07;
    parts.push(tube({ pts: [[x, 0.05], [x + 0.03, 0.14], [x + 0.0, 0.22]], r: [0.02, 0.017, 0.012], ramp: shell, z: i % 2 ? 3 : 13, t: i % 2 ? 1.4 : 2.6, rings: 2, ink: true, move: () => ({ cx: x, cy: 0.04, a: Math.sin(pk('ph') * TAU + i * 1.5) * 0.3 }) }));
  }
  // the body: the tail's segments and the spiny carapace in one contour
  parts.push(body({
    top: [[0.1, -0.05], [0.2, -0.085], [0.3, -0.105], [0.42, -0.12], [0.5, -0.125], [0.6, -0.14], [0.7, -0.15], [0.8, -0.135], [0.88, -0.1], [0.94, -0.065], [1.0, -0.025]],
    bot: [[0.1, 0.04], [0.2, 0.06], [0.3, 0.07], [0.42, 0.07], [0.5, 0.065], [0.6, 0.07], [0.7, 0.075], [0.8, 0.07], [0.88, 0.055], [0.94, 0.035], [1.0, 0.0]],
    back: shell, side: shell, belly: pale, zb: 0.4, zl: 0.78, light: 1.1, spec: 0.8, z: 10, headRound: 0.3,
    mark: (p, b) => {
      // the tail's segment seams; the cervical groove; spines along the carapace's top
      if (p.x < 0.48 && Math.abs(((p.x * 12.5) % 1) - 0.5) < 0.1 && b.v < 0.75) return tone(shell, b.t - 1.3);
      if (Math.abs(p.x - 0.62) < 0.008) return tone(shell, b.t - 1.2);
      if (p.x > 0.5 && b.v < 0.2 && hash(Math.floor(p.x * 120), 3) < 0.3) return tone(shell, b.t + 1.5);
      return null;
    },
  }));
  // the big claw, held forward
  const clawPts: Pt[] = [[0.9, 0.03], [1.05, 0.05], [1.18, 0.02]];
  parts.push(tube({ pts: clawPts, r: [0.035, 0.04, 0.045], ramp: shell, z: 12, t: 2.8, ink: true, rings: 1, move: () => ({ cx: 0.9, cy: 0.03, a: -pk('pinch') * 0.5 }) }));
  parts.push(blob({ pts: [[1.16, -0.03], [1.24, -0.07], [1.36, -0.06], [1.44, -0.01], [1.34, 0.02], [1.4, 0.07], [1.26, 0.09], [1.16, 0.06]], ramp: shell, z: 13, t: 3, dome: 0.6, ink: true, move: () => ({ cx: 0.9, cy: 0.03, a: -pk('pinch') * 0.5 }) }));
  // the whips
  parts.push(tube({ pts: [[0.98, -0.03], [1.15, -0.12], [1.35, -0.2], [1.55, -0.22], [1.7, -0.18]], r: [0.01, 0.008, 0.007, 0.006, 0.005], ramp: shell, z: 11, t: 3.4, minPx: 0.5, move: () => ({ cx: 0.98, cy: -0.03, a: Math.sin(pk('ph') * TAU) * 0.1 }) }));
  return { x0: -0.05, x1: 1.42, ink, parts, head: [1.0, -0.02], eye: { x: 0.95, y: -0.05, r: 0.018, iris: hex('#0a0a0a'), ring: hex('#2a1008') } };
}

/** a generic critter pose: the legs and feelers on the swim phase, the claw raised to pinch */
export function critterPose(k: PoseKey): FishPose {
  return { k: { ph: k.phase / PHASES, pinch: k.gape / 2 } };
}
void pose;
