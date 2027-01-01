# Państwa Miasta — Retro Notes

**Wersja:** 0.9.0 (wydanie przedpremierowe)

Klasyczna polska gra słowna „Państwa Miasta” w stylistyce papierowego zeszytu w kratkę. Aplikacja jest autorskim, niekomercyjnym projektem udostępnianym bezpłatnie do użytku prywatnego i edukacyjnego. Pozwala grać solo z botami, lokalnie na jednym urządzeniu, w pokojach online przez WebSocket oraz — w obsługiwanych przeglądarkach — z wykorzystaniem konektora Web Bluetooth GATT.

## Dostępne funkcjonalności

- **Gra z botami (Solo):** 3 poziomy trudności (łatwy, średni, trudny) oraz regulowana liczba przeciwników komputerowych.
- **Gra na jednym urządzeniu („Podaj urządzenie”):** wspólna partia na jednym ekranie z ekranem zasłony i równym czasem dla każdego gracza.
- **Pokoje online (WebSocket):** tworzenie i dołączanie do pokoju za pomocą krótkiego 5-znakowego kodu (do 12 graczy), zsynchronizowany minutnik oraz ochrona odpowiedzi przed podejrzeniem do końca rundy.
- **Bluetooth (Web Bluetooth GATT):** wymiana pakietów rundy ze zgodnym urządzeniem nadającym usługę GATT w przeglądarkach wspierających to API.
- **Konfigurowalna pula liter i pełny polski alfabet:** wszystkie 32 litery alfabetu polskiego (9 samogłosek, w tym `Ą` i `Ę`, oraz 23 spółgłoski, w tym `Ń`), gotowe presety oraz tryb losowania naprzemiennego lub bez powtórzeń.
- **Standardowe i własne kategorie:** 10 wbudowanych kategorii oraz tworzenie, edycja i usuwanie własnych kategorii.
- **Słownik użytkownika (IndexedDB):** 3 255 wbudowanych haseł posortowanych w porządku `pl-PL`, dodawanie i usuwanie własnych wpisów, opcjonalny autozapis zatwierdzonych słów oraz przywracanie słownika wbudowanego bez utraty wpisów użytkownika.
- **Import i eksport słownika:** obsługa formatów JSON, CSV (RFC 4180, separator `,` lub `;`) oraz TXT (limity importu: 5 MB oraz 20 000 wpisów).
- **Punktacja i rozstrzyganie odpowiedzi spornych:** automatyczne sprawdzanie odpowiedzi (+15 pkt za jedyne poprawne słowo, +10 pkt za poprawne unikalne, +5 pkt za powtórzone, 0 pkt za brak lub błędną odpowiedź) oraz ręczne zatwierdzanie/odrzucanie sporów (w pokojach online większością głosów lub decyzją gospodarza).
- **Ranking lokalny:** zapis wyników najlepszych rozgrywek (maks. 100 wpisów) wyłącznie w pamięci przeglądarki.
- **PWA i praca offline:** instalacja jako aplikacja webowa (Progressive Web App) oraz działanie trybów lokalnych bez połączenia z internetem po pierwszym załadowaniu zasobów.

## Krótki opis projektu

> Polska gra słowna „Państwa Miasta” w klimacie zeszytu w kratkę. Graj solo z botami, na jednym urządzeniu, w pokojach online lub przez Bluetooth — z pełnym 32-literowym alfabetem, własnymi kategoriami, słownikiem IndexedDB, importem/eksportem CSV/JSON/TXT i lokalnym rankingiem.

## Instrukcja uruchomienia

### Wymagania środowiskowe
- **Bun** (zalecany menedżer pakietów — repozytorium zawiera `bun.lock`, z którego korzysta również workflow CI/CD).
- **Node.js 22** (zgodny z uruchomieniem testów `tsx --test` oraz serwera produkcyjnego `node dist/server.js`).

### Instalacja zależności

```bash
bun install --frozen-lockfile
```

### Uruchomienie deweloperskie

```bash
bun run dev
```

Serwer deweloperski startuje domyślnie na porcie `3000` (`http://localhost:3000`) i **nie wymaga** ręcznego ustawiania zmiennej `TRUST_PROXY`.

### Budowanie wersji produkcyjnej

Pełny build (frontend + serwer `dist/server.js`):

```bash
bun run build
NODE_ENV=production bun run start
```

Build wyłącznie statyczny (np. pod GitHub Pages):

```bash
VITE_BASE_PATH="/panstwa-miasta/" bun run build:pages
```

### Testy i kontrola typów

```bash
bun run lint   # kontrola typów TypeScript (tsc --noEmit)
bun run test   # testy jednostkowe i integracyjne (tsx --test tests/*.test.ts)
```

### Opcjonalne zmienne środowiskowe (`.env.example`)
- `TRUST_PROXY` — opcjonalna, domyślnie wyłączona (`false`). Ustawiaj wyłącznie w produkcji za zaufanym reverse proxy jako liczbę hopów (`1`–`10`, np. `TRUST_PROXY=1`). Nie ustawiaj wartości `true`.
- `VITE_BASE_PATH` — ścieżka bazowa dla hostingu statycznego (domyślnie `/`).
- `VITE_WS_URL` — zewnętrzny adres serwera WebSocket dla pokojów online przy hostingu statycznym.

## Znane ograniczenia

- **Web Bluetooth:** dostępny wyłącznie w zgodnych przeglądarkach (m.in. Chrome/Edge na desktopie i Androidzie) w kontekście HTTPS oraz wymaga zgodnego urządzenia GATT; w szczególności ograniczony lub niedostępny w iOS/Safari. Dwie zwykłe przeglądarki nie mogą nawiązać bezpośredniego połączenia serwer–klient przez samo Web Bluetooth API.
- **Zależność trybu online od serwera:** pokoje online wymagają działającego serwera WebSocket. Przy publikacji statycznej (np. GitHub Pages bez ustawionego `VITE_WS_URL`) niedostępne są pokoje online — nadal działają tryby lokalne.
- **Lokalne przechowywanie danych:** ranking, ustawienia, własne kategorie i słownik zapisywane są wyłącznie w przeglądarce (`localStorage`, `sessionStorage`, `IndexedDB`). Wyczyszczenie danych przeglądarki usuwa te dane.
- **Ograniczenia trybu offline:** tryb offline obejmuje funkcje lokalne po pierwszym załadowaniu aplikacji; pokoje online wymagają połączenia z siecią.
- **Ograniczenia pamięci serwera online:** pokoje są trzymane w pamięci RAM serwera i usuwane po ok. 2 godzinach bezczynności lub po restarcie serwera.
- **Fonty zewnętrzne:** kroje `DM Sans`, `Fraunces` i `IBM Plex Mono` ładowane są z Google Fonts (a następnie buforowane lokalnie przez PWA).

## Dokumentacja projektu

- [Licencja autorska (`LICENSE.md`)](LICENSE.md)
- [Regulamin korzystania (`REGULAMIN.md`)](REGULAMIN.md)
- [Informacja o prywatności (`POLITYKA-PRYWATNOSCI.md`)](POLITYKA-PRYWATNOSCI.md)
- [Licencje komponentów zewnętrznych (`THIRD-PARTY-LICENSES.md`)](THIRD-PARTY-LICENSES.md)
- [Historia zmian (`CHANGELOG.md`)](CHANGELOG.md)
- [Polityka słownika (`docs/polityka-slownika.md`)](docs/polityka-slownika.md)
