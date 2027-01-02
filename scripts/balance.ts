// Plays Lettertop with bots to show how hard the climb is and what each charm
// is worth. Run `pnpm run balance` after changing any number in the rules.
//
//   pnpm run balance              win rates and climb length
//   pnpm run balance -- charms    what each charm adds
import { spawn } from "node:child_process";
import { availableParallelism } from "node:os";
import words from "../desktop/output/words.json";
import { findMoves, type Move, type Skill } from "../src/lettertop/ai";
import { charms, foes } from "../src/lettertop/content";
import * as duels from "../src/lettertop/duel";
import type { Duel } from "../src/lettertop/duel";
import * as runs from "../src/lettertop/run";
import type { Difficulty, Gift, Run } from "../src/lettertop/run";
import type { Enchant } from "../src/lettertop/tiles";
import { decode } from "../src/lettertop/words";
import { next, type Rng } from "../src/lettertop/rng";

const dict = decode(words.nl);
// Stand-ins for people: how well they choose, and the longest word they see.
const players: Record<string, Skill> = {
  beginner: { sharpness: 0.2, reach: 5 },
  casual: { sharpness: 0.4, reach: 6 },
  good: { sharpness: 0.65, reach: 8 },
};
const ruleOf = (_run: Run, duel: Duel) => foes[duel.foe.region][duel.foe.index].rule;

// A player picks the word that scores best with the charms they hold.
function options(run: Run, duel: Duel, skill: Skill) {
  const boss = ruleOf(run, duel);
  const rack = duel.rack.filter((t) => t.id !== duel.iced);
  const moves = findMoves(duel.board, rack, dict, "nl", duels.rulesFor(duel, boss, run), skill.reach);
  return { rack, boss, moves: moves.filter((m) => m.common) };
}

// A stand-in player takes a word from further down their list the weaker they
// are. Opponents have their own way of looking; this keeps the yardstick still.
function stand(moves: Move[], skill: Skill, rng: Rng) {
  const sorted = moves.filter((m) => m.common).sort((a, b) => b.score - a.score);
  const slack = 1 - skill.sharpness;
  const at = Math.floor(sorted.length * slack * slack * (0.35 + 0.65 * next(rng)));
  return sorted[Math.min(sorted.length - 1, at)];
}

function pick(run: Run, duel: Duel, skill: Skill, moves: Move[], rack: Duel["rack"], rng: Rng) {
  const boss = ruleOf(run, duel);
  const scored = moves.map((m) => {
    const result = duels.preview(duel, m.placements, dict, run, boss);
    return { ...m, score: result.blocked ? 0 : result.total };
  });
  return stand(scored, skill, rng);
}

function playerTurn(run: Run, duel: Duel, skill: Skill, rng: Rng) {
  const { rack, boss, moves } = options(run, duel, skill);
  const move = pick(run, duel, skill, moves, rack, rng);
  if (move?.score) {
    const result = duels.preview(duel, move.placements, dict, run, boss);
    duels.playWord(duel, move.placements, result, run.rng, run);
    return move.score;
  }
  if (duel.swaps) duels.swapTiles(duel, duel.rack.map((t) => t.id), run.rng, run);
  else duels.passTurn(duel, run.rng, run);
  return 0;
}

// Which path a bot takes: the steep one while it is warm, or always one kind.
type Policy = "sensible" | "gentle" | "steep";
const choose = (run: Run, policy: Policy) =>
  run.routes.length < 2 || policy === "gentle" ? 0 : policy === "steep" ? 1 : run.warmth > run.maxWarmth * 0.6 ? 1 : 0;

// The letter you carry most of is the easiest to use.
const likeliest = (run: Run, letters: string[]) => {
  const held = (l: string) => run.bag.filter((t) => t.letter === l).length;
  return [...letters].sort((a, b) => held(b) - held(a))[0];
};

// Up to three awkward letters go.
function clearOut(run: Run) {
  for (let i = 0; i < runs.REMOVALS; i++) {
    const awkward = AWKWARD.split("").map((l) => run.bag.find((t) => t.letter === l && !t.enchant)).find(Boolean);
    if (!awkward || !runs.takeGift(run, { kind: "remove" }, awkward.id)) return;
  }
}

