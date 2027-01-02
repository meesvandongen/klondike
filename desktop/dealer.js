// Finds fresh winnable deals away from the game, so searching never stalls it.
// Runs as a Node worker thread on desktop and as a web worker in the browser.
import { findSeed } from "../src/shared/winnable";

const port = typeof self === "undefined" ? require("node:worker_threads").parentPort : null;
const answer = (list) => ({ list, seed: findSeed(list) });
if (port) port.on("message", (list) => port.postMessage(answer(list)));
else self.onmessage = (event) => self.postMessage(answer(event.data));
