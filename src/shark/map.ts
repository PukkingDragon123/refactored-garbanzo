// Mangō: the sea maps. One SeaMap per area of the shark's life: the floor line, where the rock is (and
// the cave interiors behind it), the dens the snakes live in, the kelp groves, the water's colour by
// depth and the light. The scene, the painter and the physics all read the same map.

import { clamp, fbm1, fbm2, noise1 } from '../core/math';

export type RGB = [number, number, number];
/** 0 open water, 1 rock, 2 the back wall of a cave or den (open to swim, painted dark) */
export type Cell = 0 | 1 | 2;
export type RockKind = 'reef' | 'cave' | 'trench';

/** a hole in the rock (the krait's holes, the moray's crevices, the crayfish's den) */
export interface Den { x: number; y: number; r: number; face: number }

export interface SeaMap {
  id: string;
  name: string;
  W: number;
  /** the deepest the map goes */
  H: number;
  /** the surface line (null: too deep to see it) */
  surf: number | null;
  zoom: number;
  floor(x: number): number;
  cell(x: number, y: number): Cell;
  /** sand lies this deep over the rock at x (0: bare rock) */
  sand(x: number): number;
  rock: RockKind;
  /** the water's colour at depth y */
  water(y: number): RGB;
  /** ambient light at depth y (1 sunlit .. 0 black) */
  light(y: number): number;
  giant: [number, number, number][];
  stalked: [number, number, number][];
  grass: [number, number, number][];
  dens: Den[];
  spawn: [number, number];
  shafts: number[];
  minY: number;
  maxY: number;
}

const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** a rock outcrop's height at x: an irregular hump, steep sides, a broken crown */
function crag(x: number, cx: number, hw: number, h: number, seed: number) {
  const u = (x - cx) / hw;
  if (Math.abs(u) >= 1) return 0;
  const body = Math.pow(1 - u * u, 0.55);
  const crown = 0.82 + fbm1(x / 14, 3, seed) * 0.36 - Math.abs(noise1(x / 5, seed + 3) - 0.5) * 0.12;
  return h * body * crown;
}
const segD = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  const t = l ? clamp(((x - ax) * dx + (y - ay) * dy) / l) : 0;
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
};
/** a tunnel network: polylines with a radius at each point */
type Tunnel = [number, number, number][];
function inTunnels(T: Tunnel[], x: number, y: number, wob: number) {
  for (const t of T) for (let i = 1; i < t.length; i++) {
    const [ax, ay, ar] = t[i - 1], [bx, by, br] = t[i];
    if (x < Math.min(ax, bx) - 90 || x > Math.max(ax, bx) + 90) continue;
    const d = segD(x, y, ax, ay, bx, by);
    const r = (ar + br) / 2 + wob;
    if (d < r) return true;
  }
  return false;
}
function denCell(dens: Den[], x: number, y: number): boolean {
  for (const d of dens) {
    const dx = x - d.x, dy = y - d.y;
    if (Math.abs(dx) > d.r * 1.6 || Math.abs(dy) > d.r * 1.6) continue;
    const a = Math.atan2(dy, dx);
    const rr = d.r * (0.8 + noise1(a * 2.4 + d.x, 7) * 0.4) * (1 - 0.18 * Math.cos(a - d.face));
    if (dx * dx + dy * dy < rr * rr) return true;
    // the mouth of the den runs out to the open water along its face
    const fx = Math.cos(d.face), fy = Math.sin(d.face);
    const along = dx * fx + dy * fy, across = Math.abs(-dx * fy + dy * fx);
    if (along > 0 && along < d.r * 1.3 && across < d.r * (0.85 - along / (d.r * 2.2)) * (0.85 + noise1(along * 0.4 + d.y, 3) * 0.3)) return true;
  }
  return false;
}

function base(o: Partial<SeaMap> & Pick<SeaMap, 'id' | 'name' | 'W' | 'H' | 'floor' | 'water'>): SeaMap {
  const m: SeaMap = {
    surf: 0, zoom: 1, rock: 'reef', light: () => 1,
    giant: [], stalked: [], grass: [], dens: [], spawn: [200, 120], shafts: [], minY: -20, maxY: o.H,
    sand: () => 8,
    cell: (x, y) => (y > m.floor(x) ? 1 : 0),
    ...o,
  } as SeaMap;
  return m;
}

