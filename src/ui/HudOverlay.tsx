import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Backpack,
  CloudRain,
  Compass,
  Crosshair,
  Droplets,
  Eye,
  Flame,
  Hammer,
  Heart,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Pause,
  Plane,
  RotateCw,
  ShieldAlert,
  ShieldCheck,
  Snowflake,
  Sun,
  Terminal,
  Utensils,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { getItem } from '../items/itemDb';
import { BUILDING_PIECE_NAMES, HudSnapshot } from '../types/game';
import { ItemSlotBox } from './components/ItemIcon';

interface HudOverlayProps {
  snap: HudSnapshot;
  onSelectHotbar: (idx: number) => void;
  onOpenInventory: () => void;
  onOpenCraft: () => void;
  onOpenMap: () => void;
  onOpenConsole: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onOpenRadial: (mode: 'build' | 'hammer') => void;
  onRotate: () => void;
  onMobileMove: (x: number, y: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onMobileFire: (held: boolean) => void;
  onToggleAds: () => void;
  onToggleCrouch: () => void;
  onToggleAutoRun: () => void;
  onSetAltLook: (active: boolean) => void;
  onJump: () => void;
  onReload: () => void;
  onInteract: () => void;
  onVehicleLift?: (val: number) => void;
  onRefuelVehicle?: () => void;
  onExitVehicle?: () => void;
}

function formatTime(t: number): string {
  const h = Math.floor(t) % 24;
  const m = Math.floor((t - Math.floor(t)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getCardinal(deg: number): string {
  const dirs = ['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'];
  return dirs[Math.round(deg / 45) % 8];
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  snap,
  onSelectHotbar,
  onOpenInventory,
  onOpenCraft,
  onOpenMap,
  onOpenConsole,
  onOpenSettings,
  onToggleMute,
  onOpenRadial,
  onRotate,
  onMobileMove,
  onLookDelta,
  onMobileFire,
  onToggleAds,
  onToggleCrouch,
  onToggleAutoRun,
  onSetAltLook,
  onJump,
  onReload,
  onInteract,
  onVehicleLift,
  onRefuelVehicle,
  onExitVehicle,
}) => {
  const isTouchDevice = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  }, []);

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

  const showMobile =
    snap.settings.controlMode === 'mobile' ||
    (snap.settings.controlMode === 'auto' && isTouchDevice);

  const heldSlot = snap.hotbar[snap.selectedHotbar];
  const heldDef = heldSlot ? getItem(heldSlot.itemId) : null;
  const headingDeg = (((-snap.playerYaw * 180) / Math.PI) % 360 + 360) % 360;

  // Virtual Joystick state
  const joyOrigin = useRef<{ id: number; x: number; y: number } | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const lookTouch = useRef<{ id: number; x: number; y: number } | null>(null);

  const handleJoyStart = (e: React.TouchEvent) => {
    const t = e.changedTouches[0];
    joyOrigin.current = { id: t.identifier, x: t.clientX, y: t.clientY };
  };
  const handleJoyMove = (e: React.TouchEvent) => {
    if (!joyOrigin.current) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyOrigin.current.id) {
        const dx = t.clientX - joyOrigin.current.x;
        const dy = t.clientY - joyOrigin.current.y;
        const maxR = 46;
        const dist = Math.hypot(dx, dy);
        const clamped = Math.min(maxR, dist);
        const ang = Math.atan2(dy, dx);
        const kx = Math.cos(ang) * clamped;
        const ky = Math.sin(ang) * clamped;
        setJoyKnob({ x: kx, y: ky });
        onMobileMove(kx / maxR, -ky / maxR);
      }
    }
  };
  const handleJoyEnd = () => {
    joyOrigin.current = null;
    setJoyKnob({ x: 0, y: 0 });
    onMobileMove(0, 0);
  };

  const handleLookStart = (e: React.TouchEvent) => {
    const t = e.changedTouches[0];
    lookTouch.current = { id: t.identifier, x: t.clientX, y: t.clientY };
  };
  const handleLookMove = (e: React.TouchEvent) => {
    if (!lookTouch.current) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouch.current.id) {
        onLookDelta(t.clientX - lookTouch.current.x, t.clientY - lookTouch.current.y);
        lookTouch.current.x = t.clientX;
        lookTouch.current.y = t.clientY;
      }
    }
  };
  const handleLookEnd = () => {
    lookTouch.current = null;
  };

  // Status chips (rendered cleanly right under vitals bars — NEVER over joystick!)
  const chips: Array<{ label: string; color: string; bg: string }> = [];
  if (snap.status.buildingPrivilege) chips.push({ label: 'TC', color: '#a8e06c', bg: '#263818' });
  if (snap.status.buildingBlocked) chips.push({ label: 'Запрет стройки', color: '#ff8a7a', bg: '#3f1914' });
  if (snap.status.workbenchLevel > 0) chips.push({ label: `Верстак ${snap.status.workbenchLevel}`, color: '#7cc4fa', bg: '#182b3a' });
  if (snap.status.bleeding) chips.push({ label: `Кровь ${Math.ceil(snap.vitals.bleeding)}`, color: '#ff8a7a', bg: '#471510' });
  if (snap.status.radiation) chips.push({ label: `Рад. ${Math.round(snap.vitals.radiation)}`, color: '#e5e056', bg: '#33300d' });
  if (snap.status.cold) chips.push({ label: `Холод ${Math.round(snap.vitals.temperature)}°`, color: '#8ad4ff', bg: '#162d3d' });
  if (snap.status.hot) chips.push({ label: `Жара ${Math.round(snap.vitals.temperature)}°`, color: '#ffb366', bg: '#3b2410' });
  if (snap.status.wet) chips.push({ label: `Влага ${Math.round(snap.vitals.wet)}%`, color: '#72b8e8', bg: '#162938' });
  if (snap.status.comfort) chips.push({ label: 'Комфорт', color: '#a8e06c', bg: '#213316' });
  if (snap.status.poison) chips.push({ label: 'Отравление', color: '#c4e05a', bg: '#293310' });
  if (snap.status.underwater) chips.push({ label: `O₂ ${Math.round(snap.vitals.oxygen)}%`, color: '#7dd3fc', bg: '#0f2c3f' });
  if (snap.status.crafting) chips.push({ label: `Крафт ${snap.craftQueue.length}`, color: '#f5b041', bg: '#382914' });
  if (snap.status.ridingHorse) chips.push({ label: 'Верхом', color: '#d9c6a3', bg: '#332b1f' });
  if (snap.godMode) chips.push({ label: 'GOD', color: '#fde047', bg: '#3b330c' });

  // Active event banner right below compass
  const activeEventLabel = snap.events.airdrop.active
    ? 'АИРДРОП НА ОСТРОВЕ'
    : snap.events.heli.active
    ? 'ПАТРУЛЬНЫЙ ВЕРТОЛЁТ'
    : snap.events.chinook.active
    ? 'ГРУЗОВОЙ CH-47'
    : null;

  return (
    <div
      className="safe-area pointer-events-none fixed inset-0 z-20 overflow-hidden"
      style={{ opacity: snap.settings.hudOpacity }}
    >
      {/* Damage Flash Vignette */}
      {snap.damageFlash > 0.01 && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            background: `radial-gradient(circle, transparent 42%, rgba(205, 45, 32, ${snap.damageFlash * 0.72}) 100%)`,
          }}
        />
      )}

      {/* Mobile Right Look-Drag Surface (behind buttons) */}
      {showMobile && (
        <div
          onTouchStart={handleLookStart}
          onTouchMove={handleLookMove}
          onTouchEnd={handleLookEnd}
          onTouchCancel={handleLookEnd}
          className="pointer-events-auto fixed inset-y-0 right-0 w-[56%]"
          aria-hidden="true"
        />
      )}

      {/* TOP BAR: 2 tidy rows on mobile portrait, 1 clean row on landscape/desktop */}
      <div className="pointer-events-none fixed inset-x-0 top-2 flex flex-col items-center gap-1.5 px-2.5 sm:flex-row sm:items-start sm:justify-between">
        {/* Spacer on desktop to center compass cleanly */}
        <div className="hidden w-[220px] sm:block" />

        {/* Row 1: Complete non-clipped compass + grid + time/weather + event strip */}
        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center gap-2.5 rounded-sm border border-[#d6c6ae]/22 bg-[#181613]/88 px-3 py-1 text-xs shadow-lg">
            <div className="flex items-center gap-1 font-bold text-[#ede6da]">
              <Compass className="h-3.5 w-3.5 text-[#d9822b]" />
              <span className="font-mono-num whitespace-nowrap">
                {getCardinal(headingDeg)} {Math.round(headingDeg)}°
              </span>
            </div>
            <span className="h-3 w-[1px] bg-[#d6c6ae]/22" />
            <span className="font-mono-num font-bold text-[#d9822b]">{snap.gridLabel}</span>
            <span className="h-3 w-[1px] bg-[#d6c6ae]/22" />
            <span className="font-mono-num flex items-center gap-1 whitespace-nowrap text-[#d6c6ae]">
              {snap.weather === 'rain' ? (
                <CloudRain className="h-3.5 w-3.5 text-[#3d8eb9]" />
              ) : (
                <Sun className="h-3.5 w-3.5 text-[#e8b44c]" />
              )}
              {formatTime(snap.timeOfDay)}
            </span>
            {snap.settings.showFps && (
              <>
                <span className="hidden h-3 w-[1px] bg-[#d6c6ae]/22 lg:block" />
                <span className="font-mono-num hidden text-[11px] text-[#9f9688] lg:inline">
                  {Math.round(snap.fps)} FPS
                </span>
              </>
            )}
          </div>

          {activeEventLabel && (
            <div className="flex items-center gap-1.5 rounded-sm border border-[#3d8eb9]/55 bg-[#122634]/90 px-2.5 py-0.5 text-[10px] font-extrabold tracking-widest uppercase text-[#8ad4ff]">
              <Plane className="h-3 w-3" />
              {activeEventLabel}
            </div>
          )}
        </div>

        {/* Row 2 (portrait) / Right cluster (landscape): Compact Utility Buttons */}
        <div className="pointer-events-auto flex items-center justify-end gap-1">
          <button type="button" onClick={onOpenMap} aria-label="Карта (M)" title="Карта (M)" className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#d6c6ae]/22 bg-[#181613]/88 text-[#ede6da] hover:border-[#d9822b] sm:h-10 sm:w-10">
            <MapIcon className="h-4 w-4" />
          </button>
          <button type="button" onClick={onOpenCraft} aria-label="Крафт (Q)" title="Крафт (Q)" className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#d6c6ae]/22 bg-[#181613]/88 text-[#ede6da] hover:border-[#d9822b] sm:h-10 sm:w-10">
            <Hammer className="h-4 w-4" />
          </button>
          <button type="button" onClick={onOpenInventory} aria-label="Инвентарь (Tab)" title="Инвентарь (Tab)" className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#d6c6ae]/22 bg-[#181613]/88 text-[#ede6da] hover:border-[#d9822b] sm:h-10 sm:w-10">
            <Backpack className="h-4 w-4" />
          </button>
          <button type="button" onClick={onOpenConsole} aria-label="Консоль (F1)" title="Консоль (F1)" className="hidden h-10 w-10 items-center justify-center rounded-sm border border-[#d6c6ae]/22 bg-[#181613]/88 text-[#ede6da] hover:border-[#d9822b] sm:flex">
            <Terminal className="h-4 w-4" />
          </button>
          <button type="button" onClick={toggleFullscreen} aria-label="Полный экран" title="Полный экран" className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#d6c6ae]/22 bg-[#181613]/88 text-[#ede6da] hover:border-[#d9822b] sm:h-10 sm:w-10">
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button type="button" onClick={onToggleMute} aria-label={snap.settings.muted ? 'Включить звук' : 'Выключить звук'} className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#d6c6ae]/22 bg-[#181613]/88 text-[#ede6da] hover:border-[#d9822b] sm:h-10 sm:w-10">
            {snap.settings.muted ? <VolumeX className="h-4 w-4 text-[#cd412b]" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button type="button" onClick={onOpenSettings} aria-label="Пауза и настройки (Esc)" title="Пауза (Esc)" className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#d6c6ae]/22 bg-[#181613]/88 text-[#ede6da] hover:border-[#d9822b] sm:h-10 sm:w-10">
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* MOBILE TOP-LEFT VITALS + STATUS CHIPS + LOOT TOASTS (Zero overlap with joystick or right buttons!) */}
      <div className="pointer-events-none fixed top-24 left-2.5 flex w-[148px] flex-col gap-1.5 sm:hidden">
        {snap.activeMagSize > 0 && (
          <div className="font-mono-num flex w-fit items-center gap-1 rounded-sm border border-[#d6c6ae]/30 bg-[#181613]/92 px-2 py-0.5 text-xs font-black text-[#ede6da] shadow">
            <span>{snap.activeAmmo}</span>
            <span className="text-[10px] font-normal text-[#9f9688]">/ {snap.activeMagSize}</span>
          </div>
        )}
        <div className="flex flex-col gap-1">
          <VitalBar icon={<Heart className="h-3 w-3" />} value={snap.vitals.hp} max={snap.vitals.maxHp} color="#7ea33b" compact />
          <VitalBar icon={<Droplets className="h-3 w-3" />} value={snap.vitals.hydration} max={snap.vitals.maxHydration} color="#3d8eb9" compact />
          <VitalBar icon={<Utensils className="h-3 w-3" />} value={snap.vitals.calories} max={snap.vitals.maxCalories} color="#c97d28" compact />
        </div>
        {chips.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {chips.map((c, idx) => (
              <div
                key={idx}
                style={{ color: c.color, backgroundColor: c.bg }}
                className="flex items-center gap-0.5 rounded-sm border border-white/10 px-1.5 py-0.5 text-[9px] font-bold uppercase shadow"
              >
                {c.label}
              </div>
            ))}
          </div>
        )}
        {snap.notifications.length > 0 && (
          <div className="mt-1 flex max-w-[185px] flex-col items-start gap-1">
            {snap.notifications.slice(-4).map((n) => (
              <div
                key={n.id}
                className="rust-bar-shadow rounded-sm border border-[#d6c6ae]/15 bg-[#181613]/88 px-2 py-0.5 text-[10px] font-bold"
                style={{ color: n.color }}
              >
                {n.text}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* DESKTOP STATUS CHIPS (Bottom-Left) + LOOT TOASTS (Left-Center above chips) */}
      <div className="pointer-events-none hidden sm:flex absolute bottom-3 left-3 max-w-[260px] flex-col gap-2">
        {snap.notifications.length > 0 && (
          <div className="flex flex-col items-start gap-1">
            {snap.notifications.slice(-5).map((n) => (
              <div
                key={n.id}
                className="rust-bar-shadow rounded-sm border border-[#d6c6ae]/15 bg-[#181613]/90 px-2.5 py-1 text-xs font-bold"
                style={{ color: n.color }}
              >
                {n.text}
              </div>
            ))}
          </div>
        )}
        {chips.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {chips.map((c, idx) => (
              <div
                key={idx}
                style={{ color: c.color, backgroundColor: c.bg }}
                className="flex items-center gap-1 rounded-sm border border-white/10 px-2 py-0.5 text-[10px] font-bold uppercase shadow"
              >
                {c.label.includes('TC') && <ShieldCheck className="h-3 w-3" />}
                {c.label.includes('Запрет') && <ShieldAlert className="h-3 w-3" />}
                {c.label.includes('Холод') && <Snowflake className="h-3 w-3" />}
                {c.label.includes('Жара') && <Flame className="h-3 w-3" />}
                {c.label}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Center Crosshair + Hitmarker */}
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className={`h-1.5 w-1.5 rounded-full border border-black/80 ${snap.isAds ? 'bg-[#ff4d3d]' : 'bg-[#ede6da]/90'}`} />
        {snap.hitMarker && (
          <svg width="28" height="28" viewBox="0 0 28 28" className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
            <g
              stroke={
                snap.hitMarker.kind === 'kill' || snap.hitMarker.kind === 'head'
                  ? '#ff3b30'
                  : snap.hitMarker.kind === 'sweetspot'
                  ? '#ffe169'
                  : '#ede6da'
              }
              strokeWidth="2.5"
              strokeLinecap="round"
            >
              <line x1="4" y1="4" x2="10" y2="10" />
              <line x1="24" y1="4" x2="18" y2="10" />
              <line x1="4" y1="24" x2="10" y2="18" />
              <line x1="24" y1="24" x2="18" y2="18" />
            </g>
          </svg>
        )}
      </div>

      {/* Interaction Prompt — Desktop center below crosshair */}
      {snap.interactPrompt && !showMobile && (
        <div className="absolute top-[56%] left-1/2 flex -translate-x-1/2 flex-col items-center gap-0.5 text-center">
          <div className="pointer-events-auto rounded-sm border border-[#d9822b]/55 bg-[#181613]/92 px-3.5 py-1 text-xs font-bold tracking-wider uppercase text-[#ede6da] shadow-lg">
            <button type="button" onClick={onInteract}>{snap.interactPrompt}</button>
          </div>
          {snap.interactSubtext && (
            <span className="rust-text-stroke text-[10px] font-bold uppercase text-[#d9822b]">
              {snap.interactSubtext}
            </span>
          )}
        </div>
      )}

      {/* Reload indicator */}
      {snap.reloading && (
        <div className="absolute top-[63%] left-1/2 -translate-x-1/2 rounded-sm bg-[#181613]/85 px-2.5 py-0.5 text-[11px] font-bold tracking-widest uppercase text-[#d9822b]">
          Перезарядка...
        </div>
      )}

      {/* Bottom-Center Hotbar + Build/Hammer Hint */}
      <div className="pointer-events-auto absolute bottom-2 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5">
        {(heldDef?.isBuildingPlan || heldDef?.isHammer) && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenRadial(heldDef.isBuildingPlan ? 'build' : 'hammer')}
              className="flex min-h-[32px] items-center gap-1.5 rounded-sm border border-[#3d8eb9] bg-[#182936]/92 px-3 text-[11px] font-bold uppercase text-[#ede6da]"
            >
              <Wrench className="h-3.5 w-3.5 text-[#3d8eb9]" />
              {heldDef.isBuildingPlan ? `${BUILDING_PIECE_NAMES[snap.buildPiece]} [B]` : 'Киянка [B]'}
            </button>
            {heldDef.isBuildingPlan && (
              <button type="button" onClick={onRotate} aria-label="Повернуть" className="flex h-8 w-8 items-center justify-center rounded-sm border border-[#d6c6ae]/25 bg-[#181613]/92 text-[#d9822b]">
                <RotateCw className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
        <div className="flex items-center gap-1">
          {snap.hotbar.map((slot, idx) => (
            <ItemSlotBox
              key={idx}
              slot={slot}
              size={showMobile ? 45 : 52}
              slotLabel={String(idx + 1)}
              selected={snap.selectedHotbar === idx}
              onClick={() => onSelectHotbar(idx)}
            />
          ))}
        </div>
      </div>

      {/* Bottom-Right Classic Rust Vitals Bars (Landscape/Desktop) */}
      <div className="hidden sm:flex absolute right-3 bottom-3 w-[184px] flex-col gap-1">
        {snap.activeMagSize > 0 && !showMobile && (
          <div className="font-mono-num ml-auto mb-1 flex w-fit items-baseline gap-1 rounded-sm border border-[#d6c6ae]/30 bg-[#181613]/92 px-2.5 py-0.5 text-lg font-black text-[#ede6da] shadow">
            <span>{snap.activeAmmo}</span>
            <span className="text-xs font-normal text-[#9f9688]">/ {snap.activeMagSize}</span>
          </div>
        )}
        <VitalBar icon={<Heart className="h-3.5 w-3.5" />} value={snap.vitals.hp} max={snap.vitals.maxHp} color="#7ea33b" />
        <VitalBar icon={<Droplets className="h-3.5 w-3.5" />} value={snap.vitals.hydration} max={snap.vitals.maxHydration} color="#3d8eb9" />
        <VitalBar icon={<Utensils className="h-3.5 w-3.5" />} value={snap.vitals.calories} max={snap.vitals.maxCalories} color="#c97d28" />
      </div>

      {/* Mobile Touch Controls */}
      {showMobile && (
        <>
          {/* Left Joystick Zone */}
          <div
            onTouchStart={handleJoyStart}
            onTouchMove={handleJoyMove}
            onTouchEnd={handleJoyEnd}
            onTouchCancel={handleJoyEnd}
            className="pointer-events-auto fixed bottom-16 left-3 flex h-28 w-28 items-center justify-center rounded-full border-2 border-[#ede6da]/25 bg-[#181613]/42"
          >
            <div
              style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
              className="h-12 w-12 rounded-full border border-[#ede6da]/55 bg-[#ede6da]/30"
            />
          </div>

          <button
            type="button"
            onClick={onToggleAutoRun}
            className={`pointer-events-auto fixed bottom-46 left-8 flex h-11 w-11 items-center justify-center rounded-full border text-[10px] font-bold uppercase ${
              snap.isAutoRun
                ? 'border-[#6c8e3c] bg-[#6c8e3c]/85 text-white'
                : 'border-[#d6c6ae]/25 bg-[#181613]/75 text-[#d6c6ae]'
            }`}
          >
            БЕГ
          </button>

          {/* Large Thumb-Friendly Context Interact [E] Button cleanly left/above circular eye button */}
          {snap.interactPrompt && (
            <button
              type="button"
              onClick={onInteract}
              className="pointer-events-auto fixed right-14 bottom-56 flex min-h-[46px] max-w-[190px] items-center gap-2 rounded-sm border-2 border-[#d9822b] bg-[#2a1f14]/94 px-3 py-2 text-xs font-extrabold uppercase text-[#ede6da] shadow-xl active:scale-95"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-[#d9822b] text-[11px] font-black text-[#141311]">
                E
              </span>
              <span className="truncate">{snap.interactPrompt.replace(/\s*\[E\]/, '')}</span>
            </button>
          )}

          {/* Right Action Cluster (+ landscape mobile ammo pill cleanly above R button, never overlapping HP bar) */}
          {snap.activeMagSize > 0 && (
            <div className="pointer-events-none hidden sm:flex fixed right-[122px] bottom-[234px] items-baseline gap-1 rounded-sm border border-[#d6c6ae]/35 bg-[#181613]/92 px-2 py-0.5 font-mono-num text-xs font-black text-[#ede6da] shadow">
              <span>{snap.activeAmmo}</span>
              <span className="text-[10px] font-normal text-[#9f9688]">/ {snap.activeMagSize}</span>
            </div>
          )}
          <div className="pointer-events-auto fixed right-3 bottom-[106px] grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onToggleCrouch}
              aria-label="Присесть"
              className={`flex h-12 w-12 items-center justify-center rounded-full border text-[10px] font-bold uppercase ${
                snap.isCrouching
                  ? 'border-[#d9822b] bg-[#d9822b]/85 text-[#141311]'
                  : 'border-[#d6c6ae]/25 bg-[#181613]/75 text-[#ede6da]'
              }`}
            >
              ПРИС
            </button>
            <button
              type="button"
              onClick={onToggleAds}
              aria-label="Прицел"
              className={`flex h-12 w-12 items-center justify-center rounded-full border ${
                snap.isAds
                  ? 'border-[#cd412b] bg-[#cd412b]/85 text-white'
                  : 'border-[#d6c6ae]/25 bg-[#181613]/75 text-[#ede6da]'
              }`}
            >
              <Crosshair className="h-5 w-5" />
            </button>
            <button
              type="button"
              onTouchStart={() => onSetAltLook(true)}
              onTouchEnd={() => onSetAltLook(false)}
              onMouseDown={() => onSetAltLook(true)}
              onMouseUp={() => onSetAltLook(false)}
              aria-label="Свободный обзор"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-[#d6c6ae]/25 bg-[#181613]/75 text-[#ede6da]"
            >
              <Eye className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={onReload}
              aria-label="Перезарядка"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-[#d6c6ae]/25 bg-[#181613]/75 text-[10px] font-bold uppercase text-[#ede6da]"
            >
              R
            </button>
            <button
              type="button"
              onTouchStart={() => onMobileFire(true)}
              onTouchEnd={() => onMobileFire(false)}
              onTouchCancel={() => onMobileFire(false)}
              onMouseDown={() => onMobileFire(true)}
              onMouseUp={() => onMobileFire(false)}
              aria-label="Огонь / Удар"
              className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#ff826b]/70 bg-[#cd412b]/88 text-xs font-extrabold uppercase text-white shadow-lg"
            >
              БИТЬ
            </button>
            <button
              type="button"
              onClick={onJump}
              aria-label="Прыжок"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-[#d6c6ae]/25 bg-[#181613]/75 text-[10px] font-bold uppercase text-[#ede6da]"
            >
              ПРЫГ
            </button>
          </div>
        </>
      )}
      {/* Active Vehicle HUD Bar (boats, trucks, minicopter) */}
      {snap.activeVehicle && (
        <div className="pointer-events-auto absolute top-14 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-sm border border-[#d9822b]/50 bg-[#181613]/92 px-3 py-1.5 text-[11px] font-bold text-[#ede6da] shadow-xl">
          <span className="uppercase tracking-wider text-[#d9822b]">{snap.activeVehicle.name}</span>
          <span className="font-mono-num text-[#6c8e3c]">{snap.activeVehicle.speedKmh} км/ч</span>
          {snap.activeVehicle.isAir && (
            <span className="font-mono-num text-[#5fa3cc]">{snap.activeVehicle.altitude}м</span>
          )}
          <span className="font-mono-num text-[#e6bd4f]">
            ТНК {snap.activeVehicle.fuel}/{snap.activeVehicle.maxFuel}
          </span>
          <button
            type="button"
            onClick={() => onRefuelVehicle?.()}
            className="rounded-sm bg-[#3a4a24] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#cde89c] hover:bg-[#4c612f]"
          >
            +ТНК
          </button>
          <button
            type="button"
            onClick={() => onExitVehicle?.()}
            className="rounded-sm bg-[#8a3225] px-2 py-0.5 text-[10px] font-extrabold uppercase text-white hover:bg-[#a83e2e]"
          >
            Выйти
          </button>
        </div>
      )}

      {/* Minicopter Mobile Lift Controls (Up / Down) */}
      {snap.activeVehicle?.isAir && (
        <div className="pointer-events-auto absolute right-3 top-1/2 flex -translate-y-1/2 flex-col gap-2">
          <button
            type="button"
            onPointerDown={() => onVehicleLift?.(1)}
            onPointerUp={() => onVehicleLift?.(0)}
            onPointerLeave={() => onVehicleLift?.(0)}
            onPointerCancel={() => onVehicleLift?.(0)}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-[#5fa3cc]/55 bg-[#1a2c38]/88 text-[10px] font-extrabold uppercase text-white shadow-lg"
          >
            ВВЕРХ
          </button>
          <button
            type="button"
            onPointerDown={() => onVehicleLift?.(-1)}
            onPointerUp={() => onVehicleLift?.(0)}
            onPointerLeave={() => onVehicleLift?.(0)}
            onPointerCancel={() => onVehicleLift?.(0)}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-[#d9822b]/55 bg-[#2d2118]/88 text-[10px] font-extrabold uppercase text-white shadow-lg"
          >
            ВНИЗ
          </button>
        </div>
      )}
    </div>
  );
};

const VitalBar: React.FC<{
  icon: React.ReactNode;
  value: number;
  max: number;
  color: string;
  compact?: boolean;
}> = ({ icon, value, max, color, compact = false }) => {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div
      className={`rust-bar-shadow relative flex items-center overflow-hidden rounded-[2px] border border-white/10 bg-[#181613]/88 ${
        compact ? 'h-5 px-1.5' : 'h-6 px-2'
      }`}
    >
      <div
        className="pointer-events-none absolute inset-y-0 left-0 transition-all duration-150"
        style={{ width: `${pct}%`, backgroundColor: color, opacity: 0.85 }}
      />
      <div className="relative z-10 flex w-full items-center justify-between text-[#ede6da]">
        <span className="opacity-90">{icon}</span>
        <span className={`font-mono-num rust-text-stroke font-bold ${compact ? 'text-[10px]' : 'text-xs'}`}>
          {Math.ceil(value)}
        </span>
      </div>
    </div>
  );
};
