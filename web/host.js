// Runs the desktop game bundle in a browser, providing what desktop/main.cjs
// provides natively: saved profiles, fresh deals and keyboard commands.
import "./static/js/client.js";

const game = document.body.dataset.game;
const key = "solitaire:" + game;
const view = document.createElement("lynx-view");
view.nativeModulesMap = { bridge: new URL("bridge.js", import.meta.url).href };
// Searches for winnable deals off the page's main thread.
let dealer;
function findDeal(list) {
  if (!dealer) {
    dealer = new Worker(new URL("dealer.js", import.meta.url));
    dealer.onmessage = (event) => view.sendGlobalEvent("deal", [JSON.stringify(event.data)]);
    // The game still deals from its built-in list.
    dealer.onerror = (error) => {
      console.warn("Could not find new deals", error.message);
      dealer.terminate();
      dealer = undefined;
    };
  }
  dealer.postMessage(list);
}
view.onNativeModulesCall = (name, data) => {
  try {
    if (name === "findDeal") findDeal(data.list);
    if (name === "loadProfile")
      view.sendGlobalEvent("profile", [localStorage.getItem(key) || "{}"]);
    if (name === "saveProfile") localStorage.setItem(key, JSON.stringify(data));
    if (name === "sound") chime(data.name);
  } catch (error) {
    // Storage can be blocked. The game still plays, without saved records.
    console.warn(error.message);
    if (name === "loadProfile") view.sendGlobalEvent("profile", ["{}"]);
  }
};
view.url = new URL("main.web.bundle", location.href).href;
// The cards are images. Left alone, the browser starts its own image drag on
// them and stops sending the mouse events the game drags with.
view.addEventListener("dragstart", (event) => event.preventDefault());
document.body.append(view);

const plain = { F1: "help", F2: "new", h: "hint", Escape: "close", Enter: "save" };
const chord = { z: "undo", a: "auto", "+": "in", "=": "in", "-": "out", 0: "reset", ",": "options", i: "stats" };
// Small synthesised effects, so the game ships no audio files.
// Each note is [frequency, start, length, wave].
const notes = {
  tap: [[520, 0, 0.05, "triangle"]],
  place: [[300, 0, 0.07, "triangle"], [180, 0.01, 0.08, "sine"]],
  word: [[523, 0, 0.12], [659, 0.08, 0.12], [784, 0.16, 0.2]],
  big: [[523, 0, 0.1], [659, 0.07, 0.1], [784, 0.14, 0.1], [1047, 0.21, 0.35]],
  hurt: [[196, 0, 0.18, "sawtooth"], [147, 0.08, 0.22, "sawtooth"]],
  error: [[160, 0, 0.14, "square"]],
  win: [[523, 0, 0.16], [659, 0.14, 0.16], [784, 0.28, 0.16], [1047, 0.42, 0.5], [784, 0.42, 0.5]],
  lose: [[392, 0, 0.3], [330, 0.25, 0.3], [262, 0.5, 0.6]],
  coin: [[988, 0, 0.06], [1319, 0.06, 0.18]],
  // Each bonus counted rings a step higher.
  tick1: [[660, 0, 0.09, "triangle"], [990, 0.03, 0.12]],
  tick2: [[740, 0, 0.09, "triangle"], [1109, 0.03, 0.12]],
  tick3: [[831, 0, 0.09, "triangle"], [1245, 0.03, 0.14]],
  tick4: [[932, 0, 0.09, "triangle"], [1397, 0.03, 0.16]],
  tick5: [[1047, 0, 0.09, "triangle"], [1568, 0.03, 0.2]],
  thud: [[110, 0.75, 0.22], [70, 0.77, 0.3], [180, 0.75, 0.08, "triangle"]],
  ice: [[1568, 0, 0.25], [2093, 0.05, 0.3], [1175, 0.1, 0.4]],
};
let audio;
function chime(sound) {
  if (!Object.hasOwn(notes, sound) || !window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") void audio.resume();
  for (const [frequency, at, length, wave = "sine"] of notes[sound]) {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const start = audio.currentTime + at;
    oscillator.type = wave;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(wave === "sine" || wave === "triangle" ? 0.12 : 0.05, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + length);
  }
}
// Browsers only allow sound after a gesture.
addEventListener("pointerdown", () => {
  if (game !== "lettertop" || !window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") void audio.resume();
});

const words = { Escape: "close", Enter: "save", Backspace: "back", " ": "turn", F1: "help" };
addEventListener("keydown", (event) => {
  if (game === "lettertop") {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const command = /^[a-z]$/i.test(event.key)
      ? "type" + event.key.toLowerCase()
      : Object.hasOwn(words, event.key) && words[event.key];
    if (!command) return;
    event.preventDefault();
    view.sendGlobalEvent("command", [command]);
    return;
  }
  const name = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  const map = event.ctrlKey || event.metaKey ? chord : plain;
  if (!Object.hasOwn(map, name)) return;
  event.preventDefault();
  view.sendGlobalEvent("command", [map[name]]);
});
