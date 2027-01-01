// A framed vignette for every place you stop at.
const k = require("./kit.cjs");
const l = require("./landscape.cjs");
const { reseed, random, between, light, dark, linear, radial, volume, rect, circle, oval, shape, line, group, repeat, glow, soft, clip, roundedPath, star, text, save } = k;

const W = 360,
  H = 180;
const INK = "#1c1a2e";
const edge = (c) => ({ stroke: dark(c, 0.6), strokeWidth: 1.6 });
const solid = (d, c) => shape(d, volume(c), edge(c));
const disc = (x, y, r, c) => circle(x, y, r, volume(c), edge(c));
const block = (x, y, w, h, r, c) => rect(x, y, w, h, r, volume(c), edge(c));

const sky = (colors) => rect(0, 0, W, H, 0, linear(colors));
const ground = (y, color) => shape(`M0 ${y}Q90 ${y - 14} 180 ${y - 2}T360 ${y - 6}V180H0Z`, linear([light(color, 0.2), color, dark(color, 0.3)]));
const snowfall = (n) => repeat(n, () => circle(random() * W, random() * H, between(0.5, 1.8), "#fff", { opacity: between(0.3, 0.9) }));
const fire = (x, y, s) =>
  group(
    `translate(${x} ${y}) scale(${s})`,
    glow(0, -12, 60, "#ffa840", 0.75) + oval(0, 6, 30, 6, "#00000055") +
      line("M-22 4L20 -4M-20 -4L22 4", "#4a2c18", 8) + line("M-22 4L20 -4M-20 -4L22 4", "#9a6636", 4.5) +
      solid("M0 -44C20 -26 22 -4 0 2C-22 -4 -16 -22 -6 -28C-6 -14 6 -16 0 -44Z", "#ff8a24") +
      shape("M0 -26C11 -16 10 -2 0 0C-9 -2 -9 -12 0 -26Z", linear(["#fff7b8", "#ffc93c"])) +
      star(-16, -38, 3, "#ffd45e") + star(14, -50, 2.4, "#ffd45e") + star(4, -62, 1.8, "#ffd45e"),
  );
const lantern = (x, y) => glow(x, y, 26, "#ffc764", 0.75) + line(`M${x} ${y - 16}v8`, INK, 1.5) + block(x - 6, y - 9, 12, 16, 3, "#f4b64a") + rect(x - 8, y - 11, 16, 4, 2, "#3a2a22") + rect(x - 8, y + 6, 16, 4, 2, "#3a2a22");

/** A small seated climber or elder, drawn around their feet. */
function person(x, y, s, { coat, hat, beard, skin = "#eab88e", arm }) {
  let b = oval(0, 1, 30, 6, "#00000044");
  b += solid("M-24 0Q-26 -38 -10 -46H10Q26 -38 24 0Q12 5 0 2Q-12 5 -24 0Z", coat);
  b += disc(0, -57, 15, skin);
  b += circle(-5, -59, 1.8, INK) + circle(6, -59, 1.8, INK);
  if (beard) b += solid("M-14 -55Q-12 -28 0 -24Q12 -28 14 -55Q6 -46 0 -50Q-6 -46 -14 -55Z", beard) + line("M-7 -50q7 5 14 0", dark(beard, 0.3), 1.4);
  else b += line("M-5 -50q6 5 11 0", INK, 1.5) + circle(-9, -53, 3, "#e8647a", { opacity: 0.45 }) + circle(10, -53, 3, "#e8647a", { opacity: 0.45 });
  b += solid("M-17 -62Q-15 -84 2 -82Q17 -80 17 -62Q0 -70 -17 -62Z", hat) + line("M-16 -63Q0 -71 16 -63", light(hat, 0.5), 3.4) + disc(2, -83, 4.5, light(hat, 0.5));
  if (arm) b += solid("M12 -36Q30 -34 36 -22L28 -17Q22 -26 10 -26Z", coat) + disc(34, -19, 5, skin);
  return group(`translate(${x} ${y}) scale(${s})`, b);
}

