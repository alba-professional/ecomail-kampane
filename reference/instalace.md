# Příprava počítače a účtu (Fáze 0)

Příkazy jsou pro Windows (PowerShell). Na macOS/Linuxu piš `python3` místo `python -X utf8`.
`SKILL_DIR` vždy nahraď skutečnou cestou ke složce skillu.

## 1. Nástroje
Kontrolu i doinstalování dělá `tools/priprava.ps1` (Windows) nebo `tools/priprava.sh` (macOS, Linux). Bez přepínače
jen vypíše stav; s `-Instalovat` / `--instalovat` doplní, co chybí. **Instaluj až po souhlasu uživatele.**

| Co | K čemu | Ručně, když automatika nejde |
|---|---|---|
| Python ≥ 3.10 | obrázky, složky, kontroly | python.org, `winget install Python.Python.3.12` |
| Pillow | obrázky | `python -m pip install --user pillow` |
| Node.js ≥ 20 | sestavení e-mailu, API, prohlížeč | nodejs.org, `winget install OpenJS.NodeJS.LTS` |
| MJML, playwright-core | sestavení e-mailu; ovládání prohlížeče | `npm install` ve složce `SKILL_DIR/tools` |
| Edge nebo Chrome | náhledy a nahrávání obrázků | Edge je součást Windows; nic se nestahuje |
| Klasický Outlook | volitelně: čtení doručeného testu | – |

Vše je zdarma i pro firmy (Python PSF, Pillow MIT-CMU, Node MIT, MJML MIT, playwright-core Apache 2.0).
Nic dalšího neinstaluj bez ověření licence a souhlasu uživatele. Po instalaci Pythonu nebo Node.js je potřeba
Claude zavřít a otevřít (`PRIPRAVA: RESTART`). Po každé aktualizaci skillu spusť kontrolu znovu.

Skill se instaluje stažením ZIP z GitHubu nebo `git clone`; nástroj `gh` není potřeba.

## 2. API klíč
Postup je v `SKILL.md` → „API klíč: jeden úkon pro uživatele“. Shrnutí:
- Windows: v terminálu uživatele spusť (nebo mu dej jediný řádek)
  `powershell -NoProfile -ExecutionPolicy Bypass -File "SKILL_DIR\tools\nastav_klic.ps1"` – uživatel vloží klíč
  a stiskne Enter. Skript funguje ve Windows PowerShellu 5.1 i v PowerShellu 7, klíč nezobrazí a ověří ho.
- macOS/Linux: dej uživateli jediný řádek do jeho terminálu:
  `read -s -p "Klíč: " K && echo "export ECOMAIL_API_KEY=$K" >> ~/.zshrc && unset K` (bash: `~/.bashrc`) a požádej
  o nové okno terminálu.
- Klíč je v Ecomailu v **Nastavení účtu → Integrace → Pro vývojáře** a dává plný přístup k účtu.
- Nikdy uživateli nevysvětluj proměnné prostředí, registry ani verze PowerShellu. Nikdy klíč nechtěj do chatu.
- `ecomail_push.mjs` čte klíč na Windows přímo z nastavení uživatele, takže po uložení funguje hned.

## 3. Složka e-mailingu
**Kde složka bude, určuje uživatel – vždy se zeptej a počkej na odpověď.**
- Má-li jeho pracovní složka vlastní pravidla (`AGENTS.md`, `CLAUDE.md`: „projekty jen ve složce X“, pojmenování
  `RRRR-MM-DD_nazev`), navrhni umístění podle nich a řekni, že se jimi řídíš. Vnitřní struktura složky
  e-mailingu (STAV.md, kampane/, archiv/) zůstává podle skillu; vyžadují-li místní pravidla v projektu další
  soubor (např. `AGENTS.md`), přidej ho a odkaž v něm na `STAV.md`.
- Jinak nabídni konkrétní cesty: Dokumenty (pracuje sám), sdílený disk nebo synchronizovaná složka (víc lidí).
- `python -X utf8 SKILL_DIR\tools\projekt.py novy "<cesta>"`. Umístění si skill zapamatuje (`projekt.py kde`).
- Cesty drž krátké (Windows má bez dlouhých cest limit 260 znaků).

