// The climb: twelve duels up the mountain, four to a region, the fourth against
// its boss. Before each duel you pick a path: a gentle one, or a steep one with
// a tougher foe and a better reward. After a win you pick one of three cards.
import type { Moment } from "./conditions";
import { charms, enchantIds, foes } from "./content";
import { newDuel, type Duel, type Loadout } from "./duel";
import { starterBag, type Enchant, type Tile } from "./tiles";
import { hash, next, sample, shuffle, type Rng } from "./rng";
import type { Lang } from "./words";

export type Difficulty = "easy" | "medium" | "hard";

/** Duels in each region; the last one is the boss. */
export const STEPS = 4;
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
  /** The paths open from here; one alone before a boss. */
  routes: Route[];
  chosen: number;
  /** The rewards on offer at each step: two where the way forks, else one. */
  plan: RewardKind[][];
  /** The paths walked so far in this region. */
  taken: Route[];
  hints: number;
  words: number;
  bestWord: string;
  bestPoints: number;
  duels: number;
  /** The climb's latest moments. */
  events?: Moment[];
}

/** What winning a path brings. "charm" only lives on in older saves. */
export type RewardKind = "charm" | "workshop" | "strong" | "tiles" | "rich";

export interface Route {
  foe: number;
  steep: boolean;
  reward: RewardKind;
  /** Fought on a board with its squares shuffled about. */
  wild?: boolean;
}

/** Ways to change your bag; each asks which tile. */
export type Work = "remove" | "double" | "keep";

export type Gift =
  | { kind: "charm"; id: string }
  | { kind: "tile"; enchant: Enchant; letters: string[] }
  | { kind: Work }
  | { kind: "cocoa" };

