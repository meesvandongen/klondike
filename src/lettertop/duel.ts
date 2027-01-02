// One word duel: a shared board, two racks, turn by turn.
import { analyse, emptyBoard, fill, premiumOf, wildLayout } from "./board";
import type { Analysis, Board, Placement, Premium, ScoreRules } from "./board";
import { bestMove, chooseMove, findMoves, type Skill } from "./ai";
import type { Hands, Moment, ScoreContext, States, Trigger } from "./conditions";
import { charm, enchants, type BossRule } from "./content";
import { fullBag, isVowel, letterValue, type Enchant, type Tile } from "./tiles";
import type { Dictionary, Lang } from "./words";
import { int, shuffle, type Rng } from "./rng";

export const RACK = 7;

export interface Bonus {
  /** A charm id, or a feat: "many", "bingo", "long" or "words". */
  source: string;
  text: string;
}

/** A square with more to it than the usual bonus, in the lands past the summit. */
export interface Special {
  cell: number;
  kind: "gold" | "half" | "camp";
}
export const GOLD = 10;
export const CAMP = 6;

/** Something a trigger just gave, to tell the player about. */
export interface Gain {
  source: string;
  text: [string, string];
}

export interface LastPlay {
  who: 0 | 1;
  word: string;
  points: number;
  bonuses: Bonus[];
  cells: number[];
  /** What the letters and squares alone were worth. */
  base?: number;
}

export interface Duel {
  mode: "combat" | "classic";
  lang: Lang;
  board: Board;
  rack: Tile[];
  bag: Tile[];
  discard: Tile[];
  foeRack: Tile[];
  foeBag: Tile[];
  foe: { region: number; index: number; hp: number; maxHp: number; power: number; skill: Skill };
  /** Classic mode: points for you and your foe. */
  scores: [number, number];
  toMove: 0 | 1;
  turn: number;
  swaps: number;
  scoreless: number;
  /** The next attack is stopped. */
  chilled?: boolean;
  /** A rack tile the Ice King has frozen. */
  iced: number | null;
  last: LastPlay | null;
  note: "" | "avalanche" | "foepass" | "phoenix";
  over: null | "won" | "lost" | "draw";
  /** The moments of the latest action, and what they gave. */
  events?: Moment[];
  gains?: Gain[];
  specials?: Special[];
  /** Words you have laid in this duel. */
  words?: number;
  /** A wild board's squares. */
  layout?: Premium[];
  /** Snow on the summit: where it lies and for how many more of your turns, and where it falls next. */
  snow?: { cell: number; left: number }[];
  flakes?: number[];
  /** You get to play again, and whether this already is that second go. */
  again?: boolean;
  repeated?: boolean;
  /** Seed tiles laid this turn, still to pass their magic on. */
  blessing?: number[];
}

/** What a climb brings into a duel. */
export interface Loadout {
  charms: string[];
  warmth: number;
  maxWarmth: number;
  bag: Tile[];
  /** Duels the snowball has rolled through. */
  snowball?: number;
}

export const has = (loadout: Loadout | undefined, id: string) => !!loadout?.charms.includes(id);
export const rackSize = (loadout?: Loadout) => (has(loadout, "pack") ? RACK + 1 : RACK);

const freezes = (boss?: BossRule) => boss === "ice" || boss === "storm";

export function scoreRules(boss?: BossRule): ScoreRules {
  return {
    silent: boss === "vowels" ? isVowel : undefined,
    frozen: freezes(boss),
  };
}

// The magic a seed tile can pass on.
const SEEDLINGS: Enchant[] = ["sharp", "heart", "frost", "flame", "ember"];

