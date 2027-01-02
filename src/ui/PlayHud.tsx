import React, { useRef, useState } from 'react';
import {
  Bomb,
  Box,
  Crosshair,
  Flame,
  Hammer,
  RotateCcw,
  ScanSearch,
  Sliders,
  Sparkles,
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
  { id: 'rpg', key: '1', label: 'RPG', icon: <Flame className="h-4 w-4" /> },
  { id: 'c4', key: '2', label: 'C4', icon: <Bomb className="h-4 w-4" /> },
  { id: 'hammer', key: '3', label: 'Кувалда', icon: <Hammer className="h-4 w-4" /> },
  { id: 'build', key: '4', label: 'Блок', icon: <Box className="h-4 w-4" /> },
  { id: 'inspect', key: '5', label: 'Скан', icon: <ScanSearch className="h-4 w-4" /> },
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
      <div className="relative z-10 flex items-start justify-between gap-2 p-2.5 sm:p-3">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-lg border border-white/15 bg-[#12161c]/82 px-3 py-1.5 backdrop-blur-md">
          <span className="flex items-center gap-1.5 text-xs font-black tracking-widest uppercase text-amber-400">
            <Sparkles className="h-3.5 w-3.5" />
            VoxelForge
          </span>
          <span className="mono text-[10px] font-bold text-slate-300">
            {snap.fps} FPS · {Math.round(snap.voxelCount / 1000)}k вокс. · {snap.debrisCount} обломк.
          </span>
          {snap.lastDestroyCount > 0 && (
            <span className="mono rounded bg-orange-500/20 px-1.5 py-0.5 text-[10px] font-bold text-orange-300">
              💥 {snap.lastDestroyCount}
            </span>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={onResetWorld}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#12161c]/85 px-2.5 py-1.5 text-[11px] font-bold uppercase text-slate-200 backdrop-blur hover:bg-slate-700/85 active:scale-95"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Сброс
          </button>
          <button
            type="button"
            onClick={onOpenEditor}
            className="flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500 px-3 py-1.5 text-[11px] font-black tracking-wider uppercase text-slate-950 shadow-lg hover:bg-amber-400 active:scale-95"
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

      {/* BOTTOM CONTROLS */}
      <div className="relative z-10 flex items-end justify-between p-2.5 sm:p-3">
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
          className="pointer-events-auto relative flex h-24 w-24 items-center justify-center rounded-full border border-white/20 bg-black/30 backdrop-blur-sm sm:h-28 sm:w-28"
        >
          <div
            style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
            className="h-10 w-10 rounded-full border border-white/40 bg-white/30 shadow-lg"
          />
        </div>

        {/* Bottom Center Tool Hotbar (+ Build Swatches) */}
        <div className="pointer-events-auto flex flex-col items-center gap-1.5">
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

          <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-[#12161c]/88 p-1 backdrop-blur-md">
            {TOOLS.map((t) => {
              const active = snap.tool === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSetTool(t.id)}
                  className={`flex flex-col items-center justify-center rounded-lg px-2.5 py-1.5 transition sm:px-3.5 ${
                    active
                      ? 'bg-amber-500 text-slate-950 shadow-md'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    {t.icon}
                    <span className="hidden text-[10px] font-black opacity-60 sm:inline">{t.key}</span>
                  </div>
                  <span className="text-[9px] font-extrabold tracking-wide uppercase">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Action Buttons */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          {snap.c4Count > 0 && (
            <button
              type="button"
              onClick={onDetonate}
              className="flex h-11 items-center gap-1.5 rounded-full border border-red-300/60 bg-red-600 px-4 text-[11px] font-black uppercase text-white shadow-lg active:scale-95"
            >
              <Bomb className="h-4 w-4" />
              Взорвать ({snap.c4Count})
            </button>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onJump}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-[#12161c]/75 text-[10px] font-extrabold uppercase text-white backdrop-blur active:scale-95"
            >
              ПРЫГ
            </button>
            <button
              type="button"
              onClick={onPrimary}
              className={`flex h-16 w-16 items-center justify-center rounded-full border-2 text-xs font-black uppercase text-white shadow-xl active:scale-95 ${
                snap.tool === 'build'
                  ? 'border-cyan-200/70 bg-cyan-600/90'
                  : snap.tool === 'inspect'
                  ? 'border-emerald-200/70 bg-emerald-600/90'
                  : 'border-orange-200/70 bg-orange-600/90'
              }`}
            >
              {snap.tool === 'rpg'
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
  );
};
