// The whole application as plain data plus the actions that change it. The
// views draw this; the saved profile is a copy of it.
import { CENTER, SIZE, type Placement } from "./board";
import { charm, events, foes, say, supply, type Text } from "./content";
import * as duels from "./duel";
import type { Duel, Preview } from "./duel";
import * as runs from "./run";
import type { Camp, Difficulty, Reward, Run, Shop } from "./run";
import { int, type Rng } from "./rng";
import type { Tile } from "./tiles";
import type { Dictionary, Lang } from "./words";

export type Screen =
  | "title"
  | "help"
  | "stats"
  | "collection"
  | "story"
  | "map"
  | "duel"
  | "reward"
  | "shop"
  | "camp"
  | "event"
  | "victory"
  | "defeat"
  | "result";

export interface Stats {
  climbs: number;
  summits: number;
  duels: number;
  classicGames: number;
  classicWins: number;
  bestWord: string;
  bestPoints: number;
  dailyFloor: number;
}

export interface Saved {
  version: 1;
  lang: Lang;
  difficulty: Difficulty;
  sound: boolean;
  /** Highest altitude unlocked, and the one chosen. */
  unlocked: number;
  ascent: number;
  stats: Stats;
  found: string[];
  run: Run | null;
  duel: Duel | null;
  kind: "duel" | "elite" | "boss";
  /** Where "continue" returns to. */
  stage: Screen;
  reward: Reward | null;
  shop: Shop | null;
  camp: Camp | null;
  event: { id: string; choice: number | null; outcome: string } | null;
}

export type Modal = "" | "menu" | "blank" | "abandon" | "remove" | "bag" | "overwrite";
export type Mode = "climb" | "daily" | "classic";
export type Sound =
  | "tap"
  | "place"
  | "word"
  | "big"
  | "hurt"
  | "error"
  | "win"
  | "lose"
  | "coin"
  | "ice";

export interface Effect {
  kind: "foeTiles" | "mine" | "hit" | "hurt" | "confetti" | "banner" | "info";
  start: number;
  duration: number;
  value?: string;
  cells?: number[];
}

export interface App {
  saved: Saved;
  screen: Screen;
  back: Screen;
  modal: Modal;
  page: number;
  /** Rack tile picked up, by id. */
  picked: number | null;
  /** Typing position on the board. */
  cursor: { cell: number; down: boolean } | null;
  pending: Placement[];
  swapping: number[] | null;
  /** The game to start once the player agrees to drop the current one. */
  starting: Mode;
  /** Where a blank tile is waiting for a letter. */
  blank: { cell: number; id: number } | null;
  message: Text | null;
  info: Text | null;
  effects: Effect[];
  /** The mouse, in table coordinates, and what it rests on. */
  pointer: { x: number; y: number } | null;
  hovered: { id: number; since: number } | null;
  sounds: Sound[];
  rng: Rng;
  dict: (lang: Lang) => Dictionary;
  cache: { key: string; value: Preview } | null;
}

const emptyStats = (): Stats => ({
  climbs: 0,
  summits: 0,
  duels: 0,
  classicGames: 0,
  classicWins: 0,
  bestWord: "",
  bestPoints: 0,
  dailyFloor: 0,
});

export function restore(data: Partial<Saved> | null | undefined): Saved {
  const fresh: Saved = {
    version: 1,
    lang: "nl",
    difficulty: "medium",
    sound: true,
    unlocked: 0,
    ascent: 0,
    stats: emptyStats(),
    found: [],
    run: null,
    duel: null,
    kind: "duel",
    stage: "title",
    reward: null,
    shop: null,
    camp: null,
    event: null,
  };
  if (data?.version !== 1) return fresh;
  return { ...fresh, ...data, stats: { ...fresh.stats, ...data.stats } };
}

export function newApp(
  saved: Saved,
  dict: (lang: Lang) => Dictionary,
  seed = Date.now(),
): App {
  return {
    saved,
    screen: "title",
    back: "title",
    modal: "",
    page: 0,
    picked: null,
    cursor: null,
    pending: [],
    swapping: null,
    starting: "climb",
    blank: null,
    message: null,
    info: null,
    effects: [],
    pointer: null,
    hovered: null,
    sounds: [],
    rng: { seed: seed >>> 0 },
    dict,
    cache: null,
  };
}

