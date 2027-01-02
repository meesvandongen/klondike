// The charms and the characters of the mountain. Text is [Dutch, English].
import type { Style } from "./ai";
import { shapes, type ScoreContext, type Trigger } from "./conditions";
import { isVowel, type Enchant } from "./tiles";
import type { Lang } from "./words";

export type Text = readonly [string, string];
export const say = (lang: Lang, text: Text) => text[lang === "nl" ? 0 : 1];

export interface Charm {
  id: string;
  name: Text;
  text: Text;
  /** 1 common, 2 uncommon, 3 rare: how often it is offered. */
  tier: 1 | 2 | 3;
  /** Extra points for a word, added before multipliers. */
  add?: (ctx: ScoreContext) => number;
  /** Multiplier for the whole turn. */
  times?: (ctx: ScoreContext) => number;
  /** Something that happens when a moment comes. */
  trigger?: Trigger;
}

const main = (ctx: ScoreContext) => ctx.words[0];

/** Common ways words are built, worth more the less often you can play them. */
export const PATTERNS: Record<Lang, [string, number][]> = {
  nl: [["-ER", 3], ["GE-", 8], ["BE-", 8], ["-JE", 8]],
  en: [["-ER", 3], ["-ED", 3], ["RE-", 3], ["UN-", 8], ["-ING", 8]],
};

// A beginning or ending counts when enough of a word is left over.
const patterns = (ctx: ScoreContext) =>
  PATTERNS[ctx.lang].reduce((total, [pattern, points]) => {
    const part = pattern.replace("-", "");
    const word = main(ctx);
    const fits = pattern.endsWith("-") ? word.startsWith(part) : word.endsWith(part);
    return total + (fits && word.length >= part.length + 3 ? points : 0);
  }, 0);
const count = (word: string, test: (letter: string) => boolean) => word.split("").filter(test).length;
const plus = (shape: (c: ScoreContext) => boolean, points: number) => (c: ScoreContext) => (shape(c) ? points : 0);
const by = (shape: (c: ScoreContext) => boolean, factor: number) => (c: ScoreContext) => (shape(c) ? factor : 1);

// The rarer a condition, the bigger its reward: common ones give about +3,
// regular ones +6 or ×1¼ to ×1½, rare ones +12 or ×2.
const again = (when: (c: ScoreContext) => boolean): Trigger => ({ on: "scored", when, act: (h) => h.again() });

