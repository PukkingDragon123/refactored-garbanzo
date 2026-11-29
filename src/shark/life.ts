// Mangō: the life director. It owns the run (./skills.ts RUN), builds each area of the sea for its life
// stage, runs the stage's script, and switches between the title, play, the skill tree, the pause words,
// a death (back to the start of the stage, the run as it was then) and the ending.

import type { Renderer } from '../gfx/renderer';
import { audio } from '../core/audio';
import { clamp } from '../core/math';
import { G, loadSave, writeSave } from './core';
import type { Save } from './core';
import { MAPS } from './map';
import { SeaScene } from './scene';
import { Shark, setOnLevel } from './shark';
import { W, clearWorld } from './world';
import { setFxScene, sfx } from './fx';
import { RUN, SKILLS, STAGES, newRun, snapshot, hpMax, stamMax } from './skills';
import type { Run } from './skills';
import type { Script } from './stages/types';
import { makeScript } from './stages/index';
import { drawHud } from './ui/hud';
import { drawLines, clearLines, say } from './ui/text';
import { blit, big, text } from './ui/overlay';
import { Tree } from './ui/tree';
import { Title } from './ui/title';
import { Ending, DeathScreen, PauseMenu } from './ui/screens';
import { drawEdgeMarks } from './ui/marks';
import { playTrack, stopTrack } from './music';

export type Mode = 'title' | 'play' | 'dying' | 'dead' | 'ending';

const BOSS_STAGE: Record<string, number> = { sister: 2, krait: 3, moray: 4, sister2: 5, serpent: 7 };
const DEV_LEVEL = [1, 1, 1, 4, 7, 10, 12, 14];

export class Life {
  mode: Mode = 'title';
  sc: SeaScene | null = null;
  script: Script | null = null;
  save: Save = loadSave();
  paused = false;
  tree = new Tree();
  title: Title | null = null;
  ending: Ending | null = null;
  death: DeathScreen | null = null;
  pause: PauseMenu | null = null;
  private snap: Run = snapshot(RUN.r);
  private pending: { stage: number; boss: boolean } | null = null;
  private fadeT = 0;
  private fadeDir = 0;
  private dyingT = 0;
  stageT = 0;

  start() {
    setOnLevel(() => { if (RUN.r.pts > 0 && !this.tree.seen) say('A skill point: press TAB', () => [W.pl.x, W.pl.y - W.pl.len], { style: 'prompt', life: 3.5 }); });
    const P = G.params;
    if (P.boss && BOSS_STAGE[P.boss]) { this.devRun(BOSS_STAGE[P.boss]); this.mode = 'play'; this.enterScript(BOSS_STAGE[P.boss], true); }
    else if (P.stage) { this.devRun(clamp(P.stage, 1, 7)); this.mode = 'play'; this.enterScript(clamp(P.stage, 1, 7), false); }
    else if (!P.title) { RUN.r = newRun(this.save.heir); this.mode = 'play'; this.enterScript(1, false); }
    else this.showTitle();
    if (P.tree) this.tree.open();
  }

  /** a dev jump: a run as it would be at that stage */
  private devRun(stage: number) {
    const r = newRun(0);
    r.stage = stage;
    r.level = DEV_LEVEL[stage];
    r.pts = r.level - 1;
    if (stage >= 3) { r.skills.add('dash'); r.pts = Math.max(0, r.pts - 1); }
    if (G.params.skillsAll) for (const s of SKILLS) r.skills.add(s.id);
    r.god = G.params.god;
    r.bosses = ['sister', 'krait', 'moray', 'sister2'].slice(0, Math.max(0, stage - 2));
    RUN.r = r;
    r.hp = hpMax(); r.stam = stamMax();
  }

  showTitle() {
    this.mode = 'title';
    // the title is the egg in the kelp
    this.build(1);
    this.title = new Title(this);
    audio.setAmbience('underwater');
    audio.setMusic('none');
    playTrack('town', 0.45);
  }

  /** start from a stage reached in an earlier life (the title's continue) */
  continueFrom(stage: number) {
    this.title = null;
    stopTrack();
    this.devRun(stage);
    RUN.r.god = G.params.god;
    this.goStage(stage);
  }

