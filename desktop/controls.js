import deals from "../src/shared/deals.json";

export const levels = ["easy", "medium", "hard"];
export const descriptions = {
  klondike: ["Gentler winnable deals", "Trickier winnable deals", "Toughest winnable deals"],
  freecell: ["Four free cells", "Two free cells", "One free cell"],
  spider: ["One suit", "Two suits", "Four suits"],
  pyramid: ["Three redeals", "One redeal", "No redeals"],
  tripeaks: [
    "All cards visible · Ace wraps to King",
    "Covered cards · Ace wraps to King",
    "Covered cards · No wrapping",
  ],
  hearts: ["Relaxed opponents", "Standard opponents", "Expert opponents"],
};
export const help = {
  klondike: "Build down in alternating colors. Only kings fill empty columns.",
  freecell: "Build down in alternating colors. Spare cells let you move longer runs.",
  spider: "Build down by rank. Complete a same-suit run from king to ace to remove it.",
  pyramid: "Pair exposed cards totaling 13. Remove kings alone. Aces count as one.",
  tripeaks: "Clear exposed cards one rank above or below the waste. Draw when stuck.",
  hearts: "Follow suit. Avoid hearts and the queen of spades. Lowest score wins.",
};

const twoWay = "Rest on a card for 2 s: blue same rank · green it can go on · purple can go on it";
export const hoverHelp = {
  klondike: twoWay,
  freecell: twoWay,
  spider: "Rest on a card for 2 s: green it can go on · purple can go on it",
  pyramid: "Rest on a card for 2 s: green cards that pair with it to make 13",
  tripeaks: "Rest on a card for 2 s: green cards one rank above or below",
};

// Do not let enlarged cards cover adjacent columns or controls.
export function maxZoom(game) {
  return { spider: 107, tripeaks: 109, pyramid: 114, hearts: 115 }[game] || 118;
}
export function profile(game, data = {}) {
  const count = (n) => (Number.isSafeInteger(n) && n > 0 ? n : 0);
  // Saved seed lists, by deal list.
  const seeds = (saved) =>
    Object.fromEntries(
      Object.entries(saved ?? {})
        .filter(([list, value]) => Object.hasOwn(deals, list) && Array.isArray(value))
        .map(([list, value]) => [list, value.filter((seed) => count(seed))]),
    );
  return {
    deals: { ready: seeds(data.deals?.ready), used: seeds(data.deals?.used) },
    difficulty: levels.includes(data.difficulty)
      ? data.difficulty
      : game === "hearts"
        ? "medium"
        : "easy",
    draw: data.draw === 3 ? 3 : 1,
    targetScore: data.targetScore === 50 ? 50 : 100,
    auto: data.auto !== false,
    highlight: data.highlight !== false,
    zoom:
      Number.isInteger(data.zoom) && data.zoom >= 70 && data.zoom <= maxZoom(game)
        ? data.zoom
        : 100,
    played: count(data.played),
    wins: count(data.wins),
    best: count(data.best),
    high: count(data.high),
  };
}

// The list in deals.json that holds the winnable deals for these settings.
export function dealList(game, { difficulty, draw }) {
  const level = levels.indexOf(difficulty);
  return {
    klondike: "klondike-draw" + draw + "-" + difficulty,
    freecell: "freecell-" + [4, 2, 1][level],
    spider: "spider-" + [1, 2, 4][level],
    pyramid: "pyramid-" + [3, 1, 0][level],
    tripeaks: "tripeaks-" + (level < 2 ? "wrap" : "nowrap"),
  }[game];
}

// How many fresh deals to keep waiting for each setting.
export const READY = 3;

// Fresh deals found while playing come first. Until there is one, use a deal
// from deals.json that has not been played here. pool is changed to match.
export function takeSeed(list, pool) {
  const fresh = pool.ready[list]?.shift();
  if (fresh !== undefined) return fresh;
  let used = pool.used[list] ?? [];
  let left = deals[list].filter((seed) => !used.includes(seed));
  // All played, faster than new ones could be found: go round again.
  if (!left.length) [used, left] = [[], deals[list]];
  const seed = left[Math.floor(Math.random() * left.length)];
  pool.used[list] = [...used, seed];
  return seed;
}

export function addSeed(list, seed, pool) {
  const ready = pool.ready[list] ?? [];
  if (ready.length < READY && !ready.includes(seed)) pool.ready[list] = [...ready, seed];
}

// Every solitaire deal is proven winnable. Hearts is played against opponents,
// so its hands stay random.
export function dealGame(game, rules, options, pool = { ready: {}, used: {} }) {
  const level = levels.indexOf(options.difficulty);
  const { draw, targetScore } = options;
  const list = dealList(game, options);
  return rules.newState({
    seed: list && takeSeed(list, pool),
    draw,
    targetScore,
    numCells: [4, 2, 1][level],
    suits: [1, 2, 4][level],
    maxCycles: [3, 1, 0][level],
    wrap: level < 2,
    allFaceUp: level === 0,
  });
}

// Cards sent to a foundation glide there one after another. A long finish is
// squeezed so it never takes much more than a second and a half.
export const FLIGHT_MS = 260;
const stagger = (count) => Math.min(120, 1500 / count);
export const flightTime = (count) => FLIGHT_MS + stagger(count) * (count - 1);
export function flightProgress(index, count, elapsed) {
  const t = Math.max(0, Math.min(1, (elapsed - index * stagger(count)) / FLIGHT_MS));
  return t * t * (3 - 2 * t);
}

export function clock(seconds) {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

export function dropTarget(layers, source, x, y) {
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i];
    if (
      layer.ref &&
      !source.run.includes(layer.id) &&
      x >= layer.x &&
      x <= layer.x + layer.w &&
      y >= layer.y &&
      y <= layer.y + layer.h
    )
      return layer.id;
  }
}
