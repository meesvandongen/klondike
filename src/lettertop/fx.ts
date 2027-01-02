// What a word feels like: orbs that fly to whoever is hit, the blow itself, a
// shake and a cheer that grow with the damage. Everything follows from the
// effects in the application state and the clock.
import { source } from "./content";
import { cream, gold, red, type Canvas, type Layer } from "./draw";
import type { App, Effect } from "./game";

/** From the word being played to the blow, in milliseconds. */
export const FLIGHT = { mine: 750, foe: 1100 };
export const AFTERMATH = 800;

// The count before your blow: the letters, then each bonus in turn.
const COUNT = { letters: 500, bonus: 420, rest: 350 };
export const bonusAt = (i: number) => COUNT.letters + i * COUNT.bonus;
export const tallyTime = (bonuses: number) => bonusAt(bonuses) + COUNT.rest;

/** The total after each bonus, in the order the rules apply them. */
export function runningTotals(base: number, bonuses: { text: string }[]) {
  let total = base;
  const fractions: Record<string, number> = { "¼": 0.25, "½": 0.5, "¾": 0.75 };
  return bonuses.map(({ text }) => {
    const digits = text.slice(1);
    const amount = (parseInt(digits, 10) || 0) + (fractions[digits.slice(-1)] ?? 0);
    total = text === "½" ? total / 2 : text[0] === "×" ? total * amount : total + amount;
    return Math.round(total);
  });
}

const clamp = (p: number) => Math.max(0, Math.min(1, p));
export const progress = (e: Effect, now: number) => clamp((now - e.start) / e.duration);
export const smooth = (p: number) => p * p * (3 - 2 * p);
/** The effect of this kind that has begun, if any; later ones still wait. */
export const live = (app: App, kind: Effect["kind"], now: number) =>
  app.effects.find((e) => e.kind === kind && now >= e.start);

/** 0 for a modest word up to 3 for a huge one. */
export const tier = (points: number) => (points >= 45 ? 3 : points >= 30 ? 2 : points >= 20 ? 1 : 0);

/** A health bar's value: unchanged until the blow lands, then draining. */
export function drained(app: App, kind: "hit" | "hurt", value: number, now: number) {
  const e = app.effects.find((x) => x.kind === kind);
  if (!e || e.from === undefined) return { value, ghost: value };
  if (now < e.start) return { value: e.from, ghost: e.from };
  // The bar drops at once; a pale trail follows it down.
  const trail = smooth(clamp((now - e.start - 200) / 600));
  return { value, ghost: e.from + (value - e.from) * trail };
}

interface Point {
  x: number;
  y: number;
}

function orbs(c: Canvas, from: Point[], to: Point, p: number, color: string, big: number) {
  from.forEach((start, i) => {
    // Each leaves a moment after the one before, on its own arc.
    const q = smooth(clamp(p * 1.4 - (i / from.length) * 0.4));
    if (q <= 0 || q >= 1) return;
    for (let tail = 3; tail >= 0; tail--) {
      const at = clamp(q - tail * 0.05);
      const x = start.x + (to.x - start.x) * at;
      const y = start.y + (to.y - start.y) * at - Math.sin(at * Math.PI) * (60 + (i % 3) * 22);
      const size = (16 + big * 3) * (1 - tail * 0.2);
      const halo = c.image("halo", x - size * 1.4, y - size * 1.4, size * 2.8, size * 2.8);
      halo.alpha = 0.7 - tail * 0.15;
      c.box(x - size / 2, y - size / 2, size, size, { fill: tail ? color + "88" : color, radius: size });
    }
    c.image("spark", start.x + (to.x - start.x) * q - 12, start.y + (to.y - start.y) * q - Math.sin(q * Math.PI) * (60 + (i % 3) * 22) - 12, 24, 24);
  });
}

function burst(c: Canvas, at: Point, p: number, big: number, color: string, ringed = true) {
  if (p <= 0 || p >= 1) return;
  const q = 1 - (1 - p) ** 3;
  const radius = 20 + q * (55 + big * 30);
  if (ringed)
    c.box(at.x - radius, at.y - radius, radius * 2, radius * 2, { fill: "#ffffff00", stroke: color + hex(1 - p), line: 3 + big * 2 * (1 - p), radius });
  const count = ringed ? 10 + big * 6 : 5;
  for (let i = 0; i < count; i++) {
    const angle = (i * 6.283) / count + (i % 2) * 0.3;
    const far = q * (ringed ? 60 + big * 28 + (i % 3) * 16 : 34);
    const size = (26 - (i % 3) * 5) * (1 - p * 0.6);
    const star = c.image("spark", at.x + Math.cos(angle) * far - size / 2, at.y + Math.sin(angle) * far - size / 2 + p * p * 40, size, size);
    star.alpha = 1 - p;
  }
}

