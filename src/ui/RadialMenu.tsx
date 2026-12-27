import React from 'react';
import { Hammer, RotateCw, Trash2, Wrench, X } from 'lucide-react';
import { BUILDING_PIECE_NAMES, BuildingPieceType, HudSnapshot } from '../types/game';

interface RadialMenuProps {
  mode: 'build' | 'hammer';
  currentPiece: BuildingPieceType;
  currentHammerMode: HudSnapshot['hammerMode'];
  onSelectPiece: (piece: BuildingPieceType) => void;
  onSelectHammer: (mode: HudSnapshot['hammerMode']) => void;
  onRotate: () => void;
  onClose: () => void;
}

const BUILD_PIECES: BuildingPieceType[] = [
  'foundation',
  'foundation_tri',
  'wall',
  'wall_half',
  'wall_low',
  'wall_doorway',
  'wall_window',
  'wall_frame',
  'floor',
  'floor_tri',
  'floor_frame',
  'roof',
  'stairs_l',
  'foundation_steps',
];

const HAMMER_OPTIONS: Array<{
  id: HudSnapshot['hammerMode'];
  label: string;
  cost: string;
  color: string;
  icon: 'hammer' | 'repair' | 'rotate' | 'demolish';
}> = [
  { id: 'upgrade_wood', label: 'Дерево', cost: '200 дер.', color: '#9c6e3b', icon: 'hammer' },
  { id: 'upgrade_stone', label: 'Камень', cost: '300 кам.', color: '#9ca3af', icon: 'hammer' },
  { id: 'upgrade_metal', label: 'Металл', cost: '200 мет.', color: '#64748b', icon: 'hammer' },
  { id: 'upgrade_armored', label: 'МВК (Броня)', cost: '25 МВК', color: '#3b82f6', icon: 'hammer' },
  { id: 'repair', label: 'Ремонт', cost: 'Ресурсы', color: '#6c8e3c', icon: 'repair' },
  { id: 'rotate', label: 'Повернуть', cost: '180°', color: '#d9822b', icon: 'rotate' },
  { id: 'demolish', label: 'Снести', cost: '10 мин', color: '#cd412b', icon: 'demolish' },
];

export const RadialMenu: React.FC<RadialMenuProps> = ({
  mode,
  currentPiece,
  currentHammerMode,
  onSelectPiece,
  onSelectHammer,
  onRotate,
  onClose,
}) => {
  const items = mode === 'build' ? BUILD_PIECES : HAMMER_OPTIONS;
  const rx = mode === 'build' ? 215 : 122;
  const ry = mode === 'build' ? 156 : 112;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55"
      onClick={onClose}
    >
      <div
        className="relative flex h-[400px] w-[520px] scale-[0.76] items-center justify-center sm:scale-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Center hub */}
        <button
          type="button"
          onClick={onClose}
          className="z-10 flex h-24 w-24 flex-col items-center justify-center rounded-full border-2 border-[#d6c6ae]/35 bg-[#181613]/95 text-center shadow-xl hover:border-[#cd412b]"
        >
          <X className="mb-0.5 h-5 w-5 text-[#9f9688]" />
          <span className="text-[11px] font-bold tracking-wider uppercase text-[#ede6da]">
            {mode === 'build' ? 'Стройка' : 'Киянка'}
          </span>
        </button>

        {mode === 'build'
          ? BUILD_PIECES.map((piece, idx) => {
              const ang = (idx / items.length) * Math.PI * 2 - Math.PI / 2;
              const x = Math.cos(ang) * rx;
              const y = Math.sin(ang) * ry;
              const active = piece === currentPiece;
              return (
                <button
                  key={piece}
                  type="button"
                  onClick={() => {
                    onSelectPiece(piece);
                    onClose();
                  }}
                  style={{
                    transform: `translate(${x}px, ${y}px)`,
                  }}
                  className={`absolute flex h-[40px] w-[80px] items-center justify-center rounded-sm border px-1 text-center text-[10px] font-bold leading-tight uppercase shadow-md transition-colors ${
                    active
                      ? 'border-[#3d8eb9] bg-[#3d8eb9] text-white'
                      : 'border-[#d6c6ae]/25 bg-[#201d19]/94 text-[#ede6da] hover:border-[#d9822b] hover:bg-[#312c26]'
                  }`}
                >
                  {BUILDING_PIECE_NAMES[piece]}
                </button>
              );
            })
          : HAMMER_OPTIONS.map((opt, idx) => {
              const ang = (idx / items.length) * Math.PI * 2 - Math.PI / 2;
              const x = Math.cos(ang) * rx;
              const y = Math.sin(ang) * ry;
              const active = opt.id === currentHammerMode;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onSelectHammer(opt.id);
                    onClose();
                  }}
                  style={{
                    transform: `translate(${x}px, ${y}px)`,
                    borderColor: active ? opt.color : undefined,
                  }}
                  className={`absolute flex h-[58px] w-[88px] flex-col items-center justify-center rounded-sm border px-1.5 text-center shadow-md transition-colors ${
                    active
                      ? 'bg-[#2f2922] text-white ring-1 ring-white/50'
                      : 'border-[#d6c6ae]/25 bg-[#201d19]/94 text-[#ede6da] hover:bg-[#312c26]'
                  }`}
                >
                  <span className="mb-0.5 flex items-center gap-1 text-[10px] font-bold uppercase">
                    {opt.icon === 'hammer' && <Hammer className="h-3 w-3" style={{ color: opt.color }} />}
                    {opt.icon === 'repair' && <Wrench className="h-3 w-3" style={{ color: opt.color }} />}
                    {opt.icon === 'rotate' && <RotateCw className="h-3 w-3" style={{ color: opt.color }} />}
                    {opt.icon === 'demolish' && <Trash2 className="h-3 w-3" style={{ color: opt.color }} />}
                    {opt.label}
                  </span>
                  <span className="font-mono-num text-[9px] text-[#9f9688]">{opt.cost}</span>
                </button>
              );
            })}

        {mode === 'build' && (
          <button
            type="button"
            onClick={onRotate}
            className="absolute -bottom-11 flex min-h-[38px] items-center gap-1.5 rounded-sm border border-[#d9822b]/50 bg-[#24211c] px-4 text-xs font-bold uppercase text-[#d9822b] hover:bg-[#332e27]"
          >
            <RotateCw className="h-4 w-4" /> Повернуть [R]
          </button>
        )}
      </div>
    </div>
  );
};
