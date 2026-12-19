// Vector originals for the desktop deck. Render with sharp 0.35 and DejaVu fonts.
const sharp = require("sharp");
const path = require("node:path");
const out = path.join(__dirname, "../desktop/art");
let seed = 937;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const ink = "#12273c",
  red = "#c43a48",
  gold = "#f4ca83",
  cream = "#fff8e6",
  sea = "#308a91";
const rect = (x, y, w, h, r, fill, stroke = "none", sw = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const shape = (d, c, stroke = "none", sw = 1) =>
  `<path d="${d}" fill="${c}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>`;
const group = (t, s) => `<g transform="${t}">${s}</g>`;
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const star = (x, y, r, c = gold) =>
  group(
    `translate(${x} ${y}) scale(${r})`,
    shape("M0 -1L.19 -.19 1 0 .19 .19 0 1 -.19 .19 -1 0 -.19 -.19Z", c),
  );
const gradient = (id, colors) =>
  `<linearGradient id="${id}" x2="0" y2="1">${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient>`;
const text = (x, y, t, size, c, serif = false) =>
  `<text x="${x}" y="${y}" font-family="DejaVu ${serif ? "Serif" : "Sans"}" font-size="${size}" font-weight="bold" text-anchor="middle" fill="${c}">${t}</text>`;
const tasks = [];
function save(name, w, h, body, scale = 3) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
  tasks.push(
    sharp(Buffer.from(svg))
      .png({ palette: true, colours: 256, dither: 0 })
      .toFile(path.join(out, name + ".png")),
  );
}
const peak =
  shape("M0 23L13 5 17 10 23 0 40 23Z", gold) +
  shape("M6 20L13 10 16 15 13 14 10 20ZM16 20L23 5 34 20 24 11 26 17 22 14Z", ink);
save(
  "mark",
  46,
  42,
  group("translate(3 12)", peak) + star(14, 9, 6) + shape("M3 38H43", "none", gold, 1),
);
const tree = shape(
  "M0 -100L-7 -74 -3 -76 -11 -56 -6 -59 -16 -35 -10 -38 -22 -12 -3 -16 -2 0 2 0 3 -16 21 -12 10 -38 16 -35 6 -59 11 -56 3 -76 7 -74Z",
  "currentColor",
);
function forest(y, depth, count, color) {
  return (
    `<g color="${color}">` +
    repeat(count, (i) => {
      const x = (i * 905) / count;
      const h = depth * (0.25 + 0.75 * random()) * (0.35 + (1.4 * Math.abs(x - 450)) / 450);
      return group(`translate(${x} ${y + Math.sin(x * 0.027) * 7}) scale(${h / 100})`, tree);
    }) +
    "</g>"
  );
}
let sky =
  gradient("sky", ["#101d35", "#183655", "#245670", "#497e88", "#edab83"]) +
  rect(0, 0, 900, 700, 0, "url(#sky)");
sky += repeat(355, (i) => {
  const x = random() * 900,
    y = random() * 565;
  return i % 19
    ? dot(x, y, 0.2 + random() * 0.65, "#a3bcc8")
    : star(x, y, 1 + random() * 3, "#ffe5aa");
});
sky +=
  `<radialGradient id="glow"><stop stop-color="#ffce8b" stop-opacity=".46"/><stop offset="1" stop-color="#ffce8b" stop-opacity="0"/></radialGradient>` +
  dot(810, 455, 140, "url(#glow)") +
  dot(810, 455, 32, "#ffdf9a");
