// The whole application as plain data plus the actions that change it. The
// views draw this; the saved profile is a copy of it.
import { CENTER, SIZE, type Placement } from "./board";
import { charm, charms, enchants, foes, say, type Text } from "./content";
import * as duels from "./duel";
import type { Duel, Preview } from "./duel";
import * as runs from "./run";
import type { Difficulty, Reward, Run } from "./run";
import { int, type Rng } from "./rng";
import type { Enchant, Tile } from "./tiles";
import type { Dictionary, Lang } from "./words";
import * as fx from "./fx";

export type Screen =
  | "title"
  | "help"
  | "stats"
  | "collection"
  | "story"
  | "path"
  | "duel"
  | "reward"
  | "bag"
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
  /** The furthest step ever reached, past the summit included. */
  highest: number;
}

export interface Saved {
  version: 4;
  lang: Lang;
  difficulty: Difficulty;
  sound: boolean;
  stats: Stats;
  found: string[];
  run: Run | null;
  duel: Duel | null;
  /** Where "continue" returns to. */
  stage: Screen;
  reward: Reward | null;
}

export type Modal = "" | "menu" | "blank" | "abandon" | "overwrite";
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
  | "ice"
  | "thud" | "tick1" | "tick2" | "tick3" | "tick4" | "tick5";

export interface Effect {
  kind: "foeTiles" | "mine" | "hit" | "hurt" | "confetti" | "banner" | "info" | "avalanche" | "phoenix" | "glint" | "arm" | "tally";
  start: number;
  duration: number;
  value?: string;
  cells?: number[];
  /** What a health bar showed before the blow. */
  from?: number;
}

export interface App {
  saved: Saved;
  screen: Screen;
  back: Screen;
  modal: Modal;
  page: number;
  /** Which workshop card is waiting for a tile. */
  picking: number | null;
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
  /** Sounds waiting for their moment. */
  later: { at: number; name: Sound }[];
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
  highest: 0,
});

export function restore(data: unknown): Saved {
  const fresh: Saved = {
    version: 4,
    lang: "nl",
    difficulty: "easy",
    sound: true,
    stats: emptyStats(),
    found: [],
    run: null,
    duel: null,
    stage: "title",
    reward: null,
  };
  const old = data as Partial<Omit<Saved, "version">> & { version?: number };
  if (!old?.version || old.version > 4) return fresh;
  const kept: Saved = {
    ...fresh,
    lang: old.lang ?? fresh.lang,
    difficulty: old.difficulty ?? fresh.difficulty,
    sound: old.sound ?? fresh.sound,
    stats: { ...fresh.stats, ...old.stats },
    found: (old.found ?? []).filter((id) => charms.some((c) => c.id === id)),
  };
  // A climb saved under older rules is dropped; what you found is kept.
  if (old.version !== 4) return kept;
  // A climb from before the map: plan the rest of its region.
  const run = old.run ?? null;
  if (run && !(run as Partial<Run>).plan) {
    const now = run.routes.map((route) => route.reward);
    runs.planRegion(run);
    if (now.length > 1) run.plan[run.step] = now;
    for (let step = 0; step < run.step; step++)
      run.taken.push({ foe: step, steep: false, reward: run.plan[step][0] });
  }
  // Magic tiles from before letters were drawn for them.
  for (const gift of old.reward?.gifts ?? [])
    if (run && gift.kind === "tile" && !gift.letters) gift.letters = runs.offerLetters(run);
  return { ...kept, run, duel: old.duel ?? null, stage: old.stage ?? "title", reward: old.reward ?? null };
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
    picking: null,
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
    later: [],
    rng: { seed: seed >>> 0 },
    dict,
    cache: null,
  };
}

const effect = (app: App, kind: Effect["kind"], duration: number, extra?: Partial<Effect>, delay = 0) =>
  app.effects.push({ kind, start: Date.now() + delay, duration, ...extra });

const disarm = (app: App) => (app.effects = app.effects.filter((e) => e.kind !== "arm"));
/** Whether the hint button is waiting for its second tap. */
export const hintArmed = (app: App) => app.effects.some((e) => e.kind === "arm");

