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
  /** Layers that move together when dragged. */
  run?: number[];
  ref?: { pile: "rack" | "cell"; index: number; tile?: number };
}

export interface Scene {
  title: string;
  layers: Layer[];
}

export const ink = "#12273c",
  cream = "#fff8e6",
  gold = "#f4ca83",
  muted = "#b1cbd9",
  red = "#ef6a6a",
  green = "#8fd694";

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
    const limit = Math.max(6, Math.floor(w / (size * 0.58)));
    const lines: string[] = [""];
    for (const word of value.split(" ")) {
      const last = lines[lines.length - 1];
      if (!last) lines[lines.length - 1] = word;
      else if (last.length + word.length < limit) lines[lines.length - 1] = last + " " + word;
      else lines.push(word);
    }
    lines.forEach((line, i) => text(line, x, y + i * (size + 5), w, size, color, id, align));
    return lines.length * (size + 5);
  }
  type Tone = "primary" | "secondary" | "danger" | "off";
  const tones: Record<Tone, [Box, string]> = {
    primary: [{ fill: "#ffe0a3", to: "#eeb35f", stroke: "#fff0cd", radius: 10 }, ink],
    secondary: [{ fill: "#2c4c6a", to: "#1f3751", stroke: "#53738c", radius: 10 }, cream],
    danger: [{ fill: "#a94452", to: "#7c2c40", stroke: "#e38b91", radius: 10 }, cream],
    off: [{ fill: "#1c2f45", stroke: "#33495f", radius: 10 }, "#6f8799"],
  };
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
    const [style, color] = tones[fn ? tone : "off"];
    const id = bind(fn);
    box(x, y + 3, w, h, { fill: "#06152466", radius: 10 });
    box(x, y, w, h, style, id);
    text(label, x, y + (h - size - 8) / 2, w, size, color, id);
    return id;
  }
  const panel = (x: number, y: number, w: number, h: number, stroke = "#3f5d78") => {
    box(x, y + 4, w, h, { fill: "#06152455", radius: 14 });
    box(x, y, w, h, { fill: "#162c47ee", to: "#0f2138ee", stroke, radius: 14 });
  };
  function bar(x: number, y: number, w: number, value: number, max: number, color: string) {
    box(x, y, w, 14, { fill: "#08182a", stroke: "#33495f", radius: 7 });
    const part = Math.max(0, Math.min(1, value / Math.max(1, max)));
    if (part > 0) box(x + 2, y + 2, Math.max(10, (w - 4) * part), 10, { fill: color, radius: 5 });
    text(value + " / " + max, x, y - 3, w, 11, cream);
  }
  return { layers, actions, bind, box, image, text, paragraph, button, panel, bar };
}

export type Canvas = ReturnType<typeof canvas>;
