// Solvers behind every winnable deal, listed or made while playing. Each takes a freshly dealt game
// state and returns the moves that win it, or null if none were found within the
// node limit. replay() plays those moves through the real game engines, which is
// what proves a deal winnable. Searches are deterministic: no clocks, no chance.
import * as klondike from "../klondike/game";
import * as freecell from "../freecell/game";
import * as spider from "../spider/game";
import * as pyramid from "../pyramid/game";
import * as tripeaks from "../tripeaks/game";
import { rankValue, SUITS } from "./deck";

export const engines = { klondike, freecell, spider, pyramid, tripeaks };

export function replay(game, state, moves) {
  const rules = engines[game];
  const play = {
    move: rules.move,
    deal: rules.dealFromStock,
    take: rules.removeTableau,
    king: rules.removeKing,
    pair: rules.removePair,
  };
  return moves.every(([kind, ...args]) => play[kind](state, ...args)) && rules.isWon(state);
}

/* ---------- Best-first search for the three building games ---------- */

// A card is suit * 13 + rank - 1, plus HIDDEN while face down.
const HIDDEN = 64;
const rankOf = (c) => (c & 63) % 13;
const suitOf = (c) => Math.floor((c & 63) / 13);
const red = (c) => suitOf(c) === 1 || suitOf(c) === 2;
const pack = (card) =>
  SUITS.indexOf(card.suit) * 13 + rankValue(card.rank) - 1 + (card.faceUp ? 0 : HIDDEN);
const chain = (a, b) => red(a) !== red(b) && rankOf(b) === rankOf(a) - 1;

// Positions already searched are remembered as 53-bit hashes, not as text, to
// keep memory small. replay() checks every win, so a collision cannot lie.
function hash(text) {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x5bd1e995);
  }
  return (a >>> 0) * 0x200000 + (b >>> 11);
}

// The most positions waiting to be searched. The weakest are forgotten.
const FRONTIER = 20000;

class Heap {
  items = [];
  push(priority, value) {
    const items = this.items;
    let i = items.length;
    items.push(null);
    for (let up; i && items[(up = (i - 1) >> 1)][0] < priority; i = up) items[i] = items[up];
    items[i] = [priority, value];
    // A list sorted from best to worst is still a heap.
    if (items.length > 2 * FRONTIER) {
      items.sort((a, b) => b[0] - a[0]);
      items.length = FRONTIER;
    }
  }
  pop() {
    const items = this.items;
    const top = items[0];
    const last = items.pop();
    if (items.length) {
      let i = 0;
      for (let down; (down = 2 * i + 1) < items.length; i = down) {
        if (down + 1 < items.length && items[down + 1][0] > items[down][0]) down++;
        if (items[down][0] <= last[0]) break;
        items[i] = items[down];
      }
      items[i] = last;
    }
    return top[1];
  }
}

function search(start, { expand, key, score, won }, maxNodes) {
  const open = new Heap();
  const seen = new Set([hash(key(start))]);
  open.push(score(start), { state: start, depth: 0 });
  let nodes = 0;
  while (open.items.length && nodes++ < maxNodes) {
    const node = open.pop();
    const children = expand(node.state);
    node.state = null; // Only the moves that led here are still needed.
    for (const [state, moves] of children) {
      const k = hash(key(state));
      if (seen.has(k)) continue;
      seen.add(k);
      const child = { state, moves, parent: node, depth: node.depth + 1 };
      if (won(state)) {
        const path = [];
        for (let n = child; n.parent; n = n.parent) path.unshift(...n.moves);
        return { moves: path, nodes };
      }
      open.push(score(state) - child.depth * 0.1, child);
    }
  }
  return null;
}

const at = (pile, index, cardIndex) => ({ pile, index, cardIndex });
const to = (pile, index) => ({ pile, index });

// Move cards between columns, turning up whatever is uncovered.
function shift(columns, from, start, dest) {
  const next = columns.slice();
  next[dest] = next[dest].concat(next[from].slice(start));
  next[from] = next[from].slice(0, start);
  flip(next, from);
  return next;
}
function flip(columns, i) {
  const col = columns[i];
  if (col.length && col[col.length - 1] >= HIDDEN) {
    columns[i] = col.slice();
    columns[i][col.length - 1] -= HIDDEN;
  }
}
const columnKey = (col) => String.fromCharCode(...col.map((c) => c + 33));

