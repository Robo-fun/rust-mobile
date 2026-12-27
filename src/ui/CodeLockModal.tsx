import React, { useState } from 'react';
import { Delete, Lock, Unlock, X } from 'lucide-react';

interface CodeLockModalProps {
  mode: 'unlock' | 'set_code' | 'set_guest';
  wrongFlash?: boolean;
  onSubmit: (pin: string) => void;
  onClose: () => void;
}

export const CodeLockModal: React.FC<CodeLockModalProps> = ({
  mode,
  wrongFlash = false,
  onSubmit,
  onClose,
}) => {
  const [pin, setPin] = useState('');

  const pressDigit = (d: string) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 4) {
      window.setTimeout(() => {
        onSubmit(next);
        setPin('');
      }, 120);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div
        className={`relative w-full max-w-[280px] rounded-sm border bg-[#1c1a17] p-5 shadow-2xl ${
          wrongFlash ? 'border-[#cd412b]' : 'border-[#d6c6ae]/25'
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть"
          className="absolute top-3 right-3 p-1 text-[#9f9688] hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-3 flex items-center gap-2">
          {mode === 'unlock' ? (
            <Lock className="h-5 w-5 text-[#cd412b]" />
          ) : (
            <Unlock className="h-5 w-5 text-[#6c8e3c]" />
          )}
          <h3 className="text-base font-bold tracking-wider uppercase text-[#ede6da]">
            {mode === 'set_code' ? 'Новый код' : mode === 'set_guest' ? 'Гостевой код' : 'Кодовый замок'}
          </h3>
        </div>

        <div
          className={`font-mono-num mb-4 flex h-12 items-center justify-center gap-4 rounded-sm border text-2xl font-bold tracking-[0.5em] ${
            wrongFlash
              ? 'border-[#cd412b] bg-[#3b1510] text-[#ff8675]'
              : 'border-[#d6c6ae]/20 bg-[#11100e] text-[#ede6da]'
          }`}
        >
          {[0, 1, 2, 3].map((i) => (
            <span key={i}>{pin[i] !== undefined ? '●' : '–'}</span>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => pressDigit(d)}
              className="font-mono-num flex h-12 items-center justify-center rounded-sm border border-[#d6c6ae]/20 bg-[#2a2621] text-lg font-bold text-[#ede6da] hover:bg-[#38332c] active:bg-[#cd412b]"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPin('')}
            className="flex h-12 items-center justify-center rounded-sm border border-[#d6c6ae]/20 bg-[#24211c] text-xs font-bold uppercase text-[#9f9688] hover:text-white"
          >
            Сброс
          </button>
          <button
            type="button"
            onClick={() => pressDigit('0')}
            className="font-mono-num flex h-12 items-center justify-center rounded-sm border border-[#d6c6ae]/20 bg-[#2a2621] text-lg font-bold text-[#ede6da] hover:bg-[#38332c]"
          >
            0
          </button>
          <button
            type="button"
            aria-label="Удалить цифру"
            onClick={() => setPin((p) => p.slice(0, -1))}
            className="flex h-12 items-center justify-center rounded-sm border border-[#d6c6ae]/20 bg-[#24211c] text-[#d9822b] hover:text-white"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
