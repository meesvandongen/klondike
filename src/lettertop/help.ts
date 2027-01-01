import type { Text } from "./content";

export const pages: { title: Text; lines: Text[] }[] = [
  {
    title: ["Woorden leggen", "Laying words"],
    lines: [
      ["Leg woorden van links naar rechts of van boven naar beneden.", "Lay words left to right or top to bottom."],
      ["Het eerste woord gaat over de ster in het midden. Daarna sluit elk woord aan.", "The first word covers the star in the middle. Every later word connects."],
      ["Alle nieuwe kruiswoorden moeten ook bestaan.", "Every new crossing word must exist too."],
      ["2L en 3L vermenigvuldigen een letter, 2W en 3W het hele woord.", "2L and 3L multiply a letter, 2W and 3W the whole word."],
      ["Sleep stenen naar het bord, of tik een steen en dan een vakje.", "Drag tiles to the board, or tap a tile and then a square."],
      ["Tik eerst een leeg vakje om te typen. Nog eens tikken draait de richting.", "Tap an empty square to type. Tap it again to turn."],
      ["Zeven stenen in één beurt levert 35 bonuspunten op.", "Using seven tiles in one turn earns 35 bonus points."],
    ],
  },
  {
    title: ["De klim", "The climb"],
    lines: [
      ["Kies je pad over de kaart. Elke regio eindigt bij een baas.", "Choose your path on the map. Each region ends with a boss."],
      ["In een duel is jouw woordscore de schade aan je tegenstander.", "In a duel your word score is the damage you deal."],
      ["Hun woorden kosten jou warmte. Is je warmte op, dan is de klim voorbij.", "Their words cost you warmth. Run out and the climb is over."],
      ["Amuletten veranderen hoe woorden tellen. Combineer ze slim.", "Charms change how words score. Combine them well."],
      ["Bijzondere stenen gaan in jouw zak en komen in elk duel terug.", "Special tiles join your bag and return every duel."],
      ["Ruilen kost geen beurt, maar het aantal is beperkt. Passen kost een beurt.", "Swapping keeps your turn but is limited. Passing costs the turn."],
      ["Bij een vol bord veegt een lawine het schoon.", "When the board fills up, an avalanche sweeps it clean."],
    ],
  },
  {
    title: ["Toetsen en modi", "Keys and modes"],
    lines: [
      ["Typ letters om te leggen · Backspace haalt terug · Spatie draait", "Type letters to place · Backspace undoes · Space turns"],
      ["Enter speelt het woord · Esc haalt alles terug of opent het menu", "Enter plays the word · Esc recalls or opens the menu"],
      ["Dagelijkse klim: iedereen beklimt vandaag dezelfde berg.", "Daily climb: everyone climbs the same mountain today."],
      ["Klassiek duel: gewone regels tegen de computer tot de zak leeg is.", "Classic duel: standard rules against the computer until the bag is empty."],
      ["Haal de top om een hogere, zwaardere hoogte vrij te spelen.", "Reach the summit to unlock a higher, harsher altitude."],
      ["Woorden: OpenTaal (BSD / CC BY 3.0) en SCOWL door Kevin Atkinson.", "Words: OpenTaal (BSD / CC BY 3.0) and SCOWL by Kevin Atkinson."],
    ],
  },
];
