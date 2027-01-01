// The opponent: every legal word is generated from the word graph (after Appel
// and Jacobson), then one is chosen to match the opponent's skill.
import { analyse, isEmpty, CENTER, SIZE } from "./board";
import type { Board, Placement, ScoreRules } from "./board";
import { child, END, isFamiliar, LAST, type Dictionary, type Lang } from "./words";
import type { Tile } from "./tiles";
import { valueOf } from "./tiles";
import { next, type Rng } from "./rng";

export interface Move {
  placements: Placement[];
  word: string;
  score: number;
  common: boolean;
}

export interface Skill {
  /** 0 picks at random among modest words, 1 always plays the best. */
  sharpness: number;
  /** Longest word this opponent thinks of. */
  reach: number;
  /** Sticks to everyday words. */
}

const ANY = (1 << 26) - 1;

// Which letters each empty cell accepts without breaking the crossing word.
function crossChecks(board: Board, dict: Dictionary, other: number): Int32Array {
  const allowed = new Int32Array(SIZE * SIZE).fill(ANY);
  for (let cell = 0; cell < SIZE * SIZE; cell++) {
    if (board[cell]) {
      allowed[cell] = 0;
      continue;
    }
    const line = other === 1 ? cell % SIZE : Math.floor(cell / SIZE);
    let before = "";
    let after = "";
    for (let i = 1; line - i >= 0 && board[cell - i * other]; i++)
      before = board[cell - i * other]!.as + before;
    for (let i = 1; line + i < SIZE && board[cell + i * other]; i++)
      after += board[cell + i * other]!.as;
    if (!before && !after) continue;
    let mask = 0;
    let node = dict.root;
    for (let i = 0; i < before.length && node; i++)
      node = child(dict, node, before.charCodeAt(i) - 65) >>> 8;
    for (let i = node; node; i++) {
      const edge = dict.edges[i];
      let at = edge;
      for (let j = 0; j < after.length && at; j++)
        at = child(dict, at >>> 8, after.charCodeAt(j) - 65);
      if (at & END) mask |= 1 << (edge & 31);
      if (edge & LAST) break;
    }
    allowed[cell] = mask;
  }
  return allowed;
}

