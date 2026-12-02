# Ecomail: API, obrázky, merge tagy, pasti

Ověřeno na živém účtu v prosinci 2026. Ecomail se mění – když něco nesedí, podívej se do dokumentace
(<https://docs.ecomail.cz>, <https://support.ecomail.cz>) a zapiš rozdíl do `poznamky_pro_skill.md`.

## API v2
- Základ `https://api2.ecomailapp.cz/`, hlavička `key: <API klíč>`, limit 1000 dotazů za minutu.
- Nástroj `tools/ecomail_push.mjs` pokrývá vše, co skill potřebuje. Přímé volání API jen pro čtení.

| Co | Volání | Poznámka |
|---|---|---|
| Seznamy | `GET /lists` | id, název, výchozí odesílatel |
| Šablony | `GET /templates?page=N` | stránkováno po 50, bez HTML |
| Jedna šablona | `GET /templates/{id}` | včetně HTML sestaveného Ecomailem |
| Nová šablona | `POST /templates` | `name` + **`mjml`** (strom JSON, kořen `mj-body`) → jde upravovat v drag & drop editoru; s `html` by šla jen jako kód |
| Koncept kampaně | `POST /campaigns` | `title`, `subject`, `recepient_lists` (ano, s překlepem) |
| Úprava konceptu | `PUT /campaigns/{id}` | `template_id` **zkopíruje** šablonu do vlastní šablony kampaně; `from_name`, `from_email`, `reply_to`, `preheader` |
| Test | `POST /campaigns/{id}/send-test` | 1–5 adres, volitelně `merge` (hodnoty merge tagů); jen koncepty; asi 50 testů denně |
| Odeslání | `POST /campaigns/{id}/send` | **nikdy nevolat** – nevratné |

Chování, které překvapí:
- Test bez odesílatele a předmětu vrátí HTTP 422 → nejdřív `sender`.
- `template_id` kopíruje: po úpravě šablony musíš koncept znovu přepojit (`retemplate`). Šablonu neupravuj
  přes `PUT /templates` (bere jen `html` a šablona přestane být upravitelná v editoru) – vytvoř novou.
- Staré zkušební šablony nemaž; na konci řekni uživateli, které může smazat (názvy začínej srozumitelně,
  např. „2026-12-05 Vánoční nabídka v2“).
- Editor šablony: `https://<ucet>.ecomailapp.cz/templates/<id>/editor-new`.

## Obrázky
API soubor nahrát neumí. Obrázky musí být na veřejné adrese **dřív**, než pošleš test.

```
node SKILL_DIR/tools/ecomail_prohlizec.mjs nahrat <kampaň>/nahrat --ucet <ucet> --sablona <pomocna_sablona> --image-base <adresa_obrazku>
```
Nástroj otevře pomocnou šablonu v editoru, klikne na obrázek → „Změnit“ → Správce souborů → „Přidat soubor“,
vybere všechny soubory ze složky, počká a ověří každou veřejnou adresu. Šablonu neukládá.
- `VYSLEDEK: OK` → hotovo. `VYSLEDEK: PRIHLASENI` → uživatel se přihlásí v okně, spusť znovu.
- `VYSLEDEK: CHYBA nenahrálo se: …` → spusť znovu (nahrání velkých souborů trvá déle).
- `CHYBA nenašlo se tlačítko…` → Ecomail změnil editor. Zapiš do `poznamky_pro_skill.md`, řekni uživateli pravdu
  a teprve teď nabídni nouzové ruční nahrání: Šablony → otevřít pomocnou šablonu → klik na obrázek → Změnit →
  Přidat soubor → označit vše ve složce `nahrat` → Otevřít. Neukládat.

Správce je jedna plochá složka pro celý účet a stejný název **přepíše** starší soubor – proto má každá kampaň
vlastní předponu (`RRRR-MM-DD_nazev_`). Starší obrázky nikdy nepřepisuj: odeslané e-maily na ně odkazují.

Proč vlastní nástroj a ne běžný prohlížeč agenta: editor (Topol) běží v rámu z jiné domény. Rozšíření Claude
in Chrome do rámu nevidí a okno systému pro výběr souboru neovládne; starší editor (`/templates/{id}/editor`)
už neexistuje. Přihlašuj se vždy na adrese účtu `https://<ucet>.ecomailapp.cz/`.

Vzdálený MCP server Ecomailu (`https://<ucet>.ecomailapp.cz/mcp`): má-li ho uživatel připojený, umí nahrát
obrázek z veřejné adresy a zakládat koncepty. Místní balíček `ecomail-mcp` (npx) umí odesílat kampaně a mazat
kontakty – ten neinstaluj.

## Tvar šablony pro API a editor
- `POST /templates` s polem `mjml` **přijme bez chyby i strom, který editor neotevře** (HTTP 200, HTML se
  sestaví). Soubory JSON stažené z editoru Ecomailu mají kořen `mj-global-style → mj-container`; přes API musí
  mít kořen `mj-body`. Jinak editor hlásí „Část obsahu byla odstraněna“ a po uložení by obsah zmizel.
- Hotové šablony proto vždy přes `prevod.mjs`, nové přes `build.mjs`.
- `GET /templates/{id}` vrací jen HTML, ne strukturu. Jestli šablona jde upravovat, ukáže jen editor:
  `ecomail_prohlizec.mjs overit <id> --ucet <ucet>` po **každém** vytvoření šablony.

## Seznamy a nastavení účtu
`ecomail_push.mjs lists` ukáže u každého seznamu odesílatele. Nástroje skillu seznamy **záměrně neumí měnit**.
Starý název firmy, stará adresa odesílatele nebo adresa pro odpovědi jsou věc k nahlášení uživateli (kde to je
a co doporučuješ), ne k tiché opravě: změna se týká všech budoucích kampaní, automatizací a potvrzovacích
e-mailů, a nové adresy musí existovat a mít ověřenou doménu.
## Merge tagy
Zápis `*|NAZEV|*`. Nejčastější: `*|VOKATIV|*` (oslovení křestním jménem), `*|VOKATIV_S|*` (příjmením),
`*|NAME|*`, `*|SURNAME|*`, `*|EMAIL|*`, `*|UNSUB|*` (odhlášení – povinné), `*|WEBVERSION|*`.

Podmínky:
```
*|IF:VOKATIV|*Dobrý den, *|VOKATIV|*,*|ELSE:|*Dobrý den,*|END:IF|*
*|IF:GENDER=male|*Vážený pane *|VOKATIV_S|*,*|ELSEIF:GENDER=female|*Vážená paní *|VOKATIV_S|*,*|ELSE:|*Vážení zákazníci,*|END:IF|*
```
- Chybí-li hodnota a není podmínka, zůstane prázdné místo („Dobrý den, ,“) → oslovení vždy s podmínkou.
- V testovacím e-mailu kontakt není: jméno se vyplní jen z `merge` (`test … VOKATIV=Jano`).
- Čeština: oslovení se odděluje čárkami („Dobrý den, Jano,“), text pak pokračuje malým písmenem.
- V `href` Ecomail přepíše `*|UNSUB|*` na `*%7CUNSUB%7C*`; odkaz přesto funguje (test otevře stránku
  „testovací odkaz pro odhlášení“).

## Odkazy a měření
Ecomail přepisuje odkazy na měřicí doménu účtu. Když prohlížeč u odkazů z e-mailu hlásí „nezabezpečeno“,
měřicí doména nemá platný certifikát HTTPS – to je nastavení účtu (řeší podpora Ecomailu), ne chyba e-mailu.
Řekni to uživateli; `check_received.py` takové odkazy vypíše.

## Co Ecomail dělá s MJML jinak
Viz `sablona.md` – čti před úpravou šablony. Stručně: `padding="0"` neplatí, boční odsazení sekcí a odsazení
sloupců se ignoruje, `text-transform` se ztrácí.
