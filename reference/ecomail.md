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
API soubor nahrát neumí. Obrázky musí být na veřejné adrese **dřív**, než vytvoříš šablonu.

**Správce souborů v prohlížeči** (uživatel je v prohlížeči, který ovládáš, přihlášený do Ecomailu):
1. Otevři v editoru některou **vlastní zkušební** šablonu (ne cizí kampaň).
2. Klikni na libovolný obrázek → vpravo „Změnit“ → otevře se Správce souborů → „Přidat soubor“.
3. Nahraj všechny soubory ze složky `nahrat/` najednou (výběr souborů přes nástroj prohlížeče).
4. Správce zavři. **„Uložit“ šablony nemačkej** – nahrání platí i bez toho a šablonu bys změnil.
5. Ověř každou adresu `<adresa_obrazku><předpona><soubor>` požadavkem HEAD (má vrátit 200).

Správce je jedna plochá složka pro celý účet a stejný název **přepíše** starší soubor – proto má každá
kampaň vlastní předponu (`RRRR-MM-DD_nazev_`). Starší obrázky nikdy nepřepisuj: odeslané e-maily na ně odkazují.

**Vzdálený MCP server Ecomailu** (`https://<ucet>.ecomailapp.cz/mcp`, přihlášení přes OAuth): má-li ho uživatel
připojený, umí nahrát obrázek z veřejné adresy a zakládat koncepty. Neumí odeslat kampaň. Místní balíček
`ecomail-mcp` (npx) naopak umí odesílat i mazat kontakty – ten neinstaluj.

Nejde-li ani jedno, řekni to a nabídni uživateli možnosti (přihlášení v prohlížeči; jiný hosting obrázků jen
s jeho souhlasem). Neobcházej to nahráním na cizí službu.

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
