import React, { useEffect, useRef, useState } from 'react';
import { Terminal, X, Play } from 'lucide-react';

interface ConsoleModalProps {
  onRunCommand: (cmd: string) => string;
  onClose: () => void;
}

const QUICK_CMDS = [
  'help',
  'combatlog',
  'event.airdrop',
  'event.heli',
  'event.chinook',
  'time.set 12',
  'weather.set clear',
  'give scrap 500',
  'give ak47 1',
  'give ammo_556 120',
  'god',
  'save',
];

export const ConsoleModal: React.FC<ConsoleModalProps> = ({ onRunCommand, onClose }) => {
  const [input, setInput] = useState('');
  const [lines, setLines] = useState<Array<{ type: 'in' | 'out'; text: string }>>([
    { type: 'out', text: 'Консоль RUST MOBILE WEB (F1). Введите help для списка команд.' },
  ]);
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [lines]);

  const exec = (cmdRaw: string) => {
    const cmd = cmdRaw.trim();
    if (!cmd) return;
    const out = onRunCommand(cmd);
    setLines((prev) => [
      ...prev.slice(-60),
      { type: 'in', text: `> ${cmd}` },
      ...(out ? [{ type: 'out' as const, text: out }] : []),
    ]);
    setHistory((h) => [cmd, ...h.slice(0, 29)]);
    setHistIdx(-1);
    setInput('');
  };

  return (
    <div className="safe-area fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="flex h-[min(520px,84vh)] w-full max-w-2xl flex-col rounded-sm border border-[#d6c6ae]/25 bg-[#12110f] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#d6c6ae]/15 px-4 py-2.5">
          <div className="flex items-center gap-2 text-sm font-bold tracking-wider uppercase text-[#d9822b]">
            <Terminal className="h-4 w-4" />
            Консоль (F1)
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть консоль"
            className="rounded-sm p-1 text-[#9f9688] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Quick commands */}
        <div className="flex flex-wrap gap-1.5 border-b border-[#d6c6ae]/10 bg-[#181613] px-3 py-2">
          {QUICK_CMDS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => exec(c)}
              className="font-mono-num rounded-sm border border-[#d6c6ae]/18 bg-[#24211c] px-2 py-1 text-[11px] text-[#d6c6ae] hover:border-[#d9822b] hover:text-white"
            >
              {c}
            </button>
          ))}
        </div>

        {/* Output log */}
        <div className="scrollable-ui font-mono-num flex-1 space-y-1 p-3 text-xs leading-relaxed">
          {lines.map((l, i) => (
            <div
              key={i}
              className={`whitespace-pre-wrap ${
                l.type === 'in' ? 'text-[#d9822b]' : 'text-[#ede6da]/90'
              }`}
            >
              {l.text}
            </div>
          ))}
          <div ref={endRef} />
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            exec(input);
          }}
          className="flex gap-2 border-t border-[#d6c6ae]/15 p-3"
        >
          <input
            type="text"
            autoFocus={typeof window !== 'undefined' && window.innerWidth >= 768}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                const ni = Math.min(history.length - 1, histIdx + 1);
                if (ni >= 0) {
                  setHistIdx(ni);
                  setInput(history[ni]);
                }
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                const ni = Math.max(-1, histIdx - 1);
                setHistIdx(ni);
                setInput(ni >= 0 ? history[ni] : '');
              }
            }}
            placeholder="Введите команду (например: give scrap 250)..."
            className="font-mono-num flex-1 rounded-sm border border-[#d6c6ae]/25 bg-[#1b1916] px-3 py-2 text-sm text-[#ede6da] placeholder:text-[#9f9688]/60 focus:border-[#d9822b] focus:outline-none"
          />
          <button
            type="submit"
            className="flex items-center gap-1.5 rounded-sm bg-[#cd412b] px-4 text-xs font-bold uppercase text-white hover:bg-[#e04f37]"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Ввод
          </button>
        </form>
      </div>
    </div>
  );
};
