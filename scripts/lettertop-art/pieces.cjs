// Tiles, board, rack, panels, buttons, coins and the logo.
const path = require("node:path");
const k = require("./kit.cjs");
const { random, reseed, between, light, dark, linear, radial, volume, rect, circle, oval, shape, line, group, repeat, glow, soft, clip, roundedPath, star, text, save } = k;

const INK = "#1c1a2e";
const grain = (x, y, w, h, color, count, opacity) =>
  repeat(count, (i) => {
    const yy = y + ((i + 0.5) / count) * h + between(-1, 1);
    return line(`M${x} ${yy}q${w * 0.25} ${between(-2.5, 2.5)} ${w * 0.5} ${between(-1, 1)}t${w * 0.5} ${between(-1.5, 1.5)}`, color, between(0.3, 1), { opacity: opacity * between(0.4, 1) });
  });
const speckle = (x, y, w, h, color, count, opacity) =>
  repeat(count, () => circle(x + random() * w, y + random() * h, between(0.2, 0.9), color, { opacity: opacity * random() }));

const finishes = {
  plain: ["#fffbee", "#f1dcae", "#b5874a", "#c9a46a"],
  foe: ["#f4f8fc", "#c3d3e6", "#5f7b9c", "#8da7c4"],
  // Special tiles, each with its mark in the corner.
  flame: ["#ffe2bd", "#ee7f45", "#9b3418", "#c85a28"],
  frost: ["#eefdff", "#8ed1ee", "#2f7497", "#5aa9cc"],
  heart: ["#ffe9ee", "#ee8aa2", "#9d3354", "#c65a77"],
  echo: ["#f2e8ff", "#b491ec", "#59409a", "#8668c4"],
  sharp: ["#ecffe9", "#91d394", "#306e43", "#5aa569"],
  ember: ["#fff0d0", "#e8a23c", "#8a4a10", "#c07a20"],
  growing: ["#f4ffd8", "#b5d455", "#5a7414", "#88a830"],
  seed: ["#fff4fb", "#e69ad8", "#8a2f7c", "#b455a4"],
  anchor: ["#e4ecff", "#8a9fd8", "#33457e", "#5a6fae"],
};
const marks = {
  flame: () => shape("M39 2C46 8 45 15 39 17C33 15 31 10 36 5C36 9 40 9 39 2Z", linear(["#ffd45e", "#d93a1c"]), { stroke: "#7c1f0c", strokeWidth: 0.9 }),
  frost: () => line("M39 3V17M33 6.5L45 13.5M45 6.5L33 13.5M37 4l2 2 2 -2M37 16l2 -2 2 2", "#14597c", 1.4),
  heart: () => shape("M39 17C32 12 31 7 35 5C37 4 39 6 39 7C39 6 41 4 43 5C47 7 46 12 39 17Z", volume("#e0315a"), { stroke: "#7c1432", strokeWidth: 0.9 }),
  echo: () => circle(36, 10, 1.8, "#3d2377") + line("M39 6q4 4 0 8M42 3q8 7 0 14", "#3d2377", 1.6),
  ember: () => circle(39, 10, 6, linear(["#fff2a8", "#e8601c"]), { stroke: "#7c3408", strokeWidth: 0.9 }) + line("M39 1v3M39 16v3M30 10h3M45 10h3", "#b85a0c", 1.3),
  growing: () => line("M39 17V5M39 9L34 5M39 12L45 7", "#3c5408", 1.8) + line("M35 4l4 -2 4 2", "#3c5408", 1.4),
  seed: () => star(39, 10, 7, "#fff1a8") + circle(33, 4, 1.4, "#6a1c5e") + circle(45, 17, 1.4, "#6a1c5e"),
  anchor: () => line("M39 5V17M33 12Q34 18 39 17Q44 18 45 12M35 8h8", "#182a5c", 1.6) + circle(39, 4, 2, "none", { stroke: "#182a5c", strokeWidth: 1.4 }),
  sharp: () => shape("M39 2l6.5 7 -6.5 8 -6.5 -8Z", linear(["#d9ffe0", "#2f9a55"]), { stroke: "#1d5c34", strokeWidth: 0.9 }) + line("M32.5 9h13", "#1d5c34", 0.6),
};
function tileArt(name) {
  const [top, bottom, edge, vein] = finishes[name];
  const face = roundedPath(2, 1.5, 46, 45.5, 8);
  let b = soft(rect(2, 6, 46, 48, 9, "#050d1c", { opacity: 0.5 }), 1.2);
  b += rect(1, 3, 48, 50, 9, linear([edge, dark(edge, 0.45)]));
  b += rect(2, 1.5, 46, 45.5, 8, linear([top, bottom], 0.15, 0, 0.85, 1));
  b += clip(face, grain(2, 3, 46, 43, vein, 11, name === "plain" ? 0.5 : 0.32) + speckle(2, 2, 46, 45, vein, 40, 0.6));
  b += rect(3.2, 2.7, 43.6, 43.1, 7, "none", { stroke: linear([["#ffffff", 0, 0.95], ["#ffffff", 0.45, 0], [edge, 1, 0.55]], 0, 0, 1, 1), strokeWidth: 1.8 });
  b += rect(2, 1.5, 46, 45.5, 8, "none", { stroke: dark(edge, 0.25), strokeWidth: 0.9 });
  return b + (marks[name] ? marks[name]() : "");
}

