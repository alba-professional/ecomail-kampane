"""Obrázky do e-mailu: čisté v Outlooku, ostré na telefonu.

Použití (Windows: python -X utf8, jinde python3):
  obrazky.py dlazdice <zdroj> <cil.jpg> [--sirka 536] [--vyska 536] [--pozadi F3F4F5] [--okraj 0.11]
      Produkt (ideálně výřez s průhledným pozadím) na světlé dlaždici s jemným stínem.
  obrazky.py hero <zdroj> <cil.jpg> [--sirka 1200] [--vyska 760] [--barva 1D4F7C]
      Produkt na přechodu v barvě značky. Horní hrana má přesně --barva, takže navazuje na blok nad ním.
  obrazky.py foto <zdroj> <cil.jpg> [--sirka 1200] [--vyska 0]
      Běžná fotografie: zmenšení (a ořez na střed, je-li zadaná výška).
  obrazky.py logo <zdroj> <cil.png> [--sirka 200] [--pozadi FFFFFF]
      Logo slité s barvou bloku, ve kterém bude.
  obrazky.py zastupne <slozka>
      Šedé zástupné obrázky pro vzorovou šablonu (logo, hero, produkt_1–4, tema).

Pravidla (ověřeno v klasickém Outlooku):
- Žádná průhlednost a žádná paleta 256 barev: Outlook je kreslí zubatě a s pruhy. Každý obrázek
  se slije s barvou bloku, ve kterém bude, a uloží v plných barvách.
- Dvojnásobek zobrazené velikosti (šířka 248 px v e-mailu = soubor 496–536 px).
- Fotky JPG kvalita 90 bez podvzorkování barev, loga PNG 24 bitů.
Zdrojové soubory se nikdy nemění.
"""
import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter


def rgb(h: str):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def vyrez(src: Path) -> Image.Image:
    im = Image.open(src).convert("RGBA")
    box = im.getbbox()
    return im.crop(box) if box else im


def prechod(w, h, top, bottom) -> Image.Image:
    col = Image.new("RGB", (1, h))
    for y in range(h):
        t = y / max(1, h - 1)
        col.putpixel((0, y), tuple(round(a + (b - a) * t) for a, b in zip(top, bottom)))
    return col.resize((w, h))


