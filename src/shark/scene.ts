// Mangō: SeaScene, one area of the sea built on the engine's Stage from a SeaMap: the graded water,
// two parallax bands of reef and kelp in the haze, the painted seabed, the kelp groves and seagrass
// (Strands on the surge, parted by whatever swims through), the floor's small life (kina, pāua, stars,
// sponges, fans), shafts of sunlight with plankton glinting in them, caustics on the floor, the surface
// seen from below, marine snow, and a front layer of kelp blades right in front of the lens.

import type { Env, Frame, Renderer } from '../gfx/renderer';
import { packColor, REF_Y } from '../gfx/renderer';
import { bigFrame } from '../gfx/atlas';
import { Stage } from '../world/stage';
import type { Drawable, Layer } from '../world/stage';
import { Custom, Prop } from '../world/props';
import { Strand } from '../world/foliage';
import { layerSpan } from '../world/scenery';
import { Rng, clamp, damp, rand } from '../core/math';
import { rgba } from '../art/color';
import type { C } from '../art/color';
import { giantKelp, stalkedKelp, seagrass, bullKelp } from '../art/v12/dive/kelp';
import * as PR from '../art/v12/dive/props';
import * as SEA from '../art/v12/sea';
import { G, A, spr, newLocal } from './core';
import type { SeaMap } from './map';
import { paintTerrain, paintBand, waterStrip } from './art/terrain';

const toC = (c: [number, number, number]): C => rgba(Math.round(clamp(c[0]) * 255), Math.round(clamp(c[1]) * 255), Math.round(clamp(c[2]) * 255));

export interface Ent extends Drawable {
  x: number;
  y: number;
}

export class SeaScene {
  st: Stage;
  main!: Layer;
  front!: Layer;
  /** where the camera wants to be (the shark, a boss, a set piece) */
  focus = { x: 0, y: 0, vx: 0, vy: 0, lead: 1 };
  zoom: number;
  /** extra darkness (the serpent's lure phase, the orcas' shadow) 0..1 */
  dark = 0;
  /** a red pulse in the grade when hurt */
  hurt = 0;
  /** the kelp's stalks (for hiding in the kelp) */
  private stalks: { x: number; top: number; bot: number }[] = [];
  private strip: Frame | null = null;
  private stripY0 = 0;
  constructor(readonly map: SeaMap) {
    this.st = new Stage('day');
    this.zoom = map.zoom;
  }

  build() {
    newLocal();
    const m = this.map, st = this.st;
    st.minX = 0; st.maxX = m.W; st.minY = m.minY; st.maxY = m.maxY;
    st.wind = 0.3;
    st.windField.water = 1;
    st.windField.dir = 1;
    st.windField.speed = 55;
    st.envHook = env => this.grade(env);
    st.cam.zoom = st.cam.tzoom = this.zoom;
    st.cam.follow = 5;
    this.buildWater();
    this.buildBands();
    this.main = st.addLayer('main', 1, 0, 1, 0);
    this.buildFloor();
    this.buildKelp();
    this.buildDecor();
    try { this.buildLife(); } catch (e) { console.warn('sea kit', e); }
    this.buildLight();
    this.buildSnow();
    if (m.surf !== null) this.main.add(new Custom(150, (r, s) => this.drawSurface(r, s)));
    this.buildFront();
    const [sx, sy] = m.spawn;
    st.cam.x = st.cam.tx = sx; st.cam.y = st.cam.ty = sy;
  }

  // ---------------------------------------------------------------- building
  private buildWater() {
    const m = this.map;
    const y0 = (m.surf ?? 0) - 400, y1 = m.H + 400;
    this.stripY0 = y0;
    this.strip = bigFrame(G.r, waterStrip(m, y0, y1));
    const lay = this.st.addScreenLayer('water', 0.5);
    lay.add(new Custom(0, (r, s) => {
      const f = this.strip!;
      const z = s.cam.zoom;
      // the water's rows slide past slower than the world (it is far away), from the top of the view
      const top = s.cam.y - r.VH / 2 / z;
      const sy = clamp(Math.round(top - this.stripY0 + (r.VH / 2) * (1 - 1 / z) * 0.2), 0, f.h - r.VH - 1);
      for (let x = 0; x < r.VW; x += f.w) r.drawSub(f, 0, sy, f.w, r.VH + 1, x, 0, 1, 1);
    }));
  }