const effect = (app: App, kind: Effect["kind"], duration: number, extra?: Partial<Effect>) =>
  app.effects.push({ kind, start: Date.now(), duration, ...extra });

/** A passing notice; it closes itself. */
function tell(app: App, text: Text) {
  app.info = text;
  app.effects = app.effects.filter((e) => e.kind !== "info");
  effect(app, "info", 3500);
}

function clearHands(app: App) {
  app.picked = null;
  app.cursor = null;
  app.pending = [];
  app.swapping = null;
  app.blank = null;
  app.message = null;
  app.cache = null;
}

function go(app: App, screen: Screen) {
  app.screen = screen;
  app.modal = "";
  app.info = null;
  // Reference screens are not places a climb can be resumed from.
  if (!["title", "help", "stats", "collection"].includes(screen)) app.saved.stage = screen;
}

export function open(app: App, screen: "help" | "stats" | "collection" | "title") {
  if (screen !== "title" && !["help", "stats", "collection"].includes(app.screen))
    app.back = app.screen;
  app.page = 0;
  go(app, screen);
}

export function goBack(app: App) {
  go(app, app.back);
}

export const canContinue = (app: App) =>
  app.saved.stage !== "title" && !!(app.saved.run || app.saved.duel);

export function resume(app: App) {
  if (!canContinue(app)) return;
  clearHands(app);
  go(app, app.saved.stage);
}

export const today = (now = new Date()) => now.toISOString().slice(0, 10);

/** Start a game, asking first if that would throw one away. */
export function begin(app: App, mode: Mode, confirmed = false) {
  const { duel, run, stage } = app.saved;
  const ongoing = canContinue(app) && stage !== "victory" && stage !== "defeat" && !(duel?.over && !run);
  if (ongoing && !confirmed) {
    app.starting = mode;
    app.modal = "overwrite";
  } else if (mode === "classic") startClassic(app);
  else startClimb(app, mode === "daily");
}

export function startClimb(app: App, daily = false) {
  const { saved } = app;
  clearHands(app);
  saved.run = runs.newRun({
    seed: int(app.rng, 4294967296),
    lang: saved.lang,
    difficulty: daily ? "medium" : saved.difficulty,
    ascent: daily ? 0 : saved.ascent,
    daily: daily ? today() : "",
  });
  saved.duel = null;
  saved.reward = saved.shop = saved.camp = saved.event = null;
  saved.stats.climbs++;
  go(app, "story");
}

export function startClassic(app: App) {
  const { saved } = app;
  clearHands(app);
  const level = ["easy", "medium", "hard"].indexOf(saved.difficulty);
  saved.run = null;
  saved.duel = duels.newDuel({
    mode: "classic",
    lang: saved.lang,
    rng: app.rng,
    foe: {
      region: 0,
      index: 2,
      hp: 0,
      maxHp: 0,
      power: 1,
      skill: {
        sharpness: [0.3, 0.65, 1][level],
        reach: [6, 8, 11][level],
        plain: level === 0,
      },
    },
  });
  saved.stats.classicGames++;
  go(app, "duel");
}

export const foeOf = (duel: Duel) => foes[duel.foe.region][duel.foe.index];
/** A classic opponent has no house rules. */
export const bossRule = (duel: Duel) => (duel.mode === "combat" ? foeOf(duel).rule : undefined);
export const langOf = (app: App): Lang =>
  app.screen === "title" ? app.saved.lang : (app.saved.duel?.lang ?? app.saved.run?.lang ?? app.saved.lang);

export function walk(app: App, index: number) {
  const { saved } = app;
  const run = saved.run!;
  const kind = runs.travel(run, index);
  if (!kind) return;
  clearHands(app);
  app.sounds.push("tap");
  if (kind === "duel" || kind === "elite" || kind === "boss") {
    saved.kind = kind;
    saved.duel = runs.startDuel(run, kind);
    effect(app, "banner", 3200, { value: say(run.lang, foeOf(saved.duel).greet) });
    go(app, "duel");
  } else if (kind === "shop") {
    saved.shop = runs.openShop(run);
    go(app, "shop");
  } else if (kind === "camp") {
    saved.camp = runs.openCamp(run);
    go(app, "camp");
  } else {
    saved.event = { id: runs.pickEvent(run), choice: null, outcome: "" };
    go(app, "event");
  }
}

