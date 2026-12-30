import { AppTab } from '../types/game.ts';

interface TopBarProps {
  activeTab: AppTab;
  inActiveGame: boolean;
  onSelectTab: (tab: AppTab) => void;
  onQuickStart: () => void;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string }> = [
  { id: 'play', label: 'Nowa gra' },
  { id: 'categories', label: 'Kategorie' },
  { id: 'dictionary', label: 'Słownik' },
  { id: 'ranking', label: 'Ranking' },
  { id: 'rules', label: 'Zasady' },
];

export function TopBar({
  activeTab,
  inActiveGame,
  onSelectTab,
  onQuickStart,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[rgba(35,39,46,0.12)] bg-[#FBF8F1]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onSelectTab('play')}
          className="font-display text-xl font-bold tracking-tight text-[#1E4D8C] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E4D8C]"
        >
          Państwa Miasta
        </button>

        <nav
          aria-label="Główna nawigacja"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E4D8C] ${
                  isActive
                    ? 'text-[#1E4D8C] font-semibold'
                    : 'text-[#58606D] hover:text-[#23272E]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute right-0 -bottom-[2px] left-0 h-[2px] bg-[#1E4D8C]" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onQuickStart}
            className="rounded-md bg-[#1E4D8C] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#173D70] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E4D8C]"
          >
            {inActiveGame ? 'Wróć do gry' : 'Szybka gra'}
          </button>
        </div>
      </div>

      {/* Kompaktowa nawigacja dla wąskich ekranów mobilnych */}
      <nav
        aria-label="Nawigacja mobilna"
        className="flex md:hidden items-center justify-between gap-2 border-t border-[rgba(35,39,46,0.08)] px-4 py-2 text-xs font-medium overflow-x-auto"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`px-2 py-1.5 whitespace-nowrap shrink-0 transition-colors ${
                isActive
                  ? 'text-[#1E4D8C] font-semibold underline underline-offset-4 decoration-2'
                  : 'text-[#58606D]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
