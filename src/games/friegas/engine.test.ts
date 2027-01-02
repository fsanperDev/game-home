import { describe, expect, it } from 'vitest';
import { canPlaceAt, cpuMove, cpuRespond, currentPlayer, newGame, nextRound, pendingAsk, placeDish, playSpecial, respondSkip, scrub, totals, type FCard, type FState, type Sink, DISH_COUNTS_FROM_SHEETS } from './engine';

const seeded = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const D: Record<number, number> = { 1: 11, 2: 11, 3: 11, 4: 11, 5: 10 }; // reparto de prueba (54)
const c = (v: number, i = 0): FCard => ({ uid: `x${v}-${i}-${Math.random()}`, v });

describe('Friegas Tú', () => {
  it('ejemplo del reglamento (María coloca un 2)', () => {
    // Fila 0: 5 1 1 · Fila 1: 2 4 1 (col 1..3) · Fila 2: 3 (col 1), 4 (col 3)
    const sink: Sink = { '0,0': c(5), '0,1': c(1), '0,2': c(1), '1,1': c(2), '1,2': c(4), '1,3': c(1), '2,1': c(3), '2,3': c(4) };
    const ok = (r: number, col: number) => canPlaceAt(sink, 2, r, col);
    expect(ok(0, -1)).toBe(false); // A
    expect(ok(1, 4)).toBe(false); // B
    expect(ok(2, 4)).toBe(false); // C
    expect(ok(2, 0)).toBe(false); // D
    expect(ok(1, 0)).toBe(false); // E
    expect(ok(3, 1)).toBe(false); // F
    expect(ok(2, 2)).toBe(false); // G
    expect(ok(-1, 1)).toBe(false); // H
    expect(ok(0, 3)).toBe(false); // J
    expect(ok(-1, 0)).toBe(true); // K
    expect(ok(-1, 2)).toBe(true); // I
    expect(ok(3, 3)).toBe(true); // L
  });
  it('reparto: 3 cartas (5 con 2 jugadores); hace falta algún cacharro', () => {
    expect(Object.values(newGame(['a', 'b', 'c'], { rounds: 1, dist: D }, seeded()).hands).every((h) => h.length === 3)).toBe(true);
    expect(Object.values(newGame(['a', 'b'], { rounds: 1, dist: D }, seeded()).hands).every((h) => h.length === 5)).toBe(true);
    expect(() => newGame(['a', 'b'], { rounds: 1, dist: {} })).toThrow();
    expect(Object.values(DISH_COUNTS_FROM_SHEETS).reduce((a, b) => a + b, 0)).toBe(54);
    expect(newGame(['a', 'b'], { rounds: 1, dist: DISH_COUNTS_FROM_SHEETS }, seeded()).deck.length).toBe(54 + 10 - 10);
  });
  it('viene el casero: friegan los demás, uno se libra con Paso de fregar', () => {
    let g: FState = newGame(['a', 'b', 'c'], { rounds: 1, dist: D }, seeded());
    g = { ...g, turn: 0, sink: { '0,0': c(1), '0,1': c(2), '1,0': c(3) }, hands: { a: [{ uid: 'L', sp: 'landlord' }, c(1), c(1)], b: [{ uid: 'S', sp: 'skip' }, c(2), c(2)], c: [c(3), c(3), c(3)] } };
    g = playSpecial(g, 'a', 'landlord');
    expect(pendingAsk(g)).toBe('b');
    g = respondSkip(g, 'b', true);
    expect(g.pending).toBeNull();
    expect(g.piles.c).toHaveLength(3);
    expect(g.piles.b).toHaveLength(0);
    expect(currentPlayer(g)).toBe('b');
  });
  it('fiesta en casa: hay que colocar 2 cacharros; fregar acaba la fiesta y quien friega empieza', () => {
    let g: FState = newGame(['a', 'b'], { rounds: 1, dist: D }, seeded());
    g = { ...g, turn: 0, hands: { a: [{ uid: 'P', sp: 'party' }, c(1), c(1)], b: [c(1), c(2), c(1)] } };
    g = playSpecial(g, 'a', 'party');
    expect(g.party).toBe('a');
    expect(currentPlayer(g)).toBe('b');
    const b = g.hands.b;
    g = placeDish(g, 'b', b[0].uid, 0, 0);
    expect(currentPlayer(g)).toBe('b');
    g = placeDish(g, 'b', b[1].uid, 0, 1);
    expect(currentPlayer(g)).toBe('a');
    g = scrub(g, 'a');
    expect(g.party).toBeNull();
    expect(g.piles.a).toHaveLength(2);
    expect(currentPlayer(g)).toBe('a');
  });
  it('partidas completas con CPU (1 y 3 rondas) conservan las 64 cartas', () => {
    for (let k = 0; k < 60; k++) {
      const rnd = seeded(k + 5);
      const np = 2 + (k % 7);
      let g = newGame(Array.from({ length: np }, (_, i) => `p${i}`), { rounds: k % 2 ? 1 : 3, dist: D }, rnd);
      let guard = 0;
      while (g.phase !== 'over' && guard++ < 5000) {
        if (g.phase === 'roundEnd') {
          g = nextRound(g, rnd);
          continue;
        }
        const ask = pendingAsk(g);
        if (ask) {
          g = { ...respondSkip(g, ask, cpuRespond()), dist: g.dist };
          continue;
        }
        const p = currentPlayer(g);
        const m = cpuMove(g, p);
        const before: FState = g;
        g = { ...(m.t === 'place' ? placeDish(g, p, m.uid, m.r, m.c) : m.t === 'special' ? playSpecial(g, p, m.sp) : scrub(g, p)), dist: g.dist };
        expect(g).not.toBe(before);
        if (g.phase === 'play') {
          const all = [...g.deck, ...g.discard, ...Object.values(g.hands).flat(), ...Object.values(g.sink), ...Object.values(g.piles).flat(), ...(g.partyCard ? [g.partyCard] : [])];
          expect(new Set(all.map((x) => x.uid)).size).toBe(64);
        }
      }
      expect(g.phase).toBe('over');
      const t = totals(g);
      expect(Object.values(t).reduce((a, b) => a + b, 0)).toBe(54 * g.rounds);
    }
  });
});
