// Vector originals for Lettertop. Render with sharp and DejaVu fonts:
//   node scripts/lettertop-art.cjs && python3 scripts/make_icons.py
const sharp = require("sharp");
const fs = require("node:fs");
const path = require("node:path");
const out = path.join(__dirname, "../desktop/art/word");
fs.mkdirSync(out, { recursive: true });

let seed = 4211;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const ink = "#12273c",
  cream = "#fff8e6",
  gold = "#f4ca83";
const rect = (x, y, w, h, r, fill, stroke = "none", sw = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
const dot = (x, y, r, c, stroke = "none", sw = 1) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${stroke}" stroke-width="${sw}"/>`;
const oval = (x, y, rx, ry, c) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`;
const shape = (d, c, stroke = "none", sw = 1) =>
  `<path d="${d}" fill="${c}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>`;
const line = (d, c, sw) => shape(d, "none", c, sw);
const group = (t, s) => `<g transform="${t}">${s}</g>`;
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const mirror = (body) => body + group("scale(-1 1)", body);
const text = (x, y, t, size, c, extra = "") =>
  `<text x="${x}" y="${y}" font-family="DejaVu Serif" font-size="${size}" font-weight="bold" text-anchor="middle" fill="${c}" ${extra}>${t}</text>`;
const gradient = (id, colors) =>
  `<linearGradient id="${id}" x2="0" y2="1">${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient>`;
const radial = (id, color, opacity) =>
  `<radialGradient id="${id}"><stop stop-color="${color}" stop-opacity="${opacity}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
const star = (x, y, r, c = gold) =>
  group(`translate(${x} ${y}) scale(${r})`, shape("M0 -1L.22 -.22 1 0 .22 .22 0 1 -.22 .22 -1 0 -.22 -.22Z", c));

const tasks = [];
function save(name, w, h, body, scale = 3, file = path.join(out, name + ".png")) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
  tasks.push(
    sharp(Buffer.from(svg))
      .png({ palette: true, colours: 256, quality: 90, compressionLevel: 9 })
      .toFile(file),
  );
}

// ── Landscapes ──────────────────────────────────────────────────────────────
const W = 1400,
  H = 860;
function ridge(y, height, color, snow, step) {
  let points = [[0, y]];
  for (let x = 0; x < W; x += step * (0.7 + random() * 0.6)) {
    const peak = y - height * (0.35 + random() * 0.65);
    points.push([x + step * 0.25, y - height * 0.2], [x + step * 0.55, peak]);
  }
  points.push([W, y - height * 0.3], [W, H], [0, H]);
  let body = shape("M" + points.map((p) => p.join(" ")).join("L") + "Z", color);
  if (snow)
    for (let i = 2; i < points.length - 3; i += 2) {
      const [px, py] = points[i];
      body += shape(`M${px} ${py}l-26 30 14 -5 7 14 10 -11 12 9 9 -8Z`, snow);
    }
  return body;
}
function pines(y, count, size, color) {
  return repeat(count, () => {
    const x = random() * W;
    const s = size * (0.5 + random() * 0.8);
    const base = y + random() * 26;
    return shape(
      `M${x} ${base - s}l${s * 0.16} ${s * 0.3}h${-s * 0.07}l${s * 0.2} ${s * 0.32}h${-s * 0.09}l${s * 0.22} ${s * 0.38}h${-s * 0.84}l${s * 0.22} ${-s * 0.38}h${-s * 0.09}l${s * 0.2} ${-s * 0.32}h${-s * 0.07}Z`,
      color,
    );
  });
}
function sky(colors, { stars, sun, moon, aurora }) {
  let b = gradient("sky", colors) + rect(0, 0, W, H, 0, "url(#sky)");
  b += repeat(stars, () => dot(random() * W, random() * H * 0.6, 0.5 + random() * 1.3, "#dcebf5"));
  b += repeat(Math.floor(stars / 14), () => star(random() * W, random() * H * 0.45, 3 + random() * 5, "#ffe9b8"));
  if (aurora)
    for (let k = 0; k < 3; k++) {
      let d = `M0 ${150 + k * 55}`;
      for (let x = 0; x <= W; x += 100) d += `Q${x + 50} ${90 + k * 60 + Math.sin(x / 190 + k * 2) * 90} ${x + 100} ${150 + k * 55}`;
      b += `<path d="${d}" fill="none" stroke="${["#5ee0b0", "#6ab8f0", "#b48cf0"][k]}" stroke-width="44" stroke-opacity=".13"/>`;
      b += `<path d="${d}" fill="none" stroke="${["#9ff5d0", "#a8dcff", "#d8c0ff"][k]}" stroke-width="8" stroke-opacity=".2"/>`;
    }
  if (sun) b += radial("glow", sun, 0.65) + dot(1060, 430, 260, "url(#glow)") + dot(1060, 430, 46, "#ffe3a8");
  if (moon) b += radial("halo", "#dff0ff", 0.4) + dot(1090, 170, 150, "url(#halo)") + dot(1090, 170, 40, "#f2f8ff") + dot(1106, 160, 36, colors[1]);
  return b;
}
const shade = `<rect width="${W}" height="${H}" fill="#06101f" fill-opacity=".18"/>`;
save(
  "bg_title",
  W,
  H,
  sky(["#0d1730", "#1d3a63", "#4d6f91", "#e9a886"], { stars: 260, sun: "#ffc27e" }) +
    ridge(610, 230, "#6b8ca6", "#e3eef2", 280) +
    // The summit of the title, right in the middle.
    shape("M360 690L700 190 1040 690Z", "#3c5f81") +
    shape("M700 190L1040 690H820L760 520 730 390Z", "#2a4a6c") +
    shape("M700 190L622 305 662 290 684 330 712 292 742 318 776 302Z", "#f7fbff") +
    line("M700 190V150", "#3a2a22", 5) +
    shape("M702 152l48 13 -48 15Z", "#d9575f") +
    ridge(700, 130, "#27486a", null, 230) +
    pines(700, 150, 74, "#15324c") +
    pines(770, 120, 104, "#0a1d33") +
    rect(0, 790, W, 70, 0, "#0a1d33"),
  1,
);
save(
  "bg_valley",
  W,
  H,
  sky(["#152a4a", "#2f5a7c", "#6f9c9c", "#f0bd8c"], { stars: 120, sun: "#ffd08a" }) +
    ridge(590, 200, "#5f8a93", "#d6e6df", 300) +
    ridge(690, 140, "#3a6a68", null, 260) +
    pines(700, 130, 70, "#214a48") +
    ridge(790, 90, "#1f4440", null, 340) +
    pines(800, 110, 110, "#12302f") +
    shade,
  1,
);
save(
  "bg_ridge",
  W,
  H,
  sky(["#111a3b", "#2b356a", "#6a5b8f", "#c98a93"], { stars: 240, moon: true }) +
    ridge(570, 280, "#55628c", "#dfe6f6", 270) +
    ridge(700, 190, "#323f68", "#9fb0d4", 250) +
    pines(720, 60, 66, "#1c2848") +
    ridge(800, 90, "#172241", null, 300) +
    pines(810, 45, 100, "#0d1630") +
    shade,
  1,
);
save(
  "bg_summit",
  W,
  H,
  sky(["#050b1e", "#0e2347", "#1f4a6b", "#5d93a5"], { stars: 420, aurora: true, moon: true }) +
    ridge(620, 330, "#46708c", "#eef8ff", 250) +
    ridge(740, 230, "#2a4d6e", "#cfe6f4", 230) +
    ridge(830, 120, "#b9d3e4", null, 260) +
    ridge(865, 80, "#8fb0c9", null, 200) +
    shade,
  1,
);
save(
  "bg_dawn",
  W,
  H,
  sky(["#2a3a6e", "#7a6a9e", "#e5928a", "#ffd9a0"], { stars: 40, sun: "#fff0b0" }) +
    ridge(660, 220, "#b48aa0", "#fff3ea", 280) +
    ridge(760, 160, "#7d6488", "#f4d9d6", 250) +
    // A sea of clouds below the summit.
    repeat(90, () => oval(random() * W, 760 + random() * 110, 70 + random() * 110, 30 + random() * 30, random() > 0.5 ? "#ffe6cf" : "#f6cdbd")),
  1,
);

