# Historia zmian (CHANGELOG)

Wszystkie istotne zmiany w aplikacji **Państwa Miasta — Retro Notes** będą dokumentowane w tym pliku.  
Format opiera się na konwencji [Keep a Changelog](https://keepachangelog.com/pl/1.0.0/) oraz numeracji wersji [SemVer](https://semver.org/lang/pl/).

## Zasady prowadzenia dla przyszłych wersji

- Każde nowe wydanie otrzymuje nagłówek `## [X.Y.Z] — RRRR-MM-DD`.
- Zmiany grupujemy wyłącznie w sekcjach: **Dodano**, **Zmieniono**, **Poprawiono**, **Zabezpieczenia**, **Dokumentacja**, **Usunięto**, **Znane ograniczenia**.
- Opisujemy wyłącznie zmiany faktycznie obecne w repozytorium (bez przypisywania starszych funkcji jako nowych).
- Numer wersji musi być spójny w `package.json`, `metadata.json`, `index.html`, `src/config/version.ts`, `README.md` oraz `CHANGELOG.md` (weryfikowane przez `tests/release.test.ts`).

---

## [0.9.0] — 2027-01-01 (wydanie przedpremierowe)

Pierwsze uporządkowane wydanie przedpremierowe aplikacji **Państwa Miasta — Retro Notes** przygotowane do publikacji i testów odbiorczych. Obejmuje aplikację działającą w trybach: *Solo z botami*, *Podaj urządzenie*, *Pokój online* (WebSocket) oraz *Bluetooth* (Web Bluetooth GATT), wraz z wcześniej wprowadzonymi funkcjami lokalnego rankingu, własnych kategorii, słownika IndexedDB i PWA.

### Dodano
- Jednolity moduł wersji aplikacji (`src/config/version.ts`), powiązany z `package.json` przez Vite `define` (`__APP_VERSION__`), oraz dyskretne wyświetlanie wersji (`v0.9.0`) w stopce aplikacji.
- Metadane wersji `0.9.0` w `metadata.json` oraz `<meta name="version" content="0.9.0" />` w `index.html`.
- Pakiet testów jednostkowych i integracyjnych (`npm test` / `bun run test` z użyciem `tsx --test tests/*.test.ts`), obejmujący m.in. alfabet i pulę liter, punktację i słownik, import/eksport CSV/JSON/TXT i błędy IndexedDB, Bluetooth, WebSocket, `TRUST_PROXY`, poufność odpowiedzi oraz spójność wersji wydania (`tests/release.test.ts`).
- Konfigurację CI GitHub Actions (`.github/workflows/deploy-pages.yml`) opartą wyłącznie na `bun.lock` (`bun install --frozen-lockfile`), obejmującą kontrolę typów, testy, weryfikację pełnego buildu oraz publikację statyczną GitHub Pages.

### Poprawiono
- Pełny polski alfabet w `src/lib/letterPool.ts` (32 litery: 9 samogłosek w tym `Ą` i `Ę` oraz 23 spółgłoski w tym `Ń`), z zachowaniem presetów `CLASSIC_POLISH_LETTERS` i `EASY_LETTERS` oraz wspólną walidacją `sanitizeLetterConfig()`.
- Parser CSV w `src/lib/dictionaryDb.ts` zgodny z RFC 4180 (obsługa cudzysłowów, `""`, separatorów `,` i `;`, wartości wieloliniowych oraz czytelne komunikaty błędów), limit rozmiaru 5 MB przed parsowaniem i limit 20 000 wpisów (także dla TXT).
- Przydzielanie unikalnych identyfikatorów kategorii podczas importu słownika, zapobiegające kolizjom slugów.
- Obsługę cyklu życia IndexedDB (`onblocked`, `onversionchange`, `onabort`, `finally db.close()`) oraz niedestrukcyjną migrację słownika (`dict_version: 2`, zachowującą wpisy `user` i `imported`).
- Klienta `OnlineRoomClient` (`src/lib/onlineClient.ts`): timeout połączenia (domyślnie 10 s), pełne czyszczenie zasobów i blokadę równoległych prób ponownego łączenia.
- Posortowanie wbudowanego słownika (`src/data/polishDictionary.ts`, 3 255 haseł w 10 kategoriach) ściśle w porządku alfabetycznym `pl-PL` bez usuwania istniejących haseł.
- Konfigurację zmiennej `TRUST_PROXY`: bezpieczna wartość domyślna `false`, obsługa wyłącznie jawnej liczby zaufanych proxy (`1`–`10`), odrzucanie wartości `true` i błędnych ciągów bez awarii serwera oraz zakomentowanie opcjonalnego wpisu w `.env.example`.
- Zgodność zależności `esbuild` (`^0.28.0`) z `vite@8.4.6`.

### Zabezpieczenia
- Poufność odpowiedzi w trybie *Pokój online*: serwer oddziela prywatny stan odpowiedzi (`privateAnswers`) od migawek wysyłanych do klientów i nie ujawnia treści odpowiedzi innych graczy aż do zakończenia rundy (`ROUND_REVIEW`).
- Nagłówki bezpieczeństwa na serwerze: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` oraz produkcyjne `Content-Security-Policy` (bez `unsafe-eval`, z `object-src 'none'` i `frame-ancestors 'none'`).
- Kontrola `Origin` oraz limit połączeń na adres IP w WebSocket zsynchronizowane z `TRUST_PROXY` (domyślnie bez zaufania do `X-Forwarded-Host` / `X-Forwarded-For`; odrzucanie `Origin: null` i schematów spoza `http:` / `https:`), a także zamykanie połączeń przekraczających limit wiadomości kodem `1008`.
- Wspólna walidacja liter i pakietów Bluetooth względem listy dozwolonych znaków polskiego alfabetu.

### Dokumentacja
- Uzupełniono `README.md` (pełny opis funkcji, wymagania, uruchomienie, testy, ograniczenia, odnośniki do dokumentów).
- Dodano autorską licencję niekomercyjną `LICENSE.md` oraz regulamin korzystania z aplikacji `REGULAMIN.md` z danymi autora i adresem publikacji GitHub Pages.
- Dodano `POLITYKA-PRYWATNOSCI.md` opracowaną na podstawie faktycznego działania kodu i zasad hostingu GitHub Pages oraz dyskretne linki w stopce aplikacji (*Prywatność · Regulamin · Licencja*) z oknem podglądu działającym również offline.
- Dodano `THIRD-PARTY-LICENSES.md` ze zweryfikowanym wykazem licencji wszystkich zależności.
- Dodano `docs/polityka-slownika.md` dokumentującą zasady klasyfikacji haseł słownikowych.

### Znane ograniczenia
- Tryb *Pokój online* wymaga działającego serwera WebSocket; przy publikacji wyłącznie statycznej (np. GitHub Pages bez zewnętrznego `VITE_WS_URL`) niedostępne jest tworzenie i dołączanie do pokojów online.
- Moduł *Bluetooth* wymaga przeglądarki obsługującej Web Bluetooth API w bezpiecznym kontekście HTTPS (ograniczona dostępność m.in. w iOS/Safari) oraz zgodnego urządzenia nadającego usługę GATT.
- Pokoje online przechowywane są wyłącznie w pamięci RAM serwera (wygasają po ok. 2 godzinach bezczynności lub po restarcie procesu).
- W zależnościach deweloperskich (`vite-plugin-pwa` → `workbox-build` → `glob` / `minimatch`) `bun audit` wykazuje 5 znanych podatności przechodnich (4 moderate, 1 low) bez bezpośredniego wpływu na uruchomiony serwer gry w runtime.
- Fonty (`DM Sans`, `Fraunces`, `IBM Plex Mono`) pobierane są zewnętrznie z Google Fonts.