/** Note that a moment happened, and let whatever hangs on it act. */
export function signal(
  duel: Duel,
  moment: Moment,
  loadout?: Loadout,
  rng?: Rng,
  tile?: Tile,
  context?: ScoreContext,
) {
  (duel.events ??= []).push(moment);
  if (!loadout || !rng) return;
  const run = (source: string, trigger: Trigger | undefined) => {
    if (trigger?.on !== moment || (trigger.when && (!context || !trigger.when(context)))) return;
    const tell = (nl: string, en: string) => (duel.gains ??= []).push({ source, text: [nl, en] });
    const hands: Hands = {
      warm(amount) {
        const gained = Math.min(amount, loadout.maxWarmth - loadout.warmth);
        if (gained <= 0) return;
        loadout.warmth += gained;
        tell("+" + gained + " warmte", "+" + gained + " warmth");
      },
      grow(amount) {
        const own = loadout.bag.find((t) => t.id === tile?.id);
        if (!own) return;
        own.bonus = (own.bonus ?? 0) + amount;
        tell(own.letter + " is nu " + amount + " meer waard", own.letter + " is now worth " + amount + " more");
      },
      roll() {
        loadout.snowball = (loadout.snowball ?? 0) + 1;
        tell("de sneeuwbal groeit: +" + loadout.snowball, "the snowball grows: +" + loadout.snowball);
      },
      again() {
        if (duel.repeated) return;
        duel.again = true;
        tell("speel nog een keer", "play again");
      },
      bless() {
        if (tile) (duel.blessing ??= []).push(tile.id);
      },
    };
    trigger.act(hands);
  };
  if (tile?.enchant) run("tile_" + tile.enchant, enchants[tile.enchant].trigger);
  for (const id of loadout.charms) run(id, charm(id).trigger);
}

/** What holds right now. */
export function statesOf(duel: Duel, loadout?: Loadout, enchant?: Enchant): States {
  const counts = (tile: Tile) => (enchant ? tile.enchant === enchant : !!tile.enchant);
  return {
    tileOnBoard: duel.board.filter((t) => t && t.owner === 0 && counts(t)).length,
    tileOnRack: duel.rack.filter(counts).length,
    warmthLow: !!loadout && loadout.warmth < loadout.maxWarmth * 0.4,
    warmthFull: !!loadout && loadout.warmth >= loadout.maxWarmth,
    foeBelowHalf: duel.mode === "combat" && duel.foe.hp < duel.foe.maxHp / 2,
    smallBag: !!loadout && loadout.bag.length <= 90,
    amulets: loadout?.charms.length ?? 0,
    snowball: loadout?.snowball ?? 0,
  };
}

// The squares each land past the summit adds, well inside the board.
const SPECIAL: Record<number, Special["kind"]> = { 3: "gold", 4: "half", 5: "camp" };
function specialsFor(region: number, rng: Rng, layout?: Premium[]): Special[] {
  const kind = SPECIAL[region];
  if (!kind) return [];
  const free = Array.from({ length: 121 }, (_, cell) => cell).filter(
    (cell) => !premiumOf(layout, cell) && Math.abs(Math.floor(cell / 11) - 5) <= 3 && Math.abs((cell % 11) - 5) <= 3,
  );
  return shuffle(rng, free).slice(0, 4).map((cell) => ({ cell, kind }));
}

function draw(duel: Duel, side: 0 | 1, size: number, rng: Rng) {
  const rack = side ? duel.foeRack : duel.rack;
  while (rack.length < size) {
    // Classic games share one bag that runs out.
    const bag = duel.mode === "classic" || !side ? duel.bag : duel.foeBag;
    if (!bag.length) {
      if (duel.mode === "classic") return;
      if (side) duel.foeBag = shuffle(rng, fullBag(duel.lang, 10000 + int(rng, 1e6)));
      else if (duel.discard.length) {
        duel.bag = shuffle(rng, duel.discard.splice(0));
        signal(duel, "bagOut");
      }
      else return;
      continue;
    }
    rack.push(bag.pop()!);
    if (!side) signal(duel, "drawn");
  }
}