export interface Reward {
  gifts: Gift[];
  /** Magic tiles still to choose, when a path gives more than one. */
  picks?: number;
  /** The amulet you set out with, before any duel. */
  start?: boolean;
  /** Tiles thrown out at the workbench so far. */
  removed?: number;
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
  const run: Run = {
    rng,
    lang,
    difficulty,
    daily,
    region: 0,
    step: 0,
    routes: [],
    chosen: 0,
    plan: [],
    taken: [],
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
  planRegion(run);
  openRoutes(run);
  return run;
}

/**
 * Decide every reward of a region up front, so the whole way can be seen: a
 * fork, then a stop where everyone gets magic, then a fork again. The gentle
 * way of a fork gives a magic tile or the workbench, the steep one two magic
 * tiles. Amulets come from bosses only.
 */
export function planRegion(run: Run) {
  run.taken = [];
  const gentle = sample(run.rng, ["tiles", "workshop"] as const, 2);
  run.plan = [[gentle[0], "rich"], ["tiles"], [gentle[1], "rich"]];
}

/** Lay out the ways on from here. */
function openRoutes(run: Run) {
  run.chosen = 0;
  if (isBoss(run)) {
    run.routes = [{ foe: BOSS, steep: false, reward: "strong" }];
    return;
  }
  const met = run.taken.map((route) => route.foe);
  const foes = sample(run.rng, [0, 1, 2, 3].filter((i) => !met.includes(i)), 2);
  // Now and then, once you know the usual board, it is a different one.
  run.routes = run.plan[run.step].map((reward, side) => ({
    foe: foes[side],
    steep: side > 0,
    reward,
    wild: run.duels > 0 && next(run.rng) < WILD,
  }));
}

const WILD = 0.25;

/** On a steep path and against a boss, your opponent has the first word. */
export const foeOpens = (run: Run, route: Route) => route.steep || isBoss(run);

export const isBoss = (run: Run) => run.step === STEPS - 1;
/** 1 to 9, for showing progress. */
export const stageOf = (run: Run) => run.region * STEPS + run.step + 1;

/** Past the summit the climb goes on without end. */
export const beyond = (run: Run) => Math.max(0, run.region - REGIONS + 1);
/** Which landscape and foes: past the summit, those above the clouds. */
export const themeOf = (run: Run) =>
  run.region < REGIONS ? run.region : REGIONS + ((run.region - REGIONS) % LANDS);
/** The lands past the summit, each with its own faces and squares. */
export const LANDS = 3;
/** What each stretch past the summit adds to a foe's health and attacks. */
const HIGHER = { health: 0.15, power: 0.07 };

/** Extra health by region, making up for what your rewards add by then. */
const STURDY = [1, 0.92, 0.84];
/** How much more a foe on a steep path can take; it also has the first word. */
const STEEP = { health: 1.2, power: 1 };

export function foeFor(run: Run, route = run.routes[run.chosen]): Duel["foe"] {
  const { step, difficulty } = run;
  // Beyond the summit the foes think no harder: they only last and hit longer.
  const region = Math.min(run.region, REGIONS - 1);
  const higher = beyond(run);
  const steep = route.steep ? 1 : 0;
  const level = difficulty === "easy" ? -1 : difficulty === "hard" ? 1 : 0;
  const health = Math.round(
    [
      [45, 55, 65, 70],
      [70, 78, 88, 95],
      [102, 115, 128, 148],
    ][region][step] *
      STURDY[region] *
      (1 + level * 0.1) *
      (1 + higher * HIGHER.health) *
      (steep ? STEEP.health : 1),
  );
  const boss = isBoss(run) ? 1 : 0;
  const sharpness = [0.2, 0.35, 0.5][region] + boss * 0.08 + level * 0.12 + steep * 0.08;
  return {
    region: themeOf(run),
    index: route.foe,
    hp: health,
    maxHp: health,
    power:
      [0.29, 0.3, 0.43][region] *
      [0.74, 1, 1.05][level + 1] *
      (1 + higher * HIGHER.power) *
      (steep ? STEEP.power : 1),
    skill: {
      style: foes[themeOf(run)][route.foe].style,
      sharpness: Math.max(0.05, Math.min(1, sharpness)),
      reach: Math.max(4, Math.min(11, [5, 6, 7][region] + boss + level)),
    },
  };
}

// Points a foe's word is worth before its power, by region (measured by
// scripts/balance.ts), so a path can say roughly what it will cost.
const TYPICAL = [13.5, 17, 16, 16, 16, 16];
export const attackOf = (foe: Duel["foe"]) => Math.round(foe.power * TYPICAL[foe.region]);

export function startDuel(run: Run, choice = 0): Duel {
  run.chosen = choice;
  const wild = run.routes[choice].wild;
  const duel = newDuel({ mode: "combat", lang: run.lang, foe: foeFor(run), rng: run.rng, loadout: run, wild });
  if (foeOpens(run, run.routes[choice])) duel.toMove = 1;
  return duel;
}

export const cocoaAmount = (run: Run) =>
  Math.round(run.maxWarmth * (run.difficulty === "easy" ? 0.5 : 0.35));

/** How often each tier turns up, on the way and from a boss. */
const ODDS = { way: [0, 6, 3, 1], boss: [0, 0, 3, 2] };
/** What clothes add to your warmth. */
const WARMER: Record<string, number> = { scarf: 15, coat: 30 };
/** Warmth a Thermos pours after each duel. */
const THERMOS = 5;

export function offerCharms(run: Run, count: number, odds: number[] = ODDS.way): string[] {
  let pool = charms.filter((c) => !run.charms.includes(c.id) && odds[c.tier]);
  // Once a boss has nothing special left, anything will do.
  if (pool.length < count) pool = charms.filter((c) => !run.charms.includes(c.id));
  const picked: string[] = [];
  while (picked.length < count && pool.length) {
    const weight = (c: (typeof pool)[number]) => odds[c.tier] || 1;
    let roll = next(run.rng) * pool.reduce((n, c) => n + weight(c), 0);
    const found = pool.find((c) => (roll -= weight(c)) < 0) ?? pool[pool.length - 1];
    picked.push(found.id);
    pool = pool.filter((c) => c !== found);
  }
  return picked;
}

/** How many letters each kind of magic lets you choose from. */
const LETTERS = 5;

/** Letters of your plain tiles, the ones you carry most coming up most often. */
export function offerLetters(run: Run): string[] {
  const plain = run.bag.filter((t) => !t.enchant && t.letter !== "?").map((t) => t.letter);
  return [...new Set(shuffle(run.rng, plain))].slice(0, LETTERS).sort();
}

export const offerTiles = (run: Run): Gift[] =>
  sample(run.rng, enchantIds, 3).map((enchant) => ({ kind: "tile", enchant, letters: offerLetters(run) }));

/** Three cards of the path's kind, and cocoa besides when you are cold. */
export function winDuel(run: Run): Reward {
  const route = run.routes[run.chosen];
  run.events = isBoss(run) ? ["bossBeaten"] : [];
  run.duels++;
  if (route.foe !== BOSS) run.taken.push(route);
  if (run.charms.includes("thermos")) run.warmth = Math.min(run.maxWarmth, run.warmth + THERMOS);
  // Beating a boss warms you right through.
  if (isBoss(run)) run.warmth = run.maxWarmth;
  const charmGifts = (odds: number[]): Gift[] => offerCharms(run, 3, odds).map((id) => ({ kind: "charm", id }));
  let gifts: Gift[] =
    route.reward === "workshop"
      ? [{ kind: "remove" }, { kind: "double" }, { kind: "keep" }]
      : route.reward === "tiles" || route.reward === "rich"
        ? offerTiles(run)
        : charmGifts(route.reward === "strong" ? ODDS.boss : ODDS.way);
  // High enough up, you may own every charm there is.
  if (!gifts.length) gifts = offerTiles(run);
  if (run.warmth < run.maxWarmth) gifts.push({ kind: "cocoa" });
  return route.reward === "rich" ? { gifts, picks: 2 } : { gifts };
}

/** The fewest tiles a bag may be cut down to, and the most you may keep. */
export const REMOVALS = 3;
export const SMALLEST_BAG = 30;
export const MOST_KEPT = 3;

const nextId = (bag: Tile[]) => Math.max(0, ...bag.map((t) => t.id)) + 1;

/** Whether the workshop can do this to this tile. */
export function canWork(run: Run, work: Work, tile: Tile) {
  if (work === "remove") return run.bag.length > SMALLEST_BAG;
  if (work === "keep") return !tile.keep && run.bag.filter((t) => t.keep).length < MOST_KEPT;
  return true;
}

/** Take a reward. The workshop needs a tile, magic tiles need a letter. */
export function takeGift(run: Run, gift: Gift, choice?: number | string) {
  if (gift.kind === "cocoa") {
    run.warmth = Math.min(run.maxWarmth, run.warmth + cocoaAmount(run));
  } else if (gift.kind === "charm") {
    if (run.charms.includes(gift.id)) return true;
    run.charms.push(gift.id);
    (run.events ??= []).push("amuletGained");
    if (gift.id === "compass") run.hints++;
    // Warmer clothes: more room, and warm straight away.
    const extra = WARMER[gift.id] ?? 0;
    run.maxWarmth += extra;
    run.warmth += extra;
  } else if (gift.kind === "tile") {
    if (typeof choice !== "string" || !gift.letters.includes(choice)) return false;
    // The magic goes onto a tile you already have, a kept one for choice.
    const plain = run.bag.filter((t) => t.letter === choice && !t.enchant);
    const tile = plain.find((t) => t.keep) ?? plain[0];
    if (!tile) return false;
    tile.enchant = gift.enchant;
  } else {
    const tile = run.bag.find((t) => t.id === choice);
    if (!tile || !canWork(run, gift.kind, tile)) return false;
    if (gift.kind !== "keep") (run.events ??= []).push(gift.kind === "remove" ? "removed" : "added");
    if (gift.kind === "remove") run.bag = run.bag.filter((t) => t !== tile);
    else if (gift.kind === "double") run.bag.push({ ...tile, keep: false, id: nextId(run.bag) });
    else tile.keep = true;
  }
  return true;
}

/** One step up. Returns true when that step reaches a new region. */
export function advance(run: Run): boolean {
  const higher = ++run.step >= STEPS;
  if (higher) {
    run.step = 0;
    run.region++;
    run.hints = HINTS + (run.charms.includes("compass") ? 1 : 0);
  }
  if (higher) {
    planRegion(run);
    (run.events ??= []).push("newRegion");
  }
  openRoutes(run);
  return higher;
}
