// Mangō: the skill tree's data (three branches of six) and the run's state: level, XP, the points to
// spend, the size and the body's gauges. Each level gives a point; each skill needs the one below it.

export type Branch = 'jaws' | 'fins' | 'senses';
export interface Skill { id: string; branch: Branch; tier: number; name: string; key?: string; text: string; cost: number }

export const SKILLS: Skill[] = [
  { id: 'bite', branch: 'jaws', tier: 0, name: 'Bite Power', text: 'Bites hit half again as hard.', cost: 1 },
  { id: 'frenzy', branch: 'jaws', tier: 1, name: 'Frenzy', text: 'Three bites in quick succession send you into a frenzy: faster, harder, for a few seconds.', cost: 1 },
  { id: 'serrated', branch: 'jaws', tier: 2, name: 'Serrated Teeth', text: 'Bites leave a bleeding wound that keeps hurting.', cost: 1 },
  { id: 'roll', branch: 'jaws', tier: 3, name: 'Death Roll', key: 'hold BITE', text: 'Hold bite on something big to grip and spin, tearing at it.', cost: 2 },
  { id: 'crush', branch: 'jaws', tier: 4, name: 'Bone Crush', text: 'Bites crack shells and stagger the great snakes.', cost: 2 },
  { id: 'scent', branch: 'jaws', tier: 5, name: 'Blood Scent', text: 'Smell the wounded from afar; hunger drains slower.', cost: 2 },
  { id: 'dash', branch: 'fins', tier: 0, name: 'Dash', key: 'K / RMB', text: 'A burst of speed that slips through attacks.', cost: 1 },
  { id: 'turn', branch: 'fins', tier: 1, name: 'Burst Turn', text: 'Turn on a shell; quicker off the mark.', cost: 1 },
  { id: 'breach', branch: 'fins', tier: 2, name: 'Breach', text: 'Sprint up through the surface and leap; the dive back in slams anything below.', cost: 1 },
  { id: 'glide', branch: 'fins', tier: 3, name: 'Long Glide', text: 'Sprinting costs far less stamina.', cost: 2 },
  { id: 'silent', branch: 'fins', tier: 4, name: 'Silent Swim', text: 'Predators notice you at half the distance.', cost: 2 },
  { id: 'migrate', branch: 'fins', tier: 5, name: 'Migration', text: 'Half again the stamina, and it comes back faster.', cost: 2 },
  { id: 'pulse', branch: 'senses', tier: 0, name: 'Electro-sense', key: 'F', text: 'A pulse of the ampullae: see the hidden and the buried glow for a while.', cost: 1 },
  { id: 'lateral', branch: 'senses', tier: 1, name: 'Lateral Line', text: 'Feel threats off screen: marks at the edge of sight.', cost: 1 },
  { id: 'night', branch: 'senses', tier: 2, name: 'Night Eyes', text: 'See further in the dark.', cost: 1 },
  { id: 'dapple', branch: 'senses', tier: 3, name: 'Camouflage', text: 'Hold still and your dapple hides you anywhere.', cost: 2 },
  { id: 'fear', branch: 'senses', tier: 4, name: 'Fear Aura', text: 'Small prey freeze; hunters hesitate; the snakes telegraph longer.', cost: 2 },
  { id: 'cunning', branch: 'senses', tier: 5, name: "Old One's Cunning", text: 'Weak points show on the great snakes; a quarter more growth from every kill.', cost: 2 },
];
export const SKILL = Object.fromEntries(SKILLS.map(s => [s.id, s])) as Record<string, Skill>;

/** the life stages (indexed 1..7; 0 is unused): the shark's length and its body */
export const STAGES = [
  { name: 'Egg', len: 26, hp: 40, stam: 60, speed: 62, bite: 6 },
  { name: 'Egg', len: 26, hp: 40, stam: 60, speed: 62, bite: 6 },
  { name: 'Pup', len: 26, hp: 40, stam: 60, speed: 62, bite: 6 },
  { name: 'Juvenile', len: 34, hp: 70, stam: 80, speed: 80, bite: 10 },
  { name: 'Sub-adult', len: 48, hp: 100, stam: 100, speed: 96, bite: 15 },
  { name: 'Adult', len: 66, hp: 140, stam: 120, speed: 112, bite: 22 },
  { name: 'Mating', len: 66, hp: 140, stam: 120, speed: 112, bite: 22 },
  { name: 'Old', len: 70, hp: 150, stam: 90, speed: 96, bite: 26 },
];
/** the art stage (0 pup .. 4 old) for a life stage (1..7) */
export const artStage = (stage: number) => [0, 0, 0, 1, 2, 3, 3, 4][stage] ?? 0;

export interface Run {
  stage: number;
  level: number;
  xp: number;
  pts: number;
  skills: Set<string>;
  /** 0..1 toward the next life stage (from eating) */
  growth: number;
  hp: number;
  hunger: number;
  stam: number;
  eaten: number;
  kills: number;
  bosses: string[];
  time: number;
  deaths: number;
  eggs: number;
  heir: number;
  god: boolean;
}

export function newRun(heir = 0): Run {
  return {
    stage: 1, level: 1, xp: 0, pts: heir > 0 ? 1 : 0, skills: new Set(), growth: 0, hp: STAGES[1].hp, hunger: 80, stam: STAGES[1].stam,
    eaten: 0, kills: 0, bosses: [], time: 0, deaths: 0, eggs: 0, heir, god: false,
  };
}
export const RUN: { r: Run } = { r: newRun() };
export const has = (id: string) => RUN.r.skills.has(id);

/** XP for the next level */
export const xpNeed = (lv: number) => Math.round(30 + lv * 22 + lv * lv * 3);
export function canBuy(id: string) {
  const s = SKILL[id], r = RUN.r;
  if (r.skills.has(id) || r.pts < s.cost) return false;
  if (s.tier === 0) return true;
  const prev = SKILLS.find(q => q.branch === s.branch && q.tier === s.tier - 1)!;
  return r.skills.has(prev.id);
}
export function buy(id: string) {
  if (!canBuy(id)) return false;
  RUN.r.pts -= SKILL[id].cost;
  RUN.r.skills.add(id);
  return true;
}
/** the body's maxima for the current stage and skills */
export function hpMax() { const r = RUN.r; return Math.round(STAGES[r.stage].hp * (1 + r.heir * 0.1) + (r.level - 1) * 3); }
export function stamMax() { const r = RUN.r; return Math.round(STAGES[r.stage].stam * (has('migrate') ? 1.5 : 1)); }

/** a snapshot to restart a stage from after a death */
export function snapshot(r: Run): Run { return { ...r, skills: new Set(r.skills), bosses: [...r.bosses] }; }