// ------------------------------------------------------------------ 1-2 the kelp nursery
function nursery(): SeaMap {
  const W = 1900;
  const rocks: [number, number, number, number][] = [[60, 80, 70, 1], [430, 70, 64, 2], [880, 110, 96, 3], [1290, 60, 46, 4], [1560, 130, 124, 5], [1840, 90, 90, 6]];
  const fl = (x: number) => 262 + (fbm1(x / 190, 3, 11) - 0.5) * 34 - rocks.reduce((m, [cx, hw, h, s]) => Math.max(m, crag(x, cx, hw, h, s)), 0);
  const dens: Den[] = [{ x: 1500, y: 0, r: 13, face: Math.PI }];
  dens[0].y = fl(1500) + 28;
  const m = base({
    id: 'nursery', name: 'The Kelp Nursery', W, H: 330, zoom: 2, floor: fl,
    water: y => lerp3([0.42, 0.66, 0.52], [0.1, 0.26, 0.24], clamp(y / 300)),
    light: y => 1 - clamp(y / 340) * 0.35,
    sand: x => (rocks.some(([cx, hw]) => Math.abs(x - cx) < hw * 0.9) ? 0 : 9 + noise1(x / 30, 2) * 5),
    giant: [[0, 330, 1.1], [560, 800, 1.2], [1000, 1220, 1.0], [1360, 1480, 0.8], [1660, 1900, 1.1]],
    stalked: [[380, 480, 1], [820, 940, 1], [1500, 1620, 0.8]],
    grass: [[330, 560, 1], [760, 1000, 0.8], [1200, 1380, 1]],
    dens, spawn: [170, 160], shafts: [120, 380, 520, 700, 940, 1120, 1320, 1600, 1780], minY: -24, maxY: 320,
  });
  m.cell = (x, y) => (denCell(dens, x, y) ? 2 : y > fl(x) ? 1 : 0);
  return m;
}

// ------------------------------------------------------------------ 3 the reef
function reef(): SeaMap {
  const W = 3300;
  const rocks: [number, number, number, number][] = [
    [140, 120, 90, 1], [470, 80, 70, 2], [760, 150, 120, 3], [1100, 70, 60, 4], [1380, 130, 110, 5], [1700, 90, 80, 6], [1980, 120, 100, 7],
    // the krait's ground: tumbled reef riddled with holes
    [2380, 110, 150, 8], [2640, 80, 90, 9], [2900, 130, 170, 10], [3180, 120, 130, 11],
  ];
  const fl = (x: number) => 420 + (fbm1(x / 240, 3, 21) - 0.5) * 40 - rocks.reduce((m, [cx, hw, h, s]) => Math.max(m, crag(x, cx, hw, h, s)), 0);
  const dens: Den[] = [
    { x: 2330, y: 0, r: 9, face: Math.PI }, { x: 2440, y: 0, r: 8, face: -0.2 }, { x: 2650, y: 0, r: 8, face: -Math.PI / 2 },
    { x: 2850, y: 0, r: 9, face: Math.PI * 0.95 }, { x: 2960, y: 0, r: 9, face: 0.1 }, { x: 3150, y: 0, r: 8, face: Math.PI },
  ];
  for (const d of dens) d.y = fl(d.x + Math.cos(d.face) * 12) + 16;
  const m = base({
    id: 'reef', name: 'The Reef', W, H: 470, zoom: 1.5, floor: fl,
    water: y => lerp3([0.34, 0.66, 0.68], [0.06, 0.22, 0.3], clamp(y / 440)),
    light: y => 1 - clamp(y / 480) * 0.4,
    sand: x => (rocks.some(([cx, hw]) => Math.abs(x - cx) < hw * 0.85) ? 0 : 8 + noise1(x / 40, 5) * 6),
    giant: [[0, 120, 0.7], [560, 640, 0.6]],
    stalked: [[100, 260, 1.1], [700, 860, 1.2], [1320, 1460, 1], [1900, 2080, 1], [2300, 2450, 0.7], [2860, 3000, 0.7]],
    grass: [[260, 420, 1], [900, 1040, 0.9], [1500, 1650, 1], [2150, 2280, 0.8]],
    dens, spawn: [120, 200], shafts: [80, 300, 560, 820, 1060, 1310, 1600, 1880, 2160, 2420, 2700, 2980, 3200], minY: -26, maxY: 460,
  });
  m.cell = (x, y) => (denCell(dens, x, y) ? 2 : y > fl(x) ? 1 : 0);
  return m;
}

