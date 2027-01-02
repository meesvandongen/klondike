import { test } from "node:test";
import assert from "node:assert/strict";
import words from "../desktop/output/words.json";
import { decode, isFamiliar, isWord } from "../src/lettertop/words";
import { analyse, emptyBoard, premiumAt, wildLayout, CENTER, SIZE } from "../src/lettertop/board";
import { chooseMove, findMoves } from "../src/lettertop/ai";
import { charm, charms, foes } from "../src/lettertop/content";
import * as duels from "../src/lettertop/duel";
import * as runs from "../src/lettertop/run";
import * as game from "../src/lettertop/game";
import { runningTotals } from "../src/lettertop/fx";
import { moments, shapes } from "../src/lettertop/conditions";
import { view, command, drop, dropAt, pointAt } from "../src/lettertop/view";
import { existsSync } from "node:fs";

const dicts = { nl: decode(words.nl), en: decode(words.en) };
const tiles = (text, from = 1) => [...text].map((letter, i) => ({ id: from + i, letter }));
const across = (text, cell = CENTER) =>
  tiles(text).map((tile, i) => ({ cell: cell + i, tile, as: tile.letter }));

const app = (lang = "nl") => {
  const saved = game.restore(null);
  saved.lang = lang;
  return game.newApp(saved, (l) => dicts[l], 12345);
};
/** Leave the region's story, taking the first amulet if it is offered. */
const setOut = (a) => {
  game.enterRegion(a);
  if (a.screen !== "reward") return;
  game.takeReward(a, 0);
  // Most tests are about something else than the amulet.
  a.saved.run.charms = [];
};
const duelApp = (lang) => {
  const a = app(lang);
  game.begin(a, "climb");
  setOut(a);
  game.fight(a);
  return a;
};
// Tap whatever button or label shows this text.
const press = (a, label) => {
  const { scene, actions } = view(a, Date.now());
  const layer = scene.layers.find((l) => l.text === label && l.id != null);
  assert.ok(layer, "no button " + label);
  actions[layer.id]();
};

/** Take the first card of every choice, picking a tile if it is the workbench's. */
function takeFirst(a) {
  for (let i = 0; i < 3 && a.screen === "reward"; i++) takeOne(a);
}

function takeOne(a) {
  game.takeReward(a, 0);
  if (a.screen !== "bag") return;
  const gift = a.saved.reward.gifts[a.picking];
  if (gift.kind === "tile") return game.pickLetter(a, gift.letters[0]);
  game.pickTile(a, a.saved.run.bag[0].id);
  game.doneWorking(a);
}

void test("both dictionaries know inflections and reject nonsense", () => {
  for (const word of ["HUIS", "HUIZEN", "HUISJE", "GEFIETST", "GELOPEN", "SNEEUW", "IJS"])
    assert.ok(isWord(dicts.nl, word), word);
  for (const word of ["HOUSE", "HOUSES", "WALKED", "MOUNTAIN", "QI"])
    assert.ok(isWord(dicts.en, word), word);
  for (const word of ["XQZ", "HUIZ", "", "AMSTERDAMXX", "ABC", "KMO", "DPI"]) assert.equal(isWord(dicts.nl, word), false);
});

void test("the board is symmetric and scores premiums and cross words", () => {
  for (let cell = 0; cell < SIZE * SIZE; cell++) {
    assert.equal(premiumAt(cell), premiumAt(SIZE * SIZE - 1 - cell));
    assert.equal(premiumAt(cell), premiumAt((cell % SIZE) * SIZE + Math.floor(cell / SIZE)));
  }
  assert.equal(premiumAt(CENTER), "ST");
  const board = emptyBoard();
  const first = analyse(board, across("ZON"), dicts.nl, "nl");
  assert.equal(first.error, null);
  assert.equal(first.score, (4 + 1 + 1) * 2);
  assert.equal(analyse(board, across("ZON", 0), dicts.nl, "nl").error, "center");
  assert.equal(analyse(board, across("QZX"), dicts.nl, "nl").error, "word");
  for (const p of across("ZON")) board[p.cell] = { ...p.tile, as: p.as, owner: 0 };
  assert.equal(analyse(board, across("EN", 0), dicts.nl, "nl").error, "connect");
  // An E under the N makes "NE" downwards only.
  const hook = [{ cell: CENTER + 2 + SIZE, tile: { id: 9, letter: "E" }, as: "E" }];
  const result = analyse(board, hook, dicts.nl, "nl");
  assert.deepEqual(
    result.words.map((w) => w.word),
    ["NE"],
  );
});

void test("the opponent only ever proposes legal words, blanks included", () => {
  for (const lang of ["nl", "en"]) {
    const board = emptyBoard();
    let rack = "STERAN?";
    for (let turn = 0; turn < 4; turn++) {
      const moves = findMoves(board, tiles(rack, turn * 20), dicts[lang], lang);
      assert.ok(moves.length, lang + " turn " + turn);
      for (const move of moves.slice(0, 300)) {
        const check = analyse(board, move.placements, dicts[lang], lang);
        assert.equal(check.error, null);
        assert.equal(check.score, move.score);
      }
      const best = moves.reduce((a, b) => (b.score > a.score ? b : a));
      for (const p of best.placements) board[p.cell] = { ...p.tile, as: p.as, owner: 1 };
      rack = "AEILNOR";
    }
  }
});

void test("the opponent sticks to words you are likely to know", () => {
  // Correct Dutch, and yours to play, but hardly anyone knows them.
  for (const word of ["SUI", "LUES", "OKAPI"]) {
    assert.ok(isWord(dicts.nl, word), word);
    assert.equal(isFamiliar(dicts.nl, word), false, word);
  }
  for (const word of ["HUIS", "FIETS", "LAWINE", "EI"]) assert.ok(isFamiliar(dicts.nl, word), word);
  // Cross words count too.
  const board = emptyBoard();
  for (const p of across("HUIS")) board[p.cell] = { ...p.tile, as: p.as, owner: 0 };
  const moves = findMoves(board, tiles("SUINERA", 50), dicts.nl, "nl");
  for (const sharpness of [0.1, 0.5, 1]) {
    const move = chooseMove(moves, tiles("SUINERA", 50), "nl", { sharpness, reach: 11 }, { seed: 3 });
    const played = analyse(board, move.placements, dicts.nl, "nl");
    for (const { word } of played.words) assert.ok(isFamiliar(dicts.nl, word), word);
  }
});

