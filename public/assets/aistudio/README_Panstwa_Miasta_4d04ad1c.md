# Państwa Miasta — Retro Notes

**Wersja:** 0.9.0 (wydanie przedpremierowe)

Polska gra słowna „Państwa Miasta” w stylistyce papierowego zeszytu w kratkę. Aplikacja umożliwia rozgrywkę solo z botami, na jednym przekazywanym urządzeniu, w pokojach online oraz — w zgodnych przeglądarkach i urządzeniach — przez Bluetooth.

## Najważniejsze funkcje

- rozgrywka solo z botami;
- tryb „Podaj urządzenie” dla kilku graczy na jednym ekranie;
- pokoje online dołączane za pomocą krótkiego kodu;
- synchronizacja Bluetooth Web Bluetooth GATT w obsługiwanych środowiskach;
- konfigurowalna pula liter, w tym pełny alfabet polski;
- standardowe i własne kategorie;
- lokalny słownik oparty na IndexedDB z importem i eksportem JSON, CSV oraz TXT;
- lokalny ranking, punktacja i rozstrzyganie odpowiedzi spornych;
- możliwość instalacji jako PWA i korzystania z funkcji offline w zakresie obsługiwanym przez przeglądarkę.

## Status wydania

Wersja 0.9.0 jest oznaczona jako przedpremierowa. Przed wydaniem stabilnym należy wykonać pełną instalację zależności, kontrolę typów, testy, build produkcyjny oraz testy działania na docelowych hostingach i urządzeniach.

## Uruchomienie lokalne

Wymagany jest Node.js zgodny z używanymi wersjami Vite i TypeScript oraz Bun, ponieważ repozytorium zawiera `bun.lock`, a workflow CI używa instalacji z zamrożonym lockfile.

```bash
bun install --frozen-lockfile
bun run dev
```

Kontrole:

```bash
bun run lint
bun run test
bun run build
```

## Dokumenty

- [Licencja](LICENSE.md)
- [Regulamin](REGULAMIN.md)
- [Historia zmian](CHANGELOG.md)
- [Polityka słownika](docs/polityka-slownika.md)

## Ważne informacje

Aplikacja zapisuje część ustawień, ranking i dane słownika lokalnie w przeglądarce. W trybie online dane potrzebne do prowadzenia pokoju (np. nicki, stan gry i odpowiedzi) są przesyłane do serwera obsługującego dany pokój. Serwer usuwa nieaktywne pokoje po okresie bezczynności wynoszącym około dwóch godzin. Rzeczywisty zakres logowania połączeń może zależeć od dostawcy hostingu.

Moduł Bluetooth zależy od Web Bluetooth API i nie jest dostępny we wszystkich przeglądarkach ani systemach. W szczególności dostępność na iOS/Safari jest ograniczona.

Szczegóły licencji i zasad korzystania określają dokumenty `LICENSE.md` oraz `REGULAMIN.md`.