for (let i = 0; i < 36; i++) {
  const x = random() * 900,
    y = 450 + random() * 90;
  sky += shape(`M${x} ${y}l${random() * 96} 0`, "none", "#f5d0ac", 0.55);
}
function range(y, height, base, shade, snow) {
  let x = -110;
  while (x < 900) {
    const w = 70 + random() * 112,
      px = x + w * 0.6,
      py = y - height * (0.5 + random() * 0.5) + 60 * (1 - Math.abs(x - 450) / 450);
    const points = [
      [x - w * 0.25, y + 70],
      [x, py + 58],
      [px - 20, py + 13],
      [px - 14, py + 15],
      [px, py],
      [px + w * 0.22, py + 30],
      [px + w * 0.28, py + 27],
      [px + w, y + 70],
    ];
    sky += shape("M" + points.join("L") + "Z", base);
    sky += shape(
      `M${px} ${py}l-9 37 17 -8 -29 53 24 -13 -17 42 46 62 110 0L${points.slice(5).reverse().join("L")}Z`,
      shade,
    );
    sky += shape(
      `M${px - 41} ${py + 25}l21 -12 6 2 14 -15 21 29 -21 -20 -10 14 2 -7 -12 7 3 -5Z`,
      snow,
    );
    x += w * 0.86;
  }
  sky += rect(0, y + 42, 900, 160, 0, base);
}
range(550, 96, "#537d8b", "#42667b", "#b1c9c1");
range(610, 133, "#2c536d", "#1e405e", "#71909e");
sky += shape(
  "M0 475L46 507 94 521 174 576 265 596 387 633 560 635 746 581 823 560 900 512V700H0Z",
  "#18384e",
);
sky += forest(660, 114, 245, "#15354b") + rect(0, 647, 900, 60, 0, "#15354b");
sky += forest(700, 107, 196, "#0a2035") + rect(0, 675, 900, 30, 0, "#0a2035");
sky += forest(725, 180, 69, "#081b2e");
save("sky", 900, 700, sky, 2);
const blank = rect(1, 2, 78, 107, 7, "#0b1f33", "#608096", 1);
save("slot", 80, 110, blank);
const paper =
  gradient("paper", ["#fffef6", "#fff9ec", "#f5ebd7"]) +
  rect(1, 2, 78, 107, 7, "url(#paper)", "#e6dccb", 1);
let back = paper + rect(4, 5, 72, 101, 5, "#163555") + rect(6, 7, 68, 97, 4, "none", gold, 0.8);
back += repeat(15, (i) => shape(`M9 ${10 + i * 6.4}h62`, "none", "#254c69", 0.7));
back += shape("M40 11L71 55 40 100 9 55Z", "#0e2943", gold, 1);
back += shape("M40 17L66 55 40 94 14 55Z", "#246573", gold, 0.65);
back += dot(40, 47, 14, "#ee9767") + dot(40, 47, 11, "#ffda88");
back +=
  shape("M13 55L27 43 32 48 42 34 66 55 40 93Z", ink) +
  shape("M18 54L27 43 33 49 42 34 60 51 44 41 47 48 41 43 32 54 28 48Z", cream);
back += repeat(7, (i) =>
  shape(`M${20 + 2.6 * i} ${61 + i * 3}h${40 - 5.2 * i}`, "none", i % 2 ? sea : gold, 0.8),
);
back +=
  star(40, 27, 4) +
  star(40, 84, 5) +
  [12, 68].map((x) => [14, 97].map((y) => star(x, y, 4)).join("")).join("");
back += shape(
  "M16 12H31L10 42V20M64 12H49L70 42V20M16 99H31L10 69V91M64 99H49L70 69V91",
  "none",
  gold,
  0.7,
);
save("back", 80, 110, back);
const suits = {
  S: "M0 -10C-3 -6 -10 -3 -9 2Q-8 9 -1 5L-4 10H4L1 5Q8 9 9 2C10 -3 3 -6 0 -10Z",
  H: "M0 10C-1 7 -10 1 -10 -4C-10 -10 -3 -12 0 -6C3 -12 10 -10 10 -4C10 1 1 7 0 10Z",
  D: "M0 -11L8 0 0 11 -8 0Z",
  C: "M0 -10C-5 -10 -6 -5 -3 -2C-12 -5 -12 11 -1 5L-4 10H4L1 5C12 11 12 -5 3 -2C6 -5 5 -10 0 -10Z",
};
const pip = (s, x, y, scale, c) =>
  group(`translate(${x} ${y}) scale(${scale})`, shape(suits[s], c));
