// Seeded randomness: a run replays identically, and a daily climb is the same
// mountain for everyone. The state is one number, so it saves with the run.
export interface Rng {
  seed: number;
}

export function next(rng: Rng): number {
  let t = (rng.seed = (rng.seed + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function int(rng: Rng, n: number): number {
  return Math.floor(next(rng) * n);
}

export function pick<T>(rng: Rng, list: readonly T[]): T {
  return list[int(rng, list.length)];
}

export function shuffle<T>(rng: Rng, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = int(rng, i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function sample<T>(rng: Rng, list: readonly T[], count: number): T[] {
  return shuffle(rng, [...list]).slice(0, count);
}

export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
