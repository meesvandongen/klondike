import { createShowcaseConfig } from "@lynxtron-examples/config/lynx";

export default createShowcaseConfig({
  entry: "./desktop/index.jsx",
  sourceDefine: { __LINUX__: JSON.stringify(process.platform === "linux") },
  lynxDistPath: "./desktop/build",
});
