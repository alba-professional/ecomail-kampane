"""Složka e-mailingu na disku: založení, nová kampaň, kontrola pořádku, archivace.

Použití (Windows: python -X utf8, jinde python3):
  projekt.py kde [<slozka>]                     vypíše (nebo zapíše) složku e-mailingu na tomto počítači
  projekt.py novy <slozka>                      založí složku e-mailingu ze šablony skillu (kde: určí uživatel)
  projekt.py kampan <slozka> "<název kampaně>" [--datum RRRR-MM-DD]
                                                založí složku kampaně (zadání, podklady, obrázky, záznam)
  projekt.py kontrola <slozka>                  zkontroluje strukturu a vypíše, co je kde špatně
  projekt.py archivuj <slozka> <kampaň>         přesune odeslanou kampaň do archiv/RRRR/
  projekt.py prehled <slozka>                   tabulka kampaní a jejich stavu (zapíše i PREHLED.md)

Nic nemaže. Co nikam nepatří, navrhne přesunout do _k_vyrazeni/ (smaže až uživatel).
"""
import argparse
import datetime as dt
import json
import re
import shutil
import sys
import unicodedata
from pathlib import Path

SKILL = Path(__file__).resolve().parents[1]
TEMPLATE = SKILL / "template"
ROOT_OK = {"STAV.md", "PREHLED.md", "nastaveni.json", "poznamky_pro_skill.md", "znacka", "sablona", "kampane",
           "archiv", "_k_vyrazeni", ".git", ".gitignore", ".claude", "AGENTS.md", "CLAUDE.md"}
CAMPAIGN_OK = {"zadani.md", "ZAZNAM.md", "podklady", "obrazky", "nahrat", "email.mjml", "email.html",
               "email.ecomail.json", "email.nahled.html", "nahled.png", "nahled_mobil.png", "prijaty.html", "pracovni"}
STAVY = ["zadání", "návrh", "schváleno", "v Ecomailu", "test odeslán", "odesláno"]
SECRET = re.compile(r"(?i)(api[_ -]?key|ECOMAIL_API_KEY)\s*[:=]\s*['\"]?[A-Za-z0-9]{24,}")


POINTER = Path.home() / ".ecomail-kampane.json"


def kde(root: Path | None) -> None:
    """Umístění složky e-mailingu si skill pamatuje v domovské složce uživatele (jen cesta, nic dalšího)."""
    if root is not None:
        if not (root / "nastaveni.json").exists():
            sys.exit(f"{root} není složka e-mailingu (chybí nastaveni.json).")
        POINTER.write_text(json.dumps({"slozka": str(root)}, ensure_ascii=False), encoding="utf-8")
    try:
        saved = Path(json.loads(POINTER.read_text(encoding="utf-8"))["slozka"])
    except (OSError, ValueError, KeyError):
        print("NEZNAMA – zeptej se uživatele, kde složku má nebo kde ji chce založit.")
        return
    print(saved if (saved / "nastaveni.json").exists() else f"NEZNAMA – zapamatovaná složka {saved} už neexistuje; zeptej se uživatele.")


def slug(text: str) -> str:
    t = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "_", t).strip("_")[:40]


def verze() -> str:
    f = SKILL / "VERZE"
    return f.read_text(encoding="utf-8").strip() if f.exists() else "?"


def novy(root: Path) -> None:
    root.mkdir(parents=True, exist_ok=True)
    for item in TEMPLATE.iterdir():
        target = root / item.name
        if target.exists():
            print(f"ponecháno (už existuje): {item.name}")
            continue
        if item.is_dir():
            shutil.copytree(item, target)
        else:
            shutil.copy2(item, target)
        print(f"vytvořeno: {item.name}")
    for d in ("kampane", "archiv", "znacka"):
        (root / d).mkdir(exist_ok=True)
    stav = root / "STAV.md"
    stav.write_text(stav.read_text(encoding="utf-8").replace("{{VERZE}}", verze()).replace("{{DATUM}}", dt.date.today().isoformat()), encoding="utf-8")
    kde(root)
    print(f"\nHotovo: {root}\nDál: vyplň nastaveni.json a znacka/ZNACKA.md, uprav sablona/master.mjml do značky (SKILL.md → Fáze 0).")


