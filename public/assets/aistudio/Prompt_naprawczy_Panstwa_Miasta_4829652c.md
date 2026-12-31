# Prompt naprawczy — Państwa Miasta

Pracujesz na istniejącym repozytorium aplikacji „Państwa Miasta”. Wykonaj poprawki wskazane poniżej bez przepisywania aplikacji od nowa.

## Zasady nadrzędne

1. Najpierw przeanalizuj istniejący kod i zależności między modułami. Nie zakładaj, że opis poniżej zastępuje analizę repozytorium.
2. Zachowaj obecny wygląd, układ interfejsu, responsywność, nazewnictwo i wszystkie działające funkcje. Nie usuwaj trybów Solo, Podaj urządzenie, Online ani Bluetooth.
3. Nie zmieniaj zasad punktacji, przebiegu rund, zachowania botów ani sposobu rozstrzygania sporów, poza zmianami koniecznymi do naprawienia opisanych błędów.
4. Nie usuwaj danych użytkownika ani nie wykonuj destrukcyjnej migracji IndexedDB. Zachowaj istniejące wpisy własne i importowane.
5. Nie dodawaj fikcyjnych zabezpieczeń ani pustych testów. Każda poprawka ma mieć test potwierdzający zachowanie.
6. Nie wprowadzaj `any` jako sposobu omijania kontroli typów. Waliduj dane z sieci, plików i storage jako `unknown`.
7. Po każdej grupie zmian uruchom dostępne kontrole. Na końcu podaj listę zmienionych plików, wyniki testów i ograniczenia, których nie udało się zweryfikować.
8. Nie zmieniaj formatów eksportu/importu bez zachowania kompatybilności z dotychczasowymi plikami.

## Zadanie 1 — poprawny pełny alfabet polski

Plik główny: `src/lib/letterPool.ts`.

1. Uzupełnij pełny zestaw liter polskiego alfabetu. Pełny zestaw musi zawierać 32 litery:
   `A Ą B C Ć D E Ę F G H I J K L Ł M N Ń O Ó P R S Ś T U W Y Z Ź Ż`.
2. Popraw podział:
   - samogłoski: `A Ą E Ę I O Ó U Y`;
   - spółgłoski: pozostałe litery polskiego alfabetu.
3. `ALL_AVAILABLE_LETTERS` musi zawierać każdą literę dokładnie raz.
4. `getLetterGroup()` musi prawidłowo rozpoznawać `Ą` i `Ę` jako samogłoski, a `Ń` jako spółgłoskę. Normalizacja wielkości liter ma działać z `pl-PL`.
5. Nie zmieniaj bez uzasadnienia zawartości presetów `CLASSIC_POLISH_LETTERS` i `EASY_LETTERS`. Zachowaj ich dotychczasowe przeznaczenie.
6. Sprawdź, czy `LetterPoolPicker` prawidłowo wyświetla wszystkie litery i liczniki po zmianie. „Przełącz wszystkie” w grupie samogłosek/spółgłosek ma działać bez pomijania polskich znaków.
7. Dodaj testy:
   - pełny alfabet ma dokładnie 32 unikalne litery;
   - wszystkie samogłoski mają grupę `samogloska`;
   - wszystkie spółgłoski mają grupę `spolgloska`;
   - `Ą`, `Ę`, `Ń` są obecne w `ALL_AVAILABLE_LETTERS`;
   - `ALL_VOWELS` i `ALL_CONSONANTS` nie mają przecięć i razem tworzą pełny alfabet.

## Zadanie 2 — walidacja konfiguracji liter

Pliki: `src/lib/storage.ts`, `server.ts`, ewentualnie wspólny moduł z definicją alfabetu.

Obecna walidacja dopuszcza dowolny jedn znakowy ciąg. Zastąp ją whitelistą liter zdefiniowanych w `letterPool.ts`.

Wymagania:
1. Normalizuj litery do wielkich liter z lokalizacją `pl-PL`.
2. Usuwaj duplikaty.
3. Odrzucaj znaki spoza pełnego dozwolonego alfabetu.
4. Jeżeli po walidacji nie zostanie żadna litera, użyj bezpiecznej konfiguracji domyślnej.
5. Walidacja ma być zgodna po stronie klienta, podczas odczytu `localStorage` i po stronie serwera WebSocket.
6. Zachowaj walidację `drawOrder` i `strictPolishDiacritics`.
7. Nie dopuść do sytuacji, w której serwer i klient inaczej interpretują tę samą konfigurację.

Dodaj testy dla małych liter, polskich znaków, duplikatów, pustej tablicy, emoji, znaków interpunkcyjnych i niepoprawnego `drawOrder`.

## Zadanie 3 — poufność odpowiedzi w trybie online

Plik główny: `server.ts`; w razie potrzeby `src/lib/onlineClient.ts` i komponenty widoków online.

Problem do naprawienia:
Po odebraniu `round:submit` serwer zapisuje odpowiedź w `room.snapshot.answersByPlayer`, a następnie — jeżeli nie wszyscy gracze zgłosili odpowiedzi — rozsyła cały `room.snapshot`. W ten sposób odpowiedzi są dostępne w przeglądarkach pozostałych uczestników jeszcze przed końcem rundy.