export const charms: Charm[] = [
  // Small, steady help. These turn up most.
  { id: "pebble", tier: 1, name: ["Kiezelsteen", "Pebble"], text: ["Elk woord: +1", "Every word: +1"], add: () => 1 },
  { id: "bird", tier: 1, name: ["Vroege Vogel", "Early Bird"], text: ["Woord begint met een klinker: +6", "Word starts with a vowel: +6"], add: plus(shapes.vowelStart, 6) },
  { id: "tail", tier: 1, name: ["Staartje", "Little Tail"], text: ["Woord eindigt op N, S of T: +3", "Word ends in N, S or T: +3"], add: plus(shapes.endsNST, 3) },
  { id: "level", tier: 1, name: ["Vlak Pad", "Level Path"], text: ["Liggende woorden: +3", "Words across: +3"], add: plus(shapes.across, 3) },
  { id: "ladder", tier: 1, name: ["Touwladder", "Rope Ladder"], text: ["Staande woorden: +3", "Words down: +3"], add: plus(shapes.down, 3) },
  { id: "pair", tier: 1, name: ["Stapstenen", "Stepping Stones"], text: ["Precies 2 stenen leggen: +3", "Place exactly 2 tiles: +3"], add: (c) => (shapes.tileCount(c) === 2 ? 3 : 0) },
  { id: "sturdy", tier: 1, name: ["Stevige Letters", "Sturdy Letters"], text: ["+3 per B, F, K, P, V of W in je woord", "+3 per B, F, K, P, V or W in your word"], add: (c) => 3 * count(main(c), (l) => "BFKPVW".includes(l)) },
  { id: "mono", tier: 1, name: ["Eenklank", "One Sound"], text: ["Maar één soort klinker (2+): +3", "Only one kind of vowel (2+): +3"], add: plus(shapes.oneVowel, 3) },
  { id: "mittens", tier: 1, name: ["Wanten", "Mittens"], text: ["Aanvallen doen 1 minder schade", "Attacks deal 1 less damage"] },
  { id: "thermos", tier: 1, name: ["Thermoskan", "Thermos"], text: ["Na elk gewonnen duel: +5 warmte", "After each duel won: +5 warmth"] },
  { id: "rope", tier: 1, name: ["Reservetouw", "Spare Rope"], text: ["2 keer extra stenen ruilen per duel", "2 extra tile swaps per duel"] },
  { id: "compass", tier: 1, name: ["Kompas", "Compass"], text: ["1 extra hint per regio", "1 extra hint per region"] },
  { id: "scarf", tier: 1, name: ["Warme Sjaal", "Warm Scarf"], text: ["+15 maximale warmte", "+15 maximum warmth"] },
  // Stronger, and choosier.
  { id: "breath", tier: 2, name: ["Lange Adem", "Long Breath"], text: ["Woorden van 7+ letters: +12", "Words of 7+ letters: +12"], add: (c) => (main(c).length >= 7 ? 12 : 0) },
  { id: "jab", tier: 2, name: ["Korte Metten", "Short Work"], text: ["Woorden van 2-3 letters: +6", "Words of 2-3 letters: +6"], add: plus(shapes.short, 6) },
  { id: "singer", tier: 2, name: ["Klinkerzanger", "Vowel Singer"], text: ["+2 per klinker in je woord", "+2 per vowel in your word"], add: (c) => 2 * count(main(c), isVowel) },
  { id: "rare", tier: 2, name: ["Zeldzame Vondst", "Rare Find"], text: ["+12 met een J, Q, X, Y of Z", "+12 with a J, Q, X, Y or Z"], add: plus(shapes.rare, 12) },
  { id: "twins", tier: 2, name: ["Tweeling", "Twins"], text: ["Dubbele letter: ×1½", "Double letter: ×1½"], times: by(shapes.double, 1.5) },
  { id: "cross", tier: 2, name: ["Kruispunt", "Crossroads"], text: ["+6 per kruiswoord", "+6 per cross word"], add: (c) => 6 * (c.words.length - 1) },
  { id: "avalanche", tier: 2, name: ["Lawine", "Avalanche"], text: ["4 of meer stenen leggen: +6", "Place 4 or more tiles: +6"], add: (c) => (shapes.tileCount(c) >= 4 ? 6 : 0) },
  { id: "crampons", tier: 2, name: ["Stijgijzers", "Crampons"], text: ["Eerste woord van elk duel: ×2", "First word of each duel: ×2"], times: (c) => (c.wordsPlayed === 0 ? 2 : 1) },
  { id: "builder", tier: 2, name: ["Woordbouwer", "Word Builder"], text: ["-er: +3; ge-, be- of -je: +8", "-er, -ed or re-: +3; un- or -ing: +8"], add: patterns },
  { id: "cluster", tier: 2, name: ["Letterknoop", "Letter Knot"], text: ["3 medeklinkers op rij: +6", "3 consonants in a row: +6"], add: plus(shapes.threeConsonants, 6) },
  { id: "bridge", tier: 2, name: ["Hangbrug", "Rope Bridge"], text: ["Bouw op een letter van de tegenstander: +6", "Build on your opponent's letter: +6"], add: plus(shapes.extendsFoe, 6) },
  { id: "ijs", tier: 2, name: ["IJsvogel", "Kingfisher"], text: ["Woord met IJ: +12", "Word with IJ: +12"], add: plus(shapes.ij, 12) },
  { id: "snowball", tier: 2, name: ["Sneeuwbal", "Snowball"], text: ["Groeit bij elk gewonnen duel: elk woord +1 meer", "Grows with each duel won: every word +1 more"], add: (c) => c.states.snowball, trigger: { on: "duelWon", act: (h) => h.roll() } },
  { id: "tea", tier: 2, name: ["Kruidenthee", "Herb Tea"], text: ["Woord met 3+ klinkers: +3 warmte", "Word with 3+ vowels: +3 warmth"], trigger: { on: "scored", when: shapes.threeVowels, act: (h) => h.warm(3) } },
  { id: "hearth", tier: 2, name: ["Houtvuur", "Wood Fire"], text: ["Leg je op een bonusvakje: +3 warmte", "Cover a bonus square: +3 warmth"], trigger: { on: "premium", act: (h) => h.warm(3) } },
  { id: "coat", tier: 2, name: ["Donsjas", "Down Coat"], text: ["+30 maximale warmte", "+30 maximum warmth"] },
  { id: "campfire", tier: 3, name: ["Kampvuur", "Campfire"], text: ["Weinig warmte: woorden ×1½", "Low on warmth: words ×1½"], times: (c) => (c.states.warmthLow ? 1.5 : 1) },
  { id: "mirror", tier: 3, name: ["Spiegelmeer", "Mirror Lake"], text: ["Eerste letter = laatste letter: ×2", "First letter = last letter: ×2"], times: by(shapes.firstIsLast, 2) },
  { id: "summit", tier: 3, name: ["Toppenroem", "Summit Glory"], text: ["Woorden van 6+ letters: ×1½", "Words of 6+ letters: ×1½"], times: (c) => (main(c).length >= 6 ? 1.5 : 1) },
  // These change the rules instead of a word's score.
  // Playing again is worth a whole turn, so each asks for something you cannot
  // do often (how often: the share of turns where it is possible at all).
  { id: "encore", tier: 3, name: ["Toegift", "Encore"], text: ["Woord van 7+ letters: speel nog een keer", "Word of 7+ letters: play again"], trigger: again((c) => main(c).length >= 7) }, // 17%
  { id: "carpet", tier: 3, name: ["Rode Loper", "Red Carpet"], text: ["Leg je op een 3W-vakje: speel nog een keer", "Cover a 3W square: play again"], trigger: again((c) => c.covered.includes("TW")) }, // 23%
  { id: "haul", tier: 2, name: ["Volle Vracht", "Full Load"], text: ["6 of meer stenen leggen: speel nog een keer", "Place 6 or more tiles: play again"], trigger: again((c) => c.placed.length >= 6) }, // 13%
  { id: "chain", tier: 2, name: ["Kettingreactie", "Chain Reaction"], text: ["4 woorden tegelijk: speel nog een keer", "4 words at once: play again"], trigger: again((c) => c.words.length >= 4) }, // 4%
  { id: "tracks", tier: 3, name: ["Dubbelspoor", "Twin Tracks"], text: ["Leg twee losse woorden in één beurt", "Lay two separate words in one turn"] },
  { id: "stack", tier: 3, name: ["Stapelsteen", "Stacker"], text: ["Je mag een steen bovenop een andere letter leggen", "You may lay a tile on top of another letter"] },
  { id: "pack", tier: 3, name: ["Grote Rugzak", "Big Backpack"], text: ["Je rek heeft 8 stenen", "Your rack holds 8 tiles"] },
  { id: "wool", tier: 2, name: ["Wollen Muts", "Woolly Hat"], text: ["Aanvallen doen 2 minder schade", "Attacks deal 2 less damage"] },
  { id: "phoenix", tier: 3, name: ["Vuurvogelveer", "Firebird Feather"], text: ["Eenmalig: overleef met 40 warmte", "Once: survive with 40 warmth"] },
];