void test("charms add before they multiply", () => {
  const a = duelApp();
  const { duel, run } = a.saved;
  run.charms = ["twins", "breath"];
  const result = duels.preview(duel, across("BOMEN"), dicts.nl, run, undefined);
  const plain = duels.preview(duel, across("BOMEN"), dicts.nl, { ...run, charms: [] }, undefined);
  assert.equal(result.total, plain.total);
  run.charms = ["twins", "pebble"];
  const double = duels.preview(duel, across("BOOM"), dicts.nl, run, undefined);
  const base = analyse(duel.board, across("BOOM"), dicts.nl, "nl").score;
  assert.equal(double.total, Math.round((base + 1) * 1.5));
  assert.equal(double.bonuses.at(-1).text, "×1½");
});

void test("the climb is twelve duels, each region ending at its boss", () => {
  for (let seed = 1; seed <= 50; seed++) {
    const run = runs.newRun({ seed, lang: "nl", difficulty: "medium" });
    const met = [];
    do {
      met.push(runs.foeFor(run).index);
      runs.startDuel(run);
      runs.winDuel(run);
      runs.advance(run);
    } while (run.region < runs.REGIONS);
    assert.equal(met.length, 12);
    for (const region of [0, 1, 2]) {
      const here = met.slice(region * 4, region * 4 + 4);
      assert.equal(here.pop(), 4);
      assert.equal(new Set(here).size, 3);
      assert.ok(here.every((i) => i < 4));
    }
  }
});

void test("each step offers a gentle path and a tougher, richer one", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const run = runs.newRun({ seed, lang: "nl", difficulty: "medium" });
    const [gentle, steep] = run.routes;
    assert.notEqual(gentle.foe, steep.foe);
    assert.ok(!gentle.steep && steep.steep);
    assert.ok(["tiles", "workshop"].includes(gentle.reward));
    assert.equal(steep.reward, "rich");
    const easy = runs.foeFor(run, gentle);
    const hard = runs.foeFor(run, steep);
    // Tougher to beat, and it moves first.
    assert.ok(hard.maxHp > easy.maxHp && runs.foeOpens(run, steep) && !runs.foeOpens(run, gentle));
    for (let step = 1; step < runs.STEPS; step++) runs.advance(run);
    assert.deepEqual(run.routes, [{ foe: 4, steep: false, reward: "strong" }]);
  }
});

void test("a win offers three cards of the path's kind, and cocoa when cold", () => {
  const run = runs.newRun({ seed: 1, lang: "nl", difficulty: "medium" });
  const kinds = (reward, warmth) => {
    run.routes[0] = { foe: 0, steep: false, reward };
    run.warmth = warmth;
    return runs.winDuel(run).gifts.map((g) => g.kind);
  };
  assert.deepEqual(kinds("charm", 100), ["charm", "charm", "charm"]);
  assert.deepEqual(kinds("tiles", 100), ["tile", "tile", "tile"]);
  assert.deepEqual(kinds("workshop", 40), ["remove", "double", "keep", "cocoa"]);
  // The steep way lets you choose twice.
  run.routes[0] = { foe: 0, steep: true, reward: "rich" };
  assert.equal(runs.winDuel(run).picks, 2);
  runs.takeGift(run, { kind: "cocoa" });
  assert.equal(run.warmth, 75);
  // A boss warms you without being asked, and offers better charms.
  for (let step = 1; step < runs.STEPS; step++) runs.advance(run);
  run.warmth = 40;
  const reward = runs.winDuel(run);
  assert.equal(run.warmth, run.maxWarmth);
  assert.equal(reward.gifts.length, 3);
  assert.ok(reward.gifts.every((g) => charm(g.id).tier > 1));
});

void test("the workbench and magic tiles change your bag for the climb", () => {
  const run = runs.newRun({ seed: 2, lang: "nl", difficulty: "medium" });
  const size = run.bag.length;
  const q = run.bag.find((t) => t.letter === "Z");
  assert.equal(runs.takeGift(run, { kind: "remove" }, q.id), true);
  assert.equal(run.bag.length, size - 1);
  assert.equal(runs.takeGift(run, { kind: "double" }, run.bag[0].id), true);
  assert.equal(new Set(run.bag.map((t) => t.id)).size, size);
  // Magic goes onto one tile you have, from the few letters drawn for it.
  const letters = runs.offerLetters(run);
  assert.equal(new Set(letters).size, 5);
  const flame = { kind: "tile", enchant: "flame", letters };
  const before = run.bag.length;
  assert.equal(runs.takeGift(run, flame), false);
  assert.equal(runs.takeGift(run, flame, "?"), false);
  assert.equal(runs.takeGift(run, flame, letters[0]), true);
  assert.equal(run.bag.length, before);
  assert.deepEqual(run.bag.filter((t) => t.enchant).map((t) => t.letter), [letters[0]]);
  // Kept tiles are on the rack at the start of every duel.
  const kept = run.bag.find((t) => t.letter === "J");
  assert.equal(runs.takeGift(run, { kind: "keep" }, kept.id), true);
  for (let i = 0; i < 10; i++)
    assert.ok(runs.startDuel(run).rack.some((t) => t.id === kept.id));
  run.bag = run.bag.slice(0, runs.SMALLEST_BAG);
  assert.equal(runs.takeGift(run, { kind: "remove" }, run.bag[0].id), false);
});

void test("tiles stay put on the rack", () => {
  const a = duelApp();
  const { duel, run } = a.saved;
  const slots = () => duel.rack.map((t) => t.id);
  const before = slots();
  const used = across("BOOM").map((p, i) => ({ ...p, tile: duel.rack[[1, 2, 4, 5][i]] }));
  used.forEach((p, i) => Object.assign(p.tile, { letter: "BOOM"[i] }));
  duels.playWord(duel, used, duels.preview(duel, used, dicts.nl, run, undefined), run.rng, run);
  assert.equal(duel.rack.length, before.length);
  for (const i of [0, 3, 6]) assert.equal(duel.rack[i].id, before[i]);
  duel.toMove = 0;
  const held = slots();
  duels.swapTiles(duel, [held[2]], run.rng, run);
  assert.deepEqual(slots().filter((_, i) => i !== 2), held.filter((_, i) => i !== 2));
  // Dragging one tile onto another trades just those two.
  const now = slots();
  game.dropOnRack(a, now[0], 5);
  assert.deepEqual(slots(), [now[5], ...now.slice(1, 5), now[0], now[6]]);
});

