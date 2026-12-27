import React from 'react';
import { getItem } from '../../items/itemDb';
import { ItemIconSvg } from '../../items/itemIcons';
import { InventorySlot } from '../../types/game';

interface ItemSlotProps {
  slot: InventorySlot | null;
  size?: number;
  selected?: boolean;
  highlight?: boolean;
  slotLabel?: string;
  placeholder?: string;
  onClick?: (e: React.MouseEvent) => void;
  onDoubleClick?: () => void;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  className?: string;
}

export const ItemSlotBox: React.FC<ItemSlotProps> = ({
  slot,
  size = 54,
  selected = false,
  highlight = false,
  slotLabel,
  placeholder,
  onClick,
  onDoubleClick,
  onDragStart,
  onDragOver,
  onDrop,
  className = '',
}) => {
  const def = slot ? getItem(slot.itemId) : null;
  const durPct =
    slot && slot.maxDurability && slot.durability !== undefined
      ? Math.max(0, Math.min(100, (slot.durability / slot.maxDurability) * 100))
      : null;

  return (
    <button
      type="button"
      draggable={!!slot}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onDragStart={onDragStart}
      onDragOver={(e) => {
        if (onDragOver) {
          e.preventDefault();
          onDragOver(e);
        } else if (onDrop) {
          e.preventDefault();
        }
      }}
      onDrop={(e) => {
        if (onDrop) {
          e.preventDefault();
          onDrop(e);
        }
      }}
      title={def ? `${def.name}${slot && slot.count > 1 ? ` ×${slot.count}` : ''}` : placeholder}
      aria-label={def ? def.name : placeholder || 'Пустой слот'}
      style={{ width: size, height: size }}
      className={`relative flex shrink-0 items-center justify-center rounded-sm border transition-colors ${
        selected
          ? 'border-[#3d8eb9] bg-[#2a546e]/85 ring-1 ring-[#3d8eb9]'
          : highlight
          ? 'border-[#d9822b] bg-[#3a2d1f]/90'
          : 'border-[#d6c6ae]/20 bg-[#1a1815]/88 hover:border-[#d6c6ae]/45 hover:bg-[#2a2621]/92'
      } ${className}`}
    >
      {slotLabel && (
        <span className="font-mono-num pointer-events-none absolute top-0.5 left-1 text-[10px] leading-none text-[#9f9688]">
          {slotLabel}
        </span>
      )}

      {slot && def ? (
        <>
          <ItemIconSvg itemId={slot.itemId} size={Math.round(size * 0.64)} />
          {durPct !== null && (
            <div className="pointer-events-none absolute inset-x-1 bottom-0.5 h-[3px] overflow-hidden rounded-[1px] bg-black/70">
              <div
                className="h-full"
                style={{
                  width: `${durPct}%`,
                  backgroundColor: durPct > 50 ? '#6c8e3c' : durPct > 22 ? '#d9822b' : '#cd412b',
                }}
              />
            </div>
          )}
          {slot.count > 1 && (
            <span className="font-mono-num rust-text-stroke pointer-events-none absolute right-1 bottom-0.5 text-[11px] font-bold leading-none text-[#ede6da]">
              {slot.count >= 1000 ? `${(slot.count / 1000).toFixed(slot.count % 1000 === 0 ? 0 : 1)}k` : slot.count}
            </span>
          )}
          {def.weapon && def.weapon.magSize > 0 && slot.ammo !== undefined && (
            <span className="font-mono-num rust-text-stroke pointer-events-none absolute top-0.5 right-1 text-[10px] font-bold leading-none text-[#d9822b]">
              {slot.ammo}
            </span>
          )}
        </>
      ) : (
        placeholder && (
          <span className="pointer-events-none px-0.5 text-center text-[9px] leading-tight uppercase tracking-wide text-[#9f9688]/60">
            {placeholder}
          </span>
        )
      )}
    </button>
  );
};