// ── The board ───────────────────────────────────────────────────────────────
const premiums = {
  DL: ["#4a9cc4", "#256189", "2L"],
  TL: ["#4f7ee0", "#27459a", "3L"],
  DW: ["#d58a6a", "#8f4540", "2W"],
  TW: ["#d65670", "#892541", "3W"],
  ST: ["#f3c766", "#a86d1e", ""],
  GOLD: ["#ffe27a", "#b8860b", "+10"],
  HALF: ["#5fd0a8", "#1c6a66", "×1½"],
  CAMP: ["#f08a4a", "#8a2a18", "+6♥"],
};
const socket = (top, bottom, rim = "#0b1a2e") =>
  rect(0.5, 0.5, 45, 45, 7, rim) +
  rect(1.8, 2.6, 42.4, 41.4, 6, linear([bottom, top])) +
  rect(2.4, 3.2, 41.2, 40.2, 5.5, "none", { stroke: linear([["#000000", 0, 0.45], ["#000000", 0.35, 0], ["#ffffff", 1, 0.28]]), strokeWidth: 1.6 });

// A six-armed crystal with barbs.
const crystal = (x, y, r, color, width = 1.2) =>
  [0, 60, 120, 180, 240, 300]
    .map((turn) => group(`translate(${x} ${y}) rotate(${turn})`, line(`M0 0V${-r}M0 ${-r * 0.55}l${-r * 0.3} ${-r * 0.28}M0 ${-r * 0.55}l${r * 0.3} ${-r * 0.28}`, color, width)))
    .join("");
// A square that gives nothing: greyed, struck through, rimed in the corners.
const offArt = (label) =>
  socket("#5a6472", "#3a4250") + text(23, 29.4, label, 17, "#aab4c0") +
  shape("M2 12Q2 2 12 2L20 2Q14 5 13 9Q8 9 7 14Q4 15 2 21Z", "#dff2ff", { opacity: 0.75 }) +
  shape("M44 34Q44 44 34 44L27 44Q32 41 33 38Q38 38 39 33Q42 32 44 26Z", "#dff2ff", { opacity: 0.6 }) +
  crystal(8, 8, 5, "#ffffff", 0.9) + crystal(38, 38, 4, "#ffffff", 0.8) +
  line("M9 36L37 10", "#e6ebf2", 3) + line("M9 36L37 10", "#3a4250", 1);
// A heap of snow standing proud of its square.
const snowArt = () =>
  oval(23, 39, 23, 7, "#06101f", { opacity: 0.4 }) +
  shape("M0 38Q-1 27 7 25Q7 12 18 13Q21 2 31 6Q42 8 40 20Q49 24 45 36Q41 45 31 43Q23 47 14 43Q3 45 0 38Z", linear(["#ffffff", "#e4f1fc", "#a9c9e8"]), { stroke: "#4a749c", strokeWidth: 1.6 }) +
  // Shade under each mound, light on top.
  shape("M7 25Q13 29 18 25Q15 31 9 30ZM40 20Q35 27 27 24Q31 32 40 27ZM5 39Q14 35 22 40Q31 35 43 38Q36 44 30 41Q22 45 15 41Q9 43 5 39Z", "#8fb4da", { opacity: 0.55 }) +
  line("M20 11q4 -5 10 -3M10 20q2 -4 7 -4", "#ffffff", 2.2) +
  crystal(36, 13, 3.4, "#7fb0dc", 0.8) + circle(12, 35, 1.2, "#ffffff") + circle(33, 33, 1, "#ffffff") + circle(26, 20, 0.9, "#9cc4ea");
