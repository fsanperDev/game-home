/**
 * Velocidad de los rivales CPU (Ajustes › Pantalla). Alarga o acorta todas sus esperas para que dé tiempo
 * a ver qué cartas levantan o juegan. Se guarda en cada dispositivo.
 */
import { useEffect, useState } from 'react';

export type CpuSpeed = 'manual' | 'lenta' | 'normal' | 'rapida';
const KEY = 'gamehome.cpu_speed.v1';
const EVENT = 'gamehome:cpu-speed';
const FACTOR: Record<CpuSpeed, number> = { manual: 1, lenta: 2.6, normal: 1.7, rapida: 1 };

export const CPU_SPEED_LABELS: Record<CpuSpeed, string> = {
  manual: 'Manual: no avanza hasta que pulsas «Seguir»',
  lenta: 'Lenta (para seguir cada jugada con calma)',
  normal: 'Normal',
  rapida: 'Rápida',
};

export function getCpuSpeed(): CpuSpeed {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'lenta' || v === 'rapida' || v === 'normal' || v === 'manual' ? v : 'manual';
  } catch {
    return 'manual';
  }
}

export function setCpuSpeed(v: CpuSpeed) {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Espera de la CPU ajustada a la velocidad elegida (`ms` es la espera en velocidad Rápida). */
export function cpuDelay(ms: number): number {
  return Math.round(ms * FACTOR[getCpuSpeed()]);
}

export function useCpuSpeed(): [CpuSpeed, (v: CpuSpeed) => void] {
  const [v, setV] = useState(getCpuSpeed);
  useEffect(() => {
    const sync = () => setV(getCpuSpeed());
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  return [v, setCpuSpeed];
}

// ---------------------------------------------------------------------------
// Pasos de la CPU y avances automáticos. En modo Manual no pasan solos: esperan a que alguien pulse
// «Seguir» (botón flotante de la app, o la tecla Espacio / Intro). En los otros modos, esperan el tiempo.
// ---------------------------------------------------------------------------
const STEP_EVENT = 'gamehome:cpu-step';
type Step = { id: number; fn: () => void };
const steps: Step[] = [];
const timers = new Map<number, number>();
let nextId = 1;
const emitSteps = () => window.dispatchEvent(new Event(STEP_EVENT));

/**
 * Encadenar: en modo Manual, un «Seguir» deja que las CPU sigan jugando solas (con su pausa, para ver cada
 * jugada) hasta que le toque a una persona. La cadena se corta en cuanto nadie pide otro paso encadenado
 * justo después del anterior (es decir, cuando la partida espera a alguien).
 */
let chainUntil = 0;
const CHAIN_GAP = 500;

/** Como `setTimeout(fn, cpuDelay(ms))`, pero en modo Manual espera a que se pulse «Seguir». */
export function cpuTimeout(fn: () => void, ms: number, opts: { chain?: boolean } = {}): number {
  const id = nextId++;
  if (getCpuSpeed() === 'manual' && opts.chain && Date.now() < chainUntil) {
    chainUntil = Number.POSITIVE_INFINITY;
    timers.set(
      id,
      window.setTimeout(() => {
        timers.delete(id);
        chainUntil = Date.now() + CHAIN_GAP;
        fn();
      }, ms),
    );
  } else if (getCpuSpeed() === 'manual') {
    steps.push({ id, fn });
    emitSteps();
  } else {
    timers.set(
      id,
      window.setTimeout(() => {
        timers.delete(id);
        fn();
      }, cpuDelay(ms)),
    );
  }
  return id;
}

export function clearCpuTimeout(id: number | undefined) {
  if (id === undefined) return;
  const t = timers.get(id);
  if (t !== undefined) {
    window.clearTimeout(t);
    timers.delete(id);
    if (chainUntil === Number.POSITIVE_INFINITY) chainUntil = Date.now() + CHAIN_GAP;
  }
  const i = steps.findIndex((s) => s.id === id);
  if (i >= 0) {
    steps.splice(i, 1);
    emitSteps();
  }
}

/** Da el siguiente paso pendiente (el más antiguo). */
export function runNextCpuStep() {
  const s = steps.shift();
  emitSteps();
  chainUntil = Date.now() + CHAIN_GAP;
  s?.fn();
}

export function useCpuStepPending(): boolean {
  const [n, setN] = useState(steps.length);
  useEffect(() => {
    const sync = () => setN(steps.length);
    sync();
    window.addEventListener(STEP_EVENT, sync);
    return () => window.removeEventListener(STEP_EVENT, sync);
  }, []);
  return n > 0;
}