void test("magic tiles do what they say", () => {
  const a = duelApp();
  const { duel, run } = a.saved;
  run.charms = [];
  const word = (enchant) => across("BOOM").map((p, i) => ({ ...p, tile: { ...p.tile, enchant: i ? undefined : enchant } }));
  const total = (enchant) => duels.preview(duel, word(enchant), dicts.nl, run, undefined).total;
  assert.equal(total("flame"), total() + 12);
  assert.equal(total("echo"), total() * 2);
  assert.ok(total("sharp") > total());
  run.warmth = 50;
  duel.foe.hp = 999;
  const placements = word("heart");
  duel.rack = placements.map((p) => p.tile);
  duels.playWord(duel, placements, duels.preview(duel, placements, dicts.nl, run, undefined), run.rng, run);
  assert.equal(run.warmth, 60);
});

void test("the small charms that change the rules do what they say", () => {
  const run = runs.newRun({ seed: 1, lang: "nl", difficulty: "medium" });
  for (const id of ["compass", "rope", "thermos"]) runs.takeGift(run, { kind: "charm", id });
  assert.equal(run.hints, runs.HINTS + 1);
  assert.equal(runs.startDuel(run).swaps, 5);
  run.warmth = 50;
  runs.winDuel(run);
  assert.equal(run.warmth, 55);
  for (let step = 0; step < runs.STEPS; step++) runs.advance(run);
  assert.equal(run.hints, runs.HINTS + 1);
});

void test("a daily climb is the same mountain and the same letters for everyone", () => {
  const start = () => {
    const a = app();
    game.begin(a, "daily");
    setOut(a);
    game.fight(a);
    game.pass(a);
    game.foeMove(a);
    return [a.saved.run.routes, a.saved.duel.rack, a.saved.duel.board];
  };
  assert.deepEqual(start(), start());
});

void test("a climb survives saving, reloading and finishing a duel", () => {
  const a = duelApp();
  game.hint(a);
  assert.equal(a.pending.length, 0, "one tap only asks");
  assert.equal(a.saved.run.hints, 3);
  game.hint(a);
  assert.ok(a.pending.length > 1);
  assert.equal(game.hintArmed(a), false);
  assert.equal(a.saved.run.hints, 2);
  game.play(a);
  assert.equal(a.saved.run.words, 1);
  const again = game.newApp(game.restore(JSON.parse(JSON.stringify(a.saved))), (l) => dicts[l], 1);
  game.resume(again);
  assert.equal(again.screen, "duel");
  if (!again.saved.duel.over) {
    const warmth = again.saved.run.warmth;
    game.foeMove(again);
    assert.ok(again.saved.run.warmth < warmth);
    again.saved.duel.foe.hp = 1;
    game.hint(again);
    game.hint(again);
    game.play(again);
  }
  game.settle(again);
  assert.equal(again.screen, "reward");
  takeFirst(again);
  assert.equal(again.screen, "path");
  assert.equal(again.saved.duel, null);
});

void test("a climb saved under the old rules is dropped, but not the profile", () => {
  const saved = game.restore({
    version: 1,
    lang: "en",
    difficulty: "hard",
    run: { region: 1 },
    duel: {},
    stage: "shop",
    stats: { summits: 2 },
    found: ["twins", "map"],
  });
  assert.equal(saved.run, null);
  assert.equal(saved.stage, "title");
  assert.equal(saved.lang, "en");
  assert.equal(saved.stats.summits, 2);
  assert.deepEqual(saved.found, ["twins"]);
});

void test("twelve wins reach the summit", () => {
  const a = duelApp();
  for (let win = 1; ; win++) {
    // A rack that can always play, whatever was drawn.
    a.saved.duel.board.fill(null);
    a.saved.duel.rack = tiles("STERENA", 800);
    // On some duels your opponent has the first word.
    game.foeMove(a);
    a.saved.duel.board.fill(null);
    a.saved.duel.foe.hp = 1;
    game.hint(a);
    game.hint(a);
    a.saved.run.hints = 3;
    game.play(a);
    game.settle(a);
    if (a.screen === "victory") return assert.equal(win, 12);
    takeFirst(a);
    if (a.screen === "story") game.enterRegion(a);
    game.fight(a);
    assert.equal(a.screen, "duel", "after win " + win);
  }
});

void test("the verdict waits for the winning blow to land", () => {
  const a = duelApp();
  a.saved.duel.foe.hp = 1;
  game.hint(a);
  game.hint(a);
  game.play(a);
  const verdict = (later) => view(a, Date.now() + later).scene.layers.some((l) => l.text === "Verder");
  assert.equal(verdict(100), false);
  assert.equal(verdict(5000), true);
});

void test("typing, dragging and recalling move tiles between rack and board", () => {
  const a = duelApp();
  const { duel } = a.saved;
  duel.rack = tiles("ZONAB?Q", 100);
  for (const letter of "zon") command(a, "type" + letter);
  assert.deepEqual(
    a.pending.map((p) => p.cell),
    [CENTER, CENTER + 1, CENTER + 2],
  );
  command(a, "back");
  assert.equal(a.pending.length, 2);
  command(a, "close");
  assert.equal(a.pending.length, 0);
  // Drag the first rack tile onto the centre square.
  const { scene } = view(a, Date.now());
  const source = scene.layers.find((l) => l.ref?.tile === 100 && l.run);
  const square = scene.layers.find((l) => l.ref?.pile === "cell" && l.ref.index === CENTER);
  const target = dropAt(scene.layers, source, square.x + 5, square.y + 5);
  assert.equal(target.ref.index, CENTER);
  drop(a, source, target);
  assert.equal(a.pending[0].tile.id, 100);
  // A blank asks for its letter first.
  game.tapRack(a, 105);
  game.tapCell(a, CENTER + 1);
  assert.equal(a.modal, "blank");
  press(a, "E");
  assert.equal(a.pending[1].as, "E");
});

