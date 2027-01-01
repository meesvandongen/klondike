// Vector originals for Lettertop. Render with sharp and DejaVu fonts:
//   node scripts/lettertop-art/index.cjs && python3 scripts/make_icons.py
const { done } = require("./kit.cjs");
for (const part of ["backdrops", "characters", "scenes", "pieces", "icons"]) {
  try {
    require("./" + part + ".cjs")();
  } catch (error) {
    if (error.code !== "MODULE_NOT_FOUND" || !error.message.includes(part)) throw error;
    console.warn("skipping " + part);
  }
}
done().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
