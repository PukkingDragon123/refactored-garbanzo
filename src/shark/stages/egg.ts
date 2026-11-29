// Mangō, life stage 1: the egg. A mermaid's purse tangled in the kelp at the edge of the nursery; the
// pup turns inside. Wriggle (mash SPACE), twist the tendrils loose (the arrows as they come), keep the
// case away from the crab's claw (dodge the way shown), kick it off, then tear out of the case.

import { Strand } from '../../world/foliage';
import { rand } from '../../core/math';
import { G, spr } from '../core';
import { giantKelp } from '../../art/v12/dive/kelp';
import { EggCase } from '../egg';
import { W } from '../world';
import { Mash, Steer } from '../ui/qte';
import type { Dir } from '../ui/qte';
import { say, unsay } from '../ui/text';
import { sfx, bubbles, burst, silt } from '../fx';
import { SharkBody } from '../boss/base';
import type { Script } from './types';
import type { Life } from '../life';

type Ph = 'intro' | 'wriggle' | 'twist' | 'crab' | 'kick' | 'tear' | 'out';

export function eggStage(): Script {
  let egg!: EggCase;
  let ph: Ph = 'intro';
  let t = 0;
  let mash: Mash | null = null;
  let steer: Steer | null = null;
  let strikes = 0, caseHp = 3;
  let sis: SharkBody | null = null;
  let sisT = 0;
  const at = (): [number, number] => [egg.x, egg.y - 26];
  const S: Script = {
    map: 'nursery', title: 'The Egg', sub: 'a mermaid\'s purse, caught in the kelp', goal: '', hud: false, music: 'wonder',
    enter() {
      const sc = W.sc, m = sc.map;
      const sx = 148;
      const fy = sc.root(sx, 6);
      // the stipe the case hangs on, and the sister's torn case on the same stipe
      const Hk = Math.ceil((fy + 3 - (m.surf ?? 0)) / 4) * 4;
      const f = spr(`gk:egg:${Hk}`, () => giantKelp(4242 + Hk, Hk, { lean: 0.3 }));
      sc.main.add(new Strand(f, sx, (m.surf ?? 0) - 1 + Hk - 1, 21, 6, 1, 0xffffffff, 1.6));
      egg = new EggCase(sx + 8, fy - 46);
      sc.main.add(egg);
      const sisCase = new EggCase(sx - 10, fy - 92);
      sisCase.torn = true;
      sc.main.add(sisCase);
      const p = W.pl;
      p.locked = true; p.visible = false;
      p.x = egg.x; p.y = egg.y;
      sc.focus.x = egg.x; sc.focus.y = egg.y - 10; sc.focus.lead = 0;
      ph = 'intro'; t = 0;
      sis = new SharkBody('sister', 0, 22, sx - 20, fy - 92);
    },
    update(dt, L: Life) {
      t += dt;
      const sc = W.sc, p = W.pl;
      egg.update(dt);
      if (ph !== 'out') { p.x = egg.x; p.y = egg.y; p.vx = p.vy = 0; }
      // the sister, out already, darting off through the kelp
      if (sis) {
        sisT += dt;
        sis.steer(sis.x + 200, sis.y - 30 + Math.sin(sisT * 2) * 20, 70, 2, dt);
        sis.move(dt);
        if (sisT > 6) sis = null;
      }
      switch (ph) {
        case 'intro':
          if (t > 0.6 && t - dt <= 0.6) say('A mermaid\'s purse, tangled in the kelp.', at, { style: 'tell', life: 3.4 });
          if (t > 2.6 && t - dt <= 2.6) say('Your sister\'s case, above, is already empty.', () => [egg.x - 18, egg.y - 74], { style: 'whisper', life: 3.2 });
          if (t > 5) { ph = 'wriggle'; t = 0; mash = new Mash({ key: 'Space', label: 'SPACE', code: ['Space', 'KeyJ'], need: 14, time: 7, at: () => [egg.x, egg.y + 24], decay: 0.6 }); say('Something stirs inside. WRIGGLE!', at, { style: 'shout', life: 2.4, id: 'eggp' }); }
          break;
        case 'wriggle':
          mash!.update(dt);
          egg.wriggle = Math.min(1, egg.wriggle + (G.input.keyHit('Space') ? 0.5 : 0));
          if (G.input.keyHit('Space') || G.input.keyHit('KeyJ')) { egg.shake = Math.min(1.5, egg.shake + 0.6); bubbles(egg.x, egg.y, 1, 6); }
          if (mash!.done) {
            if (mash!.ok) {
              ph = 'twist'; t = 0; mash = null;
              say('The tendrils hold fast. Twist free!', at, { style: 'say', life: 2.4, id: 'eggp' });
              const dirs: Dir[] = ['left', 'right', 'up', 'down'];
              steer = new Steer(Array.from({ length: 6 }, () => dirs[rand.int(0, 3)]), 1.5, () => [egg.x, egg.y + 24], (d, ok) => {
                if (ok) { egg.shake = 1; egg.tilt = d === 'left' ? -2 : d === 'right' ? 2 : 0; burst(egg.x + (rand.chance(0.5) ? 18 : -18), egg.y + rand.range(-6, 6), [0.6, 0.4, 0.2], 4); sfx('rope', 0.5, 1.4); }
                else egg.shake = 0.3;
              });
            } else { mash = new Mash({ ...mash!.o, time: 7 }); say('...again. Harder.', at, { style: 'whisper', life: 1.6, id: 'eggp' }); }
          }
          break;
        case 'twist':
          steer!.update(dt);
          if (steer!.done) {
            if (steer!.ok) {
              ph = 'crab'; t = 0; steer = null; strikes = 0; caseHp = 3;
              egg.crab.on = true; egg.crab.x = -46;
              say('A crab! It has come for the egg.', at, { style: 'scared', life: 2.6, id: 'eggp' });
              sfx('alert', 0.5, 1.2);
            } else {
              const dirs: Dir[] = ['left', 'right', 'up', 'down'];
              steer = new Steer(Array.from({ length: 6 }, () => dirs[rand.int(0, 3)]), 1.6, () => [egg.x, egg.y + 24], steer!.onStep);
              say('Not yet. Twist again.', at, { style: 'whisper', life: 1.6, id: 'eggp' });
            }
          }
          break;
        case 'crab': {
          const c = egg.crab;
          // it scuttles up, raises a claw (the telegraph), you wriggle the way shown before it strikes
          c.x = Math.min(-14, c.x + dt * 22);
          if (c.x >= -14 && !steer) {
            c.raise = 0;
            const d: Dir = rand.chance(0.5) ? 'right' : 'up';
            steer = new Steer([d], 1.1, () => [egg.x, egg.y + 24], ok => {
              strikes++;
              if (ok) { egg.shake = 1; egg.tilt = 3; sfx('whoosh', 0.5, 1.4); say(['missed!', 'dodged!', 'not today'][strikes % 3], () => [egg.x - 14, egg.y - 18], { life: 0.9 }); }
              else { caseHp--; egg.shake = 1.4; sfx('munch', 0.7, 0.8); burst(egg.x - 10, egg.y, [0.5, 0.32, 0.16], 6); W.sc.st.shake(2, 0.2); egg.cracks++; }
            });
          }
          if (steer) {
            c.raise = Math.min(1, steer.t / 0.5);
            steer.update(dt);
            if (steer.done) { steer = null; c.x = -22; }
          }
          if (caseHp <= 0) { caseHp = 3; strikes = 0; say('The case holds... barely.', at, { style: 'scared', life: 1.8, id: 'eggp' }); }
          if (strikes >= 4) {
            ph = 'kick'; t = 0; steer = null;
            mash = new Mash({ key: 'Space', label: 'SPACE', code: ['Space', 'KeyJ'], need: 12, time: 5, at: () => [egg.x, egg.y + 24], decay: 0.4 });
            say('Kick it off!', at, { style: 'shout', life: 1.6, id: 'eggp' });
          }
          break;
        }
        case 'kick':
          mash!.update(dt);
          if (G.input.keyHit('Space') || G.input.keyHit('KeyJ')) { egg.shake = 1.2; egg.wriggle = 1; }
          if (mash!.done) {
            if (mash!.ok) {
              egg.crab.on = false; egg.crab.fall = 0.01; sfx('splash', 0.4, 1.6); silt(egg.x - 14, sc.root(egg.x - 14, 4), 6);
              ph = 'tear'; t = 0;
              mash = new Mash({ key: 'Space', label: 'SPACE', code: ['Space', 'KeyJ'], need: 18, time: 6, at: () => [egg.x, egg.y + 24], decay: 1 });
              say('Now. TEAR OUT!', at, { style: 'shout', life: 2, id: 'eggp' });
            } else mash = new Mash({ ...mash!.o });
          }
          break;
        case 'tear':
          mash!.update(dt);
          if (G.input.keyHit('Space') || G.input.keyHit('KeyJ')) { egg.shake = 1.5; egg.wriggle = 1; bubbles(egg.x + 12, egg.y, 2, 4); }
          if (mash!.done) {
            if (!mash!.ok) { mash = new Mash({ ...mash!.o }); break; }
            mash = null;
            ph = 'out'; t = 0;
            egg.torn = true;
            burst(egg.x + 14, egg.y, [0.95, 0.8, 0.35], 26);
            bubbles(egg.x + 14, egg.y, 14, 8);
            sfx('splashBig', 0.6, 1.6); sc.st.shake(3, 0.4);
            p.visible = true;
            p.x = egg.x + 16; p.y = egg.y; p.vx = 120; p.vy = -10; p.facing = 1;
            unsay('eggp');
            say('MANGO', [G.r.VW / 2, 120], { style: 'title', size: 'l', screen: true, life: 3.4, color: '#ffe8b0', id: 'mango' });
            say('a shark is born', [G.r.VW / 2, 140], { style: 'whisper', screen: true, life: 3.4 });
          }
          break;
        case 'out':
          sc.focus.x = p.x; sc.focus.y = p.y; sc.focus.lead = Math.min(1, t);
          if (t > 1.2) { p.locked = false; L.continueAs(2); }
          break;
      }
      if (ph !== 'out') { sc.focus.x = egg.x; sc.focus.y = egg.y - 10; }
    },
    ui() {
      mash?.draw();
      steer?.draw();
    },
    boss: () => null,
    dbg: () => ({ ph, want: steer?.cur ?? null, mash: mash ? mash.prog : null }),
  };
  // the sister's puppet draws on the main layer
  const draw = { z: 27, draw: (r: import('../../gfx/renderer').Renderer) => { sis?.draw(r); } };
  const enter0 = S.enter;
  S.enter = (L, b) => { enter0(L, b); W.sc.main.add(draw); };
  return S;
}