def stav_kampane(folder: Path) -> dict:
    info = {"slozka": folder.name, "stav": "?", "predmet": "", "sablona": "", "kampan": ""}
    z = folder / "ZAZNAM.md"
    if z.exists():
        text = z.read_text(encoding="utf-8")
        for key, label in (("stav", "Stav"), ("predmet", "Předmět"), ("sablona", "Šablona v Ecomailu"), ("kampan", "Kampaň v Ecomailu")):
            m = re.search(rf"^\|\s*{re.escape(label)}\s*\|\s*(.*?)\s*\|\s*$", text, re.M)
            if m:
                info[key] = m.group(1)
    return info


def kampan(root: Path, nazev: str, datum: str | None) -> None:
    datum = datum or dt.date.today().isoformat()
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", datum):
        sys.exit("Datum piš jako RRRR-MM-DD.")
    name = f"{datum}_{slug(nazev)}"
    folder = root / "kampane" / name
    if folder.exists():
        sys.exit(f"Kampaň už existuje: {folder}")
    for d in ("podklady", "obrazky"):
        (folder / d).mkdir(parents=True)
    rep = {"{{NAZEV}}": nazev, "{{SLOZKA}}": name, "{{DATUM}}": datum, "{{PREDPONA}}": name + "_"}
    for src, dst in (("zadani.sablona.md", "zadani.md"), ("ZAZNAM.sablona.md", "ZAZNAM.md")):
        text = (root / "sablona" / src).read_text(encoding="utf-8")
        for a, b in rep.items():
            text = text.replace(a, b)
        (folder / dst).write_text(text, encoding="utf-8")
    master = root / "sablona" / "master.mjml"
    if master.exists():
        shutil.copy2(master, folder / "email.mjml")
    elif (root / "sablona" / "master.ecomail.json").exists():   # firma převzala vlastní hotovou šablonu
        shutil.copy2(root / "sablona" / "master.ecomail.json", folder / "email.ecomail.json")
    for img in (root / "sablona" / "obrazky").glob("*"):   # loga + zástupné obrázky, ať jde náhled hned
        shutil.copy2(img, folder / "obrazky" / img.name)
    print(f"Založeno: {folder}\nPředpona obrázků v Ecomailu: {name}_\nDál: vyplň s uživatelem zadani.md (SKILL.md → Fáze 1).")


def kontrola(root: Path) -> int:
    problems: list[str] = []
    if not (root / "nastaveni.json").exists():
        sys.exit(f"{root} není složka e-mailingu (chybí nastaveni.json). Založ ji: projekt.py novy <slozka>")
    try:
        cfg = json.loads((root / "nastaveni.json").read_text(encoding="utf-8"))
        for key in ("ucet", "adresa_obrazku", "odesilatel_email", "testovaci_adresy"):
            if not cfg.get(key):
                problems.append(f"nastaveni.json: nevyplněno „{key}“")
    except json.JSONDecodeError as e:
        problems.append(f"nastaveni.json nejde přečíst: {e}")
    for item in root.iterdir():
        if item.name not in ROOT_OK:
            problems.append(f"v kořeni je navíc „{item.name}“ → patří do kampaně, do znacka/ nebo do _k_vyrazeni/")
    for item in sorted((root / "kampane").iterdir()) if (root / "kampane").exists() else []:
        if not item.is_dir():
            problems.append(f"kampane/{item.name}: v kampane/ mají být jen složky kampaní")
            continue
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}_[a-z0-9_]+", item.name):
            problems.append(f"kampane/{item.name}: název má být RRRR-MM-DD_nazev_bez_diakritiky")
        if not (item / "email.mjml").exists() and not (item / "email.ecomail.json").exists():
            problems.append(f"kampane/{item.name}: chybí zdroj e-mailu (email.mjml, nebo email.ecomail.json u převzaté šablony)")
        for need in ("zadani.md", "ZAZNAM.md"):
            if not (item / need).exists():
                problems.append(f"kampane/{item.name}: chybí {need}")
        for f in item.iterdir():
            if f.name not in CAMPAIGN_OK:
                problems.append(f"kampane/{item.name}/{f.name}: nepatří sem → podklady/ (vstupy) nebo pracovni/ (mezivýsledky)")
        info = stav_kampane(item)
        if info["stav"] not in STAVY:
            problems.append(f"kampane/{item.name}/ZAZNAM.md: stav „{info['stav']}“ není z: {', '.join(STAVY)}")
        if info["stav"] in STAVY[2:] and not (item / "nahled.png").exists():
            problems.append(f"kampane/{item.name}: schválený e-mail nemá uložený vzhled (nahled.png)")
        if info["stav"] == "odesláno":
            problems.append(f"kampane/{item.name}: je odesláno → archivuj (projekt.py archivuj)")
        mj = item / "email.mjml"
        if mj.exists():
            text = re.sub(r"<!--.*?-->", "", mj.read_text(encoding="utf-8-sig"), flags=re.S)
            if re.search(r'(?<![-\w])padding="0"', text):
                problems.append(f"kampane/{item.name}/email.mjml: padding=\"0\" → piš čtyři hodnoty v px")
            if "*|UNSUB|*" not in text:
                problems.append(f"kampane/{item.name}/email.mjml: chybí odkaz na odhlášení *|UNSUB|*")
            if "example.cz" in text or "Název firmy" in text:
                problems.append(f"kampane/{item.name}/email.mjml: zůstaly zástupné údaje ze vzoru (example.cz, Název firmy)")
    for f in root.rglob("*"):
        if f.is_file() and f.suffix.lower() in {".md", ".json", ".mjml", ".txt", ".env", ".ps1", ".py", ".mjs"} and "node_modules" not in f.parts:
            try:
                if SECRET.search(f.read_text(encoding="utf-8", errors="ignore")):
                    problems.append(f"{f.relative_to(root)}: vypadá to na API klíč v souboru → smaž ho odtud, klíč patří jen do proměnné prostředí")
            except OSError:
                pass
    if problems:
        print(f"Nalezeno {len(problems)} věcí k nápravě:")
        for p in problems:
            print(" -", p)
    else:
        print("Pořádek: struktura sedí, nic nepřebývá.")
    return 1 if problems else 0