  private buildBands() {
    const m = this.map, st = this.st;
    const defs = [
      { p: 0.22, py: 0.5, fog: 0.6, haze: 0.62, seed: 11, kelp: m.giant.length ? 1.2 : 0.3 },
      { p: 0.5, py: 0.72, fog: 0.36, haze: 0.42, seed: 23, kelp: m.giant.length ? 0.9 : 0.2 },
    ];
    for (const B of defs) {
      const lay = st.addLayer('band' + B.seed, B.p, B.fog, 0.2, 0, B.py);
      const span = layerSpan(st, B.p, 200);
      // the band's top and bottom in layer coords: the floor seen through this parallax
      const fy = (wy: number) => REF_Y + (wy - REF_Y) * B.py;
      let floorMin = Infinity;
      for (let x = 0; x < m.W; x += 40) floorMin = Math.min(floorMin, m.floor(x));
      if (m.id === 'trench') floorMin = 700;
      if (m.id === 'blue') floorMin = 900;
      if (m.id === 'dropoff') floorMin = 520;
      const top = fy(floorMin) - (m.id === 'blue' ? 120 : 70), bot = fy(m.H) + 300;
      for (let x = 0; x < span.w; x += 1024) {
        const w = Math.min(1024, span.w - x);
        const b = paintBand(m, { w, x0: span.x0 + x, top, bot, haze: B.haze, seed: B.seed + x, kelp: m.id === 'blue' ? 0 : B.kelp, spires: m.id === 'blue' || m.id === 'trench' ? 0.2 : 1 });
        lay.add(new Prop({ ...bigFrame(G.r, b), ax: 0, ay: 0 }, span.x0 + x, top, -5));
      }
    }
  }

  private buildFloor() {
    const m = this.map, main = this.main;
    const C = 512;
    const y0 = m.surf !== null ? m.surf - 20 : 0;
    for (let cy = y0; cy < m.H + 240; cy += C) for (let cx = 0; cx < m.W; cx += C) {
      const ch = paintTerrain(m, cx, cy, Math.min(C, m.W - cx), Math.min(C, m.H + 240 - cy));
      if (!ch) continue;
      const f = bigFrame(G.r, ch.buf);
      const w = ch.buf.w, h = ch.buf.h;
      main.add(new Custom(-10, r => {
        if (cx + w < r.visibleX0(4) || cx > r.visibleX1(4)) return;
        r.draw(f, cx, cy);
      }));
      void h;
    }
    // the floor runs on below the map's bottom (dark rock)
    main.add(new Custom(-11, r => { r.rect(r.visibleX0(4), m.H + 236, r.visibleX1(4) - r.visibleX0(4), 600, packColor(0.02, 0.02, 0.03, 1)); }));
    // caustics on the floor, strong in the shallows
    if (m.surf !== null) main.add(new Custom(-9, (r, s) => {
      const t = s.time;
      const a = r.visibleX0(70), b = r.visibleX1(70);
      for (let x = Math.floor(a / 80) * 80; x < b; x += 80) {
        const fy = m.floor(x + 40);
        const k = clamp(1.25 - fy / 560);
        if (k <= 0.02) continue;
        const col = packColor(0.85, 1, 0.9, 1);
        r.lightTex(A.caustics, x + 40 + Math.sin(t * 0.5 + x * 0.01) * 10, fy - 4, 0.85, 0.3, 0, col, 1.0 * k);
        r.lightTex(A.caustics, x + 10 - Math.sin(t * 0.37 + x * 0.02) * 14, fy + 2, 0.7, 0.24, 0.4, col, 0.7 * k);
      }
    }));
  }

  /** the lowest floor under a holdfast `hw` px either side of x */
  root(x: number, hw: number) {
    const m = this.map;
    let y = m.floor(x);
    for (let d = -hw; d <= hw; d += 2) y = Math.max(y, m.floor(clamp(x + d, 0, m.W - 1)));
    return y;
  }

