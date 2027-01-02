// Every screen, drawn from the application state at a moment in time.
import { CENTER, SIZE, premiumOf } from "./board";
import { charm, charms, enchants, foes, habits, regions, say, source } from "./content";
import type { Foe, Text } from "./content";
import { canvas, cream, gold, green, ink, muted, red, type Canvas, type Layer, type Scene, type Tip } from "./draw";
import { rackSize, type Duel } from "./duel";
import { drained, glint, live, progress, shake, smooth, strikes, tally, type Stage } from "./fx";
import * as game from "./game";
import type { App } from "./game";
import { pages } from "./help";
import type { Preview } from "./duel";
import * as runs from "./run";
import type { Gift, RewardKind, Route, Run } from "./run";
import { letterValue, type Tile, type Enchant } from "./tiles";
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

// view() drops finished effects, so any left still need frames.
export const effectsRunning = (app: App, now: number) =>
  app.effects.length > 0 ||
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
    path: pathScreen,
    duel: duelScreen,
    reward: rewardScreen,
    bag: bagScreen,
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
      : app.screen === "victory" || app.screen === "help" || app.screen === "stats" ||
          // It is too warm for snow at the springs.
          (app.saved.run && runs.themeOf(app.saved.run) === 5 && app.screen !== "title" && app.screen !== "collection")
        ? undefined
        : "snow";
  return { scene: { title: "Lettertop", layers: c.layers, weather }, actions: c.actions };
}

function backdrop({ app, c }: Ctx) {
  const region = app.saved.run ? runs.themeOf(app.saved.run) : 0;
  const art =
    app.screen === "title" || app.screen === "help" || app.screen === "stats"
      ? "bg_title"
      : app.screen === "victory"
        ? "bg_dawn"
        : ["bg_valley", "bg_ridge", "bg_summit", "bg_dawn", "bg_aurora", "bg_springs"][region];
  c.image(art, -250, -80, 1400, 860);
}

// ── Shared pieces ───────────────────────────────────────────────────────────

type Mood = "idle" | "hurt" | "gloat";
const foeArt = (foe: Foe, mood: Mood = "idle") => "foe_" + (foe.art ?? foe.id) + "_" + mood;

function tileTip({ lang, t }: Ctx, item: Tile): Tip {
  const value = letterValue(lang, item);
  if (item.letter === "?")
    return { title: t("Blanco steen", "Blank tile"), body: t("Mag elke letter zijn. Telt zelf 0 punten.", "Stands for any letter. Scores 0 itself."), art: "tile_plain" };
  const title = item.letter + " · " + value + " " + (value === 1 ? t("punt", "point") : t("punten", "points"));
  const magic = item.enchant && enchants[item.enchant];
  if (!magic) return { title, art: "tile_plain" };
  return { title, body: say(lang, magic.text), art: "tile_" + item.enchant, note: say(lang, magic.name) };
}

function charmTip({ s, t, app }: Ctx, id: string): Tip {
  const item = charm(id);
  // How far the snowball has rolled.
  const size = id === "snowball" ? (app.saved.run?.snowball ?? 0) : 0;
  const body = s(item.text) + (size ? t(" (nu +", " (now +") + size + ")" : "");
  return { title: s(item.name), body, art: "charm_" + id, note: s(tierNames[item.tier - 1]) };
}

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
    c.image(t.enchant ? "tile_" + t.enchant : (options.art ?? "tile_plain"), x, y, size, size + size * 0.08, id),
    c.text(shown, x, y + size * 0.06, size - size * 0.1, Math.round(size * 0.56), t.letter === "?" ? "#7a5b9c" : ink, id),
  ];
  const value = letterValue(lang, t);
  if (value && size >= 30)
    layers.push(c.text(value, x + size * 0.6, y + size * 0.56, size * 0.38, Math.round(size * 0.22), "#5b4630", id));
  if (options.alpha !== undefined) for (const layer of layers) layer.alpha = options.alpha;
  return layers;
}


function charmRow(ctx: Ctx, ids: string[], x: number, y: number, size: number, perRow: number) {
  const { app, c } = ctx;
  ids.forEach((id, i) => {
    const tap = c.bind(() => game.describe(app, id));
    c.image("charm_" + id, x + (i % perRow) * (size + 5), y + Math.floor(i / perRow) * (size + 5), size, size, tap);
    c.hover(tap, { lift: 4, grow: 0.15, tip: charmTip(ctx, id) });
  });
}

/** Asks for a second tap, so a hint is never spent by accident. */
function hintButton(ctx: Ctx, run: Run) {
  const { app, c, t, now } = ctx;
  const armed = game.hintArmed(app);
  const able = !!run.hints && game.myTurn(app);
  c.image("supply_insight", 786, 404, 42, 42).alpha = able ? 1 : 0.4;
  const label = armed ? t("Ja, gebruik 1", "Yes, use 1") : t("Hint", "Hint") + " (" + run.hints + ")";
  const id = c.button(label, 737, 454, 140, able ? () => game.hint(app) : null, armed ? "primary" : "secondary", 40, 14);
  if (armed) {
    c.text(t("Tik nog een keer", "Tap once more"), 728, 501, 158, 11, gold);
    const ring = c.box(735, 452, 144, 47, { fill: "#ffd77a00", stroke: gold, line: 2, radius: 12 });
    ring.alpha = 0.6 + 0.4 * Math.sin(now / 130);
  }
  c.hover(id, {
    halo: able,
    tip: { title: t("Hint", "Hint"), body: t("Legt je sterkste woord voor je klaar. Drie per gebied.", "Sets up your strongest word for you. Three per region.") },
  });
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
  c.text(t("WARMTE", "WARMTH"), 32, 622, 220, 11, muted, null, "left");
  c.bar(32, 648, 220, run.warmth, run.maxWarmth, "#e8784f");
  c.text(t("AMULETTEN", "CHARMS"), 290, 618, 360, 10, muted, null, "left");
  const small = run.charms.length > 8;
  charmRow(ctx, run.charms, 290, small ? 640 : 636, small ? 27 : 40, small ? 13 : 9);
  if (!run.charms.length) c.text(t("Nog geen", "None yet"), 290, 646, 120, 12, "#8fa8c0", null, "left");
  c.text(stepLabel(ctx, run), 720, 640, 150, 16, gold);
}

