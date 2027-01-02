// A framed vignette for every place you stop at.
const k = require("./kit.cjs");
const l = require("./landscape.cjs");
const { reseed, random, between, light, dark, linear, radial, volume, rect, circle, oval, shape, line, group, repeat, glow, soft, clip, roundedPath, star, save } = k;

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

const scenes = {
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
  ["#f3e8f6", "#c9b6e0", "#6a5c9a"],
  ["#d9f2e8", "#8fcabc", "#3a4a8a"],
  ["#fbe4cc", "#e0a07a", "#9a4230"],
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
  // Ribbons of light in the north; steaming pools at the springs.
  if (region === 4)
    art += ["#3fd0a0", "#7f6ae0", "#4aa8e0"].map((c, i) => line(`M0 ${70 + i * 34}C130 ${10 + i * 40} 300 ${170 + i * 20} 540 ${50 + i * 36}`, c, 13, { opacity: 0.32 })).join("");
  if (region === 5)
    art += [[110, 190], [420, 260], [130, 440], [400, 100], [450, 390]].map(([x, y]) => oval(x, y, 34, 15, "#5fb8c4", { stroke: "#9a4230", strokeWidth: 2, opacity: 0.85 }) + line(`M${x - 10} ${y - 16}q-8 -10 0 -20M${x + 10} ${y - 16}q-8 -10 0 -20`, "#ffffff", 3, { opacity: 0.8 })).join("");
  if (region >= 2 && region < 5) art += repeat(26, () => star(random() * w, random() * h, between(3, 7), "#7fb4d8"));
  // Compass rose.
  art += group("translate(486 52)", circle(0, 0, 24, "none", { stroke: "#7a5a3c", strokeWidth: 1.4 }) + shape("M0 -32L6 -6 32 0 6 6 0 32 -6 6 -32 0 -6 -6Z", "#7a5a3c") + shape("M0 -32L6 -6 0 0ZM32 0L6 6 0 0ZM0 32L-6 6 0 0ZM-32 0L-6 -6 0 0Z", "#c2412f"));
  b += clip(inner, art + rect(0, 0, w, h, 0, radial([["#5a3a1c", 0.65, 0], ["#5a3a1c", 1, 0.4]], 0.5, 0.5, 0.75)));
  b += shape(inner, "none", { stroke: "#3a2410", strokeWidth: 2 });
  return b;
}

module.exports = () => {
  for (const region of [0, 1, 2, 3, 4, 5]) save("map_" + region, 540, 538, () => chart(region), { scale: 1.4, jpeg: false });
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