  private buildKelp() {
    const m = this.map, main = this.main;
    const rng = new Rng(m.W + 7);
    const water = toC(m.water(200));
    if (m.surf !== null) for (const [a, b, dens] of m.giant) {
      for (let x = a + rng.range(0, 20); x < b; x += rng.range(38, 80) / dens) {
        const fy = this.root(x, 6);
        if (fy - m.surf < 90) continue;
        const Hk = Math.ceil((fy + 3 - m.surf) / 4) * 4;
        const v = rng.int(0, 2);
        const lean = 0.45 + rng.range(-0.2, 0.2);
        const f = spr(`gk:${Hk}:${v}`, () => giantKelp(100 + v * 31 + Hk, Hk, { lean, water }));
        const z = rng.chance(0.14) ? 56 + rng.next() : 20 + rng.next();
        main.add(new Strand(f, x, m.surf - 1 + Hk - 1, z, rng.range(12, 18), rng.chance(0.25) ? -1 : 1, 0xffffffff, rng.range(1.3, 2)));
        this.stalks.push({ x, top: m.surf + 10, bot: fy });
      }
    }
    for (const [a, b, dens] of m.stalked) {
      for (let x = a; x < b; x += rng.range(7, 15) / dens) {
        const fy = this.root(x, 5);
        const v = rng.int(0, 4), h = rng.int(30, 54);
        const f = spr(`ek:${v}:${h}`, () => stalkedKelp(30 + v * 5 + h, h, { lean: 0.5 + rng.range(-0.4, 0.3), water }));
        main.add(new Strand(f, x, fy + 2, rng.chance(0.35) ? 55 + rng.next() : 19 + rng.next(), 5, rng.chance(0.3) ? -1 : 1, 0xffffffff, 0.5));
        this.stalks.push({ x, top: fy - h * 0.8, bot: fy });
      }
    }
    for (const [a, b, dens] of m.grass) {
      for (let x = a; x < b; x += rng.range(6, 14) / dens) {
        const v = rng.int(0, 6), h = rng.int(10, 30), n = rng.int(4, 12);
        const f = spr(`sg:${v}:${h}:${n}`, () => seagrass(10 + v * 7 + h, h, n, { lean: 0.15 + rng.range(-0.3, 0.4), water }));
        main.add(new Strand(f, x, this.root(x, 3) + 2, 12 + rng.next(), h * 0.16, rng.chance(0.5) ? 1 : -1, 0xffffffff, 0.3));
      }
    }
    // bull kelp on the tallest crowns in the shallows
    if (m.surf !== null && (m.id === 'nursery' || m.id === 'mating')) {
      for (let x = 40; x < m.W; x += rng.range(60, 140)) {
        const fy = m.floor(x);
        if (fy > 220 || fy < 90) continue;
        const v = rng.int(0, 3), len = rng.int(50, 70);
        const f = spr(`bk:${v}:${len}`, () => bullKelp(70 + v * 3 + len, len, { lean: 0.55, water }));
        main.add(new Strand(f, x, this.root(x, 4) + 2, 21, 8, 1, 0xffffffff, 0.7));
      }
    }
  }

  /** how deep in the kelp a point is (0 open water .. 1 hidden in a thicket) */
  kelpAt(x: number, y: number) {
    let n = 0;
    for (const s of this.stalks) if (Math.abs(s.x - x) < 11 && y > s.top && y < s.bot) n++;
    return clamp(n / 2.5);
  }

