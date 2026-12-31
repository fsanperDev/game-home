/**
 * PWA: registro del Service Worker, aviso de versión nueva e instalación de la app.
 */
import { useEffect, useState } from 'react';

export const PWA_EVENT = 'gamehome:pwa';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const state: {
  waiting: ServiceWorker | null;
  installEvent: InstallPromptEvent | null;
  installed: boolean;
  offlineReady: boolean;
} = { waiting: null, installEvent: null, installed: false, offlineReady: false };

const emit = () => window.dispatchEvent(new Event(PWA_EVENT));

/** ¿Se está usando como app instalada (pantalla completa, sin barra del navegador)? */
export function isStandalone(): boolean {
  try {
    return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  } catch {
    return false;
  }
}

/** iPhone / iPad: Safari no ofrece el botón de instalar; se instala con «Compartir › Añadir a pantalla de inicio». */
export function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

function watchWaiting(reg: ServiceWorkerRegistration) {
  const check = () => {
    // Solo es «versión nueva» si ya había una app funcionando.
    if (reg.waiting && navigator.serviceWorker.controller) {
      state.waiting = reg.waiting;
      emit();
    }
  };
  check();
  reg.addEventListener('updatefound', () => {
    const sw = reg.installing;
    sw?.addEventListener('statechange', () => {
      if (sw.state === 'installed') {
        if (navigator.serviceWorker.controller) check();
        else {
          state.offlineReady = true;
          emit();
        }
      }
    });
  });
}

/** Registra el Service Worker (solo en la web compilada) y escucha la instalación. */
export function initPwa(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.installEvent = e as InstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    state.installed = true;
    state.installEvent = null;
    emit();
  });
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;

  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Solo recargamos si lo ha pedido el usuario con «Actualizar».
    if (refreshing || !updateRequested) return;
    refreshing = true;
    window.location.reload();
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' })
      .then((reg) => {
        watchWaiting(reg);
        // Activo = ya guardó toda la app (la instalación espera a tener todos los ficheros).
        navigator.serviceWorker.ready.then(() => {
          state.offlineReady = true;
          emit();
        });
        // Busca versiones nuevas al volver a la app y cada hora.
        const update = () => reg.update().catch(() => {});
        document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && update());
        window.setInterval(update, 60 * 60 * 1000);
      })
      .catch(() => {});
  });
}

let updateRequested = false;

/** Aplica la versión nueva (la app se recarga; las partidas están guardadas). */
export function applyPwaUpdate(): void {
  if (!state.waiting) return;
  updateRequested = true;
  state.waiting.postMessage({ type: 'SKIP_WAITING' });
}

/** Abre el diálogo de instalación del navegador (Chrome, Edge, Android). */
export async function promptPwaInstall(): Promise<boolean> {
  const ev = state.installEvent;
  if (!ev) return false;
  await ev.prompt();
  const choice = await ev.userChoice.catch(() => ({ outcome: 'dismissed' as const }));
  state.installEvent = null;
  if (choice.outcome === 'accepted') state.installed = true;
  emit();
  return choice.outcome === 'accepted';
}

export interface PwaStatus {
  updateReady: boolean;
  canInstall: boolean;
  installed: boolean;
  offlineReady: boolean;
  ios: boolean;
}

export function usePwaStatus(): PwaStatus {
  const read = (): PwaStatus => ({
    updateReady: Boolean(state.waiting),
    canInstall: Boolean(state.installEvent),
    installed: state.installed || isStandalone(),
    offlineReady: state.offlineReady || Boolean(typeof navigator !== 'undefined' && navigator.serviceWorker?.controller),
    ios: typeof navigator !== 'undefined' && isIos(),
  });
  const [s, setS] = useState(read);
  useEffect(() => {
    const sync = () => setS(read());
    window.addEventListener(PWA_EVENT, sync);
    return () => window.removeEventListener(PWA_EVENT, sync);
  }, []);
  return s;
}