const hex = (alpha: number) => Math.round(clamp(alpha) * 255).toString(16).padStart(2, "0");

/** Words that pop: they swell past their size and settle back. */
function pop(c: Canvas, value: string, x: number, y: number, w: number, size: number, color: string, p: number, alpha = 1) {
  const swell = p < 0.6 ? 0.4 + (p / 0.6) * 0.9 : 1.3 - (p - 0.6) * 0.75;
  const now = Math.round(size * Math.min(swell, p >= 1 ? 1 : 1.3));
  const top = y - (now - size) / 2;
  c.text(value, x + 3, top + 3, w, now, "#000000").alpha = alpha * 0.6;
  c.text(value, x, top, w, now, color).alpha = alpha;
}

/** Your word's score, built up in the middle of the board. */
export function tally(c: Canvas, app: App, stage: Stage, now: number, t: (nl: string, en: string) => string, name: (id: string) => string) {
  const e = live(app, "tally", now);
  const last = app.saved.duel?.last;
  if (!e || !last || last.who !== 0) return;
  const age = now - e.start;
  const base = last.base ?? last.points;
  const totals = runningTotals(base, last.bonuses);
  const shown = last.bonuses.filter((_, i) => age >= bonusAt(i)).length;
  // Count the letters up first, then jump with every bonus.
  const value = shown ? totals[shown - 1] : Math.round(base * smooth(clamp(age / (COUNT.letters - 120))));
  const since = shown ? age - bonusAt(shown - 1) : age;
  const fade = clamp((e.duration - age) / 160);
  const rows = Math.min(6, last.bonuses.length);
  const x = stage.board.x + stage.board.span / 2;
  const top = stage.board.y + stage.board.span / 2 - 96 - rows * 17;
  const back = c.box(x - 160, top, 320, 138 + rows * 36, { fill: "#08182af2", stroke: gold, line: 3, radius: 22 });
  back.alpha = fade;
  c.text(last.word, x - 160, top + 12, 320, 22, cream).alpha = fade;
  // The number grows with what it has become.
  const big = tier(value);
  const glow = c.image("halo", x - 90, top + 22, 180, 120);
  glow.alpha = fade * (0.35 + 0.15 * big);
  pop(c, String(value), x - 150, top + 54 - big * 3, 300, 46 + big * 7, big > 1 ? "#ffb347" : gold, shown ? 0.4 + 0.6 * clamp(since / 200) : 1, fade);
  c.text(shown ? "" : t("letters en vakjes", "letters and squares"), x - 160, top + 112, 320, 12, "#8fa8c0").alpha = fade;
  // The newest bonuses push the oldest out of a long list.
  const first = Math.max(0, shown - rows);
  last.bonuses.slice(first, shown).forEach((bonus, row) => {
    const i = first + row;
    const q = clamp((age - bonusAt(i)) / 220);
    const y = top + 130 + row * 36;
    const times = bonus.text[0] === "×";
    const slide = (1 - smooth(q)) * (i % 2 ? 60 : -60);
    const chip = c.box(x - 140 + slide, y, 280, 31, { fill: times ? "#7a3a12" : bonus.text === "½" ? "#6b2136" : "#1d4a38", stroke: gold, line: 2, radius: 16 });
    chip.alpha = fade;
    const art = source(bonus.source).art;
    if (art) c.image(art, x - 134 + slide, y + 3, 25, 25).alpha = fade;
    c.text(name(bonus.source), x - 102 + slide, y + 7, 170, 13, cream, null, "left").alpha = fade;
    pop(c, bonus.text, x + 66 + slide, y + 4, 70, 18, times ? "#ffd86a" : cream, q, fade);
  });
  // Sparks with every step, more for a multiplier.
  if (shown) burst(c, { x, y: top + 78 }, since / 380, last.bonuses[shown - 1].text[0] === "×" ? 2 : 0, "#ffd86a", false);
}

export interface Stage {
  /** Where your opponent's portrait and your warmth sit. */
  foe: Point;
  warmth: Point;
  /** The middle and top-left of the board. */
  board: Point & { span: number };
  cell: (cell: number) => Point;
  cellSize: number;
}

