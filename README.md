# ecomail-kampane

Skill pro [Claude](https://claude.com/claude-code): provede vás přípravou e-mailové kampaně nebo newsletteru
v [Ecomailu](https://ecomail.cz) – od zadání po koncept připravený k odeslání.

Máte už šablony hotové (soubory JSON z editoru Ecomailu)? Skill je zkontroluje, převede do tvaru, který Ecomail
přes API přijme a editor otevře, a dostane je do Ecomailu.

Při novém e-mailu se Claude ptá na zadání, napíše texty, připraví vzhled ve vaší značce a obrázky, vytvoří v Ecomailu šablonu
(upravitelnou v drag & drop editoru) a koncept kampaně, pošle vám testovací e-mail a zkontroluje ho.
Na disku přitom vede uklizenou složku: zadání, podklady, výsledný vzhled a záznam každé kampaně.

**Kampaň příjemcům vždy odesíláte vy v Ecomailu.** Skill ani jeho nástroje odeslání neumí – záměrně.

## Co budete potřebovat
- Claude Code (desktopová aplikace nebo terminál) nebo jiné prostředí Claude, které umí skilly a spouštět příkazy.
- Účet v Ecomailu a jeho API klíč. Klíč jen vložíte do připraveného okna; nikam jinam se nezapisuje.
- Python 3.10+ s knihovnou Pillow a Node.js 20+. Skill při prvním použití zkontroluje, co v počítači je,
  a s vaším souhlasem chybějící doinstaluje (Windows přes winget, macOS přes Homebrew).
- Edge nebo Chrome (Edge je součást Windows). Skill v něm ve vlastním odděleném profilu nahrává obrázky
  do Ecomailu; jednou se v jeho okně do Ecomailu přihlásíte. Žádný další prohlížeč se nestahuje.

## Instalace
1. Stáhněte tento repozitář: **Code → Download ZIP** (nebo `git clone`).
2. Rozbalte ho do složky skillů jako `ecomail-kampane`:
   - Windows: `%USERPROFILE%\.claude\skills\ecomail-kampane\`
   - macOS / Linux: `~/.claude/skills/ecomail-kampane/`

   Soubor `SKILL.md` musí být přímo v této složce.
3. Spusťte Claude znovu a napište třeba: **„Chci připravit novou e-mailovou kampaň.“**
   Při prvním použití Claude zkontroluje nástroje, založí složku e-mailingu a nastaví s vámi značku.

Aktualizace: stáhněte novou verzi, přepište složku skillu. Vaše složka e-mailingu zůstává beze změny.

## Jak to probíhá
| Fáze | Co se děje | Co děláte vy |
|---|---|---|
| 0 Příprava (jednou) | nástroje, složka, značka, hlavní šablona | dodáte logo, barvy, údaje o firmě; nastavíte API klíč |
| 1 Zadání | krátký rozhovor, `zadani.md` | řeknete cíl, komu, kdy; dáte podklady |
| 2 Texty | předmět, preheader, texty bloků | vyberete a schválíte |
| 3 Vzhled | e-mail v šabloně, obrázky, náhled | schválíte vzhled |
| 4 Ecomail | obrázky, šablona, koncept kampaně | nic |
| 5 Test | testovací e-mail a jeho kontrola | podíváte se do pošty a na telefon |
| 6 Odeslání | kontrolní seznam, archivace | **odešlete kampaň v Ecomailu** |

## Složka e-mailingu na vašem disku
```
emailing/
  STAV.md                 kde jsme skončili, dohodnutá pravidla
  PREHLED.md              tabulka všech kampaní
  nastaveni.json          účet, odesílatel, testovací adresy (bez API klíče)
  znacka/                 barvy, loga, tón textů
  sablona/                hlavní šablona a vzory
  kampane/
    2026-12-05_vanocni_nabidka/
      zadani.md           zadání kampaně
      podklady/           co jste dodali (texty, fotky, ceníky)
      obrazky/            hotové obrázky e-mailu
      email.mjml          zdroj e-mailu
      email.html          sestavený e-mail
      nahled.png          schválený vzhled
      ZAZNAM.md           stav, id v Ecomailu, deník, testy, schválení
  archiv/2026/            odeslané kampaně
```

## Bezpečnost
- API klíč je jen v proměnné prostředí `ECOMAIL_API_KEY`, nikdy v souboru.
- Nástroj `tools/ecomail_push.mjs` umí jen číst seznamy a šablony, vytvořit šablonu a koncept a poslat
  testovací e-mail. Neumí odeslat kampaň ani pracovat s kontakty.
- Testy jdou jen na adresy, které určíte.

## Obsah repozitáře
`SKILL.md` (návod pro Claude) · `reference/` (podrobnosti: instalace, Ecomail, šablona, texty) ·
`tools/` (nástroje) · `template/` (šablona složky e-mailingu s neutrální vzorovou šablonou) · `VERZE`.

## Zpětná vazba
Chyby a náměty prosím jako [issue](https://github.com/alba-professional/ecomail-kampane/issues).
Nepište do nich API klíče, kontakty ani obsah neveřejných kampaní.

## Licence a upozornění
MIT, viz `LICENSE`. Skill vznikl v [ALBA Professional s.r.o.](https://www.alba-professional.cz) pro vlastní
potřebu a je poskytován bez záruky. Není to oficiální produkt společnosti Ecomail ani Anthropic;
Ecomail je ochranná známka svého vlastníka. Chování Ecomailu se může změnit – vždy si výsledek zkontrolujte testem.
