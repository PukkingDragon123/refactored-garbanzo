// Mangō: the smallest life, placed pixel by pixel (at a dozen pixels across, a painter's contour turns
// to mush; these are drawn by hand like the kit icons). Facing right.
//   shrimp  a glass shrimp arched like a comma: banded abdomen, tail fan, rostrum, eye, feelers, legs
//   crab    a paddle crab head-on (crabs walk sideways): the broad lumpy carapace, the eyes on stalks,
//           both claws held up, legs splayed; two walking frames and the pinch (claws high and open)

import { PixelBuffer } from '../../art/pixel';
import { hex } from '../../art/color';
import type { C } from '../../art/color';

const PAL: Record<string, C> = {
  o: hex('#2a0e0a'), a: hex('#7a3a30'), b: hex('#c27a68'), c: hex('#eab49a'), w: hex('#fff4e6'), r: hex('#a8241a'),
  e: hex('#0a0a0a'), f: hex('#d89a84'), l: hex('#9a5444'),
  K: hex('#1a0c06'), s: hex('#3a1c10'), m: hex('#6a3418'), n: hex('#9a5226'), h: hex('#c8783a'), H: hex('#eaa060'), y: hex('#f6d8a8'),
};
export function gridBuf(rows: string[], pal: Record<string, C> = PAL): PixelBuffer {
  const w = Math.max(...rows.map(r => r.length)), h = rows.length;
  const b = new PixelBuffer(w, h);
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const c = pal[r[x]]; if (c) b.set(x, y, c); } });
  return b;
}

export const SHRIMP = [
  [
    '...............f.f',
    '..............f.f.',
    '........ooooooof..',
    '......oocbcbcbwo..',
    '....oobcrbcrbccecc',
    '...obcrbbrbbbbboo.',
    '..obcrbaaaaaaoo...',
    '.obbaoool.l.l.....',
    'oaaoo...l.l.l.....',
    'ooo...............',
  ],
  [
    '..............f..f',
    '..............f.f.',
    '........ooooooof..',
    '......oocbcbcbwo..',
    '....oobcrbcrbccecc',
    '...obcrbbrbbbbboo.',
    '..obcrbaaaaaaoo...',
    '..obaoo.l.l.l.....',
    '.oaoo....l.l.l....',
    'oooo..............',
  ],
];

export const CRAB = [
  [
    '......................',
    '.KKK..............KKK.',
    'KhyHK....e..e....KHyhK',
    'KnhhK....s..s....KhhnK',
    '.KnmK.KKKKKKKKKK.KmnK.',
    '..KnKKhHHyHHHhhnKKnK..',
    '...KnhHhhhhhhhhhnnK...',
    'KK.KnnhhhhhhhhhnnmK.KK',
    'KnKKmnnnnnnnnnnmmmKKnK',
    '.KnKKmmmmmmmmmmmmKKnK.',
    '..KsKKKsKKKKKKsKKKsK..',
    '.Ks.KsK.Ks..sK.KsK.sK.',
    'Ks..K....K..K....K..sK',
  ],
  [
    '......................',
    '.KKK..............KKK.',
    'KhyHK....e..e....KHyhK',
    'KnhhK....s..s....KhhnK',
    '.KnmK.KKKKKKKKKK.KmnK.',
    '..KnKKhHHyHHHhhnKKnK..',
    '...KnhHhhhhhhhhhnnK...',
    'KK.KnnhhhhhhhhhnnmK.KK',
    'KnKKmnnnnnnnnnnmmmKKnK',
    '.KnKKmmmmmmmmmmmmKKnK.',
    '..KsKKKsKKKKKKsKKKsK..',
    '..KsKsK.sK..Ks.KsKsK..',
    '.Ks.K...K....K...K.sK.',
  ],
  [
    'KK..................KK',
    'KhK.KK..........KK.KhK',
    'KyHKhK..........KhKHyK',
    'KnhHnK..e....e..KnHhnK',
    '.KnhK...s....s...KhnK.',
    '..KnKKKKKKKKKKKKKKnK..',
    '...KnhHHyHHHhhhhnnK...',
    'KK.KnnhhhhhhhhhnnmK.KK',
    'KnKKmnnnnnnnnnnmmmKKnK',
    '.KnKKmmmmmmmmmmmmKKnK.',
    '..KsKKKsKKKKKKsKKKsK..',
    '.Ks.KsK.Ks..sK.KsK.sK.',
    'Ks..K....K..K....K..sK',
  ],
];
