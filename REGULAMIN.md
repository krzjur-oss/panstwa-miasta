# Regulamin korzystania z aplikacji „Państwa Miasta — Retro Notes”

**Wersja regulaminu:** 1.0  
**Dotyczy aplikacji w wersji:** 0.9.0 (wydanie przedpremierowe)  
**Data wejścia w życie:** 2027-01-01  
**Adres publiczny aplikacji:** https://krzjur-oss.github.io/panstwa-miasta/  
**Autor / operator aplikacji:** Krzysztof Jureczek  
**Kontakt:** kjureczek@proton.me

> Dokument nie zakłada prowadzenia działalności gospodarczej przez autora. Zasady zapisywania danych na urządzeniu oraz przetwarzania technicznego przez hosting opisuje [`POLITYKA-PRYWATNOSCI.md`](POLITYKA-PRYWATNOSCI.md).

## § 1. Przeznaczenie aplikacji i postanowienia ogólne

1. Regulamin określa zasady korzystania z aplikacji „Państwa Miasta — Retro Notes” (dalej: „Aplikacja”), udostępnianej statycznie pod adresem https://krzjur-oss.github.io/panstwa-miasta/.
2. Aplikacja jest autorskim, niekomercyjnym projektem udostępnianym bezpłatnie przez Krzysztof Jureczek, kontakt: kjureczek@proton.me.
3. Aplikacja służy do prowadzenia klasycznej polskiej gry słownej „Państwa Miasta”.
4. Korzystanie z Aplikacji oznacza zapoznanie się z niniejszym Regulaminem. Osoba nieakceptująca jego postanowień powinna zaprzestać korzystania z Aplikacji.

## § 2. Wymagania techniczne

1. Do korzystania z Aplikacji wymagane są urządzenie z aktualną przeglądarką internetową oraz — przy pierwszym pobraniu zasobów i fontów — dostęp do internetu.
2. Po pierwszym załadowaniu Aplikacja może działać offline jako PWA (Progressive Web App) w zakresie trybów lokalnych. Zakres działania offline zależy od przeglądarki, pojemności pamięci urządzenia oraz zapisanych zasobów.
3. Tryb Bluetooth wymaga przeglądarki i systemu obsługujących Web Bluetooth API, bezpiecznego kontekstu HTTPS (lub `localhost`) oraz wyraźnej zgody użytkownika na wybór urządzenia. Funkcja nie jest dostępna we wszystkich środowiskach (m.in. ograniczona obsługa w iOS / Safari oraz brak bezpośredniego połączenia serwer–klient między dwiema zwykłymi przeglądarkami).
4. Publiczna wersja na **GitHub Pages** działa w trybie statycznym bez serwera online. Tryb „Pokój online” wymaga własnego serwera WebSocket lub skonfigurowania zewnętrznego adresu `VITE_WS_URL`.

## § 3. Zasady korzystania

1. Użytkownik zobowiązuje się korzystać z Aplikacji zgodnie z obowiązującym prawem, niniejszym Regulaminem oraz jej przeznaczeniem.
2. Zabronione jest podejmowanie działań zakłócających działanie Aplikacji, hostingu lub (w przypadku wdrożeń z serwerem WebSocket) rozgrywki innych uczestników, w szczególności: przeciążanie usług, omijanie limitów połączeń i wiadomości lub wykorzystywanie błędów technicznych w sposób naruszający prawa innych osób.
3. Użytkownik powinien stosować nazwy graczy (nicki) oraz wpisywać odpowiedzi i hasła słownikowe, które nie naruszają przepisów prawa ani dóbr osobistych osób trzecich.
4. W przypadku wdrożeń z aktywnym serwerem online operator danej instancji może ograniczyć lub zablokować połączenie w razie nadużyć, przekroczenia limitów technicznych, zagrożenia bezpieczeństwa albo awarii.

## § 4. Tryby gry

Aplikacja obsługuje następujące tryby rozgrywki:
1. **Solo z botami** — lokalna rozgrywka przeciwko wbudowanym przeciwnikom komputerowym (3 poziomy trudności), dostępna na GitHub Pages.
2. **Podaj urządzenie** — lokalna rozgrywka dla wielu graczy na jednym urządzeniu z ekranem zasłony między turami, dostępna na GitHub Pages.
3. **Bluetooth** — tryb wykorzystujący Web Bluetooth GATT do wymiany pakietów rundy ze zgodnym urządzeniem nadającym usługę GATT w obsługiwanych przeglądarkach.
4. **Pokój online (opcjonalny / self-hosting)** — rozgrywka wieloosobowa przez WebSocket, niedostępna na statycznym GitHub Pages bez zewnętrznego serwera (`VITE_WS_URL`).

## § 5. Funkcjonowanie pokoi online (wyłącznie przy samodzielnym hostingu z serwerem)

1. W instalacjach uruchomionych z serwerem WebSocket gospodarz tworzy pokój, ustala konfigurację rundy i przekazuje krótki kod pokoju pozostałym uczestnikom (maks. 12 graczy w pokoju, maks. 500 pokoi w procesie serwera).
2. Pokoje istnieją wyłącznie w pamięci operacyjnej (RAM) procesu serwera. Nieaktywne pokoje są automatycznie usuwane po ok. 2 godzinach bezczynności. Restart serwera kończy aktywne pokoje.
3. Treść odpowiedzi graczy w fazie pisania (`PLAYING`) nie jest rozsyłana do pozostałych uczestników aż do zakończenia rundy (`ROUND_REVIEW`).
4. W razie rozbieżności w odpowiedziach spornych decyzję podejmują uczestnicy przez głosowanie większościowe lub gospodarz pokoju.

