import { describe, expect, it } from 'vitest';
import { buildDeck, cpuPick, makiPoints, newGame, nextRound, puddingPoints, revealAll, setPicks, tableBreakdown, type SState, type STableCard } from './engine';

const seeded = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const tc = (k: STableCard['k'], extra: Partial<STableCard> = {}, i = 0): STableCard => ({ uid: `${k}${i}${Math.random()}`, k, ...extra });

describe('Sushi Go!', () => {
  it('108 cartas y reparto según jugadores', () => {
    expect(buildDeck()).toHaveLength(108);
    for (const [n, h] of [[2, 10], [3, 9], [4, 8], [5, 7]]) {
      const g = newGame(Array.from({ length: n }, (_, i) => `p${i}`), {}, seeded());
      expect(Object.values(g.hands).every((x) => x.length === h)).toBe(true);
      expect(g.deck).toHaveLength(108 - n * h);
    }
  });
  it('puntuación de ronda', () => {
    const t = [tc('tempura'), tc('tempura', {}, 1), tc('tempura', {}, 2), tc('sashimi'), tc('sashimi', {}, 1), tc('sashimi', {}, 2), ...Array.from({ length: 6 }, (_, i) => tc('gyoza', {}, i)), tc('wasabi', { filled: true }), tc('squid', { tripled: true }), tc('egg')];
    const b = tableBreakdown(t);
    expect(b.tempura).toBe(5);
    expect(b.sashimi).toBe(10);
    expect(b.gyoza).toBe(15);
    expect(b.nigiri).toBe(10);
  });
  it('maki: ejemplo del reglamento (5, 3, 3, 2)', () => {
    expect(makiPoints({ carla: 5, pablo: 3, ana: 3, luisa: 2 })).toEqual({ carla: 6, pablo: 1, ana: 1 });
    expect(makiPoints({ a: 4, b: 4, c: 1 })).toEqual({ a: 3, b: 3 });
  });
  it('pudin: ejemplo del reglamento y 2 jugadores', () => {
    expect(puddingPoints({ carla: 4, pablo: 3, luisa: 0, ana: 0 })).toEqual({ carla: 6, pablo: 0, luisa: -3, ana: -3 });
    expect(puddingPoints({ a: 2, b: 0 })).toEqual({ a: 6, b: 0 });
    expect(puddingPoints({ a: 1, b: 1, c: 1 })).toEqual({ a: 0, b: 0, c: 0 });
  });
  it('wasabi triplica el siguiente nigiri y los palillos vuelven a la mano', () => {
    let g = newGame(['a', 'b'], {}, seeded());
    const fix = (pid: string, ks: STableCard['k'][]) => ks.map((k, i) => ({ uid: `${pid}-${k}-${i}`, k }));
    g = { ...g, hands: { a: fix('a', ['salmon', 'gyoza', 'egg']), b: fix('b', ['tempura', 'tempura', 'egg']) }, table: { a: [tc('wasabi'), tc('chopsticks')], b: [] } };
    g = setPicks(g, 'a', ['a-salmon-0', 'a-gyoza-1']);
    g = setPicks(g, 'b', ['b-tempura-0']);
    g = revealAll(g);
    expect(g.table.a.find((c) => c.k === 'salmon')?.tripled).toBe(true);
    expect(g.table.a.some((c) => c.k === 'chopsticks')).toBe(false);
    // Las manos se pasan: a recibe la de b (2 cartas), b recibe la de a (egg + palillos)
    expect(g.hands.b.map((c) => c.k).sort()).toEqual(['chopsticks', 'egg']);
  });
  it('partidas completas con CPU: 3 rondas, la última carta se pone sola', () => {
    for (let k = 0; k < 40; k++) {
      const rnd = seeded(k + 3);
      const n = 2 + (k % 4);
      let g: SState = newGame(Array.from({ length: n }, (_, i) => `p${i}`), { bothWays: k % 2 === 0 }, rnd);
      let guard = 0;
      while (g.phase !== 'over' && guard++ < 200) {
        if (g.phase === 'roundEnd') {
          g = nextRound(g);
          continue;
        }
        for (const p of g.order) g = setPicks(g, p, cpuPick(g, p, rnd));
        g = revealAll(g);
      }
      expect(g.phase).toBe('over');
      expect(g.roundScores).toHaveLength(3);
      expect(g.winners!.length).toBeGreaterThan(0);
    }
  });
});
