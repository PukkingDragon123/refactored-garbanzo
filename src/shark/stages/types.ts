// Mangō: what a life stage's script provides to the director.

import type { Life } from '../life';
import type { Boss } from '../boss/base';

export interface Script {
  /** the SeaMap it is played on (MAPS key) */
  map: string;
  title: string;
  sub: string;
  /** spawn things, place the shark; boss: start straight at the boss fight (?boss=) */
  enter(L: Life, boss: boolean): void;
  update(dt: number, L: Life): void;
  /** draw on the UI canvas (QTEs, overlays) */
  ui?(dt: number, L: Life): void;
  /** the boss whose bar shows */
  boss(): Boss | null;
  /** the current objective (floats top right) */
  goal: string;
  /** the HUD hidden (the egg) */
  hud?: boolean;
  /** the music for the stage */
  /** state for the tests */
  dbg?: () => unknown;
  music?: 'wonder' | 'explore' | 'tension' | 'spooky' | 'night' | 'aroha' | 'title';
}