export function newDuel(options: {
  mode: Duel["mode"];
  lang: Lang;
  foe: Duel["foe"];
  rng: Rng;
  loadout?: Loadout;
  /** The coloured squares lie somewhere else. */
  wild?: boolean;
}): Duel {
  const { mode, lang, foe, rng, loadout, wild } = options;
  const source = loadout ? loadout.bag.map((t) => ({ ...t })) : fullBag(lang);
  const layout = wild ? wildLayout((items) => shuffle(rng, [...items])) : undefined;
  const duel: Duel = {
    mode,
    lang,
    board: emptyBoard(),
    rack: [],
    // Tiles are drawn from the end, so kept ones go there.
    bag: shuffle(rng, source).sort((a, b) => Number(!!a.keep) - Number(!!b.keep)),
    discard: [],
    foeRack: [],
    foeBag: mode === "combat" ? shuffle(rng, fullBag(lang, 10000)) : [],
    foe,
    scores: [0, 0],
    toMove: 0,
    turn: 0,
    swaps: mode === "classic" ? 99 : has(loadout, "rope") ? 5 : 3,
    scoreless: 0,
    iced: null,
    last: null,
    note: "",
    over: null,
    events: [],
    gains: [],
    layout,
    specials: mode === "combat" ? specialsFor(foe.region, rng, layout) : [],
    words: 0,
  };
  signal(duel, "duelStart", loadout, rng);
  draw(duel, 0, rackSize(loadout), rng);
  draw(duel, 1, RACK, rng);
  return duel;
}

/**
 * What everyone gets for the hard things, upgraded or not: laying most or all of
 * the rack in one turn, making a word longer than the rack, and making three
 * words or more at once.
 */
function feats(placed: number, words: string[]): { source: string; points: number }[] {
  const found = [];
  if (placed === RACK - 1) found.push({ source: "many", points: 15 });
  if (placed >= RACK) found.push({ source: "bingo", points: placed > RACK ? 50 : 35 });
  const longest = Math.max(0, ...words.map((w) => w.length));
  if (longest > RACK) found.push({ source: "long", points: (longest - RACK) * 10 });
  if (words.length > 2) found.push({ source: "words", points: (words.length - 2) * 10 });
  return found;
}

/** A factor as people read it. */
export const factorText = (factor: number) =>
  "×" + Math.floor(factor) + ({ 0: "", 0.25: "¼", 0.5: "½", 0.75: "¾" } as Record<number, string>)[factor % 1];

const ANCHOR = 2;

/** What is known about a word before it is laid. */
export function contextOf(
  duel: Duel,
  placements: Placement[],
  analysis: Analysis,
  loadout: Loadout | undefined,
): ScoreContext {
  return {
    lang: duel.lang,
    covered: placements.map((p) => premiumOf(duel.layout, p.cell)).filter(Boolean),
    words: analysis.words.map((w) => w.word),
    horizontal: analysis.horizontal,
    placed: placements.map((p) => p.as),
    rackSize: rackSize(loadout),
    turn: duel.turn,
    wordsPlayed: duel.words ?? 0,
    extendsFoe: analysis.words.some((w) => w.cells.some((cell) => duel.board[cell]?.owner === 1)),
    states: statesOf(duel, loadout),
  };
}

export const snowed = (duel: Duel) => duel.snow?.map((s) => s.cell) ?? [];

// The summit is where it snows.
const SNOWY = 2;
const SNOW_TURNS = 3;

// A round has passed: old snow melts, the flakes settle, new ones appear.
function weather(duel: Duel, rng: Rng) {
  if (duel.mode !== "combat" || duel.foe.region !== SNOWY || duel.over) return;
  duel.snow = (duel.snow ?? []).map((s) => ({ ...s, left: s.left - 1 })).filter((s) => s.left > 0);
  for (const cell of duel.flakes ?? [])
    if (!duel.board[cell]) duel.snow.push({ cell, left: SNOW_TURNS });
  duel.flakes = [];
  if (duel.snow.length >= 4) return;
  // Near the words, where it is in the way.
  const near = (cell: number) => duel.board.some((t, at) => t && Math.abs(Math.floor(at / 11) - Math.floor(cell / 11)) + Math.abs((at % 11) - (cell % 11)) <= 2);
  const free = Array.from({ length: 121 }, (_, cell) => cell).filter(
    (cell) => cell !== 60 && !duel.board[cell] && !snowed(duel).includes(cell) && near(cell),
  );
  duel.flakes = shuffle(rng, free).slice(0, 2);
}