  /** begin a new life from the title */
  newLife() {
    if (this.title) this.title.egg.hidden = true;
    stopTrack();
    RUN.r = newRun(this.save.heir);
    RUN.r.god = G.params.god;
    if (G.params.skillsAll) for (const s of SKILLS) RUN.r.skills.add(s.id);
    this.title = null;
    this.mode = 'play';
    this.enterScript(1, false, true);
  }

  /** go to a life stage behind a fade */
  goStage(stage: number, boss = false) {
    this.pending = { stage, boss };
    this.fadeDir = 1;
  }

  /** build the area for a stage (no script) */
  private build(stage: number) {
    clearWorld();
    clearLines();
    const scr = makeScript(stage);
    const map = MAPS[scr.map]();
    const sc = new SeaScene(map);
    sc.build();
    this.sc = sc;
    W.sc = sc;
    setFxScene(sc);
    const [sx, sy] = map.spawn;
    const pl = new Shark(sx, sy);
    W.pl = pl;
    sc.main.add(pl);
    sc.focus.x = sx; sc.focus.y = sy;
    this.script = scr;
    return scr;
  }

  private enterScript(stage: number, boss: boolean, reuse = false) {
    const scr = reuse && this.sc ? (this.script = makeScript(stage)) : this.build(stage);
    RUN.r.stage = stage;
    RUN.r.hp = hpMax(); RUN.r.stam = stamMax();
    this.snap = snapshot(RUN.r);
    this.stageT = 0;
    scr.enter(this, boss);
    audio.setAmbience('underwater');
    audio.setMusic(scr.music ?? 'wonder');
    if (stage > this.save.bestStage) { this.save.bestStage = stage; writeSave(this.save); }
    // the area's name floats in
    say(scr.title.toUpperCase(), [G.r.VW / 2, 70], { style: 'title', size: 'l', screen: true, life: 3.2, id: 'banner' });
    say(scr.sub, [G.r.VW / 2, 90], { style: 'whisper', size: 's', screen: true, life: 3.2, id: 'bannersub' });
  }

  /** switch to another script on the same map (the egg hatching into the nursery) */
  continueAs(stage: number) {
    const scr = makeScript(stage);
    this.script = scr;
    RUN.r.stage = stage;
    RUN.r.hp = hpMax(); RUN.r.stam = stamMax();
    this.snap = snapshot(RUN.r);
    this.stageT = 0;
    const pl = new Shark(W.pl.x, W.pl.y);
    pl.vx = W.pl.vx; pl.vy = W.pl.vy; pl.facing = W.pl.facing;
    this.sc!.main.remove(W.pl);
    W.pl = pl;
    this.sc!.main.add(pl);
    scr.enter(this, false);
    audio.setMusic(scr.music ?? 'wonder');
    say(scr.title.toUpperCase(), [G.r.VW / 2, 70], { style: 'title', size: 'l', screen: true, life: 3, id: 'banner' });
    say(scr.sub, [G.r.VW / 2, 90], { style: 'whisper', screen: true, life: 3, id: 'bannersub' });
  }

  /** the stage is done: on to the next life stage */
  next() {
    if (this.pending || this.fadeDir > 0) return;
    const st = RUN.r.stage;
    if (st >= 7) { this.toEnding(); return; }
    this.goStage(st + 1);
  }

  toEnding(won = true) {
    this.mode = 'ending';
    this.ending = new Ending(this, won);
    this.save.lives++;
    const R = RUN.r;
    const b = this.save.best;
    if (!b || R.level > b.level) this.save.best = { time: R.time, eaten: R.eaten, level: R.level };
    this.save.heir = R.eggs > 0 ? 1 : 0;
    writeSave(this.save);
  }

  restartStage() {
    this.death = null;
    this.pause = null;
    this.paused = false;
    const st = this.snap.stage;
    RUN.r = snapshot(this.snap);
    RUN.r.deaths++;
    this.mode = 'play';
    this.pending = { stage: st, boss: false };
    this.fadeDir = 1;
  }

  toTitle() {
    this.death = null; this.pause = null; this.paused = false; this.ending = null;
    this.tree.close();
    this.showTitle();
  }