function topBar(ctx: Ctx, title: string) {
  const { app, c } = ctx;
  c.button("☰  Menu", 16, 14, 96, () => (app.modal = "menu"));
  c.panel(250, 6, 400, 50, "wood");
  c.text(title, 250, 15, 400, 23, gold);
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
  item(t("Nieuwe klim", "New climb"), () => game.begin(app, "climb"), t("Negen duels naar de top. Na elke winst kies je 1 van 3.", "Nine duels to the summit. After each win, pick 1 of 3."), !game.canContinue(app));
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
  c.text(t("TAAL", "LANGUAGE"), 122, 590, 190, 10, muted);
  c.button("Nederlands", 122, 614, 118, () => (saved.lang = "nl"), saved.lang === "nl" ? "primary" : "secondary");
  c.button("English", 246, 614, 80, () => (saved.lang = "en"), saved.lang === "en" ? "primary" : "secondary");
  c.text(t("NIVEAU", "DIFFICULTY"), 362, 590, 304, 10, muted);
  (["easy", "medium", "hard"] as const).forEach((level, i) =>
    c.button([t("Makkelijk", "Easy"), t("Normaal", "Normal"), t("Pittig", "Hard")][i], 362 + i * 103, 614, 98, () => (saved.difficulty = level), saved.difficulty === level ? "primary" : "secondary", 38, 13),
  );
  c.text(t("GELUID", "SOUND"), 702, 590, 78, 10, muted);
  c.button(saved.sound ? "♪ " + t("aan", "on") : "♪ " + t("uit", "off"), 702, 614, 78, () => (saved.sound = !saved.sound));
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
    [t("Hoogste stap", "Highest step"), stats.highest || "—"],
    [t("Duels gewonnen", "Duels won"), stats.duels],
    [t("Beste woord", "Best word"), stats.bestWord ? stats.bestWord + " · " + stats.bestPoints : "—"],
    [t("Beste dagklim (stap)", "Best daily (step)"), stats.dailyFloor || "—"],
    [t("Klassiek gespeeld", "Classic games"), stats.classicGames],
    [t("Klassiek gewonnen", "Classic wins"), stats.classicWins],
  ];
  rows.forEach(([label, value], i) => {
    const y = 176 + i * 52 - i * 6;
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
    const x = 12 + (i % 4) * 220;
    const y = 58 + Math.floor(i / 4) * 64;
    const known = found.includes(item.id);
    const id = c.bind(() => {});
    c.panel(x, y, 214, 61, item.tier === 3 && known ? "gold" : "wood", id);
    c.image(known ? "charm_" + item.id : "charm_unknown", x + 7, y + 11, 38, 38, id);
    c.text(known ? s(item.name) : "???", x + 50, y + 8, 158, 12, known ? cream : muted, id, "left");
    c.paragraph(known ? s(item.text) : t("Vind dit amulet op de berg.", "Find this charm on the mountain."), x + 50, y + 25, 158, 9, muted, id, "left");
    c.hover(id, { lift: 3, grow: 0.03, halo: known });
  });
}

// ── The climb ───────────────────────────────────────────────────────────────

function storyScreen(ctx: Ctx) {
  const { app, c, s, t } = ctx;
  const run = app.saved.run!;
  const region = regions[runs.themeOf(run)];
  c.panel(150, 130, 600, 430, "gold");
  c.text(runs.beyond(run) ? t("VOORBIJ DE TOP ", "BEYOND THE SUMMIT ") + runs.beyond(run) : t("REGIO ", "REGION ") + (run.region + 1) + " / 3", 150, 156, 600, 13, muted);
  c.text(s(region.name), 150, 180, 600, 36, gold);
  c.paragraph(s(region.story), 200, 244, 500, 16, cream);
  const boss = foes[runs.themeOf(run)][4];
  portrait(ctx, boss, 390, 318, 120, "gloat");
  c.text(t("Aan het eind wacht ", "At the end waits ") + s(boss.name), 150, 446, 600, 13, muted);
  c.hover(c.button(t("Op weg!", "Set out!"), 350, 486, 200, () => game.enterRegion(app), "primary", 48, 17), { halo: true });
}

const rewardLooks: Record<RewardKind, { name: Text; about: Text; art: string }> = {
  rich: { name: ["Twee magische stenen", "Two magic tiles"], about: ["Kies twee keer uit bijzondere stenen", "Choose special tiles twice"], art: "tile_seed" },
  charm: { name: ["Amulet", "Charm"], about: ["Kies 1 van 3 amuletten", "Pick 1 of 3 charms"], art: "charm_pebble" },
  workshop: { name: ["Werkbank", "Workbench"], about: ["Een steen wegdoen, verdubbelen of vasthouden", "Remove, double or keep a tile"], art: "work_double" },
  strong: { name: ["Sterk amulet", "Strong charm"], about: ["Kies 1 van 3 sterke of zeldzame amuletten", "Pick 1 of 3 strong or rare charms"], art: "charm_summit" },
  tiles: { name: ["Magische steen", "Magic tile"], about: ["Kies 1 van 3 bijzondere stenen voor je tas", "Pick 1 of 3 special tiles for your bag"], art: "tile_flame" },
};

