// Mangō, life stage 3: the juvenile on the reef. Faster fish to hunt (snapper, maomao, puffers that
// prick, gurnards walking the floor on their finger-rays), the dash learned, kingfish still a danger.
// Grown, the far reef: the ember-lipped krait's holes.

import { audio } from '../../core/audio';
import { W } from '../world';
import { RUN, has } from '../skills';
import { Krait } from '../boss/krait';
import { addPrey, addSchool, addHunter, spotNearFloor, spotAway, aliveOf, Once, overPl, arena, keepIn } from './common';
import { say } from '../ui/text';
import type { Script } from './types';
import type { Life } from '../life';

type Ph = 'grow' | 'go' | 'duel' | 'grown';
const FISH: [string, number, number, number][] = [['snoutbass', 16, 2.4, 7], ['glassmaomao', 11, 1.4, 4], ['hammersnapper', 24, 4, 12], ['sixfinger', 18, 2.8, 8]];

export function reefStage(): Script {
  let ph: Ph = 'grow';
  let t = 0;
  let krait: Krait | null = null;
  const once = new Once();
  let respawn = 0;
  const A0 = 2180, A1 = 3300;
  const spawnFish = (away: boolean) => {
    const f = FISH[Math.floor(Math.random() * FISH.length)];
    const [x, y] = (away ? spotAway : spotNearFloor)(160, 2150, f[0] === 'sixfinger' ? 4 : 16, f[0] === 'sixfinger' ? 8 : 120);
    addPrey({ kind: 'fish', id: f[0], len: f[1], x, y, food: f[2], xp: f[3], hp: f[1] * 0.8, speed: 40 + f[1] * 1.5 });
  };
  const S: Script = {
    map: 'reef', title: 'The Reef', sub: 'quicker prey, and a snake in the holes', goal: 'EAT AND GROW', music: 'explore',
    enter(_L, boss) {
      const m = W.sc.map;
      for (let i = 0; i < 16; i++) spawnFish(false);
      for (let i = 0; i < 4; i++) { const [x, y] = spotNearFloor(200, 2100, 10, 80); addPrey({ kind: 'puffer', id: 'bubblepuffer', len: 14, x, y, food: 2.5, xp: 8, hp: 12, speed: 30 }); }
      for (let i = 0; i < 5; i++) { const [x, y] = spotNearFloor(200, 2100, 0, 2); addPrey({ kind: 'crab', len: 20, x, y, food: 1.8, xp: 4, hp: 8, home: [x - 70, x + 70, y, y] }); }
      for (let i = 0; i < 8; i++) { const [x, y] = spotNearFloor(200, 2100, 6, 40); addPrey({ kind: 'shrimp', len: 14, x, y, food: 0.8, xp: 2, hp: 2, speed: 36, shy: 50 }); }
      addSchool('maomao', 34, [400, 900, 150, 300], 1, 1, 3);
      addSchool('maomao', 30, [1300, 1900, 120, 280], 1, 1, 3);
      addHunter('kingfish', 900, 180, [600, 1300, 100, 300], 10, 150);
      addHunter('kingfish', 1700, 160, [1400, 2100, 100, 280], 10, 150);
      if (!has('dash')) RUN.r.skills.add('dash');
      if (boss) { RUN.r.growth = 1; W.pl.x = A0 + 60; W.pl.y = m.floor(A0 + 60) - 60; ph = 'go'; }
    },
    update(dt, L: Life) {
      t += dt;
      const p = W.pl, sc = W.sc, R = RUN.r;
      sc.focus.x = p.x; sc.focus.y = p.y; sc.focus.vx = p.vx; sc.focus.vy = p.vy; sc.focus.lead = 1;
      if (t > 1.5) once.say('dash', 'Your fins are stronger: K or RIGHT CLICK to DASH', overPl(), { life: 4.5 });
      if (t > 8) once.say('puff', 'Puffers swell with spines. Bone Crush cracks them.', overPl(), { life: 4, style: 'whisper' });
      respawn -= dt;
      if (respawn <= 0) {
        respawn = 2.5;
        if (aliveOf('fish') < 12) spawnFish(true);
        if (aliveOf('crab') < 3) { const [x, y] = spotAway(200, 2100, 0, 2); addPrey({ kind: 'crab', len: 20, x, y, food: 1.8, xp: 4, hp: 8, home: [x - 70, x + 70, y, y] }); }
      }
      switch (ph) {
        case 'grow':
          S.goal = `EAT AND GROW  ${Math.floor(R.growth * 100)}%`;
          if (R.growth >= 1) { ph = 'go'; say('Grown enough for the far reef.', overPl(), { style: 'tell', life: 3 }); }
          break;
        case 'go':
          S.goal = 'THE FAR REEF - THE KRAIT\'S HOLES';
          if (p.x > A0 + 40) {
            ph = 'duel'; t = 0;
            krait = new Krait(sc.map.dens);
            sc.main.add(krait); W.targets.push(krait);
            arena(A0, A1);
            audio.setMusic('tension');
            say('Something banded moves in the holes.', overPl(), { style: 'scared', life: 3 });
            say('watch the holes - get to its hole before it does', overPl(16), { life: 4.5 });
          }
          break;
        case 'duel':
          S.goal = 'THE KRAIT';
          keepIn(A0, A1);
          if (krait!.defeated) {
            ph = 'grown'; t = 0; arena(null); audio.setMusic('explore');
            R.bosses.push('krait');
            p.eat(12, 0);
          }
          break;
        case 'grown':
          S.goal = '';
          if (t < dt * 1.5) say('You have grown.', overPl(), { style: 'title', size: 'm', life: 3 });
          if (t > 3.4) L.next();
          break;
      }
    },
    boss: () => krait,
  };
  return S;
}
