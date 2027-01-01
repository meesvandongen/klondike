// The climb: three regions of branching paths, each ending at a boss.
import { charm, charms, enchantIds, events, foes, supplies, type Choice } from "./content";
import { newDuel, has, type Duel, type Loadout } from "./duel";
import { starterBag, valueOf, type Enchant, type Tile } from "./tiles";
import { hash, int, next, pick, sample, shuffle, type Rng } from "./rng";
import type { Lang } from "./words";

export type Difficulty = "easy" | "medium" | "hard";
export type NodeKind = "duel" | "elite" | "camp" | "shop" | "event" | "boss";

export interface MapNode {
  kind: NodeKind;
  /** Nodes on the next floor this one leads to. */
  to: number[];
}

export const FLOORS = 6;
export const MAX_SUPPLIES = 3;
export const MAX_CHARMS = 8;
export const MAX_ASCENT = 5;

export interface Run extends Loadout {
  rng: Rng;
  lang: Lang;
  difficulty: Difficulty;
  /** How many times harder, unlocked by reaching the top. */
  ascent: number;
  daily: string;
  region: number;
  /** -1 before the first step of a region. */
  floor: number;
  at: number;
  /** floors → nodes */
  map: MapNode[][];
  supplies: string[];
  nextId: number;
  seen: string[];
  words: number;
  bestWord: string;
  bestPoints: number;
  duels: number;
}

export interface TileOffer {
  tile: Tile;
  price: number;
}

export interface Gift {
  kind: "tile" | "enchant" | "charm" | "supply";
  id?: string;
  tile?: Tile;
}

export interface Reward {
  coins: number;
  gifts: Gift[];
}

export interface Shop {
  charms: { id: string; sold: boolean }[];
  tiles: (TileOffer & { sold: boolean })[];
  supplies: { id: string; sold: boolean }[];
  removed: boolean;
  /** Bag tiles that may be removed, chosen when asked. */
  picks: number[];
}

export interface Camp {
  /** Bag tiles that can be honed, with what they would become. */
  forge: { id: number; enchant: Enchant }[];
}

function makeMap(rng: Rng): MapNode[][] {
  const map: MapNode[][] = [];
  for (let floor = 0; floor < FLOORS; floor++) {
    const width = floor === FLOORS - 1 ? 1 : floor === 0 ? 2 : 2 + int(rng, 2);
    map.push(
      Array.from({ length: width }, () => ({
        kind: (floor === FLOORS - 1 ? "boss" : "duel") as NodeKind,
        to: [],
      })),
    );
  }
  // Floors: duel, mixed, mixed, mixed, rest stop, boss.
  const middle: NodeKind[] = ["duel", "duel", "event", "shop", "elite", "event", "duel", "camp"];
  const bag = shuffle(rng, [...middle, ...middle]);
  for (let floor = 1; floor < FLOORS - 2; floor++)
    for (const node of map[floor]) {
      node.kind = bag.pop()!;
      if (floor === 1 && node.kind === "elite") node.kind = "duel";
    }
  map[FLOORS - 2].forEach((node, i) => (node.kind = i ? (i === 1 ? "shop" : "duel") : "camp"));
  // Make sure every region offers an elite and a shop somewhere.
  map[2][0].kind = "elite";
  map[3][map[3].length - 1].kind = "shop";
  for (let floor = 0; floor < FLOORS - 1; floor++) {
    const from = map[floor];
    const to = map[floor + 1];
    // Paths never cross: each node leads to its nearest neighbours above.
    from.forEach((node, i) => {
      const x = from.length > 1 ? (i * (to.length - 1)) / (from.length - 1) : (to.length - 1) / 2;
      node.to = [...new Set([Math.floor(x), Math.ceil(x)])];
    });
    to.forEach((_, j) => {
      if (from.some((n) => n.to.includes(j))) return;
      const i = Math.round((j * (from.length - 1)) / Math.max(1, to.length - 1));
      from[i].to = [...from[i].to, j].sort((a, b) => a - b);
    });
  }
  return map;
}

export function newRun(options: {
  seed: number;
  lang: Lang;
  difficulty: Difficulty;
  ascent?: number;
  daily?: string;
}): Run {
  const { lang, difficulty, ascent = 0, daily = "" } = options;
  const rng = { seed: daily ? hash("lettertop " + daily + " " + lang) : options.seed >>> 0 };
  const bag = starterBag(lang);
  const maxWarmth = difficulty === "easy" ? 120 : difficulty === "hard" ? 85 : 100;
  return {
    rng,
    lang,
    difficulty,
    ascent,
    daily,
    region: 0,
    floor: -1,
    at: 0,
    map: makeMap(rng),
    charms: [],
    supplies: ["insight"],
    coins: 20,
    warmth: maxWarmth,
    maxWarmth,
    bag,
    nextId: bag.length + 1,
    seen: [],
    words: 0,
    bestWord: "",
    bestPoints: 0,
    duels: 0,
  };
}

