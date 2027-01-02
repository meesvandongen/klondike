// A small SVG painting kit: soft light, outlines and texture on vector shapes.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const out = path.join(__dirname, "../../desktop/art/word");
fs.mkdirSync(out, { recursive: true });
// Lettering uses the game's own typeface, so point the renderer at it first.
const fonts = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "lettertop-art-")), "fonts.conf");
fs.writeFileSync(
  fonts,
  `<?xml version="1.0"?><fontconfig><include ignore_missing="yes">/etc/fonts/fonts.conf</include><dir>${out}</dir></fontconfig>`,
);
process.env.FONTCONFIG_FILE = fonts;
const sharp = require("sharp");

let seed = 4211;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const reseed = (value) => (seed = value);
const between = (a, b) => a + random() * (b - a);

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** Blend two colours; t = 0 gives a. */
const mix = (a, b, t) =>
  "#" +
  hex(a)
    .map((v, i) =>
      Math.round(v + (hex(b)[i] - v) * t)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
const light = (c, t = 0.35) => mix(c, "#fff6e4", t);
const dark = (c, t = 0.35) => mix(c, "#0c1426", t);

// Gradients and filters are gathered while a picture is drawn.
let defs = [];
let counter = 0;
function def(make) {
  const id = "d" + ++counter;
  defs.push(make(id));
  return "url(#" + id + ")";
}
const stops = (colors) =>
  colors
    .map((c, i) => {
      const [color, offset, opacity] = Array.isArray(c) ? c : [c];
      return `<stop offset="${offset ?? i / (colors.length - 1)}" stop-color="${color}" stop-opacity="${opacity ?? 1}"/>`;
    })
    .join("");
const linear = (colors, x1 = 0, y1 = 0, x2 = 0, y2 = 1) =>
  def((id) => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(colors)}</linearGradient>`);
const radial = (colors, cx = 0.5, cy = 0.5, r = 0.5) =>
  def((id) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops(colors)}</radialGradient>`);
const blur = (amount) =>
  def((id) => `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${amount}"/></filter>`);

/** Rounded volume: lit from the upper left, shaded lower right. */
const volume = (c, strength = 1) =>
  radial(
    [
      [light(c, 0.32 * strength), 0],
      [c, 0.55],
      [dark(c, 0.34 * strength), 1],
    ],
    0.36,
    0.28,
    0.82,
  );

const attrs = (o = {}) =>
  Object.entries(o)
    .map(([k, v]) => ` ${k.replace(/[A-Z]/g, (l) => "-" + l.toLowerCase())}="${v}"`)
    .join("");
const rect = (x, y, w, h, r, fill, o) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${attrs(o)}/>`;
const circle = (x, y, r, fill, o) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${attrs(o)}/>`;
const oval = (x, y, rx, ry, fill, o) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"${attrs(o)}/>`;
const shape = (d, fill, o) =>
  `<path d="${d}" fill="${fill}" stroke-linejoin="round" stroke-linecap="round"${attrs(o)}/>`;
const line = (d, stroke, width, o) =>
  shape(d, "none", { stroke, strokeWidth: width, ...o });
const group = (transform, body, o) => `<g transform="${transform}"${attrs(o)}>${body}</g>`;
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const mirror = (body, axis = 0) => body + group(`translate(${2 * axis} 0) scale(-1 1)`, body);
const glow = (x, y, r, color, opacity = 0.6) =>
  circle(x, y, r, radial([[color, 0, opacity], [color, 1, 0]]));
const soft = (body, amount) => `<g filter="${blur(amount)}">${body}</g>`;
/** The same drawing in other colours: turn the hue, then scale and lift red, green and blue. */
const recolor = (body, { hue = 0, sat = 1, r = [1, 0], g = [1, 0], b = [1, 0] }) =>
  `<g filter="${def(
    (id) =>
      `<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feColorMatrix type="hueRotate" values="${hue}"/><feColorMatrix type="saturate" values="${sat}"/><feComponentTransfer>${[["R", r], ["G", g], ["B", b]]
        .map(([c, [slope, lift]]) => `<feFunc${c} type="linear" slope="${slope}" intercept="${lift}"/>`)
        .join("")}</feComponentTransfer></filter>`,
  )}">${body}</g>`;
const clip = (d, body) => {
  const id = "c" + ++counter;
  defs.push(`<clipPath id="${id}"><path d="${d}"/></clipPath>`);
  return `<g clip-path="url(#${id})">${body}</g>`;
};
const roundedPath = (x, y, w, h, r) =>
  `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
const star = (x, y, r, color) =>
  group(
    `translate(${x} ${y}) scale(${r})`,
    shape("M0 -1L.2 -.2 1 0 .2 .2 0 1 -.2 .2 -1 0 -.2 -.2Z", color),
  );
const text = (x, y, value, size, fill, o) =>
  `<text x="${x}" y="${y}" font-family="'Baloo 2'" font-size="${size}" font-weight="bold" text-anchor="middle" fill="${fill}"${attrs(o)}>${value}</text>`;

const tasks = [];
/** `draw` builds the picture; gradients it makes are collected around it. */
function save(name, w, h, draw, { scale = 2, jpeg = false, dir = out } = {}) {
  defs = [];
  counter = 0;
  const body = draw();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w * scale)}" height="${Math.round(h * scale)}" viewBox="0 0 ${w} ${h}"><defs>${defs.join("")}</defs>${body}</svg>`;
  const image = sharp(Buffer.from(svg), { limitInputPixels: false });
  fs.mkdirSync(dir, { recursive: true });
  tasks.push(
    (jpeg
      ? image.flatten({ background: "#101d35" }).jpeg({ quality: 86, mozjpeg: true })
      : image.png({ palette: true, colours: 256, quality: 95, effort: 8, compressionLevel: 9 })
    ).toFile(path.join(dir, name + (jpeg ? ".jpg" : ".png"))),
  );
}
const done = () => Promise.all(tasks);

module.exports = {
  random, reseed, between, mix, light, dark, linear, radial, blur, volume, rect, circle, oval,
  shape, line, group, repeat, mirror, glow, soft, recolor, clip, roundedPath, star, text, save, done,
};
