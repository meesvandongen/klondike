// Every screen, drawn from the application state at a moment in time.
import { CENTER, SIZE, premiumAt } from "./board";
import { charm, charms, enchants, events, foes, regions, say, supply } from "./content";
import type { Foe, Text } from "./content";
import { canvas, cream, gold, green, ink, muted, red, type Canvas, type Layer, type Scene, type Tip } from "./draw";
import { rackSize, type Duel } from "./duel";
import * as game from "./game";
import type { App, Effect } from "./game";
import { pages } from "./help";
import * as runs from "./run";
import type { Gift, NodeKind, Run } from "./run";
import { letterValue, type Enchant, type Tile } from "./tiles";
import type { Lang } from "./words";

export const BOARD = { x: 197, y: 12, cell: 46 };

export interface View {
  scene: Scene;
  actions: (() => void)[];
}

interface Ctx {
  app: App;
  c: Canvas;
  lang: Lang;
  now: number;
  t: (nl: string, en: string) => string;
  s: (text: Text) => string;
}

const progress = (e: Effect, now: number) => Math.max(0, Math.min(1, (now - e.start) / e.duration));
const smooth = (p: number) => p * p * (3 - 2 * p);
export const effectsRunning = (app: App, now: number) =>
  app.effects.some((e) => now < e.start + e.duration) ||
  // A card still rising, or a tooltip about to open.
  (!!app.hovered && now - app.hovered.since < 420);

/** Where the mouse is, or null when it leaves or a tile is being dragged. */
export function pointAt(app: App, pointer: { x: number; y: number } | null) {
  app.pointer = pointer;
  if (!pointer) app.hovered = null;
}

const idAt = (layers: Layer[], x: number, y: number) => {
  for (let i = layers.length - 1; i >= 0; i--) {
    const l = layers[i];
    if (l.id != null && x >= l.x && x <= l.x + l.w && y >= l.y && y <= l.y + l.h) return l.id;
  }
  return null;
};

function hoverEffects({ app, c, now }: Ctx) {
  const id = app.pointer ? idAt(c.layers, app.pointer.x, app.pointer.y) : null;
  if (id === null || !c.hovers.has(id)) {
    app.hovered = null;
    return;
  }
  if (app.hovered?.id !== id) app.hovered = { id, since: now };
  const age = now - app.hovered.since;
  c.point(id, smooth(Math.min(1, age / 120)), age > 350);
}

export function view(app: App, now: number): View {
  const c = canvas();
  const lang = game.langOf(app);
  const ctx: Ctx = {
    app,
    c,
    lang,
    now,
    t: (nl, en) => (lang === "nl" ? nl : en),
    s: (text) => say(lang, text),
  };
  app.effects = app.effects.filter((e) => now < e.start + e.duration);
  const screens = {
    title: titleScreen,
    help: helpScreen,
    stats: statsScreen,
    collection: collectionScreen,
    story: storyScreen,
    map: mapScreen,
    duel: duelScreen,
    reward: rewardScreen,
    shop: shopScreen,
    camp: campScreen,
    event: eventScreen,
    victory: endScreen,
    defeat: endScreen,
    result: resultScreen,
  };
  backdrop(ctx);
  screens[app.screen](ctx);
  modals(ctx);
  confetti(ctx);
  hoverEffects(ctx);
  const weather =
    app.screen === "defeat" || (app.screen === "duel" && app.saved.duel?.foe.region === 2)
      ? "blizzard"
      : app.screen === "victory" || app.screen === "help" || app.screen === "stats"
        ? undefined
        : "snow";
  return { scene: { title: "Lettertop", layers: c.layers, weather }, actions: c.actions };
}

function backdrop({ app, c }: Ctx) {
  const region = app.saved.run?.region ?? 0;
  const art =
    app.screen === "title" || app.screen === "help" || app.screen === "stats"
      ? "bg_title"
      : app.screen === "victory"
        ? "bg_dawn"
        : ["bg_valley", "bg_ridge", "bg_summit"][region];
  c.image(art, -250, -80, 1400, 860);
}

// ── Shared pieces ───────────────────────────────────────────────────────────

type Mood = "idle" | "hurt" | "gloat";
const foeArt = (foe: Foe, mood: Mood = "idle") => "foe_" + (foe.art ?? foe.id) + "_" + mood;

function tileTip({ lang, s, t }: Ctx, item: Tile): Tip {
  const value = letterValue(lang, item);
  const magic = item.enchant ? enchants[item.enchant as Enchant] : null;
  if (item.letter === "?")
    return { title: t("Blanco steen", "Blank tile"), body: t("Mag elke letter zijn. Telt zelf 0 punten.", "Stands for any letter. Scores 0 itself."), art: "tile_plain" };
  return {
    title: item.letter + " · " + value + " " + (value === 1 ? t("punt", "point") : t("punten", "points")),
    body: magic ? s(magic.name) + ": " + s(magic.text) : undefined,
    art: (item.enchant ? "tile_" + item.enchant : "tile_plain"),
  };
}

function charmTip({ s, t }: Ctx, id: string): Tip {
  const item = charm(id);
  return { title: s(item.name), body: s(item.text), art: "charm_" + id, note: item.rare ? t("Zeldzaam amulet", "Rare charm") : t("Amulet", "Charm") };
}

const supplyTip = ({ s }: Ctx, id: string, note?: string): Tip => ({
  title: s(supply(id).name),
  body: s(supply(id).text),
  art: "supply_" + id,
  note,
});

/** A portrait that leans in and introduces itself. */
function portrait(ctx: Ctx, foe: Foe, x: number, y: number, size: number, mood: Mood = "idle", tip = true) {
  const { c, s } = ctx;
  const id = c.bind(() => {});
  c.image(foeArt(foe, mood), x, y, size, size, id);
  c.hover(id, {
    grow: 0.07,
    halo: true,
    tip: tip ? { title: s(foe.name), body: s(foe.ruleText ?? foe.greet) } : undefined,
  });
}

const enchantArt = (tile: { enchant?: string }) => "tile_" + (tile.enchant ?? "plain");

/** A letter tile; returns its layers so they can be dragged as one. */
function tile(
  ctx: Ctx,
  t: Tile,
  x: number,
  y: number,
  size: number,
  id: number | null,
  options: { as?: string; art?: string; alpha?: number } = {},
) {
  const { c, lang } = ctx;
  const shown = options.as ?? (t.letter === "?" ? "★" : t.letter);
  const layers = [
    c.image(options.art ?? enchantArt(t), x, y, size, size + size * 0.08, id),
    c.text(shown, x, y + size * 0.06, size - size * 0.1, Math.round(size * 0.56), t.letter === "?" ? "#7a5b9c" : ink, id),
  ];
  const value = letterValue(lang, t);
  if (value && size >= 30)
    layers.push(c.text(value, x + size * 0.6, y + size * 0.56, size * 0.38, Math.round(size * 0.22), "#5b4630", id));
  if (options.alpha !== undefined) for (const layer of layers) layer.alpha = options.alpha;
  return layers;
}

function coinsAt({ c }: Ctx, coins: number, x: number, y: number) {
  c.image("coin", x, y, 22, 22);
  c.text(coins, x + 24, y - 1, 46, 15, gold, null, "left");
}

function charmRow(ctx: Ctx, ids: string[], x: number, y: number, size: number, perRow: number) {
  const { app, c } = ctx;
  ids.forEach((id, i) => {
    const tap = c.bind(() => game.describe(app, "charm", id));
    c.image("charm_" + id, x + (i % perRow) * (size + 5), y + Math.floor(i / perRow) * (size + 5), size, size, tap);
    c.hover(tap, { lift: 4, grow: 0.15, tip: charmTip(ctx, id) });
  });
}

