// Mangō, life stage 4: the sub-adult at the drop-off. The shelf in the light, then the wall falling
// away into the dark. The electro-sense wakes (F): dabs buried in the sand, lantern cod in the deep;
// glasseye whalers patrol the wall (far bigger than you: keep away). Grown, into the caves under the
// massif, where the moray waits in its chamber. Dead fish lie at the cave mouth: bait.

import type { Renderer } from '../../gfx/renderer';
import { audio } from '../../core/audio';
import { W } from '../world';
import type { Carry } from '../world';
import { RUN, has } from '../skills';
import { Moray } from '../boss/moray';
import type { Bait } from '../boss/moray';
import { fishFrames } from '../prey';
import { addPrey, addSchool, addHunter, spotNearFloor, spotAway, aliveOf, Once, overPl, arena } from './common';
import { say } from '../ui/text';
import { silt } from '../fx';
import type { Script } from './types';
import type { Life } from '../life';

type Ph = 'grow' | 'go' | 'duel' | 'grown';

/** a dead fish on the cave floor: pick it up in the jaws, drop it by a crevice */
class BaitFish implements Bait {
  z = 24;
  eaten = false;
  resting = true;
  carried = false;
  vy = 0;
  constructor(public x: number, public y: number) {}
  update(dt: number) {
    if (this.carried || this.eaten) return;
    const fy = W.sc.root(this.x, 3) - 3;
    if (this.y < fy) { this.vy += 30 * dt; this.y = Math.min(fy, this.y + this.vy * dt); this.resting = false; if (this.y >= fy) { this.resting = true; silt(this.x, fy + 2, 4, 0.5); } }
  }
  draw(r: Renderer) {
    if (this.carried || this.eaten) return;
    const f = fishFrames('snoutbass', 18)[0];
    r.draw(f, Math.round(this.x), Math.round(this.y), 1, -1);
  }
}