function klondikeSearch(game, maxNodes) {
  const draw = game.draw;
  // f[suit] = cards on that foundation. pos = how many of `talon` are in the waste.
  const slot = (state, s) => {
    const i = state.slots.indexOf(s);
    return i < 0 ? state.slots.indexOf(-1) : i;
  };
  const found = (state, c) => state.f[suitOf(c)] === rankOf(c);
  const toFoundation = (state, c, changes) => {
    const s = suitOf(c);
    const index = slot(state, s);
    const f = state.f.slice();
    f[s]++;
    const slots = state.slots.slice();
    slots[index] = s;
    return [{ ...state, ...changes, f, slots }, index];
  };
  const fits = (c, col) =>
    col.length ? chain(col[col.length - 1], c) : rankOf(c) === 12;

  function expand(state) {
    const out = [];
    const { t, talon } = state;
    for (let i = 0; i < 7; i++) {
      const col = t[i];
      if (!col.length) continue;
      const c = col[col.length - 1];
      if (found(state, c)) {
        const t2 = t.slice();
        t2[i] = col.slice(0, -1);
        flip(t2, i);
        const [next, f] = toFoundation(state, c, { t: t2 });
        out.push([next, [["move", at("tableau", i, col.length - 1), to("foundation", f)]]]);
      }
      let first = 0;
      while (first < col.length && col[first] >= HIDDEN) first++;
      let emptied = false;
      for (let start = first; start < col.length; start++)
        for (let j = 0; j < 7; j++) {
          if (j === i || !fits(col[start], t[j])) continue;
          if (!t[j].length) {
            if (start === 0 || emptied) continue;
            emptied = true;
          }
          out.push([
            { ...state, t: shift(t, i, start, j) },
            [["move", at("tableau", i, start), to("tableau", j)]],
          ]);
        }
    }
    // Every card the stock can bring to the top of the waste, and how to get it.
    let pos = state.pos;
    let deals = [];
    const visited = new Set();
    while (!visited.has(pos)) {
      visited.add(pos);
      if (pos) {
        const c = talon[pos - 1];
        const rest = talon.slice(0, pos - 1).concat(talon.slice(pos));
        const changes = { talon: rest, pos: pos - 1 };
        const src = at("waste", 0);
        if (found(state, c)) {
          const [next, f] = toFoundation(state, c, changes);
          out.push([next, [...deals, ["move", src, to("foundation", f)]]]);
        }
        let emptied = false;
        for (let j = 0; j < 7; j++) {
          if (!fits(c, t[j]) || (!t[j].length && emptied)) continue;
          emptied ||= !t[j].length;
          const t2 = t.slice();
          t2[j] = t2[j].concat(c);
          out.push([{ ...state, ...changes, t: t2 }, [...deals, ["move", src, to("tableau", j)]]]);
        }
      }
      if (!talon.length) break;
      pos = pos === talon.length ? 0 : Math.min(talon.length, pos + draw);
      deals = [...deals, ["deal"]];
    }
    return out;
  }

  const start = {
    t: game.tableau.map((col) => col.map(pack)),
    // The stock is dealt from its end, so keep the cards in dealing order.
    talon: game.stock.map(pack).map((c) => c - HIDDEN).reverse(),
    pos: 0,
    f: [0, 0, 0, 0],
    slots: [-1, -1, -1, -1],
  };
  return search(
    start,
    {
      expand,
      key: (s) =>
        s.t.map(columnKey).join("|") + "|" + columnKey(s.talon) + "|" + s.pos + s.f.join(),
      score: (s) => {
        let n = 10 * (s.f[0] + s.f[1] + s.f[2] + s.f[3]) - s.talon.length;
        for (const col of s.t) for (const c of col) if (c >= HIDDEN) n -= 12;
        return n;
      },
      won: (s) => s.f.every((n) => n === 13),
    },
    maxNodes,
  );
}

