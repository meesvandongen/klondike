import { root, useState } from "@lynx-js/react";
import * as klondike from "../src/klondike/game";
import * as freecell from "../src/freecell/game";
import * as spider from "../src/spider/game";
import * as pyramid from "../src/pyramid/game";
import * as tripeaks from "../src/tripeaks/game";
import * as hearts from "../src/hearts/game";
import { pickPass, pickPlay } from "../src/hearts/ai";
import { game, windowOptions } from "./output/game.json";
import "./table.css";
import { useLinuxBoard } from "./linux";

const rules = { klondike, freecell, spider, pyramid, tripeaks, hearts }[game];
const suits = { H: "♥", D: "♦", S: "♠", C: "♣" };
const seats = ["You", "West", "North", "East"];
const describe = (ref) => ref.pile + " " + (ref.index + 1);
const same = (a, b) => a?.pile === b.pile && a.index === b.index && a.cardIndex === b.cardIndex;

function Card({ card, label, active, tap, style }) {
  const red = card && (card.suit === "H" || card.suit === "D") ? " red" : "";
  const face = card?.faceUp;
  const variant = active ? "selected" : !card ? "empty" : face ? "" : "back";
  return (
    <view className={"card " + variant} style={style} bindtap={tap}>
      {face ? (
        <>
          <text className={"rank" + red}>{card.rank + suits[card.suit]}</text>
          <text className={"symbol" + red}>{suits[card.suit]}</text>
        </>
      ) : (
        <text className="light">{label || "◆"}</text>
      )}
    </view>
  );
}

function Button({ label, tap }) {
  return (
    <view className="button" bindtap={tap}>
      <text className="label">{label}</text>
    </view>
  );
}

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

  function slot(card, pile, index, label, cardIndex) {
    const ref = { pile, index, cardIndex };
    return (
      <view key={pile + index} className="slot">
        <Card
          card={card}
          active={same(selected, ref)}
          label={label}
          tap={() => choose(ref, card)}
        />
      </view>
    );
  }

  function controls() {
    return (
      <view className="row">
        {state.stock && (
          <view className="slot">
            <Card
              card={state.stock[state.stock.length - 1]}
              label={"Deal " + state.stock.length}
              tap={() => update(rules.dealFromStock(state))}
            />
          </view>
        )}
        {state.waste &&
          slot(
            state.waste[state.waste.length - 1],
            "waste",
            0,
            "Waste",
            game === "klondike" ? state.waste.length - 1 : undefined,
          )}
        {state.cells?.map((card, i) => slot(card, "cell", i, "Free", 0))}
        {state.foundations?.map((cards, i) =>
          slot(cards[cards.length - 1], "foundation", i, "Ace", cards.length - 1),
        )}
        {game === "spider" && <text className="status">Runs cleared: {state.completed}/8</text>}
      </view>
    );
  }

  function columns() {
    return (
      <view className="row">
        {state.tableau.map((cards, index) => {
          if (!cards.length) return slot(null, "tableau", index, "Empty");
          const step = Math.min(32, Math.floor(340 / cards.length));
          return (
            <view key={index} className="slot">
              {cards.map((card, cardIndex) => {
                const ref = { pile: "tableau", index, cardIndex };
                return (
                  <Card
                    key={card.id}
                    card={card}
                    active={same(selected, ref)}
                    style={{ position: "absolute", top: cardIndex * step + "px" }}
                    tap={() => choose(ref, card)}
                  />
                );
              })}
            </view>
          );
        })}
      </view>
    );
  }

  function peaks() {
    const isPyramid = game === "pyramid";
    return (
      <view className="board">
        {(state.pyramid || state.tableau).map((card, index) => {
          if (card.removed) return null;
          const { row, col, x } = isPyramid ? pyramid.rowColOf(index) : tripeaks.LAYOUT[index];
          const left = isPyramid ? 382 + (col - row / 2) * 84 : 4 + x * 42;
          const ref = { pile: "pyramid", index };
          return (
            <Card
              key={card.id}
              card={card}
              active={same(selected, ref)}
              style={{ position: "absolute", left: left + "px", top: row * 52 + "px" }}
              tap={() =>
                isPyramid ? choose(ref, card) : update(tripeaks.removeTableau(state, index))
              }
            />
          );
        })}
      </view>
    );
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
        ? "Pass " + state.passDir
        : state.phase === "between"
          ? "Next hand"
          : state.phase === "done"
            ? null
            : hearts.isTrickPendingClear(state)
              ? "Next trick"
              : state.currentPlayer
                ? "Continue"
                : null;
  function hand() {
    return (
      <>
        <view className="row">
          {seats.map((name, i) => (
            <view key={name}>
              <text className="status">
                {name} · {state.totals[i]} (+{state.scoreThisHand[i]})
              </text>
              <Card card={state.trick.plays[i]} label={name} />
            </view>
          ))}
        </view>
        {action && <Button label={action} tap={advance} />}
        <text className="status">
          {passing
            ? "Choose three cards"
            : state.phase === "done"
              ? "Winner: " + seats[hearts.winner(state)]
              : "Your hand"}
        </text>
        <view className="row">
          {state.hands[0].map((card) => (
            <view key={card.id} style={{ width: "64px" }}>
              <Card
                card={card}
                active={state.pending[0]?.some((c) => c.id === card.id)}
                tap={() => play(card)}
              />
            </view>
          ))}
        </view>
      </>
    );
  }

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
              ? "Select a card one rank above or below the waste"
              : "Select a card and its destination, or tap twice to move automatically");
  function restart() {
    setState(rules.newState());
    update(true);
  }
  if (__LINUX__)
    useLinuxBoard({
      state,
      selected,
      status:
        game === "hearts" && state.phase === "done"
          ? "Winner: " + seats[hearts.winner(state)]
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
  return (
    <view className="table">
      <view className="bar">
        <text className="title">{windowOptions.title}</text>
        <Button label="New game" tap={restart} />
        <Button label="Undo" tap={() => update(rules.undo(state))} />
        {rules.hint && <Button label="Hint" tap={hint} />}
        <text className="status">
          {state.moves} moves {state.score != null ? " · " + state.score + " points" : ""}
        </text>
      </view>
      <text className="status">{status}</text>
      {game === "hearts" ? (
        hand()
      ) : (
        <>
          {controls()}
          {game === "tripeaks" || game === "pyramid" ? peaks() : columns()}
        </>
      )}
    </view>
  );
}

root.render(<App />);
