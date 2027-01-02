// The charms and the characters of the mountain. Text is [Dutch, English].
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
}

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
}

const main = (ctx: ScoreContext) => ctx.words[0];
const count = (word: string, test: (letter: string) => boolean) => word.split("").filter(test).length;

export const charms: Charm[] = [
  // Small, steady help. These turn up most.
  { id: "pebble", tier: 1, name: ["Kiezelsteen", "Pebble"], text: ["Elk woord: +1", "Every word: +1"], add: () => 1 },
  { id: "bird", tier: 1, name: ["Vroege Vogel", "Early Bird"], text: ["Woord begint met een klinker: +4", "Word starts with a vowel: +4"], add: (c) => (isVowel(main(c)[0]) ? 4 : 0) },
  { id: "tail", tier: 1, name: ["Staartje", "Little Tail"], text: ["Woord eindigt op N, S of T: +3", "Word ends in N, S or T: +3"], add: (c) => (/[NST]$/.test(main(c)) ? 3 : 0) },
  { id: "level", tier: 1, name: ["Vlak Pad", "Level Path"], text: ["Liggende woorden: +2", "Words across: +2"], add: (c) => (c.horizontal ? 2 : 0) },
  { id: "ladder", tier: 1, name: ["Touwladder", "Rope Ladder"], text: ["Staande woorden: +2", "Words down: +2"], add: (c) => (c.horizontal ? 0 : 2) },
  { id: "pair", tier: 1, name: ["Stapstenen", "Stepping Stones"], text: ["Precies 2 stenen leggen: +4", "Place exactly 2 tiles: +4"], add: (c) => (c.placed.length === 2 ? 4 : 0) },
  { id: "sturdy", tier: 1, name: ["Stevige Letters", "Sturdy Letters"], text: ["+3 per B, F, K, P, V of W in je woord", "+3 per B, F, K, P, V or W in your word"], add: (c) => 3 * count(main(c), (l) => "BFKPVW".includes(l)) },
  { id: "mittens", tier: 1, name: ["Wanten", "Mittens"], text: ["Aanvallen doen 1 minder schade", "Attacks deal 1 less damage"] },
  { id: "thermos", tier: 1, name: ["Thermoskan", "Thermos"], text: ["Na elk gewonnen duel: +5 warmte", "After each duel won: +5 warmth"] },
  { id: "rope", tier: 1, name: ["Reservetouw", "Spare Rope"], text: ["2 keer extra stenen ruilen per duel", "2 extra tile swaps per duel"] },
  { id: "compass", tier: 1, name: ["Kompas", "Compass"], text: ["1 extra hint per regio", "1 extra hint per region"] },
  { id: "scarf", tier: 1, name: ["Warme Sjaal", "Warm Scarf"], text: ["+15 maximale warmte", "+15 maximum warmth"] },
  // Stronger, and choosier.
  { id: "breath", tier: 2, name: ["Lange Adem", "Long Breath"], text: ["Woorden van 5+ letters: +10", "Words of 5+ letters: +10"], add: (c) => (main(c).length >= 5 ? 10 : 0) },
  { id: "jab", tier: 2, name: ["Korte Metten", "Short Work"], text: ["Woorden van 2-3 letters: +5", "Words of 2-3 letters: +5"], add: (c) => (main(c).length <= 3 ? 5 : 0) },
  { id: "singer", tier: 2, name: ["Klinkerzanger", "Vowel Singer"], text: ["+2 per klinker in je woord", "+2 per vowel in your word"], add: (c) => 2 * count(main(c), isVowel) },
  { id: "rare", tier: 2, name: ["Zeldzame Vondst", "Rare Find"], text: ["+15 met een J, Q, X, Y of Z", "+15 with a J, Q, X, Y or Z"], add: (c) => (/[JQXYZ]/.test(main(c)) ? 15 : 0) },
  { id: "twins", tier: 2, name: ["Tweeling", "Twins"], text: ["Dubbele letter: x2", "Double letter: x2"], times: (c) => (/(.)\1/.test(main(c)) ? 2 : 1) },
  { id: "cross", tier: 2, name: ["Kruispunt", "Crossroads"], text: ["+6 per kruiswoord", "+6 per cross word"], add: (c) => 6 * (c.words.length - 1) },
  { id: "avalanche", tier: 2, name: ["Lawine", "Avalanche"], text: ["4 of meer stenen leggen: +10", "Place 4 or more tiles: +10"], add: (c) => (c.placed.length >= 4 ? 10 : 0) },
  { id: "crampons", tier: 2, name: ["Stijgijzers", "Crampons"], text: ["Eerste woord van elk duel: x2", "First word of each duel: x2"], times: (c) => (c.turn === 0 ? 2 : 1) },
  { id: "coat", tier: 2, name: ["Donsjas", "Down Coat"], text: ["+30 maximale warmte", "+30 maximum warmth"] },
  { id: "summit", tier: 3, name: ["Toppenroem", "Summit Glory"], text: ["Woorden van 5+ letters: x2", "Words of 5+ letters: x2"], times: (c) => (main(c).length >= 5 ? 2 : 1) },
  // These change the rules instead of a word's score.
  { id: "pack", tier: 3, name: ["Grote Rugzak", "Big Backpack"], text: ["Je rek heeft 8 stenen", "Your rack holds 8 tiles"] },
  { id: "wool", tier: 2, name: ["Wollen Muts", "Woolly Hat"], text: ["Aanvallen doen 2 minder schade", "Attacks deal 2 less damage"] },
  { id: "phoenix", tier: 3, name: ["Vuurvogelveer", "Firebird Feather"], text: ["Eenmalig: overleef met 40 warmte", "Once: survive with 40 warmth"] },
];