  private buildDecor() {
    const m = this.map, main = this.main;
    const rng = new Rng(m.W * 3 + 1);
    const water = toC(m.water(260));
    const put = (key: string, gen: () => { buf: import('../art/pixel').PixelBuffer; ax: number; ay: number }, x: number, y: number, z: number, flip = false) => {
      const f = spr(key, gen);
      main.add(new Prop(f, x, y, z, { flip }));
    };
    const deep = m.rock !== 'reef';
    for (let x = 20; x < m.W - 20; x += rng.range(14, 40)) {
      const fy = m.floor(x);
      if (fy > m.H - 4) continue;
      if (m.cell(x, fy - 3) !== 0) continue;
      const flat = Math.abs(m.floor(x + 4) - m.floor(x - 4)) < 4;
      const sand = m.sand(x) > 2;
      const k = rng.next();
      if (!flat) continue;
      if (m.rock === 'trench') {
        if (k < 0.2) put(`sp:${rng.int(0, 5)}`, () => PR.sponge(rng.int(0, 5), water, 0.3), x, fy + 2, -3.5);
        else if (k < 0.32) put(`whip:${rng.int(0, 3)}`, () => PR.seaWhips(rng.int(0, 3), 26, water, 0.4), x, fy + 2, -3.4);
        continue;
      }
      if (sand) {
        if (k < 0.3) { const v = rng.int(0, 5), w = rng.int(6, 14); put(`cb:${v}:${w}`, () => PR.cobble(v * 3 + w, w, w * 0.6, water, 0.1), x, fy + 2, -4 + rng.next(), rng.chance(0.5)); }
        else if (k < 0.45) { const v = rng.int(0, 7); put(`sh:${v}`, () => PR.shell(v), x, fy + 1, -3.9); }
        else if (k < 0.55 && !deep) put(`ki:${rng.int(0, 3)}`, () => PR.kina(rng.int(0, 3), water, 0.1), x, fy + 1, -3.8);
      } else {
        if (k < 0.22 && !deep) put(`ki:${rng.int(0, 3)}`, () => PR.kina(rng.int(0, 3), water, 0.1), x, fy + 1, -3.8);
        else if (k < 0.34 && !deep) put(`pa:${rng.int(0, 2)}`, () => PR.paua(rng.int(0, 2), water, 0.1), x, fy + 1, -3.7);
        else if (k < 0.5) put(`ss:${rng.int(0, 5)}`, () => PR.seaStar(rng.int(0, 5), water, 0.1), x, fy + rng.range(3, 8), -3.6);
        else if (k < 0.64) put(`sp:${rng.int(0, 5)}`, () => PR.sponge(rng.int(0, 5), water, 0.1), x, fy + 2, -3.5);
        else if (k < 0.76) { const v = rng.int(0, 5), fh = rng.int(14, 28); const f = spr(`fan:${v}:${fh}`, () => PR.seaFan(v, fh, -Math.PI / 2, water, 0.1)); main.add(new Strand(f, x, fy + 2, -3.2, 1.4, rng.chance(0.5) ? 1 : -1, 0xffffffff, 0.5, false)); }
        else if (k < 0.84) { const v = rng.int(0, 5), vh = rng.int(10, 20); put(`vase:${v}:${vh}`, () => PR.vaseSponge(v, vh, water, 0.1), x, fy + 2, -3.3); }
      }
    }
  }