/** The rules a word is read by, for you or for your opponent. */
export const rulesFor = (duel: Duel, boss: BossRule | undefined, loadout?: Loadout): ScoreRules => ({
  ...scoreRules(boss),
  layout: duel.layout,
  split: !!loadout?.charms.includes("tracks"),
  stack: !!loadout?.charms.includes("stack"),
  snow: snowed(duel),
});

const covered = (duel: Duel, placements: Placement[]) =>
  (duel.specials ?? []).filter((special) => placements.some((p) => p.cell === special.cell));

export interface Preview extends Analysis {
  /** What the turn is worth after charms and tiles. */
  total: number;
  bonuses: Bonus[];
  blocked: boolean;
}

export function preview(
  duel: Duel,
  placements: Placement[],
  dict: Dictionary,
  loadout: Loadout | undefined,
  boss: BossRule | undefined,
): Preview {
  const analysis = analyse(duel.board, placements, dict, duel.lang, rulesFor(duel, boss, loadout));
  const bonuses: Bonus[] = [];
  if (analysis.error && analysis.error !== "word")
    return { ...analysis, total: 0, bonuses, blocked: false };
  const ctx = contextOf(duel, placements, analysis, loadout);
  let total = analysis.score;
  const special = covered(duel, placements);
  const add = (source: string, points: number) => {
    total += points;
    bonuses.push({ source, text: "+" + points });
  };
  for (const feat of feats(placements.length, ctx.words)) {
    total += feat.points;
    bonuses.push({ source: feat.source, text: "+" + feat.points });
  }
  for (const p of placements) if (p.tile.enchant === "flame") add("flame", 12);
  for (const s of special) if (s.kind === "gold") add("gold", GOLD);
  const anchors = statesOf(duel, loadout, "anchor").tileOnBoard;
  if (anchors) add("anchor", ANCHOR * anchors);
  const owned = loadout?.charms.map(charm) ?? [];
  for (const c of owned) {
    const extra = c.add?.(ctx) ?? 0;
    if (extra) {
      total += extra;
      bonuses.push({ source: c.id, text: "+" + extra });
    }
  }
  for (const c of owned) {
    const factor = c.times?.(ctx) ?? 1;
    if (factor !== 1) {
      total *= factor;
      bonuses.push({ source: c.id, text: factorText(factor) });
    }
  }
  if (special.some((s) => s.kind === "half")) {
    total *= 1.5;
    bonuses.push({ source: "half", text: factorText(1.5) });
  }
  // Two echo tiles in one word still only double it.
  if (placements.some((p) => p.tile.enchant === "echo")) {
    total *= 2;
    bonuses.push({ source: "echo", text: "×2" });
  }
  if (boss === "armor" && analysis.words[0].word.length < 4) {
    total /= 2;
    bonuses.push({ source: "armor", text: "½" });
  }
  const blocked = boss === "short" && analysis.words[0].word.length < 3;
  return { ...analysis, total: blocked ? 0 : Math.round(total), bonuses, blocked };
}

function lay(duel: Duel, placements: Placement[], who: 0 | 1) {
  // A tile laid over another replaces it for good; if it was yours, it goes
  // back to your pile, so that stacking never drains the bag.
  for (const p of placements) {
    const covered = duel.board[p.cell];
    if (covered?.owner === 0) {
      const { as: _as, owner: _owner, ...kept } = covered;
      duel.discard.push(kept);
    }
    duel.board[p.cell] = { ...p.tile, as: p.as, owner: who };
  }
}

// A crowded or stuck board is swept clean so the duel can go on.
function sweep(duel: Duel) {
  if (duel.mode !== "combat" || duel.over) return;
  if (fill(duel.board) < 0.45 && duel.scoreless < 3) return;
  for (const tile of duel.board)
    if (tile?.owner === 0) {
      // Back into the pile as the tile it was, magic and all.
      const { as: _as, owner: _owner, ...kept } = tile;
      duel.discard.push(kept);
    }
  duel.board = emptyBoard();
  duel.scoreless = 0;
  duel.note = "avalanche";
  signal(duel, "avalanche");
}

