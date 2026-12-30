import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      className="border-b border-[#9A6314]/30 bg-[#FDF6E7] px-4 py-2 text-center text-xs font-medium text-[#7A4D0D]"
    >
      <span className="inline-flex items-center gap-2">
        <WifiOff className="h-3.5 w-3.5 shrink-0" />
        <span>
          Tryb offline — tryby Solo z botami, Podaj urządzenie, Słownik
          IndexedDB, Kategorie i Ranking działają bez internetu. Pokoje online
          wymagają połączenia.
        </span>
      </span>
    </div>
  );
}