/** Drawn over the finished table. */
export function strikes(c: Canvas, app: App, stage: Stage, now: number, t: (nl: string, en: string) => string) {
  const duel = app.saved.duel!;
  const last = duel.last;
  const middle = { x: stage.board.x + stage.board.span / 2, y: stage.board.y + stage.board.span / 2 };
  for (const kind of ["hit", "hurt"] as const) {
    const e = app.effects.find((x) => x.kind === kind);
    if (!e || !last) continue;
    const mine = kind === "hit";
    const points = last.points;
    const big = tier(points);
    const color = mine ? "#ffd86a" : "#ef6a6a";
    const target = mine ? stage.foe : stage.warmth;
    const centres = (e.cells ?? []).map((cell) => {
      const p = stage.cell(cell);
      return { x: p.x + stage.cellSize / 2, y: p.y + stage.cellSize / 2 };
    });
    const flight = mine ? FLIGHT.mine : FLIGHT.foe;
    const leaves = mine ? 150 : 550;
    if (now < e.start) {
      const p = clamp((now - (e.start - flight) - leaves) / (flight - leaves));
      orbs(c, centres, target, p, color, big);
    }
    const since = now - e.start;
    if (since >= 0) {
      burst(c, target, since / 550, big, color);
      // The number slams down, then floats away.
      const p = clamp(since / e.duration);
      const fade = p > 0.7 ? (1 - p) / 0.3 : 1;
      const size = 34 + big * 10;
      const x = mine ? target.x - 55 : target.x - 100;
      pop(c, e.value!, x, target.y - 10 - smooth(p) * 46 - big * 6, 150, size, color, clamp(since / 260), fade);
    }
    // A cheer over the board for your good words, a warning for theirs.
    const age = now - (e.start - flight);
    if (big && age >= 0 && age < flight + 650) {
      const fade = age > flight + 350 ? clamp((flight + 650 - age) / 300) : 1;
      const cheer = mine
        ? [t("MOOI!", "NICE!"), t("FANTASTISCH!", "FANTASTIC!"), t("FENOMENAAL!", "PHENOMENAL!")][big - 1]
        : [t("AU!", "OUCH!"), t("RAAK!", "DIRECT HIT!"), t("WAT EEN KLAP!", "WHAT A BLOW!")][big - 1];
      pop(c, cheer, stage.board.x, middle.y - 70, stage.board.span, 34 + big * 8, mine ? gold : red, clamp(age / 300), fade);
      pop(c, last.word, stage.board.x, middle.y - 20 + big * 6, stage.board.span, 22 + big * 3, cream, clamp((age - 80) / 300), fade);
    }
  }
  const avalanche = live(app, "avalanche", now);
  if (avalanche) {
    const p = progress(avalanche, now);
    // A wall of snow rolls down the board.
    for (let i = 0; i < 70; i++) {
      const size = 22 + ((i * 17) % 34);
      const x = stage.board.x + ((i * 73) % stage.board.span) - size / 2;
      const y = stage.board.y - 80 + smooth(p) * (stage.board.span + 140) - ((i * 41) % 130);
      if (y > stage.board.y - size && y < stage.board.y + stage.board.span - size / 2)
        c.box(x, y, size, size, { fill: "#eef8ffdd", radius: size });
    }
  }
  const saved = live(app, "phoenix", now);
  if (saved) burst(c, stage.warmth, progress(saved, now), 3, "#ffb050");
}

/** A hint arrives with a sparkle on each square it fills. */
export function glint(c: Canvas, app: App, stage: Stage, now: number) {
  const e = live(app, "glint", now);
  if (!e) return;
  (e.cells ?? []).forEach((cell, i) => {
    const p = clamp(progress(e, now) * 1.6 - i * 0.1);
    const at = stage.cell(cell);
    if (p > 0 && p < 1) burst(c, { x: at.x + stage.cellSize / 2, y: at.y + stage.cellSize / 2 }, p, 0, "#ffd86a", false);
  });
}

/** The blow rattles the table; an attack on you also reddens its edges. */
export function shake(c: Canvas, layers: Layer[], app: App, now: number, from: number) {
  for (const kind of ["hit", "hurt"] as const) {
    const e = live(app, kind, now);
    const points = app.saved.duel?.last?.points ?? 0;
    if (!e || !tier(points)) continue;
    const p = clamp((now - e.start) / 450);
    if (p >= 1) continue;
    const force = tier(points) * 5 * (1 - p);
    const dx = Math.sin(now / 21) * force;
    const dy = Math.cos(now / 17) * force * 0.7;
    // The backdrop stays put, so no edge shows.
    for (let i = from; i < layers.length; i++) {
      layers[i].x += dx;
      layers[i].y += dy;
    }
    const tint = kind === "hurt" ? "#ff3b3b" : "#fff3c4";
    c.box(-300, -100, 1500, 900, { fill: tint + hex((1 - p) * 0.09 * tier(points)) });
  }
}
