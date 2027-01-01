// Charms, supplies and the places on the map.
const k = require("./kit.cjs");
const { light, dark, linear, radial, volume, rect, circle, oval, shape, line, group, repeat, glow, star, text, save } = k;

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
  rock: () => solid("M6 40L12 20 25 9 39 17 45 40Z", "#9aa9bd") + line("M25 9L21 26 30 30 27 40M21 26L12 20M30 30L39 17", "#4c5a72", 1.4) + shine(18, 20, 5, 2.4) + solid("M35 6l5 6 -6 3Z", "#c5d0de") + solid("M8 10l6 1 -3 6Z", "#c5d0de"),
  rare: () => glow(25, 24, 22, "#a8f4ff", 0.7) + solid("M25 5L43 19 25 45 7 19Z", "#54d4ea") + shape("M25 5L18 19H32Z", "#c9f8ff") + shape("M18 19L25 45 32 19Z", "#8ce8f6") + line("M7 19H43M18 19L25 45 32 19 25 5Z", "#16708c", 1.1) + star(38, 9, 5, "#fff") + star(10, 36, 3, "#fff"),
  twins: () =>
    [17, 33].map((x, i) => disc(x, 27, 11, i ? "#f0a566" : "#ffca8a") + disc(x - 5, 17, 3.4, "#f0a566") + disc(x + 5, 17, 3.4, "#f0a566") + circle(x - 3.6, 25, 1.9, INK) + circle(x + 3.6, 25, 1.9, INK) + circle(x - 4.2, 24.3, 0.6, "#fff") + circle(x + 3, 24.3, 0.6, "#fff") + line(`M${x - 4} 31q4 4 8 0`, INK, 1.5)).join(""),
  mirror: () => solid("M5 28L17 10 24 20 32 10 46 28Z", "#e8eef8") + shape("M7 31Q25 27 44 31L34 43 25 35 17 42Z", linear(["#a8dcff", "#3f7fbd"])) + line("M5 29.5H46", "#2f4f7c", 1.6) + line("M10 35h9M28 38h10", "#fff", 1.2, { opacity: 0.8 }),
  echo: () => line("M13 18q9 7 0 14M21 12q16 13 0 26M30 6q23 19 0 38", INK, 5.4) + line("M13 18q9 7 0 14M21 12q16 13 0 26M30 6q23 19 0 38", "#d8c4ff", 3) + disc(9, 25, 4.4, "#fff1d0"),
  crampons: () => solid("M13 27L16 44 21 28ZM22 28L25 46 29 28ZM31 27L36 43 39 26Z", "#dfe8f2") + solid("M7 12H43L39 28H11Z", "#b9c6d6") + block(13, 15, 24, 6, 3, "#c9724a") + circle(16, 24, 1.6, INK) + circle(34, 24, 1.6, INK),
  plumb: () => line("M25 4V26", "#e8d8b8", 2) + disc(25, 7, 3.5, "#d9a45a") + solid("M25 47L13 30 19 25H31L37 30Z", "#e0a851") + solid("M19 25L22 20H28L31 25Z", "#b9842f") + shine(20, 31, 4, 1.8, 40),
  level: () => block(4, 17, 42, 17, 4, "#d9a45a") + oval(25, 25.5, 11, 5.6, linear(["#e8ffd0", "#8fd06a"]), edge("#4f7a34")) + circle(23, 25, 3, "#fff") + line("M19 20.5v10M31 20.5v10", INK, 1) + circle(9, 25.5, 2, "#f6e0ac") + circle(41, 25.5, 2, "#f6e0ac"),
  cross: () => block(19, 5, 12, 40, 3, "#fff1d0") + block(5, 19, 40, 12, 3, "#fff1d0") + block(19, 19, 12, 12, 2, "#f0a93f") + text(25, 29, "A", 10, INK) + text(25, 15.5, "K", 9, "#6b5334") + text(12, 29, "B", 9, "#6b5334"),
  avalanche: () => solid("M3 43L24 7 47 43Z", "#7f9cc0") + shape("M24 7L16 21 22 19 26 25 31 18Z", "#fff") + disc(30, 30, 9, "#f4fbff") + disc(19, 38, 7, "#f4fbff") + disc(37, 39, 8, "#f4fbff") + line("M38 20q6 3 6 9M34 16q9 1 12 8", "#e8f6ff", 1.8),
  digraph: () => solid("M9 15L22 6 39 12 45 28 33 45 15 42 5 27Z", "#a8e4fa") + line("M22 6L27 23 15 42M27 23L45 28M27 23L9 15", "#fff", 1.4, { opacity: 0.9 }) + shine(17, 16, 7, 3) + line("M12 33l6 -3 2 6 7 -2", "#2f7497", 1.6),
  plural: () => line("M25 25V47", "#8a5a38", 3.4) + group("translate(25 23)", repeat(4, (i) => group("rotate(" + (i * 90 + 20) + ")", solid("M0 0L2 -20Q12 -20 16 -12Z", i % 2 ? "#ef8a5c" : "#fff1d0"))) + disc(0, 0, 4, "#f4c24a")),
  even: () => group("rotate(-6 16 25)", block(5, 13, 19, 24, 4, "#fff1d0") + text(14.5, 31, "2", 15, INK)) + group("rotate(6 34 25)", block(26, 13, 19, 24, 4, "#f4d69a") + text(35.5, 31, "4", 15, INK)) + line("M10 44H40", gloss, 2.6),
  purse: () => disc(40, 39, 6, "#f4c24a") + disc(9, 41, 5, "#f4c24a") + solid("M18 16L13 6Q25 11 37 6L32 16C48 25 46 45 25 45S2 25 18 16Z", "#c98b52") + line("M17 16.5H33", "#ffd87a", 3.4) + disc(25, 31, 8, "#f4c24a") + star(25, 31, 5, "#fff6cf") + shine(15, 27, 4, 7, 20),
  summit: () => solid("M3 45L24 9 47 45Z", "#7895bb") + shape("M24 9L47 45H30Z", "#46618a", { opacity: 0.8 }) + shape("M24 9L15 24 21 22 25 28 30 20 34 26Z", "#fff") + group("translate(39 11)", glow(0, 0, 11, "#fff0b0", 0.8) + star(0, 0, 9, "#ffd640")),
  pack: () => block(9, 13, 32, 33, 10, "#d06c42") + block(15, 28, 20, 14, 4, "#a94c30") + line("M17 14q8 -14 16 0", INK, 4.6) + line("M17 14q8 -14 16 0", "#e8c088", 2.6) + line("M10 22H40", "#f4c27a", 2.6) + block(22, 25, 6, 7, 1.5, "#f4c24a"),
  wool: () => solid("M9 34C6 7 44 7 41 34Z", "#d94f5c") + line("M15 17q10 7 20 0M12 25q13 8 26 0", "#ffd9c8", 2.4) + block(6, 31, 38, 12, 5, "#fff1d8") + line("M12 32v10M19 32v10M26 32v10M33 32v10M38 32v10", "#cdb48c", 1.4) + disc(25, 9, 7, "#fff1d8"),
  thermos: () => block(15, 13, 20, 33, 6, "#3f9a90") + block(18, 4, 14, 10, 3, "#c9d4df") + block(15, 24, 20, 10, 1, "#f4c24a") + star(25, 29, 4, "#fff6cf") + shine(20, 20, 2, 7, 0) + line("M38 10q6 5 1 9M41 4q9 7 3 14", "#d9f6ff", 1.8),
  phoenix: () => glow(27, 22, 23, "#ffb050", 0.75) + solid("M9 45C12 20 27 6 45 4C41 10 44 12 36 16C42 18 38 24 30 25C34 29 28 35 20 33Z", "#f0663a") + shape("M13 39C17 23 28 13 39 8C33 18 30 22 22 25C27 27 22 31 18 30Z", linear(["#ffe27a", "#ff9a3c"])) + line("M7 47Q18 28 38 9", "#fff1a8", 1.8),
  compass: () => disc(25, 26, 20, "#d9a45a") + circle(25, 26, 15.5, "#fff6e0", edge("#a8803a")) + disc(25, 5, 3.6, "#d9a45a") + shape("M25 12L30 26H20Z", "#d9434f") + shape("M25 40L20 26H30Z", "#3f5578") + disc(25, 26, 3, "#f4c24a") + text(40, 28.5, "O", 5, INK) + text(10, 28.5, "W", 5, INK),
  map: () => solid("M5 12L18 7 32 13 45 8V39L32 44 18 38 5 43Z", "#f4dc9c") + shape("M18 7L32 13V44L18 38Z", "#d9b96a", { opacity: 0.55 }) + line("M10 34q7 -15 16 -6t12 -11", "#c9434f", 2.2, { strokeDasharray: "3 3" }) + line("M35 15l6 6M41 15l-6 6", "#c9434f", 2.6) + solid("M9 22l5 -8 5 8Z", "#7895bb"),
  unknown: () => text(25, 36, "?", 31, "#8fa8c0"),
};
const supplies = {
  insight: () => glow(25, 20, 22, "#ffe58a", 0.85) + solid("M25 6C14 6 11 19 18 25Q20 29 20 33H30Q30 29 32 25C39 19 36 6 25 6Z", "#ffd84f") + block(19, 33, 12, 10, 3, "#c9d4df") + line("M19 37h12M19 40h12", "#6c7c92", 1) + shine(19, 14, 3, 5, 30) + line("M21 23l4 -6 4 6", "#c07a10", 1.6),
  cocoa: () => line("M34 24q12 0 9 9t-11 7", "#7c2430", 6) + line("M34 24q12 0 9 9t-11 7", "#d94f5c", 3.4) + solid("M9 20H36V36Q36 46 22 46T9 36Z", "#d94f5c") + oval(22.5, 21, 13.5, 4.5, "#5a3020", edge("#d94f5c")) + circle(18, 20, 3, "#fff6e8") + circle(25, 21.5, 2.6, "#fff6e8") + line("M18 5q-6 6 0 12M28 4q-6 6 0 12", "#fff", 2.4, { opacity: 0.8 }) + star(22, 35, 5, "#fff1d0"),
  gust: () => line("M5 17H28Q39 17 37 9Q31 5 27 11M4 26H38Q49 27 45 36Q38 41 35 33M5 35H22Q31 36 27 44", INK, 6) + line("M5 17H28Q39 17 37 9Q31 5 27 11M4 26H38Q49 27 45 36Q38 41 35 33M5 35H22Q31 36 27 44", "#c4f2ff", 3.2),
  snowflake: () => glow(25, 25, 24, "#d8f8ff", 0.75) + line("M25 4V46M6.8 14.5L43.2 35.5M43.2 14.5L6.8 35.5", "#1f6a94", 5.4) + line("M25 4V46M6.8 14.5L43.2 35.5M43.2 14.5L6.8 35.5M19 7l6 6 6 -6M19 43l6 -6 6 6M7 23l8 -2 -2 -8M43 27l-8 2 2 8M43 23l-8 -2 2 -8M7 27l8 2 -2 8", "#f4fdff", 2.4) + disc(25, 25, 4, "#a8e4fa"),
  spark: () => glow(23, 27, 23, "#ffd45e", 0.9) + group("translate(23 27) scale(20)", shape("M0 -1L.22 -.24 1 0 .22 .22 0 1 -.22 .22 -1 0 -.24 -.22Z", volume("#ffc830"), { stroke: "#9a5a08", strokeWidth: 0.08 })) + star(23, 27, 9, "#fffbe0") + star(39, 12, 9, "#fff1c0") + star(11, 10, 5, "#fff1c0"),
  rope: () => line("M25 25m-6 0a6 6 0 1 0 12 0a12 12 0 1 0 -22 2a18 18 0 1 0 34 -7M37 34q7 4 4 12", "#5a3a14", 7) + line("M25 25m-6 0a6 6 0 1 0 12 0a12 12 0 1 0 -22 2a18 18 0 1 0 34 -7M37 34q7 4 4 12", "#e8b96a", 4.2) + line("M25 25m-6 0a6 6 0 1 0 12 0a12 12 0 1 0 -22 2a18 18 0 1 0 34 -7M37 34q7 4 4 12", "#a8763a", 4.2, { strokeDasharray: "2 3.4" }),
};
const rare = ["mirror", "pack", "phoenix", "map", "purse", "summit"];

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

