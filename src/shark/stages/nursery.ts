// Mangō, life stage 2: the pup in the kelp nursery. Learn to swim and bite on shrimp, sprats and
// crabs; kingfish hunt the open water between the groves (hide in the kelp: in a thicket they lose you).
// Eat enough to grow, then the crayfish comes out of its den under the big rock, and your sister wants
// it too: the first duel.

import { rand } from '../../core/math';
import { audio } from '../../core/audio';
import { W } from '../world';
import { RUN } from '../skills';
import type { Prey } from '../prey';
import { Sister } from '../boss/sister';
import { addPrey, addSchool, addHunter, spotNearFloor, spotAway, aliveOf, Once, overPl, arena, keepIn } from './common';
import { say } from '../ui/text';
import { sfx } from '../fx';
import type { Script } from './types';
import type { Life } from '../life';

type Ph = 'grow' | 'den' | 'duel' | 'feast' | 'grown';

export function nurseryStage(): Script {
  let ph: Ph = 'grow';
  let t = 0;
  let cray: Prey | null = null;
  let sister: Sister | null = null;
  const once = new Once();
  let moved = 0;
  let respawn = 0;
  const A0 = 1260, A1 = 1860;
  const S: Script = {
    map: 'nursery', title: 'The Kelp Nursery', sub: 'eat, hide, grow', goal: 'EAT AND GROW', music: 'wonder',
    enter(_L, boss) {
      const sc = W.sc, m = sc.map;
      for (let i = 0; i < 18; i++) { const [x, y] = spotNearFloor(240, m.W - 120, 6, 50); addPrey({ kind: 'shrimp', len: 14, x, y, food: 1.2, xp: 3, hp: 2, speed: 32, shy: 46 }); }
      for (let i = 0; i < 5; i++) { const [x, y] = spotNearFloor(300, m.W - 300, 0, 2); addPrey({ kind: 'crab', len: 20, x, y, food: 2.2, xp: 6, hp: 9, home: [x - 70, x + 70, y, y] }); }
      for (let i = 0; i < 4; i++) { const [x, y] = spotNearFloor(400, m.W - 300, 20, 80); addPrey({ kind: 'fish', id: 'glassmaomao', len: 11, x, y, food: 1.6, xp: 4, hp: 4, speed: 46 }); }
      addSchool('sprat', 26, [480, 860, 90, 180], 0.9, 0.8, 2);
      addSchool('sprat', 22, [1050, 1380, 70, 160], 0.9, 0.8, 2);
      addHunter('kingfish', 760, 120, [560, 1040, 60, 190], 8, 130);
      addHunter('kingfish', 1250, 100, [1050, 1420, 50, 170], 8, 130);
      if (boss) { RUN.r.growth = 1; W.pl.x = 1300; W.pl.y = m.floor(1300) - 40; ph = 'den'; t = 0; }
    },
    update(dt, L: Life) {
      t += dt;
      const p = W.pl, sc = W.sc, m = sc.map;
      const R = RUN.r;
      sc.focus.x = p.x; sc.focus.y = p.y; sc.focus.vx = p.vx; sc.focus.vy = p.vy; sc.focus.lead = 1;
      // the lessons, each once, as they become useful
      if (t > 0.8) once.say('swim', 'WASD or ARROWS to swim', overPl(), { life: 4 });
      if (p.speed > 30) moved += dt;
      if (moved > 3) once.say('sprint', 'hold SHIFT to sprint - it tires you', overPl(), { life: 4 });
      if (moved > 2 && !once.has('bite')) {
        for (const q of W.targets) if (!q.dead && Math.hypot(q.x - p.x, q.y - p.y) < 70) { once.say('bite', 'SPACE (or click) to BITE', overPl(), { life: 4 }); break; }
      }
      if (R.eaten === 1) once.say('ate', 'Eat to grow. Keep your stomach full.', overPl(), { life: 4 });
      if (R.eaten >= 4) once.say('slap', 'Q: a tail slap knocks things back', overPl(), { life: 3.5 });
      for (const th of W.threats) {
        if (th.seen && Math.hypot(th.x - p.x, th.y - p.y) < 220) { if (once.say('king', 'A kingfish! Hide in the kelp.', overPl(), { style: 'scared', life: 3 })) sfx('alert', 0.5, 1); }
      }
      if (p.hidden && once.has('king')) once.say('hid', 'Hidden. In the thick kelp it cannot see you.', overPl(), { style: 'whisper', life: 3 });
      // keep the larder stocked, away from the shark
      respawn -= dt;
      if (respawn <= 0) {
        respawn = 3;
        if (aliveOf('shrimp') < 12) { const [x, y] = spotAway(220, m.W - 100, 6, 50); addPrey({ kind: 'shrimp', len: 14, x, y, food: 1.2, xp: 3, hp: 2, speed: 32, shy: 46 }); }
        if (aliveOf('crab') < 3) { const [x, y] = spotAway(300, m.W - 300, 0, 2); addPrey({ kind: 'crab', len: 20, x, y, food: 2.2, xp: 6, hp: 9, home: [x - 70, x + 70, y, y] }); }
        if (aliveOf('fish') < 3) { const [x, y] = spotAway(300, m.W - 300, 20, 80); addPrey({ kind: 'fish', id: 'glassmaomao', len: 11, x, y, food: 1.6, xp: 4, hp: 4, speed: 46 }); }
      }
      switch (ph) {
        case 'grow':
          S.goal = `EAT AND GROW  ${Math.floor(R.growth * 100)}%`;
          if (R.growth >= 1) {
            ph = 'den'; t = 0;
            say('You are strong enough now.', overPl(), { style: 'tell', life: 3 });
          }
          break;
        case 'den':
          S.goal = 'THE CRAYFISH - BY THE BIG ROCK';
          if (!cray) {
            const d = m.dens[0];
            cray = addPrey({ kind: 'crayfish', len: 38, x: d.x - 26, y: m.floor(d.x - 26) - 6, food: 10, xp: 25, hp: 26, home: [d.x - 140, d.x - 20, 0, 0] });
            cray.big = true;
            cray.onEaten = () => { ph = 'grown'; t = 0; };
            say('A crayfish has come out of its den.', () => [cray!.x, cray!.y - 24], { style: 'tell', life: 4 });
          }
          if (Math.abs(p.x - cray.x) < 200) {
            ph = 'duel'; t = 0;
            sister = new Sister(Math.min(A1 - 40, cray.x + 160), m.floor(cray.x) - 70, false);
            sc.main.add(sister);
            W.targets.push(sister);
            arena(A0, A1);
            audio.setMusic('tension');
            say('Your sister. She wants it too.', () => [sister!.x, sister!.y - 20], { style: 'shout', life: 2.6 });
            say('slip her lunge, bite while she is dazed', overPl(), { style: 'prompt', life: 4 });
          }
          break;
        case 'duel':
          S.goal = 'DRIVE OFF YOUR SISTER';
          keepIn(A0, A1);
          // the crayfish stays put in the arena
          if (cray && !cray.dead) cray.x = Math.max(A0 + 40, Math.min(A1 - 40, cray.x));
          if (sister!.defeated) {
            ph = 'feast'; t = 0;
            arena(null);
            audio.setMusic('wonder');
            R.bosses.push('sister');
            if (cray?.dead) { ph = 'grown'; t = 0; }
            else say('The crayfish is yours. Eat it.', overPl(), { style: 'tell', life: 3 });
          }
          break;
        case 'feast':
          S.goal = 'EAT THE CRAYFISH';
          break;
        case 'grown':
          S.goal = '';
          if (t < dt * 1.5) say('You have grown.', overPl(), { style: 'title', size: 'm', life: 3 });
          if (t > 3.2) L.next();
          break;
      }
      if (rand.chance(0)) void 0;
    },
    boss: () => sister,
  };
  return S;
}
