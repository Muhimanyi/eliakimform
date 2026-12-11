import { useState } from 'react';
import { Send, X } from 'lucide-react';

export function FloatingTelegram() {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <div className="bg-neutral-200 rounded-2xl shadow-xl border border-neutral-300/40 p-4 w-72 animate-[fadeIn_0.2s_ease-out]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-white text-sm">Contactez-nous sur Telegram</h3>
            <button onClick={() => setOpen(false)} className="p-1 text-neutral-400 hover:text-white transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-neutral-500 mb-3">
            Une question? Contactez-nous directement ou suivez notre canal pour les nouvelles formations.
          </p>
          <div className="space-y-2">
            <a
              href="https://t.me/nathascott"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-3 rounded-xl bg-primary-600 hover:bg-primary-500 text-black transition-colors"
            >
              <Send className="w-5 h-5 flex-shrink-0" />
              <div>
                <p className="font-semibold text-sm">Discuter avec nous</p>
                <p className="text-xs text-black/70">@nathascott</p>
              </div>
            </a>
            <a
              href="https://t.me/formadispo"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-3 rounded-xl bg-neutral-300 hover:bg-neutral-300/80 text-white transition-colors"
            >
              <Send className="w-5 h-5 flex-shrink-0 text-primary-600" />
              <div>
                <p className="font-semibold text-sm">Canal Telegram</p>
                <p className="text-xs text-neutral-500">t.me/formadispo</p>
              </div>
            </a>
          </div>
        </div>
      )}

      <button
        onClick={() => setOpen(!open)}
        className="w-14 h-14 rounded-full bg-primary-600 hover:bg-primary-500 text-black shadow-lg flex items-center justify-center transition-all hover:scale-105 active:scale-95"
        aria-label="Contact Telegram"
      >
        {open ? <X className="w-6 h-6" /> : <Send className="w-6 h-6" />}
      </button>
    </div>
  );
}
