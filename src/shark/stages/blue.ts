// Mangō, life stage 5: the adult in the open blue. Patrol and hunt kahawai and the mackerel schools;
// then a bait ball forms and you raid it; then clicks in the water: orcas, and you run for the reef
// to the east (they will not follow you in among the rocks). The reef is the mating ground, and your
// sister has grown up too: the rival's duel.

import { rand } from '../../core/math';
import { audio } from '../../core/audio';
import { W } from '../world';
import { RUN } from '../skills';
import { Sister } from '../boss/sister';
import type { Hunter, School } from '../prey';
import { addPrey, addSchool, addHunter, aliveOf, Once, overPl, arena, keepIn } from './common';
import { say } from '../ui/text';
import { sfx } from '../fx';
import type { Script } from './types';
import type { Life } from '../life';

type Ph = 'hunt' | 'ball' | 'orcas' | 'safe' | 'duel' | 'won';

export function blueStage(): Script {
  let ph: Ph = 'hunt';
  let t = 0;
  let sister: Sister | null = null;
  let ball: School | null = null;
  let ball0 = 0;
  const orcas: Hunter[] = [];
  const once = new Once();
  let eaten0 = 0;
  let respawn = 0;
  const REEF = 4440, A1 = 5380;
  const kahawai = (x: number, y: number) => addPrey({ kind: 'fish', id: 'spinnaker', len: 34, x, y, food: 4, xp: 14, hp: 26, speed: 90, home: [x - 300, x + 300, y - 120, y + 120] });
  const S: Script = {
    map: 'blue', title: 'The Open Blue', sub: 'patrol, hunt, run', goal: 'HUNT THE OPEN WATER', music: 'explore',
    enter(_L, boss) {
      for (let i = 0; i < 10; i++) kahawai(rand.range(400, 4000), rand.range(120, 560));
      addSchool('koheru', 40, [600, 1400, 140, 340], 1.2, 1.2, 3);
      addSchool('koheru', 40, [1800, 2600, 300, 520], 1.2, 1.2, 3);
      addSchool('koheru', 36, [3000, 3800, 160, 380], 1.2, 1.2, 3);
      addHunter('whaler', 2200, 420, [1500, 3200, 300, 640], 18, 200);
      eaten0 = RUN.r.eaten;
      if (boss) { W.pl.x = REEF + 140; W.pl.y = 420; ph = 'safe'; t = 10; }
    },
    update(dt, L: Life) {
      t += dt;
      const p = W.pl, sc = W.sc, R = RUN.r;
      sc.focus.x = p.x; sc.focus.y = p.y; sc.focus.vx = p.vx; sc.focus.vy = p.vy; sc.focus.lead = 1.3;
      if (t > 1.5) once.say('adult', 'Full grown. Nothing in the open blue is safe from you... almost.', overPl(), { style: 'tell', life: 4 });
      respawn -= dt;
      if (respawn <= 0 && ph === 'hunt') { respawn = 3; if (aliveOf('fish') < 8) kahawai(p.x + (rand.chance(0.5) ? 1 : -1) * rand.range(300, 600), rand.range(120, 560)); }
      switch (ph) {
        case 'hunt': {
          const n = R.eaten - eaten0;
          S.goal = `HUNT THE OPEN WATER  ${Math.min(n, 12)}/12`;
          if (n >= 12) {
            ph = 'ball'; t = 0;
            ball = addSchool('sprat', 110, [p.x + 260, p.x + 420, 260, 330], 0.55, 0.6, 2);
            ball0 = ball.alive;
            say('Birds diving, the water boiling: a BAIT BALL.', () => [p.x, p.y - 40], { style: 'shout', life: 3 });
          }
          break;
        }
        case 'ball': {
          const got = ball0 - ball!.alive;
          S.goal = `RAID THE BAIT BALL  ${Math.min(got, 30)}/30`;
          if (got >= 30 || t > 50) {
            ph = 'orcas'; t = 0;
            for (let i = 0; i < 2; i++) {
              const o = addHunter('orca', p.x - 700 - i * 140, p.y - 60 + i * 80, [p.x - 1000, p.x - 600, 100, 600], 24, 900);
              o.scared = 2.5;
              orcas.push(o);
            }
            audio.setMusic('tension');
            sfx('callClick', 0.8, 0.8);
            say('Clicks in the water. ORCAS.', overPl(), { style: 'scared', size: 'm', life: 3 });
            say('RUN EAST TO THE REEF - THEY WILL NOT FOLLOW YOU INTO THE ROCKS', overPl(16), { style: 'prompt', life: 5 });
          }
          break;
        }
        case 'orcas':
          S.goal = `FLEE TO THE REEF - ${Math.max(0, Math.round((REEF - p.x) / 10))}M`;
          if (Math.floor(t * 0.7) !== Math.floor((t - dt) * 0.7)) sfx('callClick', 0.5, 0.7 + rand.next() * 0.3);
          for (const o of orcas) {
            // they keep pace, hunting as a pair
            if (o.state === 'patrol' && t > 2.5) o.state = 'stalk';
            if (Math.abs(o.x - p.x) > 700) o.x = p.x - Math.sign(p.x - o.x) * 650;
          }
          if (p.x > REEF) {
            ph = 'safe'; t = 0;
            for (const o of orcas) { o.scared = 999; o.state = 'leave'; }
            say('They turn away from the rocks.', overPl(), { style: 'tell', life: 3 });
          }
          break;
        case 'safe':
          S.goal = 'THE MATING GROUNDS';
          if (t > 3 && !sister) {
            ph = 'duel'; t = 0;
            sister = new Sister(Math.min(A1 - 120, p.x + 260), p.y - 30, true);
            sc.main.add(sister); W.targets.push(sister);
            arena(REEF - 60, A1);
            audio.setMusic('tension');
            say('Your sister, grown. Her eye carries your scar.', () => [sister!.x, sister!.y - 30], { style: 'tell', life: 3.5 });
            say('feints are short - a red flash means a real charge', overPl(16), { life: 5 });
          }
          break;
        case 'duel':
          S.goal = 'THE RIVAL';
          keepIn(REEF - 60, A1);
          if (sister!.defeated) { ph = 'won'; t = 0; R.bosses.push('sister2'); audio.setMusic('aroha'); arena(null); }
          break;
        case 'won':
          S.goal = '';
          if (t < dt * 1.5) say('The grounds are yours.', overPl(), { style: 'title', size: 'm', life: 3 });
          if (t > 3.6) L.next();
          break;
      }
    },
    boss: () => sister,
  };
  return S;
}