/** Everything a path asks and gives, so the choice is an open one. */
function routeCard(ctx: Ctx, run: Run, route: Route, index: number, y: number) {
  const { app, c, s, t } = ctx;
  const boss = runs.isBoss(run);
  const foe = foes[runs.themeOf(run)][route.foe];
  const stats = runs.foeFor(run, route);
  const reward = rewardLooks[route.reward];
  const start = c.layers.length;
  const x = 478;
  const tough = route.steep || boss;
  const id = cardFrame(ctx, x, y, 406, 240, () => game.fight(app, index), tough);
  const single = !boss && run.routes.length < 2;
  const kind = boss ? t("DE BAAS", "THE BOSS") : single ? t("VASTE HALTE · IEDEREEN KOMT HIER LANGS", "FIXED STOP · EVERYONE PASSES HERE") : route.steep ? t("STEIL PAD", "STEEP PATH") : t("RUSTIG PAD", "GENTLE PATH");
  const title = [kind, route.wild && t("WILD BORD", "WILD BOARD"), runs.foeOpens(run, route) && t("VIJAND BEGINT", "FOE STARTS")]
    .filter(Boolean)
    .join(" · ");
  const traits = [foe.ruleText, foe.style && habits[foe.style]].filter(Boolean) as Text[];
  c.text(title, x + 16, y + 16, 374, 14, tough ? red : green, id);
  c.image(foeArt(foe, "idle"), x + 18, y + 40, 92, 92, id);
  c.paragraph(s(foe.name), x + 12, y + 136, 104, 13, gold, id);
  const rows: [string, string][] = [
    [t("Leven", "Health"), String(stats.maxHp)],
    [t("Aanval", "Attack"), "± " + runs.attackOf(stats) + t(" warmte per beurt", " warmth a turn")],
  ];
  rows.forEach(([label, value], i) => {
    c.box(x + 126, y + 42 + i * 30, 262, 26, { fill: "#ffffff12", radius: 8 }, id);
    c.text(label, x + 136, y + 47 + i * 30, 70, 12, muted, id, "left");
    c.text(value, x + 196, y + 46 + i * 30, 186, 13, cream, id);
  });
  // The boss shows its rule on the map; others with a trick show it here.
  if (traits.length) {
    c.box(x + 10, y + 184, 386, 24, { fill: "#6b2136cc", radius: 8 }, id);
    // A rule matters more than a habit, when there is room for one line only.
    c.text(s(traits[0]), x + 16, y + 189, 374, 12, cream, id);
  }
  c.image(reward.art, x + 128, y + 110, 52, 52, id);
  c.text(boss ? t("ALS JE WINT", "IF YOU WIN") : t("BELONING", "REWARD"), x + 188, y + 108, 196, 10, muted, id, "left");
  c.text(s(reward.name), x + 188, y + 122, 196, 15, gold, id, "left");
  c.paragraph(s(reward.about), x + 186, y + 144, 202, 11, cream, id, "left");
  c.text(single || boss ? t("Op weg", "Onwards") : t("Kies dit pad", "Take this path"), x + 16, y + (traits.length ? 214 : 200), 374, 15, tough ? red : green, id);
  c.claim(start, id);
}

/** "Step 5 / 12", or how high you are once past the summit. */
const stepLabel = ({ t }: Ctx, run: Run) =>
  t("Stap ", "Step ") + runs.stageOf(run) + (runs.beyond(run) ? " ★" : " / " + runs.REGIONS * runs.STEPS);

/** How far the next boss is, and what beating it brings. */
function ahead({ t }: Ctx, run: Run) {
  const left = runs.STEPS - 1 - run.step;
  const top = run.region === runs.REGIONS - 1;
  const after = top
    ? t("daarna sta je op de top", "then you stand on the summit")
    : t("daarna weer helemaal warm en nieuwe hints", "then full warmth and new hints");
  const until = !left
    ? t("Dit is de baas", "This is the boss")
    : left === 1
      ? t("Nog 1 duel tot de baas", "1 duel to the boss")
      : t("Nog " + left + " duels tot de baas", left + " duels to the boss");
  return until + " · " + after;
}

// Where the map's stops sit: forks from the bottom up, then the boss.
const MAP = { left: 150, middle: 241, right: 332, forks: [478, 378, 278], boss: 150 };

/** Dots along the trail; red where you have walked. */
function dots({ c }: Ctx, x1: number, y1: number, x2: number, y2: number, walked: boolean, faded = false) {
  const count = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 17));
  for (let i = 1; i < count; i++) {
    const p = i / count;
    const dot = c.box(x1 + (x2 - x1) * p - 4, y1 + (y2 - y1) * p - 4, 8, 8, {
      fill: walked ? "#c2412f" : "#8a6a48",
      stroke: walked ? "#fff0cd" : undefined,
      radius: 4,
    });
    if (faded) dot.alpha = 0.35;
  }
}

const pathTip = (ctx: Ctx, run: Run, route: Route, step: number): Tip => {
  const stats = runs.foeFor({ ...run, step }, route);
  const reward = rewardLooks[route.reward];
  return {
    title: run.plan[step]?.length < 2 ? ctx.t("Vaste halte", "Fixed stop") : route.steep ? ctx.t("Steil pad", "Steep path") : ctx.t("Rustig pad", "Gentle path"),
    body: ctx.t("Leven ", "Health ") + stats.maxHp + " · " + ctx.t("aanval ± ", "attack ± ") + runs.attackOf(stats) + ". " + ctx.t("Beloning: ", "Reward: ") + ctx.s(reward.name),
    art: reward.art,
  };
};