export const charm = (id: string) => charms.find((c) => c.id === id)!;

export const enchants: Record<Enchant, { name: Text; text: Text; trigger?: Trigger }> = {
  sharp: { name: ["Geslepen steen", "Honed tile"], text: ["+6 letterwaarde", "+6 letter value"] },
  heart: { name: ["Hartsteen", "Heart tile"], text: ["Herstelt 10 warmte als je hem legt", "Restores 10 warmth when played"] },
  frost: { name: ["Vriessteen", "Frost tile"], text: ["Houdt de volgende aanval tegen", "Stops the next attack"] },
  flame: { name: ["Vlamsteen", "Flame tile"], text: ["+12 schade", "+12 damage"] },
  echo: { name: ["Echosteen", "Echo tile"], text: ["Je hele beurt telt dubbel", "Your whole turn counts twice"] },
  ember: { name: ["Gloeisteen", "Ember tile"], text: ["Blijft hij op je rek: +3 warmte", "Kept on your rack: +3 warmth"], trigger: { on: "rested", act: (h) => h.warm(3) } },
  growing: { name: ["Groeisteen", "Growing tile"], text: ["Wordt elke keer dat je hem legt 2 waard meer", "Gains 2 value each time you play it"], trigger: { on: "played", act: (h) => h.grow(2) } },
  seed: { name: ["Toversteen", "Seed tile"], text: ["Leg je hem, dan wordt een andere steen van jou in hetzelfde woord magisch", "When played, another of your tiles in the same word turns magic"], trigger: { on: "played", act: (h) => h.bless() } },
  anchor: { name: ["Ankersteen", "Anchor tile"], text: ["Zolang hij op het bord ligt: +2 per beurt", "While on the board: +2 each turn"] },
};
export const enchantIds = Object.keys(enchants) as Enchant[];

