import React, { useMemo, useRef, useState } from 'react';
import { Check, GitBranch, Hammer, Lock, Minus, Plus, RotateCcw, Star, X } from 'lucide-react';
import { getItem } from '../items/itemDb';
import { ItemIconSvg } from '../items/itemIcons';
import { RECIPES } from '../items/recipes';
import { TECH_TREE_NODES } from '../items/techTree';
import { CraftCategory, HudSnapshot, Recipe } from '../types/game';
import { countItem } from '../systems/inventoryUtils';

interface CraftingModalProps {
  snap: HudSnapshot;
  initialTab?: 'craft' | 'tech';
  onCraft: (recipeId: string, qty: number) => void;
  onCancelCraft: (uid: string) => void;
  onUnlockTech: (nodeId: string) => void;
  onToggleFavorite: (itemId: string) => void;
  onClose: () => void;
}

const CATEGORIES: Array<{ id: CraftCategory; label: string }> = [
  { id: 'favorites', label: 'Избранное' },
  { id: 'construction', label: 'Стройка' },
  { id: 'items', label: 'Предметы' },
  { id: 'resources', label: 'Ресурсы' },
  { id: 'clothing', label: 'Броня' },
  { id: 'tools', label: 'Инструм.' },
  { id: 'medical', label: 'Медицина' },
  { id: 'weapons', label: 'Оружие' },
  { id: 'ammo', label: 'Патроны' },
  { id: 'traps', label: 'Ловушки' },
  { id: 'electrical', label: 'Электр.' },
];

const TREE_W = 520;
const TREE_H = 660;