function supplyRow(ctx: Ctx, run: Run, x: number, y: number) {
  const { app, c, t } = ctx;
  for (let i = 0; i < runs.MAX_SUPPLIES; i++) {
    const id = run.supplies[i];
    const left = x + i * 55;
    if (!id) {
      const empty = c.bind(() => {});
      c.box(left, y, 49, 49, { fill: "#06152488", stroke: "#49647d", radius: 24.5 }, empty);
      c.hover(empty, { tip: { title: t("Leeg vak", "Empty slot"), body: t("Hier past een voorraad voor onderweg.", "Room for a supply for the road.") } });
      continue;
    }
    const tap = c.bind(() => {
      game.describe(app, "supply", id);
      game.useSupply(app, i);
    });
    c.image("supply_" + id, left, y, 49, 49, tap);
    const note = app.screen === "duel" ? t("Klik om te gebruiken", "Click to use") : undefined;
    c.hover(tap, { lift: 4, grow: 0.1, halo: true, tip: supplyTip(ctx, id, note) });
  }
}

function infoLine(ctx: Ctx, y: number) {
  const { app, c, s } = ctx;
  if (!app.info) return;
  if (!app.effects.some((e) => e.kind === "info")) app.info = null;
  if (!app.info) return;
  const id = c.bind(() => (app.info = null));
  c.panel(170, y - 2, 560, 40, "gold", id);
  c.text(s(app.info), 170, y + 7, 560, 13, cream, id);
}

function hud(ctx: Ctx, run: Run) {
  const { c, t } = ctx;
  c.panel(10, 608, 880, 86);
  c.text(t("WARMTE", "WARMTH"), 32, 622, 180, 11, muted, null, "left");
  c.bar(32, 648, 180, run.warmth, run.maxWarmth, "#e8784f");
  coinsAt(ctx, run.coins, 230, 642);
  c.text(t("AMULETTEN", "CHARMS"), 316, 618, 300, 10, muted, null, "left");
  charmRow(ctx, run.charms, 316, 636, 40, 8);
  if (!run.charms.length) c.text(t("Nog geen", "None yet"), 316, 646, 120, 12, "#8fa8c0", null, "left");
  supplyRow(ctx, run, 710, 627);
}

function topBar(ctx: Ctx, title: string) {
  const { app, c, t } = ctx;
  c.button("☰  Menu", 16, 14, 96, () => (app.modal = "menu"));
  c.panel(250, 6, 400, 50, "wood");
  c.text(title, 250, 15, 400, 23, gold);
  const run = app.saved.run;
  if (run)
    c.button(t("Mijn zak", "My bag") + " (" + run.bag.length + ")", 752, 14, 132, () => (app.modal = "bag"));
}

// ── Title and reference screens ─────────────────────────────────────────────

function titleScreen(ctx: Ctx) {
  const { app, c, t, now } = ctx;
  const { saved } = app;
  const logo = c.image("logo", 200, 22, 500, 150);
  logo.motion = "float";
  c.panel(226, 170, 448, 36, "wood");
  c.text(t("Klim de berg. Spel je weg naar de top.", "Climb the mountain. Spell your way to the top."), 150, 176, 600, 15, cream);
  let y = 220;
  const item = (label: string, fn: () => void, about: string, primary = false, note = "") => {
    const id = c.button(label, 300, y, 300, fn, primary ? "primary" : "secondary", 44, 17);
    c.hover(id, { halo: primary, tip: { title: label, body: about } });
    if (note) c.text(note, 612, y + 11, 270, 12, gold, null, "left");
    y += 54;
  };
  if (game.canContinue(app)) {
    const run = saved.run;
    item(t("Verder spelen", "Continue"), () => game.resume(app), t("Ga door waar je was.", "Pick up where you left off."), true, run ? t("Regio ", "Region ") + (run.region + 1) + " · " + run.warmth + " " + t("warmte", "warmth") : t("Klassiek duel", "Classic duel"));
  }
  item(t("Nieuwe klim", "New climb"), () => game.begin(app, "climb"), t("Drie regio's, vijftien tegenstanders en een zak die jij samenstelt.", "Three regions, fifteen opponents and a bag you build."), !game.canContinue(app));
  item(t("Dagelijkse klim", "Daily climb"), () => game.begin(app, "daily"), t("Vandaag dezelfde berg en dezelfde letters voor iedereen.", "Today's mountain and letters are the same for everyone."), false, game.today());
  item(t("Klassiek duel", "Classic duel"), () => game.begin(app, "classic"), t("Gewoon om de punten, zonder amuletten.", "Just for points, with no charms."));
  // Three who wait on the mountain.
  const greeters: [number, number, number, number, number][] = [
    [0, 0, 112, 232, 132],
    [1, 1, 150, 446, 112],
    [2, 4, 668, 420, 148],
  ];
  greeters.forEach(([region, index, x, top, size], i) => {
    const hello = Math.floor(now / 1000) % 9 === i * 3 ? "gloat" : "idle";
    portrait(ctx, foes[region][index], x, top, size, app.hovered ? "idle" : hello);
  });
  c.button(t("Uitleg", "How to play"), 196, y + 8, 160, () => game.open(app, "help"));
  c.button(t("Statistieken", "Statistics"), 370, y + 8, 160, () => game.open(app, "stats"));
  c.button(t("Verzameling", "Collection"), 544, y + 8, 160, () => game.open(app, "collection"));

  c.panel(100, 576, 700, 106);
  c.text(t("TAAL", "LANGUAGE"), 122, 590, 180, 10, muted);
  c.button("Nederlands", 122, 614, 110, () => (saved.lang = "nl"), saved.lang === "nl" ? "primary" : "secondary");
  c.button("English", 236, 614, 66, () => (saved.lang = "en"), saved.lang === "en" ? "primary" : "secondary");
  c.text(t("NIVEAU", "DIFFICULTY"), 328, 590, 268, 10, muted);
  (["easy", "medium", "hard"] as const).forEach((level, i) =>
    c.button([t("Makkelijk", "Easy"), t("Normaal", "Normal"), t("Pittig", "Hard")][i], 328 + i * 91, 614, 86, () => (saved.difficulty = level), saved.difficulty === level ? "primary" : "secondary", 38, 13),
  );
  c.text(t("HOOGTE", "ALTITUDE"), 616, 590, 100, 10, muted);
  const harder = t("Elke hoogte maakt de tegenstanders sterker. Bereik de top om de volgende vrij te spelen.", "Each altitude makes opponents stronger. Reach the summit to unlock the next.");
  c.hover(c.button("−", 616, 614, 28, saved.ascent > 0 ? () => saved.ascent-- : null), { tip: { title: t("Hoogte", "Altitude"), body: harder } });
  c.text(saved.ascent, 644, 622, 42, 16, gold);
  c.hover(c.button("+", 686, 614, 28, saved.ascent < saved.unlocked ? () => saved.ascent++ : null), { tip: { title: t("Hoogte", "Altitude"), body: harder } });
  c.button(saved.sound ? "♪ " + t("aan", "on") : "♪ " + t("uit", "off"), 724, 614, 64, () => (saved.sound = !saved.sound));
  c.text(t("GELUID", "SOUND"), 724, 590, 64, 10, muted);
}

function backButton({ app, c, t }: Ctx) {
  c.button("←  " + t("Terug", "Back"), 16, 14, 110, () => game.goBack(app));
}

function helpScreen(ctx: Ctx) {
  const { app, c, s, t } = ctx;
  backButton(ctx);
  c.panel(90, 80, 720, 540);
  const page = pages[app.page % pages.length];
  c.text(s(page.title), 90, 102, 720, 28, gold);
  let y = 166;
  for (const line of page.lines) y += c.paragraph(s(line), 120, y, 660, 15, cream) + 22;
  pages.forEach((p, i) =>
    c.button(s(p.title), 150 + i * 202, 636, 196, () => (app.page = i), i === app.page ? "primary" : "secondary"),
  );
  c.text(t("Pagina ", "Page ") + (app.page + 1) + "/" + pages.length, 750, 30, 130, 12, muted);
}

