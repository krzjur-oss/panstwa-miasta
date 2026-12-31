# Polityka słownika — Państwa Miasta

Ten dokument opisuje zasady utrzymania wbudowanego słownika (`src/data/polishDictionary.ts`) oraz listę haseł pozostawionych do decyzji redakcyjnej.

## Zasady ogólne

- **Wielkość liter**: weryfikacja nie rozróżnia wielkości liter (`toLocaleLowerCase('pl-PL')`).
- **Polskie znaki diakrytyczne**: tryb luźny porównuje formy bez znaków diakrytycznych; tryb ścisły (`strictPolishDiacritics`) wymaga dokładnej litery początkowej i zapisu.
- **Kolejność**: wszystkie listy kategorii są posortowane zgodnie z `localeCompare(..., 'pl-PL')` i sprawdzane testem regresyjnym.
- **Unikalność**: w obrębie jednej kategorii nie mogą występować duplikaty po normalizacji (`normalizeWord`).
- **Zgodność identyfikatorów**: klucze w `POLISH_DICTIONARY` muszą dokładnie odpowiadać identyfikatorom z `STANDARD_CATEGORIES`.

## Zakres poszczególnych kategorii

1. **Państwo (`panstwo`)**: nazwy państw oraz powszechnie uznawane skróty/warianty alternatywne (np. `USA` i `Stany Zjednoczone`, `ZEA` i `Zjednoczone Emiraty Arabskie`, `RPA` i `Republika Południowej Afryki`, `Czechy` i `Republika Czeska`, `Birma` i `Mjanma`, `Suazi` i `Eswatini`). Nie traktujemy ich jako duplikatów.
2. **Miasto (`miasto`)**: miasta w Polsce i większe miasta na świecie (zapis polski lub powszechnie używany międzynarodowy).
3. **Roślina (`roslina`)**: drzewa, krzewy, kwiaty, warzywa, owoce, zioła oraz popularne zdrobnienia (np. `Różyczka`, `Drzewko`, `Marchewka`).
4. **Zwierzę (`zwierze`)**: ssaki, ptaki, ryby, płazy, gady, bezkręgowce oraz popularne zdrobnienia (np. `Kotek`, `Piesek`, `Żabka`).
5. **Rzecz (`rzecz`)**: przedmioty materialne i codziennego użytku oraz popularne zdrobnienia.
6. **Imię (`imie`)**: oficjalne imiona żeńskie/męskie oraz popularne zdrobnienia (w tym imiona używane przez boty: `Zosia`, `Marek`, `Basia`, `Tomek`, `Kasia`, `Piotrek`).
7. **Zawód (`zawod`)**: profesje i zajęcia, w tym popularne formy żeńskie.
8. **Jedzenie (`jedzenie`)**: potrawy, wypieki, owoce, warzywa, produkty spożywcze oraz wybrane napoje.
9. **Sport (`sport`)**: dyscypliny sportowe oraz powszechnie używane konkurencje/sprzęt.
10. **Kolor (`kolor`)**: nazwy kolorów w formie przymiotnikowej (`Błękitny`, `Zielony`) oraz rzeczownikowej (`Błękit`, `Zieleń`, `Czerwień`).

## Hasła wymagające decyzji redakcyjnej

Poniższych wpisów nie usuwamy automatycznie — wymagają decyzji autora gry, czy mają pozostać w słowniku:

- **Państwo**:
  - Terytoria zależne / regiony bez pełnej niepodległości ONZ: `Grenlandia`, `Portoryko`, `Anglia`, `Szkocja`, `Walia`, `Irlandia Północna`, `Kosowo`, `Palestyna`.
  - Nazwy skrótowe i historyczne równoległe do oficjalnych: `USA` / `Stany Zjednoczone`, `ZEA` / `Zjednoczone Emiraty Arabskie`, `RPA` / `Republika Południowej Afryki`, `Birma` / `Mjanma`, `Suazi` / `Eswatini`, `Holandia` / `Niderlandy`.
- **Roślina**:
  - Pojęcia bardzo ogólne i zdrobnienia: `Drzewko`, `Krzaczek`, `Krzew`, `Kwiatek`, `Kwiatuszek`, `Listek`, `Trawa`, `Trawka`.
  - Owoce/części roślin zamiast pełnych nazw gatunków: `Jabłko` obok `Jabłoń`, `Gruszka` obok `Grusza`, `Orzech`, `Winogrono`.
- **Zwierzę**:
  - Nazwy bardzo ogólne: `Ptaszek`.
  - Rasy psów traktowane jak osobne zwierzęta: `Akita`, `Buldog`, `Chart`, `Husky`, `Jamnik`, `Ogar`, `Pudel`, `Wilczur`, `Wyżeł`.
- **Jedzenie**:
  - Napoje w kategorii jedzenia: `Herbata`, `Herbatka`, `Kawa`, `Kompot`, `Koktajl`, `Smoothie`, `Sok`, `Wino`, `Woda`.
  - Obcojęzyczne dublety: `Lasagna` obok `Lazania`, `Hot-dog`, `Burger`, `Nugget`/`Nuggetsy`.
- **Sport**:
  - Pojęcia ogólne/formy pokrewne: `Bieg` obok `Bieganie`, `Snowboard` obok `Snowboarding`, `Triathlon` obok `Triatlon`, `Darty` obok `Rzutki`, `Bowling` obok `Kręgle`, `Dysk`/`Młot`/`Oszczep` obok `Rzut dyskiem`/`Rzut młotem`/`Rzut oszczepem`.
  - Gry karciane/planszowe/aktywności rekreacyjne: `Brydż`, `Szachy`, `Siłownia`, `Zumba`, `Wędkarstwo`, `Piłkarzyki`.
- **Kolor**:
  - Nazwy rzeczownikowe będące też nazwami przedmiotów/owoców/materiałów: `Cegła`, `Cytryna`, `Jagoda`, `Kasztan`, `Krem`, `Lawenda`, `Limonka`, `Łosoś`, `Malina`, `Miedź`, `Mięta`, `Musztarda`, `Oliwa`, `Orzech`, `Perła`, `Piasek`, `Pistacja`, `Platyna`, `Rdza`, `Srebro`, `Stal`, `Śliwka`, `Wanilia`, `Wino`, `Wiśnia`, `Złoto`.
