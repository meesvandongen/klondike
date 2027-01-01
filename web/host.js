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
addEventListener("keydown", (event) => {
  const name = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  const map = event.ctrlKey || event.metaKey ? chord : plain;
  if (!Object.hasOwn(map, name)) return;
  event.preventDefault();
  view.sendGlobalEvent("command", [map[name]]);
});