export const CraftingModal: React.FC<CraftingModalProps> = ({
  snap,
  initialTab = 'craft',
  onCraft,
  onCancelCraft,
  onUnlockTech,
  onToggleFavorite,
  onClose,
}) => {
  const [tab, setTab] = useState<'craft' | 'tech'>(initialTab);
  const [cat, setCat] = useState<CraftCategory>('favorites');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(RECIPES[0]?.id ?? '');
  const [qty, setQty] = useState(1);

  // Tech tree state: pan, zoom, selected node bottom sheet
  const getFitZoom = () => (typeof window !== 'undefined' && window.innerWidth < 560 ? Math.max(0.62, Math.min(0.95, (window.innerWidth - 28) / TREE_W)) : 1.0);
  const [techTier, setTechTier] = useState<1 | 2 | 3>(1);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(getFitZoom);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const treeLayerRef = useRef<HTMLDivElement>(null);
  const panRef = useRef({ x: 0, y: 0 });
  const zoomRef = useRef(zoom);
  const dragRef = useRef<{ x: number; y: number; px: number; py: number; moved: boolean } | null>(null);
  const pinchDistRef = useRef<number | null>(null);

  const applyTreeTransform = (nx: number, ny: number, nz: number) => {
    panRef.current = { x: nx, y: ny };
    zoomRef.current = nz;
    if (treeLayerRef.current) {
      treeLayerRef.current.style.transform = `translate3d(${nx}px, ${ny}px, 0) scale(${nz})`;
    }
  };

  const playerCount = (id: string) => countItem(snap.inventory, id) + countItem(snap.hotbar, id);
  const scrapCount = playerCount('scrap');

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return RECIPES.filter((r) => {
      if (q) {
        const def = getItem(r.itemId);
        return def.name.toLowerCase().includes(q) || def.shortName.toLowerCase().includes(q);
      }
      if (cat === 'favorites') return snap.favorites.includes(r.itemId);
      return r.category === cat;
    });
  }, [cat, search, snap.favorites]);

  const selectedRecipe: Recipe | undefined =
    RECIPES.find((r) => r.id === selectedId) ?? filteredRecipes[0];

  const canCraftRecipe = (r: Recipe, count = 1) => {
    if (r.blueprintRequired && !snap.unlockedBlueprints.includes(r.itemId)) return false;
    if (r.workbenchLevel > snap.status.workbenchLevel) return false;
    return r.ingredients.every((ing) => playerCount(ing.id) >= ing.count * count);
  };

  const techNodes = useMemo(
    () => TECH_TREE_NODES.filter((n) => n.tier === techTier),
    [techTier]
  );

  const selectedTechNode = useMemo(
    () => techNodes.find((n) => n.id === selectedNodeId) ?? techNodes[0] ?? null,
    [techNodes, selectedNodeId]
  );

  const resetTechView = () => {
    const z = Number(getFitZoom().toFixed(2));
    applyTreeTransform(0, 0, z);
    setZoom(z);
    setPan({ x: 0, y: 0 });
  };

  const stepZoom = (delta: number) => {
    const nz = Math.max(0.62, Math.min(1.65, Number((zoomRef.current + delta).toFixed(2))));
    applyTreeTransform(panRef.current.x, panRef.current.y, nz);
    setZoom(nz);
  };

  const handleTechPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragRef.current = { x: e.clientX, y: e.clientY, px: panRef.current.x, py: panRef.current.y, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const handleTechPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;
    const nx = Math.max(-240, Math.min(240, dragRef.current.px + dx));
    const ny = Math.max(-320, Math.min(180, dragRef.current.py + dy));
    // Direct DOM transform avoids React rerenders on every drag frame
    applyTreeTransform(nx, ny, zoomRef.current);
  };
  const handleTechPointerUp = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setPan({ ...panRef.current });
  };

  const handleTechTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      if (pinchDistRef.current !== null) {
        const delta = (dist - pinchDistRef.current) * 0.004;
        const nz = Math.max(0.62, Math.min(1.65, zoomRef.current + delta));
        applyTreeTransform(panRef.current.x, panRef.current.y, nz);
      }
      pinchDistRef.current = dist;
    }
  };
  const handleTechTouchEnd = () => {
    if (pinchDistRef.current !== null) {
      pinchDistRef.current = null;
      setZoom(Number(zoomRef.current.toFixed(2)));
    }
  };

  return (
    <div className="safe-area fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-1.5 sm:p-4">
      <div className="flex h-[min(680px,95vh)] w-full max-w-5xl flex-col rounded-sm border border-[#d6c6ae]/25 bg-[#181613] shadow-2xl">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d6c6ae]/15 px-3 py-2 sm:px-4">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setTab('craft')}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-sm px-3 text-xs font-bold tracking-wider uppercase ${
                tab === 'craft' ? 'bg-[#cd412b] text-white' : 'bg-[#24211c] text-[#d6c6ae] hover:text-white'
              }`}
            >
              <Hammer className="h-4 w-4" />
              Крафт
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('tech');
                resetTechView();
              }}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-sm px-3 text-xs font-bold tracking-wider uppercase ${
                tab === 'tech' ? 'bg-[#3d8eb9] text-white' : 'bg-[#24211c] text-[#d6c6ae] hover:text-white'
              }`}
            >
              <GitBranch className="h-4 w-4" />
              Изучения
            </button>
            <span className="font-mono-num rounded-sm border border-[#d6c6ae]/18 bg-[#221f1b] px-2 py-1 text-[11px] font-bold text-[#d9822b]">
              Скрап: {scrapCount}
            </span>
            <span className="font-mono-num hidden rounded-sm border border-[#d6c6ae]/18 bg-[#221f1b] px-2 py-1 text-[11px] text-[#6c8e3c] sm:inline">
              Верстак Ур. {snap.status.workbenchLevel}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть крафт"
            className="rounded-sm p-1.5 text-[#9f9688] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {tab === 'craft' ? (
          <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
            {/* Categories */}
            <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-[#d6c6ae]/12 bg-[#141210] p-2 sm:w-36 sm:flex-col sm:overflow-y-auto sm:border-r sm:border-b-0">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCat(c.id);
                    setSearch('');
                  }}
                  className={`shrink-0 rounded-sm px-2.5 py-1.5 text-left text-xs font-bold tracking-wide uppercase ${
                    cat === c.id && !search
                      ? 'bg-[#cd412b] text-white'
                      : 'text-[#9f9688] hover:bg-[#24211c] hover:text-[#ede6da]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {/* Recipe Grid */}
            <div className="flex min-w-0 flex-1 flex-col border-b border-[#d6c6ae]/12 sm:border-r sm:border-b-0">
              <div className="p-2">
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Поиск рецепта..."
                  className="w-full rounded-sm border border-[#d6c6ae]/20 bg-[#12100e] px-3 py-1.5 text-xs text-[#ede6da] placeholder:text-[#9f9688]/60"
                />
              </div>
              <div className="scrollable-ui grid flex-1 grid-cols-2 content-start gap-2 p-2 sm:grid-cols-3 md:grid-cols-4">
                {filteredRecipes.map((r) => {
                  const def = getItem(r.itemId);
                  const unlocked = !r.blueprintRequired || snap.unlockedBlueprints.includes(r.itemId);
                  const craftable = canCraftRecipe(r, 1);
                  const isSel = selectedRecipe?.id === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(r.id);
                        setQty(1);
                      }}
                      className={`relative flex min-h-[84px] flex-col items-center justify-center rounded-sm border px-1.5 py-2 text-center transition-colors ${
                        isSel
                          ? 'border-[#3d8eb9] bg-[#244357]/90'
                          : craftable
                          ? 'border-[#6c8e3c]/50 bg-[#22281c] hover:border-[#6c8e3c]'
                          : 'border-[#d6c6ae]/14 bg-[#1c1a17] opacity-80 hover:opacity-100'
                      }`}
                    >
                      {!unlocked && <Lock className="absolute top-1 right-1 h-3 w-3 text-[#d9822b]" />}
                      {r.workbenchLevel > 0 && (
                        <span className="font-mono-num absolute top-1 left-1 rounded-[2px] bg-black/60 px-1 text-[9px] text-[#9f9688]">
                          T{r.workbenchLevel}
                        </span>
                      )}
                      <ItemIconSvg itemId={r.itemId} size={34} />
                      <span className="mt-1 line-clamp-2 break-words text-[10px] leading-tight font-bold text-[#ede6da]">
                        {def.shortName}
                      </span>
                    </button>
                  );
                })}
                {filteredRecipes.length === 0 && (
                  <div className="col-span-full py-8 text-center text-xs text-[#9f9688]">
                    Нет рецептов в этой категории
                  </div>
                )}
              </div>
            </div>

            {/* Selected Recipe Inspector + Queue */}
            <div className="flex w-full shrink-0 flex-col justify-between bg-[#1c1a17] p-3 sm:w-72">
              {selectedRecipe ? (() => {
                const def = getItem(selectedRecipe.itemId);
                const unlocked = !selectedRecipe.blueprintRequired || snap.unlockedBlueprints.includes(selectedRecipe.itemId);
                const isFav = snap.favorites.includes(selectedRecipe.itemId);
                const ok = canCraftRecipe(selectedRecipe, qty);
                return (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-12 w-12 items-center justify-center rounded-sm border border-[#d6c6ae]/20 bg-[#141210]">
                          <ItemIconSvg itemId={selectedRecipe.itemId} size={36} />
                        </div>
                        <div>
                          <div className="text-sm font-extrabold uppercase text-[#ede6da]">{def.name}</div>
                          <div className="font-mono-num text-[11px] text-[#9f9688]">
                            ×{selectedRecipe.outputCount} · {selectedRecipe.craftTime}с
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(selectedRecipe.itemId)}
                        aria-label="В избранное"
                        className="p-1 text-[#d9822b]"
                      >
                        <Star className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                    <p className="font-ui text-xs text-[#9f9688]">{def.description}</p>
                    <div className="space-y-1">
                      {selectedRecipe.workbenchLevel > 0 && (
                        <div
                          className={`text-[11px] font-bold uppercase ${
                            snap.status.workbenchLevel >= selectedRecipe.workbenchLevel ? 'text-[#6c8e3c]' : 'text-[#cd412b]'
                          }`}
                        >
                          Требуется Верстак Ур. {selectedRecipe.workbenchLevel}
                        </div>
                      )}
                      {!unlocked && (
                        <div className="text-[11px] font-bold uppercase text-[#d9822b]">
                          Чертёж не изучен (Дерево технологий)
                        </div>
                      )}
                      {selectedRecipe.ingredients.map((ing) => {
                        const have = playerCount(ing.id);
                        const need = ing.count * qty;
                        const enough = have >= need;
                        return (
                          <div key={ing.id} className="flex items-center justify-between rounded-sm bg-[#141210] px-2 py-1 text-xs">
                            <span className="text-[#d6c6ae]">{getItem(ing.id).shortName}</span>
                            <span className={`font-mono-num font-bold ${enough ? 'text-[#6c8e3c]' : 'text-[#cd412b]'}`}>
                              {have} / {need}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <div className="flex items-center rounded-sm border border-[#d6c6ae]/20 bg-[#141210]">
                        <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="h-9 w-8 font-bold text-[#ede6da] hover:bg-[#2a2621]">-</button>
                        <span className="font-mono-num w-8 text-center text-xs font-bold text-white">{qty}</span>
                        <button type="button" onClick={() => setQty((q) => Math.min(20, q + 1))} className="h-9 w-8 font-bold text-[#ede6da] hover:bg-[#2a2621]">+</button>
                      </div>
                      <button
                        type="button"
                        disabled={!ok}
                        onClick={() => onCraft(selectedRecipe.id, qty)}
                        className={`min-h-[38px] flex-1 rounded-sm text-xs font-extrabold tracking-widest uppercase ${
                          ok ? 'bg-[#6c8e3c] text-white hover:bg-[#7da348]' : 'cursor-not-allowed bg-[#2a2621] text-[#9f9688]'
                        }`}
                      >
                        Создать
                      </button>
                    </div>
                  </div>
                );
              })() : (
                <div className="text-xs text-[#9f9688]">Выберите рецепт</div>
              )}

              <div className="mt-2 border-t border-[#d6c6ae]/15 pt-2">
                <div className="mb-1 text-[10px] font-bold tracking-widest uppercase text-[#9f9688]">
                  Очередь крафта ({snap.craftQueue.length})
                </div>
                <div className="scrollable-ui flex max-h-24 flex-col gap-1">
                  {snap.craftQueue.map((q) => {
                    const pct = Math.max(0, Math.min(100, ((q.totalTime - q.remainingTime) / q.totalTime) * 100));
                    return (
                      <div key={q.uid} className="relative overflow-hidden rounded-sm border border-[#d6c6ae]/15 bg-[#141210] px-2 py-1">
                        <div className="pointer-events-none absolute inset-y-0 left-0 bg-[#6c8e3c]/30" style={{ width: `${pct}%` }} />
                        <div className="relative flex items-center justify-between text-xs">
                          <span className="truncate font-bold text-[#ede6da]">
                            {getItem(q.itemId).shortName} ×{q.outputCount}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono-num text-[10px] text-[#d9822b]">{Math.ceil(q.remainingTime)}с</span>
                            <button type="button" onClick={() => onCancelCraft(q.uid)} aria-label="Отменить крафт" className="text-[#9f9688] hover:text-[#cd412b]">
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {snap.craftQueue.length === 0 && (
                    <div className="text-[11px] text-[#9f9688]/60">Очередь пуста</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ===== v2 Touch-Friendly Vertical Top-Down Tech Tree ===== */
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Tier Tabs + Zoom Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d6c6ae]/12 bg-[#141210] px-2.5 py-2 sm:px-4">
              <div className="flex items-center gap-1">
                {([1, 2, 3] as Array<1 | 2 | 3>).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setTechTier(t);
                      setSelectedNodeId(null);
                      resetTechView();
                    }}
                    className={`min-h-[34px] rounded-sm border px-2.5 text-xs font-bold uppercase sm:px-3 ${
                      techTier === t
                        ? 'border-[#3d8eb9] bg-[#3d8eb9] text-white'
                        : 'border-[#d6c6ae]/18 bg-[#24211c] text-[#d6c6ae]'
                    }`}
                  >
                    Ур. {t}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => stepZoom(-0.15)}
                  aria-label="Уменьшить"
                  className="flex h-8 w-8 items-center justify-center rounded-sm border border-[#d6c6ae]/20 bg-[#24211c] text-[#ede6da]"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono-num w-11 text-center text-[11px] font-bold text-[#d6c6ae]">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => stepZoom(0.15)}
                  aria-label="Увеличить"
                  className="flex h-8 w-8 items-center justify-center rounded-sm border border-[#d6c6ae]/20 bg-[#24211c] text-[#ede6da]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={resetTechView}
                  aria-label="Сбросить вид"
                  className="flex h-8 items-center gap-1 rounded-sm border border-[#d6c6ae]/20 bg-[#24211c] px-2 text-[10px] font-bold uppercase text-[#d6c6ae]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Сброс
                </button>
              </div>
            </div>

            {/* Interactive Pan / Pinch-Zoom Vertical Tree Surface (Zero Empty Top Void!) */}
            <div
              onPointerDown={handleTechPointerDown}
              onPointerMove={handleTechPointerMove}
              onPointerUp={handleTechPointerUp}
              onPointerCancel={handleTechPointerUp}
              onTouchMove={handleTechTouchMove}
              onTouchEnd={handleTechTouchEnd}
              className="relative flex min-h-0 flex-1 cursor-grab touch-none items-start justify-center overflow-hidden bg-[#12100e] pt-3 active:cursor-grabbing"
            >
              <div
                ref={treeLayerRef}
                className="relative shrink-0 origin-top will-change-transform"
                style={{
                  width: TREE_W,
                  height: TREE_H,
                  transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                }}
              >
                {/* Clean Orthogonal / Curved SVG Connectors computed from node centers */}
                <svg className="pointer-events-none absolute inset-0 h-full w-full" width={TREE_W} height={TREE_H}>
                  {techNodes.map((n) => {
                    if (!n.parentId) return null;
                    const parent = techNodes.find((p) => p.id === n.parentId);
                    if (!parent) return null;
                    const done = snap.unlockedBlueprints.includes(n.itemId);
                    const pDone = snap.unlockedBlueprints.includes(parent.itemId);
                    const midY = (parent.y + n.y) / 2;
                    const path = `M ${parent.x} ${parent.y + 34} C ${parent.x} ${midY}, ${n.x} ${midY}, ${n.x} ${n.y - 34}`;
                    return (
                      <path
                        key={`${parent.id}-${n.id}`}
                        d={path}
                        fill="none"
                        stroke={done ? '#6c8e3c' : pDone ? '#3d8eb9' : '#4a433b'}
                        strokeWidth={done ? 3 : 2.2}
                        strokeLinecap="round"
                      />
                    );
                  })}
                </svg>

                {techNodes.map((n) => {
                  const def = getItem(n.itemId);
                  const unlocked = snap.unlockedBlueprints.includes(n.itemId);
                  const parent = n.parentId ? techNodes.find((p) => p.id === n.parentId) : null;
                  const parentUnlocked = !parent || snap.unlockedBlueprints.includes(parent.itemId);
                  const canBuy = !unlocked && parentUnlocked && scrapCount >= n.scrapCost;
                  const isSel = selectedTechNode?.id === n.id;

                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => setSelectedNodeId(n.id)}
                      style={{ left: n.x, top: n.y }}
                      className={`absolute flex h-[72px] w-[96px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-sm border-2 p-1 transition-colors ${
                        isSel ? 'ring-2 ring-white/80' : ''
                      } ${
                        unlocked
                          ? 'border-[#6c8e3c] bg-[#1f2e17]'
                          : canBuy
                          ? 'border-[#d9822b] bg-[#362616]'
                          : parentUnlocked
                          ? 'border-[#3d8eb9] bg-[#1a2936]'
                          : 'border-[#4a433b] bg-[#181613] opacity-65'
                      }`}
                    >
                      {unlocked && <Check className="absolute top-1 right-1 h-3.5 w-3.5 text-[#88c448]" />}
                      {!unlocked && !parentUnlocked && <Lock className="absolute top-1 right-1 h-3 w-3 text-[#7a7267]" />}
                      <ItemIconSvg itemId={n.itemId} size={30} />
                      <span className="mt-0.5 line-clamp-1 text-[9px] font-bold text-[#ede6da]">
                        {def.shortName}
                      </span>
                      {!unlocked && (
                        <span className={`font-mono-num text-[9px] font-bold ${scrapCount >= n.scrapCost ? 'text-[#f0b44c]' : 'text-[#e06351]'}`}>
                          {n.scrapCost} скр.
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Sheet Details & Primary Unlock Action */}
            {selectedTechNode && (() => {
              const def = getItem(selectedTechNode.itemId);
              const unlocked = snap.unlockedBlueprints.includes(selectedTechNode.itemId);
              const parent = selectedTechNode.parentId ? techNodes.find((p) => p.id === selectedTechNode.parentId) : null;
              const parentUnlocked = !parent || snap.unlockedBlueprints.includes(parent.itemId);
              const canBuy = !unlocked && parentUnlocked && scrapCount >= selectedTechNode.scrapCost;
              return (
                <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[#d6c6ae]/20 bg-[#1d1a16] px-3 py-2.5 sm:px-4">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-[#d6c6ae]/20 bg-[#13110f]">
                      <ItemIconSvg itemId={selectedTechNode.itemId} size={32} />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold uppercase text-[#ede6da] sm:text-sm">
                        {def.name}
                      </div>
                      <div className="truncate font-ui text-[11px] text-[#9f9688]">
                        {unlocked
                          ? 'Чертёж уже изучен'
                          : !parentUnlocked && parent
                          ? `Сначала изучите: ${getItem(parent.itemId).shortName}`
                          : `Стоимость: ${selectedTechNode.scrapCost} скрапа (у вас ${scrapCount})`}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canBuy}
                    onClick={() => onUnlockTech(selectedTechNode.id)}
                    className={`min-h-[42px] shrink-0 rounded-sm px-4 text-xs font-extrabold tracking-widest uppercase ${
                      unlocked
                        ? 'bg-[#2a3821] text-[#88c448]'
                        : canBuy
                        ? 'bg-[#d9822b] text-[#141311] hover:bg-[#eb963d]'
                        : 'cursor-not-allowed bg-[#2a2621] text-[#7a7267]'
                    }`}
                  >
                    {unlocked ? 'Изучено' : 'Изучить'}
                  </button>
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
};
