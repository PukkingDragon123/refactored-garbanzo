// Mangō: the player. Swimming with momentum (thrust toward the stick, drag, a top speed by life stage,
// a sprint that burns stamina), the body pitching into its dives and climbs and flipping round on a
// short turn, and the hunting kit: the bite (a lunge, the jaws gape, snap shut), the dash, the tail
// slap, the electro pulse, the death roll, the breach. Hunger drains, stamina refills when easing off,
// hits knock you back and leave a moment of grace.

import type { Renderer } from '../gfx/renderer';
import { packColor } from '../gfx/renderer';
import type { Stage } from '../world/stage';
import { clamp, damp, rand } from '../core/math';
import { G, A } from './core';
import { PoseSprites, sharkPose, pitchStep, PHASES } from './art/frames';
import { sharkArt } from './art/sharkart';
import type { Kin } from './art/sharkart';
import { RUN, STAGES, artStage, has, hpMax, stamMax } from './skills';
import { W } from './world';
import type { Target, Carry } from './world';
import { impact, bubbles, sfx, ring, blood, silt } from './fx';
import { say } from './ui/text';

const sprites = new Map<string, PoseSprites>();
/** the posed sprites for a shark of this kin, art stage and length */
export function sharkSprites(kin: Kin, stage: number, len: number) {
  const k = `${kin}:${stage}:${len}`;
  let s = sprites.get(k);
  if (!s) { s = new PoseSprites(sharkArt({ stage, kin, len }), len, sharkPose); sprites.set(k, s); }
  return s;
}

export class Shark {
  z = 30;
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  facing = 1;
  pitch = 0;
  phase = 0;
  len: number;
  spr: PoseSprites;
  /** the jaw: bite timer (counts down), cooldown */
  biteT = 0;
  biteCd = 0;
  bit = false;
  gape = 0;
  dashT = 0;
  dashCd = 0;
  slapT = 0;
  slapCd = 0;
  pulseCd = 0;
  turnT = 0;
  hurtT = 0;
  /** venom ticks left (the krait) */
  venom = 0;
  /** held by the moray (the grip QTE runs the escape) */
  held = false;
  /** gripping a big target: the death roll */
  roll: Target | null = null;
  rollT = 0;
  frenzy = 0;
  private bites: number[] = [];
  winded = 0;
  /** out of the water (a breach) */
  air = false;
  still = 0;
  hidden = false;
  /** the director can take the controls (cutscenes, QTEs) */
  locked = false;
  visible = true;
  /** forced input while locked (cutscene swims) */
  auto: { x: number; y: number } | null = null;
  carry: Carry | null = null;
  constructor(x: number, y: number) {
    this.x = x; this.y = y;
    const st = RUN.r.stage;
    this.len = STAGES[st].len;
    this.spr = sharkSprites('mango', artStage(st), this.len);
  }
  get rad() { return this.len * 0.2; }
  get speed() { return Math.hypot(this.vx, this.vy); }
  /** the snout */
  head(): [number, number] {
    const a = this.pitch, f = this.facing;
    return [this.x + Math.cos(a) * f * this.len * 0.46, this.y + Math.sin(a) * this.len * 0.46];
  }