function endClassic(duel: Duel, out: 0 | 1 | null) {
  const left = (rack: Tile[]) => rack.reduce((n, t) => n + letterValue(duel.lang, t), 0);
  const mine = left(duel.rack);
  const theirs = left(duel.foeRack);
  duel.scores[0] += out === 0 ? theirs : -mine;
  duel.scores[1] += out === 1 ? mine : -theirs;
  const [a, b] = duel.scores;
  duel.over = a > b ? "won" : a < b ? "lost" : "draw";
}

function checkClassic(duel: Duel) {
  if (duel.mode !== "classic" || duel.over) return;
  if (!duel.bag.length && !duel.rack.length) endClassic(duel, 0);
  else if (!duel.bag.length && !duel.foeRack.length) endClassic(duel, 1);
  else if (duel.scoreless >= 4) endClassic(duel, null);
}

/** Take tiles off the rack and refill it, leaving every other tile where it was. */
function replace(duel: Duel, ids: Set<number>, rng: Rng, loadout?: Loadout) {
  const before = duel.rack;
  duel.rack = before.filter((t) => !ids.has(t.id));
  const kept = duel.rack.length;
  draw(duel, 0, rackSize(loadout), rng);
  const fresh = duel.rack.slice(kept);
  duel.rack = [...before.flatMap((t) => (ids.has(t.id) ? fresh.splice(0, 1) : [t])), ...fresh];
}

/**
 * Each seed tile just laid turns one plain tile of yours, sharing a word with
 * it, magic for the rest of the climb.
 */
function sprout(duel: Duel, words: Analysis["words"], loadout: Loadout, rng: Rng) {
  for (const id of duel.blessing ?? []) {
    const shared = words
      .filter((word) => word.cells.some((cell) => duel.board[cell]?.id === id))
      .flatMap((word) => word.cells.map((cell) => duel.board[cell]!));
    const plain = [...new Set(shared)].filter((t) => t.owner === 0 && t.id !== id && !t.enchant && t.letter !== "?");
    if (!plain.length) continue;
    const chosen = plain[int(rng, plain.length)];
    const enchant = SEEDLINGS[int(rng, SEEDLINGS.length)];
    for (const other of [chosen, ...loadout.bag, ...duel.bag, ...duel.discard, ...duel.rack])
      if (other.id === chosen.id) other.enchant = enchant;
    const [nl, en] = enchants[enchant].name;
    (duel.gains ??= []).push({
      source: "tile_seed",
      text: ["je " + chosen.letter + " is nu een " + nl.toLowerCase(), "your " + chosen.letter + " is now a " + en.toLowerCase()],
    });
  }
  duel.blessing = [];
}

