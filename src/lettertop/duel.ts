// One word duel: a shared board, two racks, turn by turn.
import { analyse, emptyBoard, fill } from "./board";
import type { Analysis, Board, Placement, ScoreRules } from "./board";
import { bestMove, chooseMove, findMoves, type Skill } from "./ai";
import { charm, type BossRule, type ScoreContext } from "./content";
import { fullBag, isVowel, letterValue, type Tile } from "./tiles";
import type { Dictionary, Lang } from "./words";
import { int, shuffle, type Rng } from "./rng";

export const RACK = 7;

export interface Bonus {
  /** A charm id, or a feat: "many", "bingo", "long" or "words". */
  source: string;
  text: string;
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
}

/** What a climb brings into a duel. */
export interface Loadout {
  charms: string[];
  warmth: number;
  maxWarmth: number;
  bag: Tile[];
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

function draw(duel: Duel, side: 0 | 1, size: number, rng: Rng) {
  const rack = side ? duel.foeRack : duel.rack;
  while (rack.length < size) {
    // Classic games share one bag that runs out.
    const bag = duel.mode === "classic" || !side ? duel.bag : duel.foeBag;
    if (!bag.length) {
      if (duel.mode === "classic") return;
      if (side) duel.foeBag = shuffle(rng, fullBag(duel.lang, 10000 + int(rng, 1e6)));
      else if (duel.discard.length) duel.bag = shuffle(rng, duel.discard.splice(0));
      else return;
      continue;
    }
    rack.push(bag.pop()!);
  }
}

export function newDuel(options: {
  mode: Duel["mode"];
  lang: Lang;
  foe: Duel["foe"];
  rng: Rng;
  loadout?: Loadout;
}): Duel {
  const { mode, lang, foe, rng, loadout } = options;
  const source = loadout ? loadout.bag.map((t) => ({ ...t })) : fullBag(lang);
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
  };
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
  const analysis = analyse(duel.board, placements, dict, duel.lang, scoreRules(boss));
  const bonuses: Bonus[] = [];
  if (analysis.error && analysis.error !== "word")
    return { ...analysis, total: 0, bonuses, blocked: false };
  const ctx: ScoreContext = {
    lang: duel.lang,
    words: analysis.words.map((w) => w.word),
    horizontal: analysis.horizontal,
    placed: placements.map((p) => p.as),
    rackSize: rackSize(loadout),
    turn: duel.turn,
  };
  let total = analysis.score;
  for (const feat of feats(placements.length, ctx.words)) {
    total += feat.points;
    bonuses.push({ source: feat.source, text: "+" + feat.points });
  }
  for (const p of placements)
    if (p.tile.enchant === "flame") {
      total += 12;
      bonuses.push({ source: "flame", text: "+12" });
    }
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
      bonuses.push({ source: c.id, text: "×" + factor });
    }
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
  for (const p of placements) duel.board[p.cell] = { ...p.tile, as: p.as, owner: who };
}

// A crowded or stuck board is swept clean so the duel can go on.
function sweep(duel: Duel) {
  if (duel.mode !== "combat" || duel.over) return;
  if (fill(duel.board) < 0.45 && duel.scoreless < 3) return;
  for (const tile of duel.board)
    if (tile?.owner === 0)
      duel.discard.push({ id: tile.id, letter: tile.letter });
  duel.board = emptyBoard();
  duel.scoreless = 0;
  duel.note = "avalanche";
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
  if (duel.mode === "combat") {
    duel.foe.hp = Math.max(0, duel.foe.hp - result.total);
    if (!duel.foe.hp) duel.over = "won";
  } else duel.scores[0] += result.total;
  replace(duel, used, rng, loadout);
  duel.toMove = 1;
  checkClassic(duel);
  return true;
}

/** Give up the turn: the whole rack goes back and a new one is drawn. */
export function passTurn(duel: Duel, rng: Rng, loadout?: Loadout) {
  if (duel.over || duel.toMove !== 0) return;
  duel.note = "";
  duel.last = null;
  duel.iced = null;
  duel.scoreless++;
  duel.turn++;
  if (duel.mode === "combat") redraw(duel, duel.rack.map((t) => t.id), rng, loadout);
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
  // Foes never benefit from the player's charms.
  const rules: ScoreRules = { frozen: freezes(boss) };
  const moves = findMoves(duel.board, duel.foeRack, dict, duel.lang, rules, duel.foe.skill.reach);
  const move = chooseMove(moves, duel.foeRack, duel.lang, duel.foe.skill, rng);
  if (move) {
    // Every word the move makes, read before its tiles are on the board.
    const words = analyse(duel.board, move.placements, dict, duel.lang, rules).words.map((w) => w.word);
    const used = new Set(move.placements.map((p) => p.tile.id));
    duel.foeRack = duel.foeRack.filter((t) => !used.has(t.id));
    lay(duel, move.placements, 1);
    let points = move.score;
    const bonuses: Bonus[] = [];
    for (const feat of feats(move.placements.length, words)) points += feat.points;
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
}

/** The strongest word the player could play now. */
export function insight(duel: Duel, dict: Dictionary, boss?: BossRule) {
  const rack = duel.rack.filter((t) => t.id !== duel.iced);
  return bestMove(duel.board, rack, dict, duel.lang, scoreRules(boss));
}