  update(dt: number, st: Stage) {
    const R = RUN.r, inp = G.input, S = STAGES[R.stage];
    const sc = W.sc;
    const stM = stamMax();
    let ix = 0, iy = 0, sprint = false;
    const ctl = !this.locked && !G.modal && !this.held;
    if (ctl) {
      ix = inp.axisX();
      iy = (inp.down('down') ? 1 : 0) - (inp.down('up') ? 1 : 0);
      sprint = inp.down('run') && R.stam > 1 && this.winded <= 0;
    } else if (this.auto) { ix = this.auto.x; iy = this.auto.y; }
    const n = Math.hypot(ix, iy);
    if (n > 1) { ix /= n; iy /= n; }
    // ---- swimming
    const old = R.stage === 7;
    let vmax = S.speed * (sprint ? 1.65 : 1) * (this.frenzy > 0 ? 1.2 : 1) * (old ? 1 : 1);
    if (this.venom > 0) vmax *= 0.8;
    const acc = (has('turn') ? 420 : 300) * (S.speed / 80);
    if (!this.air) {
      this.vx += ix * acc * dt;
      this.vy += iy * acc * dt;
      // drag: water holds you back, and harder above the top speed
      const sp = this.speed;
      const drag = sp > vmax ? 4.2 : n > 0.1 ? 1.1 : 2.2;
      const k = Math.exp(-drag * dt);
      this.vx *= k; this.vy *= k;
      // neutral buoyancy, a faint sink when idle
      if (n < 0.1) this.vy += 4 * dt;
    } else {
      this.vy += 340 * dt;
      this.vx *= Math.exp(-0.3 * dt);
    }
    if (sprint && n > 0.1) {
      R.stam = Math.max(0, R.stam - dt * (has('glide') ? 9 : 22));
      if (R.stam <= 0) { this.winded = 1.4; say('...winded', () => [this.x, this.y - this.len * 0.5], { style: 'whisper', life: 1.2, id: 'winded' }); }
      if (rand.chance(dt * 12)) bubbles(this.x - this.facing * this.len * 0.4, this.y, 1, 2);
    } else R.stam = Math.min(stM, R.stam + dt * (has('migrate') ? 26 : 16) * (R.hunger <= 0 ? 0.3 : 1));
    this.winded = Math.max(0, this.winded - dt);
    // ---- the dash
    this.dashCd -= dt;
    if (ctl && has('dash') && (inp.keyHit('KeyK') || inp.click(2)) && this.dashCd <= 0 && R.stam >= 18) {
      const a = n > 0.1 ? Math.atan2(iy, ix) : Math.atan2(Math.sin(this.pitch), Math.cos(this.pitch) * this.facing);
      this.vx = Math.cos(a) * S.speed * 3.2; this.vy = Math.sin(a) * S.speed * 3.2;
      this.dashT = 0.26; this.dashCd = 0.7; R.stam -= 18;
      sfx('whoosh', 0.7, 1.2, this.x); bubbles(this.x, this.y, 8, this.len * 0.3);
    }
    this.dashT = Math.max(0, this.dashT - dt);
    // ---- the bite
    this.biteCd -= dt;
    const bitePress = ctl && (inp.hit('jump') || inp.keyHit('KeyJ') || inp.click(0));
    if (bitePress && this.carry) { const [hx, hy] = this.head(); this.carry.drop(hx, hy); this.carry = null; this.biteCd = 0.3; }
    else if (bitePress && this.biteCd <= 0 && !this.roll) {
      this.biteT = 0.24; this.biteCd = this.frenzy > 0 ? 0.24 : 0.36; this.bit = false;
      const f = this.facing, a = this.pitch;
      const lunge = S.speed * 1.1;
      this.vx += Math.cos(a) * f * lunge; this.vy += Math.sin(a) * lunge;
      sfx('whoosh', 0.35, 1.6, this.x);
    }
    if (this.biteT > 0) {
      this.biteT -= dt;
      this.gape = this.biteT > 0.1 ? 2 : this.biteT > 0.05 ? 1 : 0;
      if (!this.bit && this.biteT <= 0.11) { this.bit = true; this.snap(); }
    } else this.gape = this.roll ? 1 : 0;
    // ---- the death roll: hold the bite on something big
    if (this.roll) {
      const tg = this.roll;
      this.rollT += dt;
      const g = tg.grip ? tg.grip() : [tg.x, tg.y];
      this.x = damp(this.x, g[0] - this.facing * this.len * 0.4, 12, dt);
      this.y = damp(this.y, g[1], 12, dt);
      this.vx = this.vy = 0;
      if (Math.floor(this.rollT * 6) !== Math.floor((this.rollT - dt) * 6)) {
        tg.hit(S.bite * 0.45 * (has('bite') ? 1.5 : 1), this.x, this.y, 'roll');
        blood(g[0], g[1], 4, 0.8); st.shake(2, 0.1);
      }
      const holding = inp.down('jump') || inp.keyDown('KeyJ') || inp.held(0);
      if (!holding || this.rollT > 1.6 || tg.dead || tg.shielded) { this.roll = null; this.biteCd = 0.5; }
    }
    // ---- the tail slap
    this.slapCd -= dt;
    if (ctl && inp.keyHit('KeyQ') && this.slapCd <= 0 && R.stam >= 10) {
      this.slapT = 0.3; this.slapCd = 0.9; R.stam -= 10;
      sfx('whoosh', 0.6, 0.8, this.x);
      const tx = this.x - this.facing * this.len * 0.5, ty = this.y;
      for (const t of W.targets) {
        if (t.dead || t.shielded) continue;
        if (Math.hypot(t.x - tx, t.y - ty) < t.rad + this.len * 0.45) { if (t.hit(S.bite * 0.5, this.x, this.y, 'slap')) impact(t.x, t.y, 0.3, { blood: false }); }
      }
      silt(tx, ty, 6, 0.6);
    }
    this.slapT = Math.max(0, this.slapT - dt);
    // ---- the electro pulse
    this.pulseCd -= dt;
    if (ctl && has('pulse') && inp.keyHit('KeyF') && this.pulseCd <= 0) {
      this.pulseCd = 6; W.pulse = 6;
      ring(this.x, this.y, 70); sfx('scanBeep', 0.6, 0.8, this.x);
    }
    this.frenzy = Math.max(0, this.frenzy - dt);
    // ---- the body
    if (!this.roll) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
    }
    const m = sc.map;
    // the surface: a breach if you hit it at a sprint with the skill, otherwise it holds you under
    if (m.surf !== null) {
      if (!this.air && this.y < m.surf + 3) {
        if (has('breach') && this.vy < -S.speed * 1.2) {
          this.air = true; this.vy = Math.min(this.vy, -S.speed * 1.5);
          sfx('splash', 0.9, 1.1, this.x); bubbles(this.x, m.surf + 4, 14, 10);
          say('BREACH!', () => [this.x, this.y - 20], { style: 'shout', life: 1.2, id: 'breach' });
        } else { this.y = m.surf + 3; this.vy = Math.max(0, this.vy); }
      }
      if (this.air && this.y > m.surf + 2 && this.vy > 0) {
        this.air = false;
        sfx('splashBig', 1, 1, this.x); bubbles(this.x, this.y, 20, 14); st.shake(4, 0.3);
        for (const t of W.targets) if (!t.dead && !t.shielded && Math.hypot(t.x - this.x, t.y - this.y) < 60 + t.rad) t.hit(S.bite * 1.6, this.x, this.y, 'slam');
        this.vy *= 0.4;
      }
    }
    // the rock
    const hit = sc.collide(this.x, this.y, this.rad);
    if (hit) {
      this.x = hit.x; this.y = hit.y;
      const vn = this.vx * hit.nx + this.vy * hit.ny;
      if (vn < 0) { this.vx -= vn * hit.nx * 1.3; this.vy -= vn * hit.ny * 1.3; if (vn < -90) { st.shake(2, 0.15); silt(this.x - hit.nx * this.rad, this.y - hit.ny * this.rad, 5); } }
    }
    const [hx, hy] = this.head();
    const hh = sc.collide(hx, hy, this.rad * 0.5);
    if (hh) { this.x += hh.x - hx; this.y += hh.y - hy; }
    this.x = clamp(this.x, 8, m.W - 8);
    this.y = clamp(this.y, (m.surf ?? 0) - 200, m.H - 6);
    // ---- the look: facing, pitch, the swim phase
    const sp = this.speed;
    if (!this.roll) {
      const wantF = ix !== 0 ? Math.sign(ix) : Math.abs(this.vx) > 12 ? Math.sign(this.vx) : this.facing;
      if (wantF !== this.facing) { this.facing = wantF; this.turnT = has('turn') ? 0.08 : 0.14; }
      const tp = sp > 10 ? clamp(Math.atan2(this.vy, Math.abs(this.vx) + 4), -1.25, 1.25) : this.pitch * 0.9;
      this.pitch = damp(this.pitch, this.air ? clamp(Math.atan2(this.vy, Math.abs(this.vx)), -1.3, 1.3) : tp, 8, dt);
    }
    this.turnT = Math.max(0, this.turnT - dt);
    this.phase += dt * (1.6 + sp / this.len * 1.6 + (sprint ? 2 : 0));
    // ---- hunger, venom, grace
    if (this.visible) R.hunger = Math.max(0, R.hunger - dt * (has('scent') ? 0.45 : 0.7));
    if (R.hunger <= 0 && !R.god) R.hp -= dt * 1.5;
    // the stomach growls when it is empty
    if (this.visible && R.hunger < 18 && Math.floor(G.time / 9) !== Math.floor((G.time - dt) / 9)) {
      sfx('growl', 0.5, 1.3 - this.len / 200, this.x);
      say(R.hunger <= 0 ? 'starving...' : 'hungry...', () => [this.x, this.y - this.len * 0.6], { style: 'whisper', life: 1.8, id: 'hungry' });
    }
    if (this.venom > 0) { this.venom -= dt; if (!R.god) R.hp -= dt * 3; if (rand.chance(dt * 8)) bubbles(this.x, this.y, 1); }
    this.hurtT = Math.max(0, this.hurtT - dt);
    this.still = sp < 8 ? this.still + dt : 0;
    const kelp = sc.kelpAt(this.x, this.y);
    this.hidden = (kelp > 0.55 && sp < S.speed * 1.2) || (has('dapple') && this.still > 1);
    R.hp = Math.min(hpMax(), R.hp);
    if (R.god) R.hp = Math.max(R.hp, hpMax() * 0.5);
    // gill bubbles now and then
    if (rand.chance(dt * 0.6)) bubbles(this.x + this.facing * this.len * 0.25, this.y - 2, 1, 1);
    // the kelp parts round the body
    st.foliage.add(this, this.len * 0.4, this.len * 0.3, dt);
  }

  /** the jaws close: whatever is in front of them is hit */
  private snap() {
    const R = RUN.r, S = STAGES[R.stage];
    const [hx, hy] = this.head();
    const reach = this.len * 0.26;
    let best: Target | null = null, bd = 1e9;
    for (const t of W.targets) {
      if (t.dead || t.shielded) continue;
      const d = Math.hypot(t.x - hx, t.y - hy) - t.rad;
      if (d < reach && d < bd) { bd = d; best = t; }
    }
    if (!best) {
      // nothing to bite: something to pick up?
      if (!this.carry) for (const pk of W.pickups) if (!pk.gone && Math.hypot(pk.x - hx, pk.y - hy) < reach + 8) { this.carry = pk.take(); sfx('munch', 0.4, 1.2, hx); return; }
      sfx('munch', 0.25, 1.8, hx); return;
    }
    let dmg = S.bite * (has('bite') ? 1.5 : 1) * (this.frenzy > 0 ? 1.35 : 1) * rand.range(0.9, 1.1);
    if (has('crush') && best.boss) dmg *= 1.2;
    if (best.hit(dmg, this.x, this.y, 'bite')) {
      const power = best.big || best.boss ? 0.7 : 0.35;
      impact(hx, hy, power, { vx: this.vx, vy: this.vy });
      sfx(best.boss ? 'croc' : 'munch', best.boss ? 0.7 : 0.8, best.boss ? 1.3 : 1.1, hx);
      if (has('serrated')) best.bleed = Math.max(best.bleed ?? 0, 3);
      // recoil off a big body
      if (best.big || best.boss) { this.vx *= -0.3; this.vy *= -0.3; }
      // frenzy: three bites in two seconds
      const now = G.time;
      this.bites = this.bites.filter(t => now - t < 2);
      this.bites.push(now);
      if (has('frenzy') && this.bites.length >= 3 && this.frenzy <= 0) {
        this.frenzy = 4; this.bites = [];
        say('FRENZY', () => [this.x, this.y - this.len * 0.6], { style: 'shout', size: 'm', life: 1.4, color: '#ff8a5a' });
      }
      // grip it for the roll
      if (has('roll') && (best.big || best.boss) && !best.dead) { this.roll = best; this.rollT = 0; }
    }
  }

  /** something hurts the shark */
  hurt(dmg: number, fx: number, fy: number, o: { venom?: number; knock?: number } = {}) {
    const R = RUN.r;
    if (this.hurtT > 0 || this.dashT > 0) return false;
    if (!R.god) R.hp -= dmg;
    this.hurtT = 0.9;
    const a = Math.atan2(this.y - fy, this.x - fx), k = o.knock ?? 120;
    this.vx += Math.cos(a) * k; this.vy += Math.sin(a) * k;
    if (o.venom) this.venom = Math.max(this.venom, o.venom);
    this.roll = null;
    impact(this.x, this.y, 0.6, { vx: Math.cos(a) * 40, vy: Math.sin(a) * 40 });
    W.sc.hurt = 1;
    sfx('hiss', 0.4, 1.6, this.x);
    return true;
  }

  /** eat something: hunger, growth, XP */
  eat(food: number, xp: number) {
    const R = RUN.r;
    R.hunger = Math.min(100, R.hunger + food * 6);
    R.hp = Math.min(hpMax(), R.hp + food * 1.5);
    R.eaten++;
    gainXP(xp);
    grow(food);
    sfx('gulp', 0.6, 1.1, this.x);
  }

  draw(r: Renderer) {
    if (!this.visible) return;
    const f = this.facing;
    const turn = this.turnT > 0 ? (this.turnT > 0.07 ? 1 : 2) : 0;
    const roll = this.roll ? Math.floor(this.rollT * 10) % 4 + 1 : 0;
    const ph = ((Math.floor(this.phase * PHASES / (Math.PI * 2) * 2.2) % PHASES) + PHASES) % PHASES;
    const key = { pitch: pitchStep(this.pitch), phase: this.gape ? ph & 6 : ph, gape: this.gape, turn, roll: roll ? roll : 0 };
    const fr = this.spr.frame(key);
    // dash afterimages
    let mark = -1;
    if (this.dashT > 0 && G.r.motionBlurOn) mark = r.echoBegin();
    const flick = this.hurtT > 0 && Math.floor(this.hurtT * 20) % 2 === 0;
    let tint = 0xffffffff;
    if (this.hidden) tint = packColor(0.6, 0.7, 0.68, 1);
    if (this.venom > 0) tint = packColor(0.8, 1, 0.7, 1);
    const sx = roll ? (roll % 2 ? f : f) : f;
    r.hold(true, this.vx, this.vy);
    r.draw(fr, Math.round(this.x), Math.round(this.y), sx, roll === 2 || roll === 3 ? -1 : 1, 0, tint);
    r.hold(false);
    if (mark >= 0) {
      const n = 3, dx = [], dy = [], cov = [];
      for (let i = 1; i <= n; i++) { dx.push(-this.vx * 0.016 * i); dy.push(-this.vy * 0.016 * i); cov.push(0.6 - i * 0.15); }
      r.echoEnd(mark, dx, dy, cov, n, 0x88ccdd);
    }
    if (flick) r.fxDraw(fr, Math.round(this.x), Math.round(this.y), f, 1, 0, packColor(1, 0.5, 0.45, 1), 0.9, true);
    if (this.frenzy > 0 && Math.floor(G.time * 10) % 2 === 0) r.fxDraw(fr, Math.round(this.x), Math.round(this.y), f, 1, 0, packColor(1, 0.3, 0.2, 1), 0.35, true);
    if (this.carry) { const [hx, hy] = this.head(); this.carry.draw(r, hx, hy, f); }
    // the shark's own light in the dark: night eyes see further
    const m = W.sc.map;
    const dark = 1 - m.light(this.y);
    if (dark > 0.25 || W.sc.dark > 0.2) { const R0 = (has('night') ? 210 : 140) * (0.7 + this.len / 160); r.light(this.x, this.y, R0, 0.7, 0.9, 1, 0.7 + dark * 0.6); r.light(this.x, this.y, R0 * 0.45, 0.8, 0.95, 1, 0.5); }
    void A;
  }
}