// ── Logo ────────────────────────────────────────────────────────────────────
const blockLetter = (ch, x, y, tilt) =>
  group(
    `translate(${x} ${y}) rotate(${tilt})`,
    rect(-23, -22, 46, 54, 8, "#06152466") +
      rect(-23, -27, 46, 54, 8, "#b58550") +
      rect(-23, -30, 46, 52, 8, "url(#wood)", "#fff3d3", 1.2) +
      text(0, 9, ch, 34, ink),
  );
save(
  "logo",
  500,
  140,
  gradient("wood", ["#fff3d6", "#efce96"]) +
    shape("M150 66L230 10 252 30 268 16 350 66Z", "#dce9f1") +
    shape("M230 10L252 30 268 16 350 66H262Z", "#9db7ca") +
    repeat(9, (i) => blockLetter("LETTERTOP"[i], 42 + i * 52, 92 - (4 - Math.abs(4 - i)) * 7, (i - 4) * 3.2)) +
    star(70, 30, 9) +
    star(430, 38, 7) +
    star(392, 14, 5, cream),
);

// ── Tiles ───────────────────────────────────────────────────────────────────
const finishes = {
  plain: ["#fff9e8", "#eed9ad", "#b58d57"],
  foe: ["#e9f0f6", "#c2d3e2", "#6f8ba6"],
  gold: ["#fff1a8", "#eab83c", "#9c6f14"],
  flame: ["#ffd9b0", "#ef8a52", "#9e3f22"],
  frost: ["#e6fbff", "#93d3ec", "#3b7f9e"],
  heart: ["#ffe0e6", "#ef93a6", "#a23e5a"],
  echo: ["#eee0ff", "#bb99ee", "#664a9e"],
  sharp: ["#e4ffe2", "#9bd79a", "#3e7d4c"],
};
const marks = {
  gold: dot(40, 9, 4, "#fff6c4", "#9c6f14", 1),
  flame: shape("M40 3C46 8 44 14 40 15C35 14 34 9 38 6C38 9 41 9 40 3Z", "#b8321c"),
  frost: line("M40 3V15M35 6L45 12M45 6L35 12", "#1f6587", 1.4),
  heart: shape("M40 15C34 11 33 7 36 5C38 4 40 6 40 7C40 6 42 4 44 5C47 7 46 11 40 15Z", "#b02347"),
  echo: line("M37 6q4 3 0 7M41 4q6 5 0 11", "#4d3284", 1.4),
  sharp: shape("M40 3l5 6 -5 7 -5 -7Z", "#2f6b3d"),
};
for (const [name, [light, dark, edge]] of Object.entries(finishes))
  save(
    "tile_" + name,
    50,
    54,
    gradient("face", [light, dark]) +
      rect(1, 3, 48, 50, 8, edge) +
      rect(1.5, 1, 47, 47, 8, "url(#face)", edge, 0.8) +
      line("M6 5H36", "#ffffffb0", 1.6) +
      line("M4.5 8V32", "#ffffff80", 1.2) +
      (marks[name] ? group("translate(3 0)", marks[name]) : ""),
  );