void test("swaps are limited in a climb and cost the turn in classic", () => {
  const a = duelApp();
  const ids = () => a.saved.duel.rack.map((t) => t.id);
  const before = ids();
  game.swap(a);
  game.tapRack(a, before[0]);
  game.swap(a);
  assert.equal(a.saved.duel.swaps, 2);
  assert.equal(a.saved.duel.toMove, 0);
  assert.equal(ids().includes(before[0]), false);
  const classic = app("en");
  game.begin(classic, "classic");
  game.swap(classic);
  game.tapRack(classic, classic.saved.duel.rack[0].id);
  game.swap(classic);
  assert.equal(classic.saved.duel.toMove, 1);
});

void test("classic games run to a finish", () => {
  const a = app("en");
  a.saved.difficulty = "easy";
  game.begin(a, "classic");
  for (let turn = 0; turn < 200 && !a.saved.duel.over; turn++) {
    if (a.saved.duel.toMove) game.foeMove(a);
    else {
      const move = duels.insight(a.saved.duel, dicts.en);
      if (move) {
        a.pending = move.placements;
        game.play(a);
      } else game.pass(a);
    }
  }
  assert.ok(a.saved.duel.over);
  game.settle(a);
  assert.equal(a.screen, "result");
});

void test("starting over asks before dropping a climb", () => {
  const a = duelApp();
  const first = a.saved.run;
  game.open(a, "title");
  press(a, "Nieuwe klim");
  assert.equal(a.modal, "overwrite");
  assert.equal(a.saved.run, first);
  press(a, "Opnieuw");
  assert.notEqual(a.saved.run, first);
});

void test("every screen draws in both languages", () => {
  for (const lang of ["nl", "en"]) {
    const a = duelApp(lang);
    const { run } = a.saved;
    run.charms = charms.map((c) => c.id);
    const show = (screen) => {
      a.screen = screen;
      const { scene, actions } = view(a, Date.now());
      for (const layer of scene.layers) {
        assert.ok(Number.isFinite(layer.x + layer.y + layer.w + layer.h), screen);
        assert.ok(!/undefined|NaN/.test(String(layer.text ?? layer.art ?? "")), screen + layer.text);
        assert.ok(layer.id == null || actions[layer.id], screen);
      }
    };
    for (const modal of ["", "menu", "abandon", "overwrite"]) {
      a.modal = modal;
      show("duel");
    }
    a.modal = "";
    run.charms = charms.slice(0, 9).map((c) => c.id);
    run.warmth = 10;
    a.saved.reward = runs.winDuel(run);
    for (const screen of "title help stats collection story path reward bag victory defeat".split(" "))
      show(screen);
    for (const reward of ["charm", "workshop", "strong", "tiles"]) {
      run.routes = [{ foe: 0, steep: false, reward }, { foe: 1, steep: true, reward }];
      a.saved.reward = runs.winDuel(run);
      show("path");
      show("reward");
    }
    a.picking = 0;
    a.saved.reward = { gifts: [{ kind: "keep" }] };
    show("bag");
    for (const [region, list] of foes.entries())
      for (const index of list.keys()) {
        Object.assign(a.saved.duel.foe, { region, index });
        show("duel");
      }
    a.saved.duel.over = "won";
    show("result");
  }
});

void test("hovering lifts a button and then explains it, using art that exists", () => {
  const a = app();
  const layer = view(a, 0).scene.layers.find((l) => l.text === "Nieuwe klim");
  pointAt(a, { x: layer.x + layer.w / 2, y: layer.y + layer.h / 2 });
  view(a, 1000);
  const { scene } = view(a, 2000);
  const lifted = scene.layers.find((l) => l.text === "Nieuwe klim" && l.id != null);
  assert.equal(lifted.y, layer.y - 2);
  assert.ok(scene.layers.some((l) => l.art?.startsWith("word/btn_primary_hover")));
  assert.ok(scene.layers.some((l) => l.art?.startsWith("word/panel_parchment")), "tooltip");
  pointAt(a, null);
  assert.ok(!view(a, 3000).scene.layers.some((l) => l.art?.startsWith("word/panel_parchment")));
});

void test("every picture on every screen has a file", () => {
  const a = duelApp("nl");
  a.saved.run.charms = ["breath"];
  const missing = new Set();
  const check = () => {
    const { scene } = view(a, Date.now());
    const targets = scene.layers.filter((l) => l.id != null);
    for (const target of [null, ...targets]) {
      pointAt(a, target && { x: target.x + target.w / 2, y: target.y + target.h / 2 });
      view(a, 0);
      for (const l of view(a, 10_000).scene.layers)
        if (l.art && !["png", "jpg"].some((type) => existsSync("desktop/art/" + l.art + "." + type))) missing.add(l.art);
    }
    pointAt(a, null);
  };
  check();
  a.saved.run.warmth = 10;
  a.saved.reward = runs.winDuel(a.saved.run);
  // Every charm's picture shows up in the collection once found.
  a.saved.found = charms.map((c) => c.id);
  for (const screen of "path reward story victory defeat collection".split(" ")) {
    a.screen = screen;
    check();
  }
  a.screen = "path";
  for (const region of [1, 2]) {
    a.saved.run.region = region;
    check();
  }
  assert.deepEqual([...missing], []);
});

void test("the workbench throws out up to three tiles", () => {
  const a = game.newApp(game.restore(null), () => dicts.nl, 4);
  game.begin(a, "climb", true);
  game.enterRegion(a);
  a.saved.reward = { gifts: [{ kind: "remove" }, { kind: "double" }, { kind: "keep" }] };
  a.screen = "reward";
  const size = a.saved.run.bag.length;
  game.takeReward(a, 0);
  game.pickTile(a, a.saved.run.bag[0].id);
  // Once begun, only the workbench is left.
  assert.deepEqual(a.saved.reward.gifts, [{ kind: "remove" }]);
  assert.equal(a.screen, "bag");
  game.pickTile(a, a.saved.run.bag[0].id);
  game.pickTile(a, a.saved.run.bag[0].id);
  assert.equal(a.saved.run.bag.length, size - 3);
  assert.equal(a.saved.reward, null);
});

