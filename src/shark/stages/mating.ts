// Mangō, life stage 6: the mating grounds at dusk. Find her in the kelp; then the courtship: she swims
// a pattern on the beat (a rune of light shows each move over her), and you answer it, move for move, on
// the beat. Three phrases, longer each time. Then she lays her egg cases and you tuck each one into a
// kelp holdfast, away from the crabs. The eggs are the next life's start.

import type { Renderer } from '../../gfx/renderer';
import { packColor } from '../../gfx/renderer';
import { clamp, rand } from '../../core/math';
import { audio } from '../../core/audio';
import { G, A } from '../core';
import { W } from '../world';
import type { Carry } from '../world';
import { RUN } from '../skills';
import { SharkBody } from '../boss/base';
import { EggCase } from '../egg';
import { addPrey, Once, overPl } from './common';
import { say } from '../ui/text';
import { arrowCap, dirHit } from '../ui/qte';
import type { Dir } from '../ui/qte';
import { blit, blitK, toScreen, text } from '../ui/overlay';
import { sfx, bubbles } from '../fx';
import type { Script } from './types';
import type { Life } from '../life';

type Ph = 'find' | 'show' | 'echo' | 'lay' | 'done';
const BEAT = 0.72;
const DV: Record<Dir, [number, number]> = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