  /** the sea kit's living props (src/art/v12/sea): anemones that close as you pass, fan worms that snap
   *  down, crawlers on the floor, seaweeds and colonial life by area */
  private buildLife() {
    const m = this.map, main = this.main;
    const rng = new Rng(m.W * 5 + 3);
    const water = toC(m.water(260));
    const o = { water, hz: 0.12 };
    const cache = new Map<string, Frame[]>();
    const frs = (key: string, gen: () => { buf: import('../art/pixel').PixelBuffer; ax: number; ay: number }[]) => {
      let f = cache.get(key);
      if (!f) { f = gen().map((s, i) => spr(`sea:${key}#${i}`, () => s)); cache.set(key, f); }
      return f;
    };
    const patch = main.add(new SEA.Patch(-3.4));
    const ground = (x: number) => this.root(x, 3) + 1;
    const flat = (x: number) => Math.abs(m.floor(x + 5) - m.floor(x - 5)) < 5 && m.cell(x, m.floor(x) - 4) === 0 && m.floor(x) < m.H - 4;
    const kind = m.id;
    for (let x = 30; x < m.W - 30; x += rng.range(18, 46)) {
      if (!flat(x)) continue;
      const y = ground(x), k = rng.next();
      if (kind === 'trench') {
        if (k < 0.18) { const v = rng.int(0, 3); const f = spr(`ds:${v}`, () => SEA.deepSponge(v + 7, rng.int(14, 24), v, o)); main.add(new Prop(f, x, y + 1, -3.3)); }
        else if (k < 0.26) { const f = spr(`bc:${rng.int(0, 2)}`, () => SEA.blackCoral(rng.int(1, 50), rng.int(22, 34), o)); main.add(new Strand(f, x, y + 1, -3.2, 1.5, 1, 0xffffffff, 0.8, false)); }
        else if (k < 0.34) patch.add(new SEA.Crawler(frs(`bs:${rng.int(0, 2)}`, () => SEA.brittleStar(rng.int(1, 40), o)), x, x - 40, x + 40, ground, { speed: 2, fps: 3 }));
        continue;
      }
      if (k < 0.12) patch.add(SEA.anemoneLive(frs(`an:${rng.int(0, 5)}`, () => SEA.anemone(rng.int(1, 99), rng.int(0, 2), rng.range(0.8, 1.1), 6, o)), x, y, rng.chance(0.5) ? 1 : -1));
      else if (k < 0.2) patch.add(SEA.tubeWormLive(frs(`tw:${rng.int(0, 3)}`, () => SEA.tubeWorm(rng.int(1, 99), rng.int(8, 14), rng.int(0, 2), 4, o)), x, y, rng.chance(0.5) ? 1 : -1));
      else if (k < 0.25) patch.add(new SEA.Crawler(frs(`hc:${rng.int(0, 2)}`, () => SEA.hermitCrab(rng.int(1, 40), o)), x, x - 50, x + 50, ground, { speed: 4, fps: 5, hides: true }));
      else if (k < 0.29) patch.add(new SEA.Crawler(frs(`nb:${rng.int(0, 3)}`, () => SEA.nudibranch(rng.int(0, 3), o)), x, x - 30, x + 30, ground, { speed: 1.5, fps: 3 }));
      else if (k < 0.33) patch.add(new SEA.Crawler(frs(`sc:${rng.int(0, 2)}`, () => SEA.seaCucumber(rng.int(1, 40), 18, o)), x, x - 30, x + 30, ground, { speed: 1, fps: 2 }));
      else if (k < 0.45 && (kind === 'nursery' || kind === 'mating' || kind === 'reef')) {
        const v = rng.int(0, 3), h = rng.int(16, 30);
        const f = spr(`pl:${kind}:${v}:${h}`, () => v === 0 ? SEA.flapjack(v * 9 + h, h, o) : v === 1 ? SEA.necklace(v * 9 + h, h, o) : v === 2 ? SEA.featherAlgae(v * 9 + h, h, o) : SEA.ecklonia(v * 9 + h, h + 10, o));
        main.add(new Strand(f, x, y + 1, 18 + rng.next(), h * 0.15, rng.chance(0.5) ? 1 : -1, 0xffffffff, 0.5));
      } else if (k < 0.52 && kind === 'dropoff') {
        const f = spr(`gg:${rng.int(0, 3)}`, () => SEA.gorgonian(rng.int(1, 60), rng.int(16, 28), rng.int(0, 1), -Math.PI / 2, o));
        main.add(new Strand(f, x, y + 1, -3.2, 1.2, 1, 0xffffffff, 0.6, false));
      } else if (k < 0.58 && kind !== 'blue') {
        const f = spr(`st:${rng.int(0, 3)}`, () => SEA.seaTulip(rng.int(1, 60), rng.int(14, 22), o));
        main.add(new Strand(f, x, y + 1, -3.1, 2, 1, 0xffffffff, 0.8, false));
      }
    }
    // a whale fall in the deep: the old bones the trench is built on
    if (kind === 'trench') { const x = 1500; const f = spr('wf', () => SEA.whaleFall(5, 120, o)); main.add(new Prop(f, x, this.root(x, 40) + 2, -3)); }
  }

