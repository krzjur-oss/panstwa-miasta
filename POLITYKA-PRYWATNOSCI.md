# Polityka prywatności — Państwa Miasta — Retro Notes

**Dotyczy wersji aplikacji:** 0.9.0 (wydanie przedpremierowe)  
**Data obowiązywania / aktualizacji:** 2027-01-01  
**Adres publiczny aplikacji:** https://krzjur-oss.github.io/panstwa-miasta/  
**Hosting publiczny:** GitHub Pages (statyczna wersja aplikacji, bez serwera gry online)  
**Operator / autor:** Krzysztof Jureczek  
**Kontakt:** kjureczek@proton.me

> Dokument opisuje rzeczywiste działanie aktualnego kodu aplikacji (`src/`, `server.ts`, `index.html`, `vite.config.ts`) oraz oficjalne zasady hostingu **GitHub Pages**. Dokument nie tworzy fikcyjnych okresów retencji ani pozornych deklaracji prawnych.

## 1. Najważniejsze informacje w skrócie

- Publiczna wersja udostępniana na **GitHub Pages** działa **wyłącznie lokalnie w przeglądarce** — nicki, odpowiedzi, wyniki rankingu i słownik użytkownika **nie są wysyłane na żaden serwer gry**.
- Aplikacja **nie posiada** kont użytkowników, logowania, reklam, zewnętrznej analityki ani własnych plików cookies śledzących.
- Podczas odwiedzenia strony dane techniczne połączenia (w tym adres IP) są przetwarzane przez dostawcę hostingu (**GitHub Pages**) oraz dostawcę fontów (**Google Fonts**) zgodnie z ich zasadami prywatności.

## 2. Dane zapisywane lokalnie w przeglądarce

Poniższe dane są przechowywane wyłącznie na urządzeniu użytkownika i nie są automatycznie wysyłane do operatora:

### `localStorage` (`src/lib/storage.ts`)
- `pm_retro_player_name_v1` — zapisana nazwa gracza (nick).
- `pm_retro_leaderboard_v1` — lokalny ranking rozgrywek (maksymalnie 100 zapisanych wyników: nick, tryb gry, wynik punktowy, liczba rund, średnia, statystyki słów, flaga wygranej, data zakończenia).
- `pm_retro_custom_categories_v1` — własne kategorie utworzone lub zaimportowane przez użytkownika (ID, nazwa, opis, przykładowe słowa).
- `pm_retro_letter_config_v1` — ustawienia puli liter (wybrane litery, kolejność losowania, traktowanie polskich znaków).
- `pm_retro_muted_v1` — ustawienie wyciszenia dźwięków.
- `pm_retro_auto_save_words_v1` — ustawienie automatycznego zapisywania zatwierdzonych słów do lokalnego słownika.

### `sessionStorage` (`src/App.tsx`)
- `pm_session_player_id` — losowy identyfikator sesji przeglądarki używany wyłącznie przy opcjonalnym łączeniu z pokojem online.

### `IndexedDB` (`src/lib/dictionaryDb.ts`)
- Baza `pm_retro_dictionary_db` (schemat w wersji `1`, wersja danych wbudowanego słownika `dict_version: 2`):
  - magazyn `words` — wbudowane hasła słownikowe (`built-in`), hasła dodane przez użytkownika (`user`) oraz zaimportowane (`imported`);
  - magazyn `meta` — metadane migracji słownika (`seeded_v1`, `dict_version`).

### Pamięć podręczna Service Worker / PWA (`vite.config.ts`)
- Statyczne zasoby aplikacji (HTML, JS, CSS, ikony, obrazy).
- Pamięć podręczna dla pobranych fontów (`google-fonts-cache`, `gstatic-fonts-cache`) oraz lokalnych obrazów (`local-images-cache`).

Użytkownik może usunąć te dane w dowolnym momencie w interfejsie aplikacji (np. czyszczenie rankingu, usuwanie wpisów słownika) lub w ustawieniach przeglądarki.

## 3. Hosting statyczny (GitHub Pages) i logi techniczne

Publiczna wersja aplikacji jest hostowana w usłudze **GitHub Pages** (GitHub, Inc.) pod adresem `https://krzjur-oss.github.io/panstwa-miasta/`:
- Zgodnie z oficjalną dokumentacją GitHub Pages adres IP osoby odwiedzającej stronę jest rejestrowany i przechowywany ze względów bezpieczeństwa, niezależnie od tego, czy użytkownik jest zalogowany w serwisie GitHub.
- Szczegółowe zasady przetwarzania danych technicznych oraz politykę prywatności hostingu opisuje **GitHub Privacy Statement**: https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement.
- Informacje o zbieraniu danych przez GitHub Pages: https://docs.github.com/en/pages/getting-started-with-github-pages/about-github-pages#data-collection.
- Operator aplikacji nie posiada dostępu do pełnych logów sieciowych GitHub Pages i nie ustala odrębnego okresu ich retencji.

