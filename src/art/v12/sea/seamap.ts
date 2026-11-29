// V12 the sea kit: the map a seabed is painted from. The kelp dive passes its own (game/v12/dive/
// layout.ts: DIVE_MAP); any other underwater stage (the shark game) builds one the same shape, and the
// floor (dive/seabed.ts paintFloor) and the far bands (dive/backdrop.ts paintBand) paint it.
//
// World y runs down from the water surface (surf); depth is `ppm` world px per metre. The zone is a
// number 0..3 (0 sunlit shallows, 1 reef, 2 drop-off, 3 the open blue), eased across borders: it sets
// the water's colour, which life grows, and how blue the rock is.

export type RGB = [number, number, number];

export interface SeaMap {
  /** stage width, world px */
  W: number;
  /** world y of the surface, world px per metre */
  surf: number;
  ppm: number;
  /** world y of the floor at x (sand, rock, the boulder tops) */
  floorAt(x: number): number;
  /** world y of the floor before the boulders */
  baseY(x: number): number;
  /** metres of depth at world y */
  depthAt(y: number): number;
  /** 0 shallows .. 3 the blue, eased */
  zoneAt(x: number): number;
  /** the water's colour (0..1 rgb) at zone z and depth d (m) */
  waterRGB(z: number, d: number): RGB;
  /** boulders: [centre x, half-width, height m], and which one tops the floor at x */
  boulders: [number, number, number][];
  boulderAt(x: number): { i: number; y: number; u: number } | null;
  /** boulder i's profile at u (-1..1): height 0..1 and the facet's slope */
  boulderShape(i: number, u: number): { h: number; slope: number };
  /** the drop-off walls: x spans where the floor falls away */
  walls: [number, number][];
  inWall(x: number): boolean;
  /** 0..1 how thick the kelp canopy is over x (the floor lies in its dappled shade) */
  groveAt?(x: number): number;
  /** giant kelp (to the surface) rather than stalked kelp at x (far bands) */
  giantAt?(x: number): boolean;
  /** where a parallax layer (p, py) draws its stand-in for the surface */
  layerSurface?(p: number, py: number): number;
  /** the floor's material at x, y on the plane: 0 sand, 1 gravel and shell hash, 2 bedrock (default by zone) */
  sediment?(x: number, y: number): 0 | 1 | 2;
  /** dark openings in the walls: [x, depth m, w, h] */
  caves?: [number, number, number, number][];
  /** crayfish slots under boulders (world x of each mouth) */
  crayHoles?: number[];
  /** a big cave in a boulder's face (the groper's) */
  bigCave?: { x: number; w: number; h: number };
  /** whale-fall skeletons lying on the deep floor: [x, length px, facing 1 | -1] */
  whaleFalls?: [number, number, number][];
  /** sponge gardens on the deep floor: [x0, x1] */
  spongeGardens?: [number, number][];
  /** far pinnacles rise out of the blue beyond this x (the backdrop) */
  pinnaclesFrom?: number;
  /** the far bands' giant kelp stops beyond this x, the stalked kelp beyond `farKelpTo` */
  farGiantTo?: number;
  farKelpTo?: number;
}