function statsScreen(ctx: Ctx) {
  const { app, c, t } = ctx;
  const { stats } = app.saved;
  backButton(ctx);
  c.panel(190, 90, 520, 520);
  c.text(t("Statistieken", "Statistics"), 190, 112, 520, 28, gold);
  const rows: [string, string | number][] = [
    [t("Klimtochten", "Climbs"), stats.climbs],
    [t("Top bereikt", "Summits reached"), stats.summits],
    [t("Duels gewonnen", "Duels won"), stats.duels],
    [t("Beste woord", "Best word"), stats.bestWord ? stats.bestWord + " · " + stats.bestPoints : "—"],
    [t("Beste dagklim (etappe)", "Best daily (stage)"), stats.dailyFloor || "—"],
    [t("Klassiek gespeeld", "Classic games"), stats.classicGames],
    [t("Klassiek gewonnen", "Classic wins"), stats.classicWins],
    [t("Hoogste hoogte", "Highest altitude"), app.saved.unlocked],
  ];
  rows.forEach(([label, value], i) => {
    const y = 180 + i * 50;
    c.box(220, y - 8, 460, 40, { fill: i % 2 ? "#00000000" : "#ffffff0d", radius: 8 });
    c.text(label, 236, y, 240, 15, muted, null, "left");
    c.text(value, 480, y, 190, 17, cream);
  });
}

function collectionScreen(ctx: Ctx) {
  const { app, c, s, t } = ctx;
  backButton(ctx);
  const found = app.saved.found;
  c.text(t("Verzameling", "Collection") + "  " + found.length + "/" + charms.length, 150, 20, 600, 24, gold);
  charms.forEach((item, i) => {
    const x = 24 + (i % 3) * 290;
    const y = 72 + Math.floor(i / 3) * 76;
    const known = found.includes(item.id);
    const id = c.bind(() => {});
    c.panel(x, y, 272, 68, item.rare && known ? "gold" : "wood", id);
    c.image(known ? "charm_" + item.id : "charm_unknown", x + 10, y + 11, 46, 46, id);
    c.text(known ? s(item.name) : "???", x + 63, y + 9, 200, 13, known ? cream : muted, id, "left");
    c.paragraph(known ? s(item.text) : t("Vind dit amulet op de berg.", "Find this charm on the mountain."), x + 63, y + 30, 206, 10, muted, id, "left");
    c.hover(id, { lift: 3, grow: 0.03, halo: known });
  });
}

// ── The climb ───────────────────────────────────────────────────────────────

function storyScreen(ctx: Ctx) {
  const { app, c, s, t } = ctx;
  const run = app.saved.run!;
  const region = regions[run.region];
  c.panel(150, 130, 600, 430, "gold");
  c.text(t("REGIO ", "REGION ") + (run.region + 1) + " / 3", 150, 156, 600, 13, muted);
  c.text(s(region.name), 150, 180, 600, 36, gold);
  c.paragraph(s(region.story), 200, 244, 500, 16, cream);
  const boss = foes[run.region][4];
  portrait(ctx, boss, 390, 318, 120, "gloat");
  c.text(t("Aan het eind wacht ", "At the end waits ") + s(boss.name), 150, 446, 600, 13, muted);
  c.hover(c.button(t("Op weg!", "Set out!"), 350, 486, 200, () => game.enterRegion(app), "primary", 48, 17), { halo: true });
}

const nodeNames: Record<NodeKind, Text> = {
  duel: ["Duel", "Duel"],
  elite: ["Zwaar duel", "Tough duel"],
  camp: ["Kamp", "Camp"],
  shop: ["Handelaar", "Trader"],
  event: ["Ontmoeting", "Encounter"],
  boss: ["Baas", "Boss"],
};
const nodeAbout: Record<NodeKind, Text> = {
  duel: ["Versla de tegenstander voor munten en een beloning.", "Beat the opponent for coins and a reward."],
  elite: ["Sterker, maar de beloning is zeldzamer.", "Stronger, but the reward is rarer."],
  camp: ["Herstel warmte of slijp een steen.", "Restore warmth or hone a tile."],
  shop: ["Koop amuletten, stenen en voorraad.", "Buy charms, tiles and supplies."],
  event: ["Wie weet wie je tegenkomt...", "Who knows whom you will meet..."],
  boss: ["De heerser van deze regio, met eigen regels.", "Ruler of this region, with rules of their own."],
};

function mapScreen(ctx: Ctx) {
  const { app, c, s, t } = ctx;
  const run = app.saved.run!;
  topBar(ctx, s(regions[run.region].name));
  c.image("map_" + run.region, 180, 64, 540, 538);
  const at = (floor: number, index: number) => ({
    x: 450 + (index - (run.map[floor].length - 1) / 2) * 150 + (floor % 2 ? 14 : -14),
    y: 548 - floor * 88,
  });
  const open = runs.choices(run);
  run.map.forEach((row, floor) =>
    row.forEach((node, i) => {
      if (floor + 1 >= run.map.length) return;
      for (const j of node.to) {
        const a = at(floor, i);
        const b = at(floor + 1, j);
        const live = floor === run.floor && i === run.at;
        for (let k = 1; k < 7; k++) {
          const p = 0.16 + (k - 1) * 0.136;
          const r = live ? 4 : 3;
          c.box(a.x + (b.x - a.x) * p - r, a.y + (b.y - a.y) * p - r, r * 2, r * 2, { fill: live ? "#c2412f" : "#8a6a48", stroke: live ? "#fff0cd" : undefined, radius: r });
        }
      }
    }),
  );
  run.map.forEach((row, floor) =>
    row.forEach((node, i) => {
      const p = at(floor, i);
      const next = floor === run.floor + 1 && open.includes(i);
      const here = floor === run.floor && i === run.at;
      const boss = node.kind === "boss";
      const size = boss ? 78 : 56;
      const id = c.bind(() => {
        if (next) game.walk(app, i);
      });
      if (next || here) {
        const ring = c.box(p.x - size / 2 - 6, p.y - size / 2 - 6, size + 12, size + 12, { fill: here ? "#3f9a5a55" : "#ffcf6a66", stroke: here ? "#2f7a46" : "#b0641c", line: 3, radius: size }, id);
        if (next) ring.motion = "glow";
      }
      const foe = foes[run.region][4];
      const icon = c.image(boss ? foeArt(foe) : "node_" + node.kind, p.x - size / 2, p.y - size / 2, size, size, id);
      if (next) icon.motion = "pulse";
      if (floor <= run.floor && !here) icon.alpha = 0.45;
      if (here) c.image("climber", p.x - 2, p.y - size / 2 - 22, 38, 44, id).motion = "float";
      if (next) {
        c.box(p.x - 42, p.y + size / 2 - 3, 84, 19, { fill: "#3a2616dd", radius: 9.5 }, id);
        c.text(s(nodeNames[node.kind]), p.x - 60, p.y + size / 2 - 3, 120, 11, cream, id);
      }
      c.hover(id, {
        grow: next || boss ? 0.14 : 0.08,
        halo: next,
        tip: {
          title: boss ? s(foe.name) : s(nodeNames[node.kind]),
          body: boss && foe.ruleText ? s(foe.ruleText) : s(nodeAbout[node.kind]),
          note: next ? t("Klik om te klimmen", "Click to climb") : undefined,
        },
      });
    }),
  );
  // A legend, and what waits at the top.
  c.panel(16, 66, 150, 536);
  (["duel", "elite", "event", "shop", "camp"] as const).forEach((kind, i) => {
    const id = c.bind(() => {});
    c.image("node_" + kind, 28, 84 + i * 50, 40, 40, id);
    c.text(s(nodeNames[kind]), 72, 94 + i * 50, 90, 12, cream, id, "left");
    c.hover(id, { grow: 0.06, tip: { title: s(nodeNames[kind]), body: s(nodeAbout[kind]) } });
  });
  c.paragraph(t("Kies een gloeiende plek om verder te klimmen.", "Pick a glowing spot to climb on."), 28, 352, 126, 12, muted);
  c.panel(734, 66, 150, 536, "danger");
  const boss = foes[run.region][4];
  c.text(t("DE BAAS", "THE BOSS"), 734, 82, 150, 11, muted);
  portrait(ctx, boss, 757, 100, 104);
  c.paragraph(s(boss.name), 742, 214, 134, 13, gold);
  if (boss.ruleText) c.paragraph(s(boss.ruleText), 746, 258, 126, 12, cream);
  c.text(t("HOOGTE", "ALTITUDE") + " " + run.ascent, 734, 354, 150, 12, muted);
  if (run.daily) c.text(t("Dagklim ", "Daily ") + run.daily, 734, 376, 150, 11, muted);
  if (run.bestWord) {
    c.text(t("BESTE WOORD", "BEST WORD"), 734, 420, 150, 11, muted);
    c.text(run.bestWord, 734, 440, 150, 15, gold);
    c.text(run.bestPoints, 734, 462, 150, 13, cream);
  }
  if (run.floor < 0) c.image("climber", 431, 558, 38, 44).motion = "float";
  hud(ctx, run);
  infoLine(ctx, 566);
}

