// Charms, and the emblems for hints and cocoa.
const k = require("./kit.cjs");
const { light, dark, linear, radial, volume, rect, circle, oval, shape, line, group, glow, star, text, save } = k;

const INK = "#1c1a2e";
const edge = (c) => ({ stroke: dark(c, 0.6), strokeWidth: 1.3 });
const solid = (d, c) => shape(d, volume(c), edge(c));
const disc = (x, y, r, c) => circle(x, y, r, volume(c), edge(c));
const block = (x, y, w, h, r, c) => rect(x, y, w, h, r, volume(c), edge(c));
const shine = (x, y, rx, ry, angle = -30) => oval(x, y, rx, ry, "#ffffff", { opacity: 0.55, transform: `rotate(${angle} ${x} ${y})` });
const gloss = "#fff8e6";

// Every emblem is drawn on a 50 × 50 square.
// Round again: an arrow about the thing that earns it.
const replay = (label, size) => line("M11 27a14 14 0 1 1 6 12", "#fff1d0", 5) + solid("M5 25L19 24 12 37Z", "#fff1d0") + text(26, 26 + size / 3, label, size, "#fff1d0");
const charms = {
  breath: () => line("M8 18H30Q39 18 37 11Q32 7 29 13M6 26H38Q47 27 43 35Q38 39 34 33M10 34H23Q30 35 27 41", "#0b2038", 5.5) + line("M8 18H30Q39 18 37 11Q32 7 29 13M6 26H38Q47 27 43 35Q38 39 34 33M10 34H23Q30 35 27 41", "#d9f6ff", 3),
  jab: () => solid("M29 4L12 29H23L18 46 39 19H27Z", "#ffd23f") + line("M27 9L18 25", "#fff", 1.6),
  singer: () => line("M22 36V11Q30 19 40 19", INK, 5.6) + line("M22 36V11Q30 19 40 19", gloss, 3) + group("rotate(-18 17 37)", oval(17, 37, 8.5, 6.4, volume("#fff1d0"), edge("#c9a46a"))) + star(39, 35, 5, "#ffe9a8") + star(11, 13, 4, "#ffe9a8"),
  rare: () => glow(25, 24, 22, "#a8f4ff", 0.7) + solid("M25 5L43 19 25 45 7 19Z", "#54d4ea") + shape("M25 5L18 19H32Z", "#c9f8ff") + shape("M18 19L25 45 32 19Z", "#8ce8f6") + line("M7 19H43M18 19L25 45 32 19 25 5Z", "#16708c", 1.1) + star(38, 9, 5, "#fff") + star(10, 36, 3, "#fff"),
  twins: () =>
    [17, 33].map((x, i) => disc(x, 27, 11, i ? "#f0a566" : "#ffca8a") + disc(x - 5, 17, 3.4, "#f0a566") + disc(x + 5, 17, 3.4, "#f0a566") + circle(x - 3.6, 25, 1.9, INK) + circle(x + 3.6, 25, 1.9, INK) + circle(x - 4.2, 24.3, 0.6, "#fff") + circle(x + 3, 24.3, 0.6, "#fff") + line(`M${x - 4} 31q4 4 8 0`, INK, 1.5)).join(""),
  crampons: () => solid("M13 27L16 44 21 28ZM22 28L25 46 29 28ZM31 27L36 43 39 26Z", "#dfe8f2") + solid("M7 12H43L39 28H11Z", "#b9c6d6") + block(13, 15, 24, 6, 3, "#c9724a") + circle(16, 24, 1.6, INK) + circle(34, 24, 1.6, INK),
  cross: () => block(19, 5, 12, 40, 3, "#fff1d0") + block(5, 19, 40, 12, 3, "#fff1d0") + block(19, 19, 12, 12, 2, "#f0a93f") + text(25, 29, "A", 10, INK) + text(25, 15.5, "K", 9, "#6b5334") + text(12, 29, "B", 9, "#6b5334"),
  avalanche: () => solid("M3 43L24 7 47 43Z", "#7f9cc0") + shape("M24 7L16 21 22 19 26 25 31 18Z", "#fff") + disc(30, 30, 9, "#f4fbff") + disc(19, 38, 7, "#f4fbff") + disc(37, 39, 8, "#f4fbff") + line("M38 20q6 3 6 9M34 16q9 1 12 8", "#e8f6ff", 1.8),
  summit: () => solid("M3 45L24 9 47 45Z", "#7895bb") + shape("M24 9L47 45H30Z", "#46618a", { opacity: 0.8 }) + shape("M24 9L15 24 21 22 25 28 30 20 34 26Z", "#fff") + group("translate(39 11)", glow(0, 0, 11, "#fff0b0", 0.8) + star(0, 0, 9, "#ffd640")),
  pack: () => block(9, 13, 32, 33, 10, "#d06c42") + block(15, 28, 20, 14, 4, "#a94c30") + line("M17 14q8 -14 16 0", INK, 4.6) + line("M17 14q8 -14 16 0", "#e8c088", 2.6) + line("M10 22H40", "#f4c27a", 2.6) + block(22, 25, 6, 7, 1.5, "#f4c24a"),
  wool: () => solid("M9 34C6 7 44 7 41 34Z", "#d94f5c") + line("M15 17q10 7 20 0M12 25q13 8 26 0", "#ffd9c8", 2.4) + block(6, 31, 38, 12, 5, "#fff1d8") + line("M12 32v10M19 32v10M26 32v10M33 32v10M38 32v10", "#cdb48c", 1.4) + disc(25, 9, 7, "#fff1d8"),
  phoenix: () => glow(27, 22, 23, "#ffb050", 0.75) + solid("M9 45C12 20 27 6 45 4C41 10 44 12 36 16C42 18 38 24 30 25C34 29 28 35 20 33Z", "#f0663a") + shape("M13 39C17 23 28 13 39 8C33 18 30 22 22 25C27 27 22 31 18 30Z", linear(["#ffe27a", "#ff9a3c"])) + line("M7 47Q18 28 38 9", "#fff1a8", 1.8),
  pebble: () => oval(25, 31, 18, 13, volume("#b9c6d6"), edge("#8494a8")) + shine(18, 25, 6, 3) + oval(34, 18, 7, 5.5, volume("#d6c9b0"), edge("#a08c68")),
  bird: () => disc(23, 29, 13, "#f2b84b") + disc(32, 18, 8, "#f2b84b") + shape("M39 17L47 20 39 23Z", "#e8743a") + circle(34, 16, 1.8, INK) + solid("M12 28q10 -6 18 3q-8 9 -18 -3Z", "#d98a2c") + line("M20 41v6M28 41v6", "#a85a20", 2),
  tail: () => solid("M8 40C6 20 24 8 42 7C44 22 36 40 14 42Z", "#e8743a") + shape("M30 10C36 8 40 7 42 7C43 13 42 17 41 20C38 14 34 12 30 10Z", "#fff1d8") + line("M10 41Q22 28 36 14", "#8a3a18", 1.6),
  level: () => block(5, 30, 40, 8, 3, "#c9945a") + line("M9 22H37", "#fff1d0", 4) + shape("M34 14L46 22 34 30Z", "#fff1d0"),
  ladder: () => line("M16 5V45M34 5V45", "#7a4a26", 5) + line("M16 13H34M16 23H34M16 33H34", "#e8c088", 4) + line("M16 42H34", "#e8c088", 4),
  pair: () => oval(16, 35, 12, 8, volume("#9fb0c4"), edge("#6c7c92")) + oval(34, 18, 12, 8, volume("#c4d2e2"), edge("#8494a8")) + line("M20 24q3 -5 7 -6", "#fff1d0", 2, { opacity: 0.8 }),
  sturdy: () => block(6, 20, 22, 22, 4, "#fff1d0") + block(23, 9, 22, 22, 4, "#f0c27a") + text(17, 37, "K", 15, INK) + text(34, 26, "W", 14, INK),
  mittens: () => solid("M14 44V24C14 8 36 8 36 24V28C44 22 48 32 36 37V44Z", "#4a9c8c") + block(12, 39, 26, 8, 3, "#fff1d8") + line("M17 22q8 6 15 0", "#d9fff4", 2.2),
  thermos: () => block(15, 15, 20, 31, 6, "#3f8f6a") + block(17, 5, 16, 11, 3, "#c9d4df") + block(15, 26, 20, 9, 1, "#fff1d0") + line("M39 12q-5 5 0 10", "#fff", 2.2, { opacity: 0.8 }),
  rope: () => [16, 25, 34].map((y) => oval(25, y + 3, 17, 7, "none", { stroke: "#7a5a30", strokeWidth: 5.4 }) + oval(25, y + 3, 17, 7, "none", { stroke: "#e8c088", strokeWidth: 3 })).join("") + line("M40 38q5 4 3 9", "#e8c088", 3),
  compass: () => disc(25, 25, 20, "#c9a24a") + circle(25, 25, 15, "#fff6e0") + shape("M25 11L30 25H20Z", "#d94f5c") + shape("M25 39L30 25H20Z", "#5a6c8a") + circle(25, 25, 2.4, INK),
  scarf: () => solid("M29 24L41 22L44 45L33 46Z", "#d94f5c") + line("M33 31l9 -1M34 38l9 -1M34 46v3M38 46v3M42 45v3", "#ffd9c8", 2) + solid("M7 19C7 6 43 6 43 19C43 31 7 31 7 19Z", "#d94f5c") + oval(25, 16, 11, 4.5, "#5a1e2a") + line("M11 24q14 8 28 0", "#ffd9c8", 2.4),
  coat: () => solid("M17 8H33L45 18L41 31L36 27V45H14V27L9 31L5 18Z", "#3f7fb8") + line("M25 13V45", "#1c3a5c", 2.2) + line("M14 29h22M14 37h22", "#bfe0f7", 2) + block(15, 5, 20, 9, 4, "#fff1d8"),
  mono: () => disc(25, 25, 17, "#fff1d0") + text(25, 34, "a", 26, INK) + line("M44 16q6 9 0 18", "#fff1d0", 3),
  builder: () => block(5, 26, 20, 18, 4, "#f0c27a") + block(25, 26, 20, 18, 4, "#fff1d0") + block(15, 8, 20, 18, 4, "#d9e8f4") + text(15, 39, "G", 13, INK) + text(35, 39, "E", 13, INK) + text(25, 22, "+", 16, INK),
  cluster: () => block(5, 17, 18, 18, 4, "#fff1d0") + block(17, 24, 18, 18, 4, "#f0c27a") + block(27, 9, 18, 18, 4, "#d9e8f4") + text(14, 31, "S", 13, INK) + text(36, 23, "R", 13, INK) + text(26, 38, "T", 13, INK),
  bridge: () => line("M4 20Q25 40 46 20", "#7a4a26", 4) + line("M4 14Q25 30 46 14", "#e8c088", 2.4) + line("M12 18v8M21 23v9M29 23v9M38 18v8", "#e8c088", 2) + block(2, 10, 6, 32, 2, "#8494a8") + block(42, 10, 6, 32, 2, "#8494a8"),
  ijs: () => disc(27, 29, 12, "#2f9ad0") + disc(33, 18, 8, "#2f9ad0") + shape("M40 16L49 20 39 22Z", "#2b2b3a") + oval(28, 33, 8, 7, "#f08a3c") + circle(35, 16, 1.8, INK) + solid("M16 30L4 40 20 38Z", "#1c6a9a"),
  snowball: () => disc(28, 28, 15, "#f4fbff") + disc(13, 39, 6, "#f4fbff") + line("M5 15q8 2 12 8M9 7q9 3 14 9", "#d9f6ff", 2.4) + circle(23, 23, 3, "#ffffff"),
  tea: () => solid("M11 22H37V34Q37 45 24 45T11 34Z", "#6aa870") + line("M37 26q9 0 7 7t-9 6", "#6aa870", 3.6) + oval(24, 23, 13, 4, "#c8a050") + line("M18 15q-5 -5 1 -10M28 15q-5 -5 1 -10", "#fff", 2.2, { opacity: 0.8 }),
  hearth: () => line("M8 42L40 34M10 34L42 43", "#7a4a26", 6) + solid("M25 4C36 18 36 24 33 31Q25 40 17 31C13 23 20 20 25 4Z", "#f0742a") + shape("M25 19C31 26 30 29 28 33Q25 36 22 33C20 28 23 26 25 19Z", "#ffe27a"),
  campfire: () => glow(25, 24, 23, "#ffb050", 0.8) + solid("M3 44L25 10 47 44Z", "#5a6c8a") + solid("M25 20C33 30 33 34 30 39Q25 45 20 39C17 33 22 31 25 20Z", "#f0742a") + shape("M25 30q5 6 0 11q-5 -5 0 -11Z", "#ffe27a"),
  mirror: () => oval(25, 31, 21, 12, volume("#7fc4e8"), edge("#3a7a9c")) + solid("M10 25L25 5 40 25Z", "#7895bb") + shape("M10 33L25 46 40 33Z", "#7895bb", { opacity: 0.55 }) + shape("M25 5L19 13 25 11 31 13Z", "#fff") + line("M8 30h34", "#e8f8ff", 1.6, { opacity: 0.8 }),
  encore: () => replay("7", 21),
  carpet: () => replay("3W", 13),
  haul: () => replay("6", 21),
  chain: () => replay("4", 21),
  stack: () => block(9, 22, 26, 24, 5, "#c9a86a") + block(16, 8, 26, 26, 5, "#fff1d0") + text(29, 28, "A", 18, INK),
  tracks: () => [12, 30].map((y) => [6, 18, 30].map((x) => block(x, y, 11, 11, 3, "#fff1d0")).join("")).join("") + line("M44 10v30", "#f0c27a", 2.4),
  unknown: () => text(25, 36, "?", 31, "#8fa8c0"),
};
const supplies = {
  insight: () => glow(25, 20, 22, "#ffe58a", 0.85) + solid("M25 6C14 6 11 19 18 25Q20 29 20 33H30Q30 29 32 25C39 19 36 6 25 6Z", "#ffd84f") + block(19, 33, 12, 10, 3, "#c9d4df") + line("M19 37h12M19 40h12", "#6c7c92", 1) + shine(19, 14, 3, 5, 30) + line("M21 23l4 -6 4 6", "#c07a10", 1.6),
  cocoa: () => line("M34 24q12 0 9 9t-11 7", "#7c2430", 6) + line("M34 24q12 0 9 9t-11 7", "#d94f5c", 3.4) + solid("M9 20H36V36Q36 46 22 46T9 36Z", "#d94f5c") + oval(22.5, 21, 13.5, 4.5, "#5a3020", edge("#d94f5c")) + circle(18, 20, 3, "#fff6e8") + circle(25, 21.5, 2.6, "#fff6e8") + line("M18 5q-6 6 0 12M28 4q-6 6 0 12", "#fff", 2.4, { opacity: 0.8 }) + star(22, 35, 5, "#fff1d0"),
};
// What the workbench can do to a tile.
const slab = (x, y, c = "#fff1d0") => block(x, y, 26, 28, 5, c) + text(x + 13, y + 20, "A", 17, INK);
const work = {
  remove: () => slab(12, 11) + line("M10 40L40 10", "#7c1432", 7) + line("M10 40L40 10", "#ff7a8a", 3.6),
  double: () => slab(6, 5, "#d6c9a6") + slab(18, 16) + disc(40, 12, 8, "#4a9c5c") + line("M36 12h8M40 8v8", "#fff", 2.4),
  keep: () => slab(12, 15) + group("translate(37 13)", glow(0, 0, 11, "#fff0b0", 0.8) + star(0, 0, 10, "#ffd640")),
};
const rare = ["pack", "phoenix", "summit", "campfire", "mirror", "encore", "carpet", "tracks", "stack"];
const common = ["pebble", "bird", "tail", "level", "ladder", "pair", "sturdy", "mittens", "thermos", "rope", "compass", "scarf", "mono"];

