import { createShowcaseConfig } from "@lynxtron-examples/config/lynx";

// The word game has its own renderer, so the card games do not carry its words.
const config = createShowcaseConfig({
  entry: process.env.GAME === "lettertop" ? "./desktop/word/index.jsx" : "./desktop/index.jsx",
  sourceDefine: { __LINUX__: JSON.stringify(process.platform === "linux") },
  lynxDistPath: "./desktop/build",
  web: true,
});
// The browser draws the views itself, on every operating system.
config.environments.web.source.define = { __LINUX__: "false" };

export default config;