// ── Map places ──
const coinFace = (colors, ring, art) =>
  circle(25, 27, 23, "#00000066") +
  circle(25, 25, 23.5, linear([ring, dark(ring, 0.55)])) +
  circle(25, 25, 20, radial([[light(colors, 0.3)], [colors], [dark(colors, 0.5)]], 0.4, 0.3, 0.8)) +
  circle(25, 25, 20, "none", { stroke: "#00000055", strokeWidth: 1.2 }) +
  art;
const blade = group("rotate(-45 25 25)", shape("M21.4 11L25 5 28.6 11V32H21.4Z", "#ffffff", { stroke: "#16203a", strokeWidth: 1.4 }) + shape("M25 5L28.6 11V32H25Z", "#b9c9e4") + block(16.5, 31, 17, 4.4, 2, "#ffcf4a") + block(22.4, 35, 5.2, 8, 1.5, "#8a5a38") + disc(25, 44.4, 3, "#ffcf4a"));
const swords = blade + group("translate(50 0) scale(-1 1)", blade);
const places = {
  duel: () => coinFace("#3f7399", "#e8d8b0", swords),
  elite: () => coinFace("#b04458", "#ffd27a", swords + solid("M17 14L15 4 21 9 25 2 29 9 35 4 33 14Z", "#ffd24a")),
  camp: () => coinFace("#3a4a7c", "#f4c27a", star(14, 14, 3, "#fff1c0") + star(37, 17, 2.4, "#fff1c0") + glow(25, 30, 16, "#ffb040", 0.9) + solid("M25 9C36 20 37 31 25 36C13 32 15 22 21 17C21 24 27 24 25 9Z", "#ff9a2c") + shape("M25 23C31 28 30 34 25 35C20 33 20 29 25 23Z", "#fff1a8") + line("M12 41L38 35M12 35L38 41", "#5a3520", 5.4) + line("M12 41L38 35M12 35L38 41", "#b9814e", 3)),
  shop: () => coinFace("#3f8a66", "#e8d8b0", block(12, 23, 26, 17, 2, "#f4dc9c") + block(21, 29, 8, 11, 1, "#8a5a38") + solid("M8 24L13 10H37L42 24Q36 31 31 24Q25 31 19 24Q14 31 8 24Z", "#d94f5c") + shape("M18 10L15 25Q19 29 22 25L22 10ZM30 10L33 25Q30 29 27 25V10Z", "#fff1d8", { opacity: 0.9 })),
  event: () => coinFace("#7058b0", "#e8d8b0", glow(25, 25, 16, "#c8a8ff", 0.8) + text(25.8, 36.8, "?", 31, "#1c1040") + text(25, 35.5, "?", 31, "#ffe9a8") + star(13, 17, 4, "#fff") + star(38, 31, 3, "#fff")),
};

module.exports = () => {
  const tones = { common: ["#3a6f94", "#9cc4e0"], rare: ["#9a6f24", "#ffd886"] };
  for (const [name, art] of Object.entries(charms)) {
    const [face, ring] = tones[rare.includes(name) ? "rare" : "common"];
    save("charm_" + name, 50, 50, () => badge(name === "unknown" ? "#22344e" : face, name === "unknown" ? "#5a7290" : ring, art()), { scale: 2.6 });
  }
  for (const [name, art] of Object.entries(supplies)) save("supply_" + name, 50, 50, () => bottle(art()), { scale: 2.6 });
  for (const [name, art] of Object.entries(places)) save("node_" + name, 50, 50, art, { scale: 2.8 });
};
