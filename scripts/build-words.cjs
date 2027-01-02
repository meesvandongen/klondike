// Compile the Dutch and English word lists into compact word graphs (DAWGs)
// that the game embeds, so the dictionary works offline on every host.
//
// Dutch: OpenTaal's Hunspell dictionary (BSD-3-Clause or CC BY 3.0), expanded
// with its prefix and suffix rules. English: SCOWL word lists by Kevin Atkinson.
const fs = require("node:fs");
const path = require("node:path");

const MIN = 2;
const MAX = 11; // The board is 11 squares wide.

// Two-letter words are curated: the source lists hold many abbreviations.
// Every real Dutch word belongs here, however rare.
const pairs = {
  nl: "aa ad af ah ai al ar as at au ba bh bi da de do eb ee eg eh ei el em en er es ex fa ga ge go ha he hi hm ho hu id ij ik in is ja je jo ju ka ki la ma me mi mu na nu of oh oi om op os pa pi po ra re sa si so te ti tv ud uh ui uk uw va we wo yo ze zo",
  en: "aa ab ad ae ag ah ai al am an ar as at aw ax ay ba be bi bo da de do ed ef eh el em en er es et ex fa fe go ha he hi hm ho id if in is it jo ka ki la li lo ma me mi mm mo mu my na ne no nu od oe of oh om on op or os ow ox oy pa pe pi qi re sh si so ta ti uh um un up us ut we wo xi xu ya ye yo za",
};

// Lower-case abbreviations in the Dutch source, which are not playable words.
const abbreviations = new Set(
  (
    "abc abt adi aed afa aft aio aki alg alk als_ apa apo art ata atb atv aug ava " +
    "avo aya bbq bed_ bef bh bic blo bob_ bov bso btw bvo cai cao cbs cd cel_ ces chi_ cif col_ " +
    "cue_ cum cv dec deo dep des_ det dia_ dpi dra dub_ eau ede eed_ emt ent_ epa epi_ erg_ " +
    "esp fax_ feb fte gay_ gft ggo ghi goa god_ goh gps hbo hic hiv ino ins int ipa isp ito iva " +
    "kca kea kmo lab_ lat_ law lbo lbs lex lic lio lis lno lob_ loc lou ltd mavo mbo mia mic mix_ " +
    "mms nae nat_ naw ngo nov obs ocd oio ole pc pda pdf pet_ plu pro_ pub_ rio sar sec_ " +
    "sep sma sms soa sof sus sw tbc tbs tia tv_ uit_ uni_ ups_ upt ure uso uvi vla_ vlo vso vut " +
    "vwo wao wc web_ wia wo zbo zzp " +
    "adv anw apk azc casu ecg eeg ivf lso lto ov ozb uhd uv vbo vmbo"
  )
    .split(" ")
    .filter((word) => !word.endsWith("_")),
);

const plain = (word) =>
  word
    .replaceAll("ĳ", "ij")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

function playable(word, lang) {
  if (!/^[a-z]+$/.test(word) || word.length < MIN || word.length > MAX) return false;
  if (word.length === 2) return pairs[lang].split(" ").includes(word);
  return /[aeiouy]/.test(word) || /^(brr|pst|sst|psst|mmm)$/.test(word);
}

function parseAffixes(aff) {
  const rules = new Map();
  for (const line of aff.split("\n")) {
    const part = line.trim().split(/\s+/);
    if ((part[0] !== "SFX" && part[0] !== "PFX") || part.length < 5) continue;
    const [type, flag, strip, add, condition] = part;
    const [affix, more = ""] = add.split("/");
    if (!rules.has(flag)) rules.set(flag, []);
    rules.get(flag).push({
      suffix: type === "SFX",
      strip: strip === "0" ? "" : strip,
      affix: affix === "0" ? "" : affix,
      more: more.match(/../g) ?? [],
      match: new RegExp(type === "SFX" ? "(?:" + condition + ")$" : "^(?:" + condition + ")"),
    });
  }
  return rules;
}

// Words most people know. The opponent plays only these; you may play any word.
// See scripts/familiar-words.py for the Dutch list; English uses SCOWL's sizes.
const familiarList = path.join(__dirname, "../desktop/familiar-nl.txt");
const englishPairs = new Set("ah am an as at be by do go ha he hi if in is it me my no of oh on or so to up us we".split(" "));