/** Apply the player's word. The caller has checked it with `preview`. */
export function playWord(
  duel: Duel,
  placements: Placement[],
  result: Preview,
  rng: Rng,
  loadout?: Loadout,
) {
  if (duel.over || duel.toMove !== 0 || result.error) return false;
  const used = new Set(placements.map((p) => p.tile.id));
  const context = contextOf(duel, placements, result, loadout);
  const special = covered(duel, placements);
  duel.events = [];
  duel.gains = [];
  const note = (moment: Moment, tile?: Tile) => signal(duel, moment, loadout, rng, tile, context);
  duel.again = false;
  for (const word of result.words)
    for (const cell of word.cells) if (duel.board[cell]) note("builtOn", duel.board[cell]!);
  for (const p of placements) note("played", p.tile);
  for (const tile of duel.rack) if (!used.has(tile.id)) note("rested", tile);
  if (placements.some((p) => premiumOf(duel.layout, p.cell)) || special.length) note("premium");
  if (!duel.words) note("firstWord");
  note("scored");
  duel.words = (duel.words ?? 0) + 1;
  for (const s of special)
    if (s.kind === "camp" && loadout) loadout.warmth = Math.min(loadout.maxWarmth, loadout.warmth + CAMP);
  lay(duel, placements, 0);
  duel.note = "";
  duel.scoreless = 0;
  duel.iced = null;
  duel.last = {
    who: 0,
    word: result.words[0].word,
    points: result.total,
    bonuses: result.bonuses,
    cells: placements.map((p) => p.cell),
    base: result.score,
  };
  duel.turn++;
  for (const p of placements) {
    if (p.tile.enchant === "heart" && loadout)
      loadout.warmth = Math.min(loadout.maxWarmth, loadout.warmth + 10);
    if (p.tile.enchant === "frost") duel.chilled = true;
  }
  // Last, so that fresh magic does nothing until its tile is played again.
  if (loadout) sprout(duel, result.words, loadout, rng);
  if (duel.mode === "combat") {
    duel.foe.hp = Math.max(0, duel.foe.hp - result.total);
    if (!duel.foe.hp) duel.over = "won";
  } else duel.scores[0] += result.total;
  if (duel.over === "won") note("duelWon");
  replace(duel, used, rng, loadout);
  // A second go is part of the same turn.
  const again = !!duel.again && !duel.over;
  duel.again = false;
  duel.repeated = again;
  if (again) duel.turn--;
  else endTurn(duel, loadout, rng);
  duel.toMove = again ? 0 : 1;
  checkClassic(duel);
  return true;
}

function endTurn(duel: Duel, loadout: Loadout | undefined, rng: Rng) {
  signal(duel, "turnEnd", loadout, rng);
  if (duel.turn % 3 === 0) signal(duel, "thirdTurn", loadout, rng);
}

/** Give up the turn: the whole rack goes back and a new one is drawn. */
export function passTurn(duel: Duel, rng: Rng, loadout?: Loadout) {
  if (duel.over || duel.toMove !== 0) return;
  duel.note = "";
  duel.last = null;
  duel.iced = null;
  duel.scoreless++;
  duel.turn++;
  duel.repeated = false;
  duel.events = [];
  duel.gains = [];
  signal(duel, "passed", loadout, rng);
  if (duel.mode === "combat") redraw(duel, duel.rack.map((t) => t.id), rng, loadout);
  endTurn(duel, loadout, rng);
  duel.toMove = 1;
  sweep(duel);
  checkClassic(duel);
}

function redraw(duel: Duel, ids: number[], rng: Rng, loadout?: Loadout) {
  const out = duel.rack.filter((t) => ids.includes(t.id));
  replace(duel, new Set(ids), rng, loadout);
  if (duel.mode === "combat") duel.discard.push(...out);
  else {
    // Only after drawing, so you cannot get the same tiles straight back.
    duel.bag.push(...out);
    shuffle(rng, duel.bag);
  }
}

/** Swap chosen tiles. Free in a climb (limited), a whole turn in classic. */
export function swapTiles(duel: Duel, ids: number[], rng: Rng, loadout?: Loadout) {
  if (duel.over || duel.toMove !== 0 || !ids.length || !duel.swaps) return false;
  if (duel.mode === "classic" && duel.bag.length < ids.length) return false;
  duel.events = [];
  duel.gains = [];
  signal(duel, "swapUsed", loadout, rng);
  for (const tile of duel.rack) if (ids.includes(tile.id)) signal(duel, "swapped", loadout, rng, tile);
  redraw(duel, ids, rng, loadout);
  duel.iced = null;
  if (duel.mode === "combat") duel.swaps--;
  else {
    duel.last = null;
    duel.scoreless++;
    duel.turn++;
    duel.toMove = 1;
    checkClassic(duel);
  }
  return true;
}