// ── Opponents ───────────────────────────────────────────────────────────────
const badge = (ring, back, body) =>
  gradient("back", back) +
  dot(50, 50, 48, "url(#back)", ink, 2) +
  `<clipPath id="inside"><circle cx="50" cy="50" r="46"/></clipPath>` +
  `<g clip-path="url(#inside)">` +
  shape("M0 78L22 52 34 64 50 40 68 62 80 50 100 72V100H0Z", "#ffffff22") +
  body +
  "</g>" +
  dot(50, 50, 46, "none", ring, 2.4);
const eyes = (y, gap, r = 4.4, iris = ink) =>
  mirror(dot(gap, y, r, "#fff") + dot(gap - 0.6, y + 0.4, r * 0.68, iris) + dot(gap + 0.6, y - 1, r * 0.24, "#fff"));
const nose = (y, c = ink) => shape(`M-5 ${y}Q0 ${y - 3} 5 ${y}Q2 ${y + 6} 0 ${y + 6}Q-2 ${y + 6} -5 ${y}Z`, c);
const smile = (y) => line(`M-9 ${y}Q-4 ${y + 5} 0 ${y}Q4 ${y + 5} 9 ${y}`, ink, 1.6);
const shoulders = (c, belly) => oval(0, 44, 34, 24, c) + oval(0, 48, 18, 19, belly);
const face = (body) => group("translate(50 52)", body);
const brows = (y) => line(`M-18 ${y - 4}L-7 ${y}M18 ${y - 4}L7 ${y}`, ink, 2.6);

