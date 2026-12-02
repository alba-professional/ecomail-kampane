# E-mailing – stav

Vstupní bod složky. Claude ji čte na začátku každé konverzace a po každém kroku ji aktualizuje.
Založeno {{DATUM}} skillem `ecomail-kampane` verze {{VERZE}}.

## Rozpracováno
<!-- Jedna odrážka na kampaň: složka, stav, co je další krok a na kom to stojí. -->
- (zatím nic)

## Příprava (Fáze 0)
- [ ] `nastaveni.json` vyplněno (účet, adresa obrázků, odesílatel, testovací adresy, seznamy)
- [ ] API klíč je v proměnné prostředí `ECOMAIL_API_KEY` (ne v souboru)
- [ ] `znacka/ZNACKA.md` vyplněno, loga ve `znacka/`
- [ ] `sablona/master.mjml` upravena do značky a schválena uživatelem (vzorový e-mail prošel testem)
- [ ] Vyzkoušeno nahrání obrázků do Ecomailu

## Dohodnutá pravidla
<!-- Datovaná rozhodnutí uživatele: oslovení, tón, co se nikdy nedělá, kdo schvaluje. -->

## Co jsme se naučili
<!-- Datované poznatky z testů: co se v Outlooku/Gmailu rozbilo a jak se to řeší. -->

## Struktura složky
| Kde | Co tam je |
|---|---|
| `STAV.md` | tento soubor |
| `PREHLED.md` | tabulka všech kampaní (generuje `projekt.py prehled`) |
| `nastaveni.json` | účet Ecomail, adresa obrázků, odesílatel, testovací adresy – **bez API klíče** |
| `znacka/` | barvy, písmo, loga, tón textů (`ZNACKA.md`) |
| `sablona/` | `master.mjml` (hlavní šablona), její obrázky, vzory zadání a záznamu |
| `kampane/RRRR-MM-DD_nazev/` | rozpracované kampaně: `zadani.md`, `podklady/`, `obrazky/`, `email.mjml`, `email.html`, `nahled.png`, `ZAZNAM.md` |
| `archiv/RRRR/` | odeslané kampaně, beze změny |
| `_k_vyrazeni/` | co nikam nepatří; maže jen uživatel |
