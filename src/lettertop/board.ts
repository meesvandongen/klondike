import { isWord, type Dictionary, type Lang } from "./words";
import { letterValue, type Tile } from "./tiles";

export const SIZE = 11;
export const CENTER = 60;

export interface Placed extends Tile {
  /** The letter this tile shows; differs from `letter` only for blanks. */
  as: string;
  owner: 0 | 1;
}

export type Board = (Placed | null)[];
export type Premium = "" | "DL" | "TL" | "DW" | "TW" | "ST";

// Our own 11×11 layout, mirrored in both directions. One quadrant, row by row.
const quadrant = [
  ["TW", "", "", "DL", "", ""],
  ["", "DW", "", "", "", "TL"],
  ["", "", "DW", "", "DL", ""],
  ["DL", "", "", "TL", "", ""],
  ["", "", "DL", "", "DL", ""],
  ["", "TL", "", "", "", "ST"],
] as const;

export function premiumAt(cell: number): Premium {
  const row = Math.floor(cell / SIZE);
  const col = cell % SIZE;
  return quadrant[Math.min(row, SIZE - 1 - row)][Math.min(col, SIZE - 1 - col)];
}

/** A wild layout: the same kinds of square, mirrored, but somewhere else. */
export function wildLayout(pick: <T>(items: T[]) => T[]): Premium[] {
  const specials = quadrant.flat().filter((p) => p && p !== "ST") as Premium[];
  const spots: [number, number][] = [];
  // Not on the middle row or column, so the opening word cannot reach a big one.
  for (let row = 0; row < 5; row++) for (let col = 0; col < 5; col++) spots.push([row, col]);
  const chosen = pick(spots);
  const own = Array.from({ length: 6 }, () => Array<Premium>(6).fill(""));
  // Triples stay out on the edge, where reaching them takes doing.
  const rim = chosen.findIndex(([row, col]) => !row || !col);
  chosen.unshift(...chosen.splice(rim, 1));
  [...specials].sort((a, b) => Number(b === "TW") - Number(a === "TW")).forEach((premium, i) => (own[chosen[i][0]][chosen[i][1]] = premium));
  own[5][5] = "ST";
  return Array.from({ length: SIZE * SIZE }, (_, cell) => {
    const row = Math.floor(cell / SIZE);
    const col = cell % SIZE;
    return own[Math.min(row, SIZE - 1 - row)][Math.min(col, SIZE - 1 - col)];
  });
}

export const premiumOf = (layout: Premium[] | undefined, cell: number) =>
  layout ? layout[cell] : premiumAt(cell);

export const emptyBoard = (): Board => Array.from({ length: SIZE * SIZE }, () => null);
export const isEmpty = (board: Board) => board.every((cell) => !cell);
export const fill = (board: Board) => board.filter(Boolean).length / board.length;

export interface Placement {
  cell: number;
  tile: Tile;
  as: string;
}

export interface FormedWord {
  word: string;
  cells: number[];
  /** Cells covered by this move, as opposed to letters already there. */
  fresh: number[];
  score: number;
}

export type MoveError = "none" | "line" | "gap" | "center" | "connect" | "short" | "word" | "snow";

export interface Analysis {
  error: MoveError | null;
  words: FormedWord[];
  /** The main word first, then cross words. */
  score: number;
  horizontal: boolean;
  /** The first word that is not in the dictionary. */
  invalid?: string;
}

export interface ScoreRules {
  /** Letters that score nothing. */
  silent?: (letter: string) => boolean;
  /** Premium squares that have frozen over. */
  frozen?: boolean;
  /** Where the premium squares are, if not in their usual places. */
  layout?: Premium[];
  /** Two separate words may be laid in one turn. */
  split?: boolean;
  /** A tile may go on top of a different letter. */
  stack?: boolean;
  /** Squares under snow: nothing goes there, and words end at its edge. */
  snow?: number[];
}

