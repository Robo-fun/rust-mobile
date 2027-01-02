import React, { useRef, useState } from 'react';
import {
  Bomb,
  Box,
  Crosshair,
  Flame,
  Hammer,
  Maximize2,
  Minimize2,
  RotateCcw,
  ScanSearch,
  Sliders,
  Sparkles,
  Zap,
} from 'lucide-react';
import { PAL, sharedPalette } from '../voxel/palette';
import { EngineSnapshot, ToolKind } from '../voxel/types';

interface PlayHudProps {
  snap: EngineSnapshot;
  onSetTool: (t: ToolKind) => void;
  onSetBuildPalette: (id: number) => void;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onPrimary: () => void;
  onDetonate: () => void;
  onJump: () => void;
  onToggleFullscreen: () => void;
  onOpenEditor: () => void;
  onResetWorld: () => void;
}

const BUILD_SWATCHES = [
  PAL.BRICK_RED,
  PAL.CONCRETE_LIGHT,
  PAL.WOOD_PLANK,
  PAL.ROOF_TERRACOTTA,
  PAL.STEEL_MID,
  PAL.GLASS_SKY,
  PAL.LAMP_WARM,
  PAL.BARREL_RED,
];

const TOOLS: Array<{ id: ToolKind; key: string; label: string; icon: React.ReactNode }> = [
  { id: 'rpg', key: '1', label: 'RPG', icon: <Flame className="h-3.5 w-3.5" /> },
  { id: 'rifle', key: '2', label: 'АВТ', icon: <Zap className="h-3.5 w-3.5" /> },
  { id: 'c4', key: '3', label: 'C4', icon: <Bomb className="h-3.5 w-3.5" /> },
  { id: 'hammer', key: '4', label: 'Кувал.', icon: <Hammer className="h-3.5 w-3.5" /> },
  { id: 'build', key: '5', label: 'Блок', icon: <Box className="h-3.5 w-3.5" /> },
  { id: 'inspect', key: '6', label: 'Скан', icon: <ScanSearch className="h-3.5 w-3.5" /> },
];

