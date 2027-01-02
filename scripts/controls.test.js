import { test } from "node:test";
import assert from "node:assert/strict";
import { buildBoard } from "../desktop/board";
import { createInput, primaryButton, tablePoint } from "../desktop/input";
import {
  profile,
  levels,
  dealGame,
  dealList,
  takeSeed,
  addSeed,
  READY,
  dropTarget,
  clock,
  flightProgress,
  flightTime,
} from "../desktop/controls";
import deals from "../src/shared/deals.json";
import { variants, prove, findSeed } from "../src/shared/winnable";
import * as klondike from "../src/klondike/game";
import * as freecell from "../src/freecell/game";
import * as spider from "../src/spider/game";
import * as pyramid from "../src/pyramid/game";
import * as tripeaks from "../src/tripeaks/game";
import * as hearts from "../src/hearts/game";
import { alternatingBuildRule as klondikeHighlight } from "../src/shared/highlightRules";

for (const [level, difficulty] of levels.entries()) {
  void test(difficulty + " applies per-game rules", () => {
    const deal = (game, rules) =>
      dealGame(game, rules, profile(game, { difficulty, targetScore: 50 }));
    assert.equal(deal("freecell", freecell).cells.length, [4, 2, 1][level]);
    assert.equal(deal("spider", spider).suits, [1, 2, 4][level]);
    assert.equal(deal("pyramid", pyramid).maxCycles, [3, 1, 0][level]);
    const peaks = deal("tripeaks", tripeaks);
    assert.equal(peaks.allFaceUp, level === 0);
    assert.equal(peaks.wrap, level < 2);
    assert.equal(deal("hearts", hearts).targetScore, 50);
  });
}

void test("draw-three settings survive serialization and undo", () => {
  const saved = profile("klondike", { draw: 3, difficulty: "hard", auto: false, zoom: 110 });
  const loaded = profile("klondike", JSON.parse(JSON.stringify(saved)));
  assert.deepEqual(loaded, saved);
  const state = dealGame("klondike", klondike, loaded);
  assert.ok(klondike.dealFromStock(state));
  assert.equal(state.waste.length, 3);
  assert.ok(klondike.undo(state));
  assert.equal(state.waste.length, 0);
  assert.equal(clock(65), "1:05");
});

void test("drag a run on a zoomed table, reject illegal drops and undo a valid one", () => {
  const state = klondike.newState();
  const card = (rank, suit) => ({ rank, suit, faceUp: true, id: rank + suit });
  state.tableau = [
    [card("7", "S"), card("6", "H")],
    [card("8", "H")],
    [card("8", "C")],
    [],
    [],
    [],
    [],
  ];
  const {
    board: { layers },
  } = buildBoard({
    game: "klondike",
    title: "Klondike",
    state,
    options: profile("klondike", { zoom: 110 }),
    draggable: true,
    validRun: klondike.isValidSequence,
    seconds: 0,
  });
  const [src, tail, valid, invalid] = layers.filter((l) => l.ref?.pile === "tableau");
  assert.deepEqual(src.run, [src.id, tail.id]);
  assert.equal(dropTarget(layers, src, tail.x + 10, tail.y + 10), undefined);
  assert.equal(dropTarget(layers, src, valid.x + 10, valid.y + 10), valid.id);
  assert.equal(klondike.move(state, src.ref, invalid.ref), false);
  assert.equal(state.moves, 0);
  assert.ok(klondike.move(state, src.ref, valid.ref));
  assert.equal(state.tableau[1].length, 3);
  assert.ok(klondike.undo(state));
  assert.equal(state.tableau[0].length, 2);
});

void test("desktop clicks, synthetic taps and double clicks perform one automatic move", () => {
  const input = createInput();
  const layer = { id: 1, ref: { pile: "tableau" }, run: [1], x: 20, y: 10, w: 80, h: 110 };
  const point = tablePoint({ detail: { pageX: 100, pageY: 120 } }, 2, { x: 10, y: 15 });
  assert.deepEqual(point, { x: 40, y: 45 });
  input.start(layer, point);
  assert.deepEqual(input.release(point, 1000), { layer });
  assert.equal(input.tap(layer, point, 1010), false);
  const exposed = { ...layer, id: 2, run: [2] };
  input.start(exposed, point);
  assert.equal(input.release(point, 1220), undefined);
  assert.equal(input.tap(exposed, point, 1230), false);
  assert.equal(input.tap(exposed, point, 1630), true);
  assert.equal(input.tap(exposed, point, 1700), false);
  assert.equal(input.tap({ id: 3 }, null, 1710), true);
});

