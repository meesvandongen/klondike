"""Rebuild desktop/familiar-nl.txt: the Dutch words the opponent may play.

The dictionary holds every correctly spelled word, many of which few people
know. This keeps those that are common in everyday text, measured with
wordfreq (data CC BY-SA 4.0), plus short words chosen by hand, because counts
for two and three letters are swamped by abbreviations and English.

    pip install wordfreq==3.1.1
    node scripts/build-words.cjs && python3 scripts/familiar-words.py
"""
import base64
import json
import struct
from pathlib import Path

from wordfreq import zipf_frequency

ROOT = Path(__file__).resolve().parent.parent
# "huis" scores 5.7 on this scale, "lawine" 3.2 and "lues" 1.2.
CUT = 3.0

SHORT = """
af ah al as at au de do ei en er es ga ha he ho ik in is ja je me na nu of oh om op pa
tv ui uk uw we ze zo

aan aap aar aas aha als are ark arm bad bah bak bal ban bar bas bat bed bek bel
ben bes bet bib bid big bij bil bit bod boe bok bol bom bon bos bot box bui buk
bus cap cel cup dag dak dal dam dan das dat dek die dik dip dit doe dog dok dol
dom dot duo dus duw eed een eer eet ego eik eis elf elk els ene ere erf erg fan
fax fee fel fez fik fin fit fok fun gaf gal gap gas gat gek gel gen gif gij gil
gin god gok gul gum gun gut gym had hak hal ham hap heb hee hef heg hei hek hel
hem hen het hij hip hit hoe hof hoi hok hol hop hot hou hub huh hum hun hup hut
ijs ink ion jam jap jas jij jou juf juk jus kam kan kap kar kas kat kei kid kik
kip kit koe koi kok kom kon kop kou kun kus kut lab laf lag lak lam las lat lef
leg lei lek les let lid lig lik lip lof log lok lol los lot lui luk lul lus maf
mag mak mal mam man map mat mee men mep mes met mij mik min mis mix moe mok mol
mop mot mug mus nap nar nat nee nek nep net nis nog nok not nou nul nut och ode
oei oer oke oma ome ons oog ook oom oor opa oud pad pak pal pan pap par pas pee
pen pep per pet pik pil pin pip pis pit pol pom pop pot pro pub pup pur put rad
raf ram rap ras rat red ree rek rel rem ren rep reu rib rif rij rit roe rog rok
rol rot rug ruk rum run ruw sap sax ski sla sok som spa sta suf tab tak tal tam
tap tas tee tel tij tik til tin tip tja toe tof tol ton top tor tot tui typ uil
uit urn uur uwe vak val van vat vee vel ver vet via vin vip vis vol vos vul wad
wal was wat web wed wee weg wei wel wen wet wie wij wil win wip wis wit wok wol
won wou wow zag zak zal zat zee zeg zei zen zes zet zie zij zin zip zit zon zoo
zot zou zul zus
""".split()

# Counted often, but as names or English rather than as Dutch.
NOT_REALLY = set("inde have seal lank spam anno babs candy paco rico tout versa".split())


def dictionary(lang):
    data = json.loads((ROOT / "desktop/output/words.json").read_text())[lang]
    raw = base64.b64decode(data)
    edges = struct.unpack(f"<{len(raw) // 4}I", raw)

    def walk(node, prefix):
        while node:
            edge = edges[node]
            word = prefix + chr(97 + (edge & 31))
            if edge & 32:
                yield word
            yield from walk(edge >> 8, word)
            if edge & 128:
                return
            node += 1

    yield from walk(edges[0], "")


# Real Dutch words that English counts happen to dwarf.
DUTCH_TOO = set("""
basket beef board body boring border boss camps cast check claim claims client
clinic corner counter crack cross cult curve deal deck design director drop
drug dump event evident fair finish flow folk format freak frequent front
game games gave gender gift glad goal goals happy heat help hole host icon input
intensive items joint joke jump keen kick kids lands last late level lies light
limited list living lock long lord lover male mall match meet meeting memory
metal minute offer opponent order orders orthodox overall parking party pass
patient penalty pilots pitch plot pole polls pool pose present prints private
producers profit proper pumps quotes racist rail rank rape ratio record records
relief resident return review romance roof room rush safe sale sample save scene
scores secret service sets shift shot shots show shows single sleep smoking soft
song songs soul speaker special speed split spring stage stages stamp stars step
steps stick stock stream strike tackle tender tests topics tops touch track
trial trick tricks trip trust tube types unit view wake weed winning worst
""".split())


def well_known(word):
    if word in NOT_REALLY:
        return False
    dutch = zipf_frequency(word, "nl", "large")
    # Far commoner in English usually means it was counted from English text.
    english = zipf_frequency(word, "en", "large")
    return dutch >= CUT and (english - dutch < 0.8 or word in DUTCH_TOO)


short = set(SHORT)
familiar = sorted(
    word
    for word in dictionary("nl")
    if (word in short if len(word) < 4 else well_known(word))
)
(ROOT / "desktop/familiar-nl.txt").write_text("\n".join(familiar) + "\n")
print(len(familiar), "familiar words")