void test("the climb goes on past the summit, harder in health and damage only", () => {
  const run = runs.newRun({ seed: 6, lang: "nl", difficulty: "medium" });
  run.region = runs.REGIONS - 1;
  run.step = runs.STEPS - 1;
  const route = { foe: 0, steep: false, reward: "charm" };
  const summit = runs.foeFor(run, route);
  runs.advance(run);
  assert.equal(runs.beyond(run), 1);
  assert.equal(run.routes.length, 2);
  run.step = runs.STEPS - 1;
  const above = runs.foeFor(run, route);
  assert.ok(above.maxHp > summit.maxHp && above.power > summit.power);
  assert.deepEqual([above.skill.sharpness, above.skill.reach], [summit.skill.sharpness, summit.skill.reach]);
  // New animals live up there.
  assert.equal(above.region, runs.REGIONS);
  // Owning every charm still leaves something to choose.
  run.charms = charms.map((c) => c.id);
  run.routes = [{ foe: 4, steep: false, reward: "strong" }];
  run.chosen = 0;
  assert.ok(runs.winDuel(run).gifts.some((g) => g.kind === "tile"));
});

void test("keep climbing takes the summit's reward and carries on", () => {
  const a = game.newApp(game.restore(null), () => dicts.nl, 8);
  game.begin(a, "climb", true);
  const run = a.saved.run;
  run.region = runs.REGIONS - 1;
  run.step = runs.STEPS - 1;
  a.screen = "victory";
  game.climbOn(a);
  assert.equal(a.screen, "reward");
  takeFirst(a);
  assert.equal(a.screen, "story");
  assert.equal(a.saved.run.region, runs.REGIONS);
});

void test("the animals above the clouds each have a trick", () => {
  assert.equal(foes.length, runs.REGIONS + runs.LANDS);
  for (const land of foes.slice(runs.REGIONS)) {
    assert.equal(land.length, 5);
    assert.ok(land.every((foe) => foe.rule && foe.ruleText));
  }
  const fight = (rule) => {
    const run = runs.newRun({ seed: 12, lang: "nl", difficulty: "medium" });
    const duel = runs.startDuel(run);
    duel.foe.hp = 10;
    duel.toMove = 1;
    duel.turn = 9;
    const before = duel.rack.map((t) => t.id);
    duels.foeTurn(duel, dicts.nl, run.rng, run, rule);
    return { run, duel, before };
  };
  const plain = fight(undefined);
  const hurt = (f) => f.run.maxWarmth - f.run.warmth;
  assert.ok(hurt(plain) > 0);
  assert.equal(hurt(fight("rage")), hurt(plain) + 4);
  assert.equal(fight("drain").duel.foe.hp, 10 + hurt(plain));
  const robbed = fight("thief");
  assert.equal(robbed.duel.rack.filter((t) => !robbed.before.includes(t.id)).length, 1);
});

void test("the count adds your bonuses one at a time up to the total", () => {
  assert.deepEqual(runningTotals(10, [{ text: "+12" }, { text: "+1" }, { text: "×2" }, { text: "½" }]), [22, 23, 46, 23]);
  assert.deepEqual(runningTotals(20, [{ text: "×1½" }, { text: "×1¼" }]), [30, 38]);
});

void test("magic tiles are not promised to the rack; only kept tiles are", () => {
  const run = runs.newRun({ seed: 5, lang: "nl", difficulty: "medium" });
  run.bag.find((t) => t.letter === "N").enchant = "echo";
  let held = 0;
  for (let i = 0; i < 40; i++)
    if (runs.startDuel(run).rack.some((t) => t.enchant)) held++;
  assert.ok(held > 0 && held < 20);
});

void test("each region has two forks around a fixed stop with magic", () => {
  const run = runs.newRun({ seed: 9, lang: "nl", difficulty: "medium" });
  assert.deepEqual(run.plan.map((step) => step.length), [2, 1, 2]);
  assert.deepEqual(run.plan[1], ["tiles"]);
  assert.equal(run.routes.length, 2);
  runs.advance(run);
  assert.deepEqual(run.routes.map((r) => [r.reward, r.steep]), [["tiles", false]]);
});

void test("long words and a full rack earn a bonus, upgraded or not", () => {
  const run = runs.newRun({ seed: 3, lang: "nl", difficulty: "easy" });
  const duel = runs.startDuel(run, 0);
  const bonus = (word) =>
    duels.preview(duel, across(word, CENTER - 5), dicts.nl, { ...run, charms: [] }, undefined).bonuses;
  assert.deepEqual(bonus("BOMEN"), []);
  assert.deepEqual(bonus("BOEKERS").map((b) => b.source), ["bingo"]);
  assert.deepEqual(bonus("BOEKEREN").map((b) => [b.source, b.text]), [
    ["bingo", "+50"],
    ["long", "+10"],
  ]);
});

void test("six tiles earn a bonus, and so do three words at once", () => {
  const run = runs.newRun({ seed: 3, lang: "nl", difficulty: "easy" });
  const duel = runs.startDuel(run, 0);
  const bonus = (placements) =>
    duels
      .preview(duel, placements, dicts.nl, { ...run, charms: [] }, undefined)
      .bonuses.map((b) => [b.source, b.text]);
  assert.deepEqual(bonus(across("BOEKER", CENTER - 5)), [["many", "+15"]]);
  // With AS lying above, EN laid below it reads AE and SN too: three words.
  duel.board[CENTER] = { id: 90, letter: "A", as: "A" };
  duel.board[CENTER + 1] = { id: 91, letter: "S", as: "S" };
  assert.deepEqual(bonus(across("EN", CENTER + 11)), [["words", "+10"]]);
});

// A duel with a loadout of its own, and one word to lay in it.
const bench = (charmIds = []) => {
  const run = runs.newRun({ seed: 21, lang: "nl", difficulty: "medium" });
  run.charms = charmIds;
  const duel = runs.startDuel(run);
  duel.foe.hp = duel.foe.maxHp = 999;
  return { run, duel };
};
const lay = ({ run, duel }, placements) => {
  duel.toMove = 0;
  const result = duels.preview(duel, placements, dicts.nl, run, undefined);
  assert.equal(result.error, null, result.invalid + " " + JSON.stringify(result.words));
  duels.playWord(duel, placements, result, run.rng, run);
};
const enchanted = (word, enchant) => {
  const placements = across(word);
  placements[0].tile.enchant = enchant;
  return placements;
};