## § 6. Przesyłanie danych i prywatność

1. W publicznej wersji na **GitHub Pages** dane rozgrywki (nicki, odpowiedzi, ranking, słownik) nie są przesyłane na żaden serwer gry — pozostają wyłącznie lokalnie na urządzeniu użytkownika.
2. W opcjonalnych wdrożeniach z serwerem WebSocket przesyłane są wyłącznie dane niezbędne do obsługi pokoju; użytkownik nie powinien wpisywać w nickach, odpowiedziach ani kategoriach haseł, danych logowania ani informacji poufnych.
3. Szczegółowe informacje o danych lokalnych, logowaniu technicznym przez GitHub Pages oraz zewnętrznych fontach Google Fonts zawiera dokument [`POLITYKA-PRYWATNOSCI.md`](POLITYKA-PRYWATNOSCI.md).

## § 7. Lokalne przechowywanie ustawień, rankingu i słownika

1. Aplikacja przechowuje lokalnie w przeglądarce (`localStorage`, `sessionStorage`, `IndexedDB` oraz pamięć podręczna Service Worker) ustawienia gry, nazwę gracza, własne kategorie, lokalny ranking (maks. 100 zapisanych wyników) oraz lokalny słownik haseł.
2. Dane lokalne pozostają na urządzeniu użytkownika do momentu ich usunięcia w interfejsie Aplikacji, wyczyszczenia danych przeglądarki lub odinstalowania Aplikacji.
3. Użytkownik samodzielnie odpowiada za wykonywanie kopii zapasowych własnych kategorii i wpisów słownika.
4. Operator nie ma dostępu do danych przechowywanych wyłącznie lokalnie na urządzeniu użytkownika.

## § 8. Importowanie i eksportowanie słowników

1. Użytkownik może eksportować i importować słownik w formatach JSON, CSV oraz TXT (limity pliku importu: 5 MB oraz 20 000 wpisów).
2. Importowany plik jest walidowany lokalnie w przeglądarce. Uszkodzony lub niepoprawny format pliku może uniemożliwić import i wyświetlić komunikat o błędzie.
3. Operator nie odpowiada za treść ani poprawność merytoryczną zewnętrznych plików importowanych przez użytkownika.

## § 9. Odpowiedzialność użytkownika za dodawane treści

1. Użytkownik ponosi odpowiedzialność za treści wprowadzane do własnych kategorii, lokalnego słownika, nicków oraz odpowiedzi w trakcie rozgrywki.
2. Użytkownik nie powinien dodawać treści bezprawnych, obraźliwych, naruszających prawa autorskie ani dobra osobiste osób trzecich.

## § 10. Prawa autorskie

1. Kod źródłowy oraz elementy autorskie Aplikacji podlegają ochronie prawnej na zasadach określonych w pliku [`LICENSE.md`](LICENSE.md).
2. Biblioteki, narzędzia i fonty podmiotów trzecich podlegają własnym licencjom wskazanym w pliku [`THIRD-PARTY-LICENSES.md`](THIRD-PARTY-LICENSES.md).
3. Korzystanie z Aplikacji nie przenosi na użytkownika praw autorskich do Aplikacji.

## § 11. Dostępność aplikacji i ograniczenia techniczne

1. Aplikacja ma charakter wydania przedpremierowego (0.9.0) i jest rozwijana niekomercyjnie.
2. Operator nie gwarantuje nieprzerwanej dostępności hostingu GitHub Pages, braku błędów ani pełnej zgodności ze wszystkimi urządzeniami i przeglądarkami.
3. Aplikacja może być czasowo niedostępna z powodu prac technicznych, aktualizacji lub przerw w działaniu dostawcy hostingu.
4. Żadne postanowienie Regulaminu nie ogranicza odpowiedzialności ani praw użytkownika w zakresie, w jakim nie można ich wyłączyć lub ograniczyć na podstawie bezwzględnie obowiązujących przepisów prawa polskiego.

## § 12. Reklamacje i kontakt

1. Uwagi dotyczące działania Aplikacji, zgłoszenia błędów oraz reklamacje można kierować na adres: kjureczek@proton.me.
2. Zgłoszenie powinno w miarę możliwości zawierać opis problemu, numer wersji Aplikacji (widoczny w stopce), nazwę przeglądarki i systemu operacyjnego oraz kroki pozwalające odtworzyć sytuację.
3. W zgłoszeniu nie należy przesyłać haseł ani innych danych poufnych.

## § 13. Aktualizacje Regulaminu i prawo właściwe

1. Operator może aktualizować Regulamin w przypadku zmian funkcjonalności Aplikacji, sposobu jej hostowania lub obowiązujących przepisów prawa.
2. Aktualna wersja Regulaminu jest dostępna w aplikacji (link w stopce) oraz w repozytorium pod adresem: https://github.com/krzjur-oss/panstwa-miasta/blob/main/REGULAMIN.md.
3. Niniejszy Regulamin obowiązuje od `2027-01-01`.
4. Do Regulaminu stosuje się prawo polskie, z poszanowaniem bezwzględnie obowiązujących przepisów chroniących użytkowników.