/** What to call, and draw for, whatever changed a score. */
export function source(id: string): { name: Text; art: string | null } {
  // A duel saved before patterns became a charm still names them.
  if (id.startsWith("pattern:")) return { name: [id.slice(8), id.slice(8)], art: null };
  if (id === "armor") return { name: ["Dikke huid", "Thick skin"], art: null };
  if (id === "bingo") return { name: ["Alle stenen", "All tiles"], art: null };
  if (id === "gold") return { name: ["Gouden vakje", "Golden square"], art: null };
  if (id === "half") return { name: ["1½-vakje", "1½ square"], art: null };
  if (id === "many") return { name: ["Zes stenen", "Six tiles"], art: null };
  if (id === "words") return { name: ["Meer woorden", "Many words"], art: null };
  if (id === "long") return { name: ["Lang woord", "Long word"], art: null };
  const magic = enchantIds.find((e) => e === id);
  return magic ? { name: enchants[magic].name, art: "tile_" + magic } : { name: charm(id).name, art: "charm_" + id };
}

/** A foe's own trick. The last five only live beyond the summit. */
export type BossRule = "short" | "vowels" | "ice" | "armor" | "drain" | "thief" | "rage" | "storm";

export interface Foe {
  id: string;
  /** Portrait, when it differs from the id. */
  art?: string;
  name: Text;
  greet: Text;
  taunt: Text;
  rule?: BossRule;
  ruleText?: Text;
  /** Where this one likes to look for words. */
  style?: Style;
}

/** How each habit is told. */
export const habits: Record<Style, Text> = {
  greedy: ["Gulzig: duikt op gekleurde vakjes", "Greedy: dives for coloured squares"],
  showoff: ["Opschepper: zoekt lange woorden", "Show-off: hunts for long words"],
  blocker: ["Dwarsligger: sluit de rode vakjes af", "Blocker: shuts off the red squares"],
};