const animals = {
  marmot: badge(gold, ["#8fc0b8", "#3c6d74"], face(
    shoulders("#8a6038", "#e4c496") + mirror(dot(19, -20, 7, "#8a6038") + dot(19, -20, 3.4, "#5b3a22")) +
    oval(0, 0, 27, 25, "#a8794a") + oval(0, 10, 17, 13, "#ecd2a6") + eyes(-5, 11) + nose(4) + smile(13) +
    rect(-4, 15, 8, 8, 1, "#fff", "#8a6038", 0.6) + line("M0 15v8", "#c9b99a", 0.7))),
  hare: badge(gold, ["#b9d3e8", "#54789c"], face(
    shoulders("#c9bfb2", "#fbf6ee") + mirror(oval(11, -30, 7, 22, "#d7cdc0") + oval(11, -30, 3.4, 17, "#eeb4ac")) +
    oval(0, 3, 24, 23, "#e4dbcf") + oval(0, 12, 14, 10, "#fffaf2") + eyes(-2, 10) + nose(7, "#c4707a") + smile(15) +
    mirror(line("M11 12h16M11 15l15 5", "#8c8276", 0.8)))),
  fox: badge(gold, ["#f2c27e", "#9c5a48"], face(
    shoulders("#cf6128", "#fff0da") + mirror(shape("M6 -18L26 -40 28 -6Z", "#e0722f") + shape("M13 -18L23 -30 23 -12Z", "#3a2320")) +
    shape("M-30 -6Q0 -38 30 -6Q24 12 0 27Q-24 12 -30 -6Z", "#e87e34") +
    shape("M-29 0Q-10 -1 0 11Q10 -1 29 0Q18 17 0 27Q-18 17 -29 0Z", "#fff3e0") +
    mirror(shape("M5 -5Q12 -11 19 -6Q12 -2 5 -5Z", "#fdf6d8") + dot(12, -6, 2.6, ink)) + nose(17) + line("M-10 -14l8 3M10 -14l-8 3", "#8e3d14", 2))),
  badger: badge("#e38b91", ["#8a94ad", "#3b3f5e"], face(
    shoulders("#54545f", "#33333c") + mirror(dot(21, -19, 8, "#2c2c34") + dot(21, -19, 4, "#f1ede4")) +
    oval(0, 2, 27, 26, "#f4f0e8") + mirror(shape("M8 -24Q24 -14 25 4Q18 12 10 8Q14 -8 5 -22Z", "#33333d")) +
    eyes(-2, 13, 3.8) + brows(-9) + nose(12) + line("M-8 22Q0 18 8 22", ink, 1.8))),
  ibex: badge("#e38b91", ["#d9c28f", "#75603f"], face(
    mirror(line("M10 -18C18 -42 38 -44 44 -22", "#5c4a33", 9) + line("M13 -27l4 5M22 -36l2 6M33 -37l-2 6", "#a8916b", 2)) +
    shoulders("#8b735a", "#d9c7a6") + mirror(shape("M18 -8L37 -4 22 5Z", "#9d8266")) +
    shape("M-22 -14Q0 -30 22 -14L14 22Q0 32 -14 22Z", "#b49878") + oval(0, 17, 11, 9, "#e6d6b8") +
    eyes(-6, 11, 4, "#5a3b10") + nose(12) + smile(22) + shape("M-6 29L0 47 6 29Z", "#efe6d2") +
    // The mayor wears a chain of office.
    line("M-24 27Q0 52 24 27", gold, 3) + dot(0, 41, 6, gold, ink, 1))),
  raven: badge(gold, ["#b7a6d9", "#493d72"], face(
    shoulders("#25273d", "#33365a") + oval(0, -2, 26, 27, "#2b2d49") +
    shape("M-6 -29l4 -13 5 11 8 -8 -2 14Z", "#2b2d49") + eyes(-7, 11, 5.4, "#101018") +
    shape("M-9 2Q0 -4 9 2L0 28Z", "#3f414f", ink, 1) + line("M-6 7L0 11 6 7", "#6c6f86", 1.2) +
    star(23, 30, 7, "#ffe7a3"))),
  lynx: badge(gold, ["#9fc9c4", "#3a5d70"], face(
    shoulders("#b98b55", "#f0dfc0") + mirror(shape("M8 -18L24 -36 29 -6Z", "#c9955a") + line("M24 -36l3 -10", ink, 3)) +
    oval(0, 0, 27, 24, "#d2a368") + mirror(shape("M18 2L36 16 22 15 28 24 12 17Z", "#f3e3c2")) +
    oval(0, 11, 14, 11, "#fbf0d8") + eyes(-5, 11, 4.6, "#7a5a00") + nose(6, "#9b514c") + smile(15) +
    mirror(dot(17, -12, 1.6, "#7b5230") + dot(22, -5, 1.6, "#7b5230") + line("M9 13l17 -1", "#fff", 0.9)))),
  wolf: badge(gold, ["#a6bcd6", "#344a6e"], face(
    shoulders("#62708a", "#d6dde8") + mirror(shape("M7 -18L24 -40 29 -8Z", "#6d7c98") + shape("M13 -20L22 -31 24 -14Z", "#3b4258")) +
    shape("M-29 -8Q0 -34 29 -8L34 8 22 8 14 22Q0 32 -14 22L-22 8 -34 8Z", "#8391ab") +
    shape("M-18 6Q-6 4 0 -10Q6 4 18 6Q12 24 0 28Q-12 24 -18 6Z", "#eef1f6") +
    eyes(-6, 12, 3.8, "#b47800") + brows(-11) + nose(12) + line("M-8 22Q0 26 8 22", ink, 1.6))),
  eagle: badge(gold, ["#bfe0f5", "#4b7fae"], face(
    shoulders("#5b3d2b", "#7a5238") + shape("M-26 -2Q-24 -32 0 -32Q24 -32 26 -2Q24 18 14 26L7 20 0 30 -7 20 -14 26Q-24 18 -26 -2Z", "#fbf7ef") +
    eyes(-9, 11, 4.4, "#8a5b00") + brows(-14) + shape("M-10 -2Q0 -9 10 -2Q11 14 1 22Q2 12 -3 9Q-9 7 -10 -2Z", "#f0b23c", "#8a5b00", 1))),
  owl: badge("#e38b91", ["#e0b98a", "#6b4a3c"], face(
    shoulders("#7d5a3c", "#d9bb8e") + shape("M-28 -8L-30 -34 -12 -24Q0 -28 12 -24L30 -34 28 -8Q30 22 0 28Q-30 22 -28 -8Z", "#96704c") +
    mirror(dot(12, -4, 13, "#f2dfbb") + dot(12, -4, 7, "#f2a531") + dot(12, -4, 4, ink) + dot(13.5, -6, 1.4, "#fff") + dot(12, -4, 12.5, "none", ink, 2)) +
    line("M-1 -5h2", ink, 2) + shape("M-5 7H5L0 18Z", "#e79b33") +
    // Mortarboard for the professor.
    shape("M-24 -28L0 -40 24 -28 0 -18Z", ink) + line("M18 -30V-12", gold, 2) + dot(18, -11, 3, gold))),
  bear: badge(gold, ["#c9a07e", "#5d3b34"], face(
    shoulders("#6b4329", "#8d5f3e") + mirror(dot(22, -21, 11, "#73492c") + dot(22, -21, 5.5, "#c28e66")) +
    oval(0, 2, 29, 27, "#80522f") + oval(0, 13, 16, 13, "#d9ad80") + eyes(-5, 12, 3.6) + brows(-10) + nose(6) +
    line("M0 12v5M-8 20Q0 16 8 20", ink, 1.6))),
  yeti: badge("#e8fbff", ["#6fb6d8", "#173a63"], face(
    mirror(shape("M12 -24Q24 -46 38 -42Q28 -34 28 -14Z", "#3f6d92")) +
    shoulders("#e9f6fb", "#c9e6f2") +
    shape("M0 -34L9 -28 18 -31 21 -22 31 -20 27 -10 36 -2 28 5 33 16 22 17 22 28 10 25 0 33 -10 25 -22 28 -22 17 -33 16 -28 5 -36 -2 -27 -10 -31 -20 -21 -22 -18 -31 -9 -28Z", "#f7fcff") +
    oval(0, 2, 19, 19, "#8cc4dd") + eyes(-4, 9, 4, "#0a2a66") + brows(-9) + shape("M-9 11Q0 7 9 11L6 19 3 14 0 19 -3 14 -6 19Z", "#12324f") +
    shape("M-14 -30L-10 -46 -4 -36 0 -50 4 -36 10 -46 14 -30Z", "#bfefff", "#3b7f9e", 1.5))),
};
for (const [name, body] of Object.entries(animals)) save("foe_" + name, 100, 100, body);

