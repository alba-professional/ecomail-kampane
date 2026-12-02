# Texty e-mailu a kontrola před odesláním

Tón, oslovení a zakázaná slova určuje `znacka/ZNACKA.md` projektu; tady jsou obecné zásady.

## Předmět a preheader
- Předmět do ~45 znaků, to hlavní na začátku. Konkrétní („Nový katalog 2027 a ceny od ledna“) je lepší než
  chytrý. Bez VERZÁLEK, vykřičníků a slov jako „zdarma“, „akce!!!“.
- Preheader (30–90 znaků) předmět doplňuje, neopakuje. V šabloně je to `mj-preview` a zároveň pole kampaně.
- Vždy nabídni 2–3 varianty a řekni, kterou doporučuješ a proč.

## Tělo
- Jeden e-mail = jedno hlavní sdělení a jedna hlavní výzva. Ostatní je doplněk.
- Titulek říká, co čtenář získá. Úvod 1–2 věty. Odstavce do 3 řádků.
- Tlačítko popisuje, co se stane: „Prohlédnout katalog“, ne „Klikněte zde“.
- Produkt: název, jedna věta o přínosu, odkaz. Parametry jen ty, které rozhodují.
- B2B: věcně, bez nadsázky; čísla s jednotkami; u cen vždy „bez DPH“ / „s DPH“.
- Česky správně: oslovení v čárkách („Dobrý den, Jano,“), pevné mezery u jednotek a jednopísmenných
  předložek (`&nbsp;`), uvozovky „…“, pomlčka –, tisíce mezerou.

## Co si nevymýšlet
Ceny, slevy, termíny, parametry, dostupnost, reference, citace. Chybí-li v podkladech, napiš zástupný text,
označ ho v návrhu **[DOPLNIT]** a zeptej se. Před schválením nesmí v e-mailu žádné [DOPLNIT] zůstat.

## Před odesláním (projdi s uživatelem, výsledek zapiš do deníku kampaně)
Obsah
- [ ] Předmět a preheader odpovídají schválené verzi, bez překlepů.
- [ ] Žádný zástupný text, [DOPLNIT], `example.cz`, „Název produktu“.
- [ ] Ceny, termíny a podmínky sedí s podklady; je uvedeno, zda s DPH.
- [ ] Každý odkaz vede tam, kam má (proklikat z testovacího e-mailu), včetně obrázků a tlačítek.

Technika
- [ ] `check_received.py` na doručeném testu: `VYSLEDEK: OK`.
- [ ] Oslovení se jménem i bez jména vypadá správně.
- [ ] Odkaz na odhlášení funguje (v testu otevře stránku „testovací odkaz“).
- [ ] Obrázky se načítají; e-mail dává smysl i bez nich (texty `alt`).
- [ ] Viděno v poště uživatele na počítači a na telefonu (snímek do `podklady/` není potřeba, stačí potvrzení).

Kampaň (dělá a potvrzuje člověk v Ecomailu)
- [ ] Správný seznam nebo segment příjemců – ne testovací.
- [ ] Odesílatel a adresa pro odpovědi.
- [ ] Čas odeslání.

Vzhled a text schvaluje ten, kdo je v zadání uveden. Bez jeho „ano“ zůstává stav `test odeslán`.