function takeTile(run: Run, gifts: Gift[]) {
  const best = gifts
    .flatMap((g) => (g.kind === "tile" ? [g] : []))
    .sort((a, b) => MAGIC.indexOf(a.enchant) - MAGIC.indexOf(b.enchant))[0];
  return runs.takeGift(run, best, likeliest(run, best.letters));
}

// Take the best card on offer, or warm up when cold.
const MAGIC = ["echo", "flame", "growing", "heart", "sharp", "anchor", "ember", "seed", "frost"];
const AWKWARD = "QXYJCVZW";
function takeReward(run: Run) {
  const { gifts, picks } = runs.winDuel(run);
  const cocoa = gifts.find((g) => g.kind === "cocoa");
  if (cocoa && run.warmth < run.maxWarmth * 0.5) return runs.takeGift(run, cocoa);
  const tier = (id: string) => charms.find((c) => c.id === id)!.tier;
  const first = gifts[0];
  if (first.kind === "charm") {
    const best = gifts.flatMap((g) => (g.kind === "charm" ? [g] : [])).sort((a, b) => tier(b.id) - tier(a.id))[0];
    return runs.takeGift(run, best);
  }
  if (first.kind === "tile") {
    takeTile(run, gifts);
    // The steep way lets you choose twice.
    if (picks) takeTile(run, runs.offerTiles(run));
    return;
  }
  // At the workbench: throw out an awkward letter, else copy a good tile.
  const awkward = AWKWARD.split("").map((l) => run.bag.find((t) => t.letter === l && !t.enchant)).find(Boolean);
  if (awkward) return clearOut(run);
  const good = run.bag.find((t) => t.enchant) ?? run.bag.find((t) => t.letter === "?") ?? run.bag.find((t) => t.letter === "E")!;
  return runs.takeGift(run, { kind: "double" }, good.id);
}

interface Climb {
  won: boolean;
  stage: number;
  turns: number;
  duels: number;
  charms: number;
  /** What a foe word is worth before its power, by region. */
  hit: [number, number][];
  /** Points per turn in each region. */
  points: [number, number][];
}

// One reward of a kind, handed over before the climb begins.
function give(run: Run, gift: string, seed: number) {
  const [kind, which] = gift.split(":");
  if (kind === "tile") runs.takeGift(run, { kind: "tile", enchant: which as Enchant, letters: ["E"] }, "E");
  if (kind === "remove") clearOut(run);
  if (kind === "double") runs.takeGift(run, { kind: "double" }, run.bag.find((t) => t.letter === "?")!.id);
  if (kind === "charm") {
    const pool = charms.filter((c) => c.tier === Number(which));
    runs.takeGift(run, { kind: "charm", id: pool[seed % pool.length].id });
  }
}

function climb(difficulty: Difficulty, skill: Skill, seed: number, start?: string, policy: Policy = "sensible", gift?: string): Climb {
  const run = runs.newRun({ seed: seed * 7919, lang: "nl", difficulty });
  const rng = { seed: seed * 31 };
  // Everyone sets out with one amulet of three.
  runs.takeGift(run, { kind: "charm", id: start || runs.offerCharms(run, 3)[0] });
  if (gift !== undefined) {
    // Comparing rewards: less warmth, so that winning is far from certain.
    run.warmth = run.maxWarmth = Math.round(run.maxWarmth * 0.75);
    give(run, gift, seed);
  }
  const out: Climb = { won: false, stage: 1, turns: 0, duels: 0, charms: 0, hit: [[0, 0], [0, 0], [0, 0]], points: [[0, 0], [0, 0], [0, 0]] };
  while (run.region < runs.REGIONS) {
    const duel = runs.startDuel(run, choose(run, policy));
    let guard = 0;
    while (!duel.over && guard++ < 200) {
      if (duel.toMove) {
        duels.foeTurn(duel, dict, run.rng, run, ruleOf(run, duel));
        if (duel.last?.who === 1) {
          out.hit[run.region][0] += duel.last.points / duel.foe.power;
          out.hit[run.region][1]++;
        }
      } else {
        const points = playerTurn(run, duel, skill, rng);
        out.points[run.region][0] += points;
        out.points[run.region][1]++;
        out.turns++;
      }
    }
    out.duels++;
    out.stage = runs.stageOf(run);
    out.charms = run.charms.length;
    if (duel.over !== "won") return out;
    takeReward(run);
    runs.advance(run);
  }
  out.won = true;
  return out;
}