// A tile locked in a block of ice; the letter shows through.
const frozenArt = () =>
  rect(1, 1, 48, 51, 9, linear([["#eafaff", 0, 0.72], ["#8fd0ee", 0.45, 0.3], ["#3f8fc4", 1, 0.62]], 0, 0, 1, 1), { stroke: "#eafaff", strokeWidth: 2 }) +
  rect(2.6, 2.6, 44.8, 47.8, 7.6, "none", { stroke: "#2f79ad", strokeWidth: 0.9, opacity: 0.8 }) +
  shape("M3 14L14 3H24L3 26Z", "#ffffff", { opacity: 0.55 }) + shape("M46 30V40L36 50H30Z", "#ffffff", { opacity: 0.35 }) +
  line("M47 9L38 14 40 21 33 25M38 14l-6 -3M4 39l9 -3 3 6 8 2M13 36l-2 -8", "#ffffff", 1.1, { opacity: 0.9 }) +
  shape("M7 51Q9 51 10 53L11.5 59 13 53Q15 51 19 51L21 53 22 56 23 53Q26 50 33 51L35 53 37 61 39 53Q40 51 43 51Z", linear(["#f4fcff", "#8fd0ee"]), { stroke: "#2f79ad", strokeWidth: 0.9 }) +
  crystal(40, 42, 5.5, "#ffffff", 1) + crystal(10, 9, 3.6, "#ffffff", 0.8);

const flakeArt = () =>
  rect(3, 3, 40, 40, 8, "none", { stroke: "#eaf6ff", strokeWidth: 2, "stroke-dasharray": "5 4" }) +
  [[13, 14, 5], [31, 20, 6.5], [18, 32, 4.5], [33, 35, 3]].map(([x, y, r]) => line(`M${x - r} ${y}h${2 * r}M${x} ${y - r}v${2 * r}M${x - r * 0.7} ${y - r * 0.7}l${r * 1.4} ${r * 1.4}M${x + r * 0.7} ${y - r * 0.7}l${-r * 1.4} ${r * 1.4}`, "#eaf6ff", 1.6)).join("");

function cellArt(kind) {
  if (!kind) return socket("#27496c", "#1b3553") + speckle(4, 5, 38, 36, "#6f95ba", 26, 0.5);
  if (kind === "alt") return socket("#234262", "#172f4b") + speckle(4, 5, 38, 36, "#6f95ba", 26, 0.5);
  const [top, bottom, label] = premiums[kind];
  let b = socket(top, bottom);
  if (kind === "ST")
    b += glow(23, 23, 21, "#fff2c0", 0.8) + group("translate(23 24) scale(13)", shape("M0 -1L.25 -.34 .95 -.31 .4 .13 .59 .81 0 .42 -.59 .81 -.4 .13 -.95 -.31 -.25 -.34Z", linear(["#fffbe8", "#ffdf85"]), { stroke: "#8a5410", strokeWidth: 0.09 }));
  else
    b += text(23.6, 30.2, label, 17, "#00000066") + text(23, 29.4, label, 17, "#fff8ec") + circle(8, 9, 1.4, "#fff", { opacity: 0.6 }) + circle(38, 37, 1.4, "#fff", { opacity: 0.35 });
  return b;
}

function woodFrame(w, h, r, { tone = "#7a4f33" } = {}) {
  const outer = roundedPath(0, 0, w, h, r);
  let b = shape(outer, linear([light(tone, 0.18), tone, dark(tone, 0.35)], 0, 0, 0.25, 1));
  b += clip(outer, grain(0, 0, w, h, dark(tone, 0.5), Math.round(h / 7), 0.75) + grain(0, 0, w, h, light(tone, 0.45), Math.round(h / 14), 0.45));
  b += rect(1.2, 1.2, w - 2.4, h - 2.4, r - 1, "none", { stroke: linear([["#fff0d0", 0, 0.75], ["#fff0d0", 0.4, 0.1], ["#000000", 1, 0.6]], 0, 0, 1, 1), strokeWidth: 2.4 });
  return b;
}
const rivet = (x, y, r = 4) =>
  circle(x, y + 1, r, "#00000066") + circle(x, y, r, volume("#d9a655")) + circle(x - r * 0.3, y - r * 0.35, r * 0.28, "#fff6d8");