function badge(colors, ring, art) {
  return (
    rect(1, 2.5, 48, 47, 12, "#00000066") +
    rect(1, 1, 48, 47, 12, linear([ring, dark(ring, 0.5)])) +
    rect(3.4, 3.4, 43.2, 42.2, 10, radial([[light(colors, 0.28)], [colors], [dark(colors, 0.5)]], 0.4, 0.3, 0.85)) +
    rect(5, 4.6, 40, 16, 8, linear([["#ffffff", 0, 0.28], ["#ffffff", 1, 0]])) +
    group("translate(25 25.5) scale(.8) translate(-25 -25)", art)
  );
}
const bottle = (art) =>
  circle(25, 26.5, 23.5, "#00000055") +
  circle(25, 25, 23.5, linear(["#d8c4ff", "#5c4490"])) +
  circle(25, 25, 21, radial([["#8a70c8"], ["#57429a"], ["#2b1d55"]], 0.4, 0.3, 0.8)) +
  oval(19, 11, 11, 5, "#fff", { opacity: 0.2 }) +
  group("translate(25 25) scale(.76) translate(-25 -25)", art);

module.exports = () => {
  const tones = { common: ["#4d6b58", "#b9d4b4"], uncommon: ["#3a6f94", "#9cc4e0"], rare: ["#9a6f24", "#ffd886"] };
  for (const [name, art] of Object.entries(charms)) {
    const [face, ring] = tones[rare.includes(name) ? "rare" : common.includes(name) ? "common" : "uncommon"];
    save("charm_" + name, 50, 50, () => badge(name === "unknown" ? "#22344e" : face, name === "unknown" ? "#5a7290" : ring, art()), { scale: 2.6 });
  }
  for (const [name, art] of Object.entries(work)) save("work_" + name, 50, 50, () => badge("#7a5a3a", "#e8c088", art()), { scale: 2.6 });
  for (const [name, art] of Object.entries(supplies)) save("supply_" + name, 50, 50, () => bottle(art()), { scale: 2.6 });
};
