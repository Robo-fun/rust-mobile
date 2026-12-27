import React, { useState } from 'react';
import { BedDouble, MapPin, Skull, Trash2, Edit2, Check } from 'lucide-react';
import { DeathInfo, HudSnapshot } from '../types/game';
import { getGridLabel } from '../world/terrainMath';

interface DeathModalProps {
  deathInfo: DeathInfo | null;
  sleepingBags: HudSnapshot['sleepingBags'];
  onRespawn: (bagId: string | null) => void;
  onRenameBag: (bagId: string, name: string) => void;
  onDeleteBag: (bagId: string) => void;
}

export const DeathModal: React.FC<DeathModalProps> = ({
  deathInfo,
  sleepingBags,
  onRespawn,
  onRenameBag,
  onDeleteBag,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  return (
    <div className="safe-area fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#190a08]/88 p-5">
      <div className="w-full max-w-xl rounded-sm border border-[#cd412b]/50 bg-[#181613]/96 p-6 shadow-2xl">
        <div className="mb-4 flex items-center gap-3 border-b border-[#d6c6ae]/15 pb-4">
          <Skull className="h-10 w-10 shrink-0 text-[#cd412b]" />
          <div>
            <h2 className="text-3xl font-black tracking-widest uppercase text-[#ede6da]">
              Вы погибли
            </h2>
            <p className="font-ui text-sm text-[#d6c6ae]">
              {deathInfo?.reason || 'Смерть на острове'}
              {deathInfo?.killer ? ` · Убийца: ${deathInfo.killer}` : ''}
              {deathInfo ? ` · Квадрат ${getGridLabel(deathInfo.x, deathInfo.z)}` : ''}
            </p>
          </div>
        </div>

        {/* Sleeping bags & beds */}
        {sleepingBags.length > 0 && (
          <div className="mb-5">
            <h3 className="mb-2 text-xs font-bold tracking-widest uppercase text-[#9f9688]">
              Спальники и кровати ({sleepingBags.length})
            </h3>
            <div className="scrollable-ui flex max-h-48 flex-col gap-2 pr-1">
              {sleepingBags.map((bag) => {
                const ready = bag.cooldownSec <= 0;
                const isEditing = editingId === bag.id;
                return (
                  <div
                    key={bag.id}
                    className="flex items-center justify-between gap-2 rounded-sm border border-[#d6c6ae]/18 bg-[#221f1b] px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <BedDouble
                        className="h-5 w-5 shrink-0"
                        style={{ color: bag.isBed ? '#3d8eb9' : '#d9822b' }}
                      />
                      {isEditing ? (
                        <input
                          value={draftName}
                          onChange={(e) => setDraftName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              onRenameBag(bag.id, draftName);
                              setEditingId(null);
                            }
                          }}
                          className="w-36 rounded-sm border border-[#d9822b] bg-[#141311] px-2 py-0.5 text-sm text-white"
                          autoFocus
                        />
                      ) : (
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-[#ede6da]">
                            {bag.name} {bag.isBed ? '(Кровать)' : ''}
                          </div>
                          <div className="font-mono-num text-[11px] text-[#9f9688]">
                            {getGridLabel(bag.x, bag.z)}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {isEditing ? (
                        <button
                          type="button"
                          onClick={() => {
                            onRenameBag(bag.id, draftName);
                            setEditingId(null);
                          }}
                          className="rounded-sm bg-[#6c8e3c] p-1.5 text-white"
                          aria-label="Сохранить имя"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(bag.id);
                            setDraftName(bag.name);
                          }}
                          className="rounded-sm p-1.5 text-[#9f9688] hover:text-white"
                          aria-label="Переименовать"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteBag(bag.id)}
                        className="rounded-sm p-1.5 text-[#9f9688] hover:text-[#cd412b]"
                        aria-label="Удалить спальник"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={!ready}
                        onClick={() => onRespawn(bag.id)}
                        className={`font-mono-num min-h-[38px] min-w-[92px] rounded-sm px-3 text-xs font-bold uppercase ${
                          ready
                            ? 'bg-[#6c8e3c] text-white hover:bg-[#7da348]'
                            : 'cursor-not-allowed bg-[#332e28] text-[#9f9688]'
                        }`}
                      >
                        {ready ? 'Возродиться' : `${bag.cooldownSec}с`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => onRespawn(null)}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-sm bg-[#cd412b] text-base font-extrabold tracking-widest uppercase text-white hover:bg-[#e04f37]"
        >
          <MapPin className="h-5 w-5" />
          Случайный пляж
        </button>
      </div>
    </div>
  );
};