// ------------------------------------------------------------------ 4 the drop-off and the caves
function dropoff(): SeaMap {
  const W = 3800;
  const shelf = (x: number) => 340 + (fbm1(x / 120, 3, 31) - 0.5) * 30 - crag(x, 260, 120, 70, 3) - crag(x, 640, 90, 50, 4);
  const deep = (x: number) => 930 + (fbm1(x / 200, 3, 33) - 0.5) * 50;
  const fl = (x: number) => {
    if (x < 880) return shelf(x);
    if (x < 1060) { const t = (x - 880) / 180; return shelf(880) + (deep(1060) - shelf(880)) * (t * t * (3 - 2 * t)) + (fbm1(x / 9, 2, 5) - 0.5) * 30; }
    return deep(x);
  };
  // the massif: a mountain of rock out of the deep floor, tunnelled through
  const massTop = (x: number) => 430 + (fbm1(x / 150, 4, 41) - 0.5) * 120 + Math.pow(Math.abs(x - 2650) / 950, 3) * 600;
  const tunnels: Tunnel[] = [
    [[1640, 720, 30], [1900, 700, 34], [2150, 680, 32], [2400, 705, 34], [2700, 700, 36], [2820, 700, 40]],
    [[2150, 680, 28], [2130, 540, 26], [2180, 420, 30]],
    [[2980, 700, 36], [3330, 640, 34], [3560, 560, 30]],
    [[2400, 705, 26], [2520, 800, 28], [2760, 790, 30], [2850, 760, 30]],
  ];
  // the moray's chamber: an oval hall, crevices round its walls facing in
  const CH = { x: 2900, y: 700, rx: 150, ry: 92 };
  const dens: Den[] = [-1.9, -0.9, 0.2, 1.3, 2.4].map(a => ({
    x: CH.x + Math.cos(a) * (CH.rx + 8), y: CH.y + Math.sin(a) * (CH.ry + 8), r: 13, face: Math.atan2(-Math.sin(a) * CH.rx, -Math.cos(a) * CH.ry),
  }));
  const inHall = (x: number, y: number) => ((x - CH.x) / CH.rx) ** 2 + ((y - CH.y) / CH.ry) ** 2 < 1 + (fbm2(x / 30, y / 30, 2, 9) - 0.5) * 0.3;
  const inMass = (x: number, y: number) => x > 1600 && x < 3700 && y > massTop(x);
  const m = base({
    id: 'dropoff', name: 'The Drop-off', W, H: 1000, zoom: 1.5, floor: fl, rock: 'cave',
    water: y => (y < 420 ? lerp3([0.26, 0.54, 0.64], [0.1, 0.26, 0.38], clamp(y / 420)) : lerp3([0.1, 0.26, 0.38], [0.01, 0.04, 0.1], clamp((y - 420) / 500))),
    light: y => 1 - clamp(y / 900) * 0.62,
    sand: x => (x > 880 && x < 1060 ? 0 : x < 880 ? 7 : 4 + noise1(x / 50, 9) * 5),
    stalked: [[100, 380, 1.1], [520, 760, 1]],
    grass: [[380, 520, 1]],
    dens, spawn: [140, 220], shafts: [100, 340, 600, 820, 1160, 1500, 1900, 2300], minY: -26, maxY: 980,
  });
  m.cell = (x, y) => {
    if (y > fl(x)) return 1;
    if (!inMass(x, y)) return 0;
    if (denCell(dens, x, y)) return 2;
    const wob = (fbm2(x / 40, y / 40, 2, 7) - 0.5) * 26;
    return inHall(x, y) || inTunnels(tunnels, x, y, wob) ? 2 : 1;
  };
  return m;
}

// ------------------------------------------------------------------ 5 the open blue
function blue(): SeaMap {
  const W = 5400;
  const refuge = (x: number) => crag(x, 4980, 520, 520, 51) + crag(x, 4500, 160, 220, 52) + crag(x, 5300, 200, 380, 53);
  const fl = (x: number) => 1040 + (fbm1(x / 300, 3, 61) - 0.5) * 90 - refuge(x) - crag(x, 600, 300, 160, 62);
  const m = base({
    id: 'blue', name: 'The Open Blue', W, H: 1080, zoom: 1, floor: fl,
    water: y => lerp3([0.26, 0.56, 0.8], [0.02, 0.07, 0.2], clamp(y / 1000)),
    light: y => 1 - clamp(y / 1100) * 0.55,
    sand: x => (x > 4400 ? 3 : 6),
    stalked: [[4560, 4700, 1], [4800, 5200, 1.2]],
    giant: [[4700, 5000, 0.8]],
    spawn: [260, 220], shafts: Array.from({ length: 22 }, (_, i) => 120 + i * 240 + Math.sin(i * 2.1) * 60), minY: -30, maxY: 1060,
  });
  return m;
}

