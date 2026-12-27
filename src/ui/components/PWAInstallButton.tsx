import React, { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);
    const ua = window.navigator.userAgent;
    setIsIos(/iPad|iPhone|iPod/.test(ua) && !(window as Window & { MSStream?: unknown }).MSStream);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (isStandalone || (!deferredPrompt && !isIos)) return null;

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const res = await deferredPrompt.userChoice;
      if (res.outcome === 'accepted') setDeferredPrompt(null);
    } else if (isIos) {
      setShowIosGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleInstall}
        className={`flex min-h-[42px] items-center justify-center gap-2 rounded-sm border border-[#d6c6ae]/30 bg-[#24211c]/92 px-3.5 text-sm font-semibold tracking-wide text-[#ede6da] uppercase transition-colors hover:border-[#d9822b] hover:bg-[#322d26] ${
          compact ? 'px-2.5 text-xs' : ''
        }`}
      >
        <Download className="h-4 w-4 text-[#d9822b]" />
        <span>Установить</span>
      </button>

      {showIosGuide && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4">
          <div className="relative w-full max-w-sm rounded-sm border border-[#d6c6ae]/25 bg-[#181613] p-5 text-[#ede6da] shadow-2xl">
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              aria-label="Закрыть"
              className="absolute top-3 right-3 rounded-sm p-1 text-[#9f9688] hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="mb-2 text-lg font-bold tracking-wide uppercase text-[#d9822b]">
              Установка на iOS
            </h3>
            <p className="font-ui text-sm leading-relaxed text-[#d6c6ae]">
              Нажмите кнопку{' '}
              <span className="inline-flex items-center gap-1 rounded bg-[#2a2621] px-1.5 py-0.5 font-semibold text-white">
                <Share className="h-3.5 w-3.5" /> Поделиться
              </span>{' '}
              внизу Safari, затем выберите{' '}
              <span className="font-semibold text-white">«На экран «Домой»»</span> для игры в полноэкранном режиме.
            </p>
          </div>
        </div>
      )}
    </>
  );
};