// ── Duel ────────────────────────────────────────────────────────────────────

const premiumNames: Record<string, Text> = {
  DL: ["Dubbele letterwaarde", "Double letter"],
  TL: ["Driedubbele letterwaarde", "Triple letter"],
  DW: ["Dubbele woordwaarde", "Double word"],
  TW: ["Driedubbele woordwaarde", "Triple word"],
  ST: ["Start: dubbele woordwaarde", "Start: double word"],
};

function cellXY(cell: number) {
  return { x: BOARD.x + (cell % SIZE) * BOARD.cell, y: BOARD.y + Math.floor(cell / SIZE) * BOARD.cell };
}

function board(ctx: Ctx, duel: Duel) {
  const { app, c, s, t, now } = ctx;
  const { x, y, cell: size } = BOARD;
  const span = SIZE * size;
  c.image("board_frame", x - 15, y - 15, span + 30, span + 30);
  const frozen = game.bossRule(duel) === "ice";
  const mine = new Map(app.pending.map((p) => [p.cell, p]));
  const result = game.currentPreview(app);
  const foeFx = app.effects.find((e) => e.kind === "foeTiles");
  const mineFx = app.effects.find((e) => e.kind === "mine");
  const lastCells = new Set(duel.last?.cells ?? []);
  const held = game.myTurn(app) ? game.rackLeft(app).find((item) => item.id === app.picked) : undefined;
  for (let cell = 0; cell < SIZE * SIZE; cell++) {
    const p = cellXY(cell);
    const premium = premiumAt(cell);
    const id = c.bind(() => game.tapCell(app, cell));
    const ice = frozen && !!premium && premium !== "ST";
    const square = c.image("cell_" + (ice ? "ICE" : premium || cell % 2), p.x, p.y, size, size, id);
    square.ref = { pile: "cell", index: cell };
    const there = duel.board[cell];
    const taken = there || mine.has(cell);
    if (app.cursor?.cell === cell) {
      c.box(p.x + 1, p.y + 1, size - 2, size - 2, { fill: "#ffd77a44", stroke: gold, line: 3, radius: 8 }, id).motion = "glow";
      c.text(app.cursor.down ? "▼" : "▶", p.x, p.y + 10, size, 18, gold, id);
    }
    const name = premiumNames[premium];
    c.hover(id, {
      ring: !taken,
      tip: there
        ? there.enchant
          ? tileTip(ctx, there)
          : undefined
        : name && !mine.has(cell)
          ? { title: s(name), body: ice ? t("Bevroren door de IJskoning.", "Frozen by the Ice King.") : undefined, art: "cell_" + (ice ? "ICE" : premium) }
          : undefined,
    });
    // A faint copy of the tile in hand shows where it would land.
    const over = app.pointer;
    if (held && !taken && over && over.x >= p.x && over.x < p.x + size && over.y >= p.y && over.y < p.y + size)
      tile(ctx, held, p.x + 2, p.y + 1, size - 4, null, { alpha: 0.55 });
  }
  for (let cell = 0; cell < SIZE * SIZE; cell++) {
    const there = duel.board[cell];
    if (!there) continue;
    const p = cellXY(cell);
    let { x: tx, y: ty } = p;
    const dropping = foeFx?.cells?.indexOf(cell) ?? -1;
    if (foeFx && dropping >= 0) {
      // The foe's tiles fly in from their portrait, one after another.
      const q = smooth(Math.max(0, Math.min(1, progress(foeFx, now) * 1.5 - dropping * 0.08)));
      tx = 60 + (p.x - 60) * q;
      ty = 90 + (p.y - 90) * q - Math.sin(q * Math.PI) * 50;
    }
    if (mineFx?.cells?.includes(cell)) ty -= Math.sin(progress(mineFx, now) * Math.PI) * 9;
    const art = there.enchant ? "tile_" + there.enchant : there.owner ? "tile_foe" : "tile_plain";
    tile(ctx, there, tx + 2, ty + 1, size - 4, null, { as: there.as, art });
    if (lastCells.has(cell)) c.box(tx + 2, ty + size - 5, size - 4, 3, { fill: duel.last!.who ? red : green, radius: 1.5 });
  }
  const bad = result?.error;
  for (const [cell, p] of mine) {
    const at = cellXY(cell);
    const id = c.bind(() => game.tapCell(app, cell));
    c.box(at.x - 1, at.y - 1, size + 2, size + 2, { fill: bad ? "#ef6a6a77" : "#8fd69477", stroke: bad ? red : green, line: 2, radius: 10 }, id);
    c.hover(id, { lift: 3 });
    const layers = tile(ctx, p.tile, at.x + 2, at.y + 1, size - 4, id, { as: p.as });
    for (const layer of layers) {
      layer.run = [id!];
      layer.ref = { pile: "cell", index: cell, tile: p.tile.id };
    }
  }
  // The score hangs on the last tile of the word being laid.
  if (result && !result.error) {
    const end = cellXY(Math.max(...app.pending.map((p) => p.cell)));
    const bx = Math.min(end.x + size - 16, x + span - 38);
    const by = Math.max(y, end.y - 12);
    c.box(bx - 1, by + 2, 42, 26, { fill: "#00000066", radius: 13 });
    c.box(bx, by, 40, 26, { fill: "#fff1c9", to: "#f0a93f", stroke: "#7a4a10", line: 2, radius: 13 });
    c.text(result.total, bx, by + 3, 40, 14, ink);
  }
  // Sparks fly off a word as it lands, and a big one gets a cheer.
  if (mineFx?.cells && duel.last?.who === 0) {
    const q = progress(mineFx, now);
    mineFx.cells.forEach((cell, i) => {
      const at = cellXY(cell);
      for (let k = 0; k < 3; k++) {
        const angle = i * 2.3 + k * 2.1;
        const spark = c.image("spark", at.x + 13 + Math.cos(angle) * q * 42, at.y + 13 + Math.sin(angle) * q * 30 - q * 26, 20, 20);
        spark.alpha = 1 - q;
      }
    });
    if (duel.last.points >= 20) {
      const cheer = duel.last.points >= 45 ? t("FENOMENAAL!", "PHENOMENAL!") : duel.last.points >= 30 ? t("FANTASTISCH!", "FANTASTIC!") : t("MOOI!", "NICE!");
      const fade = q > 0.75 ? (1 - q) / 0.25 : 1;
      const dy = 235 - smooth(Math.min(1, q * 2)) * 30;
      c.text(cheer, x + 3, dy + 3, span, 38, "#000000").alpha = fade * 0.6;
      c.text(cheer, x, dy, span, 38, "#ffd86a").alpha = fade;
    }
  }
}

