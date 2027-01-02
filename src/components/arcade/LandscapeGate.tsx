import { Smartphone } from 'lucide-react';
import { CpuStepButton } from '../CpuStepButton';
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

function useMedia(q: string) {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && Boolean(window.matchMedia?.(q).matches));
  useEffect(() => {
    const m = window.matchMedia(q);
    const f = () => setOn(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [q]);
  return on;
}

/**
 * Intenta girar la pantalla a horizontal de verdad: pantalla completa y bloqueo de la orientación
 * (Android y la app instalada). Hay que llamarla desde un toque (p. ej. el botón «Repartir»).
 */
export async function lockLandscape() {
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
  } catch {
    /* sin pantalla completa (p. ej. iPhone) */
  }
  try {
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    await o.lock?.('landscape');
  } catch {
    /* el navegador no deja bloquearla: se gira la vista con CSS */
  }
}

export function unlockLandscape() {
  try {
    (screen.orientation as ScreenOrientation & { unlock?: () => void }).unlock?.();
  } catch {
    /* ignore */
  }
  try {
    if (document.fullscreenElement) void document.exitFullscreen();
  } catch {
    /* ignore */
  }
}

/**
 * Obliga a ver el juego en horizontal. En móvil o tableta el juego ocupa toda la pantalla; si el aparato sigue
 * en vertical (el navegador no deja bloquear la orientación, como en iPhone), la vista se gira 90°: se juega
 * igual que con el móvil tumbado. En el ordenador se ve en su sitio, a lo ancho.
 * Dentro, `--gate-h` es el alto disponible, para que la mesa quepa sin desplazarse.
 */
export function LandscapeGate({ children, active = true }: { children: ReactNode; active?: boolean }) {
  const touch = useMedia('(pointer: coarse)');
  const portrait = useMedia('(orientation: portrait)');
  useEffect(() => {
    if (!active) return;
    return () => unlockLandscape();
  }, [active]);
  if (!active || !touch)
    return <div style={{ ['--gate-h' as string]: '100dvh', ['--gate-reserve' as string]: '190px' }}>{children}</div>;
  const rotate = portrait;
  // Con un portal, para que nada de la página (cabecera, menú, animaciones) quede por encima ni lo descoloque.
  return createPortal(
    <div className="fixed inset-0 z-[95] overflow-hidden bg-[#0b0613]">
      <div
        className="absolute top-0 left-0 overflow-y-auto p-1.5"
        style={{
          width: rotate ? '100dvh' : '100dvw',
          height: rotate ? '100dvw' : '100dvh',
          transform: rotate ? 'translateX(100dvw) rotate(90deg)' : undefined,
          transformOrigin: 'top left',
          ['--gate-h' as string]: rotate ? '100dvw' : '100dvh',
          ['--gate-reserve' as string]: '92px',
        }}
      >
        {children}
        <CpuStepButton inline />
      </div>
      {rotate && (
        <p className="pointer-events-none absolute bottom-1 left-1 flex items-center gap-1 text-[10px] text-zinc-500">
          <Smartphone className="size-3" /> Gira el móvil
        </p>
      )}
    </div>,
    document.body,
  );
}
