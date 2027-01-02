// A dictionary as a minimal word graph (see scripts/build-words.cjs).
// Each edge is one number: letter · ends a word · familiar word · last · child.
export type Lang = "nl" | "en";

export interface Dictionary {
  edges: Uint32Array;
  root: number;
}

export const END = 32;
export const COMMON = 64;
export const LAST = 128;

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

// Lynx has no atob, so decode base64 here.
export function decode(base64: string): Dictionary {
  const value = new Uint8Array(128);
  for (let i = 0; i < 64; i++) value[alphabet.charCodeAt(i)] = i;
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  const bytes = new Uint8Array((base64.length / 4) * 3 - padding);
  for (let i = 0, o = 0; i < base64.length; i += 4) {
    const n =
      (value[base64.charCodeAt(i)] << 18) |
      (value[base64.charCodeAt(i + 1)] << 12) |
      (value[base64.charCodeAt(i + 2)] << 6) |
      value[base64.charCodeAt(i + 3)];
    // Writes past the end of a typed array are ignored.
    bytes[o++] = n >> 16;
    bytes[o++] = n >> 8;
    bytes[o++] = n;
  }
  const edges = new Uint32Array(bytes.buffer, 0, bytes.length >> 2);
  return { edges, root: edges[0] };
}

/** The edge for `letter` (0–25) in the list starting at `node`, or 0. */
export function child(dict: Dictionary, node: number, letter: number): number {
  if (!node) return 0;
  for (let i = node; ; i++) {
    const edge = dict.edges[i];
    const at = edge & 31;
    if (at === letter) return edge;
    if (at > letter || edge & LAST) return 0;
  }
}

function find(dict: Dictionary, word: string): number {
  let node = dict.root;
  let edge = 0;
  for (let i = 0; i < word.length; i++) {
    edge = child(dict, node, word.charCodeAt(i) - 65);
    if (!edge) return 0;
    node = edge >>> 8;
  }
  return edge;
}

/** One most people know, as opposed to merely correct. */
export function isFamiliar(dict: Dictionary, word: string): boolean {
  return !!(find(dict, word) & COMMON);
}

/** Words are upper case A–Z. */
export function isWord(dict: Dictionary, word: string): boolean {
  return !!(find(dict, word) & END);
}