/** Nodes the climber may walk to next. */
export function choices(run: Run): number[] {
  if (run.floor < 0) return run.map[0].map((_, i) => i);
  return run.map[run.floor]?.[run.at]?.to ?? [];
}

export function travel(run: Run, index: number): NodeKind | undefined {
  if (!choices(run).includes(index)) return;
  run.floor++;
  run.at = index;
  return run.map[run.floor][index].kind;
}

export function foeFor(run: Run, kind: "duel" | "elite" | "boss"): Duel["foe"] {
  const { region, difficulty, ascent, floor, rng } = run;
  const index = kind === "boss" ? 4 : kind === "elite" ? 3 : int(rng, 3);
  const level = difficulty === "easy" ? -1 : difficulty === "hard" ? 1 : 0;
  const rank = kind === "boss" ? 2 : kind === "elite" ? 1 : 0;
  const hp = [
    [55, 75, 95],
    [78, 105, 140],
    [110, 145, 200],
  ][region][rank];
  const health = Math.round(
    hp * (1 + Math.max(0, floor) * 0.04) * (1 + level * 0.1) * (1 + ascent * 0.1),
  );
  const sharpness = [0.22, 0.4, 0.6][region] + rank * 0.07 + level * 0.12 + ascent * 0.03;
  return {
    region,
    index,
    hp: health,
    maxHp: health,
    power:
      ([0.4, 0.46, 0.52][region] + rank * 0.03) * (1 + level * 0.14) * (1 + ascent * 0.07),
    skill: {
      sharpness: Math.max(0.05, Math.min(1, sharpness)),
      reach: Math.max(4, Math.min(11, [5, 7, 8][region] + rank + level)),
      plain: region + level < 2,
    },
  };
}

export function startDuel(run: Run, kind: "duel" | "elite" | "boss"): Duel {
  return newDuel({
    mode: "combat",
    lang: run.lang,
    foe: foeFor(run, kind),
    rng: run.rng,
    loadout: run,
  });
}

const letters = "AEIOUNRSTLDGMBPKHVWFCZJYXQ";

function specialTile(run: Run, enchant: Enchant = pick(run.rng, enchantIds)): Tile {
  // Common letters turn up more often than awkward ones.
  const at = Math.floor(next(run.rng) ** 1.5 * letters.length);
  let letter = letters[at];
  if (run.lang === "nl" && letter === "Q") letter = "IJ"[int(run.rng, 2)];
  return { id: run.nextId++, letter, enchant };
}

export function offerCharms(run: Run, count: number, rareOnly = false): string[] {
  let pool = charms.filter((c) => !run.charms.includes(c.id) && (!rareOnly || c.rare));
  if (pool.length < count) pool = charms.filter((c) => !run.charms.includes(c.id));
  return sample(run.rng, pool, count).map((c) => c.id);
}

export function addTile(run: Run, tile: Tile) {
  run.bag.push({ ...tile });
}

export function addCharm(run: Run, id: string) {
  if (run.charms.includes(id) || run.charms.length >= MAX_CHARMS) return false;
  run.charms.push(id);
  return true;
}

export function addSupply(run: Run, id: string) {
  if (run.supplies.length >= MAX_SUPPLIES) return false;
  run.supplies.push(id);
  return true;
}

export function enchantTile(run: Run, id: number, enchant: Enchant) {
  const tile = run.bag.find((t) => t.id === id);
  if (tile) tile.enchant = enchant;
}

export function removeTile(run: Run, id: number) {
  // A bag must always fill a rack.
  if (run.bag.length <= 20) return false;
  run.bag = run.bag.filter((t) => t.id !== id);
  return true;
}

const plainTiles = (run: Run) => run.bag.filter((t) => !t.enchant && t.letter !== "?");

export function heal(run: Run, amount: number) {
  run.warmth = Math.max(1, Math.min(run.maxWarmth, run.warmth + amount));
}

export function winDuel(run: Run, kind: "duel" | "elite" | "boss"): Reward {
  run.duels++;
  if (has(run, "thermos")) heal(run, 12);
  const coins =
    (kind === "boss" ? 45 : kind === "elite" ? 30 : 16) + run.region * 4 + int(run.rng, 7);
  run.coins += coins;
  let gifts: Gift[];
  const full = run.charms.length >= MAX_CHARMS;
  if (kind !== "duel" && !full) {
    gifts = offerCharms(run, 3, kind === "boss").map((id) => ({ kind: "charm", id }));
  } else {
    const plain = pick(run.rng, plainTiles(run));
    gifts = [
      { kind: "tile", tile: specialTile(run) },
      plain
        ? { kind: "enchant", tile: { ...plain, enchant: pick(run.rng, enchantIds) } }
        : { kind: "tile", tile: specialTile(run) },
      run.supplies.length < MAX_SUPPLIES
        ? { kind: "supply", id: pick(run.rng, supplies).id }
        : { kind: "tile", tile: specialTile(run) },
    ];
  }
  if (kind === "boss") heal(run, Math.round(run.maxWarmth * 0.5));
  return { coins, gifts };
}