/** A passing notice; it closes itself. */
function tell(app: App, text: Text) {
  app.info = text;
  app.effects = app.effects.filter((e) => e.kind !== "info");
  effect(app, "info", 3500);
}

/** Say what your tiles and amulets just gave. */
function report(app: App, duel: Duel) {
  const gains = duel.gains ?? [];
  if (!gains.length) return;
  const line = (i: 0 | 1) =>
    gains
      .map((g) => {
        const name = g.source.startsWith("tile_")
          ? enchants[g.source.slice(5) as Enchant].name[i]
          : charm(g.source).name[i];
        return name + ": " + g.text[i];
      })
      .join("  ·  ");
  tell(app, [line(0), line(1)]);
}

function clearHands(app: App) {
  app.picked = null;
  app.cursor = null;
  app.pending = [];
  app.swapping = null;
  app.blank = null;
  app.message = null;
  app.cache = null;
  disarm(app);
}

function go(app: App, screen: Screen) {
  app.screen = screen;
  app.modal = "";
  app.info = null;
  // Reference screens are not places a climb can be resumed from.
  if (!["title", "help", "stats", "collection", "bag"].includes(screen)) app.saved.stage = screen;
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
    difficulty: daily ? "easy" : saved.difficulty,
    daily: daily ? today() : "",
  });
  saved.duel = null;
  saved.reward = null;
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

