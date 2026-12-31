import { describe, expect, it } from 'vitest';
import { CONNECTIONS, DEAL, chooseSwap, cpuReveal, cpuSwapPick, newGame, nextTurn, reveal, swapPending, winningReason, type TCard, type TState } from './engine';

const P3 = ['a', 'b', 'c'];
const c = (n: number, k = 0): TCard => ({ uid: `x${n}-${k}`, n });

/** Partida de 3 con manos y centro a medida. */
function fixed(hands: Record<string, number[]>, middle: number[], mode: 'simple' | 'spicy' = 'simple'): TState {
  const s = newGame(P3, { mode, cpus: ['b', 'c'] });
  const used: Record<number, number> = {};
  const mk = (n: number) => c(n, (used[n] = (used[n] ?? 0) + 1));
  s.hands = Object.fromEntries(Object.entries(hands).map(([p, ns]) => [p, ns.map(mk).sort((x, y) => x.n - y.n)]));
  s.middle = middle.map(mk);
  return s;
}

function total(s: TState) {
  let n = s.middle.filter(Boolean).length + s.revealed.length;
  for (const p of s.order) n += s.hands[p].length;
  for (const t of Object.values(s.trios)) n += t.length * 3;
  return n;
}

describe('Trio (reglamento)', () => {
  it('36 cartas y reparto según el número de jugadores', () => {
    for (const n of [3, 4, 5, 6]) {
      const order = Array.from({ length: n }, (_, i) => `p${i}`);
      const s = newGame(order, { mode: 'simple' });
      expect(s.order.every((p) => s.hands[p].length === DEAL[n].hand)).toBe(true);
      expect(s.middle).toHaveLength(DEAL[n].middle);
      expect(total(s)).toBe(n * DEAL[n].hand + DEAL[n].middle);
      // Manos ordenadas de menor a mayor.
      for (const p of order) expect(s.hands[p].map((x) => x.n)).toEqual([...s.hands[p].map((x) => x.n)].sort((a, b) => a - b));
    }
  });

  it('las conexiones de las esquinas son recíprocas y el 7 no tiene', () => {
    for (const [a, list] of Object.entries(CONNECTIONS)) for (const b of list) expect(CONNECTIONS[b]).toContain(Number(a));
    expect(CONNECTIONS[7]).toEqual([]);
  });

  it('se puede pedir otra vez la más alta: sale la más alta que le queda', () => {
    let s = fixed({ a: [1, 2, 3], b: [4, 9, 9], c: [5, 6, 7] }, [9, 10, 11]);
    s = reveal(s, { t: 'hand', pid: 'b', side: 'high' });
    s = reveal(s, { t: 'hand', pid: 'b', side: 'high' });
    expect(s.revealed.map((r) => r.card.n)).toEqual([9, 9]);
    s = reveal(s, { t: 'middle', idx: 0 });
    expect(s.trios.a).toEqual([9]);
    expect(s.phase).toBe('turnEnd');
    expect(s.hands.b.map((x) => x.n)).toEqual([4]);
  });

  it('si no coincide, todas las cartas vuelven a su sitio (centro boca abajo y manos ordenadas) y se acaba el turno', () => {
    let s = fixed({ a: [1, 2, 3], b: [4, 8, 9], c: [5, 6, 7] }, [3, 10, 11]);
    s = reveal(s, { t: 'middle', idx: 0 });
    s = reveal(s, { t: 'hand', pid: 'a', side: 'high' });
    s = reveal(s, { t: 'hand', pid: 'b', side: 'low' });
    expect(s.phase).toBe('turnEnd');
    expect(s.lastTurn?.result).toBe('mismatch');
    expect(s.middle[0]?.n).toBe(3);
    expect(s.hands.a.map((x) => x.n)).toEqual([1, 2, 3]);
    expect(s.hands.b.map((x) => x.n)).toEqual([4, 8, 9]);
    s = nextTurn(s);
    expect(s.order[s.turn]).toBe('b');
    expect(total(s)).toBe(12);
  });

  it('de tu propia mano solo se puede revelar la más baja o la más alta', () => {
    const s = fixed({ a: [1, 5, 9], b: [2], c: [3] }, [4]);
    const s2 = reveal(s, { t: 'hand', pid: 'a', side: 'low' });
    expect(s2.revealed[0].card.n).toBe(1);
  });

  it('modo sencillo: gana con tres tríos; modo picante: con dos conectados; el trío del 7 gana siempre', () => {
    expect(winningReason([1, 2], 'simple')).toBeNull();
    expect(winningReason([1, 2, 3], 'simple')).toBe('tres tríos');
    expect(winningReason([2, 5], 'spicy')).toMatch(/conectados/);
    expect(winningReason([2, 3, 11], 'spicy')).toBeNull();
    expect(winningReason([7], 'simple')).toBe('el trío del 7');
    expect(winningReason([7], 'spicy')).toBe('el trío del 7');
  });

  it('se gana al momento al conseguir el trío del 7', () => {
    let s = fixed({ a: [7, 7], b: [1], c: [2] }, [7]);
    s = reveal(s, { t: 'hand', pid: 'a', side: 'low' });
    s = reveal(s, { t: 'hand', pid: 'a', side: 'low' });
    s = reveal(s, { t: 'middle', idx: 0 });
    expect(s.phase).toBe('over');
    expect(s.winner).toBe('a');
  });

  it('sin cartas en la mano se sigue jugando con el centro y los rivales', () => {
    let s = fixed({ a: [], b: [4, 4], c: [6] }, [4, 10]);
    s = reveal(s, { t: 'middle', idx: 0 });
    s = reveal(s, { t: 'hand', pid: 'b', side: 'low' });
    s = reveal(s, { t: 'hand', pid: 'b', side: 'low' });
    expect(s.trios.a).toEqual([4]);
  });

  it('por equipos: se reparten todas, nada al centro, compañeros enfrente, cambio a la vez y tríos del equipo', () => {
    const s = newGame(['p0', 'p1', 'p2', 'p3'], { mode: 'simple', teams: true });
    expect(s.middle).toHaveLength(0);
    expect(s.order.every((p) => s.hands[p].length === 9)).toBe(true);
    expect(s.teams).toEqual([['p0', 'p2'], ['p1', 'p3']]);
    expect(s.phase).toBe('swap');
    const give0 = s.hands.p0[0];
    const give2 = s.hands.p2[8];
    let t = chooseSwap(s, 'p0', give0.uid);
    t = chooseSwap(t, 'p2', give2.uid);
    t = chooseSwap(t, 'p1', null);
    expect(swapPending(t)).toEqual(['p3']);
    t = chooseSwap(t, 'p3', t.hands.p3[0].uid);
    expect(t.phase).toBe('play');
    expect(t.hands.p0.some((x) => x.uid === give2.uid)).toBe(true);
    expect(t.hands.p2.some((x) => x.uid === give0.uid)).toBe(true);
    expect(t.trios['team:0']).toEqual([]);
  });

  it('por equipos: cuando un equipo gana un trío, los rivales pueden hacer un cambio nuevo', () => {
    let s = newGame(['p0', 'p1', 'p2', 'p3'], { mode: 'simple', teams: true });
    for (const p of s.order) s = chooseSwap(s, p, null);
    // Prepara manos para un trío del 9 de p0 con su compañera p2.
    s.hands = { p0: [c(9, 1), c(9, 2)], p1: [c(1, 1)], p2: [c(9, 3)], p3: [c(2, 1)] };
    s = reveal(s, { t: 'hand', pid: 'p0', side: 'low' });
    s = reveal(s, { t: 'hand', pid: 'p0', side: 'low' });
    s = reveal(s, { t: 'hand', pid: 'p2', side: 'high' });
    expect(s.trios['team:0']).toEqual([9]);
    s = nextTurn(s);
    expect(s.phase).toBe('swap');
    expect(swapPending(s).sort()).toEqual(['p1', 'p3']);
  });

  it('partidas completas de CPU terminan y nunca pierden cartas', () => {
    for (let g = 0; g < 150; g++) {
      const n = 3 + (g % 4);
      const order = Array.from({ length: n }, (_, i) => `p${i}`);
      const teams = g % 5 === 0 && (n === 4 || n === 6);
      let s = newGame(order, { mode: g % 2 ? 'spicy' : 'simple', teams, cpus: order });
      let guard = 0;
      while (s.phase !== 'over' && guard++ < 4000) {
        if (s.phase === 'swap') for (const p of swapPending(s)) s = chooseSwap(s, p, cpuSwapPick(s, p));
        else if (s.phase === 'turnEnd') s = nextTurn(s, g % 3 === 0 ? 0.3 : 0);
        else s = reveal(s, cpuReveal(s)!);
        expect(total(s)).toBe(36 - (teams ? 0 : 36 - n * DEAL[n].hand - DEAL[n].middle));
      }
      expect(s.phase).toBe('over');
    }
  });
});