// ------------------------------------------------------------------ XP and growth
export function gainXP(x: number) {
  const R = RUN.r;
  R.xp += Math.round(x * (has('cunning') ? 1.25 : 1));
  let need = xpNeedFor(R.level);
  while (R.xp >= need) {
    R.xp -= need; R.level++; R.pts++;
    need = xpNeedFor(R.level);
    levelUp();
  }
}
const xpNeedFor = (lv: number) => Math.round(30 + lv * 22 + lv * lv * 3);
let onLevel: (() => void) | null = null;
export const setOnLevel = (f: () => void) => { onLevel = f; };
function levelUp() {
  const R = RUN.r;
  R.hp = hpMax();
  sfx('skillUnlock', 0.7, 1);
  const p = W.pl;
  if (p) say(`LEVEL ${R.level}`, () => [p.x, p.y - p.len * 0.7], { style: 'shout', size: 'm', life: 2, color: '#ffe08a' });
  onLevel?.();
}
/** growth per stage: how much food grows you to the next stage */
const GROW = [0, 0, 26, 40, 54, 0, 0, 0];
export function grow(food: number) {
  const R = RUN.r;
  const need = GROW[R.stage] || 0;
  if (!need) return;
  R.growth = Math.min(1, R.growth + (food * (has('cunning') ? 1.25 : 1)) / need);
}