// ── What a charm is worth ───────────────────────────────────────────────────

/** Extra points per turn from each charm alone, over positions from real duels. */
function charmValues(seeds: number[]) {
  const skill = players.casual;
  const totals: Record<string, number> = {};
  let base = 0;
  for (const seed of seeds) {
    const run = runs.newRun({ seed: seed * 101, lang: "nl", difficulty: "medium" });
    run.region = seed % 3;
    run.warmth = run.maxWarmth = 9999;
    const duel = runs.startDuel(run);
    duel.foe.hp = 9999;
    const rng = { seed };
    for (let i = 0; i < 16 && !duel.over; i++) {
      if (duel.toMove) {
        duels.foeTurn(duel, dict, run.rng, run, ruleOf(run, duel));
        continue;
      }
      const { rack, moves } = options(run, duel, skill);
      const value = (held: string[]) => {
        run.charms = held;
        const move = pick(run, duel, skill, moves, rack, { seed: seed * 977 + i });
        run.charms = [];
        return move?.score ?? 0;
      };
      base += value([]);
      for (const c of charms)
        if (c.add || c.times) totals[c.id] = (totals[c.id] ?? 0) + value([c.id]);
      playerTurn(run, duel, skill, rng);
    }
  }
  return { base, totals };
}

// ── Reports ─────────────────────────────────────────────────────────────────

type Job = { kind: "climb"; difficulty: Difficulty; player: string; seeds: number[]; start?: string; policy?: Policy; gift?: string } | { kind: "charms"; seeds: number[] };

const work = (job: Job) =>
  job.kind === "charms"
    ? charmValues(job.seeds)
    : job.seeds.map((seed) => climb(job.difficulty, players[job.player], seed, job.start, job.policy, job.gift));

// Jobs run side by side, one process per core.
async function inParallel(jobs: Job[]): Promise<any[]> {
  const results: any[] = [];
  let at = 0;
  const lane = async () => {
    while (at < jobs.length) {
      const index = at++;
      results[index] = await new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [process.argv[1], "job", JSON.stringify(jobs[index])]);
        let out = "";
        child.stdout.on("data", (d) => (out += d));
        child.stderr.pipe(process.stderr);
        child.on("close", (code) => (code ? reject(new Error("job failed")) : resolve(JSON.parse(out))));
      });
    }
  };
  await Promise.all(Array.from({ length: availableParallelism() }, lane));
  return results;
}

const range = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i);

