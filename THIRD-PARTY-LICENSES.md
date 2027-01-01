# Licencje komponentów zewnętrznych — Państwa Miasta — Retro Notes

**Wersja aplikacji:** 0.9.0  
**Data weryfikacji:** 2027-01-01  
**Źródło danych:** pola `version`, `license` i `repository` odczytane bezpośrednio z zainstalowanych plików `node_modules/*/package.json` w bieżącym repozytorium (`bun.lock`).

> Prawa do poszczególnych bibliotek, narzędzi i fontów pozostają przy ich autorach i podmiotach trzecich. Własna licencja projektu (`LICENSE.md`) nie ogranicza uprawnień przyznawanych przez licencje poniższych komponentów.

## 1. Zależności bezpośrednie (`dependencies`)

| Biblioteka | Zainstalowana wersja | Licencja | Źródło informacji |
| --- | --- | --- | --- |
| `@google/genai` | `2.32.0` | `Apache-2.0` | `node_modules/@google/genai/package.json` (`https://github.com/googleapis/js-genai.git`) |
| `@tailwindcss/vite` | `4.3.5` | `MIT` | `node_modules/@tailwindcss/vite/package.json` (`https://github.com/tailwindlabs/tailwindcss.git`) |
| `@types/ws` | `8.18.2` | `MIT` | `node_modules/@types/ws/package.json` (`https://github.com/DefinitelyTyped/DefinitelyTyped.git`) |
| `@vitejs/plugin-react` | `6.4.0` | `MIT` | `node_modules/@vitejs/plugin-react/package.json` (`git+https://github.com/vitejs/vite-plugin-react.git`) |
| `dotenv` | `17.4.2` | `BSD-2-Clause` | `node_modules/dotenv/package.json` (`git://github.com/motdotla/dotenv.git`) |
| `express` | `4.22.3` | `MIT` | `node_modules/express/package.json` (`expressjs/express`) |
| `lucide-react` | `0.546.0` | `ISC` | `node_modules/lucide-react/package.json` (`https://github.com/lucide-icons/lucide.git`) |
| `react` | `19.3.1` | `MIT` | `node_modules/react/package.json` (`https://github.com/react/react.git`) |
| `react-dom` | `19.3.1` | `MIT` | `node_modules/react-dom/package.json` (`https://github.com/react/react.git`) |
| `vite` | `8.4.6` | `MIT` | `node_modules/vite/package.json` (`git+https://github.com/vitejs/vite.git`) |
| `ws` | `8.23.4` | `MIT` | `node_modules/ws/package.json` (`git+https://github.com/websockets/ws.git`) |

## 2. Zależności deweloperskie i narzędzia budowania (`devDependencies`)

| Biblioteka | Zainstalowana wersja | Licencja | Źródło informacji |
| --- | --- | --- | --- |
| `@types/express` | `4.17.25` | `MIT` | `node_modules/@types/express/package.json` (`https://github.com/DefinitelyTyped/DefinitelyTyped.git`) |
| `@types/node` | `22.20.8` | `MIT` | `node_modules/@types/node/package.json` (`https://github.com/DefinitelyTyped/DefinitelyTyped.git`) |
| `@types/react` | `19.3.4` | `MIT` | `node_modules/@types/react/package.json` (`https://github.com/DefinitelyTyped/DefinitelyTyped.git`) |
| `@types/react-dom` | `19.3.0` | `MIT` | `node_modules/@types/react-dom/package.json` (`https://github.com/DefinitelyTyped/DefinitelyTyped.git`) |
| `autoprefixer` | `10.7.1` | `MIT` | `node_modules/autoprefixer/package.json` (`postcss/autoprefixer`) |
| `esbuild` | `0.28.2` | `MIT` | `node_modules/esbuild/package.json` (`git+https://github.com/evanw/esbuild.git`) |
| `tailwindcss` | `4.3.5` | `MIT` | `node_modules/tailwindcss/package.json` (`https://github.com/tailwindlabs/tailwindcss.git`) |
| `tsx` | `4.23.18` | `MIT` | `node_modules/tsx/package.json` (`privatenumber/tsx`) |
| `typescript` | `7.1.2` | `Apache-2.0` | `node_modules/typescript/package.json` (`https://github.com/microsoft/TypeScript.git`) |
| `vite-plugin-pwa` | `2.0.0` | `MIT` | `node_modules/vite-plugin-pwa/package.json` (`git+https://github.com/vite-pwa/vite-plugin-pwa.git`) |

