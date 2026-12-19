// Both native hosts draw the same ordered layers on a 900 × 700 table.
import { game, windowOptions } from "./output/game.json";
import { rowColOf } from "../src/pyramid/game";
import { LAYOUT, isAvailable } from "../src/tripeaks/game";

const cream = "#fff8e6",
  gold = "#f4ca83",
  muted = "#b1cbd9";

export function buildBoard(model) {
  const {
    state: s,
    selected,
    status,
    action,
    choose,
    deal,
    restart,
    undo,
    hint,
    advance,
    play,
    remove,
  } = model;
  const layers = [],
    actions = [];
  function bind(fn) {
    return fn ? actions.push(fn) - 1 : null;
  }
  function image(art, x, y, w, h, id = null) {
    layers.push({ art, x, y, w, h, id });
  }
  function text(value, x, y, w, size, color = cream, id = null) {
    layers.push({ text: String(value), x, y, w, h: size + 8, size, color, id });
  }
  const title = windowOptions.title;
  image("mark", 27, 14, 43, 39);
  image(title, 76, 15, 150, 40);
  const newGame = bind(restart);
  function button(label, icon, x, id, primary = false, y = 18) {
    const w = primary ? 118 : 86;
    image(primary ? "primary" : "secondary", x, y, w, 36, id);
    if (icon) image(icon, x + 13, y + 10, 16, 16, id);
    const pad = icon ? 28 : 0;
    text(label, x + pad, y + 7, w - pad - 4, 13, primary ? "#12273c" : cream, id);
  }
  button("New game", "deal", 754, newGame, true);
  button("Undo", "undo", 658, bind(undo));
  if (hint) button("Hint", "hint", 562, bind(hint));

  function metric(label, value, x) {
    text(label, x, 13, 86, 10, muted);
    text(value, x, 29, 86, 18, gold);
  }
  metric("MOVES", s.moves, game === "spider" ? 232 : 310);
  if (s.score != null) metric("SCORE", s.score, 404);
  if (game === "spider") metric("RUNS", s.completed + " / 8", 318);
  if (game === "hearts") metric("HAND", s.handNum + 1, 404);

  function card(x, y, c, empty, tap, active = false) {
    const id = bind(tap);
    if (c || empty === "back") image("shadow", x - 4, y - 2, 88, 118);
    if (active) image("active", x - 3, y - 3, 86, 116, id);
    image(c ? (c.faceUp ? c.rank + c.suit : "back") : empty, x, y, 80, 110, id);
    return id;
  }
  function pile(x, y, c, empty, pile, index, cardIndex) {
    const ref = { pile, index, cardIndex };
    const active =
      selected?.pile === pile && selected.index === index && selected.cardIndex === cardIndex;
    card(x, y, c, empty, () => choose(ref, c), active);
  }
  if (game === "hearts") {
    ["You", "West", "North", "East"].forEach((seat, i) => {
      const x = 228 + i * 121;
      text(seat, x - 15, 124, 110, 15);
      text(s.totals[i] + "  (+" + s.scoreThisHand[i] + ")", x - 15, 150, 110, 13, gold);
      card(x, 186, s.trick.plays[i], "slot");
    });
    if (action) button(action, null, 391, bind(advance), true, 325);
    const hand = s.hands[0];
    hand.forEach((c, i) =>
      card(
        410 + (i - (hand.length - 1) / 2) * 64,
        400,
        c,
        "slot",
        () => play(c),
        !!s.pending[0]?.some((p) => p.id === c.id),
      ),
    );
  } else {
    let x = game === "klondike" ? 122 : game === "freecell" ? 74 : s.waste ? 362 : 410;
    const top = 97;
    if (s.stock) {
      const id = card(x, top, null, s.stock.length ? "back" : "empty", deal);
      image("count", x + 23.5, top + 96, 33, 20, id);
      text(s.stock.length, x + 23.5, top + 96, 33, 11, cream, id);
      x += 96;
    }
    if (s.waste) {
      pile(
        x,
        top,
        s.waste[s.waste.length - 1],
        "waste",
        "waste",
        0,
        game === "klondike" ? s.waste.length - 1 : undefined,
      );
    }
    s.cells?.forEach((c, i) => pile(x + i * 96, top, c, "free", "cell", i, 0));
    // Foundations accept any ace, so the remaining suit marks follow the deal.
    if (s.foundations) {
      const available = ["S", "H", "C", "D"].filter(
        (suit) => !s.foundations.some((p) => p[0]?.suit === suit),
      );
      s.foundations.forEach((p, i) =>
        pile(
          (game === "klondike" ? 410 : 458) + i * 96,
          top,
          p[p.length - 1],
          p.length ? "slot" : "slot" + available.shift(),
          "foundation",
          i,
          p.length - 1,
        ),
      );
    }
    if (game === "pyramid" || game === "tripeaks") {
      (s.pyramid || s.tableau).forEach((c, i) => {
        if (c.removed) return;
        if (s.pyramid) {
          const { row, col } = rowColOf(i);
          pile(410 + (col - row / 2) * 92, 235 + row * 46, c, "slot", "pyramid", i);
        } else
          card(
            14 + LAYOUT[i].x * 44,
            246 + LAYOUT[i].row * 62,
            { ...c, faceUp: s.allFaceUp || isAvailable(s, i) },
            "slot",
            () => remove(i),
          );
      });
    } else {
      const gap = game === "spider" ? 87 : 96;
      s.tableau.forEach((p, i) => {
        const left = 410 + (i - (s.tableau.length - 1) / 2) * gap;
        if (!p.length) pile(left, 239, null, "empty", "tableau", i);
        let y = 239;
        const span = p.slice(0, -1).reduce((n, c) => n + (c.faceUp ? 23 : 19), 0);
        const ratio = Math.min(1, 282 / Math.max(1, span));
        p.forEach((c, j) => {
          pile(left, y, c, "slot", "tableau", i, j);
          y += (c.faceUp ? 23 : 19) * ratio;
        });
      });
    }
  }
  text(status, 30, 654, 840, 13, selected || model.emphasis ? gold : cream);
  return { board: { title, layers, newGame }, actions };
}
