# Šablona: MJML pro Ecomail a Outlook

E-mail se píše v MJML (`email.mjml`). `build.mjs` z něj udělá HTML pro náhled a strom JSON, ze kterého si
Ecomail sestaví HTML **sám, starší verzí MJML**. Co platí v běžném MJML, neplatí vždy tam. Pravidla níže jsou
z testů v klasickém Outlooku (kreslí e-maily jádrem Wordu a chyby v šířkách ukáže první).

## Pět pravidel, která nesmíš porušit
1. **Odsazení vždy čtyřmi hodnotami v px**: `padding="0px 40px 14px 40px"`. Zápis `padding="0"` Ecomail bere
   jako nezadaný a doplní `10px 25px` → bloky mají různou šířku.
2. **Sekce jen svislé odsazení** (`padding="36px 0px 30px 0px"`), **sloupce žádné**. Ecomail počítá šířku
   sloupců z celých 600 px a boční odsazení sekce i odsazení sloupce ignoruje → Outlook blok roztáhne.
3. **Boční odsazení nesou prvky** (`mj-text`, `mj-image`, `mj-button`, `mj-divider`): 40 px od okraje,
   12 px na vnitřní straně sloupce. Dva sloupce: levý `… 12px … 40px`, pravý `… 40px … 12px`
   (pořadí hodnot: nahoře, vpravo, dole, vlevo). Obrázek ve sloupci pak má šířku 300 − 52 = 248 px.
4. **Žádný `text-transform`, `letter-spacing` jen pro ozdobu**: štítky piš rovnou VELKÝMI písmeny.
5. **Obrázky bez průhlednosti, v plných barvách, 2× velikost** (`tools/obrazky.py`). `width` v MJML je
   zobrazená šířka v px. Každý obrázek má `alt`.

`build.mjs` první pravidlo opraví v JSON sám a na ostatní upozorní řádkem `POZOR:`.

## Další zásady
- Šířka e-mailu 600 px. Písmo systémové (`Arial, Helvetica, sans-serif`); text 16 px / řádek 25 px,
  drobný text nejméně 12 px.
- Bílý text jen na barvě s kontrastem aspoň 4,5:1.
- Tlačítko `mj-button` (vykreslí se i v Outlooku). Jedno hlavní tlačítko na blok; v kartách produktů stačí
  textový odkaz „Zobrazit produkt →“.
- Odkazy v textu piš s vlastní barvou: `<a href="…" style="color:#1D4F7C;">`.
- Nepoužívej `mj-group`, `mj-wrapper`, `mj-hero`, `mj-carousel`, `mj-accordion`, `mj-raw`, `mj-style`
  ani vlastní CSS třídy – editor Ecomailu je nemusí umět a e-mail by nešel upravovat.
- `mj-class` a `mj-attributes` používat můžeš: `build.mjs` je rozepíše do každého prvku.
- HTML pod 102 kB (Gmail delší zprávu zkrátí); `build.mjs` velikost vypisuje.
- Mobil: sloupce se skládají pod sebe. Po každé změně rozvržení ulož i `nahled.py --mobil`.
- Tmavý režim: nespoléhej na průhlednost; loga mají vlastní podklad v barvě bloku.

## Bloky hlavní šablony (`sablona/master.mjml`)
| Blok | K čemu | Poznámka |
|---|---|---|
| Horní řádek | odkaz na webovou verzi | `*|WEBVERSION|*` |
| Hlavička | logo, claim | mění se jen v hlavní šabloně |
| Úvod | štítek, titulek, 1–2 věty, hlavní tlačítko, fotka přes celou šířku | horní hrana fotky má barvu bloku (`obrazky.py hero`) |
| Článek | oslovení, 1–2 odstavce | oslovení z `nastaveni.json` |
| Nadpis sekce | linka, štítek, nadpis | |
| Produkty | 2 sloupce, řádek = jedna `mj-section` | obrázky `dlazdice` 536×536, šířka 248 |
| Hlavní téma | velká fotka 520 px, text, tlačítko | pro novinku, akci, katalog |
| Kontakt | e-mail a telefon | |
| Patička | logo, údaje o firmě, web, sociální sítě | |
| Spodní řádek | proč e-mail dostávám, odhlášení | `*|UNSUB|*` povinně |

Bloky skládej podle zadání: krátké oznámení = úvod + článek + kontakt + patička. Lichý počet produktů:
poslední řádek udělej jedním sloupcem jako „hlavní téma“, ne prázdnou polovinou.

## Převod hotové šablony (`prevod.mjs`)
Když uživatel má e-mail hotový (JSON z editoru Ecomailu, tělo pro API, MJML), nepřepisuj ho do vzoru skillu.
```
node SKILL_DIR/tools/prevod.mjs <podklady/sablona.json> --vystup <kampaň>/email.ecomail.json --obrazky <složka obrázků> [--image-base <url/> --prefix <předpona_>]
```
- Kořen převede na `mj-body`, odsazení zapíše čtyřmi hodnotami, boční odsazení sekcí a sloupců přesune na prvky
  (obrázky, které by se pak nevešly, zmenší a vypíše). Prvek bez zadaného odsazení dostane `10px 25px`, tedy to,
  co mu Ecomail dával dosud – vzhled se nemění.
- `--ponechat-odsazeni` nic nepřesouvá: použij, když uživatel trvá na vzhledu přesně podle originálu, a řekni mu,
  že v Outlooku mohou být bloky různě široké.
- Vedle výstupu vznikne `email.nahled.html` – z něj ulož `nahled.png` a porovnej s originálem.
- Výpis čti celý. `POZOR` u obrázků bez popisu, PNG fotek, odkazů přes http a chybějícího odhlášení řeš
  s uživatelem; nejsou důvodem šablonu předělat.
- Potom vždy: `template` → `overit` v editoru → `get` + `check_received.py`.

## Postup úpravy
1. Uprav `email.mjml` (kopíruj celé bloky `mj-section`, ne jednotlivé řádky).
2. `node SKILL_DIR/tools/build.mjs <kampaň>/email.mjml` → 0 chyb, žádné `POZOR:`.
3. `nahled.py` → prohlédni obrázek sám, potom ukaž uživateli.
4. Po nahrání do Ecomailu vždy `get` + `check_received.py`: jediný důkaz, že Ecomail sestavil totéž.

## Když se něco rozbije
| Příznak | Příčina | Náprava |
|---|---|---|
| Bloky různě široké (Outlook) | `padding="0"`, boční odsazení sekce, odsazení sloupce | pravidla 1–3 |
| Fotky zubaté, pruhy v přechodech | PNG s průhledností nebo paletou | `obrazky.py`, JPG |
| „Dobrý den, ,“ | merge tag bez podmínky | podmíněné oslovení |
| Obrázky se nenačtou | místní cesty, překlep v předponě | sestavit s `--image-base` a `--prefix`, ověřit HEAD |
| V editoru jiný vzhled než v náhledu | atribut, který starší MJML nezná | zjednoduš prvek, zapiš do poznámek |
| Šablona nejde upravit v editoru | vytvořena z `html` místo `mjml` | vytvořit znovu z `.ecomail.json` |
