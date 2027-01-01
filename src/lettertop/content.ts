// Everything collectable or met on the mountain. Text is [Dutch, English].
import { isVowel, type Enchant } from "./tiles";
import type { Lang } from "./words";

export type Text = readonly [string, string];
export const say = (lang: Lang, text: Text) => text[lang === "nl" ? 0 : 1];

export interface ScoreContext {
  lang: Lang;
  /** Every word formed, the main word first. */
  words: string[];
  horizontal: boolean;
  placed: string[];
  rackSize: number;
  /** The player's turn in this duel, from 0. */
  turn: number;
  coins: number;
}

export interface Charm {
  id: string;
  name: Text;
  text: Text;
  price: number;
  rare?: boolean;
  /** Extra points for a word, added before multipliers. */
  add?: (ctx: ScoreContext) => number;
  /** Multiplier for the whole turn. */
  times?: (ctx: ScoreContext) => number;
}

const main = (ctx: ScoreContext) => ctx.words[0];
const count = (word: string, test: (letter: string) => boolean) => word.split("").filter(test).length;

export const charms: Charm[] = [
  { id: "breath", price: 35, name: ["Lange Adem", "Long Breath"], text: ["Woorden van 5+ letters: +10", "Words of 5+ letters: +10"], add: (c) => (main(c).length >= 5 ? 10 : 0) },
  { id: "jab", price: 30, name: ["Korte Metten", "Short Work"], text: ["Woorden van 2-3 letters: +8", "Words of 2-3 letters: +8"], add: (c) => (main(c).length <= 3 ? 8 : 0) },
  { id: "singer", price: 35, name: ["Klinkerzanger", "Vowel Singer"], text: ["+3 per klinker in je woord", "+3 per vowel in your word"], add: (c) => 3 * count(main(c), isVowel) },
  { id: "rock", price: 30, name: ["Keienkraker", "Rock Breaker"], text: ["+2 per medeklinker in je woord", "+2 per consonant in your word"], add: (c) => 2 * count(main(c), (l) => !isVowel(l)) },
  { id: "rare", price: 40, name: ["Zeldzame Vondst", "Rare Find"], text: ["+12 met een J, Q, X, Y of Z", "+12 with a J, Q, X, Y or Z"], add: (c) => (/[JQXYZ]/.test(main(c)) ? 12 : 0) },
  { id: "twins", price: 40, name: ["Tweeling", "Twins"], text: ["Dubbele letter: x1,5", "Double letter: x1.5"], times: (c) => (/(.)\1/.test(main(c)) ? 1.5 : 1) },
  { id: "mirror", price: 45, rare: true, name: ["Spiegelmeer", "Mirror Lake"], text: ["Palindroom: x3", "Palindrome: x3"], times: (c) => (main(c) === main(c).split("").reverse().join("") ? 3 : 1) },
  { id: "echo", price: 40, name: ["Echoput", "Echo Well"], text: ["Begint en eindigt gelijk: x2", "Starts and ends alike: x2"], times: (c) => (main(c).length > 2 && main(c)[0] === main(c).slice(-1) ? 2 : 1) },
  { id: "crampons", price: 45, name: ["Stijgijzers", "Crampons"], text: ["Eerste woord van elk duel: x2", "First word of each duel: x2"], times: (c) => (c.turn === 0 ? 2 : 1) },
  { id: "plumb", price: 35, name: ["Schietlood", "Plumb Line"], text: ["Verticale woorden: +9", "Vertical words: +9"], add: (c) => (c.horizontal ? 0 : 9) },
  { id: "level", price: 35, name: ["Waterpas", "Spirit Level"], text: ["Horizontale woorden: +7", "Horizontal words: +7"], add: (c) => (c.horizontal ? 7 : 0) },
  { id: "cross", price: 45, name: ["Kruispunt", "Crossroads"], text: ["+9 per kruiswoord", "+9 per cross word"], add: (c) => 9 * (c.words.length - 1) },
  { id: "avalanche", price: 45, name: ["Lawine", "Avalanche"], text: ["4 of meer stenen leggen: +15", "Place 4 or more tiles: +15"], add: (c) => (c.placed.length >= 4 ? 15 : 0) },
  { id: "digraph", price: 35, name: ["IJsbreker", "Ice Breaker"], text: ["Woorden met IJ of EE: +12", "Words with TH or ER: +9"], add: (c) => (c.lang === "nl" ? (/IJ|EE/.test(main(c)) ? 12 : 0) : /TH|ER/.test(main(c)) ? 9 : 0) },
  { id: "plural", price: 35, name: ["Meervoudsmolen", "Plural Mill"], text: ["Eindigt op N of S: +8", "Ends in S: +8"], add: (c) => ((c.lang === "nl" ? /[NS]$/ : /S$/).test(main(c)) ? 8 : 0) },
  { id: "even", price: 40, name: ["Even Tred", "Even Stride"], text: ["Even aantal letters: x1,3", "Even number of letters: x1.3"], times: (c) => (main(c).length % 2 ? 1 : 1.3) },
  { id: "purse", price: 40, rare: true, name: ["Volle Buidel", "Heavy Purse"], text: ["+1 per 5 munten die je hebt", "+1 per 5 coins you hold"], add: (c) => Math.floor(c.coins / 5) },
  { id: "summit", price: 60, rare: true, name: ["Toppenroem", "Summit Glory"], text: ["Woorden van 6+ letters: x2", "Words of 6+ letters: x2"], times: (c) => (main(c).length >= 6 ? 2 : 1) },
  // The charms below change the rules instead of a word's score.
  { id: "pack", price: 55, rare: true, name: ["Grote Rugzak", "Big Backpack"], text: ["Je rek heeft 8 stenen", "Your rack holds 8 tiles"] },
  { id: "wool", price: 40, name: ["Wollen Muts", "Woolly Hat"], text: ["Aanvallen doen 4 minder schade", "Attacks deal 4 less damage"] },
  { id: "thermos", price: 35, name: ["Thermosfles", "Thermos"], text: ["Herstel 12 warmte na elk duel", "Restore 12 warmth after each duel"] },
  { id: "phoenix", price: 65, rare: true, name: ["Vuurvogelveer", "Firebird Feather"], text: ["Eenmalig: overleef met 40 warmte", "Once: survive with 40 warmth"] },
  { id: "compass", price: 35, name: ["Kompas", "Compass"], text: ["2 extra ruilbeurten per duel", "2 extra swaps per duel"] },
  { id: "map", price: 50, rare: true, name: ["Gouden Kaart", "Golden Chart"], text: ["Premievakjes tellen 1x extra", "Premium squares count once more"] },
];

