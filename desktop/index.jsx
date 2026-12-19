import { root, useState, useEffect } from "@lynx-js/react";
import * as klondike from "../src/klondike/game";
import * as freecell from "../src/freecell/game";
import * as spider from "../src/spider/game";
import * as pyramid from "../src/pyramid/game";
import * as tripeaks from "../src/tripeaks/game";
import * as hearts from "../src/hearts/game";
import { pickPass, pickPlay } from "../src/hearts/ai";
import { game, windowOptions } from "./output/game.json";
import "./table.css";
import { buildBoard } from "./board";
import art from "./output/art.json";

const rules = { klondike, freecell, spider, pyramid, tripeaks, hearts }[game];
const suits = { H: "♥", D: "♦", S: "♠", C: "♣" };
const describe = (ref) => ref.pile + " " + (ref.index + 1);
const same = (a, b) => a?.pile === b.pile && a.index === b.index && a.cardIndex === b.cardIndex;

function App() {
  const [state, setState] = useState(() => rules.newState());
  const [selected, select] = useState(null);
  const [message, notify] = useState("");
  const [revision, refresh] = useState(0);

  // The shared engines mutate the deal and keep their own undo snapshots.
  function update(ok, next = null) {
    select(next);
    notify(ok ? "" : "That move is unavailable");
    refresh(revision + 1);
  }

  function choose(ref, card) {
    if (game === "pyramid") {
      if (!pyramid.refAvailable(state, ref)) return update(false);
      if (card.rank === "K") return update(pyramid.removeKing(state, ref));
      if (same(selected, ref)) return update(true);
      if (selected) return update(pyramid.removePair(state, selected, ref));
      return update(true, ref);
    }
    if (game === "tripeaks") return;
    if (same(selected, ref)) return update(rules.autoMove(state, ref));
    if (selected && rules.move(state, selected, ref)) return update(true);
    update(!!card?.faceUp, card?.faceUp ? ref : null);
  }

  function advance() {
    if (state.phase === "pass") {
      if (state.pending[0]?.length !== 3) return update(false);
      for (let i = 1; i < 4; i++) hearts.setPending(state, i, pickPass(state.hands[i]));
      hearts.commitPass(state);
    } else if (state.phase === "between") hearts.nextHand(state);
    else if (hearts.isTrickPendingClear(state)) hearts.clearCompletedTrick(state);
    while (state.phase === "play" && state.currentPlayer && !hearts.isTrickPendingClear(state)) {
      const seat = state.currentPlayer;
      if (!hearts.playCard(state, seat, pickPlay(state, seat))) return update(false);
    }
    update(true);
  }

  const passing = state.phase === "pass";
  const action =
    game !== "hearts"
      ? null
      : passing
        ? "Pass " + { L: "left", R: "right", A: "across" }[state.passDir]
        : state.phase === "between"
          ? "Next hand"
          : state.phase === "done"
            ? null
            : hearts.isTrickPendingClear(state)
              ? "Next trick"
              : state.currentPlayer
                ? "Continue"
                : null;
  function hint() {
    const move = rules.hint(state);
    if (!move) return notify(state.stock?.length ? "Deal from the stock" : "No hint available");
    if (move.refs)
      return notify(
        move.refs
          .map((ref) => {
            const card = pyramid.refCard(state, ref);
            return card.rank + suits[card.suit];
          })
          .join(" + "),
      );
    if (game === "tripeaks") {
      const card = state.tableau[move.tableauIndex];
      return notify(card.rank + suits[card.suit]);
    }
    select(move.src);
    notify(describe(move.src) + " → " + describe(move.dst));
  }

  const won = rules.isWon?.(state);
  function play(card) {
    if (passing) return update(hearts.togglePassSelection(state, card));
    if (action || !hearts.playCard(state, 0, card, { pushUndo: true })) return update(false);
    advance();
  }
  const status = won
    ? "You won!"
    : message ||
      (selected
        ? "Choose a destination"
        : game === "hearts"
          ? "Low score wins"
          : game === "pyramid"
            ? "Pair cards totaling 13 or select a king"
            : game === "tripeaks"
              ? state.waste.length
                ? "Select a card one rank above or below the waste"
                : "Deal a card from the stock to begin"
              : "Select a card and a destination, or double-tap to auto-move.");
  function restart() {
    setState(rules.newState());
    update(true);
  }
  const { board, actions } = buildBoard({
    emphasis: won || !!message,
    state,
    selected,
    status: passing
      ? "Choose three cards to pass"
      : game === "hearts" && state.phase === "done"
        ? "Winner: " + ["You", "West", "North", "East"][hearts.winner(state)]
        : status,
    action,
    choose,
    restart,
    play,
    advance,
    hint: rules.hint ? hint : null,
    undo: () => update(rules.undo(state)),
    deal: () => update(rules.dealFromStock(state)),
    remove: (index) => update(tripeaks.removeTableau(state, index)),
  });
  useEffect(() => {
    if (!__LINUX__) return;
    const events = lynx.getJSModule("GlobalEventEmitter");
    const tap = (id) => actions[id]?.();
    events.addListener("solitaireTap", tap);
    NativeModules.bridge.send("board", board);
    return () => events.removeListener("solitaireTap", tap);
  });
  const fit = (width, height) => Math.min(width / 900, height / 700);
  const [scale, setScale] = useState(fit(windowOptions.width, windowOptions.height));
  if (__LINUX__) return <view className="table" />;
  return (
    <view
      className="table"
      bindlayoutchange={({ detail }) => {
        if (detail.width && detail.height) setScale(fit(detail.width, detail.height));
      }}
    >
      <image className="sky" src={art.sky} mode="scaleToFill" />
      <view style={{ width: 900 * scale + "px", height: 700 * scale + "px" }}>
        <view className="rule" style={{ top: 72 * scale + "px" }} />
        {board.layers.map(({ x, y, w, h, id, art: name, text, size, color }, i) => {
          const style = {
            left: x * scale + "px",
            top: y * scale + "px",
            width: w * scale + "px",
            height: h * scale + "px",
          };
          const tap = id == null ? undefined : actions[id];
          return name ? (
            <image
              key={i}
              className="layer"
              mode="scaleToFill"
              src={art[name]}
              style={style}
              bindtap={tap}
              pointer-events={id == null ? "none" : "auto"}
            />
          ) : (
            <text
              key={i}
              className="layer copy"
              style={{
                ...style,
                color,
                fontSize: size * scale + "px",
                lineHeight: h * scale + "px",
              }}
              bindtap={tap}
            >
              {text}
            </text>
          );
        })}
      </view>
    </view>
  );
}

root.render(<App />);