// ------------------------------------------------------------------ 6 the mating grounds (a dusk kelp forest)
function mating(): SeaMap {
  const W = 2600;
  const rocks: [number, number, number, number][] = [[200, 140, 90, 1], [700, 100, 70, 2], [1250, 180, 130, 3], [1800, 120, 90, 4], [2350, 160, 110, 5]];
  const fl = (x: number) => 400 + (fbm1(x / 200, 3, 71) - 0.5) * 40 - rocks.reduce((m, [cx, hw, h, s]) => Math.max(m, crag(x, cx, hw, h, s)), 0);
  return base({
    id: 'mating', name: 'The Mating Grounds', W, H: 440, zoom: 1, floor: fl,
    water: y => lerp3([0.62, 0.58, 0.42], [0.1, 0.16, 0.2], clamp(y / 420)),
    light: y => 0.92 - clamp(y / 440) * 0.4,
    sand: x => (rocks.some(([cx, hw]) => Math.abs(x - cx) < hw * 0.85) ? 0 : 9),
    giant: [[0, 400, 1.2], [520, 900, 1.1], [1050, 1500, 1.0], [1620, 2000, 1.1], [2150, 2600, 1.2]],
    stalked: [[380, 560, 1], [1450, 1640, 1]],
    grass: [[880, 1080, 1], [1980, 2160, 1]],
    spawn: [160, 200], shafts: [140, 420, 760, 1100, 1400, 1700, 2000, 2300], minY: -26, maxY: 430,
  });
}

// ------------------------------------------------------------------ 7 the trench
function trench(): SeaMap {
  const W = 2200, H = 1780;
  const open = (y: number) => (y > 1150 ? Math.min(1, (y - 1150) / 180) : 0);
  const wallL = (y: number) => 640 + (fbm1(y / 120, 4, 81) - 0.5) * 260 - open(y) * 330;
  const wallR = (y: number) => 1560 + (fbm1(y / 130, 4, 82) - 0.5) * 260 + open(y) * 330;
  const fl = (x: number) => 1700 + (fbm1(x / 160, 3, 83) - 0.5) * 50 - crag(x, 640, 90, 70, 84) - crag(x, 1580, 110, 90, 85);
  // ledges sticking out of the walls on the way down
  const ledges: [number, number, number, number][] = [[800, 360, 120, 26], [1420, 620, 130, 30], [820, 900, 150, 32], [1400, 1080, 120, 28]];
  const m = base({
    id: 'trench', name: 'The Trench', W, H, surf: null, zoom: 1, floor: fl, rock: 'trench',
    water: y => lerp3([0.06, 0.16, 0.26], [0.0, 0.01, 0.03], clamp(y / 1500)),
    light: y => 0.55 - clamp(y / 1400) * 0.47,
    sand: () => 3,
    spawn: [1100, 90], shafts: [], minY: 0, maxY: H,
  });
  m.cell = (x, y) => {
    if (y > fl(x)) return 1;
    if (x < wallL(y) || x > wallR(y)) return 1;
    for (const [cx, cy, hw, hh] of ledges) {
      const dx = (x - cx) / hw, dy = (y - cy) / hh;
      if (dy > -1 && dy < 1 && Math.abs(dx) < 1 - dy * dy * 0.3 + (fbm1(x / 12, 2, cy) - 0.5) * 0.3 && dy > -0.3 + Math.abs(dx) * 0.4 - 0.7) return 1;
    }
    return 0;
  };
  return m;
}

export const MAPS: Record<string, () => SeaMap> = { nursery, reef, dropoff, blue, mating, trench };
/** the top of the open water above x: the first rock below the surface (for kelp and props) */
export function groundAt(m: SeaMap, x: number, from = m.surf ?? 0): number {
  for (let y = Math.max(0, from); y < m.H; y += 1) if (m.cell(x, y) === 1) return y;
  return m.H;
}