export function dropStage(): Script {
  let ph: Ph = 'grow';
  let t = 0;
  let moray: Moray | null = null;
  const once = new Once();
  let respawn = 0;
  const baits: BaitFish[] = [];
  const A0 = 2560, A1 = 3420;
  const addBait = (x: number, y: number) => {
    const b = new BaitFish(x, y);
    baits.push(b);
    W.sc.main.add(b);
    const pk = {
      x, y, gone: false,
      take: (): Carry => {
        pk.gone = true; b.carried = true;
        return {
          drop: (dx: number, dy: number) => { b.carried = false; b.x = dx; b.y = dy; b.vy = 0; b.resting = false; },
          draw: (r: Renderer, hx: number, hy: number, f: number) => { r.draw(fishFrames('snoutbass', 18)[0], Math.round(hx + f * 4), Math.round(hy + 3), f, -1); },
        };
      },
    };
    W.pickups.push(pk);
    // the pickup follows the fish wherever it is dropped
    const sync = { z: 0, draw() {}, update() { pk.x = b.x; pk.y = b.y; pk.gone = b.carried || b.eaten; } };
    W.sc.main.add(sync);
    moray?.baits.push(b);
    return b;
  };
  const S: Script = {
    map: 'dropoff', title: 'The Drop-off', sub: 'the light ends at the wall', goal: 'EAT AND GROW', music: 'spooky',
    enter(_L, boss) {
      const m = W.sc.map;
      if (!has('pulse')) RUN.r.skills.add('pulse');
      for (let i = 0; i < 6; i++) { const [x, y] = spotNearFloor(100, 860, 2, 3); addPrey({ kind: 'dab', len: 20, x, y: m.floor(x) - 1, food: 3.5, xp: 10, hp: 10 }); }
      for (let i = 0; i < 6; i++) { const x = 1100 + Math.random() * 500, y = m.floor(x) - 1; addPrey({ kind: 'dab', len: 22, x, y, food: 4, xp: 12, hp: 12 }); }
      for (let i = 0; i < 6; i++) { const [x, y] = spotNearFloor(100, 860, 20, 140); addPrey({ kind: 'fish', id: 'hammersnapper', len: 26, x, y, food: 3.5, xp: 10, hp: 20, speed: 70 }); }
      for (let i = 0; i < 6; i++) { const x = 1100 + Math.random() * 1000, y = 600 + Math.random() * 260; addPrey({ kind: 'fish', id: 'lanterncod', len: 22, x, y, food: 3.5, xp: 12, hp: 16, speed: 50, home: [x - 150, x + 150, y - 80, y + 80] }); }
      addSchool('koheru', 36, [200, 800, 120, 260], 1, 1.2, 3);
      addHunter('whaler', 1200, 520, [960, 1700, 420, 820], 22, 180);
      addHunter('whaler', 1500, 760, [1000, 1650, 560, 880], 22, 160);
      if (boss) { RUN.r.growth = 1; W.pl.x = 2560; W.pl.y = 700; ph = 'go'; }
      for (let i = 0; i < 3; i++) addBait(2620 + i * 24, 690);
    },
    update(dt, L: Life) {
      t += dt;
      const p = W.pl, sc = W.sc, R = RUN.r;
      sc.focus.x = p.x; sc.focus.y = p.y; sc.focus.vx = p.vx; sc.focus.vy = p.vy; sc.focus.lead = 1;
      if (t > 1.5) once.say('pulse', 'Deep water. Your electro-sense wakes: press F', overPl(), { life: 4.5 });
      if (W.pulse > 0) once.say('dab', 'Buried dabs glow in the sand. Bite them out.', overPl(), { life: 3.5, style: 'whisper' });
      for (const th of W.threats) if (th.seen && Math.hypot(th.x - p.x, th.y - p.y) < 260) once.say('whaler', 'A glasseye whaler. Far too big. Get away!', overPl(), { style: 'scared', life: 3 });
      respawn -= dt;
      if (respawn <= 0) {
        respawn = 3;
        if (aliveOf('fish') < 8) { const [x, y] = spotAway(100, 860, 20, 140); addPrey({ kind: 'fish', id: 'hammersnapper', len: 26, x, y, food: 3.5, xp: 10, hp: 20, speed: 70 }); }
        if (aliveOf('dab') < 6) { const [x] = spotAway(100, 1600, 2, 3); if (x < 860 || x > 1080) addPrey({ kind: 'dab', len: 20, x, y: sc.map.floor(x) - 1, food: 3.5, xp: 10, hp: 10 }); }
      }
      // fresh bait at the cave mouth when it has all been used
      if (baits.filter(b => !b.eaten).length === 0) addBait(2640, 680);
      switch (ph) {
        case 'grow':
          S.goal = `EAT AND GROW  ${Math.floor(R.growth * 100)}%`;
          if (R.growth >= 1) { ph = 'go'; say('Strong enough. The caves under the massif.', overPl(), { style: 'tell', life: 3 }); }
          break;
        case 'go':
          S.goal = 'THE CAVES - EAST, UNDER THE MASSIF';
          if (p.x > A0 && p.y > 560) {
            ph = 'duel'; t = 0;
            moray = new Moray(sc.map.dens);
            moray.baits.push(...baits);
            sc.main.add(moray); W.targets.push(moray);
            arena(A0 - 200, A1);
            audio.setMusic('tension');
            say('Eyes, in a crevice.', overPl(), { style: 'scared', life: 2.6 });
            say('pick up a dead fish (bite), drop it by a crevice (bite again)', overPl(14), { life: 5 });
          }
          break;
        case 'duel':
          S.goal = 'THE MORAY';
          if (moray!.defeated) {
            ph = 'grown'; t = 0; arena(null); audio.setMusic('spooky');
            R.bosses.push('moray');
            p.eat(14, 0);
          }
          break;
        case 'grown':
          S.goal = '';
          if (t < dt * 1.5) say('You have grown.', overPl(), { style: 'title', size: 'm', life: 3 });
          if (t > 3.4) L.next();
          break;
      }
    },
    ui() { moray?.qte?.draw(); },
    boss: () => moray,
  };
  return S;
}
