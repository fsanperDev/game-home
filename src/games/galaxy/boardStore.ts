/**
 * Datos del tablero de Monopoly Super Mario Galaxy La Película: los importa el usuario desde un
 * fichero y se guardan en su dispositivo (y en su copia de seguridad), nunca en el repositorio.
 */
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { boardProblems, type GalaxyBoard } from './engine';

const KEY = 'gamehome.galaxy.board.v1';
const EVENT = 'gamehome:galaxy-board';
let cache: GalaxyBoard | null | undefined;

export async function loadBoard(): Promise<GalaxyBoard | null> {
  if (cache !== undefined) return cache;
  try {
    const raw = await api.settings.get(KEY);
    const parsed = raw ? (JSON.parse(raw) as GalaxyBoard) : null;
    cache = parsed && !boardProblems(parsed) ? parsed : null;
  } catch {
    cache = null;
  }
  return cache;
}

export async function saveBoardFromText(text: string): Promise<GalaxyBoard> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('El fichero no es un JSON válido.');
  }
  if ((parsed as { type?: string })?.type === 'kit-de-piezas') {
    throw new Error('Este fichero es el kit de piezas (tapete, Bowsy y monedas): impórtalo en el Salón › Piezas › Importar. El fichero del tablero es otro.');
  }
  const b = (parsed as { board?: unknown })?.board ?? parsed;
  const problem = boardProblems(b);
  if (problem) throw new Error(problem);
  await api.settings.set(KEY, JSON.stringify(b));
  cache = b as GalaxyBoard;
  window.dispatchEvent(new Event(EVENT));
  return cache;
}

export async function clearBoard() {
  await api.settings.set(KEY, '');
  cache = null;
  window.dispatchEvent(new Event(EVENT));
}

export function useGalaxyBoard(): { board: GalaxyBoard | null; loading: boolean } {
  const [board, setBoard] = useState<GalaxyBoard | null>(cache ?? null);
  const [loading, setLoading] = useState(cache === undefined);
  useEffect(() => {
    const sync = () => {
      cache = undefined;
      void loadBoard().then((b) => {
        setBoard(b);
        setLoading(false);
      });
    };
    void loadBoard().then((b) => {
      setBoard(b);
      setLoading(false);
    });
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  return { board, loading };
}