// ── The duel ────────────────────────────────────────────────────────────────

export const myTurn = (app: App) =>
  !!app.saved.duel && !app.saved.duel.over && app.saved.duel.toMove === 0;

export const rackLeft = (app: App): Tile[] => {
  const placed = new Set(app.pending.map((p) => p.tile.id));
  return app.saved.duel!.rack.filter((t) => !placed.has(t.id));
};

/** What the tiles on the board would score now. */
export function currentPreview(app: App): Preview | null {
  const { duel, run } = app.saved;
  if (!duel || !app.pending.length) return null;
  const key = app.pending.map((p) => p.cell + p.as + p.tile.id).join() + duel.turn + duel.spark;
  if (app.cache?.key !== key)
    app.cache = {
      key,
      value: duels.preview(
        duel,
        app.pending,
        app.dict(duel.lang),
        run ?? undefined,
        bossRule(duel),
      ),
    };
  return app.cache.value;
}

function place(app: App, tile: Tile, cell: number, as?: string) {
  const duel = app.saved.duel!;
  if (duel.board[cell] || app.pending.some((p) => p.cell === cell)) return false;
  if (tile.letter === "?" && !as) {
    app.blank = { cell, id: tile.id };
    app.modal = "blank";
    return false;
  }
  app.pending.push({ cell, tile, as: as ?? tile.letter });
  app.message = null;
  app.info = null;
  app.picked = null;
  app.sounds.push("place");
  return true;
}

// Move the typing position past everything already there.
function advance(app: App) {
  const { cursor } = app;
  if (!cursor) return;
  const step = cursor.down ? SIZE : 1;
  const limit = (at: number) =>
    at < SIZE * SIZE && (cursor.down || Math.floor(at / SIZE) === Math.floor(cursor.cell / SIZE));
  let at = cursor.cell + step;
  while (limit(at) && (app.saved.duel!.board[at] || app.pending.some((p) => p.cell === at)))
    at += step;
  app.cursor = limit(at) ? { cell: at, down: cursor.down } : null;
}

function frozen(app: App, id: number) {
  if (app.saved.duel!.iced !== id) return false;
  app.message = ["Die steen is vastgevroren.", "That tile is frozen solid."];
  app.sounds.push("ice");
  return true;
}

export function tapRack(app: App, id: number) {
  if (!myTurn(app)) return;
  const tile = rackLeft(app).find((t) => t.id === id);
  if (!tile) return;
  if (app.swapping) {
    app.swapping = app.swapping.includes(id)
      ? app.swapping.filter((other) => other !== id)
      : [...app.swapping, id];
    app.sounds.push("tap");
    return;
  }
  if (frozen(app, id)) return;
  if (app.cursor) {
    if (place(app, tile, app.cursor.cell)) advance(app);
    return;
  }
  app.picked = app.picked === id ? null : id;
  app.sounds.push("tap");
}

export function tapCell(app: App, cell: number) {
  const duel = app.saved.duel;
  if (!duel || !myTurn(app) || app.swapping) return;
  const mine = app.pending.findIndex((p) => p.cell === cell);
  if (mine >= 0) {
    app.cursor = null;
    app.pending.splice(mine, 1);
    app.sounds.push("tap");
    return;
  }
  if (duel.board[cell]) return;
  const tile = rackLeft(app).find((t) => t.id === app.picked);
  if (tile) {
    place(app, tile, cell);
    return;
  }
  // Tap to aim; tap again to turn; a third time to let go.
  app.sounds.push("tap");
  if (app.cursor?.cell !== cell) app.cursor = { cell, down: false };
  else app.cursor = app.cursor.down ? null : { cell, down: true };
}

export function turnCursor(app: App) {
  if (app.cursor) app.cursor = { ...app.cursor, down: !app.cursor.down };
}

/** Typed letters are laid from the cursor, starting at the centre if none. */
export function typeLetter(app: App, letter: string) {
  const duel = app.saved.duel;
  if (!duel || app.screen !== "duel" || !myTurn(app)) return;
  if (app.modal === "blank") return chooseBlank(app, letter);
  if (app.modal || app.swapping) return;
  if (!app.cursor) {
    if (duel.board[CENTER] || app.pending.length) return;
    app.cursor = { cell: CENTER, down: false };
  }
  const free = rackLeft(app).filter((t) => t.id !== duel.iced);
  const tile = free.find((t) => t.letter === letter) ?? free.find((t) => t.letter === "?");
  if (!tile) return;
  if (place(app, tile, app.cursor.cell, letter)) advance(app);
}