// ── Nine-slice panels ───────────────────────────────────────────────────────
const CORNER = 26;
const panelStyles = {
  wood: { frame: "#86593a", face: ["#1e3a5c", "#0f2139"], trim: "#d8a95c" },
  gold: { frame: "#c08c3c", face: ["#27406a", "#121f3e"], trim: "#ffe3a0" },
  danger: { frame: "#8c3a48", face: ["#3a2344", "#1b1230"], trim: "#f0a08c" },
  parchment: { frame: "#86593a", face: ["#fbf0d2", "#e7cf9d"], trim: "#b88a44" },
};
function panelArt(name) {
  const { frame, face, trim } = panelStyles[name];
  const S = 96;
  let b = woodFrame(S, S, 20, { tone: frame });
  b += rect(7, 7, S - 14, S - 14, 13, "#06101f");
  b += rect(8, 8, S - 16, S - 16, 12, linear(face));
  b += rect(10, 10, S - 20, S - 20, 10, "none", { stroke: trim, strokeWidth: 1, opacity: 0.55 });
  for (const [x, y] of [[10.5, 10.5], [S - 10.5, 10.5], [10.5, S - 10.5], [S - 10.5, S - 10.5]]) b += rivet(x, y, 4.2);
  return b;
}
/** Write the nine slices of a panel. The middle strip of the art stretches. */
function slices(name, draw) {
  const S = 96;
  const cuts = [0, CORNER, S - CORNER, S];
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 3; col++) {
      // Edges and middle take a narrow band, so stretching cannot smear detail.
      const x = col === 1 ? S / 2 - 4 : cuts[col];
      const y = row === 1 ? S / 2 - 4 : cuts[row];
      const w = col === 1 ? 8 : CORNER;
      const h = row === 1 ? 8 : CORNER;
      reseed(99);
      save(`panel_${name}_${row}${col}`, w, h, () => group(`translate(${-x} ${-y})`, draw()), { scale: 2 });
    }
}

// ── Buttons: a left cap, a stretching middle and a right cap ───────────────
const tones = {
  primary: ["#ffeab0", "#eda63c", "#9a5d14"],
  secondary: ["#44719c", "#223f62", "#8fb9dc"],
  danger: ["#cf586a", "#852a42", "#f3a0a8"],
  off: ["#2a3b52", "#1f2d41", "#3c5068"],
};
function buttonArt(tone, hover) {
  let [top, bottom, rim] = tones[tone];
  if (hover) [top, bottom, rim] = [light(top, 0.3), light(bottom, 0.18), light(rim, 0.5)];
  const W = 96,
    H = 44;
  let b = rect(1, 4, W - 2, H - 5, 13, dark(bottom, 0.55));
  b += rect(1, 1, W - 2, H - 6, 13, linear([top, bottom]));
  b += rect(5, 3.5, W - 10, (H - 6) * 0.42, 9, linear([["#ffffff", 0, tone === "off" ? 0.1 : 0.45], ["#ffffff", 1, 0.03]]));
  b += rect(1.8, 1.8, W - 3.6, H - 7.6, 12.2, "none", { stroke: rim, strokeWidth: 1.6 });
  if (hover) b += rect(3.8, 3.8, W - 7.6, H - 11.6, 10, "none", { stroke: "#fff6da", strokeWidth: 1, opacity: 0.75 });
  return b;
}
const BCAP = 18;

