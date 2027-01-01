// Lettertop's renderer: draws the scene from src/lettertop/view.ts and feeds
// taps, drags and keys back into it.
import { root, useState, useEffect } from "@lynx-js/react";
import { newApp, restore, foeMove } from "../../src/lettertop/game";
import { view, command, drop, dropAt, effectsRunning } from "../../src/lettertop/view";
import { decode } from "../../src/lettertop/words";
import { windowOptions } from "../output/game.json";
import words from "../output/words.json";
import art from "../output/art.json";
import { createInput, primaryButton, tablePoint } from "../input";
import "../table.css";

const decoded = {};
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
  const [memory] = useState(() => ({ saved: JSON.stringify(app.saved) }));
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
    const timer = setInterval(redraw, __LINUX__ ? 90 : 33);
    return () => clearInterval(timer);
  }, [running]);

  // The opponent thinks for a moment before answering.
  const duel = app.saved.duel;
  const foeToMove = app.screen === "duel" && !app.modal && duel?.toMove === 1 && !duel.over;
  useEffect(() => {
    if (!foeToMove) return;
    const dots = setInterval(redraw, 300);
    const timer = setTimeout(() => act(() => foeMove(app)), 900);
    return () => {
      clearInterval(dots);
      clearTimeout(timer);
    };
  }, [foeToMove, duel]);

  function run(key) {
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
    if (!input.pressing) return;
    const next = input.move(point(event));
    if (next) paint(next);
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
      bindtouchmove={move}
      bindtouchend={release}
      bindtouchcancel={cancel}
      bindlayoutchange={({ detail }) => {
        if (detail.width && detail.height) resize({ width: detail.width, height: detail.height });
      }}
    >
      <view style={{ width: 900 * scale + "px", height: 700 * scale + "px", overflow: "visible" }}>
        {scene.layers.map((layer, i) => {
          const { x, y, w, h, id, box, text, size, color, align, alpha } = layer;
          const moving = drag && layer.run && drag.run.includes(id);
          const style = {
            zIndex: moving ? 1000 + i : i,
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
          if (box)
            return (
              <view
                key={"b" + i}
                className="layer"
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
              <image key={"i" + i} className="layer" mode="scaleToFill" src={art[layer.art]} style={style} {...events} />
            );
          return (
            <text
              key={"t" + i}
              className="layer copy line"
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