export function takeGift(run: Run, gift: Gift) {
  if (gift.kind === "charm") addCharm(run, gift.id!);
  if (gift.kind === "supply") addSupply(run, gift.id!);
  if (gift.kind === "tile") addTile(run, gift.tile!);
  if (gift.kind === "enchant") enchantTile(run, gift.tile!.id, gift.tile!.enchant!);
}

/** After a boss: the next region, or the summit. */
export function advanceRegion(run: Run): boolean {
  if (run.region >= foes.length - 1) return false;
  run.region++;
  run.floor = -1;
  run.at = 0;
  run.map = makeMap(run.rng);
  return true;
}

export function openShop(run: Run): Shop {
  return {
    charms: offerCharms(run, 3).map((id) => ({ id, sold: false })),
    tiles: Array.from({ length: 3 }, () => {
      const tile = specialTile(run);
      return { tile, price: tile.enchant === "echo" ? 30 : 18 + int(run.rng, 7), sold: false };
    }),
    supplies: sample(run.rng, supplies, 2).map((s) => ({ id: s.id, sold: false })),
    removed: false,
    picks: [],
  };
}

export const REMOVE_PRICE = 20;

export function buy(run: Run, shop: Shop, kind: "charms" | "tiles" | "supplies", index: number) {
  if (kind === "tiles") {
    const offer = shop.tiles[index];
    if (!offer || offer.sold || run.coins < offer.price) return false;
    addTile(run, offer.tile);
    run.coins -= offer.price;
    return (offer.sold = true);
  }
  const offer = shop[kind][index];
  if (!offer || offer.sold) return false;
  const price = kind === "charms" ? charm(offer.id).price : supplies.find((s) => s.id === offer.id)!.price;
  if (run.coins < price) return false;
  if (!(kind === "charms" ? addCharm(run, offer.id) : addSupply(run, offer.id))) return false;
  run.coins -= price;
  return (offer.sold = true);
}

/** A handful of bag tiles to choose one from, awkward letters first. */
export function offerRemoval(run: Run, count = 6): number[] {
  return shuffle(run.rng, plainTiles(run))
    .sort((a, b) => valueOf(run.lang, b.letter) - valueOf(run.lang, a.letter))
    .slice(0, count)
    .map((t) => t.id);
}

export function openCamp(run: Run): Camp {
  return {
    forge: sample(run.rng, plainTiles(run), 4).map((t) => ({
      id: t.id,
      enchant: pick(run.rng, enchantIds),
    })),
  };
}

export const restAmount = (run: Run) => Math.round(run.maxWarmth * 0.35);

export function pickEvent(run: Run): string {
  let pool = events.filter((e) => !run.seen.includes(e.id));
  if (!pool.length) pool = events;
  const event = pick(run.rng, pool);
  run.seen.push(event.id);
  return event.id;
}

export function canChoose(run: Run, choice: Choice) {
  if (choice.cost && run.coins < choice.cost) return false;
  if (choice.gain === "charm" && run.charms.length >= MAX_CHARMS) return false;
  if (choice.gain === "supply" && run.supplies.length >= MAX_SUPPLIES) return false;
  return true;
}

/** Apply an event choice and report what came of a gamble or a gift. */
export function resolve(run: Run, choice: Choice): { coins?: number; warmth?: number; id?: string } {
  const out: { coins?: number; warmth?: number; id?: string } = {};
  if (!canChoose(run, choice)) return out;
  run.coins -= choice.cost ?? 0;
  run.coins += choice.coins ?? 0;
  run.maxWarmth += choice.maxWarmth ?? 0;
  // Events can hurt, but never end a climb.
  if (choice.warmth) heal(run, choice.warmth);
  if (choice.gain === "charm") addCharm(run, (out.id = offerCharms(run, 1)[0]));
  if (choice.gain === "supply") addSupply(run, (out.id = pick(run.rng, supplies).id));
  if (choice.gain === "sharp" || choice.gain === "echo") addTile(run, specialTile(run, choice.gain));
  if (choice.remove) {
    const id = offerRemoval(run, 1)[0];
    removeTile(run, id);
  }
  if (choice.gamble) {
    if (next(run.rng) < 0.6) run.coins += out.coins = 40;
    else heal(run, (out.warmth = -14));
  }
  return out;
}