async function main() {
  const [mode, detail] = process.argv.slice(2).filter((a) => a !== "--");
  if (mode === "job") return void process.stdout.write(JSON.stringify(work(JSON.parse(detail))));

  if (mode === "charms") {
    const parts = await inParallel(range(0, 8).map((i) => ({ kind: "charms", seeds: range(1 + i * 5, 5) })));
    const base = parts.reduce((n, p) => n + p.base, 0);
    console.log("Extra points a casual player gets from one charm:");
    for (const c of [...charms].sort((a, b) => a.tier - b.tier))
      if (c.add || c.times) {
        const total = parts.reduce((n, p) => n + p.totals[c.id], 0);
        console.log(`  tier ${c.tier}  ${c.id.padEnd(10)} ${((total / base - 1) * 100).toFixed(0).padStart(3)}%`);
      }
    // Charms that change the rules show their worth only over a whole climb.
    const rules = ["", ...charms.filter((c) => !c.add && !c.times).map((c) => c.id)];
    const climbs = await inParallel(
      rules.flatMap((start) =>
        range(0, 4).map((i) => ({ kind: "climb" as const, difficulty: "medium" as const, player: "casual", seeds: range(1 + i * 30, 30), start })),
      ),
    );
    console.log("\nCasual player on Normal, starting with one rule charm:");
    rules.forEach((start, i) => {
      const all: Climb[] = climbs.slice(i * 4, i * 4 + 4).flat();
      const stage = all.reduce((n, c) => n + (c.won ? 13 : c.stage), 0) / all.length;
      console.log(`  ${(start || "(none)").padEnd(10)} wins ${((all.filter((c) => c.won).length / all.length) * 100).toFixed(0).padStart(3)}%  reaches step ${stage.toFixed(1)}`);
    });
    return;
  }

  if (mode === "paths") {
    const cells = (["casual", "good"] as const).flatMap((player) =>
      (["gentle", "sensible", "steep"] as Policy[]).map((policy) => ({ player, policy })),
    );
    const results = await inParallel(
      cells.flatMap((cell) =>
        range(0, 4).map((i) => ({ kind: "climb" as const, difficulty: "medium" as const, ...cell, seeds: range(1 + i * 50, 50) })),
      ),
    );
    console.log("Normal, by how a player picks paths:");
    cells.forEach(({ player, policy }, i) => {
      const all: Climb[] = results.slice(i * 4, i * 4 + 4).flat();
      console.log(`  ${player.padEnd(7)} ${policy.padEnd(9)} wins ${((all.filter((c) => c.won).length / all.length) * 100).toFixed(0).padStart(3)}%`);
    });
    return;
  }

  if (mode === "rewards") {
    const all = ["none", "charm:1", "charm:2", "charm:3", "tile:echo", "tile:flame", "tile:sharp", "tile:heart", "tile:frost", "tile:ember", "tile:growing", "tile:seed", "tile:anchor", "remove", "double"];
    const asked = process.argv.slice(3).filter((a) => a !== "--");
    const gifts = all.filter((gift) => !asked.length || asked.some((a) => gift.startsWith(a)));
    const results = await inParallel(
      gifts.flatMap((gift) =>
        range(0, 4).map((i) => ({ kind: "climb" as const, difficulty: "medium" as const, player: "casual", seeds: range(1 + i * 150, 150), gift })),
      ),
    );
    console.log("What one reward does for a casual player on Normal (with a quarter less warmth):");
    gifts.forEach((gift, i) => {
      const all: Climb[] = results.slice(i * 4, i * 4 + 4).flat();
      console.log(`  ${gift.padEnd(11)} wins ${((all.filter((c) => c.won).length / all.length) * 100).toFixed(0).padStart(3)}%`);
    });
    return;
  }

  const games = Number(mode) || 40;
  const cells = (["easy", "medium", "hard"] as const).flatMap((difficulty) =>
    Object.keys(players).map((player) => ({ difficulty, player })),
  );
  const jobs: Job[] = cells.flatMap((cell) =>
    range(0, 4).map((i) => ({ kind: "climb" as const, ...cell, seeds: range(1 + i * (games / 4), games / 4) })),
  );
  const results = await inParallel(jobs);
  const typical = [0, 1, 2].map((r) => {
    const all: Climb[] = results.flat();
    return (all.reduce((n, c) => n + c.hit[r][0], 0) / all.reduce((n, c) => n + c.hit[r][1], 0)).toFixed(1);
  });
  console.log("foe word before power, by region:", typical.join(" "));
  console.log("difficulty player    wins  turns/duel  turns/climb(winners)  points/turn by region  lost at step");
  cells.forEach((cell, i) => {
    const all: Climb[] = results.slice(i * 4, i * 4 + 4).flat();
    const sum = (f: (c: Climb) => number, of = all) => of.reduce((n, c) => n + f(c), 0);
    const won = all.filter((c) => c.won);
    const deaths = range(1, runs.STEPS * runs.REGIONS).map((s) => all.filter((c) => !c.won && c.stage === s).length);
    console.log(
      cell.difficulty.padEnd(10),
      cell.player.padEnd(9),
      ((won.length / all.length) * 100).toFixed(0).padStart(3) + "%",
      (sum((c) => c.turns) / sum((c) => c.duels)).toFixed(1).padStart(8),
      (won.length ? (sum((c) => c.turns, won) / won.length).toFixed(0) : "-").padStart(14),
      "      " + [0, 1, 2].map((r) => (sum((c) => c.points[r][0]) / (sum((c) => c.points[r][1]) || 1)).toFixed(0)).join(" → ").padEnd(20),
      deaths.join(" "),
    );
  });
}

void main();
