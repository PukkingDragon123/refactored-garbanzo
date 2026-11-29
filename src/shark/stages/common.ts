// Mangō: helpers the stage scripts share: spawning prey into the map, keeping the larder stocked,
// one-shot prompts, and locking the camera to an arena.

import { rand } from '../../core/math';
import { W } from '../world';
import { Prey, School, Hunter } from '../prey';
import type { PreyOpts, HunterKind } from '../prey';
import type { SchoolKind } from '../../art/v12/dive/props';
import { say } from '../ui/text';
import type { SayOpts } from '../ui/text';

export function addPrey(o: PreyOpts) {
  const p = new Prey(o);
  if (o.len > W.pl.len * 0.8) p.big = true;
  W.sc.main.add(p);
  W.targets.push(p);
  return p;
}
export function addSchool(kind: SchoolKind, n: number, box: [number, number, number, number], tight = 1, food = 1, xp = 2) {
  const s = new School(kind, n, box, tight, food, xp);
  W.sc.main.add(s);
  return s;
}
export function addHunter(kind: HunterKind, x: number, y: number, box: [number, number, number, number], dmg: number, sight: number) {
  const h = new Hunter(kind, x, y, box, dmg, sight);
  W.sc.main.add(h);
  W.targets.push(h);
  return h;
}
/** a free spot of open water near the floor in [x0, x1] (above it by dy0..dy1) */
export function spotNearFloor(x0: number, x1: number, dy0: number, dy1: number): [number, number] {
  const sc = W.sc;
  for (let i = 0; i < 20; i++) {
    const x = rand.range(x0, x1), y = sc.map.floor(x) - rand.range(dy0, dy1);
    if (!sc.solid(x, y) && !sc.solid(x, y + 4) && (sc.map.surf === null || y > sc.map.surf + 10)) return [x, y];
  }
  return [(x0 + x1) / 2, sc.map.floor((x0 + x1) / 2) - dy1];
}
/** a spot away from the shark (respawns) */
export function spotAway(x0: number, x1: number, dy0: number, dy1: number, min = 260): [number, number] {
  for (let i = 0; i < 12; i++) {
    const s = spotNearFloor(x0, x1, dy0, dy1);
    if (Math.abs(s[0] - W.pl.x) > min) return s;
  }
  return spotNearFloor(x0, x1, dy0, dy1);
}
export function aliveOf(kind: string) {
  let n = 0;
  for (const t of W.targets) if (!t.dead && (t as Prey).kind === kind) n++;
  return n;
}
/** prompts that show once */
export class Once {
  private done = new Set<string>();
  say(id: string, text: string, at: [number, number] | (() => [number, number]), o: SayOpts = {}) {
    if (this.done.has(id)) return false;
    this.done.add(id);
    say(text, at, { style: 'prompt', ...o });
    return true;
  }
  has(id: string) { return this.done.has(id); }
}
/** near the shark, a little above it */
export const overPl = (dy = 0) => (): [number, number] => [W.pl.x, W.pl.y - W.pl.len * 0.45 - 6 - dy];
/** lock the camera and the shark to an arena (null to free it) */
export function arena(x0: number | null, x1?: number) {
  const st = W.sc.st, m = W.sc.map;
  if (x0 === null) { st.minX = 0; st.maxX = m.W; return; }
  st.minX = x0; st.maxX = x1!;
}
export function keepIn(x0: number, x1: number) {
  const p = W.pl;
  if (p.x < x0 + 10) { p.x = x0 + 10; p.vx = Math.abs(p.vx) * 0.5; }
  if (p.x > x1 - 10) { p.x = x1 - 10; p.vx = -Math.abs(p.vx) * 0.5; }
}