function freecellSearch(game, maxNodes) {
  const cellCount = game.cells.length;
  const dest = (state, s) => {
    const i = state.slots.indexOf(s);
    return i < 0 ? state.slots.indexOf(-1) : i;
  };
  // Send home every card nothing else could still need, so search skips them.
  function tidy(state, moves) {
    let { t, cells } = state;
    const f = state.f.slice();
    const slots = state.slots.slice();
    const safe = (c) => {
      const r = rankOf(c);
      const [a, b] = red(c) ? [0, 3] : [1, 2];
      return f[suitOf(c)] === r && (r <= 1 || (f[a] >= r && f[b] >= r));
    };
    const home = (c, src) => {
      const s = suitOf(c);
      const i = dest({ slots }, s);
      slots[i] = s;
      f[s]++;
      moves.push(["move", src, to("foundation", i)]);
    };
    for (let again = true; again; ) {
      again = false;
      for (let i = 0; i < 8; i++) {
        const c = t[i][t[i].length - 1];
        if (c === undefined || !safe(c)) continue;
        home(c, at("tableau", i, t[i].length - 1));
        t = t.slice();
        t[i] = t[i].slice(0, -1);
        again = true;
      }
      for (let i = 0; i < cellCount; i++) {
        const c = cells[i];
        if (c < 0 || !safe(c)) continue;
        home(c, at("cell", i, 0));
        cells = cells.slice();
        cells[i] = -1;
        again = true;
      }
    }
    return [{ t, cells, f, slots }, moves];
  }

  function expand(state) {
    const out = [];
    const { t, cells, f } = state;
    const free = cells.filter((c) => c < 0).length;
    const empties = t.filter((col) => !col.length).length;
    const push = (next, move) => out.push(tidy(next, [move]));
    const home = (c, src, changes) => {
      const s = suitOf(c);
      if (f[s] !== rankOf(c)) return;
      const i = dest(state, s);
      const f2 = f.slice();
      f2[s]++;
      const slots = state.slots.slice();
      slots[i] = s;
      push({ ...state, ...changes, f: f2, slots }, ["move", src, to("foundation", i)]);
    };
    const freeCell = cells.indexOf(-1);
    for (let i = 0; i < 8; i++) {
      const col = t[i];
      if (!col.length) continue;
      const last = col.length - 1;
      const without = () => t.map((p, k) => (k === i ? p.slice(0, -1) : p));
      home(col[last], at("tableau", i, last), { t: without() });
      if (freeCell >= 0) {
        const cells2 = cells.slice();
        cells2[freeCell] = col[last];
        push({ ...state, t: without(), cells: cells2 }, [
          "move",
          at("tableau", i, last),
          to("cell", freeCell),
        ]);
      }
      for (let start = last; start >= 0; start--) {
        if (start < last && !chain(col[start], col[start + 1])) break;
        const n = col.length - start;
        let emptied = false;
        for (let j = 0; j < 8; j++) {
          if (j === i) continue;
          const empty = !t[j].length;
          if (empty ? emptied || start === 0 : !chain(t[j][t[j].length - 1], col[start])) continue;
          if (n > (1 + free) * 2 ** (empties - (empty ? 1 : 0))) continue;
          emptied ||= empty;
          push({ ...state, t: shift(t, i, start, j) }, [
            "move",
            at("tableau", i, start),
            to("tableau", j),
          ]);
        }
      }
    }
    for (let i = 0; i < cellCount; i++) {
      const c = cells[i];
      if (c < 0) continue;
      const cells2 = cells.slice();
      cells2[i] = -1;
      home(c, at("cell", i, 0), { cells: cells2 });
      let emptied = false;
      for (let j = 0; j < 8; j++) {
        const col = t[j];
        if (col.length ? !chain(col[col.length - 1], c) : emptied) continue;
        emptied ||= !col.length;
        const t2 = t.slice();
        t2[j] = col.concat(c);
        push({ ...state, t: t2, cells: cells2 }, ["move", at("cell", i, 0), to("tableau", j)]);
      }
    }
    return out;
  }

  const start = {
    t: game.tableau.map((col) => col.map(pack)),
    cells: Array(cellCount).fill(-1),
    f: [0, 0, 0, 0],
    slots: [-1, -1, -1, -1],
  };
  return search(
    start,
    {
      expand,
      key: (s) => s.t.map(columnKey).sort().join("|") + "|" + s.cells.slice().sort().join(),
      score: (s) => {
        let n = 12 * (s.f[0] + s.f[1] + s.f[2] + s.f[3]);
        n += 6 * s.cells.filter((c) => c < 0).length;
        for (const col of s.t) {
          if (!col.length) n += 14;
          // Cards that are not resting on the card one rank above must move again.
          for (let i = 1; i < col.length; i++) if (!chain(col[i - 1], col[i])) n -= 3;
          // Low cards buried deep hold everything up.
          for (let i = 0; i < col.length; i++)
            if (rankOf(col[i]) === s.f[suitOf(col[i])]) n -= 2 * (col.length - 1 - i);
        }
        return n;
      },
      won: (s) => s.f.every((n) => n === 13),
    },
    maxNodes,
  );
}