export function chooseBlank(app: App, letter: string) {
  const { blank } = app;
  if (!blank) return;
  const tile = rackLeft(app).find((t) => t.id === blank.id);
  app.blank = null;
  app.modal = "";
  if (tile && place(app, tile, blank.cell, letter) && app.cursor?.cell === blank.cell)
    advance(app);
}

/** Drag a rack or pending tile to a square. */
export function dropOnCell(app: App, id: number, cell: number) {
  if (!myTurn(app) || app.swapping || frozen(app, id)) return;
  if (app.saved.duel!.board[cell]) return;
  const from = app.pending.find((p) => p.tile.id === id);
  const other = app.pending.find((p) => p.cell === cell);
  if (from) {
    if (other) other.cell = from.cell;
    from.cell = cell;
    app.cache = null;
    app.sounds.push("place");
    return;
  }
  const tile = rackLeft(app).find((t) => t.id === id);
  if (!tile) return;
  if (other) app.pending = app.pending.filter((p) => p !== other);
  app.cursor = null;
  place(app, tile, cell);
}

/** Drag within the rack, or a pending tile back onto it. */
export function dropOnRack(app: App, id: number, index: number) {
  const duel = app.saved.duel;
  if (!duel) return;
  app.pending = app.pending.filter((p) => p.tile.id !== id);
  const from = duel.rack.findIndex((t) => t.id === id);
  if (from < 0) return;
  const [tile] = duel.rack.splice(from, 1);
  duel.rack.splice(Math.min(index, duel.rack.length), 0, tile);
}

export function backspace(app: App) {
  const last = app.pending.pop();
  if (last) app.cursor = { cell: last.cell, down: app.cursor?.down ?? false };
  else app.cursor = null;
}

export function recall(app: App) {
  app.pending = [];
  app.picked = null;
  app.cursor = null;
  app.swapping = null;
  app.message = null;
}

export function shuffleRack(app: App) {
  const rack = app.saved.duel?.rack;
  if (!rack) return;
  for (let i = rack.length - 1; i > 0; i--) {
    const j = int(app.rng, i + 1);
    [rack[i], rack[j]] = [rack[j], rack[i]];
  }
  app.sounds.push("tap");
}

const complaints: Record<string, Text> = {
  line: ["Leg je stenen in één rij of kolom.", "Keep your tiles in one row or column."],
  gap: ["Er zit een gat in je woord.", "There is a gap in your word."],
  center: ["Het eerste woord gaat over het middelste vakje.", "The first word covers the centre square."],
  connect: ["Sluit aan op een woord op het bord.", "Connect to a word on the board."],
  short: ["Een woord heeft minstens twee letters.", "A word needs at least two letters."],
  none: ["Leg eerst een woord.", "Lay a word first."],
};

export function complaint(result: Preview): Text {
  if (result.error === "word")
    return [result.invalid + " staat niet in de woordenlijst.", result.invalid + " is not in the word list."];
  return complaints[result.error ?? "none"];
}

export function play(app: App) {
  const { duel, run, stats } = app.saved;
  if (!duel || !myTurn(app) || app.swapping) return;
  const result = currentPreview(app);
  if (!result || result.error) {
    app.message = result ? complaint(result) : complaints.none;
    app.sounds.push("error");
    return;
  }
  app.info = null;
  const cells = app.pending.map((p) => p.cell);
  const coins = run?.coins ?? 0;
  if (!duels.playWord(duel, app.pending, result, run?.rng ?? app.rng, run ?? undefined)) return;
  clearHands(app);
  const points = result.total;
  effect(app, "mine", 450, { cells });
  if (duel.mode === "combat") effect(app, "hit", 1100, { value: "-" + points });
  app.sounds.push(points >= 30 ? "big" : "word");
  if (run && run.coins > coins) app.sounds.push("coin");
  if (run) run.words++;
  const word = result.words[0].word;
  if (points > stats.bestPoints) {
    stats.bestPoints = points;
    stats.bestWord = word;
  }
  if (run && points > run.bestPoints) {
    run.bestPoints = points;
    run.bestWord = word;
  }
  if (duel.over) finishSound(app, duel);
}

