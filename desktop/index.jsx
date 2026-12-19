import { root, useRef, useState, useEffect } from "@lynx-js/react";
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
import { profile, maxZoom, dealGame, dropTarget } from "./controls";
import art from "./output/art.json";

const rules = { klondike, freecell, spider, pyramid, tripeaks, hearts }[game];
const suits = { H: "♥", D: "♦", S: "♠", C: "♣" };
const describe = (ref) => ref.pile + " " + (ref.index + 1);
const same = (a, b) => a?.pile === b.pile && a.index === b.index && a.cardIndex === b.cardIndex;

function App() {
  const [saved, load] = useState(null);
  useEffect(() => {
    const events = lynx.getJSModule("GlobalEventEmitter");
    const receive = (raw) => load(profile(game, JSON.parse(raw)));
    events.addListener("profile", receive);
    NativeModules.bridge.send("loadProfile", {});
    return () => events.removeListener("profile", receive);
  }, []);
  return saved ? <Game initial={saved} /> : <view className="table" />;
}

function Game({ initial }) {
  const [options, save] = useState(initial);
  const [draft, edit] = useState(initial);
  const [page, show] = useState("");
  const [state, setState] = useState(() => dealGame(game, rules, initial));
  const [seconds, tick] = useState(0);
  const [selected, select] = useState(null);
  const [message, notify] = useState("");
  const [, refresh] = useState(0);
  const gesture = useRef(null);
  const [drag, paint] = useState(null);
  const draggable = !!rules.autoMove;
  const complete = () => (game === "hearts" ? state.phase === "done" : rules.isWon(state));
  const elapsed = () =>
    Math.max(0, Math.floor(((state.finishedAt || Date.now()) - state.startedAt) / 1000));
  useEffect(() => {
    const timer = setInterval(() => tick(elapsed()), 1000);
    return () => clearInterval(timer);
  }, [state]);

  function persist(data) {
    save(data);
    NativeModules.bridge.send("saveProfile", data);
  }

  function update(ok, next = null, automatic = true, prefs = options) {
    select(next);
    notify(ok ? "" : "That move is unavailable");
    if (ok && !next && automatic && prefs.auto && rules.safeAutoStep) {
      while (rules.safeAutoStep(state)) {
        /* Each step fills one foundation slot. */
      }
    }
    if (ok && state.moves && !state.counted) {
      state.counted = true;
      prefs = { ...prefs, played: prefs.played + 1 };
    }
    if (ok && complete() && !state.recorded) {
      state.recorded = true;
      state.finishedAt = Date.now();
      const time = Math.max(1, elapsed());
      if (game !== "hearts" || hearts.winner(state) === 0)
        prefs = {
          ...prefs,
          high: Math.max(prefs.high, state.score ?? 100 - state.totals[0]),
          wins: prefs.wins + 1,
          best: Math.min(prefs.best || time, time),
        };
      tick(elapsed());
    }
    if (prefs !== options) persist(prefs);
    refresh((n) => n + 1);
  }

  function choose(ref, card) {
    if (game === "pyramid") {
      if (!pyramid.refAvailable(state, ref)) return update(false);
      if (card.rank === "K") return update(pyramid.removeKing(state, ref));
      if (same(selected, ref)) return update(true);
      if (selected) return update(pyramid.removePair(state, selected, ref));
      return update(true, ref);
    }
    if (game === "tripeaks" || complete()) return;
    if (same(selected, ref)) return update(rules.autoMove(state, ref));
    if (selected && rules.move(state, selected, ref)) return update(true);
    if (card?.faceUp && rules.autoMove(state, ref)) return update(true);
    update(!!card?.faceUp, card?.faceUp ? ref : null);
  }

  function advance() {
    if (state.phase === "pass") {
      if (state.pending[0]?.length !== 3) return update(false);
      for (let i = 1; i < 4; i++)
        hearts.setPending(state, i, pickPass(state.hands[i], options.difficulty));
      hearts.commitPass(state);
    } else if (state.phase === "between") hearts.nextHand(state);
    else if (hearts.isTrickPendingClear(state)) hearts.clearCompletedTrick(state);
    while (state.phase === "play" && state.currentPlayer && !hearts.isTrickPendingClear(state)) {
      const seat = state.currentPlayer;
      if (!hearts.playCard(state, seat, pickPlay(state, seat, options.difficulty)))
        return update(false);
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
  const stuck =
    !won &&
    (game === "pyramid"
      ? pyramid.noMovesLeft(state)
      : game === "tripeaks" && !state.stock.length && !tripeaks.hint(state));
  function play(card) {
    if (passing) return update(hearts.togglePassSelection(state, card));
    if (action || !hearts.playCard(state, 0, card, { pushUndo: true })) return update(false);
    advance();
  }
  const status = won
    ? "You won!"
    : stuck
      ? "No moves left. Undo or start a new game."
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
                : "Click a card to move it or drag it to its destination.");
  function restart(prefs = options) {
    show("");
    select(null);
    notify("");
    tick(0);
    setState(dealGame(game, rules, prefs));
  }
  function command(key) {
    if (gesture.current) {
      if (key === "close") {
        gesture.current = null;
        paint(null);
      }
      return;
    }
    if (["options", "stats", "help"].includes(key)) {
      if (!page) edit(options);
      show(key);
      return;
    }
    if (key === "close") {
      show("");
      select(null);
      notify("");
      return;
    }
    if (key === "save" && page === "options") {
      show("");
      if (["difficulty", "draw", "targetScore"].some((k) => draft[k] !== options[k])) {
        persist(draft);
        restart(draft);
      } else update(true, null, draft.auto && !options.auto, draft);
      return;
    }
    if (["in", "out", "reset"].includes(key)) {
      const current = page ? draft : options;
      const zoom =
        key === "reset"
          ? 100
          : Math.max(
              70,
              Math.min(
                maxZoom(game),
                (key === "in"
                  ? Math.floor(current.zoom / 10) + 1
                  : Math.ceil(current.zoom / 10) - 1) * 10,
              ),
            );
      (page ? edit : persist)({ ...current, zoom });
      return;
    }
    if (key === "new") return restart();
    if (page) return;
    if (key === "undo" && !complete()) return update(rules.undo(state), null, false);
    if (key === "hint" && rules.hint) return hint();
    if (key === "auto" && rules.safeAutoStep) {
      update(true, null, true, { ...options, auto: !options.auto });
      notify(options.auto ? "Auto-play off" : "Auto-play on");
    }
    if (!complete() && key.startsWith("drop ")) {
      const [, from, to] = key.split(" ").map(Number);
      const src = board.layers.find((l) => l.id === from && l.run);
      const dst = board.layers.find((l) => l.id === to && l.ref);
      if (src && dst && !src.run.includes(to)) update(rules.move(state, src.ref, dst.ref));
    }
  }
  const { board, actions } = buildBoard({
    game,
    title: windowOptions.title,
    options,
    draft,
    page,
    command,
    seconds,
    draggable,
    change: (patch) => edit({ ...draft, ...patch }),
    validRun: rules.isValidSequence || rules.isMovableRun,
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
    undo: () => command("undo"),
    deal: () => update(rules.dealFromStock(state)),
    remove: (index) => update(tripeaks.removeTableau(state, index)),
  });
  useEffect(() => {
    const events = lynx.getJSModule("GlobalEventEmitter");
    const tap = (id) => actions[id]?.();
    events.addListener("solitaireTap", tap);
    events.addListener("command", command);
    if (__LINUX__) NativeModules.bridge.send("board", board);
    return () => {
      events.removeListener("solitaireTap", tap);
      events.removeListener("command", command);
    };
  });
  useEffect(() => {
    NativeModules.bridge.send("tableReady", {});
  }, []);
  function touch(layer) {
    if (!layer.run) return { bindtap: layer.id == null ? undefined : () => actions[layer.id]() };
    function motion(event, end) {
      const start = gesture.current;
      if (!start) return;
      const point = event.changedTouches?.[0] || event.touches?.[0];
      if (!point) {
        gesture.current = null;
        paint(null);
        return;
      }
      const dx = (point.pageX - start.x) / scale,
        dy = (point.pageY - start.y) / scale;
      if (Math.abs(dx) + Math.abs(dy) > 5) start.moved = true;
      if (!end) {
        if (start.moved) paint({ run: layer.run, dx, dy });
        return;
      }
      gesture.current = null;
      paint(null);
      if (!start.moved) return actions[layer.id]();
      const target = dropTarget(board.layers, layer, start.localX + dx, start.localY + dy);
      if (target != null) command("drop " + layer.id + " " + target);
    }
    return {
      bindtouchstart: (event) => {
        const point = event.touches[0];
        gesture.current = {
          x: point.pageX,
          y: point.pageY,
          localX: point.pageX / scale - offset.x,
          localY: point.pageY / scale - offset.y,
        };
      },
      bindtouchmove: (event) => motion(event, false),
      bindtouchend: (event) => motion(event, true),
      bindtouchcancel: () => {
        gesture.current = null;
        paint(null);
      },
    };
  }
  const fit = (width, height) => Math.min(width / 900, height / 700);
  const [viewport, resize] = useState(windowOptions);
  const scale = fit(viewport.width, viewport.height);
  const offset = { x: (viewport.width / scale - 900) / 2, y: (viewport.height / scale - 700) / 2 };
  if (__LINUX__) return <view className="table" />;
  return (
    <view
      className="table"
      bindlayoutchange={({ detail }) => {
        if (detail.width && detail.height) resize({ width: detail.width, height: detail.height });
      }}
    >
      <image className="sky" src={art.sky} mode="scaleToFill" />
      <view style={{ width: 900 * scale + "px", height: 700 * scale + "px" }}>
        <view className="rule" style={{ top: 72 * scale + "px" }} />
        {board.layers.map((layer, i) => {
          const { x, y, w, h, id, art: name, text, size, color } = layer;
          const moving = drag?.run.includes(id);
          const style = {
            zIndex: moving ? 100 + i : i,
            left: (x + (moving ? drag.dx : 0)) * scale + "px",
            top: (y + (moving ? drag.dy : 0)) * scale + "px",
            width: w * scale + "px",
            height: h * scale + "px",
          };

          return name ? (
            <image
              key={i}
              className="layer"
              mode="scaleToFill"
              src={art[name]}
              style={style}
              {...touch(layer)}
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
              {...touch(layer)}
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
