import { describe, expect, it } from 'vitest';
import {
  beats,
  buildDeck,
  callJungo,
  cardsPerPlayer,
  cpuStep,
  currentPlayer,
  discardBeaten,
  discardDrawn,
  drawJungo,
  gameWinner,
  keepDrawn,
  legalMoves,
  newGame,
  placeBeaten,
  play,
  dealRound,
  type JCard,
  type JState,
} from './engine';

let n = 0;
const c = (...vals: number[]): JCard => ({ uid: `t${++n}`, vals, slot: vals.length > 1 ? `dbl-${vals.join('-')}` : `num-${vals[0]}` });
const vals = (h: JCard[]) => h.map((x) => x.vals.join('/'));

function setup(hands: Record<string, JCard[]>, deck: JCard[] = [], table: JState['table'] = null, turn = 0): JState {
  const order = Object.keys(hands);
  const s = newGame(order, 0, 2, () => 0.5);
  return { ...s, hands, deck: [...deck].reverse(), discard: [], table, turn, pending: null, log: [] };
}

describe('Mazo y reparto', () => {
  it('72 cartas: 8 de cada número y 2 de cada doble', () => {
    const d = buildDeck();
    expect(d).toHaveLength(72);
    expect(d.filter((x) => x.vals.length === 2)).toHaveLength(8);
    for (let v = 1; v <= 8; v++) expect(d.filter((x) => x.vals.length === 1 && x.vals[0] === v)).toHaveLength(8);
  });
  it('10 cartas con 2–3 jugadores y 8 con 4–5', () => {
    expect(cardsPerPlayer(2)).toBe(10);
    expect(cardsPerPlayer(3)).toBe(10);
    expect(cardsPerPlayer(4)).toBe(8);
    const s = newGame(['A', 'B', 'C', 'D', 'E'], 0);
    expect(Object.values(s.hands).every((h) => h.length === 8)).toBe(true);
    expect(s.deck).toHaveLength(72 - 40);
  });
});

describe('Más fuerte', () => {
  const t = (count: number, value: number) => ({ cards: Array.from({ length: count }, () => c(value)), value, by: 'X' });
  it('mismo número de cartas y valor mayor, o más cartas', () => {
    expect(beats(t(2, 4), 2, 7)).toBe(true);
    expect(beats(t(2, 4), 2, 4)).toBe(false);
    expect(beats(t(2, 4), 2, 3)).toBe(false);
    expect(beats(t(2, 7), 3, 1)).toBe(true);
    expect(beats(t(2, 7), 1, 8)).toBe(false);
    expect(beats(null, 1, 1)).toBe(true);
  });
});

describe('Jugar cartas', () => {
  it('solo cartas iguales y juntas en la mano', () => {
    const s = setup({ A: [c(4), c(5), c(4), c(7), c(7)], B: [c(1), c(2)] });
    expect(play(s, 0, 2, 4)).toBe(s); // no son del mismo número
    const s2 = play(s, 3, 4, 7);
    expect(s2.table?.cards).toHaveLength(2);
    expect(vals(s2.hands.A)).toEqual(['4', '5', '4']);
    expect(currentPlayer(s2)).toBe('B');
  });
  it('la carta doble vale uno de sus dos números', () => {
    const s = setup({ A: [c(7), c(7, 8), c(7)], B: [c(1)] });
    expect(legalMoves(s.hands.A, null).some((m) => m.count === 3 && m.value === 7)).toBe(true);
    const s2 = play(s, 0, 2, 7);
    expect(s2.roundWinner).toBe('A');
  });
  it('quien supera se queda la combinación (donde quiera) o la descarta', () => {
    const table = { cards: [c(4), c(4)], value: 4, by: 'B' };
    let s = setup({ A: [c(1), c(7), c(7), c(2)], B: [c(3), c(3), c(3)] }, [], table);
    s = play(s, 1, 2, 7);
    expect(s.pending?.t).toBe('beaten');
    const kept = placeBeaten(placeBeaten(s, 0), 3);
    expect(vals(kept.hands.A)).toEqual(['4', '1', '2', '4']);
    expect(currentPlayer(kept)).toBe('B');
    const dropped = discardBeaten(s);
    expect(vals(dropped.hands.A)).toEqual(['1', '2']);
    expect(dropped.discard).toHaveLength(2);
  });
  it('si nadie te supera, al empezar tu turno descartas tu combinación', () => {
    let s = setup({ A: [c(8), c(1), c(5)], B: [c(2)] });
    s = play(s, 0, 0, 8);
    s = discardDrawn(drawJungo({ ...s, deck: [c(3)] }));
    expect(currentPlayer(s)).toBe('A');
    expect(s.table).toBeNull();
    expect(s.discard.map((x) => x.vals[0]).sort()).toEqual([3, 8]);
  });
});

describe('Ir al Jungo', () => {
  it('robar y meterla en la mano o descartarla', () => {
    let s = setup({ A: [c(1), c(2)], B: [c(3)] }, [c(6)]);
    s = drawJungo(s);
    expect(s.pending?.t).toBe('drawn');
    const kept = keepDrawn(s, 1);
    expect(vals(kept.hands.A)).toEqual(['1', '6', '2']);
    expect(discardDrawn(s).hands.A).toHaveLength(2);
  });
  it('¡JUNGO! con la carta robada sola si es más fuerte', () => {
    const table = { cards: [c(5)], value: 5, by: 'B' };
    let s = setup({ A: [c(1), c(2)], B: [c(3)] }, [c(7)], table);
    s = drawJungo(s);
    expect(callJungo(s, -1, -1, 7).table?.value).toBe(7);
    let weak = setup({ A: [c(1), c(2)], B: [c(3)] }, [c(3)], table);
    weak = drawJungo(weak);
    expect(callJungo(weak, -1, -1, 3)).toBe(weak);
  });
  it('¡JUNGO! añadiendo cartas juntas del mismo número', () => {
    const table = { cards: [c(8), c(8)], value: 8, by: 'B' };
    let s = setup({ A: [c(1), c(3), c(3, 4), c(2)], B: [c(5)] }, [c(3)], table);
    s = drawJungo(s);
    s = callJungo(s, 1, 2, 3);
    expect(s.table?.cards).toHaveLength(3);
    expect(vals(s.hands.A)).toEqual(['1', '2']);
    expect(s.pending?.t).toBe('beaten');
  });
});

describe('Rondas y partida', () => {
  it('gana la partida quien gane antes 2 rondas', () => {
    let s = setup({ A: [c(5)], B: [c(1), c(2)] });
    s = play(s, 0, 0, 5);
    expect(s.roundWinner).toBe('A');
    expect(gameWinner(s)).toBeNull();
    s = dealRound(s, 1);
    expect(currentPlayer(s)).toBe('B');
    s = { ...s, hands: { A: [c(6)], B: [c(1), c(2)] }, turn: 0 };
    s = play(s, 0, 0, 6);
    expect(gameWinner(s)).toBe('A');
  });
  it('la CPU termina rondas sin atascarse', () => {
    for (let g = 0; g < 60; g++) {
      const players = ['A', 'B', 'C', 'D', 'E'].slice(0, 2 + (g % 4));
      let s = newGame(players, 0);
      let steps = 0;
      while (!s.roundWinner && steps++ < 5000) {
        const prev = s;
        s = cpuStep(s);
        if (s === prev) throw new Error('atascado');
      }
      expect(s.roundWinner).not.toBeNull();
      const total = s.deck.length + s.discard.length + (s.table?.cards.length ?? 0) + Object.values(s.hands).flat().length;
      expect(total).toBe(72);
    }
  });
});
