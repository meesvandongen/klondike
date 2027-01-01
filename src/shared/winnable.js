// What makes a deal winnable for each setting. Used to build deals.json ahead of
// time and, by desktop/dealer.js, to find fresh deals while the game is played.
import { engines, solvers, replay } from "./solvers";

// [list, game, options for newState, deals in deals.json, solver node limit]
/** @type {[string, string, object, number, number][]} */
export const variants = [
  ["klondike-draw1", "klondike", { draw: 1 }, 900, 60000],
  ["klondike-draw3", "klondike", { draw: 3 }, 900, 60000],
  ["freecell-4", "freecell", { numCells: 4 }, 500, 50000],
  ["freecell-2", "freecell", { numCells: 2 }, 500, 50000],
  ["freecell-1", "freecell", { numCells: 1 }, 400, 50000],
  ["spider-1", "spider", { suits: 1 }, 300, 3000],
  ["spider-2", "spider", { suits: 2 }, 300, 5000],
  ["spider-4", "spider", { suits: 4 }, 150, 15000],
  ["tripeaks-wrap", "tripeaks", { wrap: true }, 500, 200000],
  ["tripeaks-nowrap", "tripeaks", { wrap: false }, 500, 200000],
  ["pyramid-3", "pyramid", { maxCycles: 3 }, 500, 500000],
  ["pyramid-1", "pyramid", { maxCycles: 1 }, 500, 500000],
  ["pyramid-0", "pyramid", { maxCycles: 0 }, 300, 500000],
];

// Klondike difficulty follows solver effort. These are the most nodes an easy and
// a medium deal took, from the thirds deals.json was split into.
export const tiers = { "klondike-draw1": [86, 176], "klondike-draw3": [107, 1293] };

// Returns the solver's effort if this seed is proven winnable, else 0.
export function prove([, game, options, , maxNodes], seed) {
  const deal = () => engines[game].newState({ ...options, seed });
  const result = solvers[game](deal(), maxNodes);
  return result && replay(game, deal(), result.moves) ? result.nodes + 1 : 0;
}

// Fresh seeds start above every seed in deals.json, so the two never meet.
const FIRST_FRESH = 1000000;

// Try random shuffles until one can be won and suits the list's difficulty.
export function findSeed(list, random = Math.random) {
  const variant = variants.find((v) => list === v[0] || list.startsWith(v[0] + "-"));
  if (!variant) throw new Error("Unknown deal list: " + list);
  const level = ["easy", "medium", "hard"].indexOf(list.slice(variant[0].length + 1));
  const [easy, medium] = tiers[variant[0]] ?? [];
  for (;;) {
    const seed = FIRST_FRESH + Math.floor(random() * (2 ** 32 - FIRST_FRESH));
    const effort = prove(variant, seed);
    if (effort && (level < 0 || level === (effort <= easy ? 0 : effort <= medium ? 1 : 2)))
      return seed;
  }
}