def archivuj(root: Path, name: str) -> None:
    src = root / "kampane" / name
    if not src.is_dir():
        sys.exit(f"Kampaň nenalezena: {src}")
    info = stav_kampane(src)
    if info["stav"] != "odesláno":
        sys.exit(f"Kampaň má stav „{info['stav']}“. Archivuje se až odeslaná (zapiš stav do ZAZNAM.md).")
    dst = root / "archiv" / name[:4] / name
    dst.parent.mkdir(parents=True, exist_ok=True)
    for junk in ("nahrat", "pracovni"):
        if (src / junk).exists():
            target = root / "_k_vyrazeni" / f"{name}_{junk}"
            target.parent.mkdir(exist_ok=True)
            shutil.move(str(src / junk), str(target))
    shutil.move(str(src), str(dst))
    print(f"Archivováno: {dst}")
    prehled(root)


def prehled(root: Path) -> None:
    rows = []
    for base, kde in ((root / "kampane", "rozpracováno"), (root / "archiv", "archiv")):
        if not base.exists():
            continue
        folders = [p for p in base.rglob("ZAZNAM.md")]
        for z in sorted(folders, reverse=True):
            i = stav_kampane(z.parent)
            rows.append(f"| {i['slozka']} | {i['stav']} | {i['predmet']} | {i['sablona']} | {i['kampan']} | {kde} |")
    text = "# Přehled kampaní\n\nGeneruje `projekt.py prehled` – neupravovat ručně.\n\n| Kampaň | Stav | Předmět | Šablona | Kampaň v Ecomailu | Kde |\n|---|---|---|---|---|---|\n" + "\n".join(rows) + "\n"
    (root / "PREHLED.md").write_text(text, encoding="utf-8")
    print(text)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    for c in ("novy", "kontrola", "prehled"):
        sub.add_parser(c).add_argument("slozka", type=Path)
    sub.add_parser("kde").add_argument("slozka", type=Path, nargs="?")
    k = sub.add_parser("kampan")
    k.add_argument("slozka", type=Path)
    k.add_argument("nazev")
    k.add_argument("--datum")
    a = sub.add_parser("archivuj")
    a.add_argument("slozka", type=Path)
    a.add_argument("kampan")
    args = ap.parse_args()
    if args.cmd == "kde":
        kde(args.slozka.resolve() if args.slozka else None)
        return
    root = args.slozka.resolve()
    if args.cmd == "novy":
        novy(root)
    elif args.cmd == "kampan":
        kampan(root, args.nazev, args.datum)
    elif args.cmd == "kontrola":
        sys.exit(kontrola(root))
    elif args.cmd == "archivuj":
        archivuj(root, args.kampan)
    else:
        prehled(root)


if __name__ == "__main__":
    main()