void test("every shape of a word is recognised", () => {
  const { run, duel } = bench();
  const context = (word, extra = {}) => ({
    ...duels.contextOf(duel, across(word), analyse(duel.board, across(word), dicts.nl, "nl"), run),
    ...extra,
  });
  const examples = {
    vowelStart: ["APPEL", "BOOM"],
    endsNST: ["BOMEN", "BOOM"],
    firstIsLast: ["TENT", "BOOM"],
    short: ["ZON", "BOMEN"],
    long: ["BOMEN", "ZON"],
    double: ["BOOM", "ZON"],
    rare: ["JAS", "ZON".replace("Z", "B")],
    allDifferent: ["ZON", "BOOM"],
    threeVowels: ["APPELTAART", "ZON"],
    oneVowel: ["BOOM", "BOMEN"],
    threeConsonants: ["HERFST", "BOMEN"],
    ij: ["IJS", "ZON"],
    alphabetical: ["BIJ", "ZON"],
  };
  for (const [name, [yes, no]] of Object.entries(examples)) {
    const word = (w) => ({ words: [w], placed: [...w] });
    assert.ok(shapes[name](context("ZON", word(yes))), name + " " + yes);
    assert.ok(!shapes[name](context("ZON", word(no))), name + " " + no);
  }
  assert.ok(shapes.across(context("ZON")) && !shapes.down(context("ZON")));
  assert.equal(shapes.tileCount(context("ZON")), 3);
  assert.ok(!shapes.crossWords(context("ZON")) && shapes.crossWords(context("ZON", { words: ["ZON", "NE"] })));
  assert.ok(!shapes.extendsFoe(context("ZON")));
  // A word built through a letter the opponent laid.
  duel.board[CENTER] = { id: 900, letter: "E", as: "E", owner: 1 };
  const hook = [{ cell: CENTER - 1, tile: { id: 901, letter: "N" }, as: "N" }];
  assert.ok(shapes.extendsFoe(duels.contextOf(duel, hook, analyse(duel.board, hook, dicts.nl, "nl"), run)));
});

void test("every state is read off the duel", () => {
  const { run, duel } = bench(["pebble"]);
  duel.board[0] = { id: 1, letter: "A", as: "A", owner: 0, enchant: "anchor" };
  duel.rack[0].enchant = "ember";
  const now = () => duels.statesOf(duel, run);
  assert.equal(duels.statesOf(duel, run, "anchor").tileOnBoard, 1);
  assert.equal(duels.statesOf(duel, run, "ember").tileOnRack, 1);
  assert.deepEqual([now().warmthFull, now().warmthLow, now().foeBelowHalf, now().smallBag, now().amulets], [true, false, false, false, 1]);
  run.warmth = 10;
  duel.foe.hp = 1;
  run.bag = run.bag.slice(0, 40);
  assert.deepEqual([now().warmthFull, now().warmthLow, now().foeBelowHalf, now().smallBag], [false, true, true, true]);
});

void test("every moment is noted when it happens", () => {
  const seen = new Set();
  const note = (of) => (of.events ?? []).forEach((moment) => seen.add(moment));
  // A duel that starts, a first word on the star, a second built on it.
  const one = bench();
  note(one.duel);
  lay(one, across("ZON"));
  note(one.duel);
  one.duel.turn = 2;
  lay(one, [{ cell: CENTER + 1 + SIZE, tile: { id: 950, letter: "P" }, as: "P" }]);
  note(one.duel);
  duels.foeTurn(one.duel, dicts.nl, one.run.rng, one.run);
  note(one.duel);
  duels.swapTiles(one.duel, [one.duel.rack[0].id], one.run.rng, one.run);
  note(one.duel);
  one.duel.toMove = 0;
  one.duel.bag = [];
  one.duel.discard = tiles("AEIOUNST", 960);
  duels.passTurn(one.duel, one.run.rng, one.run);
  note(one.duel);
  one.duel.foe.hp = 1;
  one.duel.board.fill(null);
  lay(one, across("ZON"));
  note(one.duel);
  // Three turns without a score bring the snow down.
  const stuck = bench();
  lay(stuck, across("ZON"));
  stuck.duel.scoreless = 2;
  stuck.duel.toMove = 0;
  duels.passTurn(stuck.duel, stuck.run.rng, stuck.run);
  note(stuck.duel);
  // The hint, and the climb's own moments.
  const a = duelApp();
  game.hint(a);
  game.hint(a);
  note(a.saved.duel);
  const run = runs.newRun({ seed: 3, lang: "nl", difficulty: "medium" });
  for (let step = 1; step < runs.STEPS; step++) runs.advance(run);
  const reward = runs.winDuel(run);
  runs.takeGift(run, reward.gifts[0]);
  note(run);
  runs.takeGift(run, { kind: "remove" }, run.bag[0].id);
  runs.takeGift(run, { kind: "double" }, run.bag[0].id);
  note(run);
  runs.advance(run);
  note(run);
  assert.deepEqual(moments.filter((moment) => !seen.has(moment)), []);
});

void test("the tiles that act on a moment do what they say", () => {
  // Growing: worth 2 more each time it is played, and it stays so.
  const grow = bench();
  const word = enchanted("ZON", "growing");
  word[0].tile = grow.run.bag.find((t) => t.letter === "Z");
  word[0].tile.enchant = "growing";
  lay(grow, word);
  assert.equal(word[0].tile.bonus, 2);
  assert.match(grow.duel.gains[0].text[0], /Z/);
  // Ember: warms while it waits on the rack.
  const ember = bench();
  ember.run.warmth = 50;
  ember.duel.rack[0].enchant = "ember";
  lay(ember, across("ZON"));
  assert.equal(ember.run.warmth, 53);
  // Seed: playing it turns another of your tiles in the same word magic.
  const seed = bench();
  const [o, n, e] = seed.run.bag.filter((t) => !t.enchant && t.letter !== "?");
  seed.duel.board[CENTER + 1] = { ...o, as: "O", owner: 0 };
  seed.duel.board[CENTER + 2] = { ...n, as: "N", owner: 0 };
  seed.duel.board[CENTER + 33] = { ...e, as: "E", owner: 0 };
  lay(seed, enchanted("Z", "seed"));
  const magic = [CENTER + 1, CENTER + 2].filter((cell) => seed.duel.board[cell].enchant);
  assert.equal(magic.length, 1);
  assert.ok(seed.run.bag.find((t) => t.id === seed.duel.board[magic[0]].id).enchant, "and stays so");
  assert.ok(!seed.duel.board[CENTER + 33].enchant, "not a tile outside the word");
  assert.match(seed.duel.gains[0].text[1], /is now a/);
  // Your opponent's letters are not yours to enchant.
  const theirs = bench();
  theirs.duel.board[CENTER + 1] = { id: 901, letter: "O", as: "O", owner: 1 };
  theirs.duel.board[CENTER + 2] = { id: 902, letter: "N", as: "N", owner: 1 };
  lay(theirs, enchanted("Z", "seed"));
  assert.ok(!theirs.duel.board[CENTER + 1].enchant && !theirs.duel.board[CENTER + 2].enchant);
  // Anchor: 2 on every word while it lies on the board.
  const anchor = bench();
  lay(anchor, enchanted("ZON", "anchor"));
  anchor.duel.toMove = 0;
  const hook = [{ cell: CENTER + 1 + SIZE, tile: { id: 950, letter: "P" }, as: "P" }];
  const result = duels.preview(anchor.duel, hook, dicts.nl, anchor.run, undefined);
  assert.deepEqual(result.bonuses.find((b) => b.source === "anchor"), { source: "anchor", text: "+2" });
});

