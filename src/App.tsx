import React, { useEffect, useRef, useState } from 'react';
import { RustGameEngine } from './engine/gameEngine';
import { getItem } from './items/itemDb';
import { HudSnapshot, WorldConfig } from './types/game';
import { CodeLockModal } from './ui/CodeLockModal';
import { ConsoleModal } from './ui/ConsoleModal';
import { CraftingModal } from './ui/CraftingModal';
import { DeathModal } from './ui/DeathModal';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { HudOverlay } from './ui/HudOverlay';
import { InventoryModal } from './ui/InventoryModal';
import { MapModal } from './ui/MapModal';
import { RadialMenu } from './ui/RadialMenu';
import { SettingsModal } from './ui/SettingsModal';
import { ShopModal } from './ui/ShopModal';
import { TitleScreen } from './ui/TitleScreen';

type ActiveModal = 'none' | 'inventory' | 'craft' | 'tech' | 'map' | 'console' | 'settings';

const INITIAL_WORLD_CONFIG: WorldConfig = {
  seed: 2026,
  gatherRate: 2,
  difficulty: 'normal',
  botCount: 8,
  dayLength: '30',
  decayEnabled: true,
};

function RustMobileApp() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<RustGameEngine | null>(null);
  const [snap, setSnap] = useState<HudSnapshot | null>(null);
  const [modal, setModal] = useState<ActiveModal>('none');
  const [radialMode, setRadialMode] = useState<'build' | 'hammer' | null>(null);

  // Mount Three.js engine once
  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new RustGameEngine(mountRef.current, (nextSnap) => {
      setSnap(nextSnap);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Automatically open inventory when player opens a container with [E]
  const containerId = snap?.activeContainer?.id ?? null;
  useEffect(() => {
    if (containerId && modal !== 'inventory') {
      setModal('inventory');
    }
  }, [containerId]);

  // Sync engine menuOpen flag so pointer lock & player movement pause properly
  const isAnyOverlayOpen =
    !snap ||
    snap.phase !== 'playing' ||
    modal !== 'none' ||
    radialMode !== null ||
    !!snap.codeLockPrompt;

  useEffect(() => {
    engineRef.current?.setMenuOpen(isAnyOverlayOpen);
  }, [isAnyOverlayOpen]);

  // Global hotkeys for menus (Tab, Q, M, G, B, F1, Escape, P)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';

      if (e.code === 'Escape') {
        if (radialMode) {
          setRadialMode(null);
          return;
        }
        if (snap?.codeLockPrompt) {
          engineRef.current?.closeCodeLock();
          return;
        }
        if (modal !== 'none') {
          if (modal === 'inventory') engineRef.current?.closeContainer();
          setModal('none');
          return;
        }
        if (snap?.phase === 'playing') {
          setModal('settings');
        }
        return;
      }

      if (e.code === 'F1') {
        e.preventDefault();
        if (snap?.phase === 'playing') {
          setModal((m) => (m === 'console' ? 'none' : 'console'));
        }
        return;
      }

      if (inInput || snap?.phase !== 'playing') return;

      if (e.code === 'Tab') {
        e.preventDefault();
        setRadialMode(null);
        setModal((m) => {
          if (m === 'inventory') {
            engineRef.current?.closeContainer();
            return 'none';
          }
          return 'inventory';
        });
      } else if (e.code === 'KeyQ') {
        e.preventDefault();
        setRadialMode(null);
        setModal((m) => (m === 'craft' || m === 'tech' ? 'none' : 'craft'));
      } else if (e.code === 'KeyM' || e.code === 'KeyG') {
        e.preventDefault();
        setRadialMode(null);
        setModal((m) => (m === 'map' ? 'none' : 'map'));
      } else if (e.code === 'KeyP') {
        e.preventDefault();
        setModal((m) => (m === 'settings' ? 'none' : 'settings'));
      } else if (e.code === 'KeyB') {
        const held = snap.hotbar[snap.selectedHotbar];
        const def = held ? getItem(held.itemId) : null;
        if (def?.isBuildingPlan) {
          setRadialMode((r) => (r === 'build' ? null : 'build'));
        } else if (def?.isHammer) {
          setRadialMode((r) => (r === 'hammer' ? null : 'hammer'));
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal, radialMode, snap]);

  const closeModal = () => {
    if (modal === 'inventory') engineRef.current?.closeContainer();
    setModal('none');
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#141311]">
      {/* Isolated WebGL canvas mount point */}
      <div ref={mountRef} className="fixed inset-0" />

      {/* Title Screen over live 3D island flyover */}
      {snap?.phase === 'title' && (
        <TitleScreen
          hasSave={snap.hasSave}
          defaultConfig={snap.worldConfig ?? INITIAL_WORLD_CONFIG}
          loadingAssets={snap.loadingAssets}
          loadingProgress={snap.loadingProgress}
          loadingLabel={snap.loadingLabel}
          onContinue={() => {
            setModal('none');
            engineRef.current?.continueGame();
          }}
          onNewGame={(cfg) => {
            setModal('none');
            engineRef.current?.startNewGame(cfg);
          }}
        />
      )}

      {/* WebGL context recovery notice (mobile Chrome Android safety) */}
      {snap?.contextLost && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 text-center">
          <div className="rounded-sm border border-[#d9822b]/60 bg-[#181613] px-5 py-4 text-sm text-[#ede6da] shadow-2xl">
            <div className="font-bold tracking-wider text-[#d9822b] uppercase">Восстановление графики…</div>
            <div className="mt-1 text-xs text-[#a8a095]">WebGL-контекст временно приостановлен системой.</div>
          </div>
        </div>
      )}

      {/* Active Gameplay HUD */}
      {snap?.phase === 'playing' && (
        <HudOverlay
          snap={snap}
          onSelectHotbar={(idx) => engineRef.current?.selectHotbar(idx)}
          onOpenInventory={() => setModal('inventory')}
          onOpenCraft={() => setModal('craft')}
          onOpenMap={() => setModal('map')}
          onOpenConsole={() => setModal('console')}
          onOpenSettings={() => setModal('settings')}
          onToggleMute={() =>
            engineRef.current?.updateSettings({ muted: !snap.settings.muted })
          }
          onOpenRadial={(m) => setRadialMode(m)}
          onRotate={() => engineRef.current?.rotateAction()}
          onMobileMove={(x, y) => engineRef.current?.setMobileMove(x, y)}
          onLookDelta={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
          onMobileFire={(held) => engineRef.current?.setMobileFire(held)}
          onToggleAds={() => engineRef.current?.toggleAds()}
          onToggleCrouch={() => engineRef.current?.toggleCrouch()}
          onToggleAutoRun={() => engineRef.current?.toggleAutoRun()}
          onSetAltLook={(a) => engineRef.current?.setAltLook(a)}
          onJump={() => engineRef.current?.jumpAction()}
          onReload={() => engineRef.current?.reloadAction()}
          onInteract={() => engineRef.current?.interactAction()}
          onVehicleLift={(val) => engineRef.current?.setVehicleLift(val)}
          onRefuelVehicle={() => engineRef.current?.refuelActiveVehicle()}
          onExitVehicle={() => engineRef.current?.exitVehicle()}
        />
      )}

      {/* Inventory & Container Modal */}
      {snap?.phase === 'playing' && modal === 'inventory' && (
        <InventoryModal
          snap={snap}
          onMoveSlot={(ft, fi, tt, ti) => engineRef.current?.moveSlot(ft, fi, tt, ti)}
          onUseItem={(src, idx) => engineRef.current?.useItem(src, idx)}
          onDropItem={(src, idx) => engineRef.current?.dropItem(src, idx)}
          onSplitItem={(src, idx, amt) => engineRef.current?.splitItem(src, idx, amt)}
          onTakeAll={() => engineRef.current?.takeAllFromContainer()}
          onToggleContainerActive={() => engineRef.current?.toggleContainerActive()}
          onResearchItem={() => engineRef.current?.researchActiveItem()}
          onClearTcAuth={() => engineRef.current?.clearTcAuth()}
          onCloseContainer={() => engineRef.current?.closeContainer()}
          onClose={closeModal}
        />
      )}

      {/* Crafting & Tech Tree Modal */}
      {snap?.phase === 'playing' && (modal === 'craft' || modal === 'tech') && (
        <CraftingModal
          snap={snap}
          initialTab={modal === 'tech' ? 'tech' : 'craft'}
          onCraft={(id, q) => engineRef.current?.craftRecipe(id, q)}
          onCancelCraft={(uid) => engineRef.current?.cancelCraft(uid)}
          onUnlockTech={(id) => engineRef.current?.unlockTechNode(id)}
          onToggleFavorite={(id) => engineRef.current?.toggleFavorite(id)}
          onClose={closeModal}
        />
      )}

      {/* Map Modal */}
      {snap?.phase === 'playing' && modal === 'map' && (
        <MapModal
          snap={snap}
          onToggleMarker={(x, z) => engineRef.current?.toggleMarker(x, z)}
          onClose={closeModal}
        />
      )}

      {/* F1 Console Modal */}
      {snap?.phase === 'playing' && modal === 'console' && (
        <ConsoleModal
          onRunCommand={(cmd) => engineRef.current?.runConsoleCommand(cmd) ?? ''}
          onClose={closeModal}
        />
      )}

      {/* Pause & Settings Modal */}
      {snap?.phase === 'playing' && modal === 'settings' && (
        <SettingsModal
          settings={snap.settings}
          lastSavedAt={snap.lastSavedAt}
          onUpdate={(patch) => engineRef.current?.updateSettings(patch)}
          onSave={() => engineRef.current?.saveGame(false)}
          onResetSave={() => engineRef.current?.resetSave()}
          onResume={closeModal}
          onReturnToTitle={() => {
            engineRef.current?.saveGame(true);
            setModal('none');
            engineRef.current?.setPhase('title');
          }}
        />
      )}

      {/* Radial Wheel for Building Plan & Hammer */}
      {snap?.phase === 'playing' && radialMode && (
        <RadialMenu
          mode={radialMode}
          currentPiece={snap.buildPiece}
          currentHammerMode={snap.hammerMode}
          onSelectPiece={(p) => engineRef.current?.setBuildPiece(p)}
          onSelectHammer={(m) => engineRef.current?.setHammerMode(m)}
          onRotate={() => engineRef.current?.rotateAction()}
          onClose={() => setRadialMode(null)}
        />
      )}

      {/* Code Lock PIN Modal */}
      {snap?.phase === 'playing' && snap.codeLockPrompt && (
        <CodeLockModal
          mode={snap.codeLockPrompt.mode}
          wrongFlash={snap.codeLockPrompt.wrongFlash}
          onSubmit={(pin) => engineRef.current?.submitCodeLock(pin)}
          onClose={() => engineRef.current?.closeCodeLock()}
        />
      )}

      {/* Safe Zone Vending Machine Shop Modal */}
      {snap?.phase === 'playing' && snap.shopKind && (
        <ShopModal
          snap={snap}
          kind={snap.shopKind}
          onBuy={(offer) => engineRef.current?.buyShopOffer(offer)}
          onClose={() => engineRef.current?.closeShop()}
        />
      )}

      {/* Death & Respawn Screen */}
      {snap?.phase === 'gameover' && (
        <DeathModal
          deathInfo={snap.deathInfo}
          sleepingBags={snap.sleepingBags}
          onRespawn={(bagId) => {
            setModal('none');
            engineRef.current?.respawnAt(bagId);
          }}
          onRenameBag={(bagId, name) => engineRef.current?.renameBag(bagId, name)}
          onDeleteBag={(bagId) => engineRef.current?.deleteBag(bagId)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <RustMobileApp />
    </ErrorBoundary>
  );
}
