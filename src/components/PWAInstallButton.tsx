import { Download, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 rounded border border-[#1E4D8C] bg-white/80 px-2.5 py-1 text-xs font-semibold text-[#1E4D8C] hover:bg-[#1E4D8C] hover:text-white transition-colors whitespace-nowrap"
      >
        <Download className="h-3.5 w-3.5" />
        Zainstaluj offline
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 rounded border border-[#1E4D8C] bg-white/80 px-2.5 py-1 text-xs font-semibold text-[#1E4D8C] hover:bg-[#1E4D8C] hover:text-white transition-colors whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          Zainstaluj na iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
            <div className="w-full max-w-sm rounded-md border border-[rgba(35,39,46,0.2)] bg-[#FBF8F1] p-6 shadow-xl space-y-4">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-lg font-bold text-[#23272E]">
                  Instalacja na iPhone / iPad
                </h3>
                <button
                  type="button"
                  aria-label="Zamknij"
                  onClick={() => setShowIOSGuide(false)}
                  className="text-[#58606D] hover:text-[#23272E]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="list-decimal list-inside space-y-1.5 text-sm text-[#58606D]">
                <li>
                  Naciśnij przycisk <strong className="text-[#23272E]">Udostępnij</strong> w pasku Safari.
                </li>
                <li>
                  Przewiń w dół i wybierz{' '}
                  <strong className="text-[#23272E]">Do ekranu głównego</strong>.
                </li>
                <li>
                  Po dodaniu gra otworzy się jak zwykła aplikacja i zadziała
                  bez internetu.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full rounded-md bg-[#1E4D8C] py-2 text-sm font-semibold text-white hover:bg-[#173D70]"
              >
                Zamknij
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
