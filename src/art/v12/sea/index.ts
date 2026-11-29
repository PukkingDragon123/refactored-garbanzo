// V12 the sea kit: everything a sea stage grows its seabed from (the kelp dive, the shark game).
//
//   seamap    SeaMap, the map interface paintFloor (dive/seabed.ts) and paintBand (dive/backdrop.ts) read
//   kit       the shared tools (masks, contours, form shading, the water-tinted outline, haze, stamp)
//   plants    seaweeds as sway-ready sprites (Strands): ecklonia, flapjack, necklace, caulerpa,
//             featherAlgae, seaLettuce, corallineTurf
//   colonial  encrusting and colonial life: seaTulip, gorgonian, blackCoral, cupCorals, bryozoan,
//             spongeCrust, deepSponge, staghorn, tableCoral, brainCoral, whaleFall; baked into a buffer:
//             jewelCarpet, zoanthidMat, crustPatch, turfTuft
//   critters  frame sets for the living props: anemone, tubeWorm, kinaFrames, seaCucumber, nudibranch,
//             hermitCrab, brittleStar
//   live      the cheap drawables that play them: Patch, Loop, Shy (anemoneLive, tubeWormLive), Crawler
//   light     the pixel caustic net on the floor: causticFrames, Caustics

export type { SeaMap, RGB } from './seamap';
export * from './kit';
export * from './plants';
export * from './colonial';
export * from './critters';
export * from './live';
export * from './light';