function rack(ctx: Ctx, duel: Duel) {
  const { app, c, t } = ctx;
  const size = 52;
  const gap = 6;
  const count = rackSize(app.saved.run ?? undefined);
  const width = count * size + (count - 1) * gap;
  const left = 450 - width / 2;
  const top = 532;
  const slots = c.image("rack", left - 18, top - 8, width + 36, 78, c.bind(() => {}));
  slots.ref = { pile: "rack", index: count };
  const shown = game.rackLeft(app);
  for (let i = 0; i < count; i++) {
    const x = left + i * (size + gap);
    // Slots take an id so that every host can drop onto them.
    const slot = c.box(x, top, size, size + 5, { fill: "#00000033", radius: 10 }, c.bind(() => {}));
    slot.ref = { pile: "rack", index: i };
    const item = shown[i];
    if (!item) continue;
    const chosen = app.picked === item.id || app.swapping?.includes(item.id);
    const id = c.bind(() => game.tapRack(app, item.id));
    const y = chosen ? top - 10 : top;
    if (chosen) c.box(x - 3, y - 3, size + 6, size + 10, { fill: app.swapping ? "#ef6a6a88" : "#ffd77a88", stroke: app.swapping ? red : gold, line: 2, radius: 11 }, id);
    const layers = tile(ctx, item, x, y, size, id);
    const special = item.enchant || item.letter === "?";
    c.hover(id, { lift: 7, tip: special ? tileTip(ctx, item) : undefined });
    for (const layer of layers) {
      layer.run = [id!];
      layer.ref = { pile: "rack", index: i, tile: item.id };
    }
    if (duel.iced === item.id) {
      c.box(x - 1, y - 1, size + 2, size + 6, { fill: "#bfe6f7aa", stroke: "#e8fbff", radius: 9 }, id);
      c.text("❄", x, y + 12, size, 24, ink, id);
    }
  }
  const busy = !game.myTurn(app);
  const act = (fn: () => void) => (busy ? null : fn);
  const y = 616;
  if (app.swapping) {
    c.text(t("Kies de stenen die je wilt ruilen.", "Choose the tiles to swap."), 150, 670, 600, 13, gold);
    c.button(t("Annuleren", "Cancel"), 262, y, 180, act(() => game.recall(app)), "secondary", 44, 15);
    c.button(t("Ruil ", "Swap ") + app.swapping.length, 458, y, 180, app.swapping.length ? () => game.swap(app) : null, "primary", 44, 15);
    return;
  }
  const classic = duel.mode === "classic";
  const hint = (id: number | null, title: string, body: string) => c.hover(id, { tip: { title, body } });
  hint(c.button(t("Schud", "Shuffle"), 196, y, 88, () => game.shuffleRack(app), "secondary", 44), t("Schud", "Shuffle"), t("Husselt je rek. Gratis.", "Mixes up your rack. Free."));
  hint(c.button(t("Terug", "Recall"), 292, y, 88, app.pending.length || app.cursor ? () => game.recall(app) : null, "secondary", 44), t("Terug (Esc)", "Recall (Esc)"), t("Haalt je stenen van het bord.", "Takes your tiles off the board."));
  hint(c.button(t("Ruil", "Swap") + (classic ? "" : " " + duel.swaps), 388, y, 88, act(() => game.swap(app)), "secondary", 44), t("Ruil", "Swap"), classic ? t("Wissel stenen. Kost je beurt.", "Exchange tiles. Costs your turn.") : t("Wissel stenen zonder je beurt te verliezen.", "Exchange tiles without losing your turn."));
  hint(c.button(t("Pas", "Pass"), 484, y, 76, act(() => game.pass(app)), "secondary", 44), t("Pas", "Pass"), t("Sla je beurt over.", "Skip your turn."));
  const play = c.button(t("SPEEL", "PLAY"), 568, y, 136, act(() => game.play(app)), app.pending.length ? "primary" : "secondary", 44, 18);
  c.hover(play, { halo: app.pending.length > 0 });
}

function foePanel(ctx: Ctx, duel: Duel) {
  const { app, c, s, t, now } = ctx;
  const foe = game.foeOf(duel);
  const hurt = app.effects.find((e) => e.kind === "hit");
  const pleased = app.effects.some((e) => e.kind === "hurt") || duel.over === "lost";
  const mood: Mood = hurt || duel.over === "won" ? "hurt" : pleased ? "gloat" : "idle";
  const shake = hurt ? Math.sin(now / 25) * 6 * (1 - progress(hurt, now)) : 0;
  const classic = duel.mode === "classic";
  c.panel(6, 6, 174, 366, foe.rule && !classic ? "danger" : "wood");
  portrait(ctx, foe, 31 + shake, 16, 124, mood);
  c.paragraph(s(foe.name), 10, 146, 166, 14, gold);
  if (classic) {
    c.text(t("PUNTEN", "POINTS"), 6, 180, 174, 10, muted);
    c.text(duel.scores[1], 6, 196, 174, 30, cream);
    c.text(t("Rek: ", "Rack: ") + duel.foeRack.length, 6, 240, 174, 12, muted);
  } else {
    c.bar(22, 182, 142, duel.foe.hp, duel.foe.maxHp, "#d4566a");
    if (foe.ruleText) {
      c.box(16, 204, 154, 52, { fill: "#5a1f30cc", stroke: "#e38b91", radius: 8 });
      c.paragraph(s(foe.ruleText), 20, 212, 146, 11, cream);
    }
  }
  const thinking = duel.toMove === 1 && !duel.over;
  const banner = app.effects.find((e) => e.kind === "banner");
  const words = banner?.value ?? (hurt ? s(foe.taunt) : null);
  const said = thinking ? t("Even denken", "Thinking") + ".".repeat(1 + (Math.floor(now / 250) % 3)) : words;
  if (said) {
    c.panel(14, 262, 158, 62, "parchment");
    c.paragraph(said, 22, 273, 142, 12, ink);
  }
  const last = duel.last;
  if (duel.note === "avalanche") c.paragraph(t("Lawine! Het bord is schoongeveegd.", "Avalanche! The board is swept clean."), 14, 328, 158, 12, "#cdeeff");
  else if (duel.note === "roped") c.paragraph(t("Vastgebonden! Beurt gemist.", "Roped! Turn missed."), 14, 332, 158, 12, green);
  else if (duel.note === "foepass") c.paragraph(t("Geen woord. Past.", "No word. Passes."), 14, 332, 158, 12, green);
  else if (duel.note === "phoenix") c.paragraph(t("De veer redt je!", "The feather saves you!"), 14, 332, 158, 12, gold);
  else if (last?.who === 1) c.paragraph(last.word + "  ·  " + last.points + (classic ? "" : t(" schade", " damage")), 14, 332, 158, 13, red);
}

function bonusName(ctx: Ctx, source: string) {
  const { s, t } = ctx;
  if (source === "bingo") return t("Alle stenen", "All tiles");
  if (source === "flame") return s(enchants.flame.name);
  if (source === "frost") return s(enchants.frost.name);
  if (source === "spark") return s(supply("spark").name);
  return s(charm(source).name);
}