/** All moves the rack can make, unsorted. */
export function findMoves(
  board: Board,
  rack: Tile[],
  dict: Dictionary,
  lang: Lang,
  rules: ScoreRules = {},
  reach = SIZE,
): Move[] {
  const moves = new Map<string, Move>();
  const opening = isEmpty(board);
  const used = rack.map(() => false);
  const placed: Placement[] = [];

  for (const [step, other] of [
    [1, SIZE],
    [SIZE, 1],
  ]) {
    // An empty board reads the same both ways.
    if (opening && step !== 1) continue;
    const allowed = crossChecks(board, dict, other);
    const anchor = (cell: number) => {
      if (board[cell]) return false;
      if (opening) return cell === CENTER;
      const col = cell % SIZE;
      return !!(
        (col > 0 && board[cell - 1]) ||
        (col < SIZE - 1 && board[cell + 1]) ||
        board[cell - SIZE] ||
        board[cell + SIZE]
      );
    };
    for (let line = 0; line < SIZE; line++) {
      const cellAt = (i: number) => (step === 1 ? line * SIZE + i : i * SIZE + line);
      for (let start = 0; start < SIZE - 1; start++) {
        if (start > 0 && board[cellAt(start - 1)]) continue;
        // Skip starts that cannot reach an anchor with the tiles in hand.
        let reachable = false;
        for (let i = start, free = rack.length; i < SIZE && !reachable; i++) {
          const cell = cellAt(i);
          if (board[cell]) reachable = true;
          else if (!free--) break;
          else if (anchor(cell)) reachable = true;
        }
        if (!reachable) continue;
        extend(cellAt, start, start, dict.root, "", false, allowed, anchor);
      }
    }
  }

  function extend(
    cellAt: (i: number) => number,
    start: number,
    at: number,
    node: number,
    word: string,
    anchored: boolean,
    allowed: Int32Array,
    anchor: (cell: number) => boolean,
  ) {
    if (!node || at >= SIZE || word.length >= reach) return;
    const cell = cellAt(at);
    const here = board[cell];
    const follow = (edge: number, letter: string, linked: boolean) => {
      const spelled = word + letter;
      const done = at + 1 >= SIZE || !board[cellAt(at + 1)];
      if (edge & END && linked && done && placed.length && spelled.length > 1)
        record(spelled);
      extend(cellAt, start, at + 1, edge >>> 8, spelled, linked, allowed, anchor);
    };
    if (here) {
      const edge = child(dict, node, here.as.charCodeAt(0) - 65);
      if (edge) follow(edge, here.as, true);
      return;
    }
    const linked = anchored || anchor(cell);
    const tried = new Set<string>();
    for (let r = 0; r < rack.length; r++) {
      const tile = rack[r];
      const kind = tile.letter;
      if (used[r] || tried.has(kind)) continue;
      tried.add(kind);
      used[r] = true;
      const play = (edge: number) => {
        const letter = String.fromCharCode(65 + (edge & 31));
        placed.push({ cell, tile, as: letter });
        follow(edge, letter, linked);
        placed.pop();
      };
      if (tile.letter === "?") {
        for (let i = node; ; i++) {
          const edge = dict.edges[i];
          if (allowed[cell] & (1 << (edge & 31))) play(edge);
          if (edge & LAST) break;
        }
      } else {
        const letter = tile.letter.charCodeAt(0) - 65;
        const edge = allowed[cell] & (1 << letter) ? child(dict, node, letter) : 0;
        if (edge) play(edge);
      }
      used[r] = false;
    }
  }

  function record(word: string) {
    // A single tile can be found twice, once per direction.
    const key = placed
      .map((p) => p.cell + p.as + p.tile.id)
      .sort()
      .join();
    if (moves.has(key)) return;
    const result = analyse(board, placed, dict, lang, rules);
    if (result.error) return;
    const common = result.words.every((w) => isFamiliar(dict, w.word));
    moves.set(key, { placements: [...placed], word, score: result.score, common });
  }

  return [...moves.values()];
}

// Keeping blanks, S and a balanced rack is worth more than a few points now.
function leave(rack: Tile[], move: Move, lang: Lang): number {
  const gone = new Set(move.placements.map((p) => p.tile.id));
  let value = 0;
  let vowels = 0;
  let count = 0;
  const seen = new Set<string>();
  for (const tile of rack) {
    if (gone.has(tile.id)) continue;
    count++;
    if (tile.letter === "?") value += 12;
    if (tile.letter === "S" || (lang === "nl" && tile.letter === "N")) value += 3;
    if ("AEIOU".includes(tile.letter)) vowels++;
    if (seen.has(tile.letter)) value -= 2;
    seen.add(tile.letter);
    if (valueOf(lang, tile.letter) >= 5) value -= 2;
  }
  return value - Math.abs(vowels - count * 0.45) * 1.5;
}

export function chooseMove(
  moves: Move[],
  rack: Tile[],
  lang: Lang,
  skill: Skill,
  rng: Rng,
): Move | undefined {
  // An opponent never plays a word you are unlikely to know, at any strength.
  const pool = moves.filter((m) => m.common);
  if (!pool.length) return;
  const rank = (m: Move) =>
    m.score + (skill.sharpness > 0.85 ? leave(rack, m, lang) * 0.6 : 0);
  const sorted = pool.map((m) => [rank(m), m] as const).sort((a, b) => b[0] - a[0]);
  // Weaker opponents settle for a word further down the list.
  const slack = 1 - skill.sharpness;
  const at = Math.floor(sorted.length * slack * slack * (0.35 + 0.65 * next(rng)));
  return sorted[Math.min(sorted.length - 1, at)][1];
}

/** The strongest play with familiar words, or failing that any: the hint. */
export function bestMove(
  board: Board,
  rack: Tile[],
  dict: Dictionary,
  lang: Lang,
  rules: ScoreRules = {},
): Move | undefined {
  const moves = findMoves(board, rack, dict, lang, rules);
  const familiar = moves.filter((m) => m.common);
  let best: Move | undefined;
  for (const move of familiar.length ? familiar : moves)
    if (!best || move.score > best.score) best = move;
  return best;
}

