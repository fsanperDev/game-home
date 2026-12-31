import { describe, expect, it } from 'vitest';
import { canPlay, catchUno, chooseColor, compositionTotal, evenComposition, cpuColor, cpuRouletteColor, cpuSwapTarget, cpuTurn, currentPlayer, drawUntilPlayable, newGame, nextHand, play, swapWith, takePenalty, type Composition, type NCard, type NState } from './engine';

const seeded = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
// Composición de prueba (las instrucciones no la dan): suma 168.
const C: Composition = evenComposition(
  { n0: 2, n1: 2, n2: 2, n3: 2, n4: 2, n5: 2, n6: 2, n7: 2, n8: 2, n9: 2, skip: 3, reverse: 3, draw2: 2, draw4: 2, discard: 2, skipall: 2 },
  { wrev4: 8, wdraw6: 8, wdraw10: 8, wroulette: 8 },
);
const card = (kind: NCard['kind'], color?: NCard['color'], uid = `${kind}${color}${Math.random()}`): NCard => ({ uid, kind, color });
const fix = (g: NState, hands: Record<string, NCard[]>, t: NCard): NState => ({ ...g, hands: { ...g.hands, ...hands }, discard: [t], color: t.color ?? 'red', turn: 0, dir: 1, choose: null, pending: 0, pendingMin: 0 });

describe('UNO Show ’Em No Mercy', () => {
  it('la composición tiene que sumar 168', () => {
    expect(compositionTotal(C)).toBe(168);
    expect(() => newGame(['a', 'b'], { comp: { 'red-n1': 1 }, scoring: false })).toThrow();
  });
  it('la primera carta es un número', () => {
    for (let k = 0; k < 20; k++) {
      const g = newGame(['a', 'b', 'c'], { comp: C, scoring: false }, seeded(k + 1));
      expect(g.discard[g.discard.length - 1].kind[0]).toBe('n');
    }
  });
  it('apilar: +4 y luego +6 → el siguiente se lleva 10', () => {
    let g = newGame(['a', 'b', 'c'], { comp: C, scoring: false }, seeded());
    g = fix(g, { a: [card('draw4', 'red', 'A4'), card('n1', 'red')], b: [card('wdraw6', undefined, 'B6'), card('n2', 'blue')], c: [card('n3', 'green')] }, card('n5', 'red'));
    g = play(g, 'a', 'A4');
    expect(g.pending).toBe(4);
    expect(canPlay(g, card('draw2', 'red'))).toBe(false);
    g = play(g, 'b', 'B6');
    g = chooseColor(g, 'b', 'blue');
    expect(g.pending).toBe(10);
    expect(currentPlayer(g)).toBe('c');
    const before = g.hands.c.length;
    g = takePenalty(g, 'c');
    expect(g.hands.c.length).toBe(before + 10);
    expect(currentPlayer(g)).toBe('a');
  });
  it('Piedad: con 25 cartas quedas fuera', () => {
    let g = newGame(['a', 'b', 'c'], { comp: C, scoring: true }, seeded());
    g = fix(g, { a: [card('wdraw10', undefined, 'W'), card('n1', 'red')], b: Array.from({ length: 16 }, (_, i) => card('n9', 'green', `g${i}`)) }, card('n5', 'red'));
    g = chooseColor(play(g, 'a', 'W'), 'a', 'red');
    g = takePenalty(g, 'b');
    expect(g.eliminated).toContain('b');
    expect(g.order).toEqual(['a', 'c']);
    expect(currentPlayer(g)).toBe('c');
  });
  it('7: intercambio de manos; 0: todos pasan la mano', () => {
    let g = newGame(['a', 'b', 'c'], { comp: C, scoring: false }, seeded());
    g = fix(g, { a: [card('n7', 'red', 'S'), card('n1', 'red', 'a1')], b: [card('n2', 'blue', 'b1'), card('n2', 'blue', 'b2')], c: [card('n3', 'green', 'c1')] }, card('n5', 'red'));
    g = swapWith(play(g, 'a', 'S'), 'a', 'c');
    expect(g.hands.a.map((c) => c.uid)).toEqual(['c1']);
    expect(g.hands.c.map((c) => c.uid)).toEqual(['a1']);
    g = fix(g, { a: [card('n0', 'red', 'Z'), card('n1', 'red', 'a1')], b: [card('n2', 'blue', 'b1')], c: [card('n3', 'green', 'c1')] }, card('n5', 'red'));
    g = play(g, 'a', 'Z');
    expect(g.hands.b.map((c) => c.uid)).toEqual(['a1']);
    expect(g.hands.c.map((c) => c.uid)).toEqual(['b1']);
    expect(g.hands.a.map((c) => c.uid)).toEqual(['c1']);
  });
  it('sin UNO: si te pillan tomas 2', () => {
    let g = newGame(['a', 'b'], { comp: C, scoring: false }, seeded());
    g = fix(g, { a: [card('n1', 'red', 'x'), card('n1', 'red', 'y')] }, card('n5', 'red'));
    g = play(g, 'a', 'x');
    expect(g.unoPending).toBe('a');
    g = catchUno(g, 'b');
    expect(g.hands.a).toHaveLength(3);
  });
  it('partidas completas con CPU (con y sin puntos)', () => {
    for (let k = 0; k < 30; k++) {
      const rnd = seeded(k + 31);
      const np = 2 + (k % 5);
      let g: NState = newGame(Array.from({ length: np }, (_, i) => `p${i}`), { comp: C, scoring: k % 2 === 0 }, rnd);
      let guard = 0;
      while (g.phase !== 'over' && guard++ < 80000) {
        if (g.phase === 'handEnd') { g = nextHand(g, rnd); continue; }
        if (g.choose) {
          const p = g.choose.pid;
          g = g.choose.kind === 'swap' ? swapWith(g, p, cpuSwapTarget(g, p), rnd) : chooseColor(g, p, g.choose.kind === 'roulette' ? cpuRouletteColor(g) : cpuColor(g, p), rnd);
          continue;
        }
        const p = currentPlayer(g);
        const m = cpuTurn(g, p);
        g = m.t === 'play' ? play(g, p, m.uid, rnd) : m.t === 'take' ? takePenalty(g, p, rnd) : drawUntilPlayable(g, p, rnd);
        const total = g.deck.length + g.discard.length + g.setAside.length + Object.values(g.hands).flat().length;
        expect(total).toBe(168);
      }
      expect(g.phase).toBe('over');
    }
  });
});