function scorePanel(ctx: Ctx, duel: Duel) {
  const { app, c, s, t, now } = ctx;
  const run = app.saved.run;
  const result = game.currentPreview(app);
  c.panel(720, 6, 174, 258);
  const last = duel.last?.who === 0 ? duel.last : null;
  if (app.pending.length && result) {
    const bad = result.error || result.blocked;
    c.text(t("DIT WOORD", "THIS WORD"), 718, 20, 172, 10, muted);
    const word = result.words[0]?.word ?? app.pending.map((p) => p.as).join("");
    c.text(word, 718, 36, 172, word.length > 9 ? 16 : 20, bad ? red : cream);
    if (result.error) c.paragraph(s(game.complaint(result)), 726, 78, 156, 12, red);
    else {
      c.text(result.total, 718, 66, 172, 40, result.blocked ? red : gold);
      let y = 120;
      for (const w of result.words.slice(0, 3)) {
        c.text(w.word + "  " + w.score, 718, y, 172, 11, muted);
        y += 15;
      }
      for (const bonus of result.bonuses.slice(0, 5)) {
        c.text(bonusName(ctx, bonus.source) + " " + bonus.text, 718, y, 172, 11, green);
        y += 15;
      }
      if (result.blocked) c.text(t("Te kort voor deze baas", "Too short for this boss"), 718, y, 172, 11, red);
    }
  } else if (app.message) c.paragraph(s(app.message), 726, 40, 156, 14, red);
  else if (last) {
    c.text(t("GESPEELD", "PLAYED"), 718, 20, 172, 10, muted);
    c.text(last.word, 718, 38, 172, last.word.length > 9 ? 16 : 20, cream);
    c.text("+" + last.points, 718, 68, 172, 36, gold);
    last.bonuses.slice(0, 6).forEach((b, i) => c.text(bonusName(ctx, b.source) + " " + b.text, 718, 124 + i * 15, 172, 11, green));
  } else {
    c.text(app.cursor ? t("TYPEN", "TYPING") : t("JOUW BEURT", "YOUR TURN"), 718, 24, 172, 12, muted);
    c.paragraph(
      app.cursor
        ? t("Typ of tik letters. Tik het vakje nog eens om te draaien.", "Type or tap letters. Tap the square again to turn.")
        : duel.board[CENTER]
          ? t("Sluit aan op een woord op het bord.", "Connect to a word on the board.")
          : t("Begin op de ster in het midden.", "Start on the star in the middle."),
      728, 52, 152, 13, cream,
    );
  }
  if (duel.spark) c.text("✦ " + t("Vonk: x2", "Spark: x2"), 718, 238, 172, 12, gold);

  c.panel(720, 268, 174, 260);
  if (duel.mode === "classic") {
    c.text(t("JOUW PUNTEN", "YOUR POINTS"), 718, 284, 172, 10, muted);
    c.text(duel.scores[0], 718, 302, 172, 34, gold);
    c.text(t("Nog in de zak", "Left in the bag"), 718, 364, 172, 11, muted);
    c.text(duel.bag.length, 718, 382, 172, 22, cream);
    return;
  }
  const hurt = app.effects.find((e) => e.kind === "hurt");
  const shake = hurt ? Math.sin(now / 22) * 6 * (1 - progress(hurt, now)) : 0;
  c.text(t("WARMTE", "WARMTH"), 718, 278, 172, 10, muted);
  c.bar(732 + shake, 300, 144, run!.warmth, run!.maxWarmth, "#e8784f");
  coinsAt(ctx, run!.coins, 732, 322);
  c.text(t("Zak ", "Bag ") + duel.bag.length, 806, 324, 72, 12, muted);
  charmRow(ctx, run!.charms, 728, 354, 36, 4);
  if (!run!.charms.length) c.text(t("Geen amuletten", "No charms"), 718, 366, 172, 11, "#6f8799");
  supplyRow(ctx, run!, 724, 466);
}

function duelScreen(ctx: Ctx) {
  const { app, c, t, now } = ctx;
  const duel = app.saved.duel!;
  board(ctx, duel);
  foePanel(ctx, duel);
  scorePanel(ctx, duel);
  rack(ctx, duel);
  c.button("☰  Menu", 16, 640, 110, () => (app.modal = "menu"));
  infoLine(ctx, 482);
  // Damage floats up from whoever took it.
  for (const e of app.effects) {
    if (e.kind !== "hit" && e.kind !== "hurt") continue;
    if (duel.mode === "classic") continue;
    const p = progress(e, now);
    const x = e.kind === "hit" ? 33 : 747;
    const y = (e.kind === "hit" ? 110 : 296) - p * 60;
    const fade = p > 0.7 ? (1 - p) / 0.3 : 1;
    c.text(e.value!, x + 2, y + 2, 120, 38, "#000000").alpha = fade * 0.65;
    c.text(e.value!, x, y, 120, 38, e.kind === "hit" ? "#ffd86a" : red).alpha = fade;
  }
  if (duel.over) {
    const won = duel.over === "won";
    c.box(-300, -100, 1500, 900, { fill: "#040d1877" });
    c.panel(210, 170, 480, 236, won ? "gold" : "danger");
    portrait(ctx, game.foeOf(duel), 236, 206, 128, won ? "hurt" : duel.over === "draw" ? "idle" : "gloat", false);
    c.text(won ? t("Gewonnen!", "Victory!") : duel.over === "draw" ? t("Gelijkspel", "A draw") : t("De kou wint", "The cold wins"), 370, 206, 300, 30, won ? gold : cream);
    c.text(duel.last ? duel.last.word + " · " + duel.last.points : "", 370, 262, 300, 16, muted);
    c.hover(c.button(t("Verder", "Continue"), 430, 320, 180, () => game.settle(app), "primary", 48, 17), { halo: true });
  }
}

// ── Rewards, shop, camp and events ──────────────────────────────────────────

function cardFrame(ctx: Ctx, x: number, y: number, w: number, h: number, fn: (() => void) | null, rare = false) {
  const id = ctx.c.bind(fn);
  ctx.c.panel(x, y, w, h, rare ? "gold" : "wood", id);
  if (fn) ctx.c.hover(id, { lift: 7, grow: 0.035, halo: true });
  return id;
}

function giftCard(ctx: Ctx, gift: Gift, x: number, y: number, fn: () => void) {
  const { c, s, t } = ctx;
  const start = c.layers.length;
  const rare = gift.kind === "charm" && !!charm(gift.id!).rare;
  const id = cardFrame(ctx, x, y, 200, 240, fn, rare);
  let kind: string, name: string, about: string;
  if (gift.kind === "charm") {
    const item = charm(gift.id!);
    kind = rare ? t("ZELDZAAM AMULET", "RARE CHARM") : t("AMULET", "CHARM");
    name = s(item.name);
    about = s(item.text);
    c.image("charm_" + item.id, x + 60, y + 34, 80, 80, id);
  } else if (gift.kind === "supply") {
    const item = supply(gift.id!);
    kind = t("VOORRAAD", "SUPPLY");
    name = s(item.name);
    about = s(item.text);
    c.image("supply_" + item.id, x + 62, y + 36, 76, 76, id);
  } else {
    const item = enchants[gift.tile!.enchant!];
    kind = gift.kind === "tile" ? t("NIEUWE STEEN", "NEW TILE") : t("SLIJP EEN STEEN", "HONE A TILE");
    name = s(item.name);
    about = s(item.text);
    tile(ctx, gift.tile!, x + 66, y + 38, 68, id);
  }
  c.text(kind, x, y + 10, 200, 10, muted, id);
  c.paragraph(name, x + 8, y + 132, 184, 15, gold, id);
  c.paragraph(about, x + 12, y + 180, 176, 12, cream, id);
  c.claim(start, id);
}

function rewardScreen(ctx: Ctx) {
  const { app, c, t } = ctx;
  const run = app.saved.run!;
  const reward = app.saved.reward!;
  topBar(ctx, t("Duel gewonnen!", "Duel won!"));
  c.text("+" + reward.coins + " " + t("munten", "coins"), 150, 84, 600, 20, gold);
  c.text(t("Kies één beloning", "Choose one reward"), 150, 120, 600, 15, cream);
  reward.gifts.forEach((gift, i) => giftCard(ctx, gift, 128 + i * 222, 166, () => game.takeReward(app, i)));
  c.button(t("Niets nemen", "Take nothing"), 370, 440, 160, () => game.takeReward(app, null));
  if (app.saved.kind === "boss")
    c.text(t("De helft van je warmte is hersteld.", "Half your warmth is restored."), 150, 500, 600, 14, green);
  hud(ctx, run);
  infoLine(ctx, 560);
}