function goat(x, y, s) {
  let b = oval(0, 2, 40, 7, "#00000044");
  b += solid("M-30 -4Q-34 -42 -8 -44H14Q32 -40 30 -4Q16 2 0 -1Q-16 2 -30 -4Z", "#d8c7a8");
  b += line("M-18 -4v8M-6 -2v8M10 -2v8M22 -4v8", "#5a4634", 4);
  b += line("M-2 -74C-14 -100 -34 -92 -34 -76M14 -74C24 -100 46 -92 46 -76", "#6d5a45", 8) + line("M-10 -86l3 7M-22 -90l0 8M24 -86l-2 7M36 -90l-1 8", "#a8916b", 1.6);
  b += solid("M-14 -66L-36 -60L-18 -52Z", "#c9b493") + solid("M26 -66L48 -60L30 -52Z", "#c9b493");
  b += solid("M-14 -68Q6 -88 26 -68L22 -40Q6 -24 -10 -40Z", "#e4d4b4");
  b += oval(6, -41, 12, 10, volume("#f4e9d2")) + circle(-2, -60, 2.6, INK) + circle(14, -60, 2.6, INK) + circle(-2.8, -61, 0.8, "#fff") + circle(13.2, -61, 0.8, "#fff");
  b += line("M0 -40q6 5 12 0", INK, 1.6) + circle(3, -46, 1.4, "#5a4034") + circle(9, -46, 1.4, "#5a4034") + solid("M0 -31L6 -12 12 -31Z", "#f4ecdc");
  return group(`translate(${x} ${y}) scale(${s})`, b);
}

const basket = (x, y, s) =>
  group(
    `translate(${x} ${y}) scale(${s})`,
    disc(-14, -28, 10, "#d94f5c") + disc(4, -32, 11, "#f4c24a") + block(8, -40, 16, 20, 4, "#5aa7a0") + disc(20, -24, 8, "#8a6ac0") +
      solid("M-30 -24H30L22 6H-22Z", "#b9813f") + line("M-26 -16H26M-23 -6H23M-14 -23V5M0 -23V5M14 -23V5", "#6a4420", 1.6) + line("M-28 -24Q0 -62 28 -24", "#8a5a28", 4),
  );

