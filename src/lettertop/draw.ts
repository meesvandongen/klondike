// Drawing primitives for the layered views: every host paints the same list of
// images, boxes and single lines of text on a 900 × 700 table.
export interface Box {
  fill: string;
  /** Second colour of a top-to-bottom gradient. */
  to?: string;
  stroke?: string;
  line?: number;
  radius?: number;
}

export interface Layer {
  x: number;
  y: number;
  w: number;
  h: number;
  id: number | null;
  art?: string;
  box?: Box;
  text?: string;
  size?: number;
  color?: string;
  align?: "left";
  alpha?: number;
  /** Art to show while the pointer is on this layer's button or card. */
  over?: string;
  /** An untappable layer that moves along with a hovered one. */
  group?: number;
  /** A gentle loop the host may animate. */
  motion?: "float" | "pulse" | "glow";
  /** Layers that move together when dragged. */
  run?: number[];
  ref?: { pile: "rack" | "cell"; index: number; tile?: number };
}

export interface Scene {
  title: string;
  layers: Layer[];
  /** Falling snow, for hosts that can animate it cheaply. */
  weather?: "snow" | "blizzard";
}

export interface Tip {
  title: string;
  body?: string;
  art?: string;
  note?: string;
}

/** What happens to a button, card or tile under the pointer. */
export interface Hover {
  lift?: number;
  grow?: number;
  halo?: boolean;
  /** Outline it, for squares that should not move. */
  ring?: boolean;
  tip?: Tip;
}

export const ink = "#12273c",
  cream = "#fff8e6",
  gold = "#f4ca83",
  muted = "#b1cbd9",
  red = "#ef6a6a",
  green = "#8fd694";

function wrap(value: string, w: number, size: number) {
  const limit = Math.max(6, Math.floor(w / (size * 0.58)));
  const lines: string[] = [""];
  for (const word of value.split(" ")) {
    const last = lines[lines.length - 1];
    if (!last) lines[lines.length - 1] = word;
    else if (last.length + word.length < limit) lines[lines.length - 1] = last + " " + word;
    else lines.push(word);
  }
  return lines;
}

