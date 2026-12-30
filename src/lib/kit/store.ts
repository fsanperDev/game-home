/**
 * Guardado de los kits: en la base de datos del dispositivo (IndexedDB, vía `api.settings`)
 * para que no se llene el `localStorage` con imágenes, y con una copia en memoria para leerlos
 * al instante. Al estar en ajustes, viajan también con la copia de seguridad y la nube.
 */
import { useEffect, useState } from 'react';
import { api } from '../api';
import { ARCADE_GAMES, type ArcadeGameId } from '../arcadeStore';
import { isViewOnlyMode } from '../editLock';
import { cleanKit, defaultKit, type GameKit } from './model';

export const KIT_EVENT = 'gamehome:kit';
export const kitStorageKey = (id: ArcadeGameId) => `gamehome.kit.v1.${id}`;

const cache = new Map<ArcadeGameId, GameKit>();
let hydrated = false;

/** Carga los kits guardados (al arrancar y tras sincronizar). */
export async function hydrateKits() {
  await Promise.all(
    ARCADE_GAMES.map(async (g) => {
      try {
        const raw = await api.settings.get(kitStorageKey(g.id));
        cache.set(g.id, cleanKit(g.id, raw ? JSON.parse(raw) : null));
      } catch {
        cache.set(g.id, defaultKit(g.id));
      }
    }),
  );
  hydrated = true;
  window.dispatchEvent(new Event(KIT_EVENT));
}

export const kitsHydrated = () => hydrated;

export function getKit(id: ArcadeGameId): GameKit {
  return cache.get(id) ?? defaultKit(id);
}

export async function saveKit(id: ArcadeGameId, kit: GameKit): Promise<GameKit> {
  if (isViewOnlyMode()) throw new Error('Modo Visualización activo: desactívalo en Ajustes para editar.');
  const clean = cleanKit(id, kit);
  cache.set(id, clean);
  window.dispatchEvent(new Event(KIT_EVENT));
  await api.settings.set(kitStorageKey(id), JSON.stringify(clean));
  return clean;
}

export async function resetKit(id: ArcadeGameId): Promise<GameKit> {
  if (isViewOnlyMode()) throw new Error('Modo Visualización activo: desactívalo en Ajustes para editar.');
  const d = defaultKit(id);
  cache.set(id, d);
  window.dispatchEvent(new Event(KIT_EVENT));
  await api.settings.set(kitStorageKey(id), null);
  return d;
}

/** Kit de un juego, actualizado cuando cambia. */
export function useKit(id: ArcadeGameId): GameKit {
  const [kit, setKit] = useState(() => getKit(id));
  useEffect(() => {
    const on = () => setKit(getKit(id));
    on();
    window.addEventListener(KIT_EVENT, on);
    return () => window.removeEventListener(KIT_EVENT, on);
  }, [id]);
  return kit;
}

// ---------------------------------------------------------------------------
// Exportar / importar un kit (archivo .json con las imágenes dentro)
// ---------------------------------------------------------------------------

export const KIT_FILE_APP = 'game-home';
export const KIT_FILE_TYPE = 'kit-de-piezas';

export function kitToFile(id: ArcadeGameId, kit: GameKit) {
  return JSON.stringify({ app: KIT_FILE_APP, type: KIT_FILE_TYPE, game: id, exported_at: new Date().toISOString(), kit }, null, 1);
}

export function kitFromFile(text: string, expected: ArcadeGameId): GameKit {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es un kit válido (JSON incorrecto).');
  }
  const d = data as { app?: string; type?: string; game?: string; kit?: unknown };
  if (d?.app !== KIT_FILE_APP || d.type !== KIT_FILE_TYPE) throw new Error('El archivo no es un kit de piezas de Game Home.');
  if (d.game !== expected) {
    const name = ARCADE_GAMES.find((g) => g.id === d.game)?.title ?? d.game;
    throw new Error(`Este kit es de «${name}», no de este juego.`);
  }
  return cleanKit(expected, d.kit);
}
