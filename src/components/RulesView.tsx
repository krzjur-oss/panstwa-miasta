export function RulesView() {
  return (
    <div className="space-y-8 max-w-3xl animate-sheet-enter">
      <div className="space-y-2 border-b border-[rgba(35,39,46,0.14)] pb-5">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#23272E]">
          Zasady gry Państwa Miasta
        </h1>
        <p className="text-sm text-[#58606D]">
          Krótkie przypomnienie reguł punktacji, losowania liter oraz trybów
          rozgrywki.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-[#23272E]">
          01. Punktacja automatyczna i spory
        </h2>
        <div className="divide-y divide-[rgba(35,39,46,0.12)] border-y border-[rgba(35,39,46,0.12)] text-sm">
          <div className="flex items-baseline justify-between gap-4 py-3">
            <span className="font-medium text-[#23272E]">
              Jako jedyny poprawne słowo w kategorii
            </span>
            <span className="font-mono font-bold text-[#1D6F4E] tabular-nums shrink-0">
              +15 pkt
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-4 py-3">
            <span className="font-medium text-[#23272E]">
              Poprawne, niepowtórzone słowo
            </span>
            <span className="font-mono font-bold text-[#1E4D8C] tabular-nums shrink-0">
              +10 pkt
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-4 py-3">
            <span className="font-medium text-[#23272E]">
              Poprawne słowo powtórzone z innym graczem
            </span>
            <span className="font-mono font-bold text-[#58606D] tabular-nums shrink-0">
              +5 pkt
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-4 py-3">
            <span className="font-medium text-[#23272E]">
              Puste pole, zła litera początkowa lub słowo odrzucone
            </span>
            <span className="font-mono font-bold text-[#B9382C] tabular-nums shrink-0">
              0 pkt
            </span>
          </div>
        </div>
        <p className="text-sm text-[#58606D] leading-relaxed">
          Kategorie standardowe sprawdzane są automatycznie we wbudowanym
          polskim słowniku. Jeśli słowo nie znajduje się w słowniku lub pochodzi
          z własnej kategorii, trafia do ręcznej decyzji graczy (przyciski
          zatwierdź / odrzuć). W pokojach online decyzja zapada większością
          głosów lub potwierdzeniem gospodarza.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold text-[#23272E]">
          02. Losowanie z puli samogłosek i spółgłosek
        </h2>
        <p className="text-sm text-[#58606D] leading-relaxed">
          Przed rozpoczęciem partii gracze mogą włączać i wyłączać pojedyncze
          samogłoski oraz spółgłoski. Litery nie powtarzają się w ramach jednej
          gry, aż do wyczerpania puli. Dostępny jest też tryb naprzemiennego
          losowania (raz samogłoska, raz spółgłoska).
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold text-[#23272E]">
          03. Równy czas dla każdego gracza
        </h2>
        <p className="text-sm text-[#58606D] leading-relaxed">
          Czas rundy ustalany jest przed startem gry i jest identyczny dla
          wszystkich uczestników. W trybie „Podaj urządzenie” każdy gracz widzi
          ekran zasłony i otrzymuje pełny minutnik dopiero po kliknięciu
          gotowości.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold text-[#23272E]">
          04. Gra ze znajomymi i ograniczenie Bluetooth
        </h2>
        <p className="text-sm text-[#58606D] leading-relaxed">
          Tryb „Pokój online” działa na każdym telefonie i komputerze przez
          krótki 5-znakowy kod. Moduł „Bluetooth” obsługuje profil Web Bluetooth
          GATT w zgodnych przeglądarkach (Chrome/Edge na komputerze i
          Androidzie). Ze względu na ograniczenia przeglądarek webowych i iOS
          Safari, dwie zwykłe przeglądarki nie mogą nawiązać bezpośredniego
          połączenia Bluetooth serwer–klient — w takim przypadku skorzystaj z
          kodu pokoju online lub podawania urządzenia.
        </p>
      </section>
    </div>
  );
}
