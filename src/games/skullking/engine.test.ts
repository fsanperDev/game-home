import { describe, expect, it } from 'vitest';
import { continueAfterTrick, cpuBid, cpuPlay, currentPlayer, GHOST, handPoints, legalCards, newGame, nextHand, play, resolveTrick, revealBids, setBid, setCannon, trickBonus, type KCard, type KOptions, type KState, type Played } from './engine';

const seeded = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const n = (suit: KCard['suit'], v: number): KCard => ({ uid: `${suit}${v}`, suit, n: v });
const sp = (k: KCard['sp'], i = 0): KCard => ({ uid: `${k}${i}`, sp: k });
const P = (pid: string, card: KCard, as?: 'pirate' | 'escape'): Played => ({ pid, card, as });
const base: KOptions = { scoring: 'skull', kraken: false, whale: false, loot: false };

describe('Skull King', () => {
  it('ejemplos del reglamento', () => {
    expect(resolveTrick([P('s', n('green', 7)), P('b', n('green', 12)), P('e', n('green', 8))]).winner).toBe(1);
    expect(resolveTrick([P('e', n('yellow', 12)), P('t', n('yellow', 5)), P('j', n('purple', 14))]).winner).toBe(0);
    expect(resolveTrick([P('e', n('yellow', 12)), P('g', n('yellow', 5)), P('j', n('black', 2))]).winner).toBe(2);
  });
  it('especiales: sirena vence al Skull King aunque haya piratas; primer pirata; todo huidas gana la primera', () => {
    const t = [P('l', n('yellow', 4)), P('c', sp('pirate')), P('a', sp('skull')), P('m', sp('mermaid'))];
    const o = resolveTrick(t);
    expect(o.winner).toBe(3);
    expect(trickBonus(t, 3, null)).toBe(40);
    expect(resolveTrick([P('a', sp('pirate', 1)), P('b', sp('pirate', 2))]).winner).toBe(0);
    expect(resolveTrick([P('a', sp('escape')), P('b', sp('tigress'), 'escape'), P('c', sp('loot'))]).winner).toBe(0);
    expect(resolveTrick([P('a', sp('mermaid')), P('b', sp('pirate'))]).winner).toBe(1);
    expect(trickBonus([P('a', sp('mermaid')), P('b', sp('pirate'))], 1, null)).toBe(20);
    expect(trickBonus([P('a', sp('pirate')), P('b', sp('skull')), P('c', sp('tigress'), 'pirate')], 1, null)).toBe(60);
  });
  it('Kraken y Ballena Blanca', () => {
    const k = resolveTrick([P('a', n('green', 3)), P('b', sp('kraken')), P('c', n('green', 9))]);
    expect(k.winner).toBeNull();
    expect(k.nextLeader).toBe('c');
    const w = resolveTrick([P('carla', n('black', 2)), P('elsa', sp('pirate')), P('david', n('yellow', 14)), P('laura', sp('skull')), P('carlos', sp('whale'))]);
    expect(w.winner).toBe(2);
    const w2 = resolveTrick([P('a', sp('pirate')), P('b', sp('whale'))]);
    expect(w2.winner).toBeNull();
    expect(w2.nextLeader).toBe('b');
    // Las dos: solo cuenta la segunda (aquí la Ballena)
    expect(resolveTrick([P('a', sp('kraken')), P('b', n('purple', 5)), P('c', sp('whale'))]).winner).toBe(1);
  });
  it('servir al palo y abrir con huida', () => {
    let g = newGame(['a', 'b', 'c'], base, 0, seeded());
    g = { ...g, phase: 'play', trickOrder: ['a', 'b', 'c'], trick: [P('a', sp('escape'))], hands: { a: [], b: [n('green', 3), n('yellow', 9), sp('pirate')], c: [] } };
    expect(legalCards(g, 'b')).toHaveLength(3);
    g = { ...g, trick: [P('a', sp('escape')), P('b', n('green', 3))], hands: { ...g.hands, c: [n('green', 1), n('black', 13), sp('mermaid')] } };
    expect(legalCards(g, 'c').map((c) => c.uid).sort()).toEqual(['green1', 'mermaid0']);
  });
  it('puntuación Skull King y Bribón', () => {
    expect(handPoints(base, 5, 3, 3, 10)).toEqual({ bidPoints: 60, bonus: 10 });
    expect(handPoints(base, 5, 2, 4, 10)).toEqual({ bidPoints: -20, bonus: 0 });
    expect(handPoints(base, 7, 0, 0, 0).bidPoints).toBe(70);
    expect(handPoints(base, 9, 0, 2, 0).bidPoints).toBe(-90);
    const r: KOptions = { ...base, scoring: 'rascal' };
    expect(handPoints(r, 4, 1, 1, 0).bidPoints).toBe(40);
    expect(handPoints(r, 4, 0, 1, 0).bidPoints).toBe(20);
    expect(handPoints(r, 4, 4, 2, 0).bidPoints).toBe(0);
    const c: KOptions = { ...base, scoring: 'rascal_cannon' };
    expect(handPoints(c, 6, 3, 3, 0, true).bidPoints).toBe(90);
    expect(handPoints(c, 6, 3, 2, 0, true).bidPoints).toBe(0);
    expect(handPoints(c, 6, 3, 2, 0, false).bidPoints).toBe(30);
  });
  function playOut(players: string[], opts: KOptions, rnd: () => number) {
    let g: KState = newGame(players, opts, 0, rnd);
    let guard = 0;
    while (g.phase !== 'over' && guard++ < 2000) {
      if (g.phase === 'bid') {
        for (const p of g.order) g = setBid(g, p, cpuBid(g, p));
        g = revealBids(g);
      } else if (g.phase === 'cannon') for (const p of g.order) g = setCannon(g, p, rnd() < 0.5);
      else if (g.phase === 'play') {
        const p = currentPlayer(g)!;
        const m = cpuPlay(g, p);
        g = play(g, p, m.uid, m.as);
      } else if (g.phase === 'trickEnd') g = continueAfterTrick(g);
      else if (g.phase === 'handEnd') g = nextHand(g, rnd);
    }
    return g;
  }
  it('partidas completas de 2 a 8 jugadores con todas las opciones', () => {
    for (let k = 0; k < 28; k++) {
      const np = 2 + (k % 7);
      const opts: KOptions = { scoring: (['skull', 'rascal', 'rascal_cannon'] as const)[k % 3], kraken: k % 2 === 0, whale: k % 3 === 0, loot: k % 4 === 0 };
      const g = playOut(Array.from({ length: np }, (_, i) => `p${i}`), opts, seeded(k + 11));
      expect(g.phase).toBe('over');
      expect(g.history).toHaveLength(10);
      for (const h of g.history) {
        const tricks = Object.values(h.won).reduce((a, b) => a + b, 0);
        expect(tricks).toBeLessThanOrEqual(h.cards);
      }
      if (np === 8) expect(g.history[9].cards).toBe(Math.floor((70 + (opts.loot ? 2 : 0) + (opts.kraken ? 1 : 0) + (opts.whale ? 1 : 0)) / 8));
    }
  });
  it('2 jugadores: Barbagrís juega segundo y no envida', () => {
    const g = newGame(['a', 'b'], base, 0, seeded(3));
    expect(g.hands[GHOST]).toHaveLength(1);
    const r = revealBids(setBid(setBid(g, 'a', 0), 'b', 1));
    expect(r.trickOrder[1]).toBe(GHOST);
  });
});
