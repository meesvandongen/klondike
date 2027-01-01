// Both native hosts draw the same ordered layers on a 900 × 700 table.
import { rowColOf } from "../src/pyramid/game";
import { LAYOUT, isAvailable } from "../src/tripeaks/game";

import { levels, descriptions, help, hoverHelp, clock } from "./controls";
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
  const { game, title } = model;
  image("mark", 27, 14, 43, 39);
  image(title, 76, 15, 150, 40);
  const newGame = bind(restart);
  function button(label, icon, x, id, primary = false, y = 18, w = primary ? 118 : 86) {
    image(primary ? "primary" : "secondary", x, y, w, 36, id);
    if (icon) image(icon, x + 13, y + 10, 16, 16, id);
    const pad = icon ? 28 : 0;
    text(label, x + pad, y + 7, w - pad - (icon ? 4 : 0), 13, primary ? "#12273c" : cream, id);
  }
  button("New game", "deal", 754, newGame, true);
  if (!model.page) button("Undo", "undo", 658, bind(undo));
  if (!model.page && hint) button("Hint", "hint", 562, bind(hint));

  function metric(label, value, x) {
    text(label, x, 13, 86, 10, muted);
    text(value, x, 29, 86, 18, gold);
  }
  metric("MOVES", s.moves, 320);
  if (game !== "spider" && s.score != null) metric("SCORE", s.score, 404);
  if (game === "spider") metric("RUNS", s.completed + " / 8", 394);
  if (game === "hearts") metric("HAND", s.handNum + 1, 404);

  const { options, page, command, change, draft } = model;
  const auto = game === "klondike" || game === "freecell";
  const highlights = game !== "hearts";
  metric("TIME", clock(model.seconds), 478);
  layers[layers.length - 1].timer = true;
  button(
    page ? "Close" : "Menu",
    null,
    236,
    bind(() => command(page ? "close" : "options")),
  );
  if (page) {
    const tab = (name, label, x) =>
      button(
        label,
        null,
        x,
        bind(() => command(name)),
        page === name,
        112,
        118,
      );
    tab("options", "Options", 259);
    tab("stats", "Statistics", 391);
    tab("help", "Help", 523);
    const line = (value, y, color = cream, size = 16) => text(value, 40, y, 820, size, color);
    if (page === "options") {
      line("DIFFICULTY", 184, muted, 12);
      levels.forEach((value, i) =>
        button(
          ["Easy", "Medium", "Hard"][i],
          null,
          259 + i * 132,
          bind(() => change({ difficulty: value })),
          value === draft.difficulty,
          218,
          118,
        ),
      );
      line(descriptions[game][levels.indexOf(draft.difficulty)], 268, gold);
      // Rule toggles share one centred row.
      const toggles = [];
      if (game === "klondike")
        toggles.push(["Draw " + draft.draw, () => change({ draw: draft.draw === 1 ? 3 : 1 })]);
      if (game === "hearts")
        toggles.push([
          draft.targetScore + " points",
          () => change({ targetScore: draft.targetScore === 100 ? 50 : 100 }),
        ]);
      if (auto) toggles.push(["Auto: " + (draft.auto ? "on" : "off"), () => change({ auto: !draft.auto })]);
      if (highlights)
        toggles.push([
          "Highlight: " + (draft.highlight ? "on" : "off"),
          () => change({ highlight: !draft.highlight }),
        ]);
      const rowLeft = 450 - (toggles.length * 118 + (toggles.length - 1) * 28) / 2;
      toggles.forEach(([label, fn], i) => button(label, null, rowLeft + i * 146, bind(fn), true, 326));
      line("CARD SIZE", 394, muted, 12);
      button(
        "−",
        null,
        298,
        bind(() => command("out")),
        false,
        426,
      );
      button(
        draft.zoom + "%",
        null,
        407,
        bind(() => command("reset")),
        false,
        426,
      );
      button(
        "+",
        null,
        516,
        bind(() => command("in")),
        false,
        426,
      );
      const reset = ["difficulty", "draw", "targetScore"].some(
        (key) => draft[key] !== options[key],
      );
      if (reset) line("Changing deal rules starts a new game.", 506, gold, 14);
      button(
        reset ? "Save & deal" : "Save",
        null,
        391,
        bind(() => command("save")),
        true,
        550,
      );
    } else if (page === "stats") {
      line("GAMES PLAYED", 208, muted, 12);
      line(options.played, 232, gold, 30);
      line("WINS", 310, muted, 12);
      line(
        options.wins +
          "  ·  " +
          Math.round((100 * options.wins) / Math.max(1, options.played)) +
          "%",
        334,
        gold,
        30,
      );
      line("FASTEST WIN", 412, muted, 12);
      line(options.best ? clock(options.best) : "—", 436, gold, 30);
      line("BEST SCORE", 514, muted, 12);
      line(options.high, 538, gold, 30);
    } else {
      line(help[game], 218, gold);
      if (model.draggable) {
        line("Click for an automatic move or drag a card or run to its destination.", 268);
        if (game !== "spider") line("Build foundations by suit from ace to king.", 304);
      }
      line("KEYBOARD", 370, muted, 12);
      line(
        "F2   New game      ·      Ctrl / ⌘ Z   Undo" + (hint ? "      ·      H   Hint" : ""),
        412,
      );
      line("Ctrl / ⌘   +   −   0     Zoom in, out or reset", 454);
      if (auto) line("Ctrl / ⌘ A   Toggle safe auto-play", 496);
      if (highlights) {
        line("HOVER", 548, muted, 12);
        line(hoverHelp[game], 580);
      }
    }
    return { board: { title, layers, newGame }, actions };
  }
  const cards = [];
  const scale = options.zoom / 100;
  // The sprite layer of the most recent card(), which drag and hover use.
  let face = null;
  function card(x, y, c, empty, tap, active = false) {
    const id = bind(tap);
    function sprite(name, w, h, action) {
      image(name, x + 40 - (w * scale) / 2, y + 55 - (h * scale) / 2, w * scale, h * scale, action);
    }
    // Hover highlight: a coloured frame like the selection's, plus a light tint.
    const hl = !active && c?.faceUp ? model.highlight?.(c) : null;
    const kind = hl ? hl[0].toUpperCase() + hl.slice(1) : null;
    if (c || empty === "back") sprite("shadow", 88, 118);
    if (active) sprite("active", 86, 116, id);
    else if (kind) sprite("glow" + kind, 86, 116);
    sprite(c ? (c.faceUp ? c.rank + c.suit : "back") : empty, 80, 110, id);
    face = layers[layers.length - 1];
    if (c?.faceUp) {
      face.card = { id: c.id, rank: c.rank, suit: c.suit, faceUp: true };
      face.at = { x, y };
    }
    if (kind) sprite("tint" + kind, 80, 110);
    return id;
  }
  const foundationX = (i) => (game === "klondike" ? 410 : 458) + i * 96;
  function pile(x, y, c, empty, pile, index, cardIndex) {
    const ref = { pile, index, cardIndex };
    const active =
      selected?.pile === pile && selected.index === index && selected.cardIndex === cardIndex;
    card(x, y, c, empty, () => choose(ref, c), active);
    if (model.draggable) {
      const layer = face;
      cards.push(layer);
      layer.ref = ref;
      if (c?.faceUp) layer.run = [layer.id];
    }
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
      const badge = top + 55 + 55 * scale - 14;
      image("count", x + 23.5, badge, 33, 20, id);
      text(s.stock.length, x + 23.5, badge, 33, 11, cream, id);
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
    // A card still in flight has not landed on its pile yet.
    if (s.foundations) {
      const flying = new Set(model.flights?.map((f) => f.card.id));
      const landed = s.foundations.map((p) => p.filter((c) => !flying.has(c.id)));
      const available = ["S", "H", "C", "D"].filter(
        (suit) => !landed.some((p) => p[0]?.suit === suit),
      );
      landed.forEach((p, i) =>
        pile(
          foundationX(i),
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
  // A drag picks up the entire legal run, including partially covered cards.
  for (const layer of cards) {
    const { pile, index, cardIndex } = layer.ref;
    if (!layer.run || pile !== "tableau") continue;
    if (!model.validRun(s.tableau[index].slice(cardIndex))) {
      delete layer.run;
      continue;
    }
    layer.run = cards
      .filter((c) => c.ref.pile === pile && c.ref.index === index && c.ref.cardIndex >= cardIndex)
      .map((c) => c.id);
  }
  // Drawn last, over the table. Earlier flights go on top of later ones.
  for (const { card: c, from, progress } of [...(model.flights || [])].reverse()) {
    const i = s.foundations.findIndex((p) => p.some((other) => other.id === c.id));
    if (i < 0 || progress >= 1) continue;
    card(
      from.x + (foundationX(i) - from.x) * progress,
      from.y + (97 - from.y) * progress,
      c,
      "slot",
      null,
    );
  }
  if (game === "spider") text("Score " + s.score, 775, 654, 112, 12, gold);
  text(options.difficulty.toUpperCase(), 16, 654, 100, 11, gold);
  text(status, 120, 654, 660, 13, selected || model.emphasis ? gold : cream);
  return { board: { title, layers, newGame }, actions };
}
