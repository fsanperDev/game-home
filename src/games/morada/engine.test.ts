import { describe, expect, it } from 'vitest';
import { cardsPerPlayer, checkOrder, CURSES, dealFor, EVENTS, finishCheck, grab, newGame, roundsFor, start, suggest, winners, type MRoundEntry } from './engine';

const E = (points: number, correct: number, incomplete = 0, wrong = 0): MRoundEntry => ({ points, correct, incomplete, wrong });

describe('La Morada Maldita (acompañante)', () => {
  it('cartas y rondas según jugadores', () => {
    expect([2, 3, 4, 5, 6].map(cardsPerPlayer)).toEqual([5, 5, 4, 4, 4]);
    expect([2, 3, 4, 5, 6].map(roundsFor)).toEqual([5, 5, 5, 4, 4]);
    expect(CURSES).toHaveLength(9);
    expect(() => newGame(['a'], { events: false })).toThrow();
  });
  it('premio de 2 cartas en la 1.ª ronda, botín y maldición para quien coge la joya', () => {
    let g = start(newGame(['a', 'b', 'c'], { events: true }));
    g = grab(g, 'b');
    expect(checkOrder(g)).toEqual(['b', 'c', 'a']);
    g = finishCheck(g, { entries: { a: E(3, 2, 3), b: E(8, 5), c: E(4, 3, 1, 1) }, bonusPoints: 4, curse: 'avaricia', nextEvent: EVENTS[1].id });
    expect(g.points).toEqual({ a: 3, b: 12, c: 4 });
    expect(g.cards.b).toBe(7);
    expect(g.botin.cards).toBe(4);
    expect(g.curses.b).toBe('avaricia');
    expect(dealFor(g, 'b')).toBe(6);
    expect(g.round).toBe(2);
    // Ronda 2: quien coge la joya falla uno → el botín sigue y crece
    g = finishCheck(grab(start(g), 'a'), { entries: { a: E(5, 4, 0, 1), b: E(2, 1, 2), c: E(0, 0, 1) }, bonusPoints: 0, curse: 'toma' });
    expect(g.botin.cards).toBe(7);
    expect(g.curses).toEqual({ a: 'toma', b: null, c: null });
    // Ronda 3: acierta todo y se lleva el botín
    g = finishCheck(grab(start(g), 'c'), { entries: { a: E(0, 0), b: E(0, 0), c: E(6, 5) }, bonusPoints: 9, curse: 'codo' });
    expect(g.botin.cards).toBe(0);
    expect(g.points.c).toBe(4 + 6 + 9);
    expect(g.cards.c).toBe(3 + 5 + 7);
  });
  it('acaba tras las rondas; empate a puntos → más cartas', () => {
    let g = newGame(['a', 'b', 'c', 'd', 'e'], { events: false });
    for (let r = 0; r < 4; r++) g = finishCheck(grab(start(g), 'a'), { entries: { a: E(1, 1, 0, 1), b: E(1, 2) }, bonusPoints: 0, curse: suggest(CURSES, g.usedCurses) });
    expect(g.phase).toBe('over');
    expect(winners(g)).toEqual(['b']);
  });
});
