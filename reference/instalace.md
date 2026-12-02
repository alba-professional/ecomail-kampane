# Příprava počítače a účtu (Fáze 0)

Příkazy jsou pro Windows (PowerShell). Na macOS/Linuxu piš `python3` místo `python -X utf8`.

## 1. Nástroje
| Co | Kontrola | Když chybí |
|---|---|---|
| Python ≥ 3.10 | `python --version` | python.org nebo `winget install Python.Python.3.12` |
| Pillow | `python -c "import PIL; print(PIL.__version__)"` | `python -m pip install pillow` |
| Node.js ≥ 20 | `node --version` | nodejs.org nebo `winget install OpenJS.NodeJS.LTS` |
| MJML (místně) | – | `npm install` ve složce `SKILL_DIR/tools` (jednou, a po každé aktualizaci skillu) |
| Edge nebo Chrome | bývá v systému | potřebuje ho jen `nahled.py` |

Všechno je zdarma i pro firmy (Python PSF, Pillow MIT-CMU, Node MIT, MJML MIT). Než nainstaluješ cokoli
dalšího, ověř licenci pro firemní použití a zeptej se uživatele.

## 2. API klíč
Klíč je v Ecomailu v **Nastavení účtu → Integrace → Pro vývojáře**. Dává plný přístup k účtu.
Uživatel si ho nastaví sám – ty ho nesmíš vidět ani zapisovat:

```powershell
[Environment]::SetEnvironmentVariable('ECOMAIL_API_KEY', (Read-Host 'API klic' -AsSecureString | ConvertFrom-SecureString -AsPlainText), 'User')
```

(Windows PowerShell 5.1 nemá `-AsPlainText`; tam ať uživatel otevře „Upravit proměnné prostředí pro váš účet“
a přidá proměnnou `ECOMAIL_API_KEY` ručně.) Na macOS/Linuxu `export ECOMAIL_API_KEY=…` v profilu shellu.
Ověření bez vypsání klíče: `node SKILL_DIR/tools/ecomail_push.mjs lists` vypíše seznamy.

## 3. Složka e-mailingu
```powershell
python -X utf8 SKILL_DIR\tools\projekt.py novy "C:\cesta\emailing"
```
Zeptej se, kde ji uživatel chce (firemní disk, synchronizovaná složka – ano; složka s jinými projekty – ne).
Cesty drž krátké (Windows má bez dlouhých cest limit 260 znaků).

## 4. `nastaveni.json`
- `ucet`: začátek adresy aplikace (`https://<ucet>.ecomailapp.cz`). Zeptej se uživatele.
- `adresa_obrazku`: v Ecomailu otevři libovolnou starší šablonu, najdi adresu obrázku
  (`ecomail_push.mjs get <id> soubor.html` a hledej `https://storage.googleapis.com/…/`) – část po poslední lomítko.
- `odesilatel_*`: z výpisu `lists` nebo od uživatele; doména musí být v Ecomailu ověřená.
- `testovaci_seznam`: seznam určený ke zkouškám. Když žádný není, požádej uživatele, ať ho v Ecomailu založí
  (s vlastní adresou). Koncepty nikdy nezakládej na ostrém seznamu.
- `testovaci_adresy`: komu smíš posílat testy bez dalšího ptaní. Kohokoli dalšího jen na výslovný pokyn.

## 5. Značka a hlavní šablona
1. S uživatelem vyplň `znacka/ZNACKA.md`. Má-li firma logomanuál, vytěž ho.
2. Zkontroluj kontrast bílého textu na hlavní barvě (aspoň 4,5:1). Nevyjde-li, použij pro bloky a tlačítka
   tmavší odstín a hlavní barvu nech pro linky a drobné prvky.
3. V `sablona/master.mjml` nahraď `#1D4F7C` barvou značky, vyplň patičku, claim, odkazy; loga připrav:
   `obrazky.py logo znacka\logo.png sablona\obrazky\logo.png --sirka 200 --pozadi FFFFFF` a bílé logo do patičky
   s `--pozadi <barva patičky>` jako `logo_paticka.png`.
4. Podívej se na 1–2 poslední kampaně firmy (`ecomail_push.mjs templates`, `get`) – co v nich je povinné
   (oslovení, patička, sociální sítě), to převezmi. Chyby, které v nich najdeš, řekni uživateli; neopravuj je.
5. Zkušební kampaň „vzor“ proveď celou až po test. Co se při ní naučíš, zapiš do `STAV.md`.

## 6. Prohlížeč pro nahrávání obrázků
API Ecomailu neumí nahrát soubor. Potřebuješ prohlížeč, který ovládáš a ve kterém je uživatel přihlášený
do Ecomailu (rozšíření Claude in Chrome, Playwright nebo vestavěný prohlížeč). Požádej uživatele o jednorázové
přihlášení. Postup nahrání: `ecomail.md` → Obrázky.

## Aktualizace skillu
Stáhni novou verzi z GitHubu (README), přepiš složku skillu a spusť znovu `npm install` v `tools/`.
Složky e-mailingu se aktualizace netýká – data zůstávají, `sablona/master.mjml` je už vaše.
