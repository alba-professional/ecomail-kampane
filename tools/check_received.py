"""Zkontroluje HTML e-mailu: doručeného (prijaty.html) nebo sestaveného Ecomailem.

Použití: check_received.py <soubor.html>

Hlásí: buňky, kam Ecomail doplnil vlastní odsazení (10px 25px) místo našeho, sekce s bočním
odsazením, nevyplněné merge tagy, obrázky (šířka, soubor), oslovení a odkazy bez https.
Poslední řádek je VYSLEDEK: OK / VYSLEDEK: CHYBY.
"""
import html
import re
import sys
from collections import Counter

sys.stdout.reconfigure(encoding="utf-8")
h = open(sys.argv[1], encoding="utf-8-sig").read()
bad = 0


def context(pos: int) -> str:
    seg = h[pos:pos + 900]
    img = re.search(r'<img[^>]*src="([^"]+)"', seg)
    txt = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", seg))).strip()
    return ("OBRÁZEK " + img.group(1).split("/")[-1]) if img and seg.find("<img") < 300 else "TEXT " + txt[:60]


print("== výchozí odsazení Ecomailu 10px 25px (má být 0) ==")
# buňka prvku (word-wrap…) s dvouhodnotovým odsazením = doplnil Ecomail; vnitřek tlačítka se nepočítá
hits = [m.start() for m in re.finditer(r"word-wrap:\s*break-word;[^\"]{0,80}?padding:\s*10px 25px\s*[;\"']", h)]
for p in hits:
    print("  ", context(p))
print(f"   celkem: {len(hits)}")
bad += len(hits)

side = re.findall(r"direction:ltr;padding:\d+px [1-9]\d*px", h)
print(f"== sekce s bočním odsazením (má být 0): {len(side)} ==")
bad += len(side)

print("== odsazení buněk (počet) ==")
for k, v in Counter(re.findall(r"padding:\s*([^;\"]+)", h)).most_common(12):
    print(f"   {v:3d} x {k}")

tags = sorted(set(re.findall(r"\*\|[^*]{1,40}\|\*", h)))
print("== merge tagy, které zůstaly v textu ==")
print("  ", tags or "žádné", "(v šabloně stažené z Ecomailu je to v pořádku, v doručeném e-mailu ne)" if tags else "")

print("== obrázky ==")
for tag in re.findall(r"<img[^>]*>", h):
    src = re.search(r'src="([^"]+)"', tag)
    w = re.search(r'width="(\d+)"', tag)
    if src and not re.search(r"(open|track|pixel)", src.group(1)):
        note = "" if src.group(1).startswith("https://") else "  ← není https"
        print(f"   {src.group(1).split('/')[-1][:60]}  šířka={w.group(1) if w else '?'}{note}")

text = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h[h.find('<body'):])))
m = re.search(r"(Dobrý den|Vážen[ýáí])[^.!?]{0,40}", text)
print("== oslovení ==")
print("  ", repr(m.group(0)) if m else "nenalezeno")
if re.search(r", ,|,\s+,", text):
    print("   POZOR: prázdné místo po jménu (', ,') – použij podmíněný merge tag")
    bad += 1
print("== odkazy přes http (bez zabezpečení) ==")
http = Counter(re.findall(r'href="(http://[^/"]+)', h))
for k, v in http.items():
    print(f"   {v} x {k}")
print("VYSLEDEK:", "OK" if not bad else "CHYBY")
