/* ---------- Hover highlighting ----------
 *
 * While the mouse rests on a face-up card, other face-up cards that
 * relate to it are outlined. Each game decides what "related" means
 * by registering a rule (see the presets below):
 *
 *   "match" — same rank (e.g. the other aces in FreeCell)
 *   "link"  — a card it can be played on or paired with
 *
 * Hover is tracked at the document level from mouse movement, so the
 * highlight follows the card actually under the pointer even after the
 * board re-renders. Touch and pen input never highlights, and any
 * press or drag clears it.
 */

import { createSignal } from "solid-js";
import type { Card } from "./types";
import { SUIT_COLOR, rankValue } from "./deck";
import { dragVisual } from "./drag";

export type Highlight = "match" | "link";
export type HighlightRule = (hovered: Card, other: Card) => Highlight | null;

const [hovered, setHovered] = createSignal<Card | null>(null, { ownedWrite: true });
// Games set this from saved options while their App component is
// being created, so writes inside an owned scope are expected here.
const [enabled, setEnabledSignal] = createSignal(true, { ownedWrite: true });
let rule: HighlightRule | null = null;
let installed = false;

/** Card elements -> the card they currently show. Filled in by <Card>. */
const cardOfEl = new WeakMap<Element, () => Card>();

export function registerCardEl(el: Element, card: () => Card): void {
  cardOfEl.set(el, card);
}

// Plain mirror of `enabled`: Solid batches signal writes, so a read right
// after setHighlightEnabled() (e.g. when saving options) would be stale.
let enabledNow = true;

export function highlightEnabled(): boolean {
  return enabledNow;
}

export function setHighlightEnabled(on: boolean): void {
  enabledNow = on;
  setEnabledSignal(on);
  if (!on) setHovered(null);
}

/** Reactive: the highlight a given card should show right now. */
export function highlightOf(card: Card): Highlight | null {
  const h = hovered();
  if (!h || !rule || !enabled() || dragVisual()) return null;
  if (h.id === card.id || !card.faceUp) return null;
  return rule(h, card);
}

function update(e: PointerEvent): void {
  if (e.pointerType !== "mouse" || e.buttons !== 0) {
    setHovered(null);
    return;
  }
  const el = (e.target as Element | null)?.closest?.(".card[data-card-id]");
  const card = el ? cardOfEl.get(el)?.() : undefined;
  const next = card && card.faceUp ? card : null;
  if (next?.id !== hovered()?.id) setHovered(next);
}

/** Enable hover highlighting for this page with the given rule. */
export function installHighlight(r: HighlightRule): void {
  rule = r;
  if (installed) return;
  installed = true;
  document.addEventListener("pointermove", update, { passive: true });
  document.addEventListener("pointerdown", () => setHovered(null), true);
  document.documentElement.addEventListener("pointerleave", () => setHovered(null));
  window.addEventListener("blur", () => setHovered(null));
}

/* ---------- Rule presets ---------- */

const v = (c: Card) => rankValue(c.rank);
const oppositeColour = (a: Card, b: Card) => SUIT_COLOR[a.suit] !== SUIT_COLOR[b.suit];

/** Klondike / FreeCell: same rank, plus alternate-colour build partners
 *  (the cards it can go on, and the cards that can go on it). */
export const alternatingBuildRule: HighlightRule = (h, c) => {
  if (c.rank === h.rank) return "match";
  if (Math.abs(v(c) - v(h)) === 1 && oppositeColour(c, h)) return "link";
  return null;
};

/** Spider: any card one rank above or below. */
export const anySuitBuildRule: HighlightRule = (h, c) =>
  Math.abs(v(c) - v(h)) === 1 ? "link" : null;

/** Pyramid: cards that pair with it to make 13. */
export const pairsTo13Rule: HighlightRule = (h, c) =>
  v(h) + v(c) === 13 ? "link" : null;

/** TriPeaks: cards one rank above or below, optionally wrapping K↔A. */
export function adjacentRankRule(wrap: () => boolean): HighlightRule {
  return (h, c) => {
    const d = Math.abs(v(c) - v(h));
    return d === 1 || (wrap() && d === 12) ? "link" : null;
  };
}