## 3. Podsumowanie wszystkich zainstalowanych pakietów (wraz z przechodnimi)

Automatyczna kontrola wszystkich **469** unikalnych par `nazwa@wersja` w `node_modules` wykazała brak pakietów z nieokreśloną licencją oraz brak licencji typu GPL/LGPL/AGPL/SSPL.

| Licencja | Liczba pakietów |
| --- | --- |
| `MIT` | 402 |
| `BSD-3-Clause` | 17 |
| `ISC` | 16 |
| `Apache-2.0` | 15 |
| `BlueOak-1.0.0` | 9 |
| `BSD-2-Clause` | 5 |
| `MPL-2.0` | 2 |
| `CC-BY-4.0` | 1 |
| `0BSD` | 1 |
| `(MIT OR CC0-1.0)` | 1 |

### Pakiety przechodnie na licencjach innych niż MIT / Apache-2.0 / ISC / BSD

| Biblioteka | Zainstalowana wersja | Licencja | Uwaga |
| --- | --- | --- | --- |
| `@isaacs/cliui` | `9.0.0` | `BlueOak-1.0.0` | Zależność narzędzi budowania |
| `caniuse-lite` | `1.0.30001835` | `CC-BY-4.0` | Zależność `autoprefixer` / Browserslist |
| `glob` | `11.1.0` | `BlueOak-1.0.0` | Zależność `vite-plugin-pwa` → `workbox-build` |
| `graceful-fs` | `4.2.12` | `BlueOak-1.0.0` | Zależność przechodnia narzędzi budowania |
| `jackspeak` | `4.2.3` | `BlueOak-1.0.0` | Zależność narzędzi budowania |
| `lightningcss` | `1.33.0` | `MPL-2.0` | Zależność budowania CSS |
| `lightningcss-linux-x64-gnu` | `1.33.0` | `MPL-2.0` | Natywny binariusz `lightningcss` dla Linux x64 |
| `lru-cache` | `11.6.8` | `BlueOak-1.0.0` | Zależność przechodnia narzędzi budowania |
| `minimatch` | `10.2.6` | `BlueOak-1.0.0` | Zależność `glob` |
| `minipass` | `7.1.3` | `BlueOak-1.0.0` | Zależność przechodnia narzędzi budowania |
| `package-json-from-dist` | `1.0.1` | `BlueOak-1.0.0` | Zależność przechodnia narzędzi budowania |
| `path-scurry` | `2.0.2` | `BlueOak-1.0.0` | Zależność przechodnia narzędzi budowania |
| `tslib` | `2.8.1` | `0BSD` | Biblioteka pomocnicza TypeScript |
| `type-fest` | `0.16.0` | `(MIT OR CC0-1.0)` | Definicje typów |

*Uwaga: `bun audit` raportuje także `minimatch@5.1.9` jako zagnieżdżoną zależność przechodnią w drzewie `vite-plugin-pwa > workbox-build > glob`.*

## 4. Fonty i zasoby ładowane zewnętrznie

| Zasób | Źródło ładowania | Status licencji |
| --- | --- | --- |
| `DM Sans` | `https://fonts.googleapis.com` / `fonts.gstatic.com` | **Wymaga weryfikacji** przed ewentualnym lokalnym osadzeniem (font ładowany zdalnie przez Google Fonts) |
| `Fraunces` | `https://fonts.googleapis.com` / `fonts.gstatic.com` | **Wymaga weryfikacji** przed ewentualnym lokalnym osadzeniem (font ładowany zdalnie przez Google Fonts) |
| `IBM Plex Mono` | `https://fonts.googleapis.com` / `fonts.gstatic.com` | **Wymaga weryfikacji** przed ewentualnym lokalnym osadzeniem (font ładowany zdalnie przez Google Fonts) |

## 5. Uwagi dla operatora

- Pakiet `@google/genai` znajduje się obecnie w `dependencies`, choć aktualny kod aplikacji nie wykonuje z niego wywołań.
- Informacja o licencjach powinna być aktualizowana przy każdej zmianie zależności w `package.json` / `bun.lock`.
