// Mangō, life stage 7: old age. Slower now, scarred, the stamina short. The old shark goes down the
// trench past the ledges, lantern cod and drifting lights, to where the Finned Leviathan lies coiled on
// the floor. Win or lose, this is where the life ends: the ending follows.

import { rand } from '../../core/math';
import { audio } from '../../core/audio';
import { W } from '../world';
import { RUN } from '../skills';
import { Serpent } from '../boss/serpent';
import { addPrey, Once, overPl } from './common';
import { say } from '../ui/text';
import { A } from '../core';
import { packColor } from '../../gfx/renderer';
import type { Script } from './types';
import type { Life } from '../life';

type Ph = 'down' | 'duel' | 'end';

export function trenchStage(): Script {
  let ph: Ph = 'down';
  let t = 0;
  let serpent: Serpent | null = null;
  const once = new Once();
  const box = { x0: 360, x1: 1840, y0: 1250, y1: 1650 };
  const S: Script = {
    map: 'trench', title: 'The Trench', sub: 'the old one goes down', goal: 'GO DOWN INTO THE DEEP', music: 'night',
    enter(_L, boss) {
      const m = W.sc.map;
      for (let i = 0; i < 12; i++) {
        const y = 200 + rand.range(0, 1000);
        let x = rand.range(500, 1700);
        for (let k = 0; k < 10 && W.sc.solid(x, y); k++) x = rand.range(500, 1700);
        addPrey({ kind: 'fish', id: rand.chance(0.6) ? 'lanterncod' : 'ribboneel', len: 26, x, y, food: 4, xp: 14, hp: 20, speed: 50, home: [x - 140, x + 140, y - 80, y + 80] });
      }
      // drifting lights of the deep: little animals glowing as you pass
      W.sc.main.add({
        z: 2, update(dt: number) {
          if (!rand.chance(dt * 8)) return;
          const p = W.pl;
          W.sc.main.glowParticles.spawn({ frame: A.dot, x: p.x + rand.range(-300, 300), y: p.y + rand.range(-180, 180), vx: rand.range(-3, 3), vy: rand.range(-4, 2), life: rand.range(3, 7), color: rand.chance(0.5) ? [0.4, 1, 0.9] : [0.6, 0.7, 1], alpha: 1, alpha1: 0, fadeIn: 0.4, glow: true, intensity: 2.2, wobble: 3, wobbleF: 0.5 });
        }, draw() {},
      });
      // sea pens and bacterial mats glowing on the floor and the ledges: the only light down here
      const pens: [number, number, number][] = [];
      for (let x = 220; x < 1980; x += rand.range(60, 130)) { const y = W.sc.root(x, 4); if (y < m.H) pens.push([x, y, rand.range(0, 6)]); }
      for (let y = 300; y < 1200; y += rand.range(70, 140)) for (const side of [-1, 1]) {
        let x = 1100;
        while (!W.sc.solid(x + side * 4, y) && Math.abs(x - 1100) < 900) x += side * 4;
        pens.push([x - side * 2, y, rand.range(0, 6)]);
      }
      W.sc.main.add({
        z: -3, draw: (r: import('../../gfx/renderer').Renderer) => {
          const t = W.sc.st.time;
          for (const [x, y, ph] of pens) {
            if (x < r.visibleX0(60) || x > r.visibleX1(60)) continue;
            const k = 0.7 + Math.sin(t * 1.3 + ph) * 0.3;
            // the pen: a stalk and a feather of glowing polyps, swaying
            const sw = Math.round(Math.sin(t * 0.9 + ph) * 1.5);
            r.emissive(1);
            for (let i = 0; i < 9; i++) {
              const yy = y - i, xx = x + Math.round(sw * i / 9);
              r.rect(xx, yy, 1, 1, packColor(0.35, 0.55, 0.5, 1));
              if (i > 3 && i % 2 === 0) { r.rect(xx - 1, yy, 1, 1, packColor(0.5 * k, 1 * k, 0.85 * k, 1)); r.rect(xx + 1, yy - 1, 1, 1, packColor(0.5 * k, 1 * k, 0.85 * k, 1)); }
            }
            r.emissive();
            r.fxDraw(A.glow, x, y - 6, 0.22, 0.22, 0, packColor(0.4, 1, 0.85, 1), 0.9 * k);
            r.light(x, y - 6, 110, 0.4, 0.95, 0.85, 0.9 * k);
          }
        },
      });
      if (boss) { W.pl.x = 1100; W.pl.y = 1180; }
      void m;
    },
    update(dt, L: Life) {
      t += dt;
      const p = W.pl, sc = W.sc, R = RUN.r;
      sc.focus.x = p.x; sc.focus.y = p.y; sc.focus.vx = p.vx; sc.focus.vy = p.vy; sc.focus.lead = 1;
      if (t > 1.5) once.say('old', 'You are old now. Slower. Every scar aches.', overPl(), { style: 'whisper', life: 4 });
      if (t > 6) once.say('down', 'Down. Something waits at the bottom.', overPl(), { style: 'whisper', life: 4 });
      switch (ph) {
        case 'down':
          if (p.y > 1150) {
            ph = 'duel'; t = 0;
            serpent = new Serpent(box);
            sc.main.add(serpent); W.targets.push(serpent);
            for (const l of serpent.lures) void l;
            sc.st.minY = 1060;
            audio.setMusic('tension');
            say('Something vast uncoils below.', overPl(), { style: 'scared', life: 3 });
            say('THE FINNED LEVIATHAN', [sc.st.cam.x, sc.st.cam.y], { style: 'title', size: 'l', life: 3, screen: false });
          }
          break;
        case 'duel':
          S.goal = serpent!.phase === 1 ? 'DODGE THE STRIKES - BITE THE GILLS' : serpent!.phase === 2 ? 'DODGE THE CHARGE - BITE IT STUNNED' : 'FIND THE TRUE LIGHT';
          if (p.y < box.y0 - 40) { p.y = box.y0 - 40; p.vy = Math.abs(p.vy); }
          if (serpent!.defeated) { ph = 'end'; t = 0; R.bosses.push('serpent'); audio.setMusic('none'); }
          if (R.hp <= 0 && !R.god) { ph = 'end'; t = 0; R.hp = 1; L.toEnding(false); }
          break;
        case 'end':
          S.goal = '';
          if (t > 4.5 && L.mode === 'play') L.toEnding(true);
          break;
      }
    },
    boss: () => serpent,
  };
  return S;
}
