import React, { useState } from 'react';
import { ArrowDownToLine, Flame, FlaskConical, Power, Shield, Trash2, X } from 'lucide-react';
import { getItem } from '../items/itemDb';
import { ARMOR_SLOT_NAMES, ArmorSlotType, HudSnapshot, InventorySlot } from '../types/game';
import { ItemSlotBox } from './components/ItemIcon';

interface InventoryModalProps {
  snap: HudSnapshot;
  onMoveSlot: (
    fromType: 'inv' | 'hotbar' | 'armor' | 'container',
    fromIdx: number,
    toType: 'inv' | 'hotbar' | 'armor' | 'container',
    toIdx: number
  ) => void;
  onUseItem: (source: 'inv' | 'hotbar', idx: number) => void;
  onDropItem: (source: 'inv' | 'hotbar', idx: number) => void;
  onSplitItem: (source: 'inv' | 'hotbar', idx: number, amount?: number) => void;
  onTakeAll: () => void;
  onToggleContainerActive: () => void;
  onResearchItem: () => void;
  onClearTcAuth: () => void;
  onCloseContainer: () => void;
  onClose: () => void;
}

type SlotRef = { type: 'inv' | 'hotbar' | 'armor' | 'container'; idx: number };

const ARMOR_ORDER: ArmorSlotType[] = ['head', 'chest', 'legs', 'feet', 'hands', 'suit', 'backpack'];