/** Per region: four who may bar the way, and the boss. */
export const foes: Foe[][] = [
  [
    { id: "marmot", name: ["Mo de Marmot", "Mo the Marmot"], greet: ["Even wakker worden…", "Let me wake up first…"], taunt: ["Daar slaap ik niet van!", "No sleep lost over that!"] },
    { id: "hare", name: ["Haas Hella", "Hella the Hare"], greet: ["Wie het snelst spelt!", "Quickest speller wins!"], taunt: ["Te traag, klimmer!", "Too slow, climber!"] },
    { id: "fox", style: "greedy", name: ["Vik de Vos", "Vik the Fox"], greet: ["Ik ken alle sluiproutes.", "I know every shortcut."], taunt: ["Slim gespeeld, vind ik zelf.", "Rather clever, if I may say."] },
    { id: "badger", style: "blocker", name: ["Dirk de Das", "Dirk the Badger"], greet: ["Dit is míjn pad.", "This is MY path."], taunt: ["Terug naar beneden jij.", "Back down you go."] },
    { id: "ibex", name: ["Burgemeester Bok", "Mayor Ibex"], greet: ["In mijn dorp spreekt men in hele woorden.", "In my town we speak in real words."], taunt: ["Bij raadsbesluit: au!", "By council decree: ouch!"], rule: "short", ruleText: ["Woorden onder 3 letters doen niets", "Words under 3 letters do nothing"] },
  ],
  [
    { id: "raven", style: "showoff", name: ["Raaf Roos", "Roos the Raven"], greet: ["Glimmende woorden, graag.", "Shiny words, please."], taunt: ["Die pik ik in!", "I'll be taking that!"] },
    { id: "lynx", name: ["Lotte de Lynx", "Lotte the Lynx"], greet: ["Ik zag je al van ver.", "I saw you coming."], taunt: ["Raak.", "Got you."] },
    { id: "wolf", name: ["Wout de Wolf", "Wout the Wolf"], greet: ["Samen huilen of tegen elkaar?", "Howl together, or fight?"], taunt: ["Awoe!", "Awoo!"] },
    { id: "eagle", style: "greedy", name: ["Aria de Arend", "Aria the Eagle"], greet: ["Van boven zie ik elk vakje.", "From above I see every square."], taunt: ["Duikvlucht!", "Dive!"] },
    { id: "owl", style: "showoff", name: ["Professor Oehoe", "Professor Hoot"], greet: ["Klinkers zijn voor beginners.", "Vowels are for beginners."], taunt: ["Onvoldoende. Volgende!", "Fail. Next!"], rule: "vowels", ruleText: ["Klinkers zijn niets waard", "Vowels are worth nothing"] },
  ],
  [
    { id: "bear", style: "blocker", name: ["Bruno de Beer", "Bruno the Bear"], greet: ["Grom. Woorden. Nu.", "Grr. Words. Now."], taunt: ["Berenklap!", "Bear hug!"] },
    { id: "wolf", art: "greywolf", name: ["Oude Grijsvacht", "Old Greyfur"], greet: ["Weinigen komen zo hoog.", "Few climb this high."], taunt: ["De kou wint altijd.", "The cold always wins."] },
    { id: "eagle", style: "greedy", art: "stormeagle", name: ["De Stormarend", "The Storm Eagle"], greet: ["Hoor je de wind?", "Do you hear the wind?"], taunt: ["Waai maar weg!", "Blow away!"] },
    { id: "lynx", art: "snowlynx", name: ["De Sneeuwlynx", "The Snow Lynx"], greet: ["Stil. De sneeuw luistert.", "Hush. The snow listens."], taunt: ["Je zag me niet.", "You never saw me."] },
    { id: "yeti", name: ["De IJskoning", "The Ice King"], greet: ["Niemand spelt op mijn top!", "Nobody spells on my summit!"], taunt: ["BEVRIES!", "FREEZE!"], rule: "ice", ruleText: ["Premies bevroren; 1 steen zit vast", "Premiums freeze; one tile is stuck"] },
  ],
  // Above the clouds: met only after the summit.
  [
    { id: "mammoth", name: ["Moos de Mammoet", "Moos the Mammoth"], greet: ["Kleine woordjes? Die voel ik niet.", "Little words? I can't feel them."], taunt: ["Stamp!", "Stomp!"], rule: "armor", ruleText: ["Woorden onder 4 letters doen maar half", "Words under 4 letters do half"] },
    { id: "bat", name: ["Vera de Vleermuis", "Vera the Bat"], greet: ["Jouw warmte smaakt vast heerlijk.", "I bet your warmth tastes lovely."], taunt: ["Mmm, dank je.", "Mmm, thank you."], rule: "drain", ruleText: ["Wat hij je afpakt, krijgt hij erbij", "Heals by the damage it deals"] },
    { id: "squirrel", style: "greedy", name: ["Knabbel de Eekhoorn", "Nibbles the Squirrel"], greet: ["Mooie steentjes heb je daar…", "Nice tiles you've got there…"], taunt: ["Voor de wintervoorraad!", "For the winter stash!"], rule: "thief", ruleText: ["Ruilt elke beurt een steen van je rek", "Swaps one of your tiles every turn"] },
    { id: "boar", style: "blocker", name: ["Everzwijn Ed", "Ed the Boar"], greet: ["Maak het kort, ik word snel kwaad.", "Be quick, I anger easily."], taunt: ["En het wordt nog erger!", "And it only gets worse!"], rule: "rage", ruleText: ["Elke beurt slaat hij 1 harder", "Hits 1 harder every turn"] },
    { id: "dragon", name: ["De Wolkendraak", "The Cloud Dragon"], greet: ["Boven de top begint mijn rijk.", "Above the summit, my realm begins."], taunt: ["Voel de storm!", "Feel the storm!"], rule: "storm", ruleText: ["Premies bevroren en elke beurt harder", "Premiums freeze, and it hits harder each turn"] },
  ],
  // The Northern Lights.
  [
    { id: "hare", art: "snowhare", name: ["Poolhaas Pien", "Pien the Arctic Hare"], greet: ["Zo wit dat je me niet ziet.", "So white you can't see me."], taunt: ["Weg is je steen!", "There goes your tile!"], rule: "thief", ruleText: ["Ruilt elke beurt een steen van je rek", "Swaps one of your tiles every turn"] },
    { id: "fox", style: "greedy", art: "snowfox", name: ["Poolvos Fenna", "Fenna the Arctic Fox"], greet: ["Klinkers smelten hier weg.", "Vowels melt away up here."], taunt: ["Mooi niet!", "Not a chance!"], rule: "vowels", ruleText: ["Klinkers zijn niets waard", "Vowels are worth nothing"] },
    { id: "owl", style: "showoff", art: "snowowl", name: ["Sneeuwuil Sem", "Sem the Snowy Owl"], greet: ["Oehoe. Lange woorden, graag.", "Hoo. Long words, please."], taunt: ["Te kort door de bocht.", "Far too short."], rule: "armor", ruleText: ["Woorden onder 4 letters doen maar half", "Words under 4 letters do half"] },
    { id: "wolf", art: "moonwolf", name: ["Maanwolf Mika", "Mika the Moon Wolf"], greet: ["Het licht maakt me wild.", "The lights make me wild."], taunt: ["Nog harder!", "Harder still!"], rule: "rage", ruleText: ["Elke beurt slaat hij 1 harder", "Hits 1 harder every turn"] },
    { id: "ibex", art: "auroraibex", name: ["De Lichtbok", "The Aurora Ibex"], greet: ["Dans mee onder het noorderlicht.", "Dance with me under the lights."], taunt: ["Verblind!", "Dazzled!"], rule: "storm", ruleText: ["Premies bevroren en elke beurt harder", "Premiums freeze, and it hits harder each turn"] },
  ],
  // The Hot Springs.
  [
    { id: "marmot", art: "steammarmot", name: ["Stoommarmot Stan", "Stan the Steam Marmot"], greet: ["Lekker warm hier, hè?", "Nice and warm, isn't it?"], taunt: ["Dat warmt me op!", "That warms me up!"], rule: "drain", ruleText: ["Wat hij je afpakt, krijgt hij erbij", "Heals by the damage it deals"] },
    { id: "badger", style: "blocker", art: "emberbadger", name: ["Koolas Kiki", "Kiki the Ember Badger"], greet: ["Mijn vacht is vuurvast.", "My coat is fireproof."], taunt: ["Gloeiend heet!", "Red hot!"], rule: "armor", ruleText: ["Woorden onder 4 letters doen maar half", "Words under 4 letters do half"] },
    { id: "bear", style: "blocker", art: "lavabear", name: ["Lavabeer Lars", "Lars the Lava Bear"], greet: ["Ik kook al bijna.", "I'm nearly boiling."], taunt: ["Uitbarsting!", "Eruption!"], rule: "rage", ruleText: ["Elke beurt slaat hij 1 harder", "Hits 1 harder every turn"] },
    { id: "lynx", art: "firelynx", name: ["Vuurlynx Lou", "Lou the Fire Lynx"], greet: ["Pas op je stenen.", "Mind your tiles."], taunt: ["Gepikt in de damp!", "Snatched in the steam!"], rule: "thief", ruleText: ["Ruilt elke beurt een steen van je rek", "Swaps one of your tiles every turn"] },
    { id: "yeti", art: "fireyeti", name: ["De Gloedreus", "The Ember Giant"], greet: ["Niemand verlaat mijn bad.", "Nobody leaves my bath."], taunt: ["Sissen maar!", "Sizzle!"], rule: "drain", ruleText: ["Wat hij je afpakt, krijgt hij erbij", "Heals by the damage it deals"] },
  ],
];