Wymagania:
1. W fazie `PLAYING` nie wysyłaj treści odpowiedzi jednego gracza do pozostałych graczy.
2. Rozdziel dane publiczne pokoju od danych prywatnych odpowiedzi. Nie rozwiązuj problemu wyłącznie przez ukrycie odpowiedzi w interfejsie — nie mogą być przesłane klientowi.
3. Pozostali gracze mogą otrzymywać informację, kto już zgłosił odpowiedzi, bez treści tych odpowiedzi.
4. Autor odpowiedzi powinien zachować możliwość poprawienia/ponownego wysłania własnych odpowiedzi, jeżeli dotychczasowy przebieg gry to dopuszcza.
5. Po przejściu do `ROUND_REVIEW` pełne odpowiedzi powinny zostać ujawnione zgodnie z dotychczasowym projektem gry.
6. Zachowaj działanie hosta, automatycznego kończenia rundy, timera, rozłączeń i ponownego łączenia.
7. Nie dopuść do przypadkowego wysłania odpowiedzi przez inne zdarzenia broadcastujące stan pokoju w fazie `PLAYING`.

Dodaj test integracyjny protokołu WebSocket:
- gracz A przesyła odpowiedź;
- gracz B otrzymuje aktualizację stanu/statusu zgłoszenia;
- komunikat otrzymany przez B nie zawiera tekstu odpowiedzi gracza A ani wprost, ani w zagnieżdżonym obiekcie;
- po zakończeniu rundy obaj gracze otrzymują odpowiedzi w fazie przeglądu.

Test ma sprawdzać rzeczywistą zawartość komunikatów, a nie tylko stan komponentu UI.

## Zadanie 4 — unikalność ID kategorii przy imporcie słownika

Plik główny: `src/lib/dictionaryDb.ts`.

Problem:
Różne nazwy kategorii mogą wygenerować ten sam slug w `slugifyCategoryId()`. Może to spowodować utworzenie kategorii o identycznym ID i przypisanie wpisów do niewłaściwej kategorii.

Wymagania:
1. Podczas importu sprawdzaj ID względem:
   - kategorii standardowych;
   - istniejących kategorii użytkownika przekazanych do parsera;
   - kategorii odkrytych wcześniej w tym samym imporcie.
2. Jeżeli slug jest zajęty przez inną kategorię, wygeneruj stabilny, bezpieczny i unikalny sufiks.
3. Nie zmieniaj ID kategorii, która została prawidłowo rozpoznana jako już istniejąca.
4. Nie łącz kategorii tylko dlatego, że ich slug jest identyczny.
5. Upewnij się, że `newCategories` nie zawiera powtórzonych ID.
6. Zachowaj limit długości i dozwolony format ID.
7. Zadbaj o kompatybilność z istniejącymi eksportami JSON/CSV/TXT.

Dodaj test z dwiema różnymi nazwami, które po slugify generują ten sam slug, oraz test kolizji z istniejącą kategorią własną.

## Zadanie 5 — parser CSV i odporność importu

Plik: `src/lib/dictionaryDb.ts`, komponent: `src/components/DictionaryView.tsx`.

1. Sprawdź, czy obecny parser obsługuje cudzysłowy, podwójne cudzysłowy, przecinki/średniki w polach i nieprawidłowo zamknięte cudzysłowy.
2. Preferowane rozwiązanie: zastosuj niewielką, utrzymywaną bibliotekę parsera CSV zgodną z formatem RFC 4180, jeżeli nie powoduje to nieuzasadnionego wzrostu zależności.
3. Alternatywnie popraw parser tak, aby poprawnie obsługiwał pola wielowierszowe i zgłaszał błąd dla nieprawidłowej struktury.
4. Zachowaj obecny separator `;` dla eksportów aplikacji i kompatybilność z CSV rozdzielanym przecinkiem.
5. Limit 5 MB ma być sprawdzany przed parsowaniem. Limit 20 000 wpisów ma pozostać egzekwowany.
6. Błędy importu muszą być przedstawiane użytkownikowi w czytelnym komunikacie. Nie wolno po cichu importować niekompletnych danych.
7. Dodaj testy round-trip: eksport → import dla JSON, CSV i TXT, a także testy niepoprawnego CSV.

## Zadanie 6 — utwardzenie serwera i CSP

Pliki: `server.ts`, ewentualnie konfiguracja wdrożenia.