export function foeTurn(
  duel: Duel,
  dict: Dictionary,
  rng: Rng,
  loadout: Loadout | undefined,
  boss: BossRule | undefined,
) {
  if (duel.over || duel.toMove !== 1) return;
  duel.toMove = 0;
  duel.last = null;
  duel.note = "";
  duel.events = [];
  duel.gains = [];
  // Foes never benefit from the player's charms.
  const rules: ScoreRules = { frozen: freezes(boss), layout: duel.layout, snow: snowed(duel) };
  const moves = findMoves(duel.board, duel.foeRack, dict, duel.lang, rules, duel.foe.skill.reach);
  const sight = { board: duel.board, rules, marked: duel.specials?.map((s) => s.cell) };
  const move = chooseMove(moves, duel.foeRack, duel.lang, duel.foe.skill, rng, sight);
  if (move) {
    // Every word the move makes, read before its tiles are on the board.
    const words = analyse(duel.board, move.placements, dict, duel.lang, rules).words.map((w) => w.word);
    const used = new Set(move.placements.map((p) => p.tile.id));
    duel.foeRack = duel.foeRack.filter((t) => !used.has(t.id));
    lay(duel, move.placements, 1);
    let points = move.score;
    const bonuses: Bonus[] = [];
    for (const feat of feats(move.placements.length, words)) points += feat.points;
    // The land's squares are there for your opponent too.
    const special = covered(duel, move.placements);
    for (const s of special) if (s.kind === "gold") points += GOLD;
    if (special.some((s) => s.kind === "half")) points *= 1.5;
    if (duel.mode === "combat" && special.some((s) => s.kind === "camp"))
      duel.foe.hp = Math.min(duel.foe.maxHp, duel.foe.hp + CAMP);
    if (duel.mode === "combat") {
      points = Math.max(1, Math.round(points * duel.foe.power));
      // Its temper grows by one every turn, up to a limit.
      if (boss === "rage" || boss === "storm") points += Math.min(8, Math.floor(duel.turn / 2));
      if (duel.chilled) {
        points = 0;
        bonuses.push({ source: "frost", text: "0" });
      }
      if (has(loadout, "wool")) {
        points = Math.max(0, points - 2);
        bonuses.push({ source: "wool", text: "-2" });
      }
      if (has(loadout, "mittens")) {
        points = Math.max(0, points - 1);
        bonuses.push({ source: "mittens", text: "-1" });
      }
      if (points > 0) signal(duel, "attacked", loadout, rng);
      if (boss === "drain") duel.foe.hp = Math.min(duel.foe.maxHp, duel.foe.hp + points);
      if (loadout) {
        loadout.warmth = Math.max(0, loadout.warmth - points);
        if (!loadout.warmth && has(loadout, "phoenix")) {
          loadout.warmth = 40;
          loadout.charms = loadout.charms.filter((c) => c !== "phoenix");
          duel.note = "phoenix";
        }
        if (!loadout.warmth) duel.over = "lost";
      }
    } else duel.scores[1] += points;
    duel.scoreless = 0;
    duel.last = {
      who: 1,
      word: move.word,
      points,
      bonuses,
      cells: move.placements.map((p) => p.cell),
    };
    draw(duel, 1, RACK, rng);
  } else {
    duel.scoreless++;
    duel.note = "foepass";
    // Put the rack back and try other letters next time.
    const old = duel.foeRack.splice(0);
    draw(duel, 1, RACK, rng);
    if (duel.mode === "classic") {
      duel.bag.push(...old);
      shuffle(rng, duel.bag);
      draw(duel, 1, RACK, rng);
    }
  }
  duel.chilled = false;
  if (boss === "thief" && duel.rack.length && !duel.over)
    replace(duel, new Set([duel.rack[int(rng, duel.rack.length)].id]), rng, loadout);
  if (freezes(boss) && duel.rack.length) duel.iced = duel.rack[int(rng, duel.rack.length)].id;
  sweep(duel);
  checkClassic(duel);
  weather(duel, rng);
}

/** The strongest word the player could play now. */
export function insight(duel: Duel, dict: Dictionary, boss?: BossRule) {
  const rack = duel.rack.filter((t) => t.id !== duel.iced);
  return bestMove(duel.board, rack, dict, duel.lang, rulesFor(duel, boss));
}

