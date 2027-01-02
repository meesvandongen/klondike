// Everything an amulet or a magic tile can hang on: moments that happen, states
// that hold, and shapes of a word. Each one here is detected, and tested.
import type { Premium } from "./board";
import { isVowel } from "./tiles";

/** Something that happens. The rules note each one as it does. */
export const moments = [
  // A tile.
  "drawn", "played", "rested", "swapped", "builtOn", "added", "removed",
  // A turn.
  "scored", "premium", "passed", "swapUsed", "hinted", "turnEnd", "attacked",
  // A duel.
  "duelStart", "firstWord", "thirdTurn", "bagOut", "avalanche", "duelWon",
  // The climb.
  "amuletGained", "bossBeaten", "newRegion",
] as const;
export type Moment = (typeof moments)[number];

/** Something that holds right now. */
export interface States {
  tileOnBoard: number;
  tileOnRack: number;
  warmthLow: boolean;
  warmthFull: boolean;
  foeBelowHalf: boolean;
  smallBag: boolean;
  amulets: number;
  /** How big your snowball has rolled. */
  snowball: number;
}

/** What is known about the word being laid. */
export interface ScoreContext {
  lang: "nl" | "en";
  /** The coloured squares your tiles land on. */
  covered: Premium[];
  /** Every word formed, the main word first. */
  words: string[];
  horizontal: boolean;
  placed: string[];
  rackSize: number;
  /** The player's turn in this duel, from 0. */
  turn: number;
  /** Words you have already played this duel. */
  wordsPlayed: number;
  /** Whether it builds on a letter your opponent laid. */
  extendsFoe: boolean;
  states: States;
}

const main = (c: ScoreContext) => c.words[0];
const vowels = (word: string) => word.split("").filter(isVowel);

/** The shape of a word, or of the way it is laid. */
export const shapes = {
  vowelStart: (c: ScoreContext) => isVowel(main(c)[0]),
  endsNST: (c: ScoreContext) => /[NST]$/.test(main(c)),
  firstIsLast: (c: ScoreContext) => main(c)[0] === main(c)[main(c).length - 1],
  short: (c: ScoreContext) => main(c).length <= 3,
  long: (c: ScoreContext) => main(c).length >= 5,
  double: (c: ScoreContext) => /(.)\1/.test(main(c)),
  rare: (c: ScoreContext) => /[JQXYZ]/.test(main(c)),
  allDifferent: (c: ScoreContext) => new Set(main(c)).size === main(c).length,
  threeVowels: (c: ScoreContext) => vowels(main(c)).length >= 3,
  oneVowel: (c: ScoreContext) => vowels(main(c)).length >= 2 && new Set(vowels(main(c))).size === 1,
  threeConsonants: (c: ScoreContext) => /[^AEIOU]{3}/.test(main(c)),
  ij: (c: ScoreContext) => main(c).includes("IJ"),
  alphabetical: (c: ScoreContext) => main(c).split("").sort().join("") === main(c),
  across: (c: ScoreContext) => c.horizontal,
  down: (c: ScoreContext) => !c.horizontal,
  crossWords: (c: ScoreContext) => c.words.length > 1,
  tileCount: (c: ScoreContext) => c.placed.length,
  extendsFoe: (c: ScoreContext) => c.extendsFoe,
};
export type Shape = keyof typeof shapes;

/** What a condition may do when its moment comes. */
export interface Hands {
  warm(amount: number): void;
  /** The tile that caused it gains letter value for the rest of the climb. */
  grow(amount: number): void;
  /** Your snowball picks up more. */
  roll(): void;
  /** You play again straight away, once a turn. */
  again(): void;
  /** A plain tile in your bag turns magic. */
  bless(): void;
}

export interface Trigger {
  on: Moment;
  when?: (context: ScoreContext) => boolean;
  act: (hands: Hands) => void;
}