## 4. `nastaveni.json`
- `ucet`: začátek adresy aplikace (`https://<ucet>.ecomailapp.cz`). Zeptej se uživatele; obecná přihlašovací
  stránka `www.ecomailapp.cz` nemusí fungovat, vždy používej adresu účtu.
- `adresa_obrazku`: `ecomail_push.mjs templates`, pak `get <id> soubor.html` u některé starší šablony a najdi
  adresu obrázku (`https://storage.googleapis.com/…/`) – část po poslední lomítko.
- `odesilatel_*`: od uživatele; doména musí být v Ecomailu ověřená. `lists` ukáže, co je u seznamů nastaveno –
  je-li tam stará firma nebo adresa, **řekni to uživateli, sám to neměň**.
- `testovaci_seznam`: seznam určený ke zkouškám. Když žádný není, požádej uživatele, ať ho v Ecomailu založí
  s vlastní adresou. Koncepty nikdy nezakládej na ostrém seznamu.
- `testovaci_adresy`: komu smíš posílat testy bez dalšího ptaní.
- `pomocna_sablona`: viz bod 5.

## 5. Prohlížeč skillu a pomocná šablona
API Ecomailu neumí nahrát soubor a neřekne, jestli šablonu otevře editor. Obojí dělá `ecomail_prohlizec.mjs`:
ovládá Edge (nebo Chrome; s `--prohlizec chromium` Chromium od Playwrightu, je-li nainstalované) ve vlastním
profilu, odděleném od běžného prohlížeče uživatele.
1. `node SKILL_DIR\tools\ecomail_prohlizec.mjs prihlasit --ucet <ucet>` spusť na pozadí a požádej uživatele,
   ať se v okně, které se otevřelo, přihlásí do Ecomailu. Skript čeká 5 minut (`--cekat <sekundy>`) a skončí
   `VYSLEDEK: OK`. Přihlášení zůstává uložené; až vyprší, nástroje vrátí `VYSLEDEK: PRIHLASENI` a postup zopakuješ.
2. `node SKILL_DIR\tools\ecomail_push.mjs template SKILL_DIR\tools\pomocna_sablona.json` → id zapiš do
   `nastaveni.json` jako `pomocna_sablona`. Přes ni se otevírá správce souborů; nikdy se neukládá.
3. Proč ne jiný prohlížeč: editor Ecomailu běží v rámu z jiné domény. Rozšíření Claude in Chrome do něj nevidí
   a okno Windows pro výběr souboru neovládne; vestavěný prohlížeč aplikace se do Ecomailu nemusí přihlásit.
   Nezkoušej je, použij nástroj.

## 6. Značka a hlavní šablona
- **Firma už newslettery posílá:** převezmi její vzhled. Najdi poslední šablonu (soubor JSON u uživatele, nebo
  `ecomail_push.mjs templates`), převeď `prevod.mjs` (viz `sablona.md` → Převod hotové šablony) a ulož jako
  `sablona/master.ecomail.json`. Do `znacka/ZNACKA.md` zapiš, co z ní plyne. Chyby, které v ní najdeš (stará
  adresa v patičce, překlepy), řekni uživateli; opravuj jen se souhlasem.
- **Firma začíná:** s uživatelem vyplň `znacka/ZNACKA.md`; zkontroluj kontrast bílého textu na hlavní barvě
  (aspoň 4,5:1); v `sablona/master.mjml` nahraď `#1D4F7C` barvou značky, vyplň patičku a odkazy; loga:
  `obrazky.py logo znacka\logo.png sablona\obrazky\logo.png --sirka 200 --pozadi FFFFFF`.
- Zkušební kampaň proveď celou až po test. Co se naučíš, zapiš do `STAV.md`.

## Aktualizace skillu
Stáhni novou verzi z GitHubu (README), přepiš složku skillu a spusť kontrolu počítače s `-Instalovat`
(doplní knihovny). Složky e-mailingu se aktualizace netýká.
