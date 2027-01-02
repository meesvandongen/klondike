// The opponents, each in three moods: idle, hurt and gloating.
// Drawn in a 200 × 200 medallion with the face centred on (0, 0).
const k = require("./kit.cjs");
const l = require("./landscape.cjs");
const { light, dark, linear, radial, volume, shape, line, rect, circle, oval, group, mirror, glow, soft, recolor, clip, star, repeat, reseed, random, save } = k;

const INK = "#1c1a2e";
const outline = (c) => ({ stroke: dark(c, 0.55), strokeWidth: 2.2 });
const blob = (d, c, strength) => shape(d, volume(c, strength), outline(c));
const round = (x, y, rx, ry, c) => oval(x, y, rx, ry, volume(c), outline(c));
const tufts = (points, c) => points.map(([x, y, r]) => group(`translate(${x} ${y}) rotate(${r})`, shape("M-7 0Q-2 2 0 14Q3 3 8 0Z", c, outline(c)))).join("");

function eye(x, y, r, iris, mood, side) {
  if (mood === "hurt")
    return line(side > 0 ? `M${x - r} ${y - r * 0.7}L${x + r * 0.6} ${y}L${x - r} ${y + r * 0.7}` : `M${x + r} ${y - r * 0.7}L${x - r * 0.6} ${y}L${x + r} ${y + r * 0.7}`, INK, 4);
  if (mood === "gloat") return line(`M${x - r} ${y + r * 0.35}Q${x} ${y - r * 1.05} ${x + r} ${y + r * 0.35}`, INK, 4.2);
  return (
    oval(x, y, r, r * 1.08, "#fff", { stroke: INK, strokeWidth: 1.6 }) +
    circle(x - side * r * 0.12, y + r * 0.12, r * 0.72, radial([light(iris, 0.5), iris, dark(iris, 0.6)], 0.5, 0.75, 0.6)) +
    circle(x - side * r * 0.12, y + r * 0.12, r * 0.38, "#0b0a14") +
    circle(x - side * r * 0.12 - r * 0.26, y - r * 0.24, r * 0.24, "#fff") +
    circle(x - side * r * 0.12 + r * 0.24, y + r * 0.36, r * 0.1, "#fff", { opacity: 0.85 })
  );
}
const eyes = (y, gap, r, iris, mood) => eye(-gap, y, r, iris, mood, -1) + eye(gap, y, r, iris, mood, 1);
const brows = (y, gap, angle, c = INK, width = 4) =>
  line(`M${-gap - 12} ${y - angle}L${-gap + 9} ${y + angle}M${gap + 12} ${y - angle}L${gap - 9} ${y + angle}`, c, width);
const browsFor = (mood, y, gap, fierce, c) => brows(y, gap, mood === "hurt" ? -6 : mood === "gloat" ? -2 : fierce, c);

function mouth(y, w, mood, { teeth, fangs } = {}) {
  if (mood === "hurt")
    return shape(`M${-w * 0.5} ${y + 7}Q0 ${y - 7} ${w * 0.5} ${y + 7}Q0 ${y + 1} ${-w * 0.5} ${y + 7}Z`, "#6b2136", { stroke: INK, strokeWidth: 2 });
  if (mood === "gloat")
    return (
      shape(`M${-w} ${y - 4}Q0 ${y + w * 1.35} ${w} ${y - 4}Q0 ${y + 4} ${-w} ${y - 4}Z`, "#7a2338", { stroke: INK, strokeWidth: 2.4 }) +
      shape(`M${-w * 0.45} ${y + w * 0.43}Q0 ${y + w * 0.1} ${w * 0.45} ${y + w * 0.43}Q0 ${y + w * 0.75} ${-w * 0.45} ${y + w * 0.43}Z`, "#e8728a") +
      (fangs ? shape(`M${-w * 0.62} ${y - 1}l6 11 5 -9ZM${w * 0.62} ${y - 1}l-6 11 -5 -9Z`, "#fff") : "") +
      (teeth ? rect(-7, y, 14, 11, 2, "#fff", { stroke: INK, strokeWidth: 1.2 }) + line(`M0 ${y}v11`, INK, 1) : "")
    );
  return (
    line(`M${-w * 0.7} ${y}Q${-w * 0.3} ${y + 7} 0 ${y}Q${w * 0.3} ${y + 7} ${w * 0.7} ${y}`, INK, 2.8) +
    (teeth ? rect(-7, y + 4, 14, 11, 2, "#fff", { stroke: INK, strokeWidth: 1.4 }) + line(`M0 ${y + 4}v11`, INK, 1) : "") +
    (fangs ? shape(`M${-w * 0.55} ${y + 3}l3.5 10 4 -9ZM${w * 0.55} ${y + 3}l-3.5 10 -4 -9Z`, "#fff", { stroke: INK, strokeWidth: 0.8 }) : "")
  );
}
const nose = (y, c, s = 1) =>
  group(`translate(0 ${y}) scale(${s})`, shape("M-9 -1Q0 -8 9 -1Q6 8 0 9Q-6 8 -9 -1Z", volume(c), outline(c)) + oval(-3, -2, 3, 1.8, "#fff", { opacity: 0.55 }));
