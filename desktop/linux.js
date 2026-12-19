// Lynxtron's Linux backend has no window surface. Send only visible cards and
// opaque action indices to the native host. All moves run in the Lynx bundle.
import { useEffect } from "@lynx-js/react";
import { game, windowOptions } from "./output/game.json";
import { rowColOf } from "../src/pyramid/game";
import { LAYOUT } from "../src/tripeaks/game";

export function useLinuxBoard(model) {
  useEffect(() => {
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
    const actions = [];
    function bind(fn) {
      return fn ? actions.push(fn) - 1 : null;
    }
    const cards = [];
    function add(x, y, card, label, tap, active = false) {
      cards.push({
        x,
        y,
        face: card?.faceUp ? card.rank + card.suit : "",
        label,
        active,
        id: bind(tap),
      });
    }
    function pile(x, y, card, label, pile, index, cardIndex) {
      const ref = { pile, index, cardIndex };
      const active =
        selected?.pile === pile && selected.index === index && selected.cardIndex === cardIndex;
      add(x, y, card, label, () => choose(ref, card), active);
    }
    const buttons = [
      ["New game", bind(restart)],
      ["Undo", bind(undo)],
    ];
    if (hint) buttons.push(["Hint", bind(hint)]);
    if (action) buttons.push([action, bind(advance)]);
    let info = s.moves + (s.moves === 1 ? " move" : " moves");
    if (s.score != null) info += "     " + s.score + " points";
    if (game === "spider") info += "     " + s.completed + "/8 runs";
    if (game === "hearts") {
      info = ["You", "West", "North", "East"]
        .map((seat, i) => seat + " " + s.totals[i] + " (+" + s.scoreThisHand[i] + ")")
        .join("    ");
      s.trick.plays.forEach((card, i) =>
        add(210 + i * 112, 190, card, ["You", "West", "North", "East"][i]),
      );
      s.hands[0].forEach((card, i) =>
        add(
          420 + (i - s.hands[0].length / 2) * 62,
          390,
          card,
          "",
          () => play(card),
          !!s.pending[0]?.some((c) => c.id === card.id),
        ),
      );
    } else {
      let x =
        420 - 42 * ((s.stock ? 2 : 0) + (s.cells?.length || 0) + (s.foundations?.length || 0));
      if (s.stock) {
        add(x, 109, null, "Deal " + s.stock.length, deal);
        x += 84;
      }
      if (s.waste) {
        pile(
          x,
          109,
          s.waste[s.waste.length - 1],
          "Waste",
          "waste",
          0,
          game === "klondike" ? s.waste.length - 1 : undefined,
        );
        x += 84;
      }
      s.cells?.forEach((card, i) => {
        pile(x, 109, card, "Free", "cell", i, 0);
        x += 84;
      });
      s.foundations?.forEach((p, i) => {
        pile(x, 109, p[p.length - 1], "Ace", "foundation", i, p.length - 1);
        x += 84;
      });
      if (game === "pyramid" || game === "tripeaks") {
        (s.pyramid || s.tableau).forEach((card, i) => {
          if (card.removed) return;
          if (s.pyramid) {
            const { row, col } = rowColOf(i);
            pile(382 + (col - row / 2) * 84, 230 + row * 52, card, "", "pyramid", i);
          } else add(4 + LAYOUT[i].x * 42, 230 + LAYOUT[i].row * 52, card, "", () => remove(i));
        });
      } else
        s.tableau.forEach((p, i) => {
          const left = 424 + (i - s.tableau.length / 2) * 84;
          if (!p.length) pile(left, 230, null, "Empty", "tableau", i);
          p.forEach((card, j) =>
            pile(left, 230 + j * Math.min(32, 340 / p.length), card, "", "tableau", i, j),
          );
        });
    }
    const events = lynx.getJSModule("GlobalEventEmitter");
    const tap = (id) => actions[id]?.();
    events.addListener("solitaireTap", tap);
    NativeModules.bridge.send("board", {
      title: windowOptions.title,
      buttons,
      cards,
      status,
      info,
    });
    return () => events.removeListener("solitaireTap", tap);
  });
}