  // ---------------------------------------------------------------- per frame
  update(dt: number, rdt: number) {
    const inp = G.input;
    // the fade between stages
    if (this.fadeDir !== 0) {
      this.fadeT = clamp(this.fadeT + this.fadeDir * rdt * 2.2);
      G.r.post.fade = this.fadeT;
      G.r.post.fadeColor = [0.01, 0.03, 0.04];
      if (this.fadeDir > 0 && this.fadeT >= 1 && this.pending) {
        const p = this.pending; this.pending = null;
        this.mode = 'play';
        this.enterScript(p.stage, p.boss);
        this.fadeDir = -1;
      } else if (this.fadeDir < 0 && this.fadeT <= 0) this.fadeDir = 0;
    }
    if (this.mode === 'title') { this.title?.update(rdt); this.sc?.update(dt); this.idleFocus(); return; }
    if (this.mode === 'ending') { this.ending?.update(dt, rdt); return; }
    const sc = this.sc;
    if (!sc) return;
    // the skill tree and the pause words own the input
    if (this.tree.isOpen) { this.tree.update(rdt); this.paused = true; G.modal = true; return; }
    if (this.pause) { this.pause.update(rdt); this.paused = true; G.modal = true; return; }
    if (this.death) { this.death.update(rdt); sc.update(dt * 0.3); return; }
    this.paused = false; G.modal = false;
    if (this.mode === 'play') {
      if ((inp.keyHit('Tab') || inp.keyHit('KeyT')) && this.script?.hud !== false) { this.tree.open(); sfx('bookOpen', 0.5); return; }
      if (inp.keyHit('Escape') || inp.keyHit('KeyP')) { this.pause = new PauseMenu(this); sfx('uiOpen', 0.5); return; }
    }
    const R = RUN.r;
    if (this.mode === 'play') {
      R.time += dt;
      this.stageT += dt;
      sc.st.foliage.begin();
      this.script?.update(dt, this);
      sc.update(dt);
      sc.st.foliage.end();
      if (W.pulse > 0) W.pulse -= dt;
      if (R.hp <= 0 && !R.god) { this.mode = 'dying'; this.dyingT = 0; W.pl.locked = true; sfx('roar', 0.4, 0.5); }
    } else if (this.mode === 'dying') {
      this.dyingT += dt;
      W.pl.vy += 10 * dt; W.pl.vx *= 0.98;
      sc.dark = Math.min(0.7, this.dyingT * 0.3);
      sc.update(dt * 0.4);
      if (this.dyingT > 2.2) { this.mode = 'dead'; this.death = new DeathScreen(this); }
    }
  }

  private idleFocus() {
    const sc = this.sc;
    if (!sc) return;
    sc.focus.vx = 0; sc.focus.vy = 0;
  }

  render(r: Renderer, dt: number) {
    if (this.mode === 'ending' && this.ending) { this.ending.render(r, dt); return; }
    this.sc?.render(r, dt);
  }

  ui(rdt: number) {
    if (this.mode === 'ending') { this.ending?.ui(rdt); drawLines(rdt); return; }
    if (this.mode === 'title') { this.title?.ui(rdt); drawLines(rdt); return; }
    const scr = this.script;
    const showHud = scr?.hud !== false && this.mode !== 'dead';
    if (showHud && !this.tree.isOpen) {
      const b = scr?.boss();
      drawHud(rdt, { boss: b && !b.defeated ? { name: b.name, frac: b.frac(), sub: b.sub } : null });
      drawEdgeMarks();
      // the objective, top right, in the menu font
      if (scr?.goal) {
        const t = text(scr.goal, { font: 'bold', color: '#e8f0dc', outline: '#04080a' });
        blit(t, G.r.VW - t.w - 8, 8 + Math.round(Math.sin(G.time * 1.6)));
      }
    }
    if (!this.tree.isOpen && !this.pause) scr?.ui?.(rdt, this);
    if (!this.tree.isOpen && !this.pause && !this.death) drawLines(this.paused ? 0 : rdt);
    if (this.tree.isOpen) this.tree.ui(rdt);
    this.pause?.ui(rdt);
    this.death?.ui(rdt);
    void big;
    void STAGES;
  }
}