function spiderSearch(game, maxNodes) {
  const WIDTH = 8;
  const follows = (a, b) => suitOf(a) === suitOf(b) && rankOf(b) === rankOf(a) - 1;
  // Remove a finished king-to-ace run from the end of a column.
  function collect(t, i, state) {
    const col = t[i];
    const start = col.length - 13;
    if (start < 0 || col[start] >= HIDDEN || rankOf(col[start]) !== 12) return;
    for (let k = start + 1; k < col.length; k++) if (!follows(col[k - 1], col[k])) return;
    t[i] = col.slice(0, start);
    flip(t, i);
    state.done++;
  }
  function expand(state) {
    const out = [];
    const { t, stock } = state;
    for (let i = 0; i < 10; i++) {
      const col = t[i];
      let emptied = false;
      for (let start = col.length - 1; start >= 0; start--) {
        const c = col[start];
        if (c >= HIDDEN || (start < col.length - 1 && !follows(c, col[start + 1]))) break;
        const above = col[start - 1];
        // Splitting a same-suit run to reach an identical parent gains nothing.
        const joined = above !== undefined && above < HIDDEN && follows(above, c);
        emptied = false;
        for (let j = 0; j < 10; j++) {
          if (j === i) continue;
          const other = t[j];
          const top = other[other.length - 1];
          if (top === undefined) {
            if (emptied || start === 0) continue;
            emptied = true;
          } else if (rankOf(top) !== rankOf(c) + 1 || (joined && suitOf(top) !== suitOf(c)))
            continue;
          const next = { t: shift(t, i, start, j), stock, done: state.done };
          collect(next.t, j, next);
          out.push([next, [["move", at("tableau", i, start), to("tableau", j)]]]);
        }
      }
    }
    return out;
  }
  function deal({ t, stock, done }) {
    const next = { t: t.slice(), stock: stock.slice(0, -10), done };
    for (let i = 0; i < 10; i++) {
      next.t[i] = t[i].concat(stock[stock.length - 1 - i] - HIDDEN);
      collect(next.t, i, next);
    }
    return next;
  }
  function score(s) {
    let n = 300 * s.done;
    for (const col of s.t) {
      if (!col.length) {
        n += 60;
        continue;
      }
      let run = 0;
      for (let i = 0; i < col.length; i++) {
        if (col[i] >= HIDDEN) n -= 15;
        else if (i && col[i - 1] < HIDDEN) {
          if (follows(col[i - 1], col[i])) {
            n += 8 + ++run;
            continue;
          }
          if (rankOf(col[i]) === rankOf(col[i - 1]) - 1) n += 3;
          else n -= 8 - rankOf(col[i - 1]) / 3;
        }
        run = 0;
      }
    }
    return n;
  }
  const key = (s) => s.t.map(columnKey).sort().join("|");

  // One stage per stock deal: explore, then carry the best few positions that
  // can still be dealt on into the next stage.
  let stage = [
    {
      state: { t: game.tableau.map((col) => col.map(pack)), stock: game.stock.map(pack), done: 0 },
      moves: [],
    },
  ];
  let nodes = 0;
  while (stage.length) {
    const open = new Heap();
    const seen = new Set();
    const ready = [];
    const add = (node) => {
      const k = hash(key(node.state));
      if (seen.has(k)) return;
      seen.add(k);
      node.score = score(node.state);
      open.push(node.score - node.depth * 0.2, node);
    };
    for (const { state, moves } of stage) add({ state, moves: [], before: moves, depth: 0 });
    const last = !stage[0].state.stock.length;
    const budget = last ? maxNodes * 3 : maxNodes;
    for (let n = 0; open.items.length && n < budget; n++, nodes++) {
      const node = open.pop();
      const dealable = !last && node.state.t.every((col) => col.length);
      if (dealable) {
        ready.push(node);
        if (ready.length >= 8 * WIDTH) best(ready);
      }
      const children = expand(node.state);
      // Positions waiting to be dealt on keep their state. Others can drop it.
      if (!dealable) node.state = null;
      for (const [state, moves] of children) {
        const child = { state, moves, parent: node, depth: node.depth + 1 };
        if (state.done === 8) return { moves: path(child), nodes };
        add(child);
      }
    }
    stage = best(ready).map((node) => {
      const state = deal(node.state);
      return { state, moves: [...path(node), ["deal"]] };
    });
    const win = stage.find((s) => s.state.done === 8);
    if (win) return { moves: win.moves, nodes };
  }
  return null;

  // Keep only the strongest positions.
  function best(list) {
    list.sort((a, b) => b.score - a.score || a.depth - b.depth);
    list.length = Math.min(list.length, WIDTH);
    return list;
  }

  function path(node) {
    const moves = [];
    let n = node;
    for (; n.parent; n = n.parent) moves.unshift(...n.moves);
    return [...n.before, ...moves];
  }
}

