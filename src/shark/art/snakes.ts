// Mangō: the snakes, as looks for the serpent painter (src/art/serpent.ts), which paints a body from
// its spine as one continuous form: scales, ventral plates, a modelled head, a jaw that hinges.
//
//   the ember-lipped krait (invented): a sea krait ringed slate-silver and black, its upper lip and the
//     tip of its paddle tail ember-orange, a small slim head, smooth glossy scales, always wet
//   the tukutuku moray (invented): a big moray in a woven pattern of dark chocolate cells on a pale
//     ochre net (the tukutuku panels it is named for), a continuous low dorsal fin, a long jaw of
//     needle teeth, the pale eye of a night hunter
//   the Finned Leviathan: the island's great sea serpent (SERPENT_LOOKS.leviathan), the last fight

import { hex, mix } from '../../art/color';
import type { C } from '../../art/color';
import type { SerpentLook } from '../../art/serpent';
import { SERPENT_LOOKS } from '../../art/fauna';
import { scaleLook } from '../../art/serpent';

const r = (...h: string[]): C[] => h.map(x => hex(x));

export const KRAIT: SerpentLook = {
  length: 128, radius: 4.2,
  profile: [0, 0.62, 0.05, 0.74, 0.16, 0.92, 0.4, 1.04, 0.66, 1.0, 0.84, 0.78, 0.95, 0.5, 1, 0.3],
  dorsal: r('#141a20', '#1e2830', '#2c3a44', '#3e505c', '#566c78', '#728a96', '#94aab4', '#bccad0'),
  belly: hex('#e4dcb8'), throat: hex('#f08a3a'), flank: hex('#a8bcc4'),
  pattern: 'rings', patternCol: hex('#07090c'), patternCol2: hex('#c8d4da'), period: 10,
  head: 'slim', headLen: 9, headW: 1.0, eye: hex('#202426'), pupil: 'round', eyeSize: 0.85,
  scale: { kind: 'smooth', len: 2.4, rows: 7 }, bellyScute: 2.4, paddle: 1.6, wet: 0.8,
  teeth: 'fangs', tongueCol: hex('#1a1416'), mouthCol: hex('#7a2a2e'), smile: -0.1,
  edge: { gloss: 0.9, muscle: 0.5 },
};

export const MORAY: SerpentLook = {
  length: 190, radius: 8.5,
  profile: [0, 0.82, 0.06, 0.94, 0.16, 1.0, 0.4, 1.02, 0.62, 0.94, 0.8, 0.72, 0.92, 0.46, 1, 0.18],
  dorsal: r('#140e08', '#22180c', '#342410', '#4a3416', '#62461e', '#7c5c28', '#987636', '#b8964a'),
  belly: hex('#c8a858'), throat: hex('#d8bc70'),
  pattern: 'mottle', patternCol: hex('#e8cc78'), patternCol2: hex('#1a1006'), period: 9,
  head: 'eel', headLen: 22, headW: 1.25, eye: hex('#d8e0a0'), pupil: 'round', eyeSize: 1.1,
  scale: { kind: 'skin', len: 4, rows: 10 }, wet: 0.7,
  dorsalFin: { from: 0.06, to: 1, h: 6, col: hex('#5a4018'), rays: 3 },
  ventralFin: { from: 0.5, to: 1, h: 4, col: hex('#5a4018'), rays: 3 },
  teeth: 'needle', mouthCol: hex('#a84a3a'), smile: -0.25, brow: 1.4,
  edge: { gloss: 0.6, muscle: 0.6, sag: 0.02 },
};

/** the leviathan at a size the trench can hold */
export const SERPENT: SerpentLook = scaleLook(SERPENT_LOOKS.leviathan, 0.72);

/** a darker, scarred copy (the vignettes' far snakes) */
export function hazeLook(l: SerpentLook, water: C, k: number): SerpentLook {
  return { ...l, dorsal: l.dorsal.map(c => mix(c, water, k)), belly: mix(l.belly, water, k), patternCol: mix(l.patternCol, water, k) };
}