export const charm = (id: string) => charms.find((c) => c.id === id)!;

export interface Supply {
  id: string;
  name: Text;
  text: Text;
  price: number;
}

export const supplies: Supply[] = [
  { id: "insight", price: 20, name: ["Helder Inzicht", "Insight"], text: ["Legt je sterkste woord klaar", "Sets up your strongest word"] },
  { id: "cocoa", price: 15, name: ["Warme Chocolademelk", "Hot Cocoa"], text: ["Herstel 30 warmte", "Restore 30 warmth"] },
  { id: "gust", price: 12, name: ["Windvlaag", "Gust"], text: ["Vervang je hele rek", "Replace your whole rack"] },
  { id: "snowflake", price: 22, name: ["Wilde Sneeuwvlok", "Wild Snowflake"], text: ["Maak een steen blanco", "Turn a tile into a blank"] },
  { id: "spark", price: 25, name: ["Vonk", "Spark"], text: ["Je volgende woord telt dubbel", "Your next word counts twice"] },
  { id: "rope", price: 25, name: ["Klimtouw", "Rope"], text: ["De tegenstander slaat over", "Your foe misses a turn"] },
];

export const supply = (id: string) => supplies.find((s) => s.id === id)!;

export const enchants: Record<Enchant, { name: Text; text: Text }> = {
  gold: { name: ["Gouden steen", "Gold tile"], text: ["+4 munten als je hem legt", "+4 coins when played"] },
  flame: { name: ["Vlamsteen", "Flame tile"], text: ["+12 schade", "+12 damage"] },
  frost: { name: ["Vriessteen", "Frost tile"], text: ["Halveert de volgende aanval", "Halves the next attack"] },
  heart: { name: ["Hartsteen", "Heart tile"], text: ["Herstel 8 warmte", "Restore 8 warmth"] },
  echo: { name: ["Echosteen", "Echo tile"], text: ["Het woord telt dubbel", "Doubles its word"] },
  sharp: { name: ["Geslepen steen", "Honed tile"], text: ["+3 letterwaarde", "+3 letter value"] },
};
export const enchantIds = Object.keys(enchants) as Enchant[];

export type BossRule = "short" | "vowels" | "ice";

