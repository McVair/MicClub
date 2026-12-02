import React from 'react';
import { Lock } from 'lucide-react';
import { V2_READ_ONLY_MODE } from '@/services/firebase/firebase';

export function ReadOnlyBanner({ className = '' }: { className?: string }) {
  if (!V2_READ_ONLY_MODE) return null;

  return (
    <div
      role="status"
      className={`bg-amber-500/10 border border-amber-500/35 text-amber-200 rounded-xl px-3.5 py-2.5 text-xs flex items-center gap-2 ${className}`}
    >
      <Lock className="w-4 h-4 text-amber-400 shrink-0" />
      <span>
        <strong>Modo Solo Lectura</strong> — Conectado a los datos reales en vivo de Firebase. Las modificaciones están deshabilitadas temporalmente.
      </span>
    </div>
  );
}