// ── Charms, supplies and map places ─────────────────────────────────────────
const label = (t, size, c = cream, y = 0) => text(25, 25 + size * 0.36 + y, t, size, c);
const emblem = {
  breath: line("M10 18H30Q38 18 36 12Q32 9 30 13M8 26H38Q45 27 42 33Q38 36 35 32M12 34H24Q29 35 27 39", cream, 3),
  jab: shape("M28 7L13 28H23L19 43 37 20H26Z", "#ffe07a", ink, 1.4),
  singer: oval(18, 35, 7, 5.5, cream) + line("M24 34V11Q30 17 38 18", cream, 3),
  rock: shape("M8 38L14 20 25 12 38 19 43 38Z", "#b9c4d0", ink, 1.6) + line("M25 12L22 26 30 30 28 38", ink, 1.6),
  rare: shape("M25 7L40 19 25 43 10 19Z", "#7fe0f0", ink, 1.6) + line("M10 19H40M18 19L25 43 32 19 25 7Z", ink, 1.2),
  twins: dot(18, 25, 10, "#ffd4a0", ink, 1.6) + dot(32, 25, 10, "#ffd4a0", ink, 1.6) + dot(15, 23, 1.6, ink) + dot(21, 23, 1.6, ink) + dot(29, 23, 1.6, ink) + dot(35, 23, 1.6, ink) + line("M14 29q4 4 8 0M28 29q4 4 8 0", ink, 1.4),
  mirror: shape("M6 30L18 12 25 22 32 12 44 30Z", cream) + shape("M8 33L18 44 25 37 32 44 42 33Z", "#7fc4ef") + line("M6 31H44", ink, 2),
  echo: line("M14 18q8 7 0 14M22 13q14 12 0 24M31 8q20 17 0 34", cream, 3) + dot(9, 25, 3.5, cream),
  crampons: shape("M9 14H41L38 26H12Z", "#c9d4df", ink, 1.4) + shape("M13 26L16 40 20 26ZM22 26L25 42 29 26ZM31 26L35 40 38 26Z", "#eef3f8", ink, 1),
  plumb: line("M25 6V28", cream, 1.8) + shape("M25 45L15 31 25 25 35 31Z", "#d9a45a", ink, 1.4),
  level: rect(6, 18, 38, 15, 4, "#d9a45a", ink, 1.4) + oval(25, 25.5, 9, 4.5, "#c8f5a8") + dot(25, 25.5, 2.6, "#fff"),
  cross: rect(20, 7, 10, 36, 2, cream, ink, 1.4) + rect(7, 20, 36, 10, 2, cream, ink, 1.4) + rect(20, 20, 10, 10, 0, "#f0b75f"),
  avalanche: shape("M6 42L24 10 44 42Z", "#9db7ca") + dot(28, 30, 7, "#fff") + dot(20, 38, 5, "#fff") + dot(35, 39, 6, "#fff"),
  digraph: shape("M10 16L22 8 38 13 43 28 32 43 15 40 7 28Z", "#bfefff", "#3b7f9e", 1.6) + line("M22 8L26 24 15 40M26 24L43 28", "#3b7f9e", 1.6),
  plural: group("translate(25 25)", repeat(4, (i) => group("rotate(" + i * 90 + ")", shape("M0 0L3 -19 15 -11Z", i % 2 ? "#ef9a6a" : cream, ink, 1))) + dot(0, 0, 3.5, ink)),
  even: rect(8, 14, 15, 22, 3, cream, ink, 1.4) + rect(27, 14, 15, 22, 3, cream, ink, 1.4) + line("M12 42H38", cream, 2.4),
  purse: shape("M18 16L14 8H36L32 16C46 24 45 43 25 43S4 24 18 16Z", "#c98b52", ink, 1.6) + line("M18 16H32", gold, 3) + label("€", 16, cream, 6),
  summit: shape("M5 42L25 8 45 42Z", "#7f9dba", ink, 1.4) + shape("M25 8L17 22 22 20 26 25 30 19 33 22Z", "#fff") + star(38, 12, 8),
  pack: rect(11, 13, 28, 30, 9, "#d9764e", ink, 1.6) + rect(16, 27, 18, 12, 4, "#b5593a", ink, 1.2) + line("M18 13q7 -12 14 0", cream, 2.6),
  wool: shape("M10 34C8 8 42 8 40 34Z", "#d9575f", ink, 1.4) + rect(8, 31, 34, 10, 4, cream, ink, 1.4) + dot(25, 11, 6, cream, ink, 1.2),
  thermos: rect(16, 14, 18, 29, 5, "#5aa7a0", ink, 1.6) + rect(18, 7, 14, 8, 2, "#c9d4df", ink, 1.4) + rect(16, 24, 18, 8, 0, gold),
  phoenix: shape("M12 42C14 20 26 8 41 7C38 12 40 14 34 17C39 18 36 23 30 24C33 27 27 32 21 31Z", "#f08a4b", "#9e3f22", 1.4) + line("M10 45Q20 28 34 13", gold, 2),
  compass: dot(25, 25, 18, cream, ink, 2) + shape("M25 9L30 25H20Z", "#d9575f") + shape("M25 41L20 25H30Z", "#47627e") + dot(25, 25, 2.6, gold),
  map: shape("M7 12L19 8 31 13 43 9V38L31 42 19 37 7 41Z", "#f2d592", "#9c6f14", 1.6) + line("M19 8V37M31 13V42", "#9c6f14", 1) + line("M11 32q8 -14 16 -6t11 -10", "#d9575f", 2),
  unknown: label("?", 26, "#6f8799"),
  insight: dot(25, 20, 12, "#ffe58a", ink, 1.6) + rect(20, 31, 10, 9, 2, "#c9d4df", ink, 1.4) + line("M25 2v4M8 20h4M38 20h4M13 8l3 3M37 8l-3 3", gold, 2),
  cocoa: rect(11, 20, 24, 22, 5, "#d9575f", ink, 1.6) + line("M35 25q10 1 8 7t-8 6", "#d9575f", 3.5) + oval(23, 22, 11, 3.5, "#6b3f28") + line("M18 6q-5 6 0 11M28 6q-5 6 0 11", cream, 2),
  gust: line("M6 17H28Q37 17 35 10Q31 7 28 11M6 25H38Q47 26 43 34Q38 37 36 32M6 34H22Q29 35 26 41", "#bfefff", 3.4),
  snowflake: line("M25 6V44M9 15.5L41 34.5M41 15.5L9 34.5M20 8l5 5 5 -5M20 42l5 -5 5 5", "#e8fbff", 2.8),
  spark: star(23, 27, 19, "#ffd45e") + star(39, 12, 8, cream),
  rope: line("M25 25m-6 0a6 6 0 1 0 12 0a12 12 0 1 0 -22 2a17 17 0 1 0 33 -6M37 33q6 4 5 12", "#e0b16d", 4),
};
const tones = { common: ["#3b6a86", "#1a3553"], rare: ["#8a6a2e", "#43300f"], supply: ["#5b4a8c", "#2c2150"] };
const rareIds = ["mirror", "pack", "phoenix", "map", "purse", "summit"];
const supplyIds = ["insight", "cocoa", "gust", "snowflake", "spark", "rope"];
for (const [name, art] of Object.entries(emblem)) {
  if (supplyIds.includes(name))
    save("supply_" + name, 50, 50, gradient("t", tones.supply) + dot(25, 25, 24, "url(#t)", "#c4b0f0", 1.4) + group("translate(3 3) scale(.88)", art));
  else
    save(
      "charm_" + name,
      50,
      50,
      gradient("t", rareIds.includes(name) ? tones.rare : tones.common) +
        rect(1, 1, 48, 48, 11, "url(#t)", rareIds.includes(name) ? gold : "#8fb4ce", 1.6) +
        art,
    );
}
const place = (colors, ring, art) =>
  gradient("p", colors) + dot(25, 25, 23.5, "url(#p)", ring, 2) + art;