export function analyse(
  board: Board,
  placements: Placement[],
  dict: Dictionary,
  lang: Lang,
  rules: ScoreRules = {},
): Analysis {
  const whole = single(board, placements, dict, lang, rules);
  if (!rules.split || (whole.error !== "line" && whole.error !== "gap") || placements.length > 10) return whole;
  // Try every way of dealing the tiles into a first word and a second.
  let best: Analysis | undefined;
  for (let mask = 1; mask < (1 << placements.length) - 1; mask++) {
    const first = placements.filter((_, i) => mask & (1 << i));
    const a = single(board, first, dict, lang, rules);
    if (a.error) continue;
    const next = [...board];
    for (const p of first) next[p.cell] = { ...p.tile, as: p.as, owner: 0 };
    const second = single(next, placements.filter((_, i) => !(mask & (1 << i))), dict, lang, rules);
    if (second.error) continue;
    const score = a.score + second.score;
    if (!best || score > best.score)
      best = { error: null, words: [...a.words, ...second.words], score, horizontal: a.horizontal };
  }
  return best ?? whole;
}

function single(
  board: Board,
  placements: Placement[],
  dict: Dictionary,
  lang: Lang,
  rules: ScoreRules = {},
): Analysis {
  const fail = (error: MoveError, invalid?: string): Analysis => ({
    error,
    words: [],
    score: 0,
    horizontal: true,
    invalid,
  });
  if (!placements.length) return fail("none");
  const added = new Map(placements.map((p) => [p.cell, p]));
  if (added.size !== placements.length) return fail("none");
  if (placements.some((p) => rules.snow?.includes(p.cell))) return fail("snow");
  // Only a different letter can go on top of one that is there.
  if (placements.some((p) => board[p.cell] && (!rules.stack || board[p.cell]!.as === p.as))) return fail("none");
  const occupied = (cell: number) => !!board[cell] || added.has(cell);
  const rows = new Set(placements.map((p) => Math.floor(p.cell / SIZE)));
  const cols = new Set(placements.map((p) => p.cell % SIZE));
  if (rows.size > 1 && cols.size > 1) return fail("line");

  // The cells of the unbroken line through `cell`, one step at a time.
  const run = (cell: number, step: number) => {
    const sameLine = (a: number, b: number) =>
      step === 1 ? Math.floor(a / SIZE) === Math.floor(b / SIZE) : true;
    let start = cell;
    while (start - step >= 0 && sameLine(start - step, cell) && occupied(start - step))
      start -= step;
    const cells = [];
    for (let at = start; at < SIZE * SIZE && sameLine(at, cell) && occupied(at); at += step)
      cells.push(at);
    return cells;
  };

  const first = placements[0].cell;
  let horizontal = rows.size === 1;
  // A single tile reads in whichever direction forms the longer word.
  if (placements.length === 1) horizontal = run(first, 1).length >= run(first, SIZE).length;
  const step = horizontal ? 1 : SIZE;
  const main = run(first, step);
  if (placements.some((p) => !main.includes(p.cell))) return fail("gap");
  if (isEmpty(board)) {
    if (!added.has(CENTER)) return fail("center");
  } else {
    const touches = placements.some((p) => {
      const col = p.cell % SIZE;
      return (
        board[p.cell] ||
        (col > 0 && board[p.cell - 1]) ||
        (col < SIZE - 1 && board[p.cell + 1]) ||
        board[p.cell - SIZE] ||
        board[p.cell + SIZE]
      );
    });
    if (!touches) return fail("connect");
  }
  if (main.length < 2) return fail("short");

  const lines = [main];
  for (const p of placements) {
    const cross = run(p.cell, horizontal ? SIZE : 1);
    if (cross.length > 1) lines.push(cross);
  }
  const words: FormedWord[] = [];
  for (const cells of lines) {
    let word = "";
    let sum = 0;
    let multiplier = 1;
    const fresh: number[] = [];
    for (const cell of cells) {
      const p = added.get(cell);
      const tile = p ? p.tile : board[cell]!;
      const letter = p ? p.as : board[cell]!.as;
      word += letter;
      let value = rules.silent?.(letter) ? 0 : letterValue(lang, tile);
      if (p) {
        fresh.push(cell);
        // A square already built on has given its bonus.
        const premium = rules.frozen || board[cell] ? "" : premiumOf(rules.layout, cell);
        if (premium === "DL") value *= 2;
        if (premium === "TL") value *= 3;
        if (premium === "DW" || premium === "ST") multiplier *= 2;
        if (premium === "TW") multiplier *= 3;
      }
      sum += value;
    }
    words.push({ word, cells, fresh, score: sum * multiplier });
  }
  const wrong = words.find((w) => !isWord(dict, w.word));
  return {
    error: wrong ? "word" : null,
    invalid: wrong?.word,
    words,
    score: words.reduce((sum, w) => sum + w.score, 0),
    horizontal,
  };
}