module.exports = () => {
  for (const name of Object.keys(finishes)) {
    reseed(name.length * 13 + 7);
    save("tile_" + name, 50, 54, () => tileArt(name), { scale: 2.6 });
  }
  reseed(5);
  for (const [name, kind] of [["cell_0", null], ["cell_1", "alt"], ["cell_DL", "DL"], ["cell_TL", "TL"], ["cell_DW", "DW"], ["cell_TW", "TW"], ["cell_ST", "ST"], ["cell_GOLD", "GOLD"], ["cell_HALF", "HALF"], ["cell_CAMP", "CAMP"]])
    save(name, 46, 46, () => cellArt(kind), { scale: 2.2 });
  for (const kind of ["DL", "TL", "DW", "TW"]) save("cell_OFF_" + kind, 46, 46, () => offArt(premiums[kind][2]), { scale: 2.2 });
  save("cell_SNOW", 46, 46, snowArt, { scale: 3 });
  save("tile_frozen", 50, 62, frozenArt, { scale: 2.6 });
  save("cell_FLAKE", 46, 46, flakeArt, { scale: 2.2 });
  reseed(61);
  save("board_frame", 536, 536, () => {
    let b = woodFrame(536, 536, 22) + rect(11, 11, 514, 514, 10, "#040c18") + rect(13, 13, 510, 510, 8, "#0c1d33");
    for (const [x, y] of [[8, 8], [528, 8], [8, 528], [528, 528]]) b += rivet(x, y, 5);
    return b;
  }, { scale: 1.6 });
  reseed(67);
  save("rack", 500, 80, () => {
    let b = woodFrame(500, 80, 16, { tone: "#8a5a38" });
    b += rect(8, 8, 484, 52, 10, linear(["#2a1a10", "#4a2f1c"]));
    b += rect(8, 58, 484, 14, 6, linear(["#c18b58", "#6c4228"])) + line("M12 59.5H488", "#ffe2b8", 1.2, { opacity: 0.7 });
    return b + rivet(4.5, 40) + rivet(495.5, 40);
  }, { scale: 2 });

  for (const name of Object.keys(panelStyles)) slices(name, () => panelArt(name));

  for (const tone of Object.keys(tones))
    for (const hover of tone === "off" ? [false] : [false, true]) {
      const name = "btn_" + tone + (hover ? "_hover" : "");
      for (const [part, x, w] of [["l", 0, BCAP], ["m", 44, 8], ["r", 96 - BCAP, BCAP]])
        save(name + "_" + part, w, 44, () => group(`translate(${-Number(x)} 0)`, buttonArt(tone, hover)), { scale: 2 });
    }

  save("flake", 12, 12, () => glow(6, 6, 6, "#ffffff", 0.95) + circle(6, 6, 1.8, "#fff"), { scale: 2 });
  save("spark", 20, 20, () => glow(10, 10, 10, "#ffe9a8", 0.9) + star(10, 10, 8, "#fffbea"), { scale: 2 });
  save("halo", 100, 100, () => glow(50, 50, 50, "#ffe6a8", 0.85), { scale: 1 });

  // ── Logo: a word laid on the mountain ──
  reseed(71);
  const letter = (ch, x, y, tilt) =>
    group(
      `translate(${x} ${y}) rotate(${tilt}) translate(-25 -27)`,
      tileArt("plain") + text(24.5, 36.5, ch, 31, "#00000022") + text(24, 35.5, ch, 31, INK),
    );
  save("logo", 500, 150, () =>
    oval(250, 78, 215, 70, radial([["#ffd890", 0, 0.4], ["#ffd890", 1, 0]])) +
    shape("M138 82L222 14 244 34 262 18 362 82Z", linear(["#f2f8ff", "#9bb8d6"])) +
    shape("M222 14L244 34 262 18 362 82H262Z", "#7e9bbd", { opacity: 0.75 }) +
    line("M262 18V2", "#4a3226", 2.6) + shape("M263 3Q272 0 278 6T292 7L289 17Q280 19 274 14T263 15Z", "#dd4f5c") +
    repeat(9, (i) => letter("LETTERTOP"[i], 38 + i * 53, 106 - (4 - Math.abs(4 - i)) * 8, (i - 4) * 3.4)) +
    star(44, 40, 11, "#ffe39a") + star(454, 46, 9, "#ffe39a") + star(404, 20, 6, "#fff8e6") + star(100, 22, 5, "#fff8e6"), { scale: 2 });

  // The launcher icon, in the same enamel frame as the card games.
  save("icon", 100, 100, () =>
    rect(2, 2, 96, 96, 22, linear(["#3a7590", "#10213b"]), { stroke: INK, strokeWidth: 2 }) +
    rect(7, 7, 86, 86, 18, "none", { stroke: "#f4ca83", strokeWidth: 1.6 }) +
    shape("M10 80L50 16 90 80Z", linear(["#d4e6f4", "#6f93b4"])) + shape("M50 16L72 51 90 80H60Z", "#4f7195", { opacity: 0.7 }) +
    shape("M50 16L36 39 45 35 50 43 58 34 64 39Z", "#fff") +
    group("translate(50 64) rotate(-7) translate(-23 -25) scale(.92)", tileArt("plain") + text(24, 35.5, "L", 33, INK)) +
    star(78, 24, 9, "#ffe39a"), { scale: 10.24, dir: path.join(__dirname, "../../desktop/icons/lettertop") });
};
