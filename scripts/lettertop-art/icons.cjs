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
  unknown: () => text(25, 36, "?", 31, "#8fa8c0"),
};
const supplies = {
  insight: () => glow(25, 20, 22, "#ffe58a", 0.85) + solid("M25 6C14 6 11 19 18 25Q20 29 20 33H30Q30 29 32 25C39 19 36 6 25 6Z", "#ffd84f") + block(19, 33, 12, 10, 3, "#c9d4df") + line("M19 37h12M19 40h12", "#6c7c92", 1) + shine(19, 14, 3, 5, 30) + line("M21 23l4 -6 4 6", "#c07a10", 1.6),
  cocoa: () => line("M34 24q12 0 9 9t-11 7", "#7c2430", 6) + line("M34 24q12 0 9 9t-11 7", "#d94f5c", 3.4) + solid("M9 20H36V36Q36 46 22 46T9 36Z", "#d94f5c") + oval(22.5, 21, 13.5, 4.5, "#5a3020", edge("#d94f5c")) + circle(18, 20, 3, "#fff6e8") + circle(25, 21.5, 2.6, "#fff6e8") + line("M18 5q-6 6 0 12M28 4q-6 6 0 12", "#fff", 2.4, { opacity: 0.8 }) + star(22, 35, 5, "#fff1d0"),
};
const rare = ["pack", "phoenix", "summit"];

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
  const tones = { common: ["#3a6f94", "#9cc4e0"], rare: ["#9a6f24", "#ffd886"] };
  for (const [name, art] of Object.entries(charms)) {
    const [face, ring] = tones[rare.includes(name) ? "rare" : "common"];
    save("charm_" + name, 50, 50, () => badge(name === "unknown" ? "#22344e" : face, name === "unknown" ? "#5a7290" : ring, art()), { scale: 2.6 });
  }
  for (const [name, art] of Object.entries(supplies)) save("supply_" + name, 50, 50, () => bottle(art()), { scale: 2.6 });
};