/** Take one of the paths on. */
export function fight(app: App, choice = 0) {
  const { saved } = app;
  const run = saved.run!;
  if (app.screen !== "path") return;
  clearHands(app);
  app.sounds.push("tap");
  if (!run.routes[choice]) return;
  saved.duel = runs.startDuel(run, choice);
  effect(app, "banner", 3200, { value: say(run.lang, foeOf(saved.duel).greet) });
  go(app, "duel");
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
  const key = app.pending.map((p) => p.cell + p.as + p.tile.id).join() + duel.turn;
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

/** Whether a tile may go on this square. A blank may become any letter. */
export function canPlace(app: App, cell: number, letter: string) {
  const duel = app.saved.duel!;
  if (duels.snowed(duel).includes(cell)) return false;
  const there = duel.board[cell];
  return !there || (!!app.saved.run?.charms.includes("stack") && duel.mode === "combat" && there.as !== letter);
}

function place(app: App, tile: Tile, cell: number, as?: string) {
  if (!canPlace(app, cell, as ?? tile.letter) || app.pending.some((p) => p.cell === cell)) return false;
  if (tile.letter === "?" && !as) {
    app.blank = { cell, id: tile.id };
    app.modal = "blank";
    return false;
  }
  disarm(app);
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
  while (limit(at) && (app.saved.duel!.board[at] || duels.snowed(app.saved.duel!).includes(at) || app.pending.some((p) => p.cell === at)))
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
  const tile = rackLeft(app).find((t) => t.id === app.picked);
  if (tile) {
    place(app, tile, cell);
    return;
  }
  if (duel.board[cell] || duels.snowed(duel).includes(cell)) return;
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
  const moving = app.pending.find((p) => p.tile.id === id)?.as ?? rackLeft(app).find((t) => t.id === id)?.letter;
  if (!moving || !canPlace(app, cell, moving)) return;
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

/** Drag within the rack, or a pending tile back onto it. Two tiles trade places. */
export function dropOnRack(app: App, id: number, index: number) {
  const duel = app.saved.duel;
  if (!duel) return;
  app.pending = app.pending.filter((p) => p.tile.id !== id);
  const rack = duel.rack;
  const from = rack.findIndex((t) => t.id === id);
  const to = Math.min(index, rack.length - 1);
  if (from < 0 || to < 0) return;
  // A tile still out on the board keeps its own slot.
  if (app.pending.some((p) => p.tile.id === rack[to].id)) return;
  [rack[from], rack[to]] = [rack[to], rack[from]];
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
  snow: ["Daar ligt sneeuw.", "There is snow there."],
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
  const before = duel.foe.hp;
  if (!duels.playWord(duel, app.pending, result, run?.rng ?? app.rng, run ?? undefined)) return;
  clearHands(app);
  report(app, duel);
  const points = result.total;
  effect(app, "mine", 450, { cells });
  // First the count, bonus by bonus; then the blow flies across and lands.
  const bonuses = duel.last?.bonuses ?? [];
  const count = fx.tallyTime(bonuses.length);
  effect(app, "tally", count, {});
  app.sounds.push("word");
  bonuses.forEach((_, i) => later(app, fx.bonusAt(i), ("tick" + Math.min(5, i + 1)) as Sound));
  if (duel.mode === "combat") {
    effect(app, "hit", fx.AFTERMATH + 300, { value: "-" + points, cells, from: before }, count + fx.FLIGHT.mine);
    later(app, count, "thud");
  }
  if (points >= 30) later(app, count, "big");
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
  if (duel.over) finishSound(app, duel, count);
}

/** A sound for further on; the host asks for what is due. */
function later(app: App, wait: number, name: Sound) {
  app.later.push({ at: Date.now() + wait, name });
}

export function due(app: App, now: number) {
  app.sounds.push(...app.later.filter((x) => x.at <= now).map((x) => x.name));
  app.later = app.later.filter((x) => x.at > now);
}

function finishSound(app: App, duel: Duel, wait = 0) {
  const name = duel.over === "lost" ? "lose" : "win";
  if (wait) later(app, wait, name);
  else app.sounds.push(name);
  if (duel.over === "won") effect(app, "confetti", 2200, {}, duel.mode === "combat" ? wait + fx.FLIGHT.mine : wait);
}

export function pass(app: App) {
  const { duel, run } = app.saved;
  if (!duel || !myTurn(app)) return;
  recall(app);
  duels.passTurn(duel, run?.rng ?? app.rng, run ?? undefined);
  app.sounds.push("tap");
  report(app, duel);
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
  } else {
    app.sounds.push("place");
    report(app, duel);
  }
}

export function foeMove(app: App) {
  const { duel, run } = app.saved;
  if (!duel || duel.over || duel.toMove !== 1) return;
  const before = run?.warmth;
  duels.foeTurn(duel, app.dict(duel.lang), run?.rng ?? app.rng, run ?? undefined, bossRule(duel));
  app.cache = null;
  const last = duel.last;
  if (last?.who === 1) {
    effect(app, "foeTiles", 700, { cells: last.cells });
    if (duel.mode === "combat") {
      effect(app, "hurt", fx.AFTERMATH + 300, { value: "-" + last.points, cells: last.cells, from: before }, fx.FLIGHT.foe);
      app.sounds.push("thud");
    }
    app.sounds.push("hurt");
  }
  if (duel.note === "phoenix") effect(app, "phoenix", 900, {}, fx.FLIGHT.foe);
  if (duel.note === "avalanche") {
    effect(app, "avalanche", 1000, {}, last?.who === 1 ? fx.FLIGHT.foe : 0);
    app.sounds.push("ice");
  }
  if (duel.over) finishSound(app, duel);
}

/** Lay out the strongest word, a few times per region. */
export function hint(app: App) {
  const { duel, run } = app.saved;
  if (!duel || !run || !myTurn(app) || !run.hints) return;
  // Hints are few, so one tap only asks.
  if (!hintArmed(app)) {
    effect(app, "arm", 4000);
    app.sounds.push("tap");
    return;
  }
  const move = duels.insight(duel, app.dict(duel.lang), bossRule(duel));
  if (!move) {
    app.message = ["Zelfs een hint ziet niets. Ruil je rek.", "Even a hint sees nothing. Swap your rack."];
    return;
  }
  recall(app);
  app.pending = move.placements.map((p) => ({ ...p }));
  run.hints--;
  duels.signal(duel, "hinted", run, run.rng);
  disarm(app);
  effect(app, "glint", 900, { cells: app.pending.map((p) => p.cell) });
  app.sounds.push("coin");
  app.cache = null;
}

export function describe(app: App, id: string) {
  const item = charm(id);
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
    const last = runs.isBoss(run) && run.region === runs.REGIONS - 1;
    if (last) {
      stats.summits++;
      record(app);
      go(app, "victory");
    } else {
      saved.reward = runs.winDuel(run);
      app.sounds.push("coin");
      go(app, "reward");
    }
  } else {
    record(app);
    go(app, "defeat");
  }
}

