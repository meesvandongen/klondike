import { root, useState, useEffect } from "@lynx-js/react";
import * as klondike from "../src/klondike/game";
import * as freecell from "../src/freecell/game";
import * as spider from "../src/spider/game";
import * as pyramid from "../src/pyramid/game";
import * as tripeaks from "../src/tripeaks/game";
import * as hearts from "../src/hearts/game";
import { pickPass, pickPlay } from "../src/hearts/ai";
import * as rulesOf from "../src/shared/highlightRules";
import { game, windowOptions } from "./output/game.json";
import "./table.css";
import { buildBoard } from "./board";
import {
  profile,
  maxZoom,
  dealGame,
  dealList,
  addSeed,
  READY,
  dropTarget,
  flightProgress,
  flightTime,
} from "./controls";
import { createInput, primaryButton, tablePoint } from "./input";
import art from "./output/art.json";

const rules = { klondike, freecell, spider, pyramid, tripeaks, hearts }[game];
const suits = { H: "♥", D: "♦", S: "♠", C: "♣" };
const describe = (ref) => ref.pile + " " + (ref.index + 1);
// Which cards to highlight around the card the mouse rests on.
const highlightRule = {
  klondike: () => rulesOf.alternatingBuildRule,
  freecell: () => rulesOf.alternatingBuildRule,
  spider: () => rulesOf.anySuitBuildRule,
  pyramid: () => rulesOf.pairsTo13Rule,
  tripeaks: (state) => rulesOf.adjacentRankRule(() => state.wrap),
}[game];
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
  // Winnable deals waiting and already played. It changes on its own, apart from
  // the options, so every save takes the latest.
  const [pool] = useState(() => initial.deals);
  const [dealer] = useState(() => ({ busy: false }));
  const [state, setState] = useState(() => dealGame(game, rules, initial, pool));
  const [seconds, tick] = useState(0);
  const [selected, select] = useState(null);
  const [message, notify] = useState("");
  const [, refresh] = useState(0);
  const [input] = useState(createInput);
  const [drag, paint] = useState(null);
  // The card highlighted around, and the pending timer that will set it.
  const [focus, setFocus] = useState(null);
  const [hover] = useState(() => ({ id: null, timer: null }));
  function unhover() {
    clearTimeout(hover.timer);
    hover.timer = null;
    hover.id = null;
    setFocus(null);
  }
  function rest(c) {
    if ((c?.id ?? null) === hover.id) return;
    unhover();
    if (!c || !options.highlight || !highlightRule || page) return;
    hover.id = c.id;
    hover.timer = setTimeout(() => setFocus(c), rulesOf.HOVER_DELAY_MS);
  }
  useEffect(() => () => clearTimeout(hover.timer), []);
  const draggable = !!rules.autoMove;
  // Cards gliding to a foundation, and where the last frame drew everything.
  const [flight, fly] = useState(null);
  const [shown] = useState(() => ({ at: new Map(), founded: new Set() }));
  useEffect(() => {
    if (!flight) return;
    const timer = setInterval(() => {
      if (Date.now() - flight.start >= flightTime(flight.cards.length)) fly(null);
      else refresh((n) => n + 1);
    }, 30);
    return () => clearInterval(timer);
  }, [flight]);
  const founded = () => state.foundations?.flat() ?? [];
  const positions = (layers) =>
    new Map(layers.filter((l) => l.card).map((l) => [l.card.id, l.at]));
  const complete = () => (game === "hearts" ? state.phase === "done" : rules.isWon(state));
  const elapsed = () =>
    Math.max(0, Math.floor(((state.finishedAt || Date.now()) - state.startedAt) / 1000));
  useEffect(() => {
    const timer = setInterval(() => tick(elapsed()), 1000);
    return () => clearInterval(timer);
  }, [state]);

  function store(data) {
    NativeModules.bridge.send("saveProfile", { ...data, deals: pool });
  }
  function persist(data) {
    save(data);
    store(data);
  }
  // Ask the host for fresh deals, one at a time, until enough are waiting.
  function stockUp(prefs) {
    const list = dealList(game, prefs);
    if (!list || dealer.busy || (pool.ready[list]?.length ?? 0) >= READY) return;
    dealer.busy = true;
    NativeModules.bridge.send("findDeal", { list });
  }
  useEffect(() => {
    const events = lynx.getJSModule("GlobalEventEmitter");
    const receive = (raw) => {
      const { list, seed } = JSON.parse(raw);
      dealer.busy = false;
      addSeed(list, seed, pool);
      store(options);
      stockUp(options);
    };
    events.addListener("deal", receive);
    return () => events.removeListener("deal", receive);
  });
  useEffect(() => {
    // Remember the deal just taken, then replace it.
    if (dealList(game, options)) store(options);
    stockUp(options);
  }, [state]);

  function update(ok, next = null, automatic = true, prefs = options, dragged = null) {
    unhover();
    select(next);
    notify(ok ? "" : "That move is unavailable");
    if (!automatic) fly(null);
    else if (ok && !next) {
      // Note where each card was before the game moved it to a foundation.
      const cards = [];
      const seen = new Set(shown.founded);
      const arrive = (from) => {
        for (const card of founded()) {
          if (seen.has(card.id)) continue;
          seen.add(card.id);
          if (card.id !== dragged && from.has(card.id))
            cards.push({ card, from: from.get(card.id) });
        }
      };
      arrive(shown.at);
      if (prefs.auto && rules.safeAutoStep) {
        const table = () =>
          positions(
            buildBoard({
              game,
              title: windowOptions.title,
              state,
              options: prefs,
              draggable,
              validRun: rules.isValidSequence || rules.isMovableRun,
              seconds,
            }).board.layers,
          );
        for (let from = table(); rules.safeAutoStep(state); from = table()) arrive(from);
      }
      if (cards.length) fly({ cards, start: Date.now() });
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
    fly(null);
    tick(0);
    setState(dealGame(game, rules, prefs, pool));
  }
  function command(key) {
    if (key === "hover" || key.startsWith("hover ")) {
      // The Linux host reports the card under the mouse by its tap id.
      const id = Number(key.slice(6));
      return rest(board.layers.find((l) => key.length > 5 && l.id === id && l.card)?.card);
    }
    if (input.dragging) {
      if (key === "close") {
        cancel();
      }
      return;
    }
    if (["options", "stats", "help"].includes(key)) {
      unhover();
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
      if (src && dst && !src.run.includes(to))
        update(rules.move(state, src.ref, dst.ref), null, true, options, src.card.id);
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
    flights: flight?.cards.map((f, i) => ({
      ...f,
      progress: flightProgress(i, flight.cards.length, Date.now() - flight.start),
    })),
    highlight: (() => {
      if (!focus || page || !options.highlight || !highlightRule) return null;
      const rule = highlightRule(state);
      return (c) => (c.id === focus.id ? null : rule(focus, c));
    })(),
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
  shown.at = positions(board.layers);
  shown.founded = new Set(founded().map((c) => c.id));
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
  function point(event) {
    return tablePoint(event, scale, offset);
  }
  function start(layer, event) {
    unhover();
    if (!primaryButton(event)) return;
    input.start(layer, point(event));
  }
  function move(event) {
    const at = point(event);
    if (!input.pressing) return at && rest(cardAt(at.x, at.y));
    const next = input.move(at);
    if (next) paint(next);
  }
  function cardAt(x, y) {
    for (let i = board.layers.length - 1; i >= 0; i--) {
      const l = board.layers[i];
      if (l.id != null && x >= l.x && x <= l.x + l.w && y >= l.y && y <= l.y + l.h)
        return l.card ?? null;
    }
    return null;
  }
  function release(event) {
    // Letting go of another button must not end a drag.
    if (!primaryButton(event)) return;
    const result = input.release(point(event), Date.now());
    paint(null);
    if (!result) return;
    if (!result.point) return actions[result.layer.id]();
    const target = dropTarget(board.layers, result.layer, result.point.x, result.point.y);
    if (target != null) command("drop " + result.layer.id + " " + target);
  }
  function cancel() {
    unhover();
    input.cancel();
    paint(null);
  }
  function tap(layer, event) {
    if (input.tap(layer, point(event), Date.now())) actions[layer.id]?.();
  }
  const fit = (width, height) => Math.min(width / 900, height / 700);
  const [viewport, resize] = useState(windowOptions);
  const scale = fit(viewport.width, viewport.height);
  const offset = { x: (viewport.width / scale - 900) / 2, y: (viewport.height / scale - 700) / 2 };
  if (__LINUX__) return <view className="table" />;
  return (
    <view
      className="table"
      bindmousemove={move}
      bindmouseup={release}
      bindmouseleave={cancel}
      bindtouchmove={move}
      bindtouchend={release}
      bindtouchcancel={cancel}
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
              bindtap={id == null ? undefined : (event) => tap(layer, event)}
              bindmousedown={layer.run ? (event) => start(layer, event) : undefined}
              bindtouchstart={layer.run ? (event) => start(layer, event) : undefined}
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
              bindtap={id == null ? undefined : (event) => tap(layer, event)}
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
