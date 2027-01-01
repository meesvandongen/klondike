// The climb: nine duels straight up the mountain, three to a region, the third
// against its boss. After each win you pick one of three cards.
import { charms, foes } from "./content";
import { newDuel, type Duel, type Loadout } from "./duel";
import { starterBag } from "./tiles";
import { hash, sample, type Rng } from "./rng";
import type { Lang } from "./words";

export type Difficulty = "easy" | "medium" | "hard";

/** Duels in each region; the last one is the boss. */
export const STEPS = 3;
export const REGIONS = 3;
export const HINTS = 3;

export interface Run extends Loadout {
  rng: Rng;
  lang: Lang;
  difficulty: Difficulty;
  daily: string;
  region: number;
  /** 0 to STEPS - 1 within the region. */
  step: number;
  /** Which foes wait on the way, per region. */
  route: number[][];
  hints: number;
  words: number;
  bestWord: string;
  bestPoints: number;
  duels: number;
}

export type Gift = { kind: "charm"; id: string } | { kind: "cocoa" };

export interface Reward {
  gifts: Gift[];
}

const BOSS = 4;

export function newRun(options: {
  seed: number;
  lang: Lang;
  difficulty: Difficulty;
  daily?: string;
}): Run {
  const { lang, difficulty, daily = "" } = options;
  const rng = { seed: daily ? hash("lettertop " + daily + " " + lang) : options.seed >>> 0 };
  const maxWarmth = difficulty === "easy" ? 130 : difficulty === "hard" ? 85 : 100;
  return {
    rng,
    lang,
    difficulty,
    daily,
    region: 0,
    step: 0,
    // Two different regulars, then the boss.
    route: foes.map(() => [...sample(rng, [0, 1, 2, 3], STEPS - 1), BOSS]),
    charms: [],
    hints: HINTS,
    warmth: maxWarmth,
    maxWarmth,
    bag: starterBag(lang),
    words: 0,
    bestWord: "",
    bestPoints: 0,
    duels: 0,
  };
}

export const isBoss = (run: Run) => run.step === STEPS - 1;
/** 1 to 9, for showing progress. */
export const stageOf = (run: Run) => run.region * STEPS + run.step + 1;

export function foeFor(run: Run): Duel["foe"] {
  const { region, step, difficulty } = run;
  const level = difficulty === "easy" ? -1 : difficulty === "hard" ? 1 : 0;
  const health = Math.round(
    [
      [50, 65, 85],
      [70, 85, 110],
      [90, 110, 150],
    ][region][step] *
      (1 + level * 0.1),
  );
  const boss = isBoss(run) ? 1 : 0;
  const sharpness = [0.2, 0.35, 0.5][region] + boss * 0.08 + level * 0.12;
  return {
    region,
    index: run.route[region][step],
    hp: health,
    maxHp: health,
    power: ([0.46, 0.53, 0.62][region] + boss * 0.03) * [0.78, 1, 1.07][level + 1],
    skill: {
      sharpness: Math.max(0.05, Math.min(1, sharpness)),
      reach: Math.max(4, Math.min(11, [5, 6, 7][region] + boss + level)),
      plain: region + level < 2,
    },
  };
}

export function startDuel(run: Run): Duel {
  return newDuel({ mode: "combat", lang: run.lang, foe: foeFor(run), rng: run.rng, loadout: run });
}

export const cocoaAmount = (run: Run) =>
  Math.round(run.maxWarmth * (run.difficulty === "easy" ? 0.5 : 0.35));

export function offerCharms(run: Run, count: number): string[] {
  const pool = charms.filter((c) => !run.charms.includes(c.id));
  return sample(run.rng, pool, count).map((c) => c.id);
}

/** Two charms and a cup of cocoa; a third charm when you are warm enough. */
export function winDuel(run: Run): Reward {
  run.duels++;
  // Beating a boss warms you right through.
  if (isBoss(run)) run.warmth = run.maxWarmth;
  const cold = run.warmth < run.maxWarmth;
  const gifts: Gift[] = offerCharms(run, cold ? 2 : 3).map((id) => ({ kind: "charm", id }));
  if (cold) gifts.push({ kind: "cocoa" });
  return { gifts };
}

export function takeGift(run: Run, gift: Gift) {
  if (gift.kind === "cocoa")
    run.warmth = Math.min(run.maxWarmth, run.warmth + cocoaAmount(run));
  else if (!run.charms.includes(gift.id)) run.charms.push(gift.id);
}

/** One step up. Returns true when that step reaches a new region. */
export function advance(run: Run): boolean {
  if (++run.step < STEPS) return false;
  run.step = 0;
  run.region++;
  run.hints = HINTS;
  return true;
}
