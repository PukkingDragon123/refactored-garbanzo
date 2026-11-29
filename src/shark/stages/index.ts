// Mangō: the seven life stages' scripts.

import type { Script } from './types';
import { eggStage } from './egg';
import { nurseryStage } from './nursery';
import { reefStage } from './reef';
import { dropStage } from './drop';
import { blueStage } from './blue';
import { matingStage } from './mating';
import { trenchStage } from './trench';

export function makeScript(stage: number): Script {
  switch (stage) {
    case 1: return eggStage();
    case 2: return nurseryStage();
    case 3: return reefStage();
    case 4: return dropStage();
    case 5: return blueStage();
    case 6: return matingStage();
    default: return trenchStage();
  }
}
