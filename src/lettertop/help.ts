import type { Text } from "./content";

export const pages: { title: Text; lines: Text[] }[] = [
  {
    title: ["Woorden leggen", "Laying words"],
    lines: [
      ["Leg woorden van links naar rechts of van boven naar beneden.", "Lay words left to right or top to bottom."],
      ["Het eerste woord gaat over de ster in het midden. Daarna sluit elk woord aan.", "The first word covers the star in the middle. Every later word connects."],
      ["Alle nieuwe kruiswoorden moeten ook bestaan.", "Every new crossing word must exist too."],
      ["Je tegenstander speelt alleen bekende woorden. Jij mag alles uit de woordenlijst.", "Your opponent plays only familiar words. You may play anything in the list."],
      ["2L en 3L vermenigvuldigen een letter, 2W en 3W het hele woord.", "2L and 3L multiply a letter, 2W and 3W the whole word."],
      ["Sleep stenen naar het bord, of tik een steen en dan een vakje.", "Drag tiles to the board, or tap a tile and then a square."],
      ["Tik eerst een leeg vakje om te typen. Nog eens tikken draait de richting.", "Tap an empty square to type. Tap it again to turn."],
      ["In één beurt 6 stenen: +15, 7 stenen: +35, 8 stenen: +50.", "In one turn, 6 tiles: +15, 7 tiles: +35, 8 tiles: +50."],
      ["Drie woorden tegelijk: +10, en 10 meer per woord extra.", "Three words at once: +10, and 10 more per extra word."],
      ["Lange woorden: 8 letters +10, en 10 meer per letter extra.", "Long words: 8 letters +10, and 10 more per extra letter."],
    ],
  },
  {
    title: ["De klim", "The climb"],
    lines: [
      ["Twaalf duels brengen je naar de top: vier per gebied, de vierde tegen de baas.", "Twelve duels take you to the top: four per region, the fourth against its boss."],
      ["In een duel is jouw woordscore de schade aan je tegenstander.", "In a duel your word score is the damage you deal."],
      ["Hun woorden kosten jou warmte. Je warmte gaat mee naar het volgende duel.", "Their words cost you warmth. Your warmth carries over to the next duel."],
      ["Voor elk duel kies je een pad: rustig, of steil: een taaiere tegenstander die begint, en een betere beloning.", "Before each duel you pick a path: gentle, or steep: a tougher opponent who moves first, and a better reward."],
      ["Je kiest eerst een amulet; elke baas geeft er nog een. Paden geven magische stenen of de werkbank. Heb je het koud, dan mag chocolademelk ook.", "You start with one charm; each boss gives another. Paths give magic tiles or the workbench. If you are cold, cocoa is an option too."],
      ["Een baas verslaan maakt je weer helemaal warm.", "Beating a boss warms you right through."],
      ["Per gebied heb je drie hints. Ruilen kost geen beurt, passen wel.", "You get three hints per region. Swapping keeps your turn, passing does not."],
      ["Bij een vol bord veegt een lawine het schoon.", "When the board fills up, an avalanche sweeps it clean."],
      ["Woordpatronen geven extra: -er +3; ge-, be- en -je +8.", "Word patterns pay extra: -er, -ed, re- +3; un-, -ing +8."],
      ["Voorbij de top liggen drie landen, elk met eigen dieren en vakjes.", "Beyond the summit lie three lands, each with its own animals and squares."],
    ],
  },
  {
    title: ["Toetsen en modi", "Keys and modes"],
    lines: [
      ["Typ letters om te leggen · Backspace haalt terug · Spatie draait", "Type letters to place · Backspace undoes · Space turns"],
      ["Enter speelt het woord · Esc haalt alles terug of opent het menu", "Enter plays the word · Esc recalls or opens the menu"],
      ["Dagelijkse klim: iedereen beklimt vandaag dezelfde berg.", "Daily climb: everyone climbs the same mountain today."],
      ["Klassiek duel: gewone regels tegen de computer tot de zak leeg is.", "Classic duel: standard rules against the computer until the bag is empty."],
      ["Woorden: OpenTaal (BSD / CC BY 3.0) en SCOWL door Kevin Atkinson.", "Words: OpenTaal (BSD / CC BY 3.0) and SCOWL by Kevin Atkinson."],
    ],
  },
];