  private buildLight() {
    const m = this.map, main = this.main;
    if (m.surf === null) return;
    const surf = m.surf;
    const rng = new Rng(m.W + 77);
    const rays = m.shafts.map(x => ({ x, w: rng.range(18, 44), len: rng.range(220, 420) * (m.id === 'blue' ? 2 : 1), a: -0.16 + rng.range(-0.04, 0.04), k: rng.range(0.6, 1), ph: rng.range(0, 6) }));
    main.add(new Custom(200, (r, s) => {
      const x0 = r.visibleX0(160), x1 = r.visibleX1(160);
      for (const q of rays) {
        if (q.x < x0 || q.x > x1) continue;
        const k = q.k * (0.6 + 0.4 * Math.sin(s.time * 0.55 + q.ph) * Math.sin(s.time * 0.23 + q.ph * 2)) * (1 - this.dark);
        const c = packColor(0.9, 1, 0.92, 1);
        r.fxDraw(A.shaft, q.x + s.windField.surgeAt(q.x) * 3, surf, q.w / 48, q.len / 256, q.a, c, 0.32 * k);
        r.lightTex(A.shaft, q.x, surf, q.w / 40, q.len / 256, q.a, c, 0.7 * k);
      }
    }, dt => {
      for (const q of rays) {
        if (!rand.chance(dt * 1.6 * q.k)) continue;
        const t = rand.next(), y = surf + t * q.len * 0.8;
        const x = q.x - Math.sin(q.a) * (y - surf) + rand.range(-q.w * 0.3, q.w * 0.3);
        main.glowParticles.spawn({ frame: A.dot, x, y, vx: rand.range(-1.5, 2.5), vy: rand.range(-1, 1.5), life: rand.range(3, 6), color: [1, 0.97, 0.85], alpha: 0.8, alpha1: 0, fadeIn: 0.3, glow: true, intensity: 1.3, wobble: 3, wobbleF: 0.7 });
      }
    }));
  }

  private buildSnow() {
    const main = this.main;
    main.add(new Custom(1, () => {}, (dt, s) => {
      const half = G.r.VW / 2 / s.cam.zoom, hh = G.r.VH / 2 / s.cam.zoom;
      if (rand.chance(dt * 9)) main.particles.spawn({ frame: A.dot, x: s.cam.x + rand.range(-half, half), y: s.cam.y + rand.range(-hh, hh), vx: rand.range(-2, 3), vy: rand.range(2, 5), life: rand.range(5, 10), color: [0.82, 0.9, 0.86], alpha: 0.55, alpha1: 0, fadeIn: 0.3, wobble: 2, wobbleF: 0.4 });
    }));
  }

  private buildFront() {
    const m = this.map, st = this.st;
    const p = 1.3, py = 1.12;
    const fg = st.addLayer('front', p, 0, 0.4, 0, py);
    this.front = fg;
    if (m.rock === 'trench' || m.id === 'blue') return;
    const z = Math.pow(this.zoom, p);
    const vh = G.r.VH;
    const camLow = m.maxY - vh / 2 / this.zoom;
    const foot = vh / (2 * z) + REF_Y + (camLow - REF_Y) * py + 8;
    const rng = new Rng(99 + m.W);
    const span = layerSpan(st, p, 120);
    const tint = packColor(0.36, 0.42, 0.38, 1);
    for (let lx = span.x0 + 100; lx < span.x0 + span.w; lx += rng.range(260, 520)) {
      const v = rng.int(0, 2), h = rng.int(70, 100);
      const f = spr(`fe:${h}:${v}`, () => stalkedKelp(990 + v + h, h, { lean: 0.5 }));
      const k = fg.add(new Strand(f, lx, foot, rng.next(), 8, rng.chance(0.5) ? 1 : -1, tint, 0.6, false));
      k.stem = { row: f.ay - 7, hw: 3 }; k.pin = 10;
    }
  }

