import { Play } from 'lucide-react';
import { useEffect } from 'react';
import { runNextCpuStep, useCpuStepPending } from '../lib/cpuSpeed';

/**
 * Botón «Seguir» del modo Manual: aparece cuando un juego tiene un paso pendiente (jugada de la CPU,
 * fin de baza, cambio de turno…) y no avanza hasta que se pulsa. También con Espacio o Intro.
 */
export function CpuStepButton({ inline = false }: { inline?: boolean } = {}) {
  const pending = useCpuStepPending();
  useEffect(() => {
    // La copia dentro de una pantalla girada no atiende al teclado (ya lo hace la de siempre).
    if (!pending || inline) return;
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
  }, [pending, inline]);
  if (!pending) return null;
  return (
    <button
      type="button"
      onClick={runNextCpuStep}
      className={`${inline ? 'absolute bottom-[24%] left-3 z-[5] px-4 py-2 text-sm' : 'fixed bottom-5 left-1/2 z-[90] -translate-x-1/2 px-7 py-3.5 text-base'} inline-flex items-center gap-2 rounded-full bg-amber-400 font-black text-zinc-950 shadow-[0_10px_30px_-6px_rgba(251,191,36,0.7)] ring-4 ring-amber-200/40 transition-transform hover:scale-105 active:scale-95`}
    >
      <Play className="size-5 fill-current" /> Seguir
    </button>
  );
}