const blush = (y, gap, mood) => mirror(oval(gap, y, 9, 5, "#e8647a", { opacity: mood === "gloat" ? 0.55 : 0.28 }));
const whiskers = (y, c = "#fff7ea") => mirror(line(`M20 ${y}Q44 ${y - 6} 62 ${y - 8}M20 ${y + 5}Q44 ${y + 6} 60 ${y + 10}`, c, 1.6, { opacity: 0.85 }));
const torso = (c, belly, { width = 66 } = {}) =>
  blob(`M${-width} 100Q${-width * 0.85} 40 -26 34Q0 28 26 34Q${width * 0.85} 40 ${width} 100Z`, c) +
  shape("M-22 100Q-30 52 0 46Q30 52 22 100Z", volume(belly, 0.6));
const scarf = (c) =>
  blob("M-34 40Q0 60 34 40Q38 52 30 58Q0 74 -30 58Q-38 52 -34 40Z", c) +
  blob("M18 58Q32 66 34 92L18 90Q16 72 8 64Z", c) +
  line("M-24 52Q0 64 24 52", light(c, 0.35), 3, { opacity: 0.7 });
const animals = {
  marmot: (m) => {
    const fur = "#a9743f", cream = "#f1d7a8";
    return torso("#8d5d31", cream) +
      mirror(round(42, -38, 15, 15, fur) + circle(42, -38, 7, "#6b4124")) +
      blob("M-54 2Q-58 -50 0 -54Q58 -50 54 2Q56 44 0 46Q-56 44 -54 2Z", fur) +
      shape("M-34 14Q-34 -8 -10 -4Q0 2 10 -4Q34 -8 34 14Q30 40 0 40Q-30 40 -34 14Z", volume(cream, 0.6)) +
      shape("M-12 -52Q0 -36 12 -52Q6 -20 0 -14Q-6 -20 -12 -52Z", light(fur, 0.22)) +
      blush(14, 38, m) + eyes(-14, 22, 11, "#5a3414", m) + browsFor(m, -31, 22, 1) +
      nose(4, "#4a2a22") + mouth(20, 20, m, { teeth: true }) + whiskers(12) +
      // A sleeping cap: it was a long winter.
      blob("M-40 -40Q-26 -82 18 -74Q52 -66 66 -34Q46 -46 38 -44Q20 -58 -40 -40Z", "#4f6fb0") +
      circle(68, -30, 10, volume("#f4f0ea"), outline("#c9c2b8")) + line("M-40 -41Q0 -58 38 -44", "#f4f0ea", 8);
  },
  hare: (m) => {
    const fur = "#d9cfc2", pink = "#efb3ad";
    const droop = m === "hurt" ? 38 : 10;
    return torso("#c4b7a8", "#fbf6ee") +
      group(`translate(-22 -42) rotate(${-droop})`, round(0, -30, 14, 40, fur) + oval(0, -28, 7, 30, volume(pink, 0.5))) +
      group(`translate(22 -42) rotate(${droop})`, round(0, -30, 14, 40, fur) + oval(0, -28, 7, 30, volume(pink, 0.5))) +
      blob("M-46 4Q-48 -46 0 -48Q48 -46 46 4Q46 44 0 46Q-46 44 -46 4Z", fur) +
      mirror(round(17, 20, 20, 16, "#fffaf2")) + tufts([[-46, 18, 62], [46, 18, -62]], fur) +
      blush(12, 33, m) + eyes(-10, 19, 12.5, "#8a3f52", m) + browsFor(m, -29, 19, 0) +
      nose(10, "#cf7885", 0.8) + mouth(22, 15, m, { teeth: true }) + whiskers(20, "#8c8276") +
      // A sweatband for the sprinter.
      line("M-44 -24Q0 -40 44 -24", "#d9505c", 9) + line("M-44 -24Q0 -40 44 -24", "#fff", 2.4) + scarf("#3f8f7a");
  },
  fox: (m) => {
    const fur = "#e67a2e", cream = "#fff2de";
    return torso("#c9611f", cream) +
      mirror(blob("M14 -34L58 -82Q66 -40 52 -8Z", fur) + shape("M27 -35L51 -66Q54 -40 46 -22Z", "#3b2421")) +
      blob("M-64 -10Q-40 -56 0 -54Q40 -56 64 -10Q50 22 24 34Q8 50 0 52Q-8 50 -24 34Q-50 22 -64 -10Z", fur) +
      shape("M-62 -6Q-34 -8 -18 6Q-6 16 0 0Q6 16 18 6Q34 -8 62 -6Q46 22 24 34Q8 50 0 52Q-8 50 -24 34Q-46 22 -62 -6Z", volume(cream, 0.5)) +
      tufts([[-56, 6, 55], [56, 6, -55]], cream) +
      eyes(-16, 23, 10.5, "#b5790c", m) + browsFor(m, -32, 23, 5, "#7a340f") +
      nose(22, "#2a1a1c") + mouth(34, 19, m, { fangs: true }) +
      // A traveller's neckerchief and a sly map case.
      blob("M-38 40L0 82 38 40Q0 56 -38 40Z", "#2f7f77") + circle(0, 54, 5, "#f4ca83", outline("#b98a34"));
  },
  badger: (m) => {
    const grey = "#5d6070", white = "#f4f0e8";
    return torso("#50525f", "#30323c", { width: 74 }) +
      mirror(round(40, -40, 15, 15, "#2d2e38") + circle(40, -40, 7, "#f4f0e8")) +
      blob("M-56 0Q-56 -52 0 -54Q56 -52 56 0Q46 30 20 42Q0 52 -20 42Q-46 30 -56 0Z", white) +
      mirror(blob("M14 -50Q50 -38 54 4Q38 24 20 16Q28 -12 10 -46Z", "#353643")) +
      eyes(-8, 27, 9.5, "#6a4a1a", m) + browsFor(m, -23, 27, 8, "#f4f0e8") +
      nose(18, "#22222c", 1.25) + mouth(34, 18, m, { fangs: true }) +
      blob("M-58 62L-24 44 -30 74 -62 84Z", grey) + blob("M58 62L24 44 30 74 62 84Z", grey) +
      circle(-40, 64, 6, "#f4ca83", outline("#b98a34"));
  },
  ibex: (m) => {
    const fur = "#b59574", pale = "#ebdcc0", horn = "#6d5a45";
    return mirror(
        shape("M16 -36C34 -92 82 -92 88 -40C78 -62 52 -66 36 -28Z", volume(horn), outline(horn)) +
        line("M25 -54l11 8M37 -68l7 11M53 -74l1 12M68 -70l-6 11M79 -58l-10 8", light(horn, 0.35), 3.4),
      ) +
      torso("#8d765c", pale) +
      mirror(blob("M32 -18L72 -12Q60 6 38 8Z", "#a2876a") + shape("M40 -11L62 -8Q54 0 42 1Z", "#d59a8a")) +
      blob("M-42 -28Q0 -60 42 -28Q40 6 26 36Q14 54 0 54Q-14 54 -26 36Q-40 6 -42 -28Z", fur) +
      oval(0, 30, 22, 18, volume(pale, 0.6)) + tufts([[-8, -47, 10], [6, -48, -14]], pale) +
      eyes(-14, 21, 9.5, "#a8690c", m) + browsFor(m, -30, 21, 4) +
      nose(23, "#5a4034", 0.85) + mouth(38, 13, m) +
      shape("M-11 52Q0 60 11 52Q8 76 0 92Q-8 76 -11 52Z", volume(pale), outline(pale)) +
      // Chain of office and the mayor's hat.
      line("M-44 46Q-30 86 0 86Q30 86 44 46", "#f4ca83", 5) + circle(0, 88, 11, volume("#f4ca83"), outline("#b98a34")) + star(0, 88, 7, "#8a5a10") +
      rect(-22, -76, 44, 34, 4, volume("#33304a"), outline("#33304a")) + rect(-32, -46, 64, 9, 4, volume("#33304a"), outline("#33304a")) + rect(-22, -56, 44, 7, 0, "#b8404c");
  },
  raven: (m) => {
    const ink = "#34365a";
    return torso("#262844", "#3b3e66") +
      tufts([[-56, 66, 40], [56, 66, -40], [-48, 84, 30], [48, 84, -30]], "#262844") +
      blob("M-48 -2Q-48 -52 0 -52Q48 -52 48 -2Q46 36 0 42Q-46 36 -48 -2Z", ink) +
      shape("M-14 -50l6 -26 10 22 16 -16 -3 24Z", volume(ink), outline(ink)) +
      eyes(-14, 22, 11.5, "#6d4bb5", m) + browsFor(m, -31, 22, 5, "#0e0d1c") +
      (m === "gloat"
        ? blob("M-18 0Q0 -12 18 0Q6 14 0 16Q-6 14 -18 0Z", "#575a72") + shape("M-13 20Q0 50 13 20Q0 28 -13 20Z", "#454860", outline("#454860"))
        : blob("M-18 0Q0 -12 18 0Q10 28 0 50Q-10 28 -18 0Z", "#575a72") + line("M-11 12Q0 18 11 12", "#262844", 2)) +
      // Treasures it could not leave behind.
      line("M-30 44Q0 70 30 44", "#f4ca83", 3) + shape("M0 60l10 10 -10 16 -10 -16Z", volume("#69d7e8"), outline("#2f8fa0")) +
      glow(46, 40, 22, "#fff0b0", 0.7) + star(46, 40, 11, "#fff3c4");
  },
  lynx: (m, fur = "#d2a368", pale = "#fbeed3", iris = "#8a8a10", mark = "#7b5230") =>
    torso(dark(fur, 0.15), pale) +
    mirror(blob("M18 -36L56 -72Q66 -34 54 -10Z", fur) + shape("M31 -36L51 -57Q54 -38 48 -24Z", "#3a2a28") + line("M56 -72q6 -14 4 -24M56 -72q10 -8 16 -16", INK, 3.5)) +
    blob("M-54 -4Q-52 -52 0 -52Q52 -52 54 -4Q54 30 30 42Q0 52 -30 42Q-54 30 -54 -4Z", fur) +
    mirror(shape("M46 10L68 28 54 27 60 40 42 34Z", volume(pale), outline(pale))) +
    mirror(round(15, 20, 18, 15, pale)) +
    mirror(line("M30 -32q10 2 16 10M26 -42q12 -2 22 8M8 -48l4 14", mark, 3.4) + circle(40, -2, 2.6, mark) + circle(46, 8, 2.2, mark)) +
    eyes(-13, 22, 11, iris, m) + browsFor(m, -30, 22, 4, dark(mark, 0.4)) +
    nose(11, "#b9625c", 0.85) + mouth(23, 15, m, { fangs: true }) + whiskers(18),
  wolf: (m, fur = "#8391ab", pale = "#eef1f6", iris = "#c98b00") =>
    torso(dark(fur, 0.2), pale, { width: 74 }) +
    mirror(blob("M16 -36L48 -84Q62 -46 54 -16Z", fur) + shape("M29 -39L45 -64Q51 -44 47 -28Z", "#3b4258")) +
    blob("M-56 -14Q-34 -58 0 -54Q34 -58 56 -14L72 12 52 10 64 30 38 28Q22 50 0 54Q-22 50 -38 28L-64 30 -52 10 -72 12Z", fur) +
    shape("M-34 8Q-12 4 0 -24Q12 4 34 8Q30 40 0 50Q-30 40 -34 8Z", volume(pale, 0.5)) +
    mirror(shape("M12 -30Q26 -38 40 -28Q26 -24 12 -30Z", light(fur, 0.5))) +
    eyes(-13, 24, 9.5, iris, m) + browsFor(m, -27, 24, 7, "#2b3350") +
    nose(16, "#1f2336", 1.15) + mouth(32, 17, m, { fangs: true }),
  eagle: (m, body = "#6a4730", head = "#fbf7ef", iris = "#c98b00") =>
    torso(body, light(body, 0.18), { width: 80 }) +
    tufts([[-64, 70, 45], [64, 70, -45], [-56, 88, 30], [56, 88, -30], [-30, 44, 20], [30, 44, -20], [0, 48, 0]], head) +
    blob("M-46 -8Q-44 -56 0 -56Q44 -56 46 -8Q44 28 24 42L12 34 0 52 -12 34 -24 42Q-44 28 -46 -8Z", head) +
    eyes(-16, 22, 10, iris, m) +
    brows(m === "hurt" ? -35 : -31, 22, m === "hurt" ? -6 : 8, "#3d2a1c", 5.5) +
    (m === "gloat"
      ? blob("M-18 -6Q0 -20 18 -6Q16 10 6 12Q0 4 -8 10Q-18 6 -18 -6Z", "#f2b33c") + shape("M-12 16Q2 42 14 16Q2 24 -12 16Z", "#d9912a", outline("#d9912a"))
      : blob("M-18 -6Q0 -20 18 -6Q24 22 4 40Q6 22 -6 18Q-18 14 -18 -6Z", "#f2b33c") + line("M-10 8Q0 12 12 8", "#a86a14", 2)),
  owl: (m) => {
    const fur = "#9a714b", pale = "#f3dfba";
    return torso("#7d5a3c", "#d9bb8e") +
      repeat(8, (i) => line(`M${-24 + (i % 4) * 16 + (i > 3 ? 8 : 0)} ${64 + (i > 3 ? 16 : 0)}q7 8 14 0`, "#8a6440", 2.6)) +
      blob("M-56 -10L-62 -74 -26 -48Q0 -56 26 -48L62 -74 56 -10Q60 40 0 48Q-60 40 -56 -10Z", fur) +
      mirror(round(24, -10, 27, 27, pale)) +
      mirror(circle(24, -10, 24, "none", { stroke: "#c9a24a", strokeWidth: 3.4 })) + line("M-4 -14q4 -5 8 0", "#c9a24a", 3.4) +
      eyes(-10, 24, m === "idle" ? 14 : 12, "#e08a12", m) + browsFor(m, -36, 24, 6, "#5a3a22") +
      (m === "gloat" ? shape("M-9 12H9L0 20Z", "#e79b33", outline("#e79b33")) + shape("M-7 24Q0 40 7 24Q0 29 -7 24Z", "#c97f22") : blob("M-10 10Q0 4 10 10L0 32Z", "#e79b33")) +
      // The professor's mortarboard and bow tie.
      blob("M-46 -56L0 -78 46 -56 0 -36Z", "#2a2740") + blob("M-24 -50Q0 -38 24 -50L22 -38Q0 -28 -22 -38Z", "#2a2740") +
      line("M34 -60V-24", "#f4ca83", 3) + circle(34, -20, 6, "#f4ca83", outline("#b98a34")) +
      blob("M0 54L-24 42V68ZM0 54L24 42V68Z", "#b8404c") + circle(0, 54, 6, "#d9505c");
  },
  bear: (m) => {
    const fur = "#87552f", pale = "#dcae80";
    return torso("#6d4324", "#8f613f", { width: 88 }) +
      mirror(round(46, -40, 22, 22, fur) + circle(46, -40, 11, volume("#c28e66"))) +
      blob("M-62 0Q-62 -56 0 -58Q62 -56 62 0Q60 48 0 50Q-60 48 -62 0Z", fur) +
      oval(0, 22, 31, 25, volume(pale, 0.6)) +
      eyes(-12, 26, 8.5, "#4a2a10", m) + browsFor(m, -26, 26, 7, "#3a2210") +
      nose(11, "#2c1a16", 1.5) + mouth(32, 19, m, { fangs: true }) +
      line("M34 -44l12 20M44 -46l8 14", "#d9a184", 3);
  },
  yeti: (m) => {
    const fur = "#eef8fc", skin = "#8fc7e0";
    return mirror(shape("M24 -44C40 -84 74 -86 86 -62C70 -66 58 -54 54 -26Z", volume("#4d7fa8"), outline("#4d7fa8"))) +
      torso("#dcedf6", "#c4e2f0", { width: 94 }) +
      tufts([[-70, 60, 50], [70, 60, -50], [-58, 82, 30], [58, 82, -30]], fur) +
      blob("M0 -64L16 -54 32 -60 38 -44 56 -40 50 -24 66 -10 52 2 62 20 42 24 42 44 22 40 0 56 -22 40 -42 44 -42 24 -62 20 -52 2 -66 -10 -50 -24 -56 -40 -38 -44 -32 -60 -16 -54Z", fur) +
      oval(0, 4, 36, 36, volume(skin, 0.8), outline(skin)) +
      (m === "idle" ? mirror(glow(15, -8, 18, "#5fe0ff", 0.6)) : "") +
      eyes(-8, 16, 8.5, "#1a6ac0", m) + brows(m === "hurt" ? -23 : -20, 16, m === "hurt" ? -5 : 8, "#f4fcff", 7) +
      nose(8, "#3f7291") +
      (m === "idle"
        ? shape("M-19 24Q0 17 19 24L14 36 8 28 2 37 -4 28 -10 37 -14 28Z", "#123350", { stroke: "#123350", strokeWidth: 2 })
        : mouth(24, 20, m, { fangs: true })) +
      // A crown of ice.
      shape("M-34 -54L-28 -92 -12 -68 0 -100 12 -68 28 -92 34 -54Q0 -66 -34 -54Z", linear(["#f4feff", "#8fd8f4", "#3b8fc0"]), { stroke: "#2c6f98", strokeWidth: 2.2 }) +
      circle(0, -66, 5, "#ff6a8a") + circle(-20, -62, 3, "#fff") + circle(20, -62, 3, "#fff");
  },
};
Object.assign(animals, {
  mammoth: (m) => {
    const fur = "#8a5a3c", pale = "#c99a74";
    return torso("#6d4630", pale, { width: 88 }) +
      mirror(round(56, -6, 22, 30, fur) + oval(56, -4, 11, 18, volume("#d59a8a", 0.5))) +
      blob("M-46 -2Q-52 -62 0 -66Q52 -62 46 -2Q40 30 0 34Q-40 30 -46 -2Z", fur) +
      tufts([[-16, -62, 14], [0, -66, 0], [16, -62, -14]], pale) +
      eyes(-18, 20, 9, "#4a2a10", m) + browsFor(m, -33, 20, 5, "#4a2a18") +
      // Trunk and tusks.
      blob("M-13 -2Q-16 40 -6 62Q4 84 26 70Q30 60 20 58Q10 70 8 52Q14 24 13 -2Z", fur) +
      line("M-10 18h20M-9 32h19M-5 46h14", dark(fur, 0.35), 2) +
      mirror(shape("M18 16Q30 58 60 44Q66 34 56 32Q40 44 32 12Z", volume("#fff4da"), outline("#c9b48a"))) +
      (m === "gloat" ? shape("M-24 24Q-18 34 -14 22Z", "#7a2338") : "");
  },
  bat: (m) => {
    const fur = "#5c4a7c", pale = "#c8b4e0";
    return mirror(blob("M26 30Q60 -10 96 6Q82 18 90 34Q72 32 70 52Q54 40 42 58Z", "#43345e") + line("M30 32L92 8M34 40L88 34M38 46L68 52", "#7a68a0", 2)) +
      torso("#4a3a68", pale, { width: 56 }) +
      mirror(blob("M12 -34L40 -92Q66 -50 46 -12Z", fur) + shape("M25 -38L40 -72Q52 -46 40 -26Z", "#d98aa8")) +
      blob("M-48 -2Q-48 -46 0 -46Q48 -46 48 -2Q46 36 0 44Q-46 36 -48 -2Z", fur) +
      oval(0, 18, 26, 20, volume(pale, 0.5)) +
      blush(10, 32, m) + eyes(-12, 19, 11.5, "#c0304a", m) + browsFor(m, -29, 19, 5, "#221a38") +
      nose(8, "#8a4a6a", 0.8) + mouth(24, 17, m, { fangs: true });
  },
  squirrel: (m) => {
    const fur = "#c4602c", pale = "#ffe7c6";
    return blob("M30 90Q104 84 92 10Q86 -50 44 -52Q78 -26 60 6Q40 40 22 64Z", "#d97a3a") + line("M44 70Q82 48 76 6Q72 -24 56 -36", "#ffd0a0", 5, { opacity: 0.7 }) +
      torso(fur, pale, { width: 54 }) +
      mirror(blob("M20 -36L38 -72Q52 -48 42 -20Z", fur) + line("M38 -72q2 -12 -4 -20M38 -72q10 -8 10 -18", "#7a3414", 3.5)) +
      blob("M-48 4Q-50 -46 0 -48Q50 -46 48 4Q56 40 0 44Q-56 40 -48 4Z", fur) +
      mirror(round(22, 20, 22, 17, pale)) + mirror(shape("M8 -30Q26 -40 38 -20Q20 -20 8 -8Z", volume(pale, 0.5))) +
      eyes(-10, 20, 11.5, "#3a2410", m) + browsFor(m, -28, 20, 3, "#6a2c10") +
      nose(9, "#4a2418", 0.8) + mouth(22, 14, m, { teeth: true }) + whiskers(16, "#7a3414") +
      // An acorn it will not share.
      oval(-26, 66, 14, 17, volume("#d9a24a"), outline("#8a5a10")) + blob("M-44 58Q-26 36 -8 58Q-26 66 -44 58Z", "#7a4a24");
  },
  boar: (m) => {
    const fur = "#6a4a42", snout = "#d58f86";
    return torso("#523832", "#8a655a", { width: 86 }) +
      mirror(blob("M24 -36L62 -66Q62 -28 46 -14Z", fur) + shape("M34 -36L54 -53Q53 -34 46 -25Z", snout)) +
      blob("M-56 -6Q-52 -54 0 -56Q52 -54 56 -6Q52 36 24 46Q0 54 -24 46Q-52 36 -56 -6Z", fur) +
      // A bristling mane.
      tufts([[-22, -52, 24], [-8, -58, 8], [8, -58, -8], [22, -52, -24]], "#2e1e1c") +
      eyes(-16, 24, 8.5, "#b8301a", m) + browsFor(m, -28, 24, 8, "#1f1210") +
      oval(0, 20, 27, 20, volume(snout, 0.8), outline(snout)) + mirror(oval(9, 19, 4.5, 7, "#5a2a28")) +
      mirror(shape("M24 36Q46 34 44 10Q36 26 22 26Z", volume("#fff4da"), outline("#c9b48a"))) +
      mouth(46, 14, m);
  },
  dragon: (m) => {
    const scale = "#4fa6a8", belly = "#f1e2a8", horn = "#ffd886";
    return mirror(blob("M30 44Q56 -6 96 0Q84 14 90 30Q74 28 72 48Q58 36 48 62Z", "#2f6f86")) +
      torso(dark(scale, 0.15), belly, { width: 76 }) +
      line("M-16 66h32M-18 80h36M-18 94h36", dark(belly, 0.3), 2.4) +
      mirror(shape("M18 -38Q30 -86 62 -90Q46 -70 46 -30Z", volume(horn), outline("#b98a34"))) +
      mirror(blob("M44 -12L80 -24Q72 -8 78 4L46 8Z", "#2f6f86")) +
      blob("M-50 -12Q-44 -54 0 -54Q44 -54 50 -12Q46 14 34 22Q40 50 0 54Q-40 50 -34 22Q-46 14 -50 -12Z", scale) +
      tufts([[0, -54, 0], [-14, -50, 16], [14, -50, -16]], horn) +
      oval(0, 27, 31, 22, volume(light(scale, 0.25), 0.7), outline(scale)) + mirror(oval(11, 18, 4, 5, "#123c40")) +
      eyes(-14, 23, 11, "#e0a012", m) + browsFor(m, -31, 23, 7, "#163c40") +
      mouth(36, 20, m, { fangs: true }) +
      // Little clouds it breathes.
      mirror(soft(oval(52, 40, 16, 9, "#ffffff", { opacity: 0.8 }) + oval(64, 34, 10, 7, "#ffffff", { opacity: 0.7 }), 1.5));
  },
});
animals.greywolf = (m) => animals.wolf(m, "#5f6678", "#cfd3dc", "#d05a30") + line("M20 -34l14 30", "#e8c0b0", 3.4);
animals.stormeagle = (m) => animals.eagle(m, "#2f3a5c", "#c9d4ea", "#2a7fd0") + line("M52 -70l-14 24h12l-16 28", "#ffe36a", 5);
animals.snowlynx = (m) => animals.lynx(m, "#d6e0ea", "#fbfdff", "#1f7fc0", "#7d8ba6");
// The same faces in the coats of other lands.
const coat = (base, colours) => (m) => recolor(animals[base](m), colours);
const snowy = { sat: 0.18, r: [0.72, 0.28], g: [0.74, 0.3], b: [0.72, 0.38] };
animals.snowhare = coat("hare", { sat: 0.3, r: [0.8, 0.12], g: [0.9, 0.14], b: [0.85, 0.24] });
animals.snowfox = coat("fox", snowy);
animals.snowowl = coat("owl", snowy);
animals.moonwolf = (m) => animals.wolf(m, "#4a4f8a", "#cfd0f4", "#9affd8");
animals.auroraibex = coat("ibex", { hue: 125, sat: 0.9, b: [1, 0.08] });
animals.steammarmot = coat("marmot", { hue: -22, sat: 1.25, g: [0.88, 0] });
animals.emberbadger = coat("badger", { sat: 0.6, r: [1.1, 0.14], g: [0.72, 0.04], b: [0.5, 0] });
animals.lavabear = coat("bear", { hue: -24, sat: 1.5, r: [1.1, 0.05], g: [0.75, 0] });
animals.firelynx = (m) => animals.lynx(m, "#d8622a", "#ffdca8", "#ffd21f", "#8a2c14");
animals.fireyeti = coat("yeti", { hue: 165, sat: 1.1 });