def zare(canvas, cx, cy, rx, ry, colour, strength) -> None:
    layer = Image.new("L", canvas.size, 0)
    ImageDraw.Draw(layer).ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=strength)
    layer = layer.filter(ImageFilter.GaussianBlur(max(rx, ry) // 2))
    canvas.paste(Image.new("RGB", canvas.size, colour), (0, 0), layer)


def poloz(canvas, product, box, stin=110) -> None:
    """Vejde produkt do rámce (x0, y0, x1, y1), dole na střed, se stínem na podlaze."""
    x0, y0, x1, y1 = box
    im = product.copy()
    im.thumbnail((x1 - x0, y1 - y0), Image.LANCZOS)
    x = x0 + (x1 - x0 - im.width) // 2
    y = y1 - im.height
    sh = Image.new("L", canvas.size, 0)
    ry = max(6, im.width // 22)
    ImageDraw.Draw(sh).ellipse((x + im.width * 0.04, y1 - ry, x + im.width * 0.96, y1 + ry), fill=stin)
    sh = sh.filter(ImageFilter.GaussianBlur(ry * 0.9))
    canvas.paste(Image.new("RGB", canvas.size, (20, 30, 40)), (0, 0), sh)
    canvas.paste(im, (x, y), im)


def dlazdice(src, w, h, bg, okraj) -> Image.Image:
    canvas = Image.new("RGB", (w, h), bg)
    zare(canvas, w // 2, int(h * 0.45), int(w * 0.42), int(h * 0.40), (255, 255, 255), 170)
    poloz(canvas, vyrez(src), (int(w * okraj), int(h * okraj), int(w * (1 - okraj)), int(h * (1 - okraj * 1.15))))
    return canvas


def hero(src, w, h, barva) -> Image.Image:
    tmava = tuple(round(c * 0.69) for c in barva)
    svetla = tuple(min(255, round(c + (255 - c) * 0.35)) for c in barva)
    canvas = prechod(w, h, barva, tmava)
    zare(canvas, w // 2, int(h * 0.55), int(w * 0.40), int(h * 0.42), svetla, 120)
    poloz(canvas, vyrez(src), (int(w * 0.07), int(h * 0.04), int(w * 0.93), int(h * 0.90)), stin=170)
    return canvas


def foto(src, w, h) -> Image.Image:
    im = Image.open(src).convert("RGB")
    if h:
        scale = max(w / im.width, h / im.height)
        im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
        x, y = (im.width - w) // 2, (im.height - h) // 2
        return im.crop((x, y, x + w, y + h))
    im.thumbnail((w, 10 * w), Image.LANCZOS)
    return im


def logo(src, w, bg) -> Image.Image:
    im = vyrez(src)
    im.thumbnail((w, w * 2), Image.LANCZOS)
    canvas = Image.new("RGB", im.size, bg)
    canvas.paste(im, (0, 0), im)
    return canvas


def zastupny(w, h, bg, text) -> Image.Image:
    im = Image.new("RGB", (w, h), bg)
    d = ImageDraw.Draw(im)
    d.rectangle((6, 6, w - 7, h - 7), outline=tuple(max(0, c - 40) for c in bg), width=2)
    dark = sum(bg) < 380
    ink = tuple(min(255, c + 110) for c in bg) if dark else tuple(max(0, c - 110) for c in bg)
    d.text((w // 2, h // 2), text, fill=ink, anchor="mm", font_size=max(12, min(h // 9, w // (len(text) + 4) * 2)))
    return im


def uloz(im: Image.Image, cil: Path) -> None:
    cil.parent.mkdir(parents=True, exist_ok=True)
    if cil.suffix.lower() in (".jpg", ".jpeg"):
        im.save(cil, quality=90, subsampling=0, optimize=True, progressive=False)
    elif cil.suffix.lower() == ".png":
        im.convert("RGB").save(cil, optimize=True)
    else:
        raise SystemExit("Cíl musí být .jpg (fotky) nebo .png (loga).")
    print(f"{cil.name}: {im.width}x{im.height}, {max(1, cil.stat().st_size // 1024)} kB")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("dlazdice", "hero", "foto", "logo"):
        s = sub.add_parser(name)
        s.add_argument("zdroj", type=Path)
        s.add_argument("cil", type=Path)
        s.add_argument("--sirka", type=int, default={"dlazdice": 536, "hero": 1200, "foto": 1200, "logo": 200}[name])
        if name in ("dlazdice", "hero", "foto"):
            s.add_argument("--vyska", type=int, default={"dlazdice": 536, "hero": 760, "foto": 0}[name])
        if name in ("dlazdice", "logo"):
            s.add_argument("--pozadi", default="F3F4F5" if name == "dlazdice" else "FFFFFF")
        if name == "dlazdice":
            s.add_argument("--okraj", type=float, default=0.11)
        if name == "hero":
            s.add_argument("--barva", default="1D4F7C")
    z = sub.add_parser("zastupne")
    z.add_argument("slozka", type=Path)
    a = ap.parse_args()

    if a.cmd == "dlazdice":
        uloz(dlazdice(a.zdroj, a.sirka, a.vyska, rgb(a.pozadi), a.okraj), a.cil)
    elif a.cmd == "hero":
        uloz(hero(a.zdroj, a.sirka, a.vyska, rgb(a.barva)), a.cil)
    elif a.cmd == "foto":
        uloz(foto(a.zdroj, a.sirka, a.vyska), a.cil)
    elif a.cmd == "logo":
        uloz(logo(a.zdroj, a.sirka, rgb(a.pozadi)), a.cil)
    else:
        grey = (226, 229, 232)
        uloz(zastupny(200, 120, (255, 255, 255), "LOGO"), a.slozka / "logo.png")
        uloz(zastupny(144, 90, (29, 79, 124), "LOGO"), a.slozka / "logo_paticka.png")
        uloz(zastupny(1200, 760, (29, 79, 124), "UVODNI FOTOGRAFIE 600 x 380"), a.slozka / "hero.jpg")
        for i in range(1, 5):
            uloz(zastupny(536, 536, grey, f"PRODUKT {i}"), a.slozka / f"produkt_{i}.jpg")
        uloz(zastupny(1120, 560, grey, "HLAVNI TEMA 520 x 260"), a.slozka / "tema.jpg")


if __name__ == "__main__":
    main()