const sword = shape("M11 9L15 8 35 30 31 34 10 13Z", "#e8eef5", ink, 1.2) + line("M27 39L40 27M33 33L41 41", gold, 4);
const swords = sword + group("translate(50 0) scale(-1 1)", sword);
const places = {
  duel: place(["#3f6f8e", "#1d3a58"], cream, swords),
  elite: place(["#a94452", "#5c1f30"], gold, swords + star(25, 10, 7)),
  camp: place(["#8a5a34", "#40261a"], gold, shape("M25 9C35 20 36 30 25 35C14 31 16 21 22 17C22 23 27 23 25 9Z", "#ffb03a") + shape("M25 22C30 27 29 33 25 34C21 32 21 28 25 22Z", "#fff1a8") + line("M12 40L38 35M12 35L38 40", "#d9a45a", 3.6)),
  shop: place(["#3f7d5e", "#1c3f33"], cream, rect(11, 24, 28, 17, 2, "#f2d592", ink, 1.4) + shape("M8 25L13 11H37L42 25Q36 30 31 25Q25 30 19 25Q14 30 8 25Z", "#d9575f", ink, 1.4) + rect(21, 30, 8, 11, 1, "#6b3f28")),
  event: place(["#6a55a0", "#2f2458"], cream, text(25, 35, "?", 29, "#ffe9a8")),
};
for (const [name, art] of Object.entries(places)) save("node_" + name, 50, 50, art);
save("coin", 22, 22, dot(11, 11, 10, "#f2c14e", "#8a5a10", 1.4) + dot(11, 11, 6.4, "none", "#fff1b8", 1.2) + star(11, 11, 4.4, "#fff6cf"));

// The launcher icon, in the same enamel frame as the card games.
fs.mkdirSync(path.join(__dirname, "../desktop/icons/lettertop"), { recursive: true });
save(
  "icon",
  100,
  100,
  gradient("tile", ["#32647a", "#10213b"]) +
    rect(2, 2, 96, 96, 22, "url(#tile)", ink, 2) +
    rect(7, 7, 86, 86, 18, "none", gold, 1.4) +
    shape("M12 76L50 18 88 76Z", "#9db7ca") +
    shape("M50 18L37 38 45 35 51 43 58 34 63 38Z", "#fff") +
    group("translate(50 63) rotate(-6)", rect(-21, -20, 42, 46, 8, "#b58550") + rect(-21, -23, 42, 44, 8, "#ffefcd") + text(0, 10, "L", 32, ink)) +
    star(78, 22, 8),
  10.24,
  path.join(__dirname, "../desktop/icons/lettertop/icon.png"),
);
Promise.all(tasks).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