export const InventoryModal: React.FC<InventoryModalProps> = ({
  snap,
  onMoveSlot,
  onUseItem,
  onDropItem,
  onSplitItem,
  onTakeAll,
  onToggleContainerActive,
  onResearchItem,
  onClearTcAuth,
  onCloseContainer,
  onClose,
}) => {
  const [selected, setSelected] = useState<SlotRef | null>(null);
  const [dragRef, setDragRef] = useState<SlotRef | null>(null);

  const getSlot = (ref: SlotRef | null): InventorySlot | null => {
    if (!ref) return null;
    if (ref.type === 'inv') return snap.inventory[ref.idx];
    if (ref.type === 'hotbar') return snap.hotbar[ref.idx];
    if (ref.type === 'armor') return snap.armor[ref.idx];
    return snap.activeContainer?.slots[ref.idx] ?? null;
  };

  const handleClick = (ref: SlotRef, e: React.MouseEvent) => {
    const clickedSlot = getSlot(ref);
    if (e.shiftKey && clickedSlot && snap.activeContainer && ref.type !== 'container') {
      const empty = snap.activeContainer.slots.findIndex((s) => s === null);
      if (empty !== -1) {
        onMoveSlot(ref.type, ref.idx, 'container', empty);
        setSelected(null);
        return;
      }
    }
    if (selected && (selected.type !== ref.type || selected.idx !== ref.idx)) {
      onMoveSlot(selected.type, selected.idx, ref.type, ref.idx);
      setSelected(null);
    } else if (clickedSlot) {
      setSelected(ref);
    } else {
      setSelected(null);
    }
  };

  const selSlot = getSlot(selected);
  const selDef = selSlot ? getItem(selSlot.itemId) : null;
  const container = snap.activeContainer;
  const isPowerMachine =
    container &&
    ['furnace', 'large_furnace', 'campfire', 'oil_refinery', 'recycler'].includes(container.type);

  return (
    <div className="safe-area fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-2 sm:p-4">
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col rounded-sm border border-[#d6c6ae]/25 bg-[#181613] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#d6c6ae]/15 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-extrabold tracking-widest uppercase text-[#ede6da]">
              Инвентарь (Tab)
            </h2>
            {container && (
              <span className="rounded-sm bg-[#cd412b]/20 px-2 py-0.5 text-xs font-bold uppercase text-[#ff8675]">
                Открыт: {container.title}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              if (container) onCloseContainer();
              onClose();
            }}
            aria-label="Закрыть инвентарь"
            className="rounded-sm p-1 text-[#9f9688] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 3-Column Rust Inventory Body */}
        <div className="scrollable-ui grid flex-1 grid-cols-1 gap-3 p-3 lg:grid-cols-[210px_1fr_290px]">
          {/* Left: Armor & Protection stats */}
          <div className="flex flex-col gap-2.5 rounded-sm border border-[#d6c6ae]/15 bg-[#1f1c18] p-3">
            <div className="flex items-center gap-1.5 text-xs font-bold tracking-widest uppercase text-[#d9822b]">
              <Shield className="h-4 w-4" />
              Экипировка
            </div>
            <div className="grid grid-cols-4 gap-1.5 lg:grid-cols-2">
              {ARMOR_ORDER.map((armorType, idx) => (
                <ItemSlotBox
                  key={armorType}
                  slot={snap.armor[idx]}
                  size={50}
                  placeholder={ARMOR_SLOT_NAMES[armorType]}
                  selected={selected?.type === 'armor' && selected.idx === idx}
                  onClick={(e) => handleClick({ type: 'armor', idx }, e)}
                  onDragStart={() => setDragRef({ type: 'armor', idx })}
                  onDrop={() => {
                    if (dragRef) {
                      onMoveSlot(dragRef.type, dragRef.idx, 'armor', idx);
                      setDragRef(null);
                    }
                  }}
                />
              ))}
            </div>
            <div className="font-mono-num mt-1 grid grid-cols-2 gap-1 text-[11px] text-[#d6c6ae]">
              <div className="rounded-sm bg-[#141210] px-2 py-1">Пули: {snap.armorStats.projectile}%</div>
              <div className="rounded-sm bg-[#141210] px-2 py-1">Ближ.: {snap.armorStats.melee}%</div>
              <div className="rounded-sm bg-[#141210] px-2 py-1">Взрыв: {snap.armorStats.explosion}%</div>
              <div className="rounded-sm bg-[#141210] px-2 py-1">Рад.: {snap.armorStats.radiation}%</div>
              <div className="rounded-sm bg-[#141210] px-2 py-1">Холод: {snap.armorStats.cold > 0 ? '+' : ''}{snap.armorStats.cold}°C</div>
              <div className="rounded-sm bg-[#141210] px-2 py-1">Влага: {snap.armorStats.wet}%</div>
            </div>
          </div>

          {/* Center: Main 24 + Hotbar 6 + Inspector */}
          <div className="flex flex-col gap-3">
            <div className="rounded-sm border border-[#d6c6ae]/15 bg-[#1f1c18] p-3">
              <div className="mb-2 flex items-center justify-between text-xs font-bold tracking-widest uppercase text-[#9f9688]">
                <span>Рюкзак (24)</span>
                <span className="font-ui text-[10px] font-normal normal-case">
                  Клик-клик или drag-and-drop для переноса
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {snap.inventory.map((slot, idx) => (
                  <ItemSlotBox
                    key={idx}
                    slot={slot}
                    size={54}
                    className="w-full"
                    selected={selected?.type === 'inv' && selected.idx === idx}
                    onClick={(e) => handleClick({ type: 'inv', idx }, e)}
                    onDoubleClick={() => slot && onUseItem('inv', idx)}
                    onDragStart={() => setDragRef({ type: 'inv', idx })}
                    onDrop={() => {
                      if (dragRef) {
                        onMoveSlot(dragRef.type, dragRef.idx, 'inv', idx);
                        setDragRef(null);
                      }
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Hotbar */}
            <div className="rounded-sm border border-[#d6c6ae]/15 bg-[#1f1c18] p-3">
              <div className="mb-2 text-xs font-bold tracking-widest uppercase text-[#9f9688]">
                Пояс (1–6)
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {snap.hotbar.map((slot, idx) => (
                  <ItemSlotBox
                    key={idx}
                    slot={slot}
                    size={54}
                    slotLabel={String(idx + 1)}
                    className="w-full"
                    selected={selected?.type === 'hotbar' && selected.idx === idx}
                    onClick={(e) => handleClick({ type: 'hotbar', idx }, e)}
                    onDoubleClick={() => slot && onUseItem('hotbar', idx)}
                    onDragStart={() => setDragRef({ type: 'hotbar', idx })}
                    onDrop={() => {
                      if (dragRef) {
                        onMoveSlot(dragRef.type, dragRef.idx, 'hotbar', idx);
                        setDragRef(null);
                      }
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Selected Item Inspector */}
            {selSlot && selDef && selected && (selected.type === 'inv' || selected.type === 'hotbar') && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#3d8eb9]/45 bg-[#1c2830] px-3 py-2.5">
                <div>
                  <div className="text-sm font-bold uppercase text-[#ede6da]">
                    {selDef.name} {selSlot.count > 1 ? `×${selSlot.count}` : ''}
                  </div>
                  <div className="font-ui text-xs text-[#b5c2cc]">{selDef.description}</div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(selDef.food || selDef.armorSlot || selDef.deployable || selDef.isExplosive) && (
                    <button
                      type="button"
                      onClick={() => {
                        onUseItem(selected.type as 'inv' | 'hotbar', selected.idx);
                        setSelected(null);
                      }}
                      className="min-h-[34px] rounded-sm bg-[#6c8e3c] px-3 text-xs font-bold uppercase text-white hover:bg-[#7da348]"
                    >
                      {selDef.armorSlot ? 'Надеть' : selDef.deployable ? 'Поставить' : 'Исп.'}
                    </button>
                  )}
                  {selSlot.count >= 2 && (
                    <button
                      type="button"
                      onClick={() => onSplitItem(selected.type as 'inv' | 'hotbar', selected.idx)}
                      className="min-h-[34px] rounded-sm border border-[#d6c6ae]/25 bg-[#2a2621] px-2.5 text-xs font-bold uppercase text-[#ede6da]"
                    >
                      50%
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onDropItem(selected.type as 'inv' | 'hotbar', selected.idx);
                      setSelected(null);
                    }}
                    className="flex min-h-[34px] items-center gap-1 rounded-sm bg-[#cd412b] px-2.5 text-xs font-bold uppercase text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Выбр.
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Open Container / TC / Furnace / Recycler / Research Table */}
          <div className="flex flex-col gap-2.5 rounded-sm border border-[#d6c6ae]/15 bg-[#1f1c18] p-3">
            {container ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold tracking-widest uppercase text-[#d9822b]">
                    {isPowerMachine && <Flame className="h-4 w-4" />}
                    {container.type === 'research_table' && <FlaskConical className="h-4 w-4" />}
                    {container.title}
                  </div>
                </div>

                <div className="grid grid-cols-6 gap-1.5 lg:grid-cols-4">
                  {container.slots.map((slot, idx) => (
                    <ItemSlotBox
                      key={idx}
                      slot={slot}
                      size={50}
                      selected={selected?.type === 'container' && selected.idx === idx}
                      onClick={(e) => handleClick({ type: 'container', idx }, e)}
                      onDragStart={() => setDragRef({ type: 'container', idx })}
                      onDrop={() => {
                        if (dragRef) {
                          onMoveSlot(dragRef.type, dragRef.idx, 'container', idx);
                          setDragRef(null);
                        }
                      }}
                    />
                  ))}
                </div>

                <div className="mt-1 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={onTakeAll}
                    className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-sm bg-[#3d8eb9] text-xs font-bold uppercase text-white hover:bg-[#4ea0cc]"
                  >
                    <ArrowDownToLine className="h-4 w-4" />
                    Забрать всё
                  </button>

                  {isPowerMachine && (
                    <button
                      type="button"
                      onClick={onToggleContainerActive}
                      className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-sm text-xs font-bold uppercase text-white ${
                        container.active ? 'bg-[#cd412b] hover:bg-[#e04f37]' : 'bg-[#6c8e3c] hover:bg-[#7da348]'
                      }`}
                    >
                      <Power className="h-4 w-4" />
                      {container.active ? 'Выключить' : 'Включить'}
                    </button>
                  )}

                  {container.type === 'research_table' && (
                    <button
                      type="button"
                      onClick={onResearchItem}
                      className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-sm bg-[#d9822b] text-xs font-bold uppercase text-[#141311] hover:bg-[#eb933b]"
                    >
                      <FlaskConical className="h-4 w-4" />
                      Изучить чертёж
                    </button>
                  )}

                  {container.type === 'tc' && (
                    <div className="space-y-1.5 rounded-sm border border-[#d6c6ae]/15 bg-[#141210] p-2.5 text-xs">
                      <div className="font-bold uppercase text-[#6c8e3c]">
                        Защита базы: ~{container.upkeepHours ?? 24} ч.
                      </div>
                      {container.upkeepCost && container.upkeepCost.length > 0 && (
                        <div className="font-mono-num text-[11px] text-[#d6c6ae]">
                          Содержание/сут:{' '}
                          {container.upkeepCost.map((c) => `${getItem(c.id).shortName} ${c.count}`).join(', ')}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={onClearTcAuth}
                        className="mt-1 w-full rounded-sm border border-[#cd412b]/40 py-1.5 text-[11px] font-bold uppercase text-[#ff8675] hover:bg-[#cd412b]/15"
                      >
                        Сбросить авторизацию
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center py-6 text-center text-xs text-[#9f9688]">
                <p className="mb-1 font-bold uppercase text-[#d6c6ae]">Контейнер не открыт</p>
                <p className="font-ui text-[11px]">
                  Подойдите к ящику, печи, шкафу (TC) или переработчику и нажмите [E].
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
