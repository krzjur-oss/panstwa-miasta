import { ExternalLink, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { LEGAL_DOC_LINKS, LEGAL_META, LegalDocId } from '../config/legalMeta.ts';
import { APP_RELEASE_STAGE, APP_VERSION } from '../config/version.ts';

interface LegalDocsModalProps {
  activeDoc: LegalDocId;
  onSelectDoc: (doc: LegalDocId) => void;
  onClose: () => void;
}

const DOC_TABS: LegalDocId[] = ['privacy', 'terms', 'license'];

function PrivacyContent() {
  return (
    <div className="space-y-5 text-sm leading-relaxed text-[#23272E]">
      <div className="border-b border-[rgba(35,39,46,0.12)] pb-3 text-xs font-mono text-[#58606D] space-y-1">
        <p>Wersja aplikacji: {APP_VERSION} ({APP_RELEASE_STAGE}) · Obowiązuje od: {LEGAL_META.effectiveDate}</p>
        <p>Hosting publiczny: GitHub Pages · Operator: {LEGAL_META.author} · Kontakt: {LEGAL_META.contact}</p>
      </div>

      <section className="space-y-2">
        <h3 className="font-display text-lg font-semibold text-[#23272E]">1. Najważniejsze informacje</h3>
        <p>
          Publiczna wersja aplikacji pod adresem{' '}
          <span className="font-mono text-xs break-all">{LEGAL_META.publicUrl}</span>{' '}
          działa wyłącznie lokalnie w przeglądarce. Nicki, odpowiedzi, wyniki rankingu oraz słownik użytkownika nie są wysyłane na żaden serwer gry.
        </p>
        <p>
          Aplikacja nie posiada kont użytkowników, logowania, reklam, zewnętrznej analityki ani własnych plików cookies śledzących.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-lg font-semibold text-[#23272E]">2. Dane zapisywane lokalnie</h3>
        <ul className="list-disc pl-5 space-y-1 text-[#374151]">
          <li>
            <strong>localStorage:</strong> nick gracza, ranking lokalny (maks. 100 wyników), własne kategorie, pula liter, wyciszenie dźwięku oraz ustawienie autozapisu słów.
          </li>
          <li>
            <strong>sessionStorage:</strong> tymczasowy identyfikator sesji używany wyłącznie przy opcjonalnym łączeniu z pokojem online.
          </li>
          <li>
            <strong>IndexedDB:</strong> baza <span className="font-mono text-xs">pm_retro_dictionary_db</span> (wbudowane hasła, wpisy użytkownika i zaimportowane oraz metadane migracji <span className="font-mono text-xs">dict_version: 2</span>).
          </li>
          <li>
            <strong>Service Worker (PWA):</strong> pamięć podręczna zasobów aplikacji, obrazów oraz pobranych fontów do działania offline.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-lg font-semibold text-[#23272E]">3. Hosting (GitHub Pages) i logi techniczne</h3>
        <p>
          Zgodnie z oficjalną dokumentacją GitHub Pages adres IP osoby odwiedzającej stronę jest rejestrowany i przechowywany ze względów bezpieczeństwa niezależnie od zalogowania w serwisie GitHub. Operator aplikacji nie posiada dostępu do pełnych logów sieciowych GitHub Pages i nie ustala odrębnego okresu ich retencji.
        </p>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          <a
            href={LEGAL_META.githubPrivacyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#1E4D8C] underline underline-offset-2 hover:text-[#173D70]"
          >
            GitHub Privacy Statement
          </a>
          <a
            href={LEGAL_META.githubPagesDocsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#1E4D8C] underline underline-offset-2 hover:text-[#173D70]"
          >
            Dokumentacja zbierania danych GitHub Pages
          </a>
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-lg font-semibold text-[#23272E]">4. Zewnętrzne fonty i Bluetooth</h3>
        <p>
          Kroje pisma <strong>DM Sans</strong>, <strong>Fraunces</strong> oraz <strong>IBM Plex Mono</strong> ładowane są z Google Fonts (<span className="font-mono text-xs">fonts.googleapis.com</span> / <span className="font-mono text-xs">fonts.gstatic.com</span>), co wiąże się ze standardowym żądaniem HTTP przeglądarki do serwerów Google. Po pobraniu fonty są buforowane lokalnie przez PWA.
        </p>
        <p>
          W trybie Bluetooth pakiety rundy wymieniane są bezpośrednio między przeglądarką a zgodnym urządzeniem GATT — bez udziału serwera aplikacji.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-lg font-semibold text-[#23272E]">5. Opcjonalny serwer online (self-hosting)</h3>
        <p>
          Publiczna wersja na GitHub Pages nie uruchamia serwera online. W samodzielnie hostowanej instancji z serwerem WebSocket pokoje (w tym nicki i odpowiedzi ukrywane przed innymi graczami do końca rundy) są trzymane wyłącznie w pamięci RAM i usuwane po ok. 2 godzinach bezczynności lub po restarcie serwera.
        </p>
      </section>
    </div>
  );
}

function TermsContent() {
  return (
    <div className="space-y-5 text-sm leading-relaxed text-[#23272E]">
      <div className="border-b border-[rgba(35,39,46,0.12)] pb-3 text-xs font-mono text-[#58606D] space-y-1">
        <p>Wersja regulaminu: {LEGAL_META.docVersion} · Aplikacja: {APP_VERSION} · Obowiązuje od: {LEGAL_META.effectiveDate}</p>
        <p>Operator: {LEGAL_META.author} · Kontakt: {LEGAL_META.contact}</p>
      </div>

      <section className="space-y-2">
        <h3 className="font-display text-lg font-semibold text-[#23272E]">§ 1. Przeznaczenie i zasady</h3>
        <p>
          „Państwa Miasta — Retro Notes” jest autorskim, niekomercyjnym projektem udostępnianym bezpłatnie. Korzystając z aplikacji, użytkownik zobowiązuje się używać jej zgodnie z prawem i jej przeznaczeniem oraz unikać treści naruszających prawa osób trzecich.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-lg font-semibold text-[#23272E]">§ 2. Wymagania i tryby gry</h3>
        <p>
          Na GitHub Pages dostępne są tryby lokalne: <strong>Solo z botami</strong>, <strong>Podaj urządzenie</strong> oraz <strong>Bluetooth</strong> (wymaga przeglądarki obsługującej Web Bluetooth API w kontekście HTTPS). Tryb <strong>Pokój online</strong> wymaga zewnętrznego serwera WebSocket (<span className="font-mono text-xs">VITE_WS_URL</span>).
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-lg font-semibold text-[#23272E]">§ 3. Dane lokalne i słowniki</h3>
        <p>
          Ustawienia, ranking (maks. 100 wpisów), własne kategorie i słownik zapisywane są lokalnie na urządzeniu użytkownika. Użytkownik odpowiada za treści dodawane i importowane (JSON, CSV, TXT; limity: 5 MB i 20 000 wpisów) oraz za własne kopie zapasowe.
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="font-display text-lg font-semibold text-[#23272E]">§ 4. Dostępność, kontakt i prawo właściwe</h3>
        <p>
          Aplikacja jest wydaniem przedpremierowym ({APP_VERSION}). Postanowienia regulaminu nie wyłączają odpowiedzialności ani praw użytkownika, których nie można ograniczyć na podstawie bezwzględnie obowiązującego prawa polskiego. Zgłoszenia błędów i uwagi można kierować na adres: {LEGAL_META.contact}.
        </p>
      </section>
    </div>
  );
}

function LicenseContent() {
  return (
    <div className="space-y-5 text-sm leading-relaxed text-[#23272E]">
      <div className="border-b border-[rgba(35,39,46,0.12)] pb-3 text-xs font-mono text-[#58606D] space-y-1">
        <p>Wersja licencji: {LEGAL_META.docVersion} · Program: {APP_VERSION} · Obowiązuje od: {LEGAL_META.effectiveDate}</p>
        <p>Autor / Licencjodawca: {LEGAL_META.author} · Kontakt: {LEGAL_META.contact}</p>
      </div>

      <section className="space-y-2">
        <h3 className="font-display text-lg font-semibold text-[#23272E]">Licencja autorska (niekomercyjna)</h3>
        <p>
          Program jest udostępniany bezpłatnie do użytku prywatnego i edukacyjnego. To licencja autorska o charakterze niekomercyjnym — nie jest to licencja open source (MIT/GPL).
        </p>
        <ul className="list-disc pl-5 space-y-1 text-[#374151]">
          <li>Dozwolone jest bezpłatne uruchamianie, użytek prywatny i edukacyjny oraz udostępnianie niezmodyfikowanej kopii z zachowaniem informacji o autorze i licencji.</li>
          <li>Bez pisemnej zgody autora zabroniona jest sprzedaż Programu, pobieranie opłat za dostęp, komercyjne wykorzystanie oraz rozpowszechnianie wersji zmodyfikowanych jako wydań oficjalnych.</li>
          <li>Modyfikacje dozwolone są wyłącznie na własny użytek prywatny lub edukacyjny.</li>
          <li>Komponenty zewnętrzne i fonty podlegają własnym licencjom (wykaz: <span className="font-mono text-xs">THIRD-PARTY-LICENSES.md</span>).</li>
          <li>Program udostępniany jest „AS IS” w zakresie dopuszczalnym przez prawo polskie.</li>
        </ul>
      </section>

      <p className="text-xs font-mono text-[#58606D] pt-1">
        © 2027 {LEGAL_META.author}. Wszelkie prawa zastrzeżone, z uwzględnieniem praw osób trzecich.
      </p>
    </div>
  );
}

export function LegalDocsModal({
  activeDoc,
  onSelectDoc,
  onClose,
}: LegalDocsModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const current = LEGAL_DOC_LINKS[activeDoc];

  useEffect(() => {
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const sourceUrl = `${LEGAL_META.repoUrl}/blob/main/${current.repoPath}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#23272E]/50 p-3 sm:p-6 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="graph-paper-sheet flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-md border border-[rgba(48,36,22,0.22)] bg-[#FBF8F1] shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[rgba(35,39,46,0.14)] px-5 py-4 sm:px-7">
          <div className="space-y-2">
            <h2
              id="legal-modal-title"
              className="font-display text-2xl font-bold text-[#23272E]"
            >
              {current.title}
            </h2>
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
              {DOC_TABS.map((docId) => {
                const active = docId === activeDoc;
                return (
                  <button
                    key={docId}
                    type="button"
                    onClick={() => onSelectDoc(docId)}
                    className={`pb-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4D8C] ${
                      active
                        ? 'border-b-2 border-[#1E4D8C] text-[#1E4D8C] font-semibold'
                        : 'text-[#58606D] hover:text-[#23272E]'
                    }`}
                  >
                    {LEGAL_DOC_LINKS[docId].label}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Zamknij dokument"
            className="rounded-md p-1.5 text-[#58606D] transition-colors hover:bg-[#EFE9DC] hover:text-[#23272E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4D8C]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7">
          {activeDoc === 'privacy' && <PrivacyContent />}
          {activeDoc === 'terms' && <TermsContent />}
          {activeDoc === 'license' && <LicenseContent />}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(35,39,46,0.12)] bg-[#F7F2E7] px-5 py-3 text-xs text-[#58606D] sm:px-7">
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-medium text-[#1E4D8C] underline underline-offset-2 hover:text-[#173D70]"
          >
            Pełna treść w repozytorium ({current.repoPath})
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[rgba(35,39,46,0.18)] bg-white px-3 py-1.5 font-medium text-[#23272E] transition-colors hover:bg-[#EFE9DC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4D8C]"
          >
            Zamknij
          </button>
        </div>
      </div>
    </div>
  );
}
