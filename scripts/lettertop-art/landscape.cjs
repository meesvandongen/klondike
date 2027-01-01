// Mountains, forests, skies and the things that live in them.
const k = require("./kit.cjs");
const { random, between, mix, light, dark, linear, shape, line, rect, circle, oval, glow, soft, group, repeat } = k;

const path = (points) => "M" + points.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L");

/** A jagged crest between two points, by midpoint displacement. */
function crest(from, to, rough, depth) {
  if (!depth) return [from];
  const mid = [(from[0] + to[0]) / 2 + between(-0.08, 0.08) * (to[0] - from[0]), (from[1] + to[1]) / 2 + between(-1, 1) * rough];
  return [...crest(from, mid, rough * 0.55, depth - 1), ...crest(mid, to, rough * 0.55, depth - 1)];
}

/** One mountain with a lit face, a shaded face and broken snow. */
function mountain(x, y, w, h, color, { snow = "#f4f9ff", cap = 0.34, haze } = {}) {
  const peak = [x, y - h];
  const left = [x - w / 2, y];
  const right = [x + w / 2, y];
  const west = [...crest(left, peak, h * 0.07, 5), peak];
  const east = [...crest(peak, right, h * 0.07, 5), right];
  const spine = [peak, ...crest(peak, [x + w * 0.08, y], w * 0.06, 5).slice(1), [x + w * 0.08, y]];
  let body = shape(path([...west, ...east.slice(1)]) + "Z", linear([light(color, 0.12), color, dark(color, 0.12)]));
  body += shape(path(spine) + "L" + right.join(" ") + path([...east].reverse()).replace("M", "L") + "Z", dark(color, 0.3), { opacity: 0.72 });
  if (snow) {
    const line_ = y - h + h * cap;
    const above = (p) => p[1] <= line_;
    const west_ = west.filter(above);
    const east_ = east.filter(above);
    if (west_.length && east_.length) {
      const a = west_[0];
      const b = east_[east_.length - 1];
      const teeth = [];
      for (let i = 1; i < 9; i++) {
        const t = i / 9;
        teeth.push([b[0] + (a[0] - b[0]) * t, b[1] + (a[1] - b[1]) * t + (i % 2 ? between(0.05, 0.16) * h : between(-0.03, 0.02) * h)]);
      }
      body += shape(path([...west_, ...east_, ...teeth]) + "Z", snow);
      const shadow = spine.filter(above);
      body += shape(path([...shadow, ...teeth.filter((p) => p[0] > x), b, ...[...east_].reverse()]) + "Z", mix(snow, color, 0.45), { opacity: 0.85 });
    }
    // Snow lying in the gullies below the cap.
    body += repeat(9, () => {
      const t = between(cap * 0.7, cap * 1.7);
      const px = x + between(-0.28, 0.1) * w * t;
      const py = y - h + h * t;
      return shape(`M${px} ${py}l${between(-14, -4)} ${between(18, 46)} ${between(7, 11)} ${between(-20, -8)}Z`, snow, { opacity: 0.55 });
    });
  }
  if (haze) body += shape(path([...west, ...east.slice(1)]) + "Z", linear([[haze, 0.25, 0], [haze, 1, 0.85]]));
  return body;
}

function pine(x, base, s, color, snow) {
  const tiers = [
    [0.0, 0.5, 0.4],
    [0.22, 0.38, 0.33],
    [0.44, 0.27, 0.27],
    [0.66, 0.16, 0.22],
  ];
  let body = rect(x - s * 0.035, base - s * 0.14, s * 0.07, s * 0.16, 1, dark(color, 0.4));
  for (const [up, half, tall] of tiers) {
    const y = base - s * 0.1 - s * up;
    const d = `M${x} ${y - s * tall}Q${x + half * s * 0.35} ${y - s * tall * 0.4} ${x + half * s * 0.62} ${y}Q${x + half * s * 0.25} ${y - s * 0.04} ${x} ${y + s * 0.015}Q${x - half * s * 0.25} ${y - s * 0.04} ${x - half * s * 0.62} ${y}Q${x - half * s * 0.35} ${y - s * tall * 0.4} ${x} ${y - s * tall}Z`;
    body += shape(d, linear([light(color, 0.1), color, dark(color, 0.25)], 0, 0, 1, 0.3));
    if (snow)
      body += shape(`M${x} ${y - s * tall}Q${x - half * s * 0.18} ${y - s * tall * 0.52} ${x - half * s * 0.4} ${y - s * tall * 0.2}Q${x - half * s * 0.14} ${y - s * tall * 0.34} ${x} ${y - s * tall * 0.26}Q${x + half * s * 0.1} ${y - s * tall * 0.36} ${x + half * s * 0.22} ${y - s * tall * 0.34}Z`, snow, { opacity: 0.92 });
  }
  return body;
}

