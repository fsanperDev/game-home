import { describe, expect, it } from 'vitest';
import { buildDeck, canPlay, chooseColor, pressAll, pressLauncher, cpuAttackTarget, cpuColor, cpuTurn, currentPlayer, newGame, nextHand, play, points, sayUno, slap, type UCard, type UState } from './engine';

const seeded = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const L = { chance: 0.3, maxCards: 4 };

describe('UNO Attack!', () => {
  it('112 cartas con las 3 personalizables', () => {
    expect(buildDeck(3)).toHaveLength(112);
    expect(buildDeck(0)).toHaveLength(109);
  });
  it('puntos de las cartas', () => {
    expect(points({ uid: 'a', kind: 'num', color: 'red', n: 7 })).toBe(7);
    expect(points({ uid: 'a', kind: 'discard', color: 'red' })).toBe(30);
    expect(points({ uid: 'a', kind: 'hit4' })).toBe(40);
    expect(points({ uid: 'a', kind: 'attack' })).toBe(50);
  });
  it('coincidir por color, número o símbolo; comodines siempre', () => {
    const g = { ...newGame(['a', 'b', 'c'], { customCards: 3, launcher: L }, seeded()), discard: [{ uid: 't', kind: 'num', color: 'red', n: 7 } as UCard], color: 'red' as const };
    expect(canPlay(g, { uid: 'x', kind: 'num', color: 'blue', n: 7 })).toBe(true);
    expect(canPlay(g, { uid: 'x', kind: 'num', color: 'blue', n: 3 })).toBe(false);
    expect(canPlay(g, { uid: 'x', kind: 'skip', color: 'red' })).toBe(true);
    expect(canPlay(g, { uid: 'x', kind: 'attack' })).toBe(true);
  });
  it('Tira un color baja todas las cartas de ese color', () => {
    let g: UState = newGame(['a', 'b', 'c'], { customCards: 0, launcher: L }, seeded());
    g = { ...g, turn: 0, choose: null, press: null, discard: [{ uid: 't', kind: 'num', color: 'yellow', n: 7 }], color: 'yellow', hands: { ...g.hands, a: [{ uid: 'd', kind: 'discard', color: 'yellow' }, { uid: 'y1', kind: 'num', color: 'yellow', n: 1 }, { uid: 'y2', kind: 'num', color: 'yellow', n: 2 }, { uid: 'r', kind: 'num', color: 'red', n: 2 }] } };
    g = play(g, 'a', 'd');
    expect(g.hands.a.map((c) => c.uid)).toEqual(['r']);
    expect(g.discard[g.discard.length - 1].uid).toBe('d');
    expect(currentPlayer(g)).toBe('b');
  });
  it('Doble manotazo: el siguiente pulsa 2 veces él mismo y pierde el turno', () => {
    let g: UState = newGame(['a', 'b', 'c'], { customCards: 0, launcher: { chance: 1, maxCards: 1 } }, seeded());
    g = { ...g, turn: 0, choose: null, press: null, discard: [{ uid: 't', kind: 'num', color: 'red', n: 7 }], color: 'red', hands: { ...g.hands, a: [{ uid: 'h', kind: 'hit2', color: 'red' }, { uid: 'z', kind: 'num', color: 'red', n: 1 }] } };
    const before = g.hands.b.length;
    g = play(g, 'a', 'h');
    expect(g.press).toMatchObject({ pid: 'b', total: 2 });
    expect(play(g, 'b', g.hands.b[0].uid)).toBe(g); // no se puede jugar mientras tanto
    g = pressLauncher(g, 'b');
    expect(g.press?.results).toEqual([1]);
    g = pressLauncher(g, 'b');
    expect(g.press).toBeNull();
    expect(g.hands.b.length).toBe(before + 2);
    expect(g.lastHit?.results).toEqual([1, 1]);
    expect(currentPlayer(g)).toBe('c');
  });
  it('2 jugadores: con Salta vuelves a jugar', () => {
    let g: UState = newGame(['a', 'b'], { customCards: 0, launcher: L }, seeded());
    g = { ...g, turn: 0, choose: null, press: null, discard: [{ uid: 't', kind: 'num', color: 'red', n: 7 }], color: 'red', hands: { ...g.hands, a: [{ uid: 's', kind: 'skip', color: 'red' }, { uid: 'z', kind: 'num', color: 'red', n: 1 }] } };
    g = play(g, 'a', 's');
    expect(currentPlayer(g)).toBe('a');
  });
  it('partidas completas con CPU hasta 500 puntos (2 a 10 jugadores)', () => {
    for (let k = 0; k < 18; k++) {
      const rnd = seeded(k + 21);
      const np = 2 + (k % 9);
      let g: UState = newGame(Array.from({ length: np }, (_, i) => `p${i}`), { customCards: k % 4, launcher: { chance: 0.2 + (k % 5) / 10, maxCards: 1 + (k % 6) } }, rnd);
      let guard = 0;
      while (g.phase !== 'over' && guard++ < 60000) {
        if (g.phase === 'handEnd') { g = nextHand(g, rnd); continue; }
        if (g.press) { g = pressAll(g, g.press.pid, rnd); continue; }
        if (g.choose) { const p = g.choose.pid; g = chooseColor(g, p, cpuColor(g, p), cpuAttackTarget(g, p), rnd); continue; }
        const p = currentPlayer(g);
        if (g.hands[p].length === 2) g = sayUno(g, p);
        const m = cpuTurn(g, p);
        g = m.t === 'play' ? play(g, p, m.uid, rnd) : slap(g, p, rnd);
        if (g.phase === 'play') {
          const total = g.launcher.length + g.discard.length + Object.values(g.hands).flat().length;
          expect(total).toBe(109 + (k % 4));
        }
      }
      expect(g.phase).toBe('over');
      expect(Math.max(...Object.values(g.scores))).toBeGreaterThanOrEqual(500);
    }
  });
});
