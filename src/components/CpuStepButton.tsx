import { Play } from 'lucide-react';
import { useEffect } from 'react';
import { runNextCpuStep, useCpuStepPending } from '../lib/cpuSpeed';

/**
 * Botón «Seguir» del modo Manual: aparece cuando un juego tiene un paso pendiente (jugada de la CPU,
 * fin de baza, cambio de turno…) y no avanza hasta que se pulsa. También con Espacio o Intro.
 */
export function CpuStepButton() {
  const pending = useCpuStepPending();
  useEffect(() => {
    if (!pending) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'BUTTON' || t.isContentEditable)) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        runNextCpuStep();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pending]);
  if (!pending) return null;
  return (
    <button
      type="button"
      onClick={runNextCpuStep}
      className="fixed bottom-5 left-1/2 z-[90] inline-flex -translate-x-1/2 items-center gap-2 rounded-full bg-amber-400 px-7 py-3.5 text-base font-black text-zinc-950 shadow-[0_10px_30px_-6px_rgba(251,191,36,0.7)] ring-4 ring-amber-200/40 transition-transform hover:scale-105 active:scale-95"
    >
      <Play className="size-5 fill-current" /> Seguir
    </button>
  );
}