function shopScreen(ctx: Ctx) {
  const { app, c, s, t } = ctx;
  const run = app.saved.run!;
  const shop = app.saved.shop!;
  topBar(ctx, t("De handelaar", "The trader"));
  const price = (value: number, x: number, y: number, sold: boolean, id: number | null) => {
    if (sold) return c.text(t("VERKOCHT", "SOLD"), x - 30, y + 2, 110, 12, muted, id);
    c.image("coin", x, y, 20, 20, id);
    c.text(value, x + 23, y, 40, 14, run.coins >= value ? gold : red, id, "left");
  };
  shop.charms.forEach((offer, i) => {
    const item = charm(offer.id);
    const x = 40 + i * 190;
    const id = cardFrame(ctx, x, 70, 176, 218, offer.sold ? null : () => game.buy(app, "charms", i), !!item.rare);
    c.image("charm_" + item.id, x + 54, 84, 68, 68, id);
    c.paragraph(s(item.name), x + 6, 158, 164, 13, gold, id);
    c.paragraph(s(item.text), x + 12, 200, 152, 11, cream, id);
    price(item.price, x + 62, 256, offer.sold, id);
  });
  shop.tiles.forEach((offer, i) => {
    const item = enchants[offer.tile.enchant!];
    const x = 40 + i * 190;
    const id = cardFrame(ctx, x, 298, 176, 192, offer.sold ? null : () => game.buy(app, "tiles", i));
    const start = c.layers.length;
    tile(ctx, offer.tile, x + 62, 312, 52, id);
    c.claim(start, id);
    c.text(s(item.name), x, 378, 176, 13, gold, id);
    c.paragraph(s(item.text), x + 12, 402, 152, 11, cream, id);
    price(offer.price, x + 62, 458, offer.sold, id);
  });
  shop.supplies.forEach((offer, i) => {
    const item = supply(offer.id);
    const y = 70 + i * 150;
    const id = cardFrame(ctx, 630, y, 230, 140, offer.sold ? null : () => game.buy(app, "supplies", i));
    c.image("supply_" + item.id, 642, y + 14, 54, 54, id);
    c.paragraph(s(item.name), 700, y + 18, 152, 13, gold, id);
    c.paragraph(s(item.text), 644, y + 76, 202, 11, cream, id);
    price(item.price, 724, y + 108, offer.sold, id);
  });
  c.hover(
    c.button(shop.removed ? t("Steen verwijderd", "Tile removed") : t("Steen weg · ", "Remove tile · ") + runs.REMOVE_PRICE, 630, 376, 230, shop.removed ? null : () => game.askRemove(app), "secondary", 46),
    { tip: { title: t("Steen weg", "Remove a tile"), body: t("Een dunnere zak geeft vaker je beste letters.", "A thinner bag draws your best letters more often.") } },
  );
  c.button(t("Verder klimmen", "Climb on"), 630, 434, 230, () => game.leave(app), "primary", 56, 17);
  const stall = c.bind(() => {});
  c.image("scene_shop", 40, 500, 208, 104, stall);
  c.hover(stall, { grow: 0.05 });
  c.panel(262, 522, 300, 58, "parchment");
  c.paragraph(t("Kijk gerust rond, klimmer!", "Have a good look, climber!"), 274, 543, 276, 13, ink);
  hud(ctx, run);
  infoLine(ctx, 560);
}

function campScreen(ctx: Ctx) {
  const { app, c, s, t, now } = ctx;
  const run = app.saved.run!;
  const camp = app.saved.camp!;
  topBar(ctx, t("Kamp", "Camp"));
  c.image("scene_camp", 280, 62, 340, 170);
  const ember = c.image("halo", 466, 160 + Math.sin(now / 300), 60, 60);
  ember.alpha = 0.4;
  ember.motion = "glow";
  c.panel(60, 244, 250, 348);
  c.text(t("Uitrusten", "Rest"), 60, 266, 250, 24, gold);
  c.paragraph(t("Herstel " + runs.restAmount(run) + " warmte bij het vuur.", "Restore " + runs.restAmount(run) + " warmth by the fire."), 85, 320, 200, 14, cream);
  c.image("supply_cocoa", 145, 408, 80, 80);
  c.hover(c.button(t("Slapen", "Sleep"), 105, 520, 160, () => game.rest(app), "primary", 48, 16), { halo: true });
  c.panel(330, 244, 510, 348);
  c.text(t("Of slijp één steen", "Or hone one tile"), 330, 266, 510, 24, gold);
  camp.forge.forEach((option, i) => {
    const item = run.bag.find((b) => b.id === option.id);
    if (!item) return;
    const x = 352 + i * 118;
    const id = cardFrame(ctx, x, 312, 112, 250, () => game.forge(app, i));
    const start = c.layers.length;
    tile(ctx, { ...item, enchant: option.enchant }, x + 27, 332, 58, id);
    c.claim(start, id);
    const magic = enchants[option.enchant];
    c.paragraph(s(magic.name), x + 6, 412, 100, 12, gold, id);
    c.paragraph(s(magic.text), x + 8, 460, 96, 11, cream, id);
  });
  hud(ctx, run);
  infoLine(ctx, 556);
}

function eventScreen(ctx: Ctx) {
  const { app, c, s, t } = ctx;
  const run = app.saved.run!;
  const state = app.saved.event!;
  const event = events.find((e) => e.id === state.id)!;
  topBar(ctx, s(event.title));
  c.panel(150, 66, 600, 536, "gold");
  c.image("scene_" + event.id, 238, 86, 424, 212);
  c.paragraph(s(event.text), 190, 318, 520, 16, cream);
  if (state.choice === null)
    event.choices.forEach((choice, i) =>
      c.hover(c.button(s(choice.label), 280, 434 + i * 62, 340, runs.canChoose(run, choice) ? () => game.choose(app, i) : null, i ? "secondary" : "primary", 50, 16), { grow: 0.03, halo: true }),
    );
  else {
    c.paragraph(state.outcome, 190, 428, 520, 18, gold);
    c.hover(c.button(t("Verder", "Continue"), 360, 516, 180, () => game.leave(app), "primary", 48, 17), { halo: true });
  }
  hud(ctx, run);
}

function endScreen(ctx: Ctx) {
  const { app, c, s, t } = ctx;
  const run = app.saved.run!;
  const won = app.screen === "victory";
  c.panel(170, 24, 560, 652, won ? "gold" : "danger");
  c.text(won ? t("De top!", "The summit!") : t("Ingesneeuwd", "Snowed in"), 170, 46, 560, 38, won ? gold : cream);
  c.image(won ? "scene_victory" : "scene_defeat", 270, 104, 360, 180);
  c.paragraph(
    won
      ? t("De IJskoning zwijgt. Boven de wolken heb jij het laatste woord.", "The Ice King falls silent. Above the clouds, you have the last word.")
      : t("De berg wint deze keer. Elke klim leert je nieuwe woorden.", "The mountain wins this time. Every climb teaches new words."),
    220, 298, 460, 15, cream,
  );
  const stage = run.region * runs.FLOORS + Math.max(0, run.floor) + 1;
  const rows: [string, string | number][] = [
    [t("Regio", "Region"), s(regions[run.region].name)],
    [t("Etappe", "Stage"), stage + " / " + 3 * runs.FLOORS],
    [t("Duels gewonnen", "Duels won"), run.duels + (won ? 1 : 0)],
    [t("Woorden gelegd", "Words played"), run.words],
    [t("Beste woord", "Best word"), run.bestWord ? run.bestWord + " · " + run.bestPoints : "—"],
  ];
  rows.forEach(([label, value], i) => {
    c.box(220, 356 + i * 30, 460, 27, { fill: i % 2 ? "#00000000" : "#ffffff10", radius: 8 });
    c.text(label, 236, 360 + i * 30, 200, 14, muted, null, "left");
    c.text(value, 430, 359 + i * 30, 250, 15, cream);
  });
  charmRow(ctx, run.charms, 450 - (run.charms.length * 45 - 5) / 2, 518, 40, 8);
  if (won && !run.daily && run.ascent < runs.MAX_ASCENT)
    c.text(t("Hoogte " + (run.ascent + 1) + " vrijgespeeld!", "Altitude " + (run.ascent + 1) + " unlocked!"), 170, 576, 560, 15, green);
  c.hover(c.button(t("Terug naar het dal", "Back to the valley"), 340, 610, 220, () => game.endGame(app), "primary", 48, 16), { halo: true });
  infoLine(ctx, 482);
}

