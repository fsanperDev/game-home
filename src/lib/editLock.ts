import { useEffect, useState } from 'react';

const VIEW_ONLY_STORAGE_KEY = 'gamehome.view_only_mode.v1';
const LAST_MODIFICATION_TS_KEY = 'gamehome.last_edit_ts.v1';

const TIMEOUT_MIN_KEY = 'gamehome.view_only_timeout_min.v1';

/** Minutos sin modificaciones para pasar solo a Modo Visualización (por defecto 15). 0 = nunca. */
export const DEFAULT_VIEW_ONLY_MINUTES = 15;
export const VIEW_ONLY_MINUTE_OPTIONS = [5, 10, 15, 30, 60, 120, 0] as const;

export function getAutoViewOnlyMinutes(): number {
  try {
    const raw = globalThis.localStorage?.getItem(TIMEOUT_MIN_KEY);
    if (raw === null || raw === undefined) return DEFAULT_VIEW_ONLY_MINUTES;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 && n <= 24 * 60 ? Math.round(n) : DEFAULT_VIEW_ONLY_MINUTES;
  } catch {
    return DEFAULT_VIEW_ONLY_MINUTES;
  }
}

/** Cambia el tiempo de bloqueo automático (0 = no se bloquea nunca solo). La cuenta empieza de nuevo. */
export function setAutoViewOnlyMinutes(min: number): void {
  try {
    globalThis.localStorage?.setItem(TIMEOUT_MIN_KEY, String(Math.max(0, Math.min(24 * 60, Math.round(min)))));
    globalThis.localStorage?.setItem(LAST_MODIFICATION_TS_KEY, String(Date.now()));
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(VIEW_ONLY_EVENT));
}

/** Texto para mostrar el tiempo elegido. */
export function viewOnlyMinutesLabel(min: number): string {
  if (!min) return 'nunca';
  if (min % 60 === 0) return min === 60 ? '1 hora' : `${min / 60} horas`;
  return `${min} min`;
}

const timeoutMs = () => getAutoViewOnlyMinutes() * 60 * 1000;

export const VIEW_ONLY_EVENT = 'gamehome:view-only-mode';
export const AUTO_VIEW_ONLY_TRIGGERED_EVENT = 'gamehome:auto-view-only-triggered';

function readRawViewOnlyFlag(): boolean {
  try {
    return globalThis.localStorage?.getItem(VIEW_ONLY_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function getLastModificationTimestamp(): number {
  try {
    const raw = globalThis.localStorage?.getItem(LAST_MODIFICATION_TS_KEY);
    const n = raw ? Number(raw) : NaN;
    if (Number.isFinite(n) && n > 0) return n;
    // Si aún no había marca guardada y está en modo edición, iniciamos la ventana de bloqueo desde ahora
    const now = Date.now();
    globalThis.localStorage?.setItem(LAST_MODIFICATION_TS_KEY, String(now));
    return now;
  } catch {
    return Date.now();
  }
}

/** Registra que se acaba de realizar una modificación en la app, reiniciando la cuenta atrás. */
export function touchLastEditModification(): void {
  try {
    globalThis.localStorage?.setItem(LAST_MODIFICATION_TS_KEY, String(Date.now()));
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(VIEW_ONLY_EVENT));
  }
}

/** Comprueba si han transcurrido el tiempo elegido desde la última modificación y activa Modo Visualización automáticamente. */
export function checkAndApplyAutoViewOnlyTimeout(silent = false): boolean {
  if (readRawViewOnlyFlag()) return true;
  const ms = timeoutMs();
  if (!ms) return false;
  const lastTs = getLastModificationTimestamp();
  if (Date.now() - lastTs >= ms) {
    try {
      globalThis.localStorage?.setItem(VIEW_ONLY_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(VIEW_ONLY_EVENT));
      if (!silent) {
        window.dispatchEvent(new Event(AUTO_VIEW_ONLY_TRIGGERED_EVENT));
      }
    }
    return true;
  }
  return false;
}

export function getRemainingEditMs(): number {
  if (readRawViewOnlyFlag()) return 0;
  const ms = timeoutMs();
  if (!ms) return Infinity;
  const elapsed = Date.now() - getLastModificationTimestamp();
  return Math.max(0, ms - elapsed);
}

export function isViewOnlyMode(): boolean {
  if (readRawViewOnlyFlag()) return true;
  return checkAndApplyAutoViewOnlyTimeout();
}

export function setViewOnlyMode(viewOnly: boolean): boolean {
  try {
    if (viewOnly) {
      globalThis.localStorage?.setItem(VIEW_ONLY_STORAGE_KEY, '1');
    } else {
      globalThis.localStorage?.removeItem(VIEW_ONLY_STORAGE_KEY);
      // Al desbloquear manualmente a Modo Edición, damos un margen limpio desde este instante
      globalThis.localStorage?.setItem(LAST_MODIFICATION_TS_KEY, String(Date.now()));
    }
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(VIEW_ONLY_EVENT));
  }
  return viewOnly;
}

export function useViewOnlyMode(): [boolean, (next: boolean) => void] {
  const [viewOnly, setViewOnly] = useState<boolean>(() => isViewOnlyMode());

  useEffect(() => {
    const sync = () => setViewOnly(isViewOnlyMode());
    window.addEventListener(VIEW_ONLY_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(VIEW_ONLY_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return [viewOnly, setViewOnlyMode];
}

/** Devuelve los minutos restantes antes del bloqueo automático a Modo Visualización (actualizado en vivo). */
export function useEditRemainingMinutes(): number {
  const [remMs, setRemMs] = useState<number>(() => getRemainingEditMs());

  useEffect(() => {
    const update = () => {
      checkAndApplyAutoViewOnlyTimeout();
      setRemMs(getRemainingEditMs());
    };
    update();
    const id = window.setInterval(update, 15_000);
    window.addEventListener(VIEW_ONLY_EVENT, update);
    window.addEventListener('storage', update);
    return () => {
      window.clearInterval(id);
      window.removeEventListener(VIEW_ONLY_EVENT, update);
      window.removeEventListener('storage', update);
    };
  }, []);

  return Number.isFinite(remMs) ? Math.max(1, Math.ceil(remMs / 60_000)) : Infinity;
}
