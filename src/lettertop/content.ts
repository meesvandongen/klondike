// The charms and the characters of the mountain. Text is [Dutch, English].
import { isVowel } from "./tiles";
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
  rare?: boolean;
  /** Extra points for a word, added before multipliers. */
  add?: (ctx: ScoreContext) => number;
  /** Multiplier for the whole turn. */
  times?: (ctx: ScoreContext) => number;
}

const main = (ctx: ScoreContext) => ctx.words[0];
const count = (word: string, test: (letter: string) => boolean) => word.split("").filter(test).length;

export const charms: Charm[] = [
  { id: "breath", name: ["Lange Adem", "Long Breath"], text: ["Woorden van 5+ letters: +10", "Words of 5+ letters: +10"], add: (c) => (main(c).length >= 5 ? 10 : 0) },
  { id: "jab", name: ["Korte Metten", "Short Work"], text: ["Woorden van 2-3 letters: +8", "Words of 2-3 letters: +8"], add: (c) => (main(c).length <= 3 ? 8 : 0) },
  { id: "singer", name: ["Klinkerzanger", "Vowel Singer"], text: ["+3 per klinker in je woord", "+3 per vowel in your word"], add: (c) => 3 * count(main(c), isVowel) },
  { id: "rare", name: ["Zeldzame Vondst", "Rare Find"], text: ["+12 met een J, Q, X, Y of Z", "+12 with a J, Q, X, Y or Z"], add: (c) => (/[JQXYZ]/.test(main(c)) ? 12 : 0) },
  { id: "twins", name: ["Tweeling", "Twins"], text: ["Dubbele letter: x1,5", "Double letter: x1.5"], times: (c) => (/(.)\1/.test(main(c)) ? 1.5 : 1) },
  { id: "cross", name: ["Kruispunt", "Crossroads"], text: ["+9 per kruiswoord", "+9 per cross word"], add: (c) => 9 * (c.words.length - 1) },
  { id: "avalanche", name: ["Lawine", "Avalanche"], text: ["4 of meer stenen leggen: +15", "Place 4 or more tiles: +15"], add: (c) => (c.placed.length >= 4 ? 15 : 0) },
  { id: "crampons", name: ["Stijgijzers", "Crampons"], text: ["Eerste woord van elk duel: x2", "First word of each duel: x2"], times: (c) => (c.turn === 0 ? 2 : 1) },
  { id: "summit", rare: true, name: ["Toppenroem", "Summit Glory"], text: ["Woorden van 6+ letters: x2", "Words of 6+ letters: x2"], times: (c) => (main(c).length >= 6 ? 2 : 1) },
  // These change the rules instead of a word's score.
  { id: "pack", rare: true, name: ["Grote Rugzak", "Big Backpack"], text: ["Je rek heeft 8 stenen", "Your rack holds 8 tiles"] },
  { id: "wool", name: ["Wollen Muts", "Woolly Hat"], text: ["Aanvallen doen 4 minder schade", "Attacks deal 4 less damage"] },
  { id: "phoenix", rare: true, name: ["Vuurvogelveer", "Firebird Feather"], text: ["Eenmalig: overleef met 40 warmte", "Once: survive with 40 warmth"] },
];

export const charm = (id: string) => charms.find((c) => c.id === id)!;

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
];

export const regions: { name: Text; story: Text }[] = [
  { name: ["Het Dal", "The Valley"], story: ["De Lettertop wacht. Onderin het dal fluisteren ze dat wie de juiste woorden kent, de kou kan verslaan.", "Letter Peak awaits. Down in the valley they whisper that whoever knows the right words can beat the cold."] },
  { name: ["De Boomgrens", "The Treeline"], story: ["De bomen worden schaars. Hier tellen alleen sterke woorden, en de dieren spelen om te winnen.", "The trees grow thin. Only strong words count here, and the animals play to win."] },
  { name: ["De IJstop", "The Icy Summit"], story: ["Boven de wolken heerst de IJskoning. Nog één klim, nog één alfabet.", "Above the clouds the Ice King rules. One more climb, one more alphabet."] },
];