export const regions: { name: Text; story: Text }[] = [
  { name: ["Het Dal", "The Valley"], story: ["De Lettertop wacht. Onderin het dal fluisteren ze dat wie de juiste woorden kent, de kou kan verslaan.", "Letter Peak awaits. Down in the valley they whisper that whoever knows the right words can beat the cold."] },
  { name: ["De Boomgrens", "The Treeline"], story: ["De bomen worden schaars. Hier tellen alleen sterke woorden, en de dieren spelen om te winnen.", "The trees grow thin. Only strong words count here, and the animals play to win."] },
  { name: ["De IJstop", "The Icy Summit"], story: ["Boven de wolken heerst de IJskoning. Nog één klim, nog één alfabet.", "Above the clouds the Ice King rules. One more climb, one more alphabet."] },
  { name: ["Boven de Wolken", "Above the Clouds"], story: ["De wolken schuiven open: hier wonen dieren met eigen streken. Op het bord liggen gouden vakjes: +10 voor wie er het eerst is.", "The clouds part: the animals up here have tricks of their own. The board has golden squares: +10 for whoever gets there first."] },
  { name: ["Het Noorderlicht", "The Northern Lights"], story: ["De hemel golft groen en paars. Op het bord liggen 1½-vakjes: ze maken je hele beurt anderhalf keer zo sterk, voor wie er het eerst is.", "The sky ripples green and violet. The board has 1½ squares: they make a whole turn half again as strong, for whoever gets there first."] },
  { name: ["De Warme Bronnen", "The Hot Springs"], story: ["Damp en borrelend water. Op het bord liggen kampvuurtjes: leg erop en je warmt 6 op. Je tegenstander herstelt er ook van.", "Steam and bubbling water. The board has campfires: cover one and warm up by 6. Your opponent heals from them too."] },
];