void test("the amulets that act on a moment heal when they should", () => {
  const warm = (id, placements) => {
    const table = bench([id]);
    table.run.warmth = 50;
    lay(table, placements);
    return table.run.warmth - 50;
  };
  assert.equal(warm("hearth", across("ZON")), 3, "the star is a bonus square");
  assert.equal(warm("tea", across("ZON")), 0);
  assert.equal(warm("tea", across("AUTO")), 3);
});

void test("the lands past the summit differ in faces, squares and rules", () => {
  const land = (region) => {
    const run = runs.newRun({ seed: 4, lang: "nl", difficulty: "medium" });
    run.region = region;
    const duel = runs.startDuel(run);
    return { run, duel };
  };
  assert.deepEqual(land(0).duel.specials, []);
  assert.deepEqual([3, 4, 5, 6].map((r) => land(r).duel.specials[0].kind), ["gold", "half", "camp", "gold"]);
  assert.equal(new Set([3, 4, 5].map((r) => foes[runs.themeOf(land(r).run)][4].art)).size, 3);
  for (const [region, source, change] of [[3, "gold", "+10"], [4, "half", "×1½"]]) {
    const { run, duel } = land(region);
    duel.specials = [{ cell: CENTER, kind: source }];
    const result = duels.preview(duel, across("ZON"), dicts.nl, run, undefined);
    assert.equal(result.bonuses.find((b) => b.source === source).text, change);
  }
  const springs = land(5);
  springs.duel.specials = [{ cell: CENTER, kind: "camp" }];
  springs.run.warmth = 50;
  lay(springs, across("ZON"));
  assert.equal(springs.run.warmth, 56);
});

void test("you set out with one amulet, and a steep path gives two tiles", () => {
  const a = app();
  game.begin(a, "climb");
  game.enterRegion(a);
  assert.equal(a.screen, "reward");
  game.takeReward(a, 0);
  assert.equal(a.screen, "path");
  assert.equal(a.saved.run.charms.length, 1);
  assert.equal(a.saved.run.step, 0);
  game.fight(a, 1);
  game.foeMove(a);
  a.saved.duel.board.fill(null);
  a.saved.duel.foe.hp = 1;
  game.hint(a);
  game.hint(a);
  game.play(a);
  game.settle(a);
  takeOne(a);
  assert.equal(a.screen, "reward", "a second pick");
  takeOne(a);
  assert.equal(a.screen, "path");
  assert.equal(a.saved.run.step, 1);
  assert.equal(a.saved.run.bag.filter((t) => t.enchant).length, 2);
});

void test("a wild board keeps its squares, mirrored, off the middle lines", () => {
  const layout = wildLayout((items) => [...items].reverse());
  const count = (of) => of.filter((p) => p === "TW").length;
  assert.equal(layout[CENTER], "ST");
  assert.equal(count(layout), count(Array.from({ length: SIZE * SIZE }, (_, i) => premiumAt(i))));
  for (let cell = 0; cell < SIZE * SIZE; cell++) {
    assert.equal(layout[cell], layout[SIZE * SIZE - 1 - cell]);
    const edge = [0, SIZE - 1].includes(Math.floor(cell / SIZE)) || [0, SIZE - 1].includes(cell % SIZE);
    if (layout[cell] === "TW") assert.ok(edge, "triple off the edge");
    if (cell !== CENTER && (Math.floor(cell / SIZE) === 5 || cell % SIZE === 5)) assert.equal(layout[cell], "");
  }
  const run = runs.newRun({ seed: 3, lang: "nl", difficulty: "medium" });
  assert.equal(runs.startDuel(run).layout, undefined, "the first duel is always the usual board");
  run.routes[0].wild = true;
  const duel = runs.startDuel(run);
  assert.equal(duel.layout.length, SIZE * SIZE);
  duel.layout = Array(SIZE * SIZE).fill("");
  duel.layout[CENTER] = "TW";
  assert.equal(duels.preview(duel, across("ZON"), dicts.nl, run, undefined).score, 18);
});

void test("the play-again amulets each ask for something hard, and give one more go", () => {
  const short = bench(["encore", "haul", "chain", "carpet"]);
  lay(short, across("BOMEN"));
  assert.equal(short.duel.toMove, 1, "five letters on plain squares earns nothing");
  const again = bench(["haul"]);
  lay(again, across("HERFST", CENTER - 2));
  assert.equal(again.duel.toMove, 0);
  assert.equal(again.duel.turn, 0);
  // The same again does not earn a third.
  again.duel.board.fill(null);
  lay(again, across("HERFST", CENTER - 2).map((p, i) => ({ ...p, tile: { ...p.tile, id: 700 + i } })));
  assert.equal(again.duel.toMove, 1);
  // Each reads its own condition.
  const met = (id, context) => charm(id).trigger.when(context);
  const context = { words: ["HERFSTEN"], placed: ["H", "E"], covered: ["TW"] };
  assert.ok(met("encore", context) && met("carpet", context));
  assert.ok(!met("haul", context) && !met("chain", context));
  assert.ok(met("chain", { words: ["EN", "NE", "OF", "OM"] }) && !met("carpet", { covered: ["DW"] }));
});