export function canvas() {
  const layers: Layer[] = [];
  const actions: (() => void)[] = [];
  const bind = (fn?: (() => void) | null) => (fn ? actions.push(fn) - 1 : null);
  function box(x: number, y: number, w: number, h: number, style: Box, id: number | null = null) {
    const layer: Layer = { x, y, w, h, id, box: style };
    layers.push(layer);
    return layer;
  }
  function image(art: string, x: number, y: number, w: number, h: number, id: number | null = null) {
    const layer: Layer = { x, y, w, h, id, art: "word/" + art };
    layers.push(layer);
    return layer;
  }
  function text(
    value: string | number,
    x: number,
    y: number,
    w: number,
    size: number,
    color = cream,
    id: number | null = null,
    align?: "left",
  ) {
    const layer: Layer = { x, y, w, h: size + 8, id, text: String(value), size, color, align };
    layers.push(layer);
    return layer;
  }
  // Hosts draw single lines, so break paragraphs here.
  function paragraph(
    value: string,
    x: number,
    y: number,
    w: number,
    size: number,
    color = cream,
    id: number | null = null,
    align?: "left",
  ) {
    const lines = wrap(value, w, size);
    lines.forEach((line, i) => text(line, x, y + i * (size + 5), w, size, color, id, align));
    return lines.length * (size + 5);
  }
  const hovers = new Map<number, Hover>();
  const hover = (id: number | null, spec: Hover) => {
    if (id != null) hovers.set(id, { ...hovers.get(id), ...spec });
  };
  /** Let every layer drawn since `start` move with button `id`. */
  const claim = (start: number, id: number | null) => {
    if (id == null) return;
    for (let i = start; i < layers.length; i++) if (layers[i].id == null) layers[i].group = id;
  };
  type Tone = "primary" | "secondary" | "danger" | "off";
  const tones: Record<Tone, string> = { primary: ink, secondary: cream, danger: cream, off: "#7d93a8" };
  function button(
    label: string,
    x: number,
    y: number,
    w: number,
    fn: (() => void) | null,
    tone: Tone = "secondary",
    h = 38,
    size = 14,
  ) {
    const kind: Tone = fn ? tone : "off";
    const id = bind(fn);
    // A bevelled face in three slices: two caps and a stretched middle.
    const cap = Math.min(w / 2, (h * 18) / 44);
    const slice = (part: string, left: number, width: number) => {
      const layer = image("btn_" + kind + "_" + part, left, y, width, h + 3, id);
      if (fn) layer.over = "word/btn_" + kind + "_hover_" + part;
    };
    slice("l", x, cap);
    slice("m", x + cap - 0.6, w - 2 * cap + 1.2);
    slice("r", x + w - cap, cap);
    text(label, x, y + (h - size - 8) / 2 - 0.5, w, size, tones[kind], id);
    hover(id, { lift: 2 });
    return id;
  }
  type Frame = "wood" | "gold" | "danger" | "parchment";
  /** A framed panel from nine slices, so its corners never stretch. */
  function panel(x: number, y: number, w: number, h: number, frame: Frame = "wood", id: number | null = null) {
    const c = Math.min(22, w / 2, h / 2);
    box(x + 3, y + 7, w - 6, h - 4, { fill: "#04101e66", radius: 18 });
    const xs = [x, x + c - 0.6, x + w - c];
    const ys = [y, y + c - 0.6, y + h - c];
    const ws = [c, w - 2 * c + 1.2, c];
    const hs = [c, h - 2 * c + 1.2, c];
    // Middle and edges first, so the corners cover the seams.
    for (const slice of ["11", "01", "10", "12", "21", "00", "02", "20", "22"]) {
      const row = +slice[0];
      const col = +slice[1];
      if (ws[col] > 0 && hs[row] > 0) image("panel_" + frame + "_" + slice, xs[col], ys[row], ws[col], hs[row], id);
    }
  }
  function bar(x: number, y: number, w: number, value: number, max: number, color: string, ghost = value) {
    box(x - 1, y - 1, w + 2, 18, { fill: "#d8a95c", to: "#7a5428", radius: 9 });
    box(x + 1, y + 1, w - 2, 14, { fill: "#08182a", radius: 7 });
    const part = Math.max(0, Math.min(1, value / Math.max(1, max)));
    // What was just lost, draining away behind.
    const trail = Math.max(0, Math.min(1, ghost / Math.max(1, max)));
    if (trail > part) box(x + 2, y + 2, (w - 4) * trail, 12, { fill: "#b96a55", radius: 6 });
    if (part > 0) {
      const filled = Math.max(10, (w - 4) * part);
      box(x + 2, y + 2, filled, 12, { fill: color, radius: 6 });
      box(x + 6, y + 3.5, Math.max(2, filled - 8), 3, { fill: "#ffffff55", radius: 1.5 });
    }
    text(value + " / " + max, x, y - 2, w, 11, cream);
  }

  /**
   * Lift, light and explain whatever is under the pointer. `ease` runs from 0
   * to 1 after the pointer arrives; `tip` is drawn once it has rested there.
   */
  function point(id: number, ease: number, explain: boolean) {
    const spec = hovers.get(id);
    if (!spec) return;
    const mine = layers.filter((l) => l.id === id || l.group === id);
    if (!mine.length) return;
    const left = Math.min(...mine.map((l) => l.x));
    const top = Math.min(...mine.map((l) => l.y));
    const right = Math.max(...mine.map((l) => l.x + l.w));
    const bottom = Math.max(...mine.map((l) => l.y + l.h));
    const cx = (left + right) / 2;
    const cy = (top + bottom) / 2;
    const grow = 1 + (spec.grow ?? 0) * ease;
    for (const l of mine) {
      if (l.over) l.art = l.over;
      l.x = cx + (l.x - cx) * grow;
      l.y = cy + (l.y - cy) * grow - (spec.lift ?? 0) * ease;
      l.w *= grow;
      l.h *= grow;
      if (l.size) l.size *= grow;
    }
    if (spec.halo) {
      const size = Math.max(right - left, bottom - top) * 1.9;
      const halo: Layer = { x: cx - size / 2, y: cy - size / 2, w: size, h: size, id: null, art: "word/halo", alpha: 0.75 * ease };
      layers.splice(layers.indexOf(mine[0]), 0, halo);
    }
    if (spec.ring) {
      const ring: Layer = { x: left, y: top, w: right - left, h: bottom - top, id: null, box: { fill: "#fff1c033", stroke: gold, line: 2, radius: 8 } };
      layers.splice(layers.indexOf(mine[mine.length - 1]) + 1, 0, ring);
    }
    if (spec.tip && explain) tooltip(spec.tip, left, top, right, bottom);
  }
  function tooltip(tip: Tip, left: number, top: number, right: number, bottom: number) {
    const w = 238;
    const inner = w - 28 - (tip.art ? 46 : 0);
    const titleLines = wrap(tip.title, inner, 14);
    const bodyLines = tip.body ? wrap(tip.body, w - 28, 12) : [];
    const head = Math.max(tip.art ? 44 : 0, titleLines.length * 19);
    const h = 28 + head + bodyLines.length * 17 + (tip.note ? 20 : 0);
    const x = Math.max(6, Math.min(894 - w, (left + right - w) / 2));
    const y = bottom + 8 + h <= 694 ? bottom + 8 : Math.max(6, top - h - 8);
    panel(x, y, w, h, "parchment");
    if (tip.art) image(tip.art, x + 12, y + 11, 40, 40);
    const tx = x + 14 + (tip.art ? 46 : 0);
    titleLines.forEach((line, i) =>
      text(line, tx, y + 11 + (head - titleLines.length * 19) / 2 + i * 19, inner, 14, ink, null, "left"),
    );
    bodyLines.forEach((line, i) => text(line, x + 14, y + 15 + head + i * 17, w - 28, 12, "#4c3a28", null, "left"));
    if (tip.note) text(tip.note, x + 14, y + h - 25, w - 28, 11, "#9a4a28", null, "left");
  }
  return { layers, actions, bind, box, image, text, paragraph, button, panel, bar, hover, hovers, claim, point };
}

export type Canvas = ReturnType<typeof canvas>;
