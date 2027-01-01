// Lettertop's renderer: draws the scene from src/lettertop/view.ts and feeds
// taps, drags and keys back into it.
import { root, useState, useEffect } from "@lynx-js/react";
import { newApp, restore, foeMove, due } from "../../src/lettertop/game";
import { view, command, drop, dropAt, effectsRunning, pointAt } from "../../src/lettertop/view";
import { decode } from "../../src/lettertop/words";
import { windowOptions } from "../output/game.json";
import words from "../output/words.json";
import art from "../output/art.json";
import { createInput, primaryButton, tablePoint } from "../input";
import "../output/fonts.css";
import "../table.css";

const decoded = {};
// Snow drifts on CSS animations, so it costs no redraws.
const flakes = Array.from({ length: 46 }, (_, i) => ({
  left: ((i * 61.8) % 100) + "%",
  size: 3 + ((i * 7) % 6),
  duration: 7 + ((i * 13) % 9),
  delay: -((i * 29) % 17),
  alpha: 0.35 + ((i * 11) % 6) / 10,
}));

function Snow({ hard, scale }) {
  return (
    // Just above the backdrop, which is the first layer.
    <view className="weather" style={{ zIndex: 1 }}>
      {flakes.map((flake, i) => (
        <view
          key={i}
          className={"flake " + (i % 2 ? "drift-left" : "drift-right")}
          style={{
            left: flake.left,
            width: flake.size * scale + "px",
            height: flake.size * scale + "px",
            borderRadius: flake.size * scale + "px",
            opacity: flake.alpha,
            animationDuration: (hard ? flake.duration / 3 : flake.duration) + "s",
            animationDelay: flake.delay + "s",
          }}
        />
      ))}
    </view>
  );
}
const dictionary = (lang) => (decoded[lang] ??= decode(words[lang]));

function App() {
  const [app, load] = useState(null);
  useEffect(() => {
    const events = lynx.getJSModule("GlobalEventEmitter");
    const receive = (raw) => {
      let data = {};
      try {
        data = JSON.parse(raw);
      } catch {
        // A damaged profile starts over.
      }
      load(newApp(restore(data), dictionary));
    };
    events.addListener("profile", receive);
    NativeModules.bridge.send("loadProfile", {});
    return () => events.removeListener("profile", receive);
  }, []);
  return app ? <Table app={app} /> : <view className="table" />;
}