// Returns word → whether it is a familiar one.
function dutch() {
  const dir = path.dirname(require.resolve("dictionary-nl"));
  const rules = parseAffixes(fs.readFileSync(path.join(dir, "index.aff"), "utf8"));
  const words = new Map();
  const familiar = new Set(fs.readFileSync(familiarList, "utf8").split(/\s+/));
  const add = (word) => {
    const value = plain(word);
    if (playable(value, "nl") && !abbreviations.has(value)) words.set(value, familiar.has(value));
  };
  const apply = (word, rule) => {
    if (!rule.match.test(word)) return;
    if (rule.suffix) {
      if (!word.endsWith(rule.strip)) return;
      return word.slice(0, word.length - rule.strip.length) + rule.affix;
    }
    if (!word.startsWith(rule.strip)) return;
    return rule.affix + word.slice(rule.strip.length);
  };
  for (const line of fs.readFileSync(path.join(dir, "index.dic"), "utf8").split("\n").slice(1)) {
    const [word, flagText = ""] = line.trim().split("/");
    // Skip names and abbreviations, which keep their capitals.
    if (!word || word !== word.toLowerCase()) continue;
    const flags = flagText.match(/../g) ?? [];
    // Misspellings, slurs, or only valid inside a compound. Words the source
    // merely keeps in lower case (months, feasts, peoples) are playable.
    if (flags.some((f) => ["Fw", "NS", "Cx", "Wn"].includes(f))) continue;
    add(word);
    for (const flag of flags)
      for (const rule of rules.get(flag) ?? []) {
        const derived = apply(word, rule);
        if (!derived || rule.more.includes("Cx")) continue;
        add(derived);
        for (const next of rule.more)
          for (const second of rules.get(next) ?? []) {
            const twice = apply(derived, second);
            if (twice) add(twice);
          }
      }
  }
  return words;
}

function english() {
  const dir = path.dirname(require.resolve("wordlist-english"));
  const words = new Map();
  for (const level of [10, 20, 35, 40, 50, 55, 60, 70])
    for (const region of ["english", "american", "british"]) {
      const file = path.join(dir, region + "-words-" + level + ".json");
      for (const word of JSON.parse(fs.readFileSync(file, "utf8")))
        if (playable(word, "en")) words.set(word, level <= 35 || words.get(word) || false);
    }
  for (const word of pairs.en.split(" ")) words.set(word, englishPairs.has(word));
  return words;
}

// Minimal acyclic word graph, one 32-bit word per edge:
// letter (5 bits) · ends a word · familiar word · last edge · child (24 bits).
function compile(words) {
  const root = { edges: new Map() };
  for (const [word, common] of words) {
    let node = root;
    let edge;
    for (const letter of word) {
      edge = node.edges.get(letter);
      if (!edge) node.edges.set(letter, (edge = { end: false, common: false, edges: new Map() }));
      node = edge;
    }
    edge.end = true;
    edge.common = common;
  }
  const seen = new Map();
  const output = [0];
  function emit(node) {
    if (!node.edges.size) return 0;
    const list = [...node.edges]
      .sort((a, b) => (a[0] < b[0] ? -1 : 1))
      .map(([letter, child]) => ({
        bits:
          (letter.charCodeAt(0) - 97) | (child.end ? 32 : 0) | (child.common ? 64 : 0),
        child: emit(child),
      }));
    const key = list.map((e) => e.bits + ":" + e.child).join(",");
    let at = seen.get(key);
    if (at === undefined) {
      at = output.length;
      seen.set(key, at);
      list.forEach((e, i) =>
        output.push((e.bits | (i === list.length - 1 ? 128 : 0) | (e.child << 8)) >>> 0),
      );
    }
    return at;
  }
  output[0] = emit(root);
  return Buffer.from(Uint32Array.from(output).buffer).toString("base64");
}

const out = path.join(__dirname, "../desktop/output");
const target = path.join(out, "words.json");
const newest = Math.max(
  fs.statSync(__filename).mtimeMs,
  fs.existsSync(familiarList) ? fs.statSync(familiarList).mtimeMs : 0,
);
if (!fs.existsSync(target) || fs.statSync(target).mtimeMs < newest) {
  fs.mkdirSync(out, { recursive: true });
  const lists = { nl: dutch(), en: english() };
  const data = {};
  for (const [lang, words] of Object.entries(lists)) {
    data[lang] = compile(words);
    console.log(lang + ": " + words.size + " words, " + data[lang].length + " bytes");
  }
  fs.writeFileSync(target, JSON.stringify(data));
}
module.exports = { compile, playable };