function resultScreen(ctx: Ctx) {
  const { app, c, s, t } = ctx;
  const duel = app.saved.duel!;
  const won = duel.over === "won";
  c.panel(230, 150, 440, 390, won ? "gold" : "wood");
  c.text(won ? t("Gewonnen!", "You win!") : duel.over === "draw" ? t("Gelijkspel", "A draw") : t("Verloren", "You lose"), 230, 178, 440, 40, won ? gold : cream);
  portrait(ctx, game.foeOf(duel), 390, 236, 120, won ? "hurt" : duel.over === "draw" ? "idle" : "gloat", false);
  c.text(s(game.foeOf(duel).name), 230, 356, 440, 14, muted);
  c.text(duel.scores[0] + "  –  " + duel.scores[1], 230, 384, 440, 34, cream);
  c.button(t("Nog een keer", "Play again"), 270, 466, 170, () => game.startClassic(app), "primary", 46, 16);
  c.button(t("Hoofdmenu", "Main menu"), 460, 466, 170, () => game.endGame(app), "secondary", 46, 16);
}

// ── Overlays ────────────────────────────────────────────────────────────────

function modals(ctx: Ctx) {
  const { app, c, t } = ctx;
  if (!app.modal) return;
  const close = () => {
    app.modal = "";
    app.blank = null;
  };
  // The shade swallows taps meant for the screen underneath.
  c.box(-300, -100, 1500, 900, { fill: "#040d18bb" }, c.bind(close));
  const frame = (x: number, y: number, w: number, h: number, title: string) => {
    c.panel(x, y, w, h, "gold", c.bind(() => {}));
    c.text(title, x, y + 18, w, 22, gold);
  };
  if (app.modal === "menu") {
    frame(320, 160, 260, 340, t("Pauze", "Paused"));
    c.button(t("Verder spelen", "Resume"), 350, 220, 200, close, "primary", 44);
    c.button(t("Uitleg", "How to play"), 350, 274, 200, () => game.open(app, "help"), "secondary", 44);
    c.button(t("Geluid: ", "Sound: ") + (app.saved.sound ? t("aan", "on") : t("uit", "off")), 350, 328, 200, () => (app.saved.sound = !app.saved.sound), "secondary", 44);
    c.button(t("Hoofdmenu", "Main menu"), 350, 382, 200, () => game.open(app, "title"), "secondary", 44);
    c.button(t("Opgeven", "Abandon"), 350, 436, 200, () => (app.modal = "abandon"), "danger", 44);
  } else if (app.modal === "overwrite") {
    frame(250, 240, 400, 190, t("Opnieuw beginnen?", "Start over?"));
    c.text(t("Je huidige tocht gaat verloren.", "Your current game will be lost."), 250, 296, 400, 14, cream);
    c.button(t("Toch niet", "Keep it"), 292, 352, 150, close, "primary", 44);
    c.button(t("Opnieuw", "Start over"), 458, 352, 150, () => game.begin(app, app.starting, true), "danger", 44);
  } else if (app.modal === "abandon") {
    frame(270, 240, 360, 190, t("Echt opgeven?", "Really give up?"));
    c.text(t("Deze tocht gaat verloren.", "This game will be lost."), 270, 296, 360, 14, cream);
    c.button(t("Toch niet", "Keep going"), 292, 352, 150, close, "primary", 44);
    c.button(t("Opgeven", "Abandon"), 458, 352, 150, () => game.abandon(app), "danger", 44);
  } else if (app.modal === "blank") {
    frame(220, 170, 460, 330, t("Welke letter?", "Which letter?"));
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach((letter, i) =>
      c.button(letter, 244 + (i % 7) * 60, 224 + Math.floor(i / 7) * 60, 52, () => game.chooseBlank(app, letter), "secondary", 50, 22),
    );
    c.button(t("Annuleren", "Cancel"), 490, 440, 110, close);
  } else if (app.modal === "remove") {
    const run = app.saved.run!;
    const picks = app.saved.shop!.picks;
    frame(190, 220, 520, 250, t("Welke steen laat je achter?", "Which tile do you leave behind?"));
    picks.forEach((id, i) => {
      const item = run.bag.find((b) => b.id === id);
      if (!item) return;
      const tap = c.bind(() => game.remove(app, id));
      tile(ctx, item, 220 + i * 80, 300, 60, tap);
      c.hover(tap, { lift: 6, grow: 0.08, halo: true, tip: tileTip(ctx, item) });
    });
    c.button(t("Annuleren", "Cancel"), 390, 406, 120, close);
  } else if (app.modal === "bag") bagModal(ctx, frame, close);
}

function bagModal(
  ctx: Ctx,
  frame: (x: number, y: number, w: number, h: number, title: string) => void,
  close: () => void,
) {
  const { app, c, t } = ctx;
  const run = app.saved.run!;
  const tiles = [...run.bag].sort((a, b) => a.letter.localeCompare(b.letter));
  frame(80, 50, 740, 600, t("Jouw zak", "Your bag") + " · " + tiles.length);
  const per = 14;
  const step = tiles.length > per * 8 ? 40 : 50;
  tiles.slice(0, per * Math.floor(500 / step)).forEach((item, i) => {
    const id = c.bind(() => {});
    tile(ctx, item, 104 + (i % per) * 50, 100 + Math.floor(i / per) * step, Math.min(40, step - 6), id);
    c.hover(id, { lift: 3, grow: 0.15, tip: tileTip(ctx, item) });
  });
  c.button(t("Sluiten", "Close"), 390, 596, 120, close, "primary");
}

const confettiColors = ["#f4ca83", "#ef6a6a", "#8fd694", "#7fc4ef", "#fff8e6", "#c79bf2"];

function confetti({ app, c, now }: Ctx) {
  const e = app.effects.find((effect) => effect.kind === "confetti");
  if (!e) return;
  const p = progress(e, now);
  for (let i = 0; i < 60; i++) {
    const x = ((i * 137.5) % 880) + 10 + Math.sin(p * 9 + i) * 22;
    const y = -40 - ((i * 53) % 260) + p * (760 + ((i * 31) % 200));
    const flake = c.box(x, y, 8, i % 3 ? 12 : 8, { fill: confettiColors[i % confettiColors.length], radius: 2 });
    flake.alpha = p > 0.8 ? (1 - p) / 0.2 : 1;
  }
}


// ── Dragging ────────────────────────────────────────────────────────────────

/** The square or rack slot under a dragged tile. */
export function dropAt(layers: Layer[], source: Layer, x: number, y: number): Layer | undefined {
  for (let i = layers.length - 1; i >= 0; i--) {
    const l = layers[i];
    if (l.ref && !source.run!.includes(l.id!) && x >= l.x && x <= l.x + l.w && y >= l.y && y <= l.y + l.h)
      return l;
  }
}

export function drop(app: App, source: Layer, target: Layer) {
  const id = source.ref?.tile;
  if (id === undefined || !target.ref) return;
  if (target.ref.pile === "cell") game.dropOnCell(app, id, target.ref.index);
  else game.dropOnRack(app, id, target.ref.index);
}

/** Keyboard and menu commands from the hosts. */
export function command(app: App, key: string) {
  if (key.startsWith("type")) return game.typeLetter(app, key.slice(4).toUpperCase());
  if (key === "back") return game.backspace(app);
  if (key === "turn") return game.turnCursor(app);
  if (key === "menu") {
    if (app.screen !== "title") app.modal = app.modal === "menu" ? "" : "menu";
  } else if (key === "help") {
    if (app.screen !== "help") game.open(app, "help");
  } else if (key === "close") {
    if (app.modal) {
      app.modal = "";
      app.blank = null;
    } else if (["help", "stats", "collection"].includes(app.screen)) game.goBack(app);
    else if (app.screen === "duel") {
      if (app.pending.length || app.cursor || app.swapping || app.picked !== null) game.recall(app);
      else app.modal = "menu";
    } else if (app.screen !== "title") app.modal = "menu";
  } else if (key === "save") {
    // Enter plays the word, or moves past the end of a duel.
    if (app.screen !== "duel" || app.modal) return;
    if (app.saved.duel?.over) game.settle(app);
    else if (app.swapping) game.swap(app);
    else game.play(app);
  } else if (key === "shuffle" && app.screen === "duel") game.shuffleRack(app);
  else if (key === "recall" && app.screen === "duel") game.recall(app);
}
