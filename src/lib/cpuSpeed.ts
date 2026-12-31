/**
 * Velocidad de los rivales CPU (Ajustes › Pantalla). Alarga o acorta todas sus esperas para que dé tiempo
 * a ver qué cartas levantan o juegan. Se guarda en cada dispositivo.
 */
import { useEffect, useState } from 'react';

export type CpuSpeed = 'lenta' | 'normal' | 'rapida';
const KEY = 'gamehome.cpu_speed.v1';
const EVENT = 'gamehome:cpu-speed';
const FACTOR: Record<CpuSpeed, number> = { lenta: 2.6, normal: 1.7, rapida: 1 };

export const CPU_SPEED_LABELS: Record<CpuSpeed, string> = {
  lenta: 'Lenta (para seguir cada jugada con calma)',
  normal: 'Normal',
  rapida: 'Rápida',
};

export function getCpuSpeed(): CpuSpeed {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'lenta' || v === 'rapida' || v === 'normal' ? v : 'normal';
  } catch {
    return 'normal';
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
