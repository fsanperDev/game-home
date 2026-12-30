import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Arrastrar imágenes de la biblioteca a las piezas, con ratón y con el dedo (el arrastre
 * nativo de HTML no funciona en pantallas táctiles). Si no se llega a arrastrar (toque corto),
 * la imagen queda «elegida» y basta con tocar la pieza para ponérsela.
 *
 * Las piezas son los elementos con `data-drop-key`.
 */
export function useImageDrag(onDrop: (key: string, src: string) => void) {
  const [ghost, setGhost] = useState<{ src: string; x: number; y: number } | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const state = useRef<{ src: string; sx: number; sy: number; moved: boolean } | null>(null);
  const drop = useRef(onDrop);
  drop.current = onDrop;

  const keyAt = (x: number, y: number) =>
    (document.elementFromPoint(x, y)?.closest('[data-drop-key]') as HTMLElement | null)?.dataset.dropKey ?? null;

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const s = state.current;
      if (!s) return;
      if (!s.moved && Math.hypot(e.clientX - s.sx, e.clientY - s.sy) > 6) s.moved = true;
      if (s.moved) {
        e.preventDefault();
        setGhost({ src: s.src, x: e.clientX, y: e.clientY });
        setOver(keyAt(e.clientX, e.clientY));
      }
    };
    const up = (e: PointerEvent) => {
      const s = state.current;
      if (!s) return;
      state.current = null;
      setGhost(null);
      setOver(null);
      if (!s.moved) {
        setPicked((p) => (p === s.src ? null : s.src));
        return;
      }
      const key = keyAt(e.clientX, e.clientY);
      if (key) {
        drop.current(key, s.src);
        setPicked(null);
      }
    };
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, []);

  /** Props para una imagen de la biblioteca. */
  const sourceProps = useCallback(
    (src: string) => ({
      onPointerDown: (e: React.PointerEvent) => {
        if (e.button !== 0) return;
        state.current = { src, sx: e.clientX, sy: e.clientY, moved: false };
      },
      style: { touchAction: 'none' as const },
      'data-picked': picked === src ? 'true' : undefined,
    }),
    [picked],
  );

  const ghostEl = ghost ? (
    <img
      src={ghost.src}
      alt=""
      aria-hidden
      className="pointer-events-none fixed z-[100] size-16 -translate-x-1/2 -translate-y-1/2 rounded-xl object-cover opacity-85 shadow-2xl ring-2 ring-violet-400"
      style={{ left: ghost.x, top: ghost.y }}
    />
  ) : null;

  return { sourceProps, ghostEl, picked, setPicked, over, dragging: Boolean(ghost) };
}

/** Archivos de imagen soltados desde el ordenador. */
export function filesFromDrop(e: React.DragEvent): File[] {
  return Array.from(e.dataTransfer?.files ?? []).filter((f) => f.type.startsWith('image/'));
}