## 4. Zewnętrzne fonty (Google Fonts)

- Plik `index.html` ładuje kroje pisma `DM Sans`, `Fraunces` oraz `IBM Plex Mono` z adresów `https://fonts.googleapis.com` oraz `https://fonts.gstatic.com`.
- Podczas pobierania fontów przeglądarka wysyła standardowe żądanie HTTP do serwerów Google (co obejmuje przekazanie m.in. adresu IP i nagłówków przeglądarki zgodnie z zasadami Google).
- Po pierwszym pobraniu pliki fontów mogą być zapisane lokalnie w pamięci podręcznej przeglądarki / PWA, ograniczając kolejne żądania sieciowe.

## 5. Tryb Bluetooth (Web Bluetooth GATT)

- W obsługiwanych przeglądarkach (w bezpiecznym kontekście HTTPS) tryb Bluetooth wymienia pakiety rundy (`START_ROUND`, `SUBMIT_ANSWERS`, `DISPUTE_DECISION`, `GAME_END`, w tym nick nadawcy i odpowiedzi) bezpośrednio między przeglądarką a wybranym przez użytkownika urządzeniem GATT, bez pośrednictwa serwera aplikacji.

## 6. Opcjonalny serwer online (wyłącznie self-hosting / zewnętrzne `VITE_WS_URL`)

Publiczne wdrożenie na **GitHub Pages nie uruchamia serwera gry online**. Jeżeli ktoś uruchomi aplikację samodzielnie z serwerem `server.ts` (lub skonfiguruje zewnętrzny `VITE_WS_URL`):
- Do serwera WebSocket (`/ws`) oraz endpointów `GET /api/health` i `GET /api/rooms/:code` przesyłane są dane niezbędne do rozgrywki: nick gracza, identyfikator sesji (`playerId`), token ponownego połączenia (`reconnectToken`), konfiguracja pokoju, status połączenia, odpowiedzi rundy (odseparowane od innych graczy aż do zakończenia rundy `ROUND_REVIEW`), głosy w sporach oraz punktacja.
- Serwer **nie posiada trwałej bazy danych** — pokoje są przechowywane wyłącznie w pamięci operacyjnej (RAM) procesu i automatycznie usuwane po ok. 2 godzinach bezczynności lub natychmiast po restarcie serwera.
- Kod serwera nie zapisuje własnych plików logów ani historii partii (wypisuje jedynie podstawowe komunikaty startu/błędów oraz ostrzeżenia konfiguracyjne, np. dla nieprawidłowego `TRUST_PROXY`).
- Operator samodzielnie hostowanej instancji odpowiada za poinformowanie jej użytkowników o swoim hostingu i retencji logów sieciowych.

## 7. Nieużywane zależności i brak śledzenia

- Pakiet `@google/genai` występuje w `package.json`, jednak aktualny kod aplikacji (`src/`, `server.ts`) **nie wywołuje** żadnych usług AI i nie przesyła tam danych użytkowników.
- Aplikacja nie stosuje narzędzi analitycznych, pikseli śledzących ani sieci reklamowych.

## 8. Zabezpieczenia techniczne

- W przeglądarce i kodzie serwera zastosowano m.in. walidację importowanych plików (limit 5 MB / 20 000 wpisów, parser CSV zgodny z RFC 4180), walidację konfiguracji liter i pakietów Bluetooth, ograniczenie rozmiaru wiadomości WebSocket (32 KB), kontrolę `Origin` i limit połączeń na IP (z domyślnym brakiem zaufania do nagłówków reverse proxy bez jawnego `TRUST_PROXY`), nagłówki `X-Content-Type-Options: nosniff` i `Referrer-Policy: strict-origin-when-cross-origin` oraz produkcyjne `Content-Security-Policy` bez `unsafe-eval`.
- Treść polityki prywatności, regulaminu i licencji wyświetlana w oknie podglądu aplikacji jest renderowana bez wstrzykiwania surowego HTML i dostępna także w trybie offline.

## 9. Kontakt w sprawach prywatności

W sprawach związanych z prywatnością, działaniem aplikacji lub dokumentacją możesz skontaktować się bezpośrednio z operatorem (**Krzysztof Jureczek**) pod adresem: **kjureczek@proton.me**.