1. Dodaj politykę Content-Security-Policy odpowiednią dla produkcyjnej aplikacji.
2. Uwzględnij wyłącznie rzeczywiście wymagane źródła, m.in. Google Fonts, jeżeli pozostają używane.
3. Nie dodawaj `unsafe-eval` ani niepotrzebnie szerokich wildcardów.
4. Ustaw odpowiednią politykę `frame-ancestors` (domyślnie blokującą osadzanie, jeśli produkt tego nie wymaga).
5. Nie psuj trybu deweloperskiego Vite ani działania PWA.
6. Zweryfikuj, czy serwer działa za reverse proxy. Nie ufaj bezwarunkowo nagłówkowi `X-Forwarded-Host`; opisz wymaganą konfigurację proxy lub użyj bezpiecznej konfiguracji zaufanych proxy.
7. Zachowaj obecne nagłówki `X-Content-Type-Options` i `Referrer-Policy`.
8. Rozważ reakcję na przekroczenie limitu wiadomości WebSocket: ograniczenie lub zamknięcie nadużywającego połączenia, bez destabilizowania pokoju pozostałych graczy.

Nie dodawaj nagłówków, które są sprzeczne z faktycznym sposobem wdrożenia.

## Zadanie 7 — timeout WebSocket i obsługa IndexedDB

`src/lib/onlineClient.ts`:
1. Dodaj timeout na zestawienie połączenia WebSocket.
2. Po timeout zamknij socket, odrzuć Promise czytelnym błędem i wyczyść timeout/listenery.
3. Anuluj timeout po `open`, `error` i `close`.
4. Zapewnij, że reconnect nie tworzy dwóch równoległych prób dla tego samego klienta.
5. Dodaj testy timeoutu, błędu, udanego połączenia i ręcznego rozłączenia.

`src/lib/dictionaryDb.ts`:
1. Rozważ obsługę `onblocked` i `onversionchange` w `openDb()`.
2. Nie pozostawiaj otwartych połączeń po zakończeniu operacji lub błędzie.
3. Nie wprowadzaj migracji, która usuwa wpisy użytkownika lub importowane.
4. Przetestuj inicjalizację, ponowne otwarcie bazy, migrację wersji, przerwaną transakcję i fallback bez IndexedDB.

## Zadanie 8 — testy regresyjne i CI

Dodaj adekwatny zestaw testów dla:
- alfabetu i losowania liter;
- normalizacji polskich znaków;
- punktacji, duplikatów i ręcznych decyzji;
- importu/eksportu słownika;
- unikalności kategorii;
- storage i niepoprawnych danych lokalnych;
- protokołu online i poufności odpowiedzi;
- walidacji pakietów Bluetooth.

Zintegruj testy z workflow CI. Workflow ma wykonywać co najmniej:
1. instalację z lockfile;
2. kontrolę typów;
3. testy;
4. build produkcyjny.

Nie deklaruj, że testy przeszły, jeśli nie zostały faktycznie uruchomione. Jeśli obecny projekt nie ma lockfile dla używanego menedżera pakietów, przygotuj spójne rozwiązanie i opisz je; nie utrzymuj kilku sprzecznych lockfile.

## Zadanie 9 — porządek słownika

Nie przepisuj ani nie usuwaj automatycznie haseł tylko dlatego, że są dyskusyjne.

1. Zachowaj wszystkie obecne wpisy, chyba że test lub jednoznaczna literówka potwierdzi błąd.
2. Ustal i udokumentuj politykę dla kategorii „Państwo”, „Roślina” itp. (np. czy dopuszczane są terytoria zależne, nazwy potoczne, części roślin, zdrobnienia).
3. Sprawdź duplikaty po normalizacji w obrębie kategorii.
4. Sprawdź zgodność identyfikatorów kategorii słownika z `STANDARD_CATEGORIES`.
5. Ustal spójną kolejność alfabetyczną według `pl-PL`. Jeżeli uporządkujesz dane automatycznie, dodaj test sprawdzający kolejność.
6. Nie traktuj nazw alternatywnych państw jako identycznych duplikatów, jeżeli są celowo dopuszczone.
7. Przygotuj krótkie zestawienie haseł wymagających decyzji redakcyjnej, zamiast samodzielnie rozstrzygać kwestie sporne.

## Kryteria zakończenia

Prace można uznać za zakończone dopiero, gdy:
- pełny preset zawiera wszystkie 32 litery i grupuje je poprawnie;
- odpowiedzi nie są ujawniane innym graczom przed końcem rundy;
- import nie tworzy kolidujących identyfikatorów kategorii;
- testy obejmują opisane przypadki regresyjne;
- `npm run lint` (lub odpowiednik) przechodzi;
- testy przechodzą;
- produkcyjny build przechodzi;
- nie ma błędów konsoli ani nieobsłużonych wyjątków w sprawdzonych przepływach;
- zachowane są dotychczasowe funkcjonalności i dane użytkownika.

## Raport końcowy wymagany od wykonawcy

Po wykonaniu zmian przedstaw:
1. listę zmienionych plików;
2. opis każdej poprawki i jej przyczynę;
3. wyniki kontroli typów, testów i builda wraz z rzeczywistymi komunikatami/rezultatami;
4. opis migracji IndexedDB, jeśli była potrzebna;
5. listę kwestii, których nie dało się zweryfikować;
6. potwierdzenie, że istniejące tryby gry i formaty importu/eksportu zostały zachowane.

Nie wykonuj zmian niezwiązanych z audytem tylko po to, aby zwiększyć zakres diffu. Nie zmieniaj projektu wizualnego.