const mirror = (body) => body + group("scale(-1 1)", body);
function portrait(rank, c) {
  const fox = rank === "J",
    owl = rank === "Q";
  let b = dot(0, 0, 29, gold) + dot(0, 0, 26, ink);
  b += repeat(24, (i) =>
    group("rotate(" + i * 15 + ")", shape("M0 -18V-26", "none", "#486071", 0.8)),
  );
  b += mirror(
    shape("M0 4L-11 7 -23 20 -10 30 0 33Z", c) +
      shape("M-12 8L0 29V19Z", gold) +
      shape("M-19 20L-8 28 -12 19Z", sea),
  );
  if (fox)
    b += mirror(
      shape("M0 -11L-6 -9 -20 -21 -16 -2 -22 5 0 19Z", "#e26b38") +
        shape("M-17 -15L-10 -7 -15 -3Z", ink) +
        shape("M-21 5L-11 1 -5 3 0 15V20Z", cream) +
        shape("M-13 -2L-5 0 -5 3 -10 2Z", ink) +
        shape("M0 -6L-3 10H0Z", gold),
    );
  else if (owl)
    b += mirror(
      shape("M0 -11L-22 -15 -18 4 -11 14 0 20Z", "#42868a") +
        shape("M0 -4L-18 -9 -15 7 0 17Z", cream) +
        dot(-8, 1, 7, ink) +
        dot(-8, 1, 4.7, gold) +
        dot(-8, 1, 2.9, ink) +
        dot(-7, 0, 1, cream) +
        shape("M0 0L-4 4 0 11Z", "#dd7739"),
    );
  else
    b += mirror(
      dot(-16, -11, 6, "#ad603e") +
        dot(-16, -11, 3, ink) +
        shape("M0 -15L-15 -12 -20 5 -12 15 0 21Z", "#b66744") +
        shape("M0 -10L-11 -7 -15 4 -6 9 0 10Z", "#d58b57") +
        dot(-9, 0, 2.5, ink) +
        shape("M0 0L-8 8 -6 15 0 17Z", cream),
    );
  if (!owl) b += shape("M-5 9Q0 7 5 9L0 14Z", ink);
  b +=
    shape("M-12 -12L-16 -23 -6 -18 0 -28 6 -18 16 -23 12 -12Z", gold, ink, 1) +
    rect(-12, -14, 24, 3, 1, gold, ink, 0.8) +
    star(0, -18, 4, c) +
    star(0, 27, 4, cream);
  return group("translate(40 54)", b);
}
for (const s of Object.keys(suits)) {
  const c = "HD".includes(s) ? red : ink;
  save("slot" + s, 80, 110, blank + pip(s, 40, 55, 1.4, "#527187"));
  for (const rank of ["A", 2, 3, 4, 5, 6, 7, 8, 9, 10, "J", "Q", "K"]) {
    const corner =
      text(rank === 10 ? 15 : 11, 18, rank, 16, c) + pip(s, rank === 10 ? 33 : 24, 12.4, 0.61, c);
    let b = paper + corner + group("rotate(180 40 55)", corner);
    if (rank === "A")
      b += star(40, 55, 30, gold) + dot(40, 55, 22, cream) + pip(s, 40, 55, 1.85, c);
    else if (typeof rank === "string") b += portrait(rank, c);
    else {
      const rows =
        rank < 4 ? [34, 76] : rank < 6 ? [31, 79] : rank < 9 ? [30, 55, 80] : [28, 46, 64, 82];
      for (const y of rows)
        for (const x of rank < 4 ? [40] : [23, 57])
          b += pip(s, x, y, (y > 55 ? -1 : 1) * (rank < 4 ? 0.98 : 0.78), c);
      if ([3, 5, 9].includes(rank)) b += pip(s, 40, 55, 0.8, c);
      if ([7, 8, 10].includes(rank)) b += pip(s, 40, rank === 10 ? 37 : 42, 0.77, c);
      if ([8, 10].includes(rank)) b += pip(s, 40, rank === 10 ? 73 : 68, -0.77, c);
    }
    save(rank + s, 80, 110, b);
  }
}
for (const [title, w] of Object.entries({
  Klondike: 141,
  FreeCell: 135,
  Spider: 110,
  Hearts: 115,
  TriPeaks: 140,
  Pyramid: 140,
})) {
  save(
    title,
    150,
    40,
    group(`translate(${(w - 150) / 2} 0)`, text(75, 29, title, 26, cream, true)),
  );
}
save("undo", 20, 20, shape("M8 3L2 9 8 15M3 9H12Q18 9 18 17", "none", cream, 1.8));
save(
  "hint",
  20,
  20,
  shape("M8 15C8 12 4 12 4 8A6 6 0 1 1 16 8C16 12 12 12 12 15ZM8 18H12", "none", cream, 1.6),
);
save(
  "deal",
  20,
  20,
  shape("M2 5L9 2 10 5M3 8L5 17 7 17", "none", ink, 1.7) +
    group("rotate(12 13 11)", rect(8, 4, 9, 14, 1.5, "none", ink, 1.7) + star(12.5, 11, 3, ink)),
);
save("free", 80, 110, blank + star(40, 55, 10, "#608599"));
save("empty", 80, 110, blank + shape("M31 55H49M40 46V64", "none", "#638396", 1.6));
save("waste", 80, 110, blank + shape("M31 55H49M42 48L49 55 42 62", "none", "#638396", 1.7));
save(
  "shadow",
  88,
  118,
  repeat(5, (i) => rect(1 + i, 3 + i, 86 - 2 * i, 114 - 2 * i, 10 - i, "#06152424")),
);
save("active", 86, 116, rect(1, 1, 84, 114, 10, "#ffc967", cream, 1.5));
save("primary", 118, 36, rect(1, 1, 116, 34, 8, gold, "#ffe7b0", 1));
save("secondary", 86, 36, rect(1, 1, 84, 34, 8, "#233e59", "#46637a", 1));
save("count", 33, 20, rect(1, 1, 31, 18, 9, ink, gold, 1));
// Each launcher uses the same enamel frame and a different silhouette.
const emblems = {
  klondike: group("translate(10 34) scale(2)", peak) + star(32, 26, 10),
  freecell: pip("C", 50, 51, 3.55, cream) + star(50, 53, 10, sea),
  hearts: pip("H", 50, 53, 3.45, "#ec6570") + star(35, 40, 9, cream),
  spider: pip("S", 50, 50, 3.6, cream) + star(50, 50, 13, ink),
  tripeaks:
    shape("M9 73L31 28 40 45 50 21 61 47 71 30 92 73Z", cream) +
    shape("M21 72L31 49 36 61 29 72ZM40 72L50 44 61 72 51 60ZM65 72L71 53 81 72Z", sea),
  pyramid:
    shape("M50 17L13 78H87Z", gold) +
    shape("M50 17L56 78H87Z", "#df7949") +
    star(75, 29, 10, cream),
};
for (const [name, emblem] of Object.entries(emblems)) {
  const tile =
    gradient("tile", ["#32647a", "#10213b"]) +
    rect(2, 2, 96, 96, 22, "url(#tile)", ink, 2) +
    rect(7, 7, 86, 86, 18, "none", gold, 1.4) +
    emblem;
  save("../icons/" + name + "/icon", 100, 100, tile, 10.24);
}
Promise.all(tasks).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