function forest(width, y, count, size, color, { snow, wave = 14, from = 0 } = {}) {
  const trees = [];
  for (let i = 0; i < count; i++) {
    const x = from + (i + between(-0.4, 0.4)) * ((width - from) / count);
    trees.push([x, y + Math.sin(x * 0.012) * wave + between(-6, 12), size * between(0.6, 1.25)]);
  }
  trees.sort((a, b) => a[1] - b[1]);
  return trees.map(([x, base, s]) => pine(x, base, s, color, snow)).join("");
}

function hills(width, height, y, amp, color, { top = 0.14, bumps = 6 } = {}) {
  let d = `M0 ${height}V${y}`;
  const step = width / bumps;
  for (let i = 0; i < bumps; i++)
    d += `Q${step * (i + 0.5)} ${y + (i % 2 ? amp : -amp) * between(0.4, 1.2)} ${step * (i + 1)} ${y + between(-amp, amp) * 0.4}`;
  return shape(d + `V${height}Z`, linear([light(color, top), color, dark(color, 0.22)]));
}

const cloud = (x, y, s, color, opacity = 0.7) =>
  soft(
    group(
      `translate(${x} ${y}) scale(${s})`,
      oval(0, 0, 70, 16, color) + circle(-24, -8, 20, color) + circle(8, -15, 28, color) + circle(40, -6, 18, color),
      { opacity },
    ),
    2.4,
  );

const stars = (width, height, count) =>
  repeat(count, () => circle(random() * width, random() * height, between(0.4, 1.6), "#e8f2ff", { opacity: between(0.35, 1) })) +
  repeat(Math.ceil(count / 22), () => {
    const x = random() * width,
      y = random() * height * 0.8,
      r = between(3, 8);
    return glow(x, y, r * 2.4, "#ffe9b8", 0.5) + k.star(x, y, r, "#fff3d2");
  });

const sun = (x, y, r, color = "#ffd591") =>
  glow(x, y, r * 7, color, 0.55) + glow(x, y, r * 2.4, "#fff0c4", 0.8) + circle(x, y, r, linear(["#fff8de", color]));

const moon = (x, y, r) =>
  glow(x, y, r * 4.5, "#cfe6ff", 0.38) +
  circle(x, y, r, linear(["#fbfdff", "#c9dcf2"], 0, 0, 1, 1)) +
  circle(x - r * 0.3, y - r * 0.2, r * 0.18, "#b3c9e4", { opacity: 0.7 }) +
  circle(x + r * 0.28, y + r * 0.3, r * 0.26, "#b3c9e4", { opacity: 0.6 }) +
  circle(x + r * 0.35, y - r * 0.38, r * 0.1, "#b3c9e4", { opacity: 0.7 });

function cabin(x, y, s, { roof = "#8c3b3f", smoke = true } = {}) {
  let b = oval(0, 1, 44, 6, "#06101f", { opacity: 0.35 });
  if (smoke) b += soft(circle(20, -58, 5, "#d9e6f2", { opacity: 0.55 }) + circle(26, -70, 7, "#d9e6f2", { opacity: 0.4 }) + circle(35, -84, 9, "#d9e6f2", { opacity: 0.25 }), 2);
  b += rect(14, -52, 10, 18, 1, "#4a3a44");
  b += rect(-30, -30, 60, 30, 1, linear(["#8a5a3a", "#5d3a2a"]));
  b += repeat(4, (i) => line(`M-30 ${-24 + i * 7}H30`, "#43281d", 1, { opacity: 0.6 }));
  b += shape("M-38 -27L0 -58 38 -27 32 -24 0 -49 -32 -24Z", dark(roof, 0.15));
  b += shape("M-32 -27L0 -52 32 -27Z", "#6d4530");
  b += shape("M-40 -28L0 -62 40 -28 36 -26 0 -55 -36 -26Z", "#f2f7ff");
  for (const wx of [-19, 9]) b += glow(wx + 5, -14, 22, "#ffc764", 0.55) + rect(wx, -20, 10, 11, 1, linear(["#ffe9a8", "#ffb44e"])) + line(`M${wx + 5} -20v11M${wx} -14.5h10`, "#5d3a2a", 1.2);
  b += rect(-5, -17, 10, 17, 1, "#3d251c") + circle(2, -8, 1, "#ffd27a");
  return group(`translate(${x} ${y}) scale(${s})`, b);
}

const bird = (x, y, s, color = "#12233d") =>
  line(`M${x - 9 * s} ${y}q${5 * s} ${-5 * s} ${9 * s} 0q${4 * s} ${-5 * s} ${9 * s} 0`, color, 1.6 * s);

const flag = (x, y, s, color = "#d9505c") =>
  group(
    `translate(${x} ${y}) scale(${s})`,
    line("M0 0V-42", "#4a3226", 3) +
      shape("M1 -42Q14 -47 26 -38Q36 -31 44 -34L40 -20Q30 -17 22 -23Q12 -30 1 -26Z", linear([light(color, 0.2), dark(color, 0.2)])) +
      circle(0, -43, 2.6, "#ffd27a"),
  );

module.exports = { mountain, pine, forest, hills, cloud, stars, sun, moon, cabin, bird, flag };