/* ---------- Exhaustive search for the two clearing games ---------- */

function tripeaksSearch(game, maxNodes) {
  const ranks = game.tableau.map((c) => rankValue(c.rank));
  const stock = game.stock.map((c) => rankValue(c.rank));
  const masks = tripeaks.LAYOUT.map((l) => l.covers.reduce((m, j) => m | (1 << j), 0));
  const all = (1 << 28) - 1;
  const seen = new Set();
  const path = [];
  let nodes = 0;
  function visit(gone, left, top) {
    if (gone === all) return true;
    const key = gone + "," + left + "," + top;
    if (nodes > maxNodes || seen.has(key)) return false;
    seen.add(key);
    nodes++;
    for (let i = 0; i < 28; i++) {
      if (gone & (1 << i) || (gone & masks[i]) !== masks[i] || !top) continue;
      const d = Math.abs(ranks[i] - top);
      if (d !== 1 && !(game.wrap && d === 12)) continue;
      path.push(["take", i]);
      if (visit(gone | (1 << i), left, ranks[i])) return true;
      path.pop();
    }
    if (!left) return false;
    path.push(["deal"]);
    if (visit(gone, left - 1, stock[left - 1])) return true;
    path.pop();
    return false;
  }
  return visit(0, stock.length, 0) ? { moves: path, nodes } : null;
}

function pyramidSearch(game, maxNodes) {
  const ranks = game.pyramid.map((c) => rankValue(c.rank));
  const stockRanks = game.stock.map((c) => rankValue(c.rank));
  const below = [];
  for (let i = 0; i < 28; i++) {
    const { row, col } = pyramid.rowColOf(i);
    const a = pyramid.indexOf(row + 1, col);
    below.push(row === 6 ? 0 : (1 << a) | (1 << (a + 1)));
  }
  const all = (1 << 28) - 1;
  const seen = new Set();
  const path = [];
  let nodes = 0;
  const inPyramid = (index) => ({ pile: "pyramid", index });
  const onWaste = { pile: "waste", index: 0 };
  function visit(gone, stock, waste, cycles) {
    if (gone === all) return true;
    const key = gone + "," + stock.join(".") + "," + waste.join(".") + "," + cycles;
    if (nodes > maxNodes || seen.has(key)) return false;
    seen.add(key);
    nodes++;
    const open = [];
    for (let i = 27; i >= 0; i--)
      if (!(gone & (1 << i)) && (gone & below[i]) === below[i]) open.push(i);
    const top = waste.length ? stockRanks[waste[waste.length - 1]] : 0;
    const take = (move, next, w = waste) => {
      path.push(move);
      if (visit(next, stock, w, cycles)) return true;
      path.pop();
      return false;
    };
    // A king in the pyramid never helps anything else: always take it first.
    const king = open.find((i) => ranks[i] === 13);
    if (king !== undefined) return take(["king", inPyramid(king)], gone | (1 << king));
    for (let a = 0; a < open.length; a++) {
      const i = open[a];
      for (const j of open.slice(a + 1))
        if (
          ranks[i] + ranks[j] === 13 &&
          take(["pair", inPyramid(i), inPyramid(j)], gone | (1 << i) | (1 << j))
        )
          return true;
      if (
        top &&
        ranks[i] + top === 13 &&
        take(["pair", inPyramid(i), onWaste], gone | (1 << i), waste.slice(0, -1))
      )
        return true;
    }
    if (top === 13 && take(["king", onWaste], gone, waste.slice(0, -1))) return true;
    let next;
    if (stock.length) next = [stock.slice(0, -1), waste.concat(stock[stock.length - 1]), cycles];
    else if (cycles < game.maxCycles) next = [waste.slice().reverse(), [], cycles + 1];
    else return false;
    path.push(["deal"]);
    if (visit(gone, ...next)) return true;
    path.pop();
    return false;
  }
  return visit(0, stockRanks.map((_, i) => i), [], 0) ? { moves: path, nodes } : null;
}

export const solvers = {
  klondike: klondikeSearch,
  freecell: freecellSearch,
  spider: spiderSearch,
  tripeaks: tripeaksSearch,
  pyramid: pyramidSearch,
};
