import { createShowcaseConfig } from "@lynxtron-examples/config/lynx";

const config = createShowcaseConfig({
  entry: "./desktop/index.jsx",
  sourceDefine: { __LINUX__: JSON.stringify(process.platform === "linux") },
  lynxDistPath: "./desktop/build",
  web: true,
});
// The browser draws the views itself, on every operating system.
config.environments.web.source.define = { __LINUX__: "false" };

export default config;