/** This region as a painted chart: where the trail forks, and where it does not. */
function regionMap(ctx: Ctx, run: Run) {
  const { app, c, s, t } = ctx;
  c.image("map_" + runs.themeOf(run), 16, 66, 450, 536);
  const { left, middle, right, forks } = MAP;
  const joins = [528, 428, 328, 228];
  // Which columns each step's stops stand in: both sides of a fork, or the middle.
  const columns = (step: number) => (run.plan[step].length > 1 ? [left, right] : [middle]);
  for (let step = 0; step < runs.STEPS - 1; step++) {
    const done = step < run.step;
    columns(step).forEach((x, side) => {
      const walked = done && (run.plan[step].length < 2 || run.taken[step]?.steep === !!side);
      dots(ctx, middle, joins[step], x, forks[step], walked, done && !walked);
      dots(ctx, x, forks[step], middle, joins[step + 1], walked, done && !walked);
    });
  }
  dots(ctx, middle, joins[runs.STEPS - 1], middle, MAP.boss + 40, false);

  forks.forEach((y, step) => {
    const done = step < run.step;
    const here = step === run.step;
    const single = run.plan[step].length < 2;
    columns(step).forEach((x, side) => {
      const edge = single ? "#6a4a9c" : side ? "#b03a3a" : "#3f7a3a";
      const route: Route = here
        ? run.routes[side]
        : { foe: done ? run.taken[step]?.foe : 0, steep: !!side, reward: run.plan[step][side] };
      const walked = done && (single || run.taken[step]?.steep === !!side);
      const id = c.bind(() => {
        if (here) game.fight(app, side);
      });
      if (here) {
        const ring = c.box(x - 38, y - 38, 76, 76, { fill: "#fff3d0", stroke: edge, line: 4, radius: 38 }, id);
        ring.motion = "glow";
        c.image(foeArt(foes[runs.themeOf(run)][route.foe], "idle"), x - 32, y - 32, 64, 64, id);
        c.box(x + 12, y + 10, 34, 34, { fill: "#1c2f4a", stroke: edge, line: 2, radius: 17 }, id);
        c.image(rewardLooks[route.reward].art, x + 16, y + 14, 26, 26, id);
      } else if (walked) {
        c.box(x - 25, y - 25, 50, 50, { fill: "#fff3d0", stroke: edge, line: 3, radius: 25 }, id);
        c.image(foeArt(foes[runs.themeOf(run)][route.foe], "hurt"), x - 22, y - 22, 44, 44, id);
        c.text("✓", x + 8, y + 4, 28, 24, "#2f7a46", id);
      } else {
        const ring = c.box(x - 22, y - 22, 44, 44, { fill: "#fff3d0", stroke: edge, line: 3, radius: 22 }, id);
        const icon = c.image(rewardLooks[route.reward].art, x - 16, y - 16, 32, 32, id);
        if (done) ring.alpha = icon.alpha = 0.35;
      }
      if (!done) c.hover(id, { grow: 0.1, halo: here, tip: pathTip(ctx, run, route, step) });
    });
  });

  // The boss at the top, and the warmth beyond.
  const boss = foes[runs.themeOf(run)][4];
  const atBoss = runs.isBoss(run);
  const id = c.bind(() => {
    if (atBoss) game.fight(app);
  });
  const ring = c.box(middle - 47, MAP.boss - 47, 94, 94, { fill: "#fff3d0", stroke: "#8c3a48", line: 4, radius: 47 }, id);
  if (atBoss) ring.motion = "glow";
  c.image(foeArt(boss, "idle"), middle - 41, MAP.boss - 41, 82, 82, id);
  c.box(middle + 54, MAP.boss - 40, 158, boss.ruleText ? 80 : 40, { fill: "#2a1424e6", stroke: "#e38b91", radius: 10 }, id);
  c.paragraph(s(boss.name), middle + 58, MAP.boss - 33, 150, 13, gold, id);
  if (boss.ruleText) c.paragraph(s(boss.ruleText), middle + 60, MAP.boss - 2, 146, 11, cream, id);
  c.hover(id, { grow: 0.08, halo: atBoss, tip: { title: s(boss.name), body: s(boss.ruleText ?? boss.greet) } });
  const top = run.region === runs.REGIONS - 1;
  c.box(middle - 96, 78, 192, 28, { fill: "#2f5a3af0", stroke: "#b9e0a8", radius: 14 });
  c.text(top ? t("★ De top", "★ The summit") : t("Weer helemaal warm", "Warm right through"), middle - 96, 84, 192, 13, cream);

  // You are at the foot of the fork you are about to choose.
  const foot = atBoss ? joins[runs.STEPS - 1] : joins[run.step];
  c.image("climber", middle - (!atBoss && run.plan[run.step].length < 2 ? 78 : 22), foot - 34, 44, 52).motion = "float";

  c.box(28, 556, 426, 36, { fill: "#061524d9", radius: 12 });
  c.text(ahead(ctx, run), 28, 566, 426, 12, cream);
}

/** The ways on from here. */
function pathScreen(ctx: Ctx) {
  const { app, c, s, t } = ctx;
  const run = app.saved.run!;
  topBar(ctx, s(regions[runs.themeOf(run)].name) + "  ·  " + (runs.beyond(run) ? t("voorbij de top ", "beyond the summit ") + runs.beyond(run) : run.region + 1 + "/" + runs.REGIONS));
  regionMap(ctx, run);
  const both = run.routes.length > 1;
  run.routes.forEach((route, i) => routeCard(ctx, run, route, i, both ? 66 + i * 252 : 190));
  c.button(t("Mijn letters", "My letters") + " (" + run.bag.length + ")", 590, 566, 180, () => game.openBag(app), "secondary", 34, 12);
  if (run.daily) c.text(t("Dagklim ", "Daily ") + run.daily, 730, 40, 150, 11, muted);
  hud(ctx, run);
  infoLine(ctx, 520);
}