function Table({ app }) {
  const [, refresh] = useState(0);
  const [input] = useState(createInput);
  const [drag, paint] = useState(null);
  const [memory] = useState(() => ({ saved: JSON.stringify(app.saved), touched: 0 }));
  const redraw = () => refresh((n) => n + 1);

  const { scene, actions } = view(app, Date.now());
  const running = effectsRunning(app, Date.now());

  // Run an action, then play its sounds, save and redraw.
  function act(fn) {
    if (!fn) return;
    fn();
    for (const name of app.sounds.splice(0))
      if (app.saved.sound) NativeModules.bridge.send("sound", { name });
    const data = JSON.stringify(app.saved);
    if (data !== memory.saved) {
      memory.saved = data;
      NativeModules.bridge.send("saveProfile", app.saved);
    }
    redraw();
  }

  useEffect(() => {
    if (!running) return;
    // The Linux host repaints the whole canvas, so it gets fewer frames.
    const timer = setInterval(() => act(() => due(app, Date.now())), __LINUX__ ? 90 : 33);
    return () => clearInterval(timer);
  }, [running]);

  // Title and story screens have characters that look up now and then.
  const idle = !__LINUX__ && app.screen === "title" && !app.modal;
  useEffect(() => {
    if (!idle) return;
    const timer = setInterval(redraw, 1000);
    return () => clearInterval(timer);
  }, [idle]);

  // The opponent thinks for a moment before answering.
  const duel = app.saved.duel;
  const foeToMove = app.screen === "duel" && !app.modal && duel?.toMove === 1 && !duel.over;
  useEffect(() => {
    if (!foeToMove) return;
    const dots = setInterval(redraw, 300);
    // Let your own word finish landing before the answer comes.
    const landing = Math.max(0, ...app.effects.filter((e) => e.kind === "hit").map((e) => e.start + 600 - Date.now()));
    const timer = setTimeout(() => act(() => foeMove(app)), Math.max(900, landing + 500));
    return () => {
      clearInterval(dots);
      clearTimeout(timer);
    };
  }, [foeToMove, duel]);

  /** Redraw only when the pointer reaches something else. */
  function look(at) {
    const before = app.hovered?.id;
    pointAt(app, at);
    // Tiles in hand follow the pointer across the board.
    if (view(app, Date.now()).scene && (app.hovered?.id !== before || app.picked !== null)) redraw();
  }

  function run(key) {
    if (key.startsWith("at ")) {
      const [, x, y] = key.split(" ").map(Number);
      return look({ x, y });
    }
    if (key === "away") return look(null);
    if (key.startsWith("drop ")) {
      const [, from, to] = key.split(" ").map(Number);
      const source = scene.layers.find((l) => l.id === from && l.run);
      const target = scene.layers.find((l) => l.id === to && l.ref);
      if (source && target && !source.run.includes(to)) act(() => drop(app, source, target));
    } else if (!key.startsWith("hover")) act(() => command(app, key));
  }

  useEffect(() => {
    const events = lynx.getJSModule("GlobalEventEmitter");
    const tap = (id) => act(actions[id]);
    events.addListener("solitaireTap", tap);
    events.addListener("command", run);
    if (__LINUX__) NativeModules.bridge.send("board", scene);
    return () => {
      events.removeListener("solitaireTap", tap);
      events.removeListener("command", run);
    };
  });
  useEffect(() => {
    NativeModules.bridge.send("tableReady", {});
  }, []);

  const fit = (width, height) => Math.min(width / 900, height / 700);
  const [viewport, resize] = useState(windowOptions);
  const scale = fit(viewport.width, viewport.height);
  const offset = { x: (viewport.width / scale - 900) / 2, y: (viewport.height / scale - 700) / 2 };
  if (__LINUX__) return <view className="table" />;

  const point = (event) => tablePoint(event, scale, offset);
  function start(layer, event) {
    if (primaryButton(event)) input.start(layer, point(event));
  }
  function move(event) {
    if (!input.pressing) {
      // A tap also sends mouse moves; those are not hovering.
      if (Date.now() - memory.touched > 800) look(point(event) ?? null);
      return;
    }
    const next = input.move(point(event));
    if (next) {
      if (app.pointer) pointAt(app, null);
      paint(next);
    }
  }
  function touched() {
    memory.touched = Date.now();
    if (app.pointer) look(null);
  }
  function release(event) {
    if (!primaryButton(event)) return;
    const result = input.release(point(event), Date.now());
    paint(null);
    if (!result) return;
    if (!result.point) return act(actions[result.layer.id]);
    const target = dropAt(scene.layers, result.layer, result.point.x, result.point.y);
    if (target) act(() => drop(app, result.layer, target));
  }
  function cancel() {
    input.cancel();
    paint(null);
    look(null);
  }
  function tap(layer, event) {
    // Draggable tiles are also reported by the gesture above.
    if (!layer.run || input.tap(layer, point(event), Date.now())) act(actions[layer.id]);
  }

  return (
    <view
      className="table"
      bindmousemove={move}
      bindmouseup={release}
      bindmouseleave={cancel}
      bindtouchstart={touched}
      bindtouchmove={move}
      bindtouchend={release}
      bindtouchcancel={cancel}
      bindlayoutchange={({ detail }) => {
        if (detail.width && detail.height) resize({ width: detail.width, height: detail.height });
      }}
    >
      <view style={{ width: 900 * scale + "px", height: 700 * scale + "px", overflow: "visible" }}>
        {scene.weather && <Snow hard={scene.weather === "blizzard"} scale={scale} />}
        {scene.layers.map((layer, i) => {
          const { x, y, w, h, id, box, text, size, color, align, alpha } = layer;
          const moving = drag && layer.run && drag.run.includes(id);
          const style = {
            zIndex: moving ? 1000 + i : i && i + 1,
            left: (x + (moving ? drag.dx : 0)) * scale + "px",
            top: (y + (moving ? drag.dy : 0)) * scale + "px",
            width: w * scale + "px",
            height: h * scale + "px",
            opacity: alpha ?? 1,
          };
          const events = {
            bindtap: id == null ? undefined : (event) => tap(layer, event),
            bindmousedown: layer.run ? (event) => start(layer, event) : undefined,
            bindtouchstart: layer.run ? (event) => start(layer, event) : undefined,
            "pointer-events": id == null ? "none" : "auto",
          };
          // Decorations (outlines, previews, tooltips, effects) must not catch the mouse.
          const motion = (layer.motion ? " " + layer.motion : "") + (id == null ? " ghost" : "");
          if (box)
            return (
              <view
                key={"b" + i}
                className={"layer" + motion}
                style={{
                  ...style,
                  boxSizing: "border-box",
                  backgroundColor: box.fill,
                  backgroundImage: box.to ? `linear-gradient(180deg, ${box.fill}, ${box.to})` : "none",
                  borderStyle: "solid",
                  borderWidth: box.stroke ? (box.line ?? 1) * scale + "px" : "0px",
                  borderColor: box.stroke ?? "transparent",
                  borderRadius: (box.radius ?? 0) * scale + "px",
                }}
                {...events}
              />
            );
          if (layer.art)
            return (
              <image key={"i" + i} className={"layer" + motion} mode="scaleToFill" src={art[layer.art]} style={style} {...events} />
            );
          return (
            <text
              key={"t" + i}
              // Headings and tile letters get the chunkier face.
              className={"layer copy line " + (size >= 15 || text.length <= 2 ? "head" : "body") + motion}
              style={{
                ...style,
                color,
                textAlign: align ?? "center",
                fontSize: size * scale + "px",
                lineHeight: h * scale + "px",
              }}
              {...events}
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
