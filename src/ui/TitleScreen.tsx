import React, { useState } from 'react';
import { Play, RotateCw, SlidersHorizontal, Dices } from 'lucide-react';
import { DayLengthPreset, GameDifficulty, GatherRate, WorldConfig } from '../types/game';
import { PWAInstallButton } from './components/PWAInstallButton';

interface TitleScreenProps {
  hasSave: boolean;
  defaultConfig: WorldConfig;
  loadingAssets?: boolean;
  loadingProgress?: number;
  loadingLabel?: string;
  onContinue: () => void;
  onNewGame: (config: WorldConfig) => void;
}

const RATES: GatherRate[] = [1, 2, 5, 10];
const DIFFS: Array<{ id: GameDifficulty; label: string }> = [
  { id: 'peaceful', label: 'Мирный' },
  { id: 'normal', label: 'Обычный' },
  { id: 'hardcore', label: 'Хардкор' },
];
const DAYS: Array<{ id: DayLengthPreset; label: string }> = [
  { id: 'always_day', label: 'Всегда день' },
  { id: '15', label: '15 мин' },
  { id: '30', label: '30 мин' },
  { id: '60', label: '60 мин' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSave,
  defaultConfig,
  loadingAssets = false,
  loadingProgress = 100,
  loadingLabel = '',
  onContinue,
  onNewGame,
}) => {
  const [config, setConfig] = useState<WorldConfig>(defaultConfig);
  const [showWorldOpts, setShowWorldOpts] = useState(false);

  return (
    <div className="safe-area pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-5 sm:p-8">
      {/* Subtle left and bottom vignettes so the live 3D island orbit stays clear and hint text reads crisply */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'linear-gradient(105deg, rgba(16,14,12,0.78) 0%, rgba(16,14,12,0.34) 38%, rgba(16,14,12,0.0) 68%), linear-gradient(0deg, rgba(14,12,10,0.72) 0%, rgba(14,12,10,0.0) 14%)',
        }}
      />

      {/* Top empty/brand breathing space + optional settings pill */}
      <div className="flex items-start justify-end">
        <div className="pointer-events-auto">
          <PWAInstallButton compact />
        </div>
      </div>

      {/* Main Title Lockup + Actions anchored neatly so The Dome stands clearly above on portrait */}
      <div className="pointer-events-auto flex max-w-md flex-col gap-4 px-5 sm:px-0">
        {/* Bespoke inline SVG title lockup */}
        <div className="select-none">
          <svg
            viewBox="0 0 380 86"
            className="h-auto w-[275px] max-w-full sm:w-[360px]"
            role="img"
            aria-label="RUST MOBILE WEB"
          >
            {/* Geometric industrial hazard/gear emblem */}
            <g transform="translate(0, 8)">
              <rect x="0" y="0" width="66" height="66" rx="4" fill="#cd412b" />
              <path d="M0 52 L66 16 L66 66 L0 66 Z" fill="#a83220" opacity="0.55" />
              <circle cx="33" cy="33" r="19" fill="none" stroke="#181613" strokeWidth="7" />
              <circle cx="33" cy="33" r="8" fill="#ede6da" />
              <path d="M33 6 L39 14 L27 14 Z" fill="#181613" />
              <path d="M56 46 L46 47 L52 36 Z" fill="#181613" />
              <path d="M10 46 L14 36 L20 47 Z" fill="#181613" />
            </g>
            {/* Title typography */}
            <text
              x="82"
              y="50"
              fill="#ede6da"
              fontSize="52"
              fontWeight="900"
              letterSpacing="5"
              style={{
                fontFamily: '"Barlow Condensed", "Oswald", system-ui, sans-serif',
                paintOrder: 'stroke',
                stroke: '#12100e',
                strokeWidth: 4,
              }}
            >
              RUST
            </text>
            <rect x="82" y="58" width="232" height="2.5" fill="#cd412b" />
            <text
              x="82"
              y="76"
              fill="#d9822b"
              fontSize="16"
              fontWeight="700"
              letterSpacing="6.5"
              style={{ fontFamily: '"Barlow Condensed", system-ui, sans-serif' }}
            >
              MOBILE WEB · 3D
            </text>
          </svg>
        </div>

        {/* Primary Action Buttons */}
        <div className="flex flex-col gap-2.5 sm:max-w-[300px]">
          {hasSave && (
            <button
              type="button"
              onClick={onContinue}
              className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-sm border border-[#6c8e3c] bg-[#4c6926] px-6 text-lg font-bold tracking-widest text-[#ede6da] uppercase shadow-lg transition-colors hover:bg-[#5c7e30]"
            >
              <RotateCw className="h-5 w-5" />
              Продолжить
            </button>
          )}

          <button
            type="button"
            data-start="true"
            onClick={() => onNewGame(config)}
            className="flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-sm border border-[#ff7259]/40 bg-[#cd412b] px-6 text-xl font-extrabold tracking-widest text-[#ede6da] uppercase shadow-lg transition-colors hover:bg-[#e04f37]"
          >
            <Play className="h-5 w-5 fill-current" />
            Новая игра
          </button>

          <button
            type="button"
            onClick={() => setShowWorldOpts((v) => !v)}
            className="flex min-h-[42px] w-full items-center justify-between rounded-sm border border-[#d6c6ae]/20 bg-[#181613]/88 px-4 text-sm font-semibold tracking-wider text-[#d6c6ae] uppercase transition-colors hover:border-[#d6c6ae]/45 hover:text-white"
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#d9822b]" />
              Настройки мира
            </span>
            <span className="font-mono-num text-xs text-[#9f9688]">
              ×{config.gatherRate} · {config.seed}
            </span>
          </button>

          {loadingAssets && (
            <div className="rounded-sm border border-[#d9822b]/35 bg-[#181613]/92 px-3.5 py-2.5 shadow-lg">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold tracking-wider uppercase">
                <span className="text-[#d6c6ae]">Загрузка 3D-моделей{loadingLabel ? `: ${loadingLabel}` : ''}</span>
                <span className="font-mono-num text-[#d9822b]">{Math.max(0, Math.min(100, loadingProgress))}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#2a251f]">
                <div
                  className="h-full bg-[#cd412b] transition-all duration-150 ease-out"
                  style={{ width: `${Math.max(2, Math.min(100, loadingProgress))}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Collapsible World Settings Drawer */}
        {showWorldOpts && (
          <div className="scrollable-ui max-h-[42vh] w-full max-w-sm rounded-sm border border-[#d6c6ae]/22 bg-[#181613]/94 p-4 text-sm shadow-2xl">
            <div className="flex flex-col gap-3">
              {/* Seed */}
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="world-seed" className="text-xs font-bold tracking-wider text-[#9f9688] uppercase">
                  Seed карты
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="world-seed"
                    type="number"
                    value={config.seed}
                    onChange={(e) => setConfig({ ...config, seed: parseInt(e.target.value || '1', 10) || 1 })}
                    className="font-mono-num w-24 rounded-sm border border-[#d6c6ae]/25 bg-[#12100e] px-2 py-1 text-right text-sm text-[#ede6da]"
                  />
                  <button
                    type="button"
                    aria-label="Случайный seed"
                    onClick={() => setConfig({ ...config, seed: Math.floor(1000 + Math.random() * 8999) })}
                    className="flex h-8 w-8 items-center justify-center rounded-sm border border-[#d6c6ae]/25 bg-[#24211c] text-[#d9822b] hover:bg-[#322d26]"
                  >
                    <Dices className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Gather Rate */}
              <div className="flex flex-col gap-1">
                <span className="text-xs font-bold tracking-wider text-[#9f9688] uppercase">Рейты добычи</span>
                <div className="grid grid-cols-4 gap-1.5">
                  {RATES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setConfig({ ...config, gatherRate: r })}
                      className={`font-mono-num rounded-sm border py-1 text-xs font-bold ${
                        config.gatherRate === r
                          ? 'border-[#cd412b] bg-[#cd412b] text-white'
                          : 'border-[#d6c6ae]/20 bg-[#24211c] text-[#d6c6ae]'
                      }`}
                    >
                      ×{r}
                    </button>
                  ))}
                </div>
              </div>

              {/* Difficulty */}
              <div className="flex flex-col gap-1">
                <span className="text-xs font-bold tracking-wider text-[#9f9688] uppercase">Сложность</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {DIFFS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setConfig({ ...config, difficulty: d.id })}
                      className={`rounded-sm border py-1 text-xs font-bold uppercase ${
                        config.difficulty === d.id
                          ? 'border-[#d9822b] bg-[#d9822b] text-[#141311]'
                          : 'border-[#d6c6ae]/20 bg-[#24211c] text-[#d6c6ae]'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Day length */}
              <div className="flex flex-col gap-1">
                <span className="text-xs font-bold tracking-wider text-[#9f9688] uppercase">Длина суток</span>
                <div className="grid grid-cols-4 gap-1">
                  {DAYS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setConfig({ ...config, dayLength: d.id })}
                      className={`rounded-sm border py-1 text-[11px] font-bold ${
                        config.dayLength === d.id
                          ? 'border-[#3d8eb9] bg-[#3d8eb9] text-white'
                          : 'border-[#d6c6ae]/20 bg-[#24211c] text-[#d6c6ae]'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bots slider */}
              <div className="flex flex-col gap-1">
                <div className="flex justify-between text-xs">
                  <span className="font-bold tracking-wider text-[#9f9688] uppercase">Боты (Учёные и ИИ)</span>
                  <span className="font-mono-num font-bold text-[#ede6da]">{config.botCount}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={16}
                  value={config.botCount}
                  onChange={(e) => setConfig({ ...config, botCount: Number(e.target.value) })}
                  className="accent-[#cd412b]"
                />
              </div>

              {/* Decay toggle */}
              <label className="flex cursor-pointer items-center justify-between text-xs">
                <span className="font-bold tracking-wider text-[#9f9688] uppercase">Гниение построек (Decay)</span>
                <input
                  type="checkbox"
                  checked={config.decayEnabled}
                  onChange={(e) => setConfig({ ...config, decayEnabled: e.target.checked })}
                  className="h-4 w-4 accent-[#cd412b]"
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Single flat bottom control hint line */}
      <div className="rust-text-stroke flex flex-wrap items-center justify-between gap-2 px-4 text-xs tracking-wider text-[#ede6da]/80 uppercase sm:px-0">
        <span className="hidden sm:inline">
          WASD — движение · Мышь — обзор · ЛКМ — атака/добыча · E — действие · Tab — инвентарь · Q — крафт · M — карта
        </span>
        <span className="sm:hidden">
          Джойстик — ход · Свайп — обзор · Справа — бой и стройка
        </span>
        <span className="font-mono-num text-[#9f9688]">100% процедурный офлайн-мир</span>
      </div>
    </div>
  );
};