void test("a mouse drag can finish over another card without a second tap", () => {
  const input = createInput();
  const layer = { id: 1, ref: { pile: "tableau" }, run: [1, 2] };
  const point = (event) => tablePoint(event, 1.5, { x: 20, y: 10 });
  input.start(layer, point({ pageX: 90, pageY: 105 }));
  const end = point({ detail: { clientX: 240, clientY: 120 } });
  assert.deepEqual(input.move(end), { run: [1, 2], dx: 100, dy: 10 });
  assert.equal(input.tap(layer, end, 1000), false);
  assert.deepEqual(input.release(end, 1001), { layer, point: { x: 140, y: 70 } });
  assert.equal(input.release(end, 1002), undefined);
  assert.equal(input.tap(layer, end, 1003), false);
  assert.equal(input.dragging, false);
});

void test("touch coordinates tolerate missing touches and cancellation", () => {
  const input = createInput();
  const point = (event) => tablePoint(event, 1, { x: 0, y: 0 });
  assert.equal(point({}), undefined);
  const start = point({ touches: [{ pageX: 10, pageY: 10 }] });
  const end = point({ touches: [], changedTouches: [{ pageX: 40, pageY: 80 }] });
  input.start({ run: [5] }, start);
  assert.deepEqual(input.move(end), { run: [5], dx: 30, dy: 70 });
  input.cancel();
  assert.equal(input.release(end, 1200), undefined);
});

void test("tabs, difficulty choices and labels stay centered for every selection", () => {
  const options = profile("klondike");
  for (const page of ["options", "stats", "help"])
    for (const difficulty of levels) {
      const {
        board: { layers },
      } = buildBoard({
        game: "klondike",
        title: "Klondike",
        page,
        options,
        draft: { ...options, difficulty },
        state: klondike.newState(),
        seconds: 0,
      });
      for (const y of page === "options" ? [112, 218] : [112]) {
        const row = layers.filter((l) => l.y === y && l.art);
        assert.deepEqual(
          row.map((l) => l.x + l.w / 2),
          [318, 450, 582],
        );
        for (const button of row) {
          const label = layers.find((l) => l.id === button.id && l.text);
          assert.equal(label.x + label.w / 2, button.x + button.w / 2);
        }
      }
    }
});

void test("hover highlights draw coloured frames without breaking drag runs", () => {
  const state = klondike.newState();
  const card = (rank, suit) => ({ rank, suit, faceUp: true, id: rank + suit });
  state.tableau = [
    [card("7", "S"), card("6", "H")],
    [card("8", "H")],
    [card("6", "D")],
    [card("5", "C")],
    [],
    [],
    [],
  ];
  const focus = card("6", "H");
  const rule = klondikeHighlight;
  const {
    board: { layers },
  } = buildBoard({
    game: "klondike",
    title: "Klondike",
    state,
    options: profile("klondike"),
    draggable: true,
    validRun: klondike.isValidSequence,
    seconds: 0,
    highlight: (c) => (c.id === focus.id ? null : rule(focus, c)),
  });
  const frames = layers.filter((l) => l.art?.startsWith("glow")).map((l) => l.art);
  assert.deepEqual(frames.sort((a, b) => a.localeCompare(b)), ["glowFrom", "glowMatch", "glowOnto"]);
  assert.equal(layers.filter((l) => l.art?.startsWith("tint")).length, 3);
  assert.ok(layers.filter((l) => /^(glow|tint)/.test(l.art)).every((l) => l.id == null));
  const faces = layers.filter((l) => l.ref?.pile === "tableau");
  assert.deepEqual(faces[0].run, [faces[0].id, faces[1].id]);
  assert.deepEqual(faces[1].card, { id: "6H", rank: "6", suit: "H", faceUp: true });
});

void test("options keep a centred toggle row including the highlight switch", () => {
  for (const game of ["klondike", "freecell", "spider", "hearts"]) {
    const options = profile(game);
    const { board } = buildBoard({
      game,
      title: game,
      state: dealGame(game, { klondike, freecell, spider, hearts }[game], options),
      options,
      draft: options,
      page: "options",
      command() {},
      change() {},
      seconds: 0,
    });
    const row = board.layers.filter((l) => l.y === 326 && l.art);
    const left = Math.min(...row.map((l) => l.x));
    const right = Math.max(...row.map((l) => l.x + l.w));
    assert.equal(left + right, 900);
    const labels = board.layers.filter((l) => l.y === 333).map((l) => l.text);
    assert.equal(labels.includes("Highlight: on"), game !== "hearts");
  }
});

