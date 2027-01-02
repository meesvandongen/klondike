import type { Lang } from "./words";

export type Enchant = "flame" | "frost" | "heart" | "echo" | "sharp" | "ember" | "growing" | "seed" | "anchor";

export interface Tile {
  id: number;
  /** Upper case letter, or "?" for a blank. */
  letter: string;
  /** A special tile, won on a steep path. */
  enchant?: Enchant;
  /** Letter value it has gathered over the climb. */
  bonus?: number;
  /** Drawn into your opening rack every duel. */
  keep?: boolean;
}

// Per language: letter, how many in a full bag, and its value.
const table: Record<Lang, string> = {
  nl: "A6:1 B2:3 C2:5 D5:2 E18:1 F2:4 G3:3 H2:4 I4:1 J2:4 K3:3 L3:3 M3:3 N10:1 O6:1 P2:3 Q1:10 R5:2 S5:2 T5:2 U3:4 V2:4 W2:5 X1:8 Y1:8 Z2:4 ?2:0",
  en: "A9:1 B2:3 C2:3 D4:2 E12:1 F2:4 G3:2 H2:4 I9:1 J1:8 K1:5 L4:1 M2:3 N6:1 O8:1 P2:3 Q1:10 R6:1 S4:1 T6:1 U4:1 V2:4 W2:4 X1:8 Y2:4 Z1:10 ?2:0",
};

// A smaller, friendlier bag for the climb.
const starter: Record<Lang, string> = {
  nl: "A5 B1 D3 E10 F1 G2 H1 I3 J1 K2 L2 M2 N6 O4 P2 R4 S4 T4 U2 V1 W1 Z1 ?1",
  en: "A5 B1 C1 D2 E8 F1 G2 H1 I5 K1 L3 M2 N4 O4 P2 R4 S4 T4 U2 V1 W1 Y1 ?1",
};

const parse = (text: string) =>
  text.split(" ").map((entry) => {
    const [head, value] = entry.split(":");
    return { letter: head[0], count: Number(head.slice(1)), value: Number(value ?? 0) };
  });

const values: Record<Lang, Record<string, number>> = { nl: {}, en: {} };
for (const lang of ["nl", "en"] as const)
  for (const { letter, value } of parse(table[lang])) values[lang][letter] = value;

const SHARP = 6;

export function letterValue(lang: Lang, tile: Tile): number {
  // A blank scores nothing, whatever letter it stands for.
  const base = tile.letter === "?" ? 0 : values[lang][tile.letter];
  return base + (tile.bonus ?? 0) + (tile.enchant === "sharp" ? SHARP : 0);
}

export function valueOf(lang: Lang, letter: string): number {
  return values[lang][letter] ?? 0;
}

function build(entries: { letter: string; count: number }[], from: number): Tile[] {
  const tiles: Tile[] = [];
  for (const { letter, count } of entries)
    for (let i = 0; i < count; i++) tiles.push({ id: from + tiles.length, letter });
  return tiles;
}

export const fullBag = (lang: Lang, from = 0) => build(parse(table[lang]), from);
export const starterBag = (lang: Lang) => build(parse(starter[lang]), 1);
export const isVowel = (letter: string) => "AEIOU".includes(letter);
