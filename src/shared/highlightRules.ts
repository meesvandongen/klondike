/* ---------- Hover highlight rules ----------
 *
 * Which cards relate to the card under the mouse. Plain functions with
 * no UI dependencies, shared by the web games (shared/highlight.ts) and
 * the desktop renderer (desktop/board.js).
 *
 *   "match" (blue)   — same rank
 *   "onto"  (green)  — a card it can be played on or paired with
 *   "from"  (purple) — a card that can be played on it
 */

import type { Card } from "./types";
import { SUIT_COLOR, rankValue } from "./deck";

export type Highlight = "match" | "onto" | "from";
export type HighlightRule = (hovered: Card, other: Card) => Highlight | null;

/** How long the mouse must rest on a card before highlights appear. */
export const HOVER_DELAY_MS = 2000;

/* ---------- Rule presets ---------- */

const v = (c: Card) => rankValue(c.rank);
const oppositeColour = (a: Card, b: Card) => SUIT_COLOR[a.suit] !== SUIT_COLOR[b.suit];

/** Klondike / FreeCell: same rank, plus alternate-colour tableau partners:
 *  the cards it can go on and the cards that can go on it. */
export const alternatingBuildRule: HighlightRule = (h, c) => {
  if (c.rank === h.rank) return "match";
  if (!oppositeColour(c, h)) return null;
  if (v(c) === v(h) + 1) return "onto";
  if (v(c) === v(h) - 1) return "from";
  return null;
};

/** Spider: any card one rank above (it goes there) or below (goes on it). */
export const anySuitBuildRule: HighlightRule = (h, c) => {
  if (v(c) === v(h) + 1) return "onto";
  if (v(c) === v(h) - 1) return "from";
  return null;
};

/** Pyramid: cards that pair with it to make 13. */
export const pairsTo13Rule: HighlightRule = (h, c) =>
  v(h) + v(c) === 13 ? "onto" : null;

/** TriPeaks: cards one rank above or below, optionally wrapping K↔A.
 *  Either can follow the other in a chain, so both are "onto". */
export function adjacentRankRule(wrap: () => boolean): HighlightRule {
  return (h, c) => {
    const d = Math.abs(v(c) - v(h));
    return d === 1 || (wrap() && d === 12) ? "onto" : null;
  };
}