void test("a card in flight leaves its foundation until it lands", () => {
  const card = (rank, suit) => ({ rank, suit, faceUp: true, id: rank + suit });
  const state = freecell.newState();
  state.tableau = [[], [], [], [], [], [], [], []];
  state.foundations = [[card("A", "S"), card("2", "S")], [card("A", "H")], [], []];
  const draw = (progress) =>
    buildBoard({
      game: "freecell",
      title: "FreeCell",
      state,
      options: profile("freecell"),
      draggable: true,
      validRun: freecell.isValidSequence,
      seconds: 0,
      flights: [
        { card: card("2", "S"), from: { x: 0, y: 297 }, progress },
        { card: card("A", "H"), from: { x: 0, y: 297 }, progress },
      ],
    }).board.layers;
  const half = draw(0.5);
  const faces = half.filter((l) => l.card);
  assert.deepEqual(
    faces.map((l) => l.card.id),
    ["AS", "AH", "2S"],
  );
  // The flying cards are over the table, halfway there, and cannot be clicked.
  assert.deepEqual(faces[1].at, { x: 277, y: 197 });
  assert.deepEqual(faces[2].at, { x: 229, y: 197 });
  assert.ok(faces.slice(1).every((l) => l.id == null));
  // The second foundation shows an empty slot while its ace is on the way.
  assert.ok(half.filter((l) => l.art).every((l) => !l.art.includes("undefined")));
  assert.equal(flightProgress(0, 2, 0), 0);
  assert.equal(flightProgress(1, 2, flightTime(2)), 1);
  assert.ok(flightTime(52) < 2000);
});

void test("only the left mouse button and touch can play", () => {
  assert.ok(primaryButton({ button: 0 }));
  assert.ok(primaryButton({ touches: [] }));
  for (const button of [1, 2, 3, 4]) {
    assert.equal(primaryButton({ button }), false);
    assert.equal(primaryButton({ detail: { button } }), false);
  }
});

void test("every solitaire setting deals from a list of winnable deals", () => {
  const used = new Set();
  for (const game of ["klondike", "freecell", "spider", "pyramid", "tripeaks"])
    for (const difficulty of levels)
      for (const draw of [1, 3]) used.add(dealList(game, { difficulty, draw }));
  assert.deepEqual([...used].sort((a, b) => a.localeCompare(b)), Object.keys(deals).sort((a, b) => a.localeCompare(b)));
  for (const [name, seeds] of Object.entries(deals)) {
    assert.ok(seeds.length >= 100, name);
    assert.equal(new Set(seeds).size, seeds.length, name);
    // Solve one again, so a change to the rules or the shuffle cannot go unseen.
    const variant = variants.find((v) => `${name}-`.startsWith(`${v[0]}-`));
    assert.ok(prove(variant, seeds[0]), name + " seed " + seeds[0]);
  }
});

void test("a new game is one of the listed deals", () => {
  const state = dealGame("freecell", freecell, profile("freecell", { difficulty: "hard" }));
  const cards = (s) => JSON.stringify(s.tableau);
  assert.ok(
    deals["freecell-1"].some(
      (seed) => cards(freecell.newState({ numCells: 1, seed })) === cards(state),
    ),
  );
});

void test("listed deals are not repeated and fresh ones come first", () => {
  const pool = { ready: {}, used: {} };
  const taken = deals["spider-4"].map(() => takeSeed("spider-4", pool));
  assert.equal(new Set(taken).size, deals["spider-4"].length);
  for (const seed of [2000001, 2000001, 2000002, 2000003, 2000004])
    addSeed("spider-4", seed, pool);
  assert.equal(pool.ready["spider-4"].length, READY);
  assert.equal(takeSeed("spider-4", pool), 2000001);
  const saved = profile("spider", JSON.parse(JSON.stringify({ deals: pool })));
  assert.deepEqual(saved.deals, pool);
});

void test("fresh seeds are proven winnable and match the difficulty", () => {
  let n = 0;
  const random = () => (n = (n + 0.6180339887) % 1);
  for (const list of ["klondike-draw1-easy", "freecell-4", "tripeaks-nowrap"]) {
    const seed = findSeed(list, random);
    assert.ok(seed >= 1000000);
    assert.ok(prove(variants.find((v) => list.startsWith(v[0])), seed));
  }
});
