import React, { useEffect, useState } from 'react';
import { Home, Maximize2, Minimize2, Play, Save, Smartphone, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { ControlMode, GameSettings, GraphicsQuality } from '../types/game';
import { PWAInstallButton } from './components/PWAInstallButton';

interface SettingsModalProps {
  settings: GameSettings;
  lastSavedAt: number | null;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onSave: () => void;
  onResetSave: () => void;
  onResume: () => void;
  onReturnToTitle: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  lastSavedAt,
  onUpdate,
  onSave,
  onResetSave,
  onResume,
  onReturnToTitle,
}) => {
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const syncFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFs);
    return () => document.removeEventListener('fullscreenchange', syncFs);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const savedLabel = lastSavedAt
    ? new Date(lastSavedAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : 'Ещё не сохранялось';

  return (
    <div className="safe-area fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-sm border border-[#d6c6ae]/25 bg-[#181613] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#d6c6ae]/15 px-5 py-3.5">
          <div>
            <h2 className="text-xl font-extrabold tracking-widest uppercase text-[#ede6da]">
              Пауза и настройки
            </h2>
            <p className="font-mono-num text-[11px] text-[#9f9688]">
              Последнее сохранение: {savedLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onResume}
            aria-label="Закрыть и продолжить"
            className="rounded-sm p-1.5 text-[#9f9688] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="scrollable-ui flex-1 space-y-4 p-5 text-sm">
          {/* Quick actions */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-sm bg-[#cd412b] font-bold tracking-wider uppercase text-white hover:bg-[#e04f37]"
            >
              <Play className="h-4 w-4 fill-current" />
              Продолжить
            </button>
            <button
              type="button"
              onClick={onSave}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-sm border border-[#6c8e3c] bg-[#36471f] font-bold tracking-wider uppercase text-[#ede6da] hover:bg-[#445927]"
            >
              <Save className="h-4 w-4" />
              Сохранить
            </button>
          </div>

          {/* Graphics */}
          <div className="space-y-2.5 rounded-sm border border-[#d6c6ae]/14 bg-[#201d19] p-3.5">
            <div className="text-xs font-bold tracking-widest uppercase text-[#d9822b]">Графика</div>
            <div className="grid grid-cols-3 gap-1.5">
              {([
                { id: 'low', label: 'Низкое' },
                { id: 'medium', label: 'Среднее' },
                { id: 'high', label: 'Высокое' },
              ] as Array<{ id: GraphicsQuality; label: string }>).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onUpdate({ graphics: g.id })}
                  className={`rounded-sm border py-1.5 text-xs font-bold uppercase ${
                    settings.graphics === g.id
                      ? 'border-[#cd412b] bg-[#cd412b] text-white'
                      : 'border-[#d6c6ae]/18 bg-[#161412] text-[#d6c6ae]'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs text-[#d6c6ae]">Дальность прорисовки</span>
              <span className="font-mono-num text-xs text-[#ede6da]">{settings.viewDistance} м</span>
            </div>
            <input
              type="range"
              min={180}
              max={520}
              step={20}
              value={settings.viewDistance}
              onChange={(e) => onUpdate({ viewDistance: Number(e.target.value) })}
              className="w-full accent-[#cd412b]"
            />

            <div className="flex flex-wrap gap-4 pt-1 text-xs">
              <label className="flex cursor-pointer items-center gap-2 text-[#d6c6ae]">
                <input
                  type="checkbox"
                  checked={settings.shadows}
                  onChange={(e) => onUpdate({ shadows: e.target.checked })}
                  className="h-4 w-4 accent-[#cd412b]"
                />
                Тени
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-[#d6c6ae]">
                <input
                  type="checkbox"
                  checked={settings.showFps}
                  onChange={(e) => onUpdate({ showFps: e.target.checked })}
                  className="h-4 w-4 accent-[#cd412b]"
                />
                Счётчик FPS
              </label>
            </div>
          </div>

          {/* Audio */}
          <div className="space-y-2 rounded-sm border border-[#d6c6ae]/14 bg-[#201d19] p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold tracking-widest uppercase text-[#d9822b]">Звук</span>
              <button
                type="button"
                onClick={() => onUpdate({ muted: !settings.muted })}
                className="flex items-center gap-1 rounded-sm border border-[#d6c6ae]/20 bg-[#161412] px-2 py-1 text-xs text-[#ede6da]"
              >
                {settings.muted ? <VolumeX className="h-3.5 w-3.5 text-[#cd412b]" /> : <Volume2 className="h-3.5 w-3.5 text-[#6c8e3c]" />}
                {settings.muted ? 'Выключен' : 'Включён'}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) => onUpdate({ masterVolume: Number(e.target.value) })}
              className="w-full accent-[#cd412b]"
            />
          </div>

          {/* Controls & HUD */}
          <div className="space-y-2.5 rounded-sm border border-[#d6c6ae]/14 bg-[#201d19] p-3.5">
            <div className="text-xs font-bold tracking-widest uppercase text-[#d9822b]">Управление и HUD</div>
            <div className="grid grid-cols-3 gap-1.5">
              {([
                { id: 'auto', label: 'Авто' },
                { id: 'mobile', label: 'Смартфон' },
                { id: 'pc', label: 'ПК' },
              ] as Array<{ id: ControlMode; label: string }>).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdate({ controlMode: m.id })}
                  className={`rounded-sm border py-1.5 text-xs font-bold uppercase ${
                    settings.controlMode === m.id
                      ? 'border-[#3d8eb9] bg-[#3d8eb9] text-white'
                      : 'border-[#d6c6ae]/18 bg-[#161412] text-[#d6c6ae]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs text-[#d6c6ae]">Чувствительность</span>
              <span className="font-mono-num text-xs text-[#ede6da]">{settings.sensitivity.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={0.3}
              max={3.0}
              step={0.1}
              value={settings.sensitivity}
              onChange={(e) => onUpdate({ sensitivity: Number(e.target.value) })}
              className="w-full accent-[#cd412b]"
            />

            <div className="flex items-center justify-between">
              <span className="text-xs text-[#d6c6ae]">Масштаб HUD</span>
              <span className="font-mono-num text-xs text-[#ede6da]">{Math.round(settings.hudScale * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.3}
              step={0.05}
              value={settings.hudScale}
              onChange={(e) => onUpdate({ hudScale: Number(e.target.value) })}
              className="w-full accent-[#cd412b]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#d6c6ae]">
                <input
                  type="checkbox"
                  checked={settings.invertY}
                  onChange={(e) => onUpdate({ invertY: e.target.checked })}
                  className="h-4 w-4 accent-[#cd412b]"
                />
                Инверсия оси Y
              </label>

              <button
                type="button"
                onClick={toggleFullscreen}
                className="flex min-h-[36px] items-center gap-1.5 rounded-sm border border-[#d6c6ae]/22 bg-[#161412] px-3 text-xs font-bold uppercase text-[#ede6da] hover:border-[#d9822b]"
              >
                {isFullscreen ? <Minimize2 className="h-3.5 w-3.5 text-[#d9822b]" /> : <Maximize2 className="h-3.5 w-3.5 text-[#d9822b]" />}
                {isFullscreen ? 'Выйти из полного' : 'Полный экран'}
              </button>
            </div>
            <div className="flex items-center gap-1.5 pt-1 text-[11px] text-[#9f9688] sm:hidden">
              <Smartphone className="h-3.5 w-3.5 shrink-0 text-[#3d8eb9]" />
              <span>Для максимального обзора удобно повернуть смартфон горизонтально.</span>
            </div>
          </div>

          <PWAInstallButton />
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#d6c6ae]/15 px-5 py-3">
          {!confirmWipe ? (
            <button
              type="button"
              onClick={() => setConfirmWipe(true)}
              className="flex min-h-[38px] items-center gap-1.5 rounded-sm border border-[#cd412b]/40 px-3 text-xs font-bold uppercase text-[#e07060] hover:bg-[#cd412b]/15"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Вайп сохранения
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onResetSave();
                  setConfirmWipe(false);
                }}
                className="min-h-[38px] rounded-sm bg-[#cd412b] px-3 text-xs font-bold uppercase text-white"
              >
                Подтвердить
              </button>
              <button
                type="button"
                onClick={() => setConfirmWipe(false)}
                className="min-h-[38px] rounded-sm border border-[#d6c6ae]/25 px-2.5 text-xs text-[#d6c6ae]"
              >
                Отмена
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onReturnToTitle}
            className="flex min-h-[38px] items-center gap-1.5 rounded-sm border border-[#d6c6ae]/25 bg-[#24211c] px-4 text-xs font-bold uppercase text-[#ede6da] hover:bg-[#322d26]"
          >
            <Home className="h-3.5 w-3.5" />
            В меню
          </button>
        </div>
      </div>
    </div>
  );
};