const scenes = {
  shop: () => {
    reseed(3);
    let b = sky(["#1c2f5c", "#4a6a96", "#e0a890"]) + l.mountain(60, 160, 200, 110, "#52709c") + l.mountain(310, 165, 190, 130, "#46628e") + l.forest(360, 156, 16, 44, "#24456a", { snow: "#b9cfe6", wave: 6 }) + ground(150, "#d6e4f2");
    // The stall with its striped awning.
    b += block(98, 88, 164, 64, 4, "#7a4f33") + repeat(5, (i) => line(`M${104 + i * 38} 92V150`, "#4e3020", 1.4));
    b += line("M102 92V38M258 92V38", "#5a3a26", 7);
    b += goat(180, 120, 0.82);
    b += block(90, 112, 180, 14, 4, "#a8743f");
    b += repeat(6, (i) => {
      const x = 88 + i * 31;
      return shape(`M${x + 8} 20H${x + 32}L${x + 31} 48Q${x + 15.5} 64 ${x} 48Z`, volume(i % 2 ? "#fff0d8" : "#d9505c"), edge(i % 2 ? "#d9c7a6" : "#d9505c"));
    });
    b += basket(122, 112, 0.62) + group("translate(228 106)", disc(-12, 0, 8, "#8a6ac0") + block(0, -14, 12, 20, 3, "#d06c42") + disc(20, 0, 7, "#f4c24a"));
    b += lantern(100, 62) + lantern(262, 62);
    b += block(40, 118, 38, 34, 4, "#8a5a38") + line("M40 130H78M59 118V152", "#4e3020", 1.6) + disc(300, 140, 17, "#c98b52") + line("M288 128q12 -10 24 0", "#ffd87a", 3);
    return b + snowfall(45);
  },
  camp: () => {
    reseed(9);
    let b = sky(["#080f2a", "#162a56", "#3a5584"]) + l.stars(360, 110, 90) + l.moon(306, 34, 15) + l.mountain(80, 160, 220, 118, "#27406a") + l.mountain(280, 170, 240, 100, "#213658") + l.forest(360, 150, 18, 56, "#12284a", { snow: "#6f89ae", wave: 8 }) + ground(148, "#8fa9c8");
    // Tent, lit from within.
    b += oval(102, 152, 66, 9, "#00000044") + solid("M40 150L98 66 162 150Z", "#c9674a") + shape("M98 66L162 150H118Z", "#8c3e34") + glow(94, 130, 40, "#ffd27a", 0.8) + shape("M98 96L74 150H116Z", linear(["#ffe4a0", "#d9803a"])) + line("M98 66V52", "#4a2c18", 3) + shape("M99 52l18 5 -18 6Z", "#f4c24a");
    b += fire(232, 154, 1);
    b += line("M204 158L196 132M262 158L270 132M196 132H270", "#3a281c", 3.4) + block(218, 132, 22, 16, 7, "#4a5266") + line("M219 134q11 -12 20 0", "#2a3040", 2) + line("M224 124q-6 -8 0 -15M234 124q6 -8 0 -15", "#fff", 2, { opacity: 0.45 });
    b += block(292, 144, 44, 12, 6, "#8a5a38") + disc(294, 150, 6, "#d9a86a");
    return b + snowfall(30);
  },
  puzzler: () => {
    reseed(12);
    let b = sky(["#141c46", "#3a3a72", "#9a6a86"]) + l.stars(360, 90, 50) + l.mountain(90, 170, 230, 120, "#3c4676") + l.mountain(300, 175, 220, 140, "#333d6a") + l.forest(360, 158, 14, 60, "#1a2a50", { snow: "#8d9cc4" }) + ground(148, "#b4c4e0");
    b += person(138, 158, 1.35, { coat: "#6a4c9a", hat: "#b8404c", beard: "#e8e8f0", arm: true }) + fire(232, 158, 0.9);
    const tile = (x, y, ch, tilt) => group(`translate(${x} ${y}) rotate(${tilt})`, block(-11, -11, 22, 24, 4, "#f4dfae") + text(0, 6, ch, 15, INK));
    b += tile(62, 148, "Q", -14) + tile(88, 156, "E", 8) + tile(288, 150, "Z", 12) + tile(312, 160, "A", -6) + star(196, 118, 7, "#fff1c0") + line("M186 138l18 -14", "#c9d4df", 3.4);
    return b + snowfall(35);
  },
  well: () => {
    reseed(14);
    let b = sky(["#123050", "#2f6a7c", "#a8c8a8"]) + l.mountain(70, 170, 210, 130, "#3f6c80") + l.mountain(310, 170, 220, 120, "#356074") + l.forest(360, 150, 14, 66, "#1c4650", { snow: "#b4d4cc" }) + ground(150, "#d4e8e4");
    b += glow(180, 112, 80, "#7ff0e0", 0.7) + oval(180, 160, 70, 9, "#00000044");
    b += solid("M126 112H234L228 156Q180 170 132 156Z", "#8a95aa") + line("M130 128H230M132 143H228M150 113V127M182 113V127M214 113V127M136 129V142M166 129V142M198 129V142M152 144V158M184 144V160M212 144V156", "#4c566c", 1.6);
    b += oval(180, 112, 56, 15, volume("#a8b3c8"), edge("#8a95aa")) + oval(180, 113, 44, 10, radial([["#e8fffa"], ["#3fd0c4"], ["#0f5c6a"]]));
    b += line("M132 112V54M228 112V54", "#6a4430", 7) + solid("M112 62L180 22 248 62 238 68 180 36 122 68Z", "#a8404c") + line("M132 54H228", "#4e3020", 4) + line("M180 54V88", "#d9b96a", 1.8) + solid("M168 86H192L188 102H172Z", "#b9813f");
    b += [[150, 88, 6], [210, 82, 8], [196, 60, 4], [118, 104, 4]].map(([x, y, r]) => star(x, y, r, "#fff6c4")).join("");
    b += [[96, 160], [110, 154], [254, 158], [268, 165]].map(([x, y]) => disc(x, y, 6, "#f4c24a")).join("");
    return b + snowfall(30);
  },
  rubble: () => {
    reseed(17);
    let b = sky(["#26344f", "#5a6a86", "#b9b4c0"]) + l.mountain(110, 175, 300, 170, "#4a5a7c", { cap: 0.5 }) + l.mountain(300, 175, 220, 110, "#566586");
    b += shape("M60 30Q150 60 170 110Q230 120 360 140V180H0V150Q60 110 60 30Z", linear(["#f4f9ff", "#c3d4ea"]));
    for (const [x, y, r] of [[62, 148, 26], [110, 162, 20], [282, 152, 28], [330, 164, 22], [232, 170, 16], [150, 120, 12]]) b += disc(x, y, r, "#dbe8f7");
    b += group("translate(190 140) rotate(-16)", block(-30, -26, 60, 44, 12, "#9a6236") + block(-30, -26, 60, 18, 8, "#b87a44") + block(-7, -14, 14, 14, 3, "#f4c24a") + line("M-18 -26q18 -22 36 0", "#6a4020", 5));
    b += shape("M148 158q20 -20 46 -8t44 -2l10 30H140Z", "#eef5fd") + disc(230, 150, 7, "#f4c24a") + disc(244, 160, 5, "#f4c24a") + star(214, 104, 8, "#fff6c4") + star(160, 112, 5, "#fff6c4");
    b += l.pine(34, 176, 84, "#243a5c", "#dbe8f7");
    return b + snowfall(60);
  },
  library: () => {
    reseed(19);
    let b = sky(["#0c1c3c", "#1c3a66"]) + shape("M0 180V60Q40 -10 180 6Q320 -10 360 60V180Z", linear(["#27507c", "#12294c"]));
    for (const left of [22, 250]) {
      b += block(left, 40, 88, 124, 4, "#6a4430");
      for (let row = 0; row < 3; row++) {
        let x = left + 7;
        while (x < left + 74) {
          const w = between(7, 12),
            h = between(24, 33);
          b += block(x, 78 + row * 39 - h, w, h, 1.5, ["#b8404c", "#3f7f77", "#7a5aa8", "#c98b3f", "#4a6aa8"][Math.floor(random() * 5)]);
          x += w + 1;
        }
        b += rect(left + 4, 78 + row * 39, 80, 5, 2, "#3f2a1c");
      }
    }
    // An open book glowing on the lectern.
    b += glow(180, 96, 74, "#a8e8ff", 0.75) + block(172, 116, 16, 42, 2, "#6a4430") + block(152, 154, 56, 10, 3, "#6a4430");
    b += solid("M180 112Q156 96 128 106L134 78Q160 70 180 86Z", "#f4ecd8") + solid("M180 112Q204 96 232 106L226 78Q200 70 180 86Z", "#fff6e0") + line("M142 86q16 -4 28 4M140 94q18 -4 32 6M218 86q-16 -4 -28 4M220 94q-18 -4 -32 6", "#8a7a5a", 1.4);
    b += [["A", 150, 56, -12], ["k", 196, 40, 10], ["Z", 222, 62, 18], ["é", 172, 30, -6]].map(([ch, x, y, r]) => group(`translate(${x} ${y}) rotate(${r})`, text(0, 0, ch, 17, "#d8f6ff", { opacity: 0.9 }))).join("");
    // Icicles from the ceiling.
    b += repeat(15, (i) => {
      const x = 8 + i * 25 + between(-5, 5);
      return shape(`M${x - 6} 0H${x + 6}L${x} ${between(12, 38)}Z`, linear(["#f4fdff", "#6fb2d6"]), { opacity: 0.9 });
    });
    return b + snowfall(25);
  },
  story: () => {
    reseed(21);
    let b = sky(["#0a1230", "#24305e", "#5a4a7c"]) + l.stars(360, 110, 100) + l.mountain(60, 170, 220, 100, "#263660") + l.mountain(320, 170, 240, 130, "#1f2e56") + l.forest(360, 150, 18, 62, "#101f42", { snow: "#5c74a0" }) + ground(146, "#8a9cc4");
    b += person(94, 160, 1.15, { coat: "#3f7f77", hat: "#d9505c", arm: true }) + group("translate(360 0) scale(-1 1)", person(94, 160, 1.1, { coat: "#c9723c", hat: "#4a6aa8", skin: "#b87a52", arm: true }));
    b += person(180, 134, 0.85, { coat: "#8a5aa8", hat: "#f4c24a", skin: "#d9a074" }) + fire(180, 164, 1.05);
    return b + snowfall(25);
  },
  goat: () => {
    reseed(25);
    let b = sky(["#2a4a7c", "#7aa0c0", "#f4d0a0"]) + l.sun(292, 58, 16) + l.mountain(80, 175, 240, 140, "#5a7ea4") + l.mountain(290, 180, 230, 100, "#4c7096") + l.forest(360, 156, 12, 56, "#2a5470", { snow: "#d4e8f4" }) + ground(148, "#e4eef8");
    b += goat(176, 156, 1.35) + basket(108, 158, 1.05) + basket(262, 162, 0.8);
    b += group("translate(232 62)", line("M0 20V-6Q7 0 13 0", INK, 2.4) + oval(-4, 20, 5, 3.6, INK)) + group("translate(262 40) scale(.8)", line("M0 20V-6Q7 0 13 0", INK, 2.4) + oval(-4, 20, 5, 3.6, INK));
    return b + snowfall(30);
  },
  victory: () => {
    reseed(29);
    let b = sky(["#4a4a90", "#e88f8c", "#ffd894"]) + repeat(11, (i) => shape(`M180 118L${180 + Math.cos(Math.PI + (i / 10) * Math.PI) * 300} ${118 + Math.sin(Math.PI + (i / 10) * Math.PI) * 300}l22 14Z`, "#fff4c8", { opacity: 0.22 })) + l.sun(180, 112, 30);
    b += l.mountain(180, 200, 300, 112, "#6a5c90", { snow: "#fff3e8", cap: 0.5 });
    b += person(166, 100, 0.75, { coat: "#d9505c", hat: "#3f7f77" }) + l.flag(192, 90, 1);
    b += repeat(30, () => l.cloud(random() * 360, between(160, 185), between(0.35, 0.65), "#ffe6d4", 0.9));
    return b + [[50, 40, 7], [300, 30, 9], [110, 70, 4], [262, 78, 5]].map(([x, y, r]) => star(x, y, r, "#fff8d8")).join("");
  },
  defeat: () => {
    reseed(31);
    let b = sky(["#0d1730", "#2a3c5c", "#5a6c8a"]) + l.mountain(90, 175, 250, 140, "#34486c") + l.mountain(290, 180, 240, 120, "#2c3f62") + l.forest(360, 158, 14, 62, "#162a48", { snow: "#8fa9c8" }) + ground(146, "#a8bcd8");
    // A snowed-in climber's pack and a lantern that still burns.
    b += disc(180, 160, 34, "#dbe8f7") + group("translate(176 132) rotate(12)", block(-20, -24, 40, 44, 12, "#a8543c") + block(-13, -2, 26, 16, 4, "#803c2c")) + shape("M120 168q30 -22 62 -10t66 2l8 22H112Z", "#e8f1fb") + lantern(232, 146) + line("M136 160L120 104", "#6a4430", 5) + solid("M108 104Q120 92 136 100L132 108Q120 102 112 112Z", "#b9c6d6");
    b += soft(repeat(12, () => line(`M${random() * 360} ${random() * 150}q40 -6 80 4`, "#e8f1fb", between(1, 3), { opacity: 0.45 })), 1.2);
    return b + snowfall(140);
  },
};

