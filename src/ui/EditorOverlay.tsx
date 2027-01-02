import React, { useRef } from 'react';
import {
  Bone,
  Box,
  ChevronLeft,
  ChevronRight,
  Code2,
  Eraser,
  FlipHorizontal,
  Gamepad2,
  Paintbrush,
  Pause,
  Pipette,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Trash2,
  Undo2,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { sharedPalette } from '../voxel/palette';
import { EditorPaintTool, EngineSnapshot, Vec3Tuple, VoxelMaterialKind } from '../voxel/types';

interface EditorOverlayProps {
  snap: EngineSnapshot;
  onExitEditor: () => void;
  onSelectAsset: (id: string) => void;
  onSetTab: (t: 'voxel' | 'rig') => void;
  onSelectBone: (id: string) => void;
  onSetPaintTool: (t: EditorPaintTool) => void;
  onSetColor: (hex: string, mat?: VoxelMaterialKind) => void;
  onSetMaterial: (m: VoxelMaterialKind) => void;
  onToggleSymmetry: () => void;
  onToggleShowBones: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenJson: () => void;
  onOrbit: (dx: number, dy: number) => void;
  onZoom: (delta: number) => void;
  onCanvasClick: (x: number, y: number) => void;
  onSelectClip: (clipId: string) => void;
  onTogglePlay: () => void;
  onSetTime: (t: number) => void;
  onSetSpeed: (s: number) => void;
  onSetBonePose: (rot: Vec3Tuple, pos: Vec3Tuple) => void;
  onSetBonePivot: (pivot: Vec3Tuple) => void;
  onAddKey: () => void;
  onCapturePose: () => void;
  onSmoothBake: () => void;
  onStepFrame: (delta: number) => void;
  onResetModels: () => void;
  onDeleteKey: () => void;
}

const MAT_OPTIONS: Array<{ id: VoxelMaterialKind; label: string }> = [
  { id: 'concrete', label: 'Бетон' },
  { id: 'brick', label: 'Кирпич' },
  { id: 'wood', label: 'Дерево' },
  { id: 'metal', label: 'Металл' },
  { id: 'glass', label: 'Стекло' },
  { id: 'emissive', label: 'Свет' },
  { id: 'organic', label: 'Органика' },
];

export const EditorOverlay: React.FC<EditorOverlayProps> = ({
  snap,
  onExitEditor,
  onSelectAsset,
  onSetTab,
  onSelectBone,
  onSetPaintTool,
  onSetColor,
  onSetMaterial,
  onToggleSymmetry,
  onToggleShowBones,
  onUndo,
  onRedo,
  onOpenJson,
  onOrbit,
  onZoom,
  onCanvasClick,
  onSelectClip,
  onTogglePlay,
  onSetTime,
  onSetSpeed,
  onSetBonePose,
  onSetBonePivot,
  onAddKey,
  onCapturePose,
  onSmoothBake,
  onStepFrame,
  onResetModels,
  onDeleteKey,
}) => {
  const dragRef = useRef<{ x: number; y: number; moved: boolean; id: number } | null>(null);
  const swatches = sharedPalette.getEditorSwatches().slice(0, 28);
  const activeBone = snap.editorBones.find((b) => b.id === snap.editorBoneId);

  const handleRotChange = (axis: 0 | 1 | 2, val: number) => {
    const rot: Vec3Tuple = [...snap.editorBoneRot];
    rot[axis] = val;
    onSetBonePose(rot, snap.editorBonePos);
  };

  const handlePosChange = (axis: 0 | 1 | 2, val: number) => {
    const pos: Vec3Tuple = [...snap.editorBonePos];
    pos[axis] = val;
    onSetBonePose(snap.editorBoneRot, pos);
  };

  const handlePivotNudge = (axis: 0 | 1 | 2, delta: number) => {
    if (!activeBone) return;
    const pv: Vec3Tuple = [...activeBone.pivot];
    pv[axis] = Math.round((pv[axis] + delta) * 2) / 2;
    onSetBonePivot(pv);
  };

  return (
    <div className="safe-pad pointer-events-none fixed inset-0 z-30 flex flex-col">
      {/* Transparent 3D Orbit / Voxel Click Layer */}
      <div
        className="pointer-events-auto fixed inset-0 z-0 cursor-crosshair"
        onPointerDown={(e) => {
          dragRef.current = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = dragRef.current;
          if (!d || d.id !== e.pointerId) return;
          const dx = e.clientX - d.x;
          const dy = e.clientY - d.y;
          if (Math.hypot(dx, dy) > 4) d.moved = true;
          if (d.moved) onOrbit(dx, dy);
          d.x = e.clientX;
          d.y = e.clientY;
        }}
        onPointerUp={(e) => {
          const d = dragRef.current;
          if (d && !d.moved) onCanvasClick(e.clientX, e.clientY);
          dragRef.current = null;
        }}
        onWheel={(e) => onZoom(e.deltaY)}
      />

      {/* TOP TOOLBAR */}
      <div className="pointer-events-auto relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#12161c]/90 px-2.5 py-2 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onExitEditor}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-black uppercase text-slate-950 shadow hover:bg-emerald-400 active:scale-95"
          >
            <Gamepad2 className="h-3.5 w-3.5" />
            В игру
          </button>

          <select
            value={snap.editorAssetId}
            onChange={(e) => onSelectAsset(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#1d232d] px-2.5 py-1.5 text-xs font-bold text-white outline-none"
          >
            {snap.editorAssetList.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>

          <div className="flex rounded-lg border border-white/10 bg-[#1a2028] p-0.5">
            <button
              type="button"
              onClick={() => onSetTab('voxel')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-extrabold uppercase ${
                snap.editorTab === 'voxel' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              Воксели
            </button>
            <button
              type="button"
              onClick={() => onSetTab('rig')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-extrabold uppercase ${
                snap.editorTab === 'rig' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300'
              }`}
            >
              <Bone className="h-3.5 w-3.5" />
              Кости и Анимация
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!snap.editorCanUndo}
            onClick={onUndo}
            title="Отменить"
            className="rounded-lg border border-white/10 bg-[#1d232d] p-1.5 text-slate-200 disabled:opacity-35"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={!snap.editorCanRedo}
            onClick={onRedo}
            title="Повторить"
            className="rounded-lg border border-white/10 bg-[#1d232d] p-1.5 text-slate-200 disabled:opacity-35"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleShowBones}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-bold uppercase ${
              snap.editorShowBones
                ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-300'
                : 'border-white/10 bg-[#1d232d] text-slate-400'
            }`}
          >
            <Bone className="h-3.5 w-3.5" />
            Кости
          </button>
          <button
            type="button"
            onClick={onResetModels}
            title="Сбросить модели к исходным"
            className="rounded-lg border border-white/10 bg-[#1d232d] p-1.5 text-slate-300 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenJson}
            className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#1d232d] px-2.5 py-1.5 text-[11px] font-bold uppercase text-amber-300 hover:bg-slate-700"
          >
            <Code2 className="h-3.5 w-3.5" />
            JSON
          </button>
          {snap.editorSavedAt && (
            <span
              title="Автосохранено в браузер"
              className="hidden items-center gap-1 rounded-lg bg-emerald-500/20 px-2 py-1 text-[10px] font-bold text-emerald-300 sm:flex"
            >
              <Save className="h-3 w-3" />
              Сохр.
            </span>
          )}
        </div>
      </div>

      {/* MIDDLE ROW: Floating Zoom controls + Right Side Panel */}
      <div className="relative z-10 flex flex-1 items-start justify-between overflow-hidden p-2">
        {/* Left mini zoom + voxel count */}
        <div className="pointer-events-auto flex flex-col gap-1.5">
          <div className="mono rounded-lg border border-white/10 bg-[#12161c]/80 px-2 py-1 text-[10px] font-bold text-slate-300 backdrop-blur">
            {snap.editorVoxelTotal} вокс. · {snap.editorBones.length} костей
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => onZoom(-160)}
              className="rounded-lg border border-white/10 bg-[#12161c]/85 p-1.5 text-slate-200"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onZoom(160)}
              className="rounded-lg border border-white/10 bg-[#12161c]/85 p-1.5 text-slate-200"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Right Side Inspector Panel */}
        <div className="pointer-events-auto flex max-h-full w-60 flex-col gap-2 overflow-y-auto rounded-xl border border-white/15 bg-[#12161c]/90 p-2.5 shadow-2xl backdrop-blur-md sm:w-64">
          {snap.editorTab === 'voxel' ? (
            <>
              <div className="text-[10px] font-black tracking-widest uppercase text-slate-400">
                Инструмент вокселей
              </div>
              <div className="grid grid-cols-4 gap-1">
                {([
                  { id: 'add', icon: <Plus className="h-3.5 w-3.5" />, label: 'Доб.' },
                  { id: 'erase', icon: <Eraser className="h-3.5 w-3.5" />, label: 'Стер.' },
                  { id: 'paint', icon: <Paintbrush className="h-3.5 w-3.5" />, label: 'Цвет' },
                  { id: 'pick', icon: <Pipette className="h-3.5 w-3.5" />, label: 'Пип.' },
                ] as const).map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => onSetPaintTool(it.id)}
                    className={`flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[9px] font-extrabold uppercase ${
                      snap.editorPaintTool === it.id
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#1d232d] text-slate-300'
                    }`}
                  >
                    {it.icon}
                    {it.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onToggleSymmetry}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-lg border py-1 text-[10px] font-bold uppercase ${
                    snap.editorSymmetryX
                      ? 'border-amber-400/50 bg-amber-500/20 text-amber-300'
                      : 'border-white/10 bg-[#1d232d] text-slate-400'
                  }`}
                >
                  <FlipHorizontal className="h-3.5 w-3.5" />
                  Симм. X
                </button>
                <input
                  type="color"
                  value={snap.editorColorHex}
                  onChange={(e) => onSetColor(e.target.value)}
                  className="h-7 w-10 cursor-pointer rounded border border-white/20 bg-transparent"
                />
              </div>

              <div>
                <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">Материал</div>
                <div className="flex flex-wrap gap-1">
                  {MAT_OPTIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSetMaterial(m.id)}
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        snap.editorMaterial === m.id
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-[#1d232d] text-slate-300'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">Палитра</div>
                <div className="grid grid-cols-7 gap-1">
                  {swatches.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      title={`${s.name} (${s.material})`}
                      onClick={() => onSetColor(s.hex, s.material)}
                      className={`h-6 w-full rounded border ${
                        snap.editorColorHex.toLowerCase() === s.hex.toLowerCase()
                          ? 'border-cyan-300 ring-2 ring-cyan-400/50'
                          : 'border-white/15'
                      }`}
                      style={{ backgroundColor: s.hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="border-t border-white/10 pt-1.5 text-[10px] text-slate-400">
                Активная кость: <strong className="text-cyan-300">{activeBone?.name ?? '—'}</strong>
                <div className="mt-0.5">Тап по вокселю — применить. Перетаскивание — вращать.</div>
              </div>
            </>
          ) : (
            <>
              <div className="shrink-0 text-[10px] font-black tracking-widest uppercase text-cyan-300">
                Иерархия костей
              </div>
              <div className="flex max-h-32 min-h-[88px] shrink-0 flex-col gap-0.5 overflow-y-auto rounded-lg border border-white/10 bg-[#0e1217] p-1">
                {snap.editorBones.map((b) => {
                  const sel = b.id === snap.editorBoneId;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => onSelectBone(b.id)}
                      className={`flex shrink-0 items-center justify-between rounded px-2 py-1 text-left text-[11px] font-bold ${
                        sel ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <span className="truncate">{b.parentId ? `└ ${b.name}` : b.name}</span>
                      <span className="mono text-[9px] opacity-75">{b.voxelCount}</span>
                    </button>
                  );
                })}
              </div>

              {/* Rotation sliders */}
              <div className="flex shrink-0 flex-col gap-1 border-t border-white/10 pt-1.5">
                <div className="text-[10px] font-bold uppercase text-amber-300">Поворот кости (°)</div>
                {(['X', 'Y', 'Z'] as const).map((lbl, i) => (
                  <label key={lbl} className="flex items-center gap-1.5 text-[10px] font-bold text-slate-300">
                    <span className="w-3 text-slate-400">{lbl}</span>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      value={Math.round(snap.editorBoneRot[i])}
                      onChange={(e) => handleRotChange(i as 0 | 1 | 2, Number(e.target.value))}
                      className="flex-1"
                    />
                    <span className="mono w-8 text-right">{Math.round(snap.editorBoneRot[i])}</span>
                  </label>
                ))}
              </div>

              {/* Position sliders */}
              <div className="flex shrink-0 flex-col gap-1 border-t border-white/10 pt-1.5">
                <div className="text-[10px] font-bold uppercase text-emerald-300">Смещение (вокс.)</div>
                {(['X', 'Y', 'Z'] as const).map((lbl, i) => (
                  <label key={lbl} className="flex items-center gap-1.5 text-[10px] font-bold text-slate-300">
                    <span className="w-3 text-slate-400">{lbl}</span>
                    <input
                      type="range"
                      min={-4}
                      max={4}
                      step={0.1}
                      value={snap.editorBonePos[i]}
                      onChange={(e) => handlePosChange(i as 0 | 1 | 2, Number(e.target.value))}
                      className="flex-1"
                    />
                    <span className="mono w-8 text-right">{snap.editorBonePos[i].toFixed(1)}</span>
                  </label>
                ))}
              </div>

              {/* Joint Pivot adjustment */}
              {activeBone && (
                <div className="shrink-0 border-t border-white/10 pt-1.5">
                  <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">Пивот сустава</div>
                  <div className="grid grid-cols-3 gap-1">
                    {(['X', 'Y', 'Z'] as const).map((lbl, i) => (
                      <div key={lbl} className="flex flex-col items-center rounded bg-[#1a2028] p-1">
                        <span className="mono text-[9px] text-cyan-300">
                          {lbl}:{activeBone.pivot[i]}
                        </span>
                        <div className="mt-0.5 flex gap-1">
                          <button
                            type="button"
                            onClick={() => handlePivotNudge(i as 0 | 1 | 2, -0.5)}
                            className="rounded bg-slate-700 px-1.5 text-[10px] font-bold text-white"
                          >
                            −
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePivotNudge(i as 0 | 1 | 2, 0.5)}
                            className="rounded bg-slate-700 px-1.5 text-[10px] font-bold text-white"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* BOTTOM ANIMATION TIMELINE (in Rig tab) */}
      {snap.editorTab === 'rig' && (
        <div className="pointer-events-auto relative z-10 flex items-center gap-1.5 overflow-x-auto border-t border-white/10 bg-[#12161c]/92 px-2 py-1.5 backdrop-blur-md">
          <select
            value={snap.editorClipId}
            onChange={(e) => onSelectClip(e.target.value)}
            className="shrink-0 rounded-lg border border-white/15 bg-[#1d232d] px-1.5 py-1 text-[10.5px] font-bold text-white outline-none"
          >
            {snap.editorClips.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.duration}с)
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onStepFrame(-1)}
            title="Кадр назад (-0.05s)"
            className="rounded-lg border border-white/15 bg-[#1d232d] p-1.5 text-slate-200 hover:bg-slate-700"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            className="flex items-center justify-center rounded-lg bg-cyan-400 p-1.5 text-slate-950 hover:bg-cyan-300"
          >
            {snap.editorPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => onStepFrame(1)}
            title="Кадр вперёд (+0.05s)"
            className="rounded-lg border border-white/15 bg-[#1d232d] p-1.5 text-slate-200 hover:bg-slate-700"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <div className="relative flex min-w-[110px] flex-1 items-center gap-2">
            <input
              type="range"
              min={0}
              max={snap.editorClipDuration}
              step={0.05}
              value={snap.editorTime}
              onChange={(e) => onSetTime(Number(e.target.value))}
              className="w-full"
            />
            {/* Keyframe markers */}
            <div className="pointer-events-none absolute inset-x-1 bottom-0 flex h-1.5">
              {snap.editorKeyframeTimes.map((kt, idx) => (
                <span
                  key={idx}
                  style={{ left: `${(kt / Math.max(0.01, snap.editorClipDuration)) * 100}%` }}
                  className="absolute h-2 w-2 -translate-x-1/2 rotate-45 bg-amber-400 shadow"
                />
              ))}
            </div>
          </div>

          <span className="mono w-14 text-center text-[10.5px] font-bold text-slate-200">
            {snap.editorTime.toFixed(2)}s
          </span>

          <select
            value={snap.editorSpeed}
            onChange={(e) => onSetSpeed(Number(e.target.value))}
            className="mono rounded-lg border border-white/15 bg-[#1d232d] px-1.5 py-1 text-[11px] text-slate-200"
          >
            <option value={0.5}>0.5×</option>
            <option value={1}>1×</option>
            <option value={1.5}>1.5×</option>
            <option value={2}>2×</option>
          </select>

          <button
            type="button"
            onClick={onAddKey}
            title="Ключ только для выбранной кости"
            className="flex items-center gap-1 rounded-lg bg-amber-500 px-2 py-1 text-[10px] font-black uppercase text-slate-950"
          >
            <Plus className="h-3.5 w-3.5" />
            Ключ
          </button>
          <button
            type="button"
            onClick={onCapturePose}
            title="Сохранить контрольную точку (все кости)"
            className="flex items-center gap-1 rounded-lg bg-emerald-500 px-2 py-1 text-[10px] font-black uppercase text-slate-950"
          >
            + Поза
          </button>
          <button
            type="button"
            onClick={onSmoothBake}
            title="Сгладить кривой Catmull-Rom (создаёт плавные кадры между точками)"
            className="flex items-center gap-1 rounded-lg bg-violet-500 px-2 py-1 text-[10px] font-black uppercase text-white hover:bg-violet-400"
          >
            <Wand2 className="h-3.5 w-3.5" />
            Сгладить ({snap.editorTotalKeys})
          </button>
          <button
            type="button"
            disabled={!snap.editorHasKeyAtTime}
            onClick={onDeleteKey}
            className="rounded-lg bg-red-600/80 p-1.5 text-white disabled:opacity-30"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