export function matingStage(): Script {
  let ph: Ph = 'find';
  let t = 0;
  const once = new Once();
  let mate!: SharkBody;
  let phrase = 0;
  const LENS = [4, 6, 8];
  let seq: Dir[] = [];
  let idx = 0;
  let beatT = 0;
  let hits = 0;
  let judged = false;
  let flash: { ok: boolean; t: number } | null = null;
  let bond = 0;
  const spots: { x: number; y: number; done: boolean }[] = [];
  let eggsOut = 0;
  const sparks: { x: number; y: number; vx: number; vy: number; t: number }[] = [];
  const newPhrase = () => {
    const dirs: Dir[] = ['left', 'right', 'up', 'down'];
    seq = Array.from({ length: LENS[phrase] }, (_, i) => (i > 0 && rand.chance(0.3) ? seq[i - 1] ?? dirs[rand.int(0, 3)] : dirs[rand.int(0, 3)]));
    idx = 0; beatT = 0; hits = 0; judged = false;
    ph = 'show';
  };
  const S: Script = {
    map: 'mating', title: 'The Mating Grounds', sub: 'dusk in the kelp', goal: 'FIND HER IN THE KELP', music: 'aroha',
    enter() {
      const m = W.sc.map;
      mate = new SharkBody('mate', 3, 62, 900, 220);
      W.sc.main.add({ z: 29, draw: (r: Renderer) => mate.draw(r) });
      for (const x of [520, 1250, 2060]) spots.push({ x, y: W.sc.root(x, 6) - 22, done: false });
      for (let i = 0; i < 6; i++) addPrey({ kind: 'crab', len: 20, x: 300 + i * 380, y: m.floor(300 + i * 380), food: 2, xp: 4, hp: 10, home: [200 + i * 380, 420 + i * 380, 0, 0] });
      for (const s of spots) {
        // the holdfast glows where an egg case can go
        W.sc.main.add({ z: -2, draw: (r: Renderer) => { if (ph === 'lay' && !s.done) { r.fxDraw(A.glow, s.x, s.y, 0.5, 0.4, 0, packColor(1, 0.8, 0.5, 1), 0.7 + Math.sin(G.time * 3) * 0.3); } } });
      }
    },
    update(dt, L: Life) {
      t += dt;
      const p = W.pl, sc = W.sc;
      sc.focus.x = p.x; sc.focus.y = p.y; sc.focus.vx = p.vx; sc.focus.vy = p.vy; sc.focus.lead = 1;
      for (const s of sparks) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy -= 8 * dt; }
      while (sparks.length && sparks[0].t > 1.4) sparks.shift();
      switch (ph) {
        case 'find': {
          // she idles through the kelp, showing her pale flanks
          mate.steer(900 + Math.sin(t * 0.3) * 120, 220 + Math.sin(t * 0.5) * 40, 40, 1.5, dt);
          mate.move(dt);
          if (t > 1.5) once.say('find', 'Somewhere in the kelp, a pale shape. Find her.', overPl(), { style: 'tell', life: 4 });
          if (Math.hypot(p.x - mate.x, p.y - mate.y) < 120) {
            say('She turns to look at you.', () => [mate.x, mate.y - 30], { style: 'whisper', life: 3 });
            say('ANSWER HER DANCE - THE SAME MOVES, ON THE BEAT', overPl(16), { style: 'prompt', life: 5 });
            phrase = 0; newPhrase(); t = 0;
            p.locked = true;
          }
          break;
        }
        case 'show': {
          // she swims each move on the beat; a rune of light over her shows it
          S.goal = `THE DANCE ${phrase + 1}/3 - WATCH HER`;
          beatT += dt;
          const d = seq[Math.min(idx, seq.length - 1)];
          const [vx, vy] = DV[d];
          mate.steer(mate.x + vx * 60, mate.y + vy * 40, 90, 6, dt);
          mate.move(dt);
          p.vx *= 0.9; p.vy *= 0.9;
          if (beatT >= BEAT) {
            beatT -= BEAT; idx++;
            sfx('qteTick', 0.4, 1.3);
            if (idx >= seq.length) { ph = 'echo'; idx = 0; beatT = -BEAT; hits = 0; judged = false; say('Now you.', overPl(), { style: 'whisper', life: 1.2 }); }
          }
          break;
        }
        case 'echo': {
          S.goal = `THE DANCE ${phrase + 1}/3 - ANSWER ${hits}/${seq.length}`;
          beatT += dt;
          // the beat lands at beatT = 0 of each step; the window is +-0.24 s
          const want = seq[idx];
          let pressed: Dir | null = null;
          for (const d of ['left', 'right', 'up', 'down'] as Dir[]) if (dirHit(d)) pressed = d;
          if (pressed && !judged && Math.abs(beatT) < 0.26) {
            judged = true;
            const ok = pressed === want;
            if (ok) { hits++; bond++; const [vx, vy] = DV[want]; p.vx += vx * 120; p.vy += vy * 90; sfx('qteHit', 0.5, 1 + idx * 0.05); for (let i = 0; i < 6; i++) sparks.push({ x: (p.x + mate.x) / 2, y: (p.y + mate.y) / 2, vx: rand.range(-20, 20), vy: rand.range(-30, -5), t: 0 }); }
            else sfx('qteMiss', 0.4);
            flash = { ok, t: 0.3 };
          } else if (pressed && !judged) { judged = true; flash = { ok: false, t: 0.3 }; sfx('qteMiss', 0.4); }
          if (flash) flash.t -= dt;
          // the pair circle each other between beats
          mate.steer(p.x + Math.cos(t * 1.2) * 60, p.y + Math.sin(t * 1.2) * 30, 70, 2, dt);
          mate.move(dt);
          p.vx *= 0.92; p.vy *= 0.92;
          p.facing = mate.x > p.x ? 1 : -1;
          if (beatT >= BEAT / 2) {
            beatT -= BEAT; idx++; judged = false;
            if (idx >= seq.length) {
              const okk = hits / seq.length >= 0.7;
              if (okk) {
                phrase++;
                say(['She answers. Again.', 'Closer now.', 'Together.'][phrase - 1], () => [mate.x, mate.y - 30], { style: 'tell', life: 2.4 });
                if (phrase >= 3) { ph = 'lay'; t = 0; p.locked = false; say('She lays her egg cases. Tuck them into the glowing holdfasts.', overPl(), { style: 'prompt', life: 5 }); layEggs(); }
                else { newPhrase(); beatT = -0.8; }
              } else { say('She circles away... try again.', () => [mate.x, mate.y - 30], { style: 'whisper', life: 2 }); newPhrase(); beatT = -0.8; }
            }
          }
          break;
        }
        case 'lay': {
          S.goal = `EGG CASES IN THE KELP  ${spots.filter(s => s.done).length}/3`;
          mate.steer(spots[0].x + 80, spots[0].y - 60, 40, 1, dt);
          mate.move(dt);
          if (spots.every(s => s.done)) { ph = 'done'; t = 0; RUN.r.eggs = 3; say('Three cases, tangled safe in the kelp.', overPl(), { style: 'title', size: 'm', life: 3.5 }); audio.setMusic('night'); }
          break;
        }
        case 'done':
          S.goal = '';
          if (t > 2) once.say('age', 'The seasons turn. You grow old.', overPl(), { style: 'whisper', life: 3 });
          if (t > 5) L.next();
          break;
      }
    },
    ui() {
      for (const s of sparks) { G.ctx.fillStyle = s.t < 0.5 ? '#ffd27a' : '#f2863a'; const [x, y] = toScreen(s.x, s.y); G.ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }
      if (ph === 'show') {
        const d = seq[Math.min(idx, seq.length - 1)];
        const [x, y] = toScreen(mate.x, mate.y - 30);
        const c = arrowCap(d, true);
        blitK(c, Math.round(x - c.w), Math.round(y - c.h - Math.max(0, 1 - beatT / BEAT * 3) * 3), 2);
        // the phrase so far, as runes
        seq.forEach((q, i) => { if (i < idx) { const cc = arrowCap(q); blit(cc, Math.round(x - seq.length * 7 + i * 14), Math.round(y - 24)); } });
      }
      if (ph === 'echo') {
        const p = W.pl;
        const [x, y] = toScreen(p.x, p.y - 30);
        // the beat: beads closing in on the moment
        const k = clamp(1 - Math.abs(beatT) / (BEAT / 2));
        const R = 24 - k * 10;
        G.ctx.fillStyle = Math.abs(beatT) < 0.26 ? '#ffd27a' : '#5a6a70';
        for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; G.ctx.fillRect(Math.round(x + Math.cos(a) * R), Math.round(y + Math.sin(a) * R), 2, 2); }
        if (idx < seq.length) { const c = arrowCap(seq[idx], flash ? flash.ok && flash.t > 0 : false); blitK(c, Math.round(x - c.w), Math.round(y - c.h), 2); }
        if (flash && flash.t > 0) { const tb = text(flash.ok ? 'YES' : 'MISS', { font: 'bold', color: flash.ok ? '#ffd27a' : '#ff6a4a', outline: '#04080a' }); blit(tb, Math.round(x - tb.w / 2), Math.round(y + 14)); }
      }
      if (ph === 'show' || ph === 'echo') {
        // the bond: an ember thread filling between you
        const tb = text('BOND', { font: 'tiny', color: '#f2d6a0', outline: '#04080a' });
        const VW = G.r.VW;
        blit(tb, Math.round(VW / 2 - 60), G.r.VH - 26);
        const n = 18;
        for (let i = 0; i < 40; i++) { G.ctx.fillStyle = i / 40 < bond / n ? '#f2863a' : '#2a383e'; G.ctx.fillRect(Math.round(VW / 2 - 36 + i * 2), G.r.VH - 24, 2, 3); }
      }
    },
    boss: () => null,
    dbg: () => ({ ph, seq, idx, beatT, hits, phrase, spots: spots.map(q => [q.x, q.y, q.done]) }),
  };
  function layEggs() {
    for (let i = 0; i < 3; i++) {
      eggsOut++;
      const e = { x: mate.x + (i - 1) * 16, y: mate.y + 10 };
      const egg = new EggCase(e.x, e.y);
      W.sc.main.add(egg);
      const pk = {
        x: e.x, y: e.y, gone: false,
        take: (): Carry => {
          pk.gone = true; egg.hidden = true;
          return {
            drop: (dx: number, dy: number) => {
              const s = spots.find(q => !q.done && Math.hypot(q.x - dx, q.y - dy) < 46);
              if (s) {
                s.done = true; egg.hidden = false; egg.x = s.x + 6; egg.y = s.y; egg.shake = 1;
                sfx('rope', 0.6, 1.2); bubbles(s.x, s.y, 6, 4);
                say('tangled safe', () => [s.x, s.y - 20], { life: 1.6 });
              } else { egg.hidden = false; egg.x = dx; egg.y = dy; pk.x = dx; pk.y = dy; pk.gone = false; }
            },
            draw: (r: Renderer, hx: number, hy: number) => { egg.x = hx; egg.y = hy + 6; egg.hidden = false; egg.draw(r); egg.hidden = true; },
          };
        },
      };
      W.pickups.push(pk);
    }
  }
  return S;
}