// The chart behind the map: inked peaks and trees on old paper.
const regionInk = [
  ["#f6e9c4", "#dcc08a", "#6f8a4e"],
  ["#efe4cc", "#c9b294", "#5a6a78"],
  ["#eaf2f8", "#bcd0e0", "#4a7296"],
];
function chart(region) {
  reseed(101 + region);
  const [paper, shade, accent] = regionInk[region];
  const w = 540,
    h = 538;
  const outer = roundedPath(0, 0, w, h, 20);
  const inner = roundedPath(9, 9, w - 18, h - 18, 13);
  let b = shape(outer, linear(["#9a6a42", "#4e311f"], 0, 0, 0.4, 1));
  let art = rect(0, 0, w, h, 0, radial([[paper, 0], [paper, 0.6], [shade, 1]], 0.5, 0.5, 0.75));
  art += repeat(420, () => circle(random() * w, random() * h, between(0.4, 1.8), "#8a6a48", { opacity: random() * 0.22 }));
  art += repeat(7, () => glow(random() * w, random() * h, between(30, 90), shade, 0.5));
  // Contour lines, then sketched peaks down both sides and small woods.
  art += repeat(9, (i) => line(`M0 ${40 + i * 62}q${w * 0.25} ${between(-30, 30)} ${w * 0.5} 0t${w * 0.5} ${between(-20, 20)}`, "#8a6a48", 1, { opacity: 0.2 }));
  const peak = (x, y, s) =>
    shape(`M${x - s} ${y}L${x} ${y - s * 1.15}L${x + s} ${y}`, paper, { stroke: "#7a5a3c", strokeWidth: 2, opacity: 0.85 }) +
    shape(`M${x} ${y - s * 1.15}L${x + s} ${y}H${x + s * 0.2}Z`, shade, { opacity: 0.9 }) +
    line(`M${x - s * 0.34} ${y - s * 0.76}l${s * 0.18} ${s * 0.16} ${s * 0.16} ${-s * 0.18} ${s * 0.18} ${s * 0.18} ${s * 0.16} ${-s * 0.16}`, "#7a5a3c", 1.6, { opacity: 0.85 });
  const tree = (x, y, s) => shape(`M${x} ${y - s * 2}L${x + s * 0.8} ${y}H${x - s * 0.8}Z`, accent, { opacity: 0.75 }) + line(`M${x} ${y}v${s * 0.5}`, "#5a3a24", 1.6, { opacity: 0.75 });
  for (const [x, y, s] of [[58, 110, 34], [96, 128, 22], [478, 96, 30], [440, 122, 18], [56, 260, 28], [492, 300, 36], [456, 318, 20], [62, 420, 22], [484, 462, 24]])
    art += peak(x, y, s);
  for (const [cx, cy] of [[70, 340], [470, 200], [84, 196], [466, 400], [96, 486], [420, 506], [470, 508]])
    art += repeat(6, () => tree(cx + between(-34, 34), cy + between(-20, 20), between(6, 10)));
  if (region === 0) art += line("M540 360C470 380 500 440 420 470S380 520 360 538", "#6aa8c0", 9, { opacity: 0.6 });
  if (region === 2) art += repeat(26, () => star(random() * w, random() * h, between(3, 7), "#7fb4d8"));
  // Compass rose.
  art += group("translate(486 52)", circle(0, 0, 24, "none", { stroke: "#7a5a3c", strokeWidth: 1.4 }) + shape("M0 -32L6 -6 32 0 6 6 0 32 -6 6 -32 0 -6 -6Z", "#7a5a3c") + shape("M0 -32L6 -6 0 0ZM32 0L6 6 0 0ZM0 32L-6 6 0 0ZM-32 0L-6 -6 0 0Z", "#c2412f"));
  b += clip(inner, art + rect(0, 0, w, h, 0, radial([["#5a3a1c", 0.65, 0], ["#5a3a1c", 1, 0.4]], 0.5, 0.5, 0.75)));
  b += shape(inner, "none", { stroke: "#3a2410", strokeWidth: 2 });
  return b;
}

module.exports = () => {
  for (const region of [0, 1, 2]) save("map_" + region, 540, 538, () => chart(region), { scale: 1.4, jpeg: false });
  // The little climber who marks your place.
  save("climber", 38, 44, () => {
    reseed(5);
    return person(19, 42, 0.44, { coat: "#d9505c", hat: "#3f7f77" }) + line("M31 42L35 16", "#6a4430", 2.2);
  }, { scale: 3 });
  for (const [name, draw] of Object.entries(scenes))
    save("scene_" + name, W, H, () => {
      const outer = roundedPath(0, 0, W, H, 16);
      const inner = roundedPath(5, 5, W - 10, H - 10, 12);
      const art = draw();
      return (
        shape(outer, linear(["#ffe2a4", "#a8742c"], 0, 0, 1, 1)) +
        clip(inner, art + rect(0, 0, W, H, 0, radial([["#06101f", 0.6, 0], ["#06101f", 1, 0.45]], 0.5, 0.5, 0.72))) +
        shape(inner, "none", { stroke: "#3a2410", strokeWidth: 1.6 })
      );
    }, { scale: 2 });
};