  // ---------------------------------------------------------------- per frame
  private grade(env: Env) {
    const st = this.st, m = this.map;
    const half = G.r.VH / 2 / st.cam.zoom;
    const top = m.water(st.cam.y - half), bot = m.water(st.cam.y + half);
    env.fogTop = top;
    env.fogBottom = bot;
    const k = Math.max(0.32, m.light(st.cam.y)) * (1 - this.dark * 0.75);
    const tint: [number, number, number] = [0.86, 1.0, 1.02];
    env.ambientTop = [tint[0] * k * 1.06, tint[1] * k * 1.04, tint[2] * k * 1.04];
    env.ambientBottom = [tint[0] * k * 0.84, tint[1] * k * 0.88, tint[2] * k * 0.9];
    env.saturation = 1.06;
    env.contrast = 1.05;
    env.bloom = Math.max(env.bloom, 0.45);
    env.bloomThreshold = 0.76;
    env.vignette = 0.34 + (1 - k) * 0.3 + this.hurt * 0.3;
    if (this.hurt > 0) env.gain = [1 + this.hurt * 0.5, 1 - this.hurt * 0.25, 1 - this.hurt * 0.25];
    env.waterAxis = null;
  }

  private drawSurface(r: Renderer, s: Stage) {
    const surf = this.map.surf!;
    const sy = r.sy(surf);
    if (sy < -40 || sy > r.VH + 40) return;
    const x0 = Math.floor(r.visibleX0(4)), x1 = Math.ceil(r.visibleX1(4));
    const t = s.time;
    const top = r.wy(-4);
    const fx = this.focus.x;
    r.emissive(0.62);
    for (let x = x0 - (x0 & 1); x < x1; x += 2) {
      const wv = Math.sin(x * 0.045 + t * 1.3) * 1.6 + Math.sin(x * 0.11 - t * 2.1) * 0.8 + Math.sin(x * 0.017 + t * 0.6) * 1.2;
      const y = Math.round(surf + wv);
      // Snell's window over the shark: the sky comes through brighter there
      const win = clamp(1 - Math.abs(x - fx) / 170);
      const sky = 0.5 + win * 0.35 + Math.max(0, Math.sin(x * 0.2 + t * 2.4)) * 0.08;
      if (y > top) r.rect(x, top, 2, y - top, packColor(sky * 0.72, sky * 0.92, sky * 0.9, 1));
      const crest = Math.sin(x * 0.31 + t * 3.1) > 0.4;
      r.rect(x, y, 2, 1, crest ? packColor(0.95, 1, 0.98, 1) : packColor(0.66, 0.86, 0.84, 1));
      r.rect(x, y + 1, 2, 1, packColor(0.3, 0.52, 0.52, 1));
    }
    r.emissive();
  }

  update(dt: number) {
    const st = this.st, f = this.focus;
    const lead = f.lead;
    st.cam.tx = f.x + clamp(f.vx * 0.35, -70, 70) * lead;
    st.cam.ty = f.y + clamp(f.vy * 0.25, -40, 40) * lead;
    st.cam.tzoom = this.zoom;
    this.hurt = damp(this.hurt, 0, 4, dt);
    st.update(dt);
  }

  render(r: Renderer, dt: number) {
    this.st.updateCamera(dt, r);
    this.st.render(r, dt);
  }

  /** rock at a point (the physics) */
  solid(x: number, y: number) {
    if (x < 0 || x >= this.map.W) return true;
    if (this.map.surf !== null && y < this.map.surf + 2) return false;
    return this.map.cell(x, y) === 1;
  }
  /** push a circle out of the rock: the corrected point and the wall's normal (or null) */
  collide(x: number, y: number, rad: number): { x: number; y: number; nx: number; ny: number } | null {
    let nx = 0, ny = 0, hit = 0;
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2, cx = Math.cos(ang), cy = Math.sin(ang);
      if (this.solid(x + cx * rad, y + cy * rad)) { nx -= cx; ny -= cy; hit++; }
    }
    if (!hit) return null;
    const n = Math.hypot(nx, ny) || 1;
    nx /= n; ny /= n;
    let px = x, py = y;
    for (let i = 0; i < 10; i++) {
      let any = false;
      for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2;
        if (this.solid(px + Math.cos(ang) * rad, py + Math.sin(ang) * rad)) { any = true; break; }
      }
      if (!any) break;
      px += nx; py += ny;
    }
    return { x: px, y: py, nx, ny };
  }
  /** line of sight through the water (no rock between) */
  clear(ax: number, ay: number, bx: number, by: number) {
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 6);
    for (let i = 1; i < n; i++) if (this.solid(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n)) return false;
    return true;
  }
}