export interface Foe {
  id: string;
  /** Portrait, when it differs from the id. */
  art?: string;
  name: Text;
  greet: Text;
  taunt: Text;
  rule?: BossRule;
  ruleText?: Text;
}

/** Per region: three regulars, one elite, one boss. */
export const foes: Foe[][] = [
  [
    { id: "marmot", name: ["Mo de Marmot", "Mo the Marmot"], greet: ["Even wakker worden…", "Let me wake up first…"], taunt: ["Daar slaap ik niet van!", "No sleep lost over that!"] },
    { id: "hare", name: ["Haas Hella", "Hella the Hare"], greet: ["Wie het snelst spelt!", "Quickest speller wins!"], taunt: ["Te traag, klimmer!", "Too slow, climber!"] },
    { id: "fox", name: ["Vik de Vos", "Vik the Fox"], greet: ["Ik ken alle sluiproutes.", "I know every shortcut."], taunt: ["Slim gespeeld, vind ik zelf.", "Rather clever, if I may say."] },
    { id: "badger", name: ["Dirk de Das", "Dirk the Badger"], greet: ["Dit is míjn pad.", "This is MY path."], taunt: ["Terug naar beneden jij.", "Back down you go."] },
    { id: "ibex", name: ["Burgemeester Bok", "Mayor Ibex"], greet: ["In mijn dorp spreekt men in hele woorden.", "In my town we speak in real words."], taunt: ["Bij raadsbesluit: au!", "By council decree: ouch!"], rule: "short", ruleText: ["Woorden onder 3 letters doen niets", "Words under 3 letters do nothing"] },
  ],
  [
    { id: "raven", name: ["Raaf Roos", "Roos the Raven"], greet: ["Glimmende woorden, graag.", "Shiny words, please."], taunt: ["Die pik ik in!", "I'll be taking that!"] },
    { id: "lynx", name: ["Lotte de Lynx", "Lotte the Lynx"], greet: ["Ik zag je al van ver.", "I saw you coming."], taunt: ["Raak.", "Got you."] },
    { id: "wolf", name: ["Wout de Wolf", "Wout the Wolf"], greet: ["Samen huilen of tegen elkaar?", "Howl together, or fight?"], taunt: ["Awoe!", "Awoo!"] },
    { id: "eagle", name: ["Aria de Arend", "Aria the Eagle"], greet: ["Van boven zie ik elk vakje.", "From above I see every square."], taunt: ["Duikvlucht!", "Dive!"] },
    { id: "owl", name: ["Professor Oehoe", "Professor Hoot"], greet: ["Klinkers zijn voor beginners.", "Vowels are for beginners."], taunt: ["Onvoldoende. Volgende!", "Fail. Next!"], rule: "vowels", ruleText: ["Klinkers zijn niets waard", "Vowels are worth nothing"] },
  ],
  [
    { id: "bear", name: ["Bruno de Beer", "Bruno the Bear"], greet: ["Grom. Woorden. Nu.", "Grr. Words. Now."], taunt: ["Berenklap!", "Bear hug!"] },
    { id: "wolf", art: "greywolf", name: ["Oude Grijsvacht", "Old Greyfur"], greet: ["Weinigen komen zo hoog.", "Few climb this high."], taunt: ["De kou wint altijd.", "The cold always wins."] },
    { id: "eagle", art: "stormeagle", name: ["De Stormarend", "The Storm Eagle"], greet: ["Hoor je de wind?", "Do you hear the wind?"], taunt: ["Waai maar weg!", "Blow away!"] },
    { id: "lynx", art: "snowlynx", name: ["De Sneeuwlynx", "The Snow Lynx"], greet: ["Stil. De sneeuw luistert.", "Hush. The snow listens."], taunt: ["Je zag me niet.", "You never saw me."] },
    { id: "yeti", name: ["De IJskoning", "The Ice King"], greet: ["Niemand spelt op mijn top!", "Nobody spells on my summit!"], taunt: ["BEVRIES!", "FREEZE!"], rule: "ice", ruleText: ["Premies bevroren; 1 steen zit vast", "Premiums freeze; one tile is stuck"] },
  ],
];

export const regions: { name: Text; story: Text }[] = [
  { name: ["Het Dal", "The Valley"], story: ["De Lettertop wacht. Onderin het dal fluisteren ze dat wie de juiste woorden kent, de kou kan verslaan.", "Letter Peak awaits. Down in the valley they whisper that whoever knows the right words can beat the cold."] },
  { name: ["De Boomgrens", "The Treeline"], story: ["De bomen worden schaars. Hier tellen alleen sterke woorden, en de dieren spelen om te winnen.", "The trees grow thin. Only strong words count here, and the animals play to win."] },
  { name: ["De IJstop", "The Icy Summit"], story: ["Boven de wolken heerst de IJskoning. Nog één klim, nog één alfabet.", "Above the clouds the Ice King rules. One more climb, one more alphabet."] },
];