void test("twin tracks lets you lay two separate words", () => {
  const { run, duel } = bench();
  for (const p of across("ZON")) duel.board[p.cell] = { ...p.tile, as: p.as, owner: 1 };
  // Under the Z and under the N, not in one line.
  const two = [
    { cell: CENTER + SIZE, tile: { id: 60, letter: "E" }, as: "E" },
    { cell: CENTER + 2 - SIZE, tile: { id: 61, letter: "E" }, as: "E" },
  ];
  assert.equal(duels.preview(duel, two, dicts.nl, run, undefined).error, "line");
  run.charms = ["tracks"];
  const result = duels.preview(duel, two, dicts.nl, run, undefined);
  assert.equal(result.error, null);
  assert.equal(result.words.length, 2);
  assert.equal(result.total, result.words[0].score + result.words[1].score);
});

// A board in mid-game, with plenty to choose from.
const busy = () => {
  const board = emptyBoard();
  for (const p of across("STERAN", CENTER - 2)) board[p.cell] = { ...p.tile, as: p.as, owner: 0 };
  const rack = tiles("ONDEAIT", 100);
  return { board, rack, moves: findMoves(board, rack, dicts.nl, "nl").filter((m) => m.common) };
};
const many = (style, sharpness) => {
  const { board, rack, moves } = busy();
  return Array.from({ length: 80 }, (_, i) =>
    chooseMove(moves, rack, "nl", { sharpness, reach: 11, style }, { seed: i + 1 }, { board }),
  );
};

void test("an opponent who misses nothing takes the best play, a dim one rarely", () => {
  const best = Math.max(...busy().moves.map((m) => m.score));
  assert.ok(many(undefined, 1)[0].score >= best - 12);
  const dim = many(undefined, 0.2);
  assert.ok(dim.reduce((n, m) => n + m.score, 0) / dim.length < best * 0.6);
});

void test("habits differ: greed covers red squares, a show-off lays longer words", () => {
  const red = (moves) => moves.filter((m) => m.placements.some((p) => ["TW", "DW"].includes(premiumAt(p.cell)))).length;
  assert.ok(red(many("greedy", 0.4)) > red(many(undefined, 0.4)));
  const length = (moves) => moves.reduce((n, m) => n + m.word.length, 0);
  assert.ok(length(many("showoff", 0.4)) > length(many(undefined, 0.4)));
  assert.ok(foes[0].some((foe) => foe.style) && foes[1].some((foe) => foe.style));
});

void test("the stacker amulet lays a tile over another letter, and only a different one", () => {
  const { run, duel } = bench();
  for (const p of across("KAT")) duel.board[p.cell] = { ...p.tile, as: p.as, owner: 1 };
  const over = (letter) => [{ cell: CENTER + 2, tile: { id: 70, letter }, as: letter }];
  assert.equal(duels.preview(duel, over("S"), dicts.nl, run, undefined).error, "none");
  run.charms = ["stack"];
  assert.equal(duels.preview(duel, over("T"), dicts.nl, run, undefined).error, "none");
  const result = duels.preview(duel, over("S"), dicts.nl, run, undefined);
  assert.equal(result.error, null);
  assert.equal(result.words[0].word, "KAS");
  lay({ run, duel }, over("S"));
  assert.equal(duel.board[CENTER + 2].as, "S");
});

void test("common word patterns pay extra, but only with the word builder", () => {
  const { run, duel } = bench();
  const found = (word) =>
    duels.preview(duel, across(word), dicts.nl, run, undefined).bonuses.filter((b) => b.source === "builder").map((b) => b.text);
  assert.deepEqual(found("GEBAK"), []);
  run.charms = ["builder"];
  assert.deepEqual(found("BOMEN"), []);
  assert.deepEqual(found("WERKER"), ["+3"]);
  assert.deepEqual(found("GEBAK"), ["+8"]);
  assert.deepEqual(found("HUISJE"), ["+8"]);
  assert.deepEqual(found("BED"), [], "too little left over");
});

void test("snow falls on the summit, is announced, blocks, and melts", () => {
  const { run, duel } = bench();
  duel.foe.region = 2;
  run.warmth = run.maxWarmth = 9999;
  const round = () => {
    duel.toMove = 1;
    duels.foeTurn(duel, dicts.nl, run.rng, run, undefined);
  };
  round();
  const [first] = duel.flakes;
  assert.ok(first !== undefined && !duel.board[first] && !duel.snow.length, "flakes first");
  round();
  const settled = duel.snow.find((s) => s.cell === first);
  assert.ok(!settled || settled.left === 3);
  duel.snow = [{ cell: CENTER, left: 1 }];
  duel.flakes = [];
  duel.board.fill(null);
  assert.equal(duels.preview(duel, across("ZON"), dicts.nl, run, undefined).error, "snow");
  assert.ok(findMoves(duel.board, tiles("ZONEN"), dicts.nl, "nl", duels.rulesFor(duel, undefined)).every((m) => m.placements.every((p) => p.cell !== CENTER)));
  round();
  assert.ok(!duel.snow.some((s) => s.cell === CENTER), "melted");
  // Nowhere else does it snow.
  const valley = bench();
  valley.duel.toMove = 1;
  duels.foeTurn(valley.duel, dicts.nl, valley.run.rng, valley.run, undefined);
  assert.equal(valley.duel.flakes, undefined);
});

void test("your opponent opens on a steep path and in a boss duel", () => {
  const run = runs.newRun({ seed: 2, lang: "nl", difficulty: "easy" });
  assert.equal(runs.startDuel(run, 0).toMove, 0);
  assert.equal(runs.startDuel(run, 1).toMove, 1);
  for (let step = 1; step < runs.STEPS; step++) runs.advance(run);
  assert.equal(runs.startDuel(run).toMove, 1);
});

void test("the snowball keeps rolling from duel to duel", () => {
  const first = bench(["snowball"]);
  const extra = () => duels.preview(first.duel, across("ZON"), dicts.nl, first.run, undefined).bonuses.find((b) => b.source === "snowball")?.text;
  assert.equal(extra(), undefined);
  first.duel.foe.hp = 1;
  lay(first, across("ZON"));
  assert.equal(first.run.snowball, 1);
  first.duel = runs.startDuel(first.run);
  assert.equal(extra(), "+1");
});