function finishSound(app: App, duel: Duel) {
  app.sounds.push(duel.over === "lost" ? "lose" : "win");
  if (duel.over === "won") effect(app, "confetti", 2200);
}

export function pass(app: App) {
  const { duel, run } = app.saved;
  if (!duel || !myTurn(app)) return;
  recall(app);
  duels.passTurn(duel, run?.rng ?? app.rng, run ?? undefined);
  app.sounds.push("tap");
  if (duel.over) finishSound(app, duel);
}

export function swap(app: App) {
  const { duel, run } = app.saved;
  if (!duel || !myTurn(app)) return;
  if (!app.swapping) {
    if (!duel.swaps) {
      app.message = ["Geen ruilbeurten meer.", "No swaps left."];
      app.sounds.push("error");
      return;
    }
    recall(app);
    app.swapping = [];
    return;
  }
  const ids = app.swapping;
  app.swapping = null;
  if (!ids.length) return;
  if (!duels.swapTiles(duel, ids, run?.rng ?? app.rng, run ?? undefined)) {
    app.message = ["De zak is te leeg om te ruilen.", "The bag is too empty to swap."];
    app.sounds.push("error");
  } else app.sounds.push("place");
}

export function foeMove(app: App) {
  const { duel, run } = app.saved;
  if (!duel || duel.over || duel.toMove !== 1) return;
  duels.foeTurn(duel, app.dict(duel.lang), run?.rng ?? app.rng, run ?? undefined, bossRule(duel));
  app.cache = null;
  const last = duel.last;
  if (last?.who === 1) {
    effect(app, "foeTiles", 700, { cells: last.cells });
    if (duel.mode === "combat") effect(app, "hurt", 1100, { value: "-" + last.points });
    app.sounds.push("hurt");
  }
  if (duel.note === "avalanche") app.sounds.push("ice");
  if (duel.over) finishSound(app, duel);
}

export function useSupply(app: App, index: number) {
  const { duel, run } = app.saved;
  const id = run?.supplies[index];
  if (!run || !id) return;
  const fighting = app.screen === "duel" && myTurn(app);
  const used = () => {
    run.supplies.splice(index, 1);
    app.sounds.push("coin");
    app.cache = null;
  };
  if (id === "cocoa") {
    runs.heal(run, 30);
    used();
    return;
  }
  if (!fighting || !duel) {
    tell(app, ["Alleen tijdens jouw beurt in een duel.", "Only during your turn in a duel."]);
    return;
  }
  if (id === "insight") {
    const move = duels.insight(duel, app.dict(duel.lang), run, bossRule(duel));
    if (!move) {
      app.message = ["Zelfs het inzicht ziet niets. Ruil je rek.", "Even insight sees nothing. Swap your rack."];
      return;
    }
    recall(app);
    app.pending = move.placements.map((p) => ({ ...p }));
    used();
  } else if (id === "gust") {
    recall(app);
    duel.swaps++;
    duels.swapTiles(duel, duel.rack.map((t) => t.id), run.rng, run);
    used();
  } else if (id === "snowflake") {
    const tile = duel.rack.find((t) => t.id === app.picked);
    if (!tile) {
      app.message = ["Kies eerst een steen in je rek.", "Pick a tile in your rack first."];
      return;
    }
    tile.letter = "?";
    app.picked = null;
    used();
  } else if (id === "spark") {
    duel.spark = true;
    used();
  } else if (id === "rope") {
    duel.roped = true;
    used();
  }
}

export function describe(app: App, kind: "charm" | "supply", id: string) {
  const item = kind === "charm" ? charm(id) : supply(id);
  tell(app, [item.name[0] + ": " + item.text[0], item.name[1] + ": " + item.text[1]]);
}

/** Leave a finished duel. */
export function settle(app: App) {
  const { saved } = app;
  const { duel, run, stats } = saved;
  if (!duel?.over || app.screen !== "duel") return;
  clearHands(app);
  app.effects = app.effects.filter((e) => e.kind === "confetti");
  if (duel.mode === "classic") {
    if (duel.over === "won") stats.classicWins++;
    go(app, "result");
  } else if (duel.over === "won" && run) {
    stats.duels++;
    const last = saved.kind === "boss" && run.region === foes.length - 1;
    if (last) {
      stats.summits++;
      if (!run.daily) saved.unlocked = Math.max(saved.unlocked, Math.min(runs.MAX_ASCENT, run.ascent + 1));
      record(app);
      go(app, "victory");
    } else {
      saved.reward = runs.winDuel(run, saved.kind);
      app.sounds.push("coin");
      go(app, "reward");
    }
  } else {
    record(app);
    go(app, "defeat");
  }
}

