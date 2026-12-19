import { test } from "node:test";
import assert from "node:assert/strict";
import { buildBoard } from "../desktop/board";
import { profile, levels, dealGame, dropTarget, clock } from "../desktop/controls";
import * as klondike from "../src/klondike/game";
import * as freecell from "../src/freecell/game";
import * as spider from "../src/spider/game";
import * as pyramid from "../src/pyramid/game";
import * as tripeaks from "../src/tripeaks/game";
import * as hearts from "../src/hearts/game";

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