const backs = {
  marmot: ["#a5d6c8", "#3c6d74"], hare: ["#c4ddf2", "#54789c"], fox: ["#f7cf8e", "#9c5a48"], badger: ["#9ca6c0", "#3b3f5e"], ibex: ["#ecd69c", "#75603f"],
  raven: ["#c6b4ea", "#493d72"], lynx: ["#b0dcd4", "#3a5d70"], wolf: ["#b6cce6", "#344a6e"], eagle: ["#cdeafb", "#4b7fae"], owl: ["#f0ca98", "#6b4a3c"],
  bear: ["#dab08a", "#5d3b34"], greywolf: ["#8a93b8", "#25294a"], stormeagle: ["#7f8fc4", "#1d2650"], snowlynx: ["#a8d8ee", "#2a4f80"], yeti: ["#8fd0ee", "#173a63"],
  snowhare: ["#a8f0d0", "#27406a"], snowfox: ["#c0b4f0", "#2a2c66"], snowowl: ["#98e4e0", "#233a62"], moonwolf: ["#b79cf0", "#241c50"], auroraibex: ["#9af0c4", "#3a2a6a"],
  steammarmot: ["#ffd9b0", "#7a4a5a"], emberbadger: ["#ffc07a", "#6a2a30"], lavabear: ["#ffb070", "#5a1c24"], firelynx: ["#ffe08a", "#7a3020"], fireyeti: ["#ffc890", "#702838"],
  mammoth: ["#d8c8ee", "#54487e"], bat: ["#f0b6c8", "#4a2a5c"], squirrel: ["#c4e0a8", "#4a6a4a"], boar: ["#f2c49a", "#6a3430"], dragon: ["#c8d4ff", "#33306a"],
};
const bosses = ["ibex", "owl", "yeti", "dragon", "auroraibex", "fireyeti"];