// ── Duel ────────────────────────────────────────────────────────────────────

const specialTips: Record<string, { title: Text; body: Text }> = {
  gold: { title: ["Gouden vakje", "Golden square"], body: ["+10 voor wie er een steen op legt.", "+10 for whoever covers it."] },
  half: { title: ["1½-vakje", "1½ square"], body: ["De hele beurt telt anderhalf keer.", "The whole turn counts one and a half times."] },
  camp: { title: ["Kampvuur", "Campfire"], body: ["Jij warmt 6 op; je tegenstander herstelt 6.", "You warm up 6; your opponent heals 6."] },
};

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
  const rule = game.bossRule(duel);
  const frozen = rule === "ice" || rule === "storm";
  const mine = new Map(app.pending.map((p) => [p.cell, p]));
  const result = game.currentPreview(app);
  const foeFx = app.effects.find((e) => e.kind === "foeTiles");
  const mineFx = app.effects.find((e) => e.kind === "mine");
  const lastCells = new Set(duel.last?.cells ?? []);
  const held = game.myTurn(app) ? game.rackLeft(app).find((item) => item.id === app.picked) : undefined;
  for (let cell = 0; cell < SIZE * SIZE; cell++) {
    const p = cellXY(cell);
    const premium = premiumOf(duel.layout, cell);
    const id = c.bind(() => game.tapCell(app, cell));
    const ice = frozen && !!premium && premium !== "ST";
    const special = duel.specials?.find((other) => other.cell === cell);
    const look = special ? special.kind.toUpperCase() : ice ? "OFF_" + premium : premium || cell % 2;
    const square = c.image("cell_" + look, p.x, p.y, size, size, id);
    square.ref = { pile: "cell", index: cell };
    const there = duel.board[cell];
    const taken = there || mine.has(cell);
    const drift = duel.snow?.find((other) => other.cell === cell);
    const flake = !!duel.flakes?.includes(cell) && !taken;
    if (flake) c.image("cell_FLAKE", p.x, p.y, size, size, id).motion = "pulse";
    if (app.cursor?.cell === cell) {
      c.box(p.x + 1, p.y + 1, size - 2, size - 2, { fill: "#ffd77af2", stroke: "#fff3d0", line: 3, radius: 8 }, id).motion = "glow";
      c.text(app.cursor.down ? "▼" : "▶", p.x, p.y + 10, size, 18, ink, id);
    }
    const name = premiumNames[premium];
    c.hover(id, {
      ring: !taken && !drift,
      // A magic or blank tile lying here tells what it is.
      tip: there || mine.has(cell)
        ? there && (there.enchant || there.letter === "?")
          ? tileTip(ctx, there)
          : undefined
        : drift
          ? { title: t("Sneeuw", "Snow"), body: t("Hier kan niets liggen. Smelt over " + drift.left + " beurten.", "Nothing can go here. Melts in " + drift.left + " turns."), art: "cell_SNOW" }
        : flake
          ? { title: t("Vlokken", "Flakes"), body: t("Hierna valt hier sneeuw.", "Snow settles here next."), art: "cell_FLAKE" }
        : special
          ? { title: s(specialTips[special.kind].title), body: s(specialTips[special.kind].body), art: "cell_" + look }
          : name
            ? { title: s(name), body: ice ? t("Bevroren door de IJskoning.", "Frozen by the Ice King.") : undefined, art: "cell_" + look }
            : undefined,
    });
    // A faint copy of the tile in hand shows where it would land.
    const over = app.pointer;
    if (held && !drift && game.canPlace(app, cell, held.letter) && !mine.has(cell) && over && over.x >= p.x && over.x < p.x + size && over.y >= p.y && over.y < p.y + size)
      tile(ctx, held, p.x + 2, p.y + 1, size - 4, null, { alpha: 0.55 });
    if (drift) {
      // Heaped up over the edges: plainly no place for a tile.
      c.image("cell_SNOW", p.x - 4, p.y - 6, size + 8, size + 8);
      c.text(drift.left, p.x, p.y + 13, size, 15, ink);
    }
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
    const hop = mineFx?.cells?.indexOf(cell) ?? -1;
    if (hop >= 0) ty -= Math.sin(Math.max(0, Math.min(1, progress(mineFx!, now) * 1.7 - hop * 0.1)) * Math.PI) * 16;
    const art = there.owner ? "tile_foe" : "tile_plain";
    tile(ctx, there, tx + 2, ty + 1, size - 4, null, { as: there.as, art });
    if (lastCells.has(cell)) c.box(tx + 2, ty + size - 5, size - 4, 3, { fill: duel.last!.who ? red : green, radius: 1.5 });
  }
  const bad = result?.error;
  for (const [cell, p] of mine) {
    const at = cellXY(cell);
    const id = c.bind(() => game.tapCell(app, cell));
    c.box(at.x - 1, at.y - 1, size + 2, size + 2, { fill: bad ? "#ef6a6a77" : "#8fd69477", stroke: bad ? red : green, line: 2, radius: 10 }, id);
    c.hover(id, { lift: 3, tip: p.tile.enchant || p.tile.letter === "?" ? tileTip(ctx, p.tile) : undefined });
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
    c.text(shownScore(result), bx, by + 3, 40, 14, ink);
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
  // Every tile keeps its own slot; one laid on the board leaves a gap.
  const out = new Set(app.pending.map((p) => p.tile.id));
  for (let i = 0; i < count; i++) {
    const x = left + i * (size + gap);
    // Slots take an id so that every host can drop onto them.
    const slot = c.box(x, top, size, size + 5, { fill: "#00000033", radius: 10 }, c.bind(() => {}));
    slot.ref = { pile: "rack", index: i };
    const item = duel.rack[i];
    if (!item || out.has(item.id)) continue;
    const chosen = app.picked === item.id || app.swapping?.includes(item.id);
    const id = c.bind(() => game.tapRack(app, item.id));
    const y = chosen ? top - 10 : top;
    if (chosen) c.box(x - 3, y - 3, size + 6, size + 10, { fill: app.swapping ? "#ef6a6a88" : "#ffd77a88", stroke: app.swapping ? red : gold, line: 2, radius: 11 }, id);
    const layers = tile(ctx, item, x, y, size, id);
    const special = item.letter === "?" || !!item.enchant;
    c.hover(id, { lift: 7, tip: special ? tileTip(ctx, item) : undefined });
    for (const layer of layers) {
      layer.run = [id!];
      layer.ref = { pile: "rack", index: i, tile: item.id };
    }
    if (duel.iced === item.id) {
      // The block of ice, its icicles hanging below the tile.
      c.image("tile_frozen", x - 2, y - 2, size + 4, (size + 4) * 1.24, id);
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
  const hurt = live(app, "hit", now);
  const pleased = !!live(app, "hurt", now) || duel.over === "lost";
  const flying = app.effects.some((e) => e.kind === "hit" && now < e.start);
  const mood: Mood = hurt || (duel.over === "won" && !flying) ? "hurt" : pleased ? "gloat" : "idle";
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
    const health = drained(app, "hit", duel.foe.hp, now);
    c.bar(22, 182, 142, health.value, duel.foe.maxHp, "#d4566a", health.ghost);
    // The house rule, then the habit.
    const traits = [foe.ruleText, foe.style && habits[foe.style]].filter(Boolean) as Text[];
    traits.forEach((trait, i) => {
      const y = 202 + i * 40;
      c.box(16, y, 154, 38, { fill: i || !foe.ruleText ? "#1c3a5acc" : "#5a1f30cc", stroke: i || !foe.ruleText ? "#7fb0d8" : "#e38b91", radius: 8 });
      c.paragraph(s(trait), 20, y + 5, 146, 10, cream);
    });
  }
  if (!classic) {
    const run = app.saved.run!;
    const left = runs.STEPS - 1 - run.step;
    c.panel(6, 378, 174, 60);
    c.text(stepLabel(ctx, run), 6, 390, 174, 13, gold);
    c.text(!left ? t("Baasduel", "Boss duel") : left === 1 ? t("Hierna de baas", "Boss comes next") : t("Baas na nog " + (left - 1) + " duels", "Boss after " + (left - 1) + " more duels"), 6, 412, 174, 11, muted);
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
  else if (duel.note === "foepass") c.paragraph(t("Geen woord. Past.", "No word. Passes."), 14, 332, 158, 12, green);
  else if (duel.note === "phoenix") c.paragraph(t("De veer redt je!", "The feather saves you!"), 14, 332, 158, 12, gold);
  else if (last?.who === 1) c.paragraph(last.word + "  ·  " + last.points + (classic ? "" : t(" schade", " damage")), 14, 332, 158, 13, red);
}

/** What is told beforehand: letters and squares, and an enemy's rule against them. */
const shownScore = (result: Preview) =>
  result.blocked ? 0 : result.bonuses.some((b) => b.source === "armor") ? Math.round(result.score / 2) : result.score;

const counting = (app: App, now: number) =>
  app.effects.some((e) => e.kind === "tally" && now < e.start + e.duration);

const bonusName = ({ s }: Ctx, id: string) => s(source(id).name);

function scorePanel(ctx: Ctx, duel: Duel) {
  const { app, c, s, t, now } = ctx;
  const run = app.saved.run;
  const result = game.currentPreview(app);
  c.panel(720, 6, 174, 258);
  // Not given away while the count is still running.
  const last = duel.last?.who === 0 && !counting(app, now) ? duel.last : null;
  if (app.pending.length && result) {
    const bad = result.error || result.blocked;
    c.text(t("DIT WOORD", "THIS WORD"), 718, 20, 172, 10, muted);
    const word = result.words[0]?.word ?? app.pending.map((p) => p.as).join("");
    c.text(word, 718, 36, 172, word.length > 9 ? 16 : 20, bad ? red : cream);
    if (result.error) c.paragraph(s(game.complaint(result)), 726, 78, 156, 12, red);
    else {
      // Only the letters and squares: what your charms add is counted when you play.
      const halved = result.bonuses.some((b) => b.source === "armor");
      const extra = result.bonuses.some((b) => b.source !== "armor");
      c.text(shownScore(result), 718, 66, 172, 40, result.blocked ? red : gold);
      if (extra && !result.blocked) {
        const spark = c.image("spark", 826, 70, 30, 30);
        spark.motion = "pulse";
        c.text(t("+ bonus!", "+ bonus!"), 718, 112, 172, 11, green);
      }
      let y = 130;
      for (const w of result.words.slice(0, 3)) {
        c.text(w.word + "  " + w.score, 718, y, 172, 11, muted);
        y += 15;
      }
      if (halved) {
        c.text(bonusName(ctx, "armor") + " ½", 718, y, 172, 11, red);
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

  c.panel(720, 268, 174, 260);
  if (duel.mode === "classic") {
    c.text(t("JOUW PUNTEN", "YOUR POINTS"), 718, 284, 172, 10, muted);
    c.text(duel.scores[0], 718, 302, 172, 34, gold);
    c.text(t("Nog in de zak", "Left in the bag"), 718, 364, 172, 11, muted);
    c.text(duel.bag.length, 718, 382, 172, 22, cream);
    return;
  }
  const hurt = live(app, "hurt", now);
  const jolt = hurt ? Math.sin(now / 22) * 8 * Math.max(0, 1 - progress(hurt, now) * 1.6) : 0;
  c.text(t("WARMTE", "WARMTH"), 718, 278, 172, 10, muted);
  const warmth = drained(app, "hurt", run!.warmth, now);
  c.bar(732 + jolt, 300, 144, warmth.value, run!.maxWarmth, "#e8784f", warmth.ghost);
  const many = run!.charms.length > 8;
  charmRow(ctx, run!.charms, many ? 722 : 728, 332, many ? 19 : 36, many ? 7 : 4);
  if (!run!.charms.length) c.text(t("Geen amuletten", "No charms"), 718, 344, 172, 11, "#6f8799");
  hintButton(ctx, run!);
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
  const stage: Stage = {
    foe: { x: 93, y: 84 },
    warmth: { x: 804, y: 308 },
    board: { x: BOARD.x, y: BOARD.y, span: SIZE * BOARD.cell },
    cell: cellXY,
    cellSize: BOARD.cell,
  };
  glint(c, app, stage, now);
  tally(c, app, stage, now, t, (id) => bonusName(ctx, id));
  strikes(c, app, stage, now, t);
  // The backdrop is the first layer.
  shake(c, c.layers, app, now, 1);
  // Let the last blow land and be seen before the verdict.
  const landing = counting(app, now) || app.effects.some((e) => (e.kind === "hit" || e.kind === "hurt") && now < e.start + 700);
  if (duel.over && !landing) {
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

const tierNames = [
  ["Amulet", "Charm"],
  ["Sterk amulet", "Strong charm"],
  ["Zeldzaam amulet", "Rare charm"],
] as const;

function giftLooks(ctx: Ctx, run: Run, gift: Gift) {
  const { s, t } = ctx;
  if (gift.kind === "charm") {
    const item = charm(gift.id);
    return { kind: s(tierNames[item.tier - 1]), name: s(item.name), about: s(item.text), art: "charm_" + item.id };
  }
  if (gift.kind === "tile") {
    const magic = enchants[gift.enchant];
    return { kind: t("Magische stenen", "Magic tiles"), name: s(magic.name), about: s(magic.text) + ". " + t("Voor een steen die je al hebt.", "For a tile you already have."), art: "tile_" + gift.enchant };
  }
  if (gift.kind === "cocoa")
    return { kind: t("Uitrusten", "Rest"), name: t("Warme Chocolademelk", "Hot Cocoa"), about: t("Herstel " + runs.cocoaAmount(run) + " warmte.", "Restore " + runs.cocoaAmount(run) + " warmth."), art: "supply_cocoa" };
  const work = {
    remove: { name: t("Wegdoen", "Remove"), about: t("Haal tot 3 lastige stenen uit je tas.", "Take up to 3 awkward tiles out of your bag."), art: "work_remove" },
    double: { name: t("Verdubbelen", "Double"), about: t("Stop een kopie van een steen in je tas.", "Add a copy of one tile to your bag."), art: "work_double" },
    keep: { name: t("Vasthouden", "Keep"), about: t("Een steen naar keuze ligt elk duel al in je rek.", "A tile of your choice starts on your rack every duel."), art: "work_keep" },
  }[gift.kind];
  return { kind: t("Werkbank", "Workbench"), ...work };
}

function giftCard(ctx: Ctx, gift: Gift, x: number, y: number, fn: () => void) {
  const { app, c } = ctx;
  const start = c.layers.length;
  const look = giftLooks(ctx, app.saved.run!, gift);
  const fine = (gift.kind === "charm" && charm(gift.id).tier === 3) || gift.kind === "tile";
  const id = cardFrame(ctx, x, y, 200, 270, fn, fine);
  c.image(look.art, x + 50, y + 38, 100, gift.kind === "tile" ? 108 : 100, id);
  c.text(look.kind.toUpperCase(), x, y + 14, 200, 10, muted, id);
  c.paragraph(look.name, x + 8, y + 156, 184, 16, gold, id);
  c.paragraph(look.about, x + 12, y + 204, 176, 13, cream, id);
  c.claim(start, id);
}

/** Choose which of the drawn letters gets the magic. */
function alphabet(ctx: Ctx, enchant: Enchant, letters: string[]) {
  const { app, c, s, t } = ctx;
  const run = app.saved.run!;
  const magic = enchants[enchant];
  c.text(t("Welke steen betover je?", "Which tile to enchant?"), 150, 20, 600, 26, gold);
  c.text(s(magic.name) + ": " + s(magic.text), 150, 60, 600, 15, cream);
  const step = 128;
  const left = 450 - (letters.length * step) / 2;
  c.panel(left - 20, 220, letters.length * step + 40, 190);
  letters.forEach((letter, i) => {
    const x = left + i * step + 22;
    const id = c.bind(() => game.pickLetter(app, letter));
    tile(ctx, { id: -1, letter, enchant }, x, 252, 84, id);
    const have = run.bag.filter((item) => item.letter === letter).length;
    c.text(have + t("× in je tas", "× in your bag"), x - 20, 360, 124, 13, muted, id);
    c.hover(id, { lift: 6, halo: true });
  });
  c.text(t("Eén van deze stenen in je tas krijgt de magie.", "One of these tiles in your bag gets the magic."), 150, 440, 600, 14, cream);
}

/** Every tile you carry; the workshop asks for one here. */
function bagScreen(ctx: Ctx) {
  const { app, c, t } = ctx;
  const run = app.saved.run!;
  const gift = app.picking === null ? null : app.saved.reward?.gifts[app.picking];
  const work = gift && (gift.kind === "remove" || gift.kind === "double" || gift.kind === "keep") ? gift.kind : null;
  const removed = app.saved.reward?.removed ?? 0;
  if (work === "remove" && removed) c.button(t("Klaar", "Done"), 16, 14, 110, () => game.doneWorking(app), "primary");
  else c.button("←  " + t("Terug", "Back"), 16, 14, 110, () => game.closeBag(app));
  if (gift?.kind === "tile") return alphabet(ctx, gift.enchant, gift.letters);
  const title =
    work === "remove"
      ? t("Welke steen gooi je weg?", "Which tile goes?") + "  " + (removed + 1) + "/" + runs.REMOVALS
      : work === "double"
        ? t("Welke steen wil je dubbel?", "Which tile to double?")
        : work === "keep"
          ? t("Welke steen houd je vast?", "Which tile to keep?")
          : t("Mijn letters", "My letters");
  c.text(title, 150, 20, 600, 26, gold);
  c.text(
    work === "keep"
      ? t("Die ligt elk duel meteen in je rek.", "It starts on your rack in every duel.")
      : run.bag.length + t(" stenen in je tas", " tiles in your bag"),
    150, 58, 600, 14, cream,
  );
  const tiles = [...run.bag].sort((a, b) => a.letter.localeCompare(b.letter) || a.id - b.id);
  const perRow = 13;
  const step = Math.min(70, 560 / Math.ceil(tiles.length / perRow));
  const size = Math.min(50, step - 10);
  c.panel(44, 88, 812, Math.ceil(tiles.length / perRow) * step + 22);
  tiles.forEach((item, i) => {
    const x = 60 + (i % perRow) * 60;
    const y = 102 + Math.floor(i / perRow) * step;
    const able = !!work && runs.canWork(run, work, item);
    const id = c.bind(() => {
      if (able) game.pickTile(app, item.id);
    });
    const layers = tile(ctx, item, x, y, size, id);
    if (work && !able) for (const layer of layers) layer.alpha = 0.4;
    if (item.keep) c.text("★", x - 6, y - 8, 20, 16, gold, id);
    c.hover(id, { lift: able ? 6 : 2, halo: able, tip: tileTip(ctx, item) });
  });
}

function rewardScreen(ctx: Ctx) {
  const { app, c, t } = ctx;
  const run = app.saved.run!;
  const reward = app.saved.reward!;
  topBar(ctx, reward.start ? t("Op pad", "Setting out") : t("Duel gewonnen!", "Duel won!"));
  const title = reward.start
    ? t("Kies je eerste amulet", "Choose your first charm")
    : run.routes[run.chosen].reward === "rich"
      ? t("Kies een steen (" + (3 - (reward.picks ?? 1)) + " van 2)", "Choose a tile (" + (3 - (reward.picks ?? 1)) + " of 2)")
      : t("Kies er één", "Choose one");
  c.text(title, 150, 110, 600, 24, cream);
  if (runs.isBoss(run))
    c.text(t("De baas is verslagen: je bent weer helemaal warm.", "Boss beaten: you are warm right through."), 150, 148, 600, 15, green);
  const left = (900 - reward.gifts.length * 216 + 16) / 2;
  reward.gifts.forEach((gift, i) => giftCard(ctx, gift, left + i * 216, 190, () => game.takeReward(app, i)));
  // `run` still stands on the duel just won.
  const next = reward.start ? run : { ...run, step: (run.step + 1) % runs.STEPS, region: run.region + (runs.isBoss(run) ? 1 : 0) };
  c.box(150, 478, 600, 34, { fill: "#061524cc", radius: 12 });
  c.text(ahead(ctx, next), 150, 487, 600, 14, cream);
  hud(ctx, run);
  infoLine(ctx, 560);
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
  const stage = runs.stageOf(run);
  const rows: [string, string | number][] = [
    [t("Regio", "Region"), s(regions[runs.themeOf(run)].name)],
    [t("Stap", "Step"), runs.beyond(run) ? stage + " ★" : stage + " / " + runs.REGIONS * runs.STEPS],
    [t("Duels gewonnen", "Duels won"), run.duels + (won ? 1 : 0)],
    [t("Woorden gelegd", "Words played"), run.words],
    [t("Beste woord", "Best word"), run.bestWord ? run.bestWord + " · " + run.bestPoints : "—"],
  ];
  rows.forEach(([label, value], i) => {
    c.box(220, 356 + i * 30, 460, 27, { fill: i % 2 ? "#00000000" : "#ffffff10", radius: 8 });
    c.text(label, 236, 360 + i * 30, 200, 14, muted, null, "left");
    c.text(value, 430, 359 + i * 30, 250, 15, cream);
  });
  const side = run.charms.length > 11 ? 33 : 40;
  charmRow(ctx, run.charms, 450 - (run.charms.length * (side + 5) - 5) / 2, 518, side, 16);
  if (won) {
    c.hover(c.button(t("Verder klimmen", "Keep climbing"), 220, 610, 220, () => game.climbOn(app), "primary", 48, 16), { halo: true });
    c.button(t("Terug naar het dal", "Back to the valley"), 460, 610, 220, () => game.endGame(app), "secondary", 48, 16);
  } else c.hover(c.button(t("Terug naar het dal", "Back to the valley"), 340, 610, 220, () => game.endGame(app), "primary", 48, 16), { halo: true });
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
  }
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