/** Keep climbing after the summit: take its reward and go on. */
export function climbOn(app: App) {
  const { saved } = app;
  if (app.screen !== "victory" || !saved.run) return;
  app.effects = [];
  saved.reward = runs.winDuel(saved.run);
  app.sounds.push("coin");
  go(app, "reward");
}

function record(app: App) {
  const { run, stats } = app.saved;
  if (run) stats.highest = Math.max(stats.highest, runs.stageOf(run));
  if (run?.daily) stats.dailyFloor = Math.max(stats.dailyFloor, runs.stageOf(run));
}

/** Return to the title from a finished climb or classic game. */
export function endGame(app: App) {
  const { saved } = app;
  saved.run = null;
  saved.duel = null;
  saved.reward = null;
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

export function takeReward(app: App, index: number) {
  const { saved } = app;
  const run = saved.run!;
  const gift = saved.reward?.gifts[index];
  if (!gift) return;
  if (gift.kind === "remove" || gift.kind === "double" || gift.kind === "keep" || gift.kind === "tile") {
    app.picking = index;
    app.sounds.push("tap");
    go(app, "bag");
    return;
  }
  runs.takeGift(run, gift);
  // Warming up instead ends the choosing.
  if (gift.kind === "cocoa") saved.reward!.picks = 1;
  finishReward(app);
}

/** The tile a workshop card is used on. */
export function pickTile(app: App, id: number) {
  const { saved } = app;
  const gift = app.picking === null ? undefined : saved.reward?.gifts[app.picking];
  if (!gift || !saved.run || !runs.takeGift(saved.run, gift, id)) return;
  if (gift.kind === "remove") {
    const reward = saved.reward!;
    const removed = (reward.removed ?? 0) + 1;
    if (removed < runs.REMOVALS && saved.run.bag.length > runs.SMALLEST_BAG) {
      // Only the workbench is left once it has been used.
      saved.reward = { gifts: [gift], removed };
      app.picking = 0;
      app.sounds.push("tap");
      return;
    }
  }
  app.picking = null;
  finishReward(app);
}

/** Leave the workbench before using all of it. */
export function doneWorking(app: App) {
  if (!app.saved.reward?.removed) return;
  app.picking = null;
  finishReward(app);
}

/** The letter a magic tile card turns into. */
export function pickLetter(app: App, letter: string) {
  const { saved } = app;
  const gift = app.picking === null ? undefined : saved.reward?.gifts[app.picking];
  if (gift?.kind !== "tile" || !saved.run || !runs.takeGift(saved.run, gift, letter)) return;
  app.picking = null;
  app.sounds.push("coin");
  finishReward(app);
}

export function openBag(app: App) {
  app.picking = null;
  app.sounds.push("tap");
  go(app, "bag");
}

export function closeBag(app: App) {
  const back = app.picking === null ? "path" : "reward";
  app.picking = null;
  go(app, back);
}

function finishReward(app: App) {
  const { saved } = app;
  const run = saved.run!;
  discover(app);
  app.sounds.push("coin");
  const reward = saved.reward;
  // A path that gives two magic tiles: on to the second.
  if ((reward?.picks ?? 1) > 1 && reward!.gifts.some((gift) => gift.kind === "tile")) {
    const cold = run.warmth < run.maxWarmth;
    saved.reward = { gifts: [...runs.offerTiles(run), ...(cold ? [{ kind: "cocoa" as const }] : [])], picks: reward!.picks! - 1 };
    go(app, "reward");
    return;
  }
  saved.duel = null;
  saved.reward = null;
  if (reward?.start) go(app, "path");
  else go(app, runs.advance(run) ? "story" : "path");
}

export function enterRegion(app: App) {
  const { saved } = app;
  const run = saved.run!;
  // You set out with one amulet of your choice.
  if (!run.duels && !run.charms.length) {
    saved.reward = {
      gifts: runs.offerCharms(run, 3).map((id) => ({ kind: "charm", id })),
      start: true,
    };
    go(app, "reward");
  } else go(app, "path");
}

export function abandon(app: App) {
  endGame(app);
}
