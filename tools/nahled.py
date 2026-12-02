"""Uloží vzhled e-mailu jako obrázek (PNG) – záznam toho, co bylo schváleno.

Použití: nahled.py <email.html> [<cil.png>] [--mobil]

Použije Edge nebo Chrome nainstalovaný v počítači (bezhlavý režim), nic nestahuje.
Výchozí cíl: nahled.png (s --mobil nahled_mobil.png) vedle HTML.
"""
import argparse
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

CANDIDATES = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
]


def browser() -> str:
    for c in CANDIDATES:
        if os.path.exists(c):
            return c
    for name in ("msedge", "google-chrome", "chromium", "chromium-browser", "chrome"):
        found = shutil.which(name)
        if found:
            return found
    sys.exit("Nenašel jsem Edge ani Chrome. Vzhled ulož snímkem z prohlížeče, který máš k dispozici.")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("html", type=Path)
    ap.add_argument("cil", type=Path, nargs="?")
    ap.add_argument("--mobil", action="store_true")
    ap.add_argument("--vyska", type=int, default=0, help="výška snímku v px (výchozí: odhad podle délky e-mailu)")
    a = ap.parse_args()
    html = a.html.resolve()
    out = (a.cil or html.with_name("nahled_mobil.png" if a.mobil else "nahled.png")).resolve()
    width = 390 if a.mobil else 700
    height = a.vyska or (5200 if a.mobil else 3600)
    with tempfile.TemporaryDirectory() as profile:
        cmd = [browser(), "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--user-data-dir={profile}",
               f"--window-size={width},{height}", f"--screenshot={out}", html.as_uri()]
        subprocess.run(cmd, check=False, timeout=90, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if not out.exists():
        sys.exit("Snímek se nepodařilo uložit.")
    try:  # ořízni prázdné místo pod e-mailem
        from PIL import Image, ImageChops
        im = Image.open(out).convert("RGB")
        bg = Image.new("RGB", im.size, im.getpixel((2, im.height - 2)))
        box = ImageChops.difference(im, bg).getbbox()
        if box:
            im.crop((0, 0, im.width, min(im.height, box[3] + 24))).save(out)
            im = Image.open(out)
        print(f"{out.name}: {im.width}x{im.height}")
    except ImportError:
        print(out.name)


if __name__ == "__main__":
    main()
