import React, { useEffect, useRef, useState } from 'react';
import { VoxelEngine } from './engine/voxelEngine';
import { EditorOverlay } from './ui/EditorOverlay';
import { JsonModal } from './ui/JsonModal';
import { PlayHud } from './ui/PlayHud';
import { EngineSnapshot } from './voxel/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<VoxelEngine | null>(null);
  const [snap, setSnap] = useState<EngineSnapshot | null>(null);
  const [jsonOpen, setJsonOpen] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new VoxelEngine(el, (next) => setSnap(next));
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#121417]">
      {/* Live WebGL Canvas Mount */}
      <div ref={mountRef} className="fixed inset-0" />

      {/* Context Lost Recovery Notice */}
      {snap?.contextLost && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 text-center">
          <div className="rounded-lg border border-amber-400/50 bg-[#151920] px-5 py-4 text-sm text-white">
            <div className="font-black uppercase text-amber-400">Восстановление WebGL…</div>
            <div className="mt-1 text-xs text-slate-400">Графический контекст временно приостановлен.</div>
          </div>
        </div>
      )}

      {/* Play / Destruction Sandbox HUD */}
      {snap && snap.mode === 'play' && (
        <PlayHud
          snap={snap}
          onSetTool={(t) => engineRef.current?.setTool(t)}
          onSetBuildPalette={(id) => engineRef.current?.setBuildPalette(id)}
          onMove={(x, y) => engineRef.current?.setMobileMove(x, y)}
          onLook={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
          onPrimary={() => engineRef.current?.triggerPrimary()}
          onDetonate={() => engineRef.current?.detonateAllC4()}
          onJump={() => engineRef.current?.jump()}
          onToggleFullscreen={() => engineRef.current?.toggleFullscreen()}
          onOpenEditor={() => engineRef.current?.setMode('editor')}
          onResetWorld={() => engineRef.current?.rebuildWorld()}
        />
      )}

      {/* Built-in Voxel + Bone Rig & Animation Editor */}
      {snap && snap.mode === 'editor' && (
        <EditorOverlay
          snap={snap}
          onExitEditor={() => {
            setJsonOpen(false);
            engineRef.current?.setMode('play');
          }}
          onSelectAsset={(id) => engineRef.current?.loadEditorAsset(id)}
          onSetTab={(t) => engineRef.current?.setEditorTab(t)}
          onSelectBone={(id) => engineRef.current?.setEditorBone(id)}
          onSetPaintTool={(t) => engineRef.current?.setEditorPaintTool(t)}
          onSetColor={(hex, mat) => engineRef.current?.setEditorColor(hex, mat)}
          onSetMaterial={(m) => engineRef.current?.setEditorMaterial(m)}
          onToggleSymmetry={() => engineRef.current?.setEditorSymmetryX(!snap.editorSymmetryX)}
          onToggleShowBones={() => engineRef.current?.setEditorShowBones(!snap.editorShowBones)}
          onUndo={() => engineRef.current?.editorUndo()}
          onRedo={() => engineRef.current?.editorRedo()}
          onOpenJson={() => setJsonOpen(true)}
          onOrbit={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
          onZoom={(delta) => engineRef.current?.zoomEditor(delta)}
          onCanvasClick={(x, y) => engineRef.current?.handleEditorClick(x, y)}
          onSelectClip={(id) => engineRef.current?.setEditorClip(id)}
          onTogglePlay={() => engineRef.current?.setEditorPlaying(!snap.editorPlaying)}
          onSetTime={(t) => engineRef.current?.setEditorTime(t)}
          onSetSpeed={(s) => engineRef.current?.setEditorSpeed(s)}
          onSetBonePose={(rot, pos) => engineRef.current?.setEditorBonePose(rot, pos)}
          onSetBonePivot={(pivot) => engineRef.current?.setEditorBonePivot(pivot)}
          onAddKey={() => engineRef.current?.addOrUpdateKeyframe()}
          onCapturePose={() => engineRef.current?.captureFullPose()}
          onSmoothBake={() => engineRef.current?.smoothBakeCurrentClip()}
          onStepFrame={(d) => engineRef.current?.stepEditorFrame(d)}
          onResetModels={() => engineRef.current?.resetAssetsToDefaults()}
          onDeleteKey={() => engineRef.current?.deleteKeyframeAtCurrentTime()}
        />
      )}

      {/* AI ⇄ Human JSON Import/Export Bridge */}
      {jsonOpen && engineRef.current && (
        <JsonModal
          initialJson={engineRef.current.exportEditorJson()}
          onImport={(raw) => engineRef.current!.importEditorJson(raw)}
          onClose={() => setJsonOpen(false)}
        />
      )}
    </div>
  );
}
