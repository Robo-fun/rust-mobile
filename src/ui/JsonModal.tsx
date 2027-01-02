import React, { useState } from 'react';
import { Check, Copy, Upload, X } from 'lucide-react';

interface JsonModalProps {
  initialJson: string;
  onImport: (raw: string) => { ok: boolean; error?: string };
  onClose: () => void;
}

export const JsonModal: React.FC<JsonModalProps> = ({ initialJson, onImport, onClose }) => {
  const [text, setText] = useState(initialJson);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored on restricted headless contexts
    }
  };

  const handleApply = () => {
    const res = onImport(text);
    if (res.ok) {
      setError(null);
      onClose();
    } else {
      setError(res.error ?? 'Ошибка JSON');
    }
  };

  return (
    <div className="safe-pad fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3">
      <div className="flex h-[88vh] w-full max-w-[740px] flex-col rounded-lg border border-white/15 bg-[#151920] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
          <div>
            <h3 className="text-sm font-extrabold tracking-wider uppercase text-white">
              JSON Модели, Костей и Анимаций
            </h3>
            <p className="text-[11px] text-slate-400">
              Единый формат для тебя и ИИ: скопируй, правь и загружай обратно мгновенно.
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          className="mono flex-1 resize-none bg-[#0d1015] p-3 text-[11px] leading-relaxed text-emerald-300 outline-none select-text"
        />

        {error && (
          <div className="border-t border-red-500/30 bg-red-950/60 px-4 py-1.5 text-xs text-red-300">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-white/10 px-4 py-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 rounded bg-slate-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-600"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Скопировано' : 'Копировать'}
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="flex items-center gap-1.5 rounded bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
          >
            <Upload className="h-3.5 w-3.5" />
            Применить JSON
          </button>
        </div>
      </div>
    </div>
  );
};