function medallion(name, mood) {
  reseed(name.length * 97 + 5);
  const [top, bottom] = backs[name];
  const boss = bosses.includes(name);
  const ring = boss ? ["#ffb3a8", "#b8404c", "#ffd3a0"] : ["#fff0c8", "#d6a24c", "#ffe2a4"];
  const disc = "M4 100a96 96 0 1 0 192 0a96 96 0 1 0 -192 0Z";
  let scene = rect(0, 0, 200, 200, 0, linear(mood === "hurt" ? [k.mix(top, "#d9505c", 0.5), dark(bottom, 0.2)] : [top, bottom]));
  // Rays behind a gloating face, snow and peaks behind the rest.
  if (mood === "gloat") scene += repeat(12, (i) => shape(`M100 100L${100 + Math.cos(i / 1.91) * 150} ${100 + Math.sin(i / 1.91) * 150}L${100 + Math.cos(i / 1.91 + 0.22) * 150} ${100 + Math.sin(i / 1.91 + 0.22) * 150}Z`, "#fff6d0", { opacity: 0.24 }));
  scene += glow(70, 52, 80, "#ffffff", 0.32);
  scene += l.mountain(40, 168, 150, 100, dark(bottom, 0.05), { snow: light(top, 0.6), haze: bottom }) + l.mountain(170, 172, 130, 82, dark(bottom, 0.15), { snow: light(top, 0.5), haze: bottom });
  scene += l.forest(200, 178, 10, 40, dark(bottom, 0.4), { snow: light(top, 0.35), wave: 5 });
  scene += repeat(26, () => circle(random() * 200, random() * 150, 0.8 + random() * 1.8, "#fff", { opacity: 0.35 + random() * 0.4 }));
  const face = group(`translate(100 ${mood === "hurt" ? 116 : 112}) ${mood === "hurt" ? "rotate(-7)" : ""}`, soft(oval(0, 82, 70, 18, "#06101f", { opacity: 0.4 }), 5) + animals[name](mood));
  let body = clip(disc, scene + face + circle(100, 100, 96, radial([["#000000", 0.72, 0], ["#06101f", 1, 0.5]])));
  if (mood === "hurt")
    body += group("translate(158 62)", shape("M0 -14Q11 2 7 8Q0 15 -7 8Q-11 2 0 -14Z", linear(["#d8f4ff", "#6cbfe8"]), { stroke: "#2d6f96", strokeWidth: 2 })) + star(42, 46, 13, "#fff3a8") + star(58, 30, 7, "#fff3a8");
  body += circle(100, 100, 95, "none", { stroke: "#1a1530", strokeWidth: 9 });
  body += circle(100, 100, 95, "none", { stroke: linear(ring, 0, 0, 1, 1), strokeWidth: 5.5 });
  body += circle(100, 100, 91, "none", { stroke: "#ffffff", strokeWidth: 1, opacity: 0.4 });
  if (boss) body += repeat(8, (i) => circle(100 + Math.cos((i * Math.PI) / 4 + 0.4) * 95, 100 + Math.sin((i * Math.PI) / 4 + 0.4) * 95, 4, "#ffe2a4", { stroke: "#7a4a14", strokeWidth: 1.2 }));
  return body;
}

module.exports = () => {
  for (const name of Object.keys(animals))
    for (const mood of ["idle", "hurt", "gloat"]) save("foe_" + name + "_" + mood, 200, 200, () => medallion(name, mood), { scale: 1.5 });
};