function record(app: App) {
  const { run, stats } = app.saved;
  if (run?.daily) stats.dailyFloor = Math.max(stats.dailyFloor, run.region * runs.FLOORS + run.floor + 1);
}

/** Return to the title from a finished climb or classic game. */
export function endGame(app: App) {
  const { saved } = app;
  saved.run = null;
  saved.duel = null;
  saved.reward = saved.shop = saved.camp = saved.event = null;
  saved.stage = "title";
  app.effects = [];
  clearHands(app);
  go(app, "title");
}

// ── Between duels ───────────────────────────────────────────────────────────

function discover(app: App) {
  for (const id of app.saved.run?.charms ?? [])
    if (!app.saved.found.includes(id)) app.saved.found.push(id);
}

function moveOn(app: App) {
  const { saved } = app;
  saved.duel = null;
  saved.reward = saved.shop = saved.camp = saved.event = null;
  go(app, "map");
}

export function takeReward(app: App, index: number | null) {
  const { saved } = app;
  const run = saved.run!;
  if (index !== null && saved.reward) {
    runs.takeGift(run, saved.reward.gifts[index]);
    discover(app);
    app.sounds.push("coin");
  }
  if (saved.kind === "boss" && runs.advanceRegion(run)) {
    saved.duel = null;
    saved.reward = null;
    go(app, "story");
  } else moveOn(app);
}

export function enterRegion(app: App) {
  go(app, "map");
}

export function buy(app: App, kind: "charms" | "tiles" | "supplies", index: number) {
  const { run, shop } = app.saved;
  if (!run || !shop) return;
  if (runs.buy(run, shop, kind, index)) {
    discover(app);
    app.sounds.push("coin");
    app.info = null;
  } else {
    tell(app, ["Niet genoeg munten of geen plek.", "Not enough coins, or no room."]);
    app.sounds.push("error");
  }
}

export function askRemove(app: App) {
  const { run, shop } = app.saved;
  if (!run || !shop || shop.removed) return;
  if (run.coins < runs.REMOVE_PRICE) {
    tell(app, ["Niet genoeg munten.", "Not enough coins."]);
    app.sounds.push("error");
    return;
  }
  if (!shop.picks.length) shop.picks = runs.offerRemoval(run);
  app.modal = "remove";
}

export function remove(app: App, id: number) {
  const { run, shop } = app.saved;
  if (!run || !shop || !runs.removeTile(run, id)) return;
  run.coins -= runs.REMOVE_PRICE;
  shop.removed = true;
  app.modal = "";
  app.sounds.push("coin");
}

export function leave(app: App) {
  moveOn(app);
}

export function rest(app: App) {
  const run = app.saved.run!;
  runs.heal(run, runs.restAmount(run));
  app.sounds.push("win");
  moveOn(app);
}

export function forge(app: App, index: number) {
  const { run, camp } = app.saved;
  const option = camp?.forge[index];
  if (!run || !option) return;
  runs.enchantTile(run, option.id, option.enchant);
  app.sounds.push("big");
  moveOn(app);
}

export function choose(app: App, index: number) {
  const { run, event } = app.saved;
  if (!run || !event || event.choice !== null) return;
  const choice = events.find((e) => e.id === event.id)!.choices[index];
  if (!runs.canChoose(run, choice)) {
    app.sounds.push("error");
    return;
  }
  const out = runs.resolve(run, choice);
  discover(app);
  event.choice = index;
  const lang = run.lang;
  event.outcome = say(lang, choice.result);
  if (out.coins) event.outcome += " +" + out.coins + (lang === "nl" ? " munten." : " coins.");
  if (out.warmth) event.outcome += " " + out.warmth + (lang === "nl" ? " warmte." : " warmth.");
  if (out.id)
    event.outcome +=
      " " + say(lang, choice.gain === "charm" ? charm(out.id).name : supply(out.id).name) + ".";
  app.sounds.push("coin");
}

export function abandon(app: App) {
  endGame(app);
}