export const PlayHud: React.FC<PlayHudProps> = ({
  snap,
  onSetTool,
  onSetBuildPalette,
  onMove,
  onLook,
  onPrimary,
  onDetonate,
  onJump,
  onToggleFullscreen,
  onOpenEditor,
  onResetWorld,
}) => {
  const joyRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const joyPtr = useRef<number | null>(null);
  const lookPtr = useRef<{ id: number; x: number; y: number } | null>(null);

  const updateJoy = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.42;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / maxR, -dy / maxR);
  };

  return (
    <div className="safe-pad pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Damage flash overlay (fall damage) */}
      {snap.damageFlash > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0 z-40 bg-red-600 transition-opacity duration-75"
          style={{ opacity: Math.min(0.45, snap.damageFlash * 0.5) }}
        />
      )}

      {/* Right-half invisible touch look surface */}
      <div
        className="pointer-events-auto fixed inset-y-0 right-0 left-1/3 z-0"
        onPointerDown={(e) => {
          if (e.pointerType !== 'touch') return;
          lookPtr.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!lookPtr.current || lookPtr.current.id !== e.pointerId) return;
          onLook(e.clientX - lookPtr.current.x, e.clientY - lookPtr.current.y);
          lookPtr.current.x = e.clientX;
          lookPtr.current.y = e.clientY;
        }}
        onPointerUp={() => {
          lookPtr.current = null;
        }}
        onPointerCancel={() => {
          lookPtr.current = null;
        }}
      />

      {/* TOP BAR */}
      <div className="relative z-10 flex flex-wrap items-start justify-between gap-1.5 p-2 sm:p-3">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-lg border border-white/15 bg-[#12161c]/82 px-2.5 py-1.5 backdrop-blur-md">
          <span className="flex items-center gap-1 text-[11px] font-black tracking-widest uppercase text-amber-400">
            <Sparkles className="h-3.5 w-3.5" />
            VoxelForge
          </span>
          <span className="mono text-[10px] font-bold text-slate-300">
            {snap.fps} FPS · {Math.round(snap.voxelCount / 1000)}k · {snap.debrisCount} обл.
          </span>
          {snap.hp < snap.maxHp && (
            <span className="mono rounded bg-red-600/35 px-1.5 py-0.5 text-[10px] font-bold text-red-200">
              ♥ {snap.hp}
            </span>
          )}
          {snap.lastDestroyCount > 0 && (
            <span className="mono rounded bg-orange-500/20 px-1.5 py-0.5 text-[10px] font-bold text-orange-300">
              💥 {snap.lastDestroyCount}
            </span>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1">
          <button
            type="button"
            title="Полный экран"
            onClick={onToggleFullscreen}
            className="flex items-center justify-center rounded-lg border border-white/15 bg-[#12161c]/85 p-1.5 text-slate-200 backdrop-blur hover:bg-slate-700/85 active:scale-95"
          >
            {snap.isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onResetWorld}
            className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#12161c]/85 px-2 py-1.5 text-[10px] font-bold uppercase text-slate-200 backdrop-blur hover:bg-slate-700/85 active:scale-95 sm:text-[11px]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Сброс</span>
          </button>
          <button
            type="button"
            onClick={onOpenEditor}
            className="flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500 px-2.5 py-1.5 text-[10px] font-black tracking-wider uppercase text-slate-950 shadow-lg hover:bg-amber-400 active:scale-95 sm:text-[11px]"
          >
            <Sliders className="h-3.5 w-3.5" />
            Редактор
          </button>
        </div>
      </div>

      {/* CROSSHAIR */}
      <div className="pointer-events-none fixed top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
        <Crosshair className="h-5 w-5 text-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
      </div>

      {/* INSPECT INFO CHIP */}
      {snap.tool === 'inspect' && snap.inspectInfo && (
        <div className="pointer-events-none fixed top-[58%] left-1/2 z-20 -translate-x-1/2 rounded-lg border border-emerald-400/40 bg-[#12161c]/90 px-3 py-2 text-center backdrop-blur">
          <div className="flex items-center justify-center gap-2 text-xs font-extrabold text-white">
            <span
              className="inline-block h-3 w-3 rounded-sm border border-white/40"
              style={{ backgroundColor: snap.inspectInfo.hex }}
            />
            {snap.inspectInfo.name}
          </div>
          <div className="mono mt-0.5 text-[10px] text-emerald-300">
            ({snap.inspectInfo.x}, {snap.inspectInfo.y}, {snap.inspectInfo.z}) · {snap.inspectInfo.material} · прочн. {snap.inspectInfo.strength} · сажа {snap.inspectInfo.scorch}/15
          </div>
        </div>
      )}

      {/* BOTTOM CONTROLS — Portrait-safe stacked layout + Landscape center hotbar! */}
      <div className="relative z-10 flex flex-col gap-2 p-2 sm:flex-row sm:items-end sm:justify-between sm:p-3">
        {/* Hotbar: on portrait (<640px) sits cleanly ABOVE joystick/buttons so nothing ever clips! */}
        <div className="pointer-events-auto order-1 flex flex-col items-center gap-1 sm:order-2">
          {snap.tool === 'build' && (
            <div className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#12161c]/88 p-1 backdrop-blur">
              {BUILD_SWATCHES.map((pid) => {
                const entry = sharedPalette.get(pid);
                if (!entry) return null;
                const active = snap.buildPaletteId === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    title={entry.name}
                    onClick={() => onSetBuildPalette(pid)}
                    className={`h-6 w-6 rounded border transition ${
                      active ? 'scale-110 border-cyan-300 ring-2 ring-cyan-400/50' : 'border-white/25'
                    }`}
                    style={{ backgroundColor: entry.hex }}
                  />
                );
              })}
            </div>
          )}

          <div className="flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl border border-white/15 bg-[#12161c]/88 p-1 backdrop-blur-md sm:gap-1">
            {TOOLS.map((t) => {
              const active = snap.tool === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSetTool(t.id)}
                  className={`flex shrink-0 flex-col items-center justify-center rounded-lg px-2 py-1 transition sm:px-3 sm:py-1.5 ${
                    active
                      ? 'bg-amber-500 text-slate-950 shadow-md'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center gap-0.5">
                    {t.icon}
                    <span className="hidden text-[9px] font-black opacity-60 sm:inline">{t.key}</span>
                  </div>
                  <span className="text-[8.5px] font-extrabold tracking-wide uppercase sm:text-[9px]">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Left & Right Touch Controls wrapper */}
        <div className="order-2 flex w-full items-end justify-between sm:contents">
          {/* Left Virtual Joystick */}
          <div
            ref={joyRef}
            onPointerDown={(e) => {
              joyPtr.current = e.pointerId;
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              updateJoy(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (joyPtr.current !== e.pointerId) return;
              updateJoy(e.clientX, e.clientY);
            }}
            onPointerUp={() => {
              joyPtr.current = null;
              setKnob({ x: 0, y: 0 });
              onMove(0, 0);
            }}
            onPointerCancel={() => {
              joyPtr.current = null;
              setKnob({ x: 0, y: 0 });
              onMove(0, 0);
            }}
            className="pointer-events-auto relative flex h-22 w-22 items-center justify-center rounded-full border border-white/20 bg-black/30 backdrop-blur-sm sm:order-1 sm:h-26 sm:w-26"
          >
            <div
              style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
              className="h-9 w-9 rounded-full border border-white/40 bg-white/30 shadow-lg sm:h-10 sm:w-10"
            />
          </div>

          {/* Right Action Buttons */}
          <div className="pointer-events-auto flex flex-col items-end gap-2 sm:order-3">
            {snap.c4Count > 0 && (
              <button
                type="button"
                onClick={onDetonate}
                className="flex h-10 items-center gap-1.5 rounded-full border border-red-300/60 bg-red-600 px-3.5 text-[10px] font-black uppercase text-white shadow-lg active:scale-95"
              >
                <Bomb className="h-3.5 w-3.5" />
                Взорвать ({snap.c4Count})
              </button>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onJump}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-[#12161c]/75 text-[9.5px] font-extrabold uppercase text-white backdrop-blur active:scale-95 sm:h-12 sm:w-12"
              >
                ПРЫГ
              </button>
              <button
                type="button"
                onClick={onPrimary}
                className={`flex h-14 w-14 items-center justify-center rounded-full border-2 text-[10.5px] font-black uppercase text-white shadow-xl active:scale-95 sm:h-16 sm:w-16 sm:text-xs ${
                  snap.tool === 'build'
                    ? 'border-cyan-200/70 bg-cyan-600/90'
                    : snap.tool === 'inspect'
                    ? 'border-emerald-200/70 bg-emerald-600/90'
                    : snap.tool === 'rifle'
                    ? 'border-amber-200/70 bg-amber-600/90'
                    : 'border-orange-200/70 bg-orange-600/90'
                }`}
              >
                {snap.tool === 'rpg' || snap.tool === 'rifle'
                  ? 'ОГОНЬ'
                  : snap.tool === 'c4'
                  ? 'БРОС.'
                  : snap.tool === 'build'
                  ? 'СТАВ.'
                  : snap.tool === 'inspect'
                  ? 'СКАН'
                  : 'УДАР'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
