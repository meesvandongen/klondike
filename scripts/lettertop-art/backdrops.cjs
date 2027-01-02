// Full-screen paintings behind each part of the climb.
const k = require("./kit.cjs");
const l = require("./landscape.cjs");
const { reseed, random, between, linear, shape, line, rect, glow, soft, repeat, save } = k;

const W = 1400,
  H = 860;
const sky = (colors) => rect(0, 0, W, H, 0, linear(colors));
const vignette = () =>
  rect(0, 0, W, H, 0, k.radial([["#050b18", 0.45, 0], ["#050b18", 1, 0.55]], 0.5, 0.45, 0.72));
const mist = (y, h, color, opacity) => rect(0, y, W, h, 0, linear([[color, 0, 0], [color, 0.5, opacity], [color, 1, 0]]));
const picture = (name, draw) => save(name, W, H, draw, { scale: 1.25, jpeg: true });

module.exports = () => {
  reseed(11);
  picture("bg_title", () => {
    let b = sky(["#0b1330", "#1b2f62", "#52679a", "#d59a95", "#f7c58c"]);
    b += l.stars(W, 420, 230) + l.sun(1105, 455, 40);
    b += l.cloud(220, 420, 1.7, "#e9b3b0", 0.55) + l.cloud(1200, 340, 1.2, "#cfa3bd", 0.5) + l.cloud(520, 300, 0.8, "#9d93c4", 0.45);
    b += l.mountain(190, 720, 640, 300, "#6a7fae", { haze: "#c79ba8" }) + l.mountain(1220, 720, 700, 340, "#667aa8", { haze: "#d8a39a" });
    // The summit the whole game points at.
    b += l.mountain(700, 760, 900, 600, "#41598a", { cap: 0.4 }) + l.flag(700, 164, 1.15);
    b += mist(520, 180, "#e7b8a8", 0.5);
    b += l.hills(W, H, 690, 30, "#2c4a6e") + l.forest(W, 706, 70, 78, "#1f3d5c", { snow: "#b9cfe6" });
    b += l.hills(W, H, 752, 26, "#16304d") + l.cabin(292, 762, 1.05) + l.cabin(368, 772, 0.75, { roof: "#3e5f7d", smoke: false });
    b += l.forest(W, 806, 22, 150, "#0c2038", { snow: "#8fa9c8" }).replace(/^/, "") + rect(0, 828, W, 40, 0, "#0a1a30");
    return b + vignette();
  });
  reseed(23);
  picture("bg_valley", () => {
    let b = sky(["#1b3258", "#3a6b8f", "#85b3ac", "#f1cf98"]);
    b += l.stars(W, 260, 70) + l.sun(300, 380, 34);
    b += l.cloud(900, 220, 1.6, "#f6dcc0", 0.55) + l.cloud(1220, 300, 1, "#f6dcc0", 0.5) + l.cloud(120, 190, 0.9, "#cfe0dd", 0.5);
    b += l.mountain(470, 640, 640, 330, "#628c9c", { haze: "#d9d3ae" }) + l.mountain(1040, 660, 760, 400, "#557f93", { haze: "#c7cfae" });
    b += l.mountain(80, 660, 420, 240, "#6d97a0", { haze: "#d9d3ae" }) + l.mountain(1390, 680, 460, 260, "#5d8793", { haze: "#c7cfae" });
    b += l.hills(W, H, 610, 34, "#4b8272", { bumps: 5 }) + l.forest(W, 628, 84, 52, "#356a5c");
    b += l.hills(W, H, 690, 30, "#37694f", { bumps: 4 });
    // A river winding down from the glacier.
    b += shape("M735 660C690 690 830 705 760 735C660 775 880 800 780 860H980C1060 795 840 775 880 735C930 705 780 690 762 660Z", linear(["#d6efe8", "#5fa4b4", "#2c6078"]));
    b += l.cabin(1105, 728, 1.1) + l.cabin(1190, 742, 0.8, { roof: "#4a6b4e" }) + l.cabin(330, 745, 0.9, { roof: "#a4653a" });
    b += l.forest(520, 760, 16, 105, "#1f4a40") + l.forest(W, 775, 14, 125, "#1c443d", { from: 900 });
    b += l.hills(W, H, 820, 16, "#15352f") + l.forest(W, 868, 24, 130, "#0f2a27");
    b += l.bird(560, 210, 1.4) + l.bird(610, 238, 1) + l.bird(520, 250, 0.8);
    return b + vignette();
  });
  reseed(37);
  picture("bg_ridge", () => {
    let b = sky(["#0d1436", "#262f66", "#63548c", "#c5879a", "#efae90"]);
    b += l.stars(W, 420, 260) + l.moon(1135, 150, 44);
    b += l.cloud(300, 330, 1.9, "#8f6f9e", 0.55) + l.cloud(980, 290, 1.4, "#a8789c", 0.5);
    b += l.mountain(240, 650, 620, 400, "#4e5a8c", { haze: "#b78499" }) + l.mountain(760, 680, 700, 470, "#46527f", { haze: "#a97c98" }) + l.mountain(1300, 660, 620, 380, "#515d8c", { haze: "#b78499" });
    b += mist(500, 150, "#d7a2ac", 0.45);
    b += l.hills(W, H, 652, 46, "#343c66") + l.forest(W, 662, 60, 58, "#222d50", { snow: "#8d9cc4", wave: 30 });
    b += l.hills(W, H, 742, 38, "#232a4e", { bumps: 4 }) + l.forest(W, 764, 30, 96, "#16203f", { snow: "#7486b0", wave: 24 });
    // Prayer flags strung along the ridge path.
    b += line("M60 640Q330 730 600 660", "#1a1f3c", 2);
    b += repeat(13, (i) => {
      const t = (i + 0.5) / 13;
      const x = 60 + 540 * t;
      const y = (1 - t) * (1 - t) * 640 + 2 * t * (1 - t) * 730 + t * t * 660;
      return shape(`M${x - 11} ${y}l22 1 -3 24 -17 -2Z`, ["#d9575f", "#f0b75f", "#5aa7a0", "#7f8fd0", "#e8e0d0"][i % 5]);
    });
    b += l.forest(W, 862, 18, 175, "#0c1330", { snow: "#56679a" });
    return b + vignette();
  });
  reseed(41);
  picture("bg_summit", () => {
    let b = sky(["#030819", "#0a1c40", "#143a62", "#3f7592", "#8fc0c4"]);
    b += l.stars(W, 520, 440);
    for (const [y, color, width, shift] of [[120, "#4fe3ac", 80, 0], [190, "#55aef5", 60, 1.9], [90, "#a77cf2", 46, 3.7]]) {
      let d = `M-40 ${y + Math.sin(shift) * 60}`;
      for (let x = 0; x <= W + 100; x += 70) d += `L${x} ${y + Math.sin(x / 210 + shift) * 70 + Math.sin(x / 67 + shift) * 16}`;
      b += soft(line(d, color, width, { opacity: 0.34 }), 24) + soft(line(d, color, width * 0.18, { opacity: 0.6 }), 5);
      b += soft(repeat(90, () => {
        const x = random() * W;
        const yy = y + Math.sin(x / 210 + shift) * 70 + Math.sin(x / 67 + shift) * 16;
        return rect(x, yy - between(30, 110), between(2, 7), between(40, 120), 2, linear([[color, 0, 0], [color, 1, 0.22]]));
      }), 3);
    }
    b += l.moon(190, 140, 34);
    b += l.mountain(210, 690, 640, 430, "#3d6888", { haze: "#86b6c4" }) + l.mountain(1210, 690, 680, 470, "#376181", { haze: "#86b6c4" });
    b += l.mountain(700, 730, 760, 520, "#2c5378", { cap: 0.46 });
    // A palace of ice at the foot of the last climb.
    b += glow(1050, 640, 150, "#9feaff", 0.45);
    b += [[980, 60], [1015, 110], [1055, 165], [1095, 105], [1128, 70]]
      .map(([x, h]) => shape(`M${x - 17} 700V${700 - h}L${x} ${700 - h - 38} ${x + 17} ${700 - h}V700Z`, linear(["#e8fbff", "#6fb2d6", "#2c5f8c"])) + rect(x - 4, 700 - h + 12, 8, 18, 4, "#c9f4ff", { opacity: 0.9 }))
      .join("");
    b += l.hills(W, H, 700, 34, "#8fb3cf", { top: 0.4 }) + l.forest(W, 724, 34, 62, "#1c3a5c", { snow: "#e3f1fb", wave: 20 });
    b += l.hills(W, H, 780, 30, "#b7d2e6", { top: 0.5, bumps: 4 }) + l.forest(W, 850, 12, 150, "#102a48", { snow: "#dcecf8" });
    return b + vignette();
  });
  reseed(53);
  picture("bg_dawn", () => {
    let b = sky(["#2b3a78", "#7d6aa6", "#e88f8c", "#ffc98f", "#ffe8b4"]);
    b += l.stars(W, 200, 50) + l.sun(700, 520, 66, "#ffd27c");
    b += repeat(13, (i) => shape(`M700 520L${700 + Math.cos(Math.PI * (i / 12) + Math.PI) * 1100} ${520 + Math.sin(Math.PI * (i / 12) + Math.PI) * 1100}l46 30Z`, "#fff2c4", { opacity: 0.09 }));
    b += l.mountain(190, 720, 560, 330, "#9a7ca4", { snow: "#fff1e4", haze: "#f3b49a" }) + l.mountain(1240, 730, 620, 370, "#8c729e", { snow: "#fff1e4", haze: "#f3b49a" });
    b += repeat(110, () => l.cloud(random() * W, between(650, 800), between(0.8, 1.9), ["#ffe6cf", "#f9cdb9", "#ecb3b5"][Math.floor(random() * 3)], 0.85));
    b += l.mountain(700, 900, 820, 330, "#5d5286", { snow: "#fff3e8", cap: 0.5 }) + l.flag(700, 571, 1.5);
    b += l.bird(330, 300, 1.5, "#4a3a63") + l.bird(390, 330, 1, "#4a3a63") + l.bird(1080, 250, 1.2, "#4a3a63");
    return b + vignette();
  });
  reseed(59);
  picture("bg_aurora", () => {
    let b = sky(["#07051c", "#141048", "#1c2f66", "#1f5a6a", "#3f8a78"]);
    b += l.stars(W, 520, 520);
    // Curtains of light hanging right across the sky.
    for (const [y, color, shift] of [[90, "#3dffb0", 0.4], [170, "#a968ff", 2.3], [250, "#36d6ff", 4.1]]) {
      b += soft(repeat(150, (i) => {
        const x = (i / 150) * W;
        const yy = y + Math.sin(x / 160 + shift) * 80 + Math.sin(x / 53 + shift) * 20;
        return rect(x, yy - between(90, 200), between(7, 16), between(110, 230), 5, linear([[color, 0, 0], [color, 0.8, 0.34], [color, 1, 0]]));
      }), 6);
    }
    b += l.mountain(160, 700, 560, 300, "#27406e", { haze: "#3f8a78" }) + l.mountain(1240, 700, 620, 340, "#233a66", { haze: "#3f8a78" });
    b += l.hills(W, H, 690, 34, "#6f9cb8", { top: 0.4 }) + l.forest(W, 716, 30, 70, "#12244a", { snow: "#a8e8d8", wave: 20 });
    b += l.hills(W, H, 778, 30, "#b4d8e4", { top: 0.5, bumps: 4 }) + l.forest(W, 850, 12, 150, "#0a1436", { snow: "#c8f0e4" });
    return b + vignette();
  });
  reseed(61);
  picture("bg_springs", () => {
    let b = sky(["#3a1838", "#7a2e44", "#c4583c", "#f09a4a", "#ffd08a"]);
    b += l.sun(1080, 300, 60, "#ffb65c");
    b += l.mountain(250, 680, 680, 420, "#6a3048", { haze: "#e8884c" }) + l.mountain(1180, 690, 720, 380, "#5c2a44", { haze: "#e8884c" });
    b += glow(250, 262, 90, "#ff8a3c", 0.8);
    b += l.hills(W, H, 640, 34, "#7a4234", { bumps: 5 }) + l.hills(W, H, 720, 26, "#54302e", { bumps: 4 });
    // Warm pools between the rocks, with their steam.
    for (const [x, y, r] of [[360, 760, 150], [850, 735, 110], [1140, 800, 170]]) {
      b += k.oval(x, y, r, r * 0.27, linear(["#d8fff4", "#3fb0b4", "#1c6a7a"]), { stroke: "#3a1c20", strokeWidth: 5 });
      b += soft(repeat(16, () => k.circle(x + between(-r, r) * 0.7, y - between(20, 190), between(14, 38), "#fff2e4", { opacity: between(0.12, 0.34) })), 9);
    }
    b += l.forest(W, 866, 14, 130, "#2a1420");
    return b + vignette();
  });
};