export interface Choice {
  label: Text;
  result: Text;
  /** Changes to the run, applied in this order. */
  cost?: number;
  warmth?: number;
  coins?: number;
  maxWarmth?: number;
  gain?: "charm" | "supply" | "sharp" | "echo";
  remove?: boolean;
  gamble?: boolean;
}

export const events: { id: string; title: Text; text: Text; choices: Choice[] }[] = [
  {
    id: "puzzler",
    title: ["De oude puzzelaar", "The old puzzler"],
    text: ["Een grijsaard slijpt letters bij een vuurtje. 'Eentje voor jou, als je in de kou op me wacht.'", "An old soul hones letters by a small fire. 'One for you, if you wait with me in the cold.'"],
    choices: [
      { label: ["Wachten (-10 warmte)", "Wait (-10 warmth)"], result: ["Je krijgt een Geslepen steen.", "You receive a Honed tile."], warmth: -10, gain: "sharp" },
      { label: ["Doorlopen", "Walk on"], result: ["Je trekt verder.", "You move on."] },
    ],
  },
  {
    id: "well",
    title: ["De wensbron", "The wishing well"],
    text: ["Een bron die niet bevriest. Op de rand liggen oude muntjes.", "A well that never freezes. Old coins rest on its rim."],
    choices: [
      { label: ["Werp 25 munten", "Toss 25 coins"], result: ["Iets glinstert omhoog: een amulet!", "Something glitters up: a charm!"], cost: 25, gain: "charm" },
      { label: ["Drink (+20 warmte)", "Drink (+20 warmth)"], result: ["Verrassend warm water.", "Surprisingly warm water."], warmth: 20 },
    ],
  },
  {
    id: "rubble",
    title: ["Lawinepuin", "Avalanche rubble"],
    text: ["Onder de sneeuw steekt een leren tas uit. Het puin ziet er los uit.", "A leather bag pokes out of the snow. The rubble looks loose."],
    choices: [
      { label: ["Graven (gokje)", "Dig (a gamble)"], result: ["Je graaft…", "You dig…"], gamble: true },
      { label: ["Omlopen", "Go around"], result: ["Veiligheid eerst.", "Safety first."] },
    ],
  },
  {
    id: "library",
    title: ["De bevroren bibliotheek", "The frozen library"],
    text: ["Boeken vol ijskristallen. Je kunt een lastige letter achterlaten, of de boeken verkopen.", "Books full of frost. You could leave an awkward letter behind, or sell the books."],
    choices: [
      { label: ["Letter achterlaten", "Leave a letter"], result: ["Je tas voelt lichter.", "Your bag feels lighter."], remove: true },
      { label: ["Verkopen (+25 munten)", "Sell (+25 coins)"], result: ["Een handelaar betaalt goed.", "A trader pays well."], coins: 25 },
    ],
  },
  {
    id: "story",
    title: ["Verhalen bij het vuur", "Tales by the fire"],
    text: ["Klimmers delen verhalen. Luister je, of help je met de afwas?", "Climbers swap stories. Will you listen, or help wash up?"],
    choices: [
      { label: ["Luisteren (+12 max)", "Listen (+12 max)"], result: ["Je voelt je sterker.", "You feel stronger."], maxWarmth: 12, warmth: 12 },
      { label: ["Afwassen (+18 munten)", "Wash up (+18 coins)"], result: ["Schone pannen, volle zakken.", "Clean pans, full pockets."], coins: 18 },
    ],
  },
  {
    id: "goat",
    title: ["De marskramer", "The peddler"],
    text: ["Een berggeit met een volle mand. 'Voor weinig, klimmer!'", "A mountain goat with a full basket. 'Going cheap, climber!'"],
    choices: [
      { label: ["Koop voorraad (15)", "Buy supplies (15)"], result: ["Een verrassing voor onderweg.", "A surprise for the road."], cost: 15, gain: "supply" },
      { label: ["Zing mee (+echo, -18)", "Sing along (+echo, -18)"], result: ["Schor, maar met een Echosteen.", "Hoarse, but with an Echo tile."], warmth: -18, gain: "echo" },
    ],
  },
];