export const charm = (id: string) => charms.find((c) => c.id === id)!;

export const enchants: Record<Enchant, { name: Text; text: Text }> = {
  sharp: { name: ["Geslepen steen", "Honed tile"], text: ["+6 letterwaarde", "+6 letter value"] },
  heart: { name: ["Hartsteen", "Heart tile"], text: ["Herstelt 10 warmte als je hem legt", "Restores 10 warmth when played"] },
  frost: { name: ["Vriessteen", "Frost tile"], text: ["Houdt de volgende aanval tegen", "Stops the next attack"] },
  flame: { name: ["Vlamsteen", "Flame tile"], text: ["+12 schade", "+12 damage"] },
  echo: { name: ["Echosteen", "Echo tile"], text: ["Je hele beurt telt dubbel", "Your whole turn counts twice"] },
};
export const enchantIds = Object.keys(enchants) as Enchant[];

/** What to call, and draw for, whatever changed a score. */
export function source(id: string): { name: Text; art: string | null } {
  if (id === "armor") return { name: ["Dikke huid", "Thick skin"], art: null };
  if (id === "bingo") return { name: ["Alle stenen", "All tiles"], art: null };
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
}

/** Per region: four who may bar the way, and the boss. */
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
  // Above the clouds: met only after the summit.
  [
    { id: "mammoth", name: ["Moos de Mammoet", "Moos the Mammoth"], greet: ["Kleine woordjes? Die voel ik niet.", "Little words? I can't feel them."], taunt: ["Stamp!", "Stomp!"], rule: "armor", ruleText: ["Woorden onder 4 letters doen maar half", "Words under 4 letters do half"] },
    { id: "bat", name: ["Vera de Vleermuis", "Vera the Bat"], greet: ["Jouw warmte smaakt vast heerlijk.", "I bet your warmth tastes lovely."], taunt: ["Mmm, dank je.", "Mmm, thank you."], rule: "drain", ruleText: ["Wat hij je afpakt, krijgt hij erbij", "Heals by the damage it deals"] },
    { id: "squirrel", name: ["Knabbel de Eekhoorn", "Nibbles the Squirrel"], greet: ["Mooie steentjes heb je daar…", "Nice tiles you've got there…"], taunt: ["Voor de wintervoorraad!", "For the winter stash!"], rule: "thief", ruleText: ["Ruilt elke beurt een steen van je rek", "Swaps one of your tiles every turn"] },
    { id: "boar", name: ["Everzwijn Ed", "Ed the Boar"], greet: ["Maak het kort, ik word snel kwaad.", "Be quick, I anger easily."], taunt: ["En het wordt nog erger!", "And it only gets worse!"], rule: "rage", ruleText: ["Elke beurt slaat hij 1 harder", "Hits 1 harder every turn"] },
    { id: "dragon", name: ["De Wolkendraak", "The Cloud Dragon"], greet: ["Boven de top begint mijn rijk.", "Above the summit, my realm begins."], taunt: ["Voel de storm!", "Feel the storm!"], rule: "storm", ruleText: ["Premies bevroren en elke beurt harder", "Premiums freeze, and it hits harder each turn"] },
  ],
];

export const regions: { name: Text; story: Text }[] = [
  { name: ["Het Dal", "The Valley"], story: ["De Lettertop wacht. Onderin het dal fluisteren ze dat wie de juiste woorden kent, de kou kan verslaan.", "Letter Peak awaits. Down in the valley they whisper that whoever knows the right words can beat the cold."] },
  { name: ["De Boomgrens", "The Treeline"], story: ["De bomen worden schaars. Hier tellen alleen sterke woorden, en de dieren spelen om te winnen.", "The trees grow thin. Only strong words count here, and the animals play to win."] },
  { name: ["De IJstop", "The Icy Summit"], story: ["Boven de wolken heerst de IJskoning. Nog één klim, nog één alfabet.", "Above the clouds the Ice King rules. One more climb, one more alphabet."] },
  { name: ["Boven de Wolken", "Above the Clouds"], story: ["De wolken schuiven open: hier wonen dieren met eigen streken. Elke helling is taaier dan de vorige.", "The clouds part: the animals up here have tricks of their own. Every slope is tougher than the last."] },
];
