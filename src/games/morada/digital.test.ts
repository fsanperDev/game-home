import { describe, expect, it } from 'vitest';
import { autoVerdict, availableGems, cardById, CARDS, closeRound, dealRound, endTurn, GEMS, gemById, grabberOf, newDigital, pick, SHAPES, slotResults, type DState } from './digital';

const seq = () => {
  let i = 0;
  return () => ((i = (i * 9301 + 49297) % 233280), i / 233280);
};

const withCards = (d: DState, pid: string, cards: number[]): DState => ({ ...d, runs: { ...d.runs, [pid]: { cards, picks: [], doneAt: null, repeat: null } } });

describe('La Morada Maldita · mesa digital', () => {
  it('65 gemas (5 de cada forma) y 100 cartas de reto', () => {
    expect(GEMS).toHaveLength(65);
    const byShape: Record<string, number> = {};
    for (const g of GEMS) byShape[g.shape] = (byShape[g.shape] ?? 0) + 1;
    expect(Object.values(byShape).every((n) => n === 5)).toBe(true);
    expect(CARDS).toHaveLength(100);
    expect(new Set(GEMS.map((g) => g.id)).size).toBe(65);
    expect(CARDS.filter((c) => c.kind === 'sides').every((c) => c.points === 2 && c.sides)).toBe(true);
  });

  it('reparte sin repetir cartas', () => {
    const d = dealRound(newDigital(seq()), { a: 5, b: 6 }, seq());
    const all = [...d.runs.a.cards, ...d.runs.b.cards];
    expect(all).toHaveLength(11);
    expect(new Set(all).size).toBe(11);
    expect(d.deck).toHaveLength(89);
  });

  it('una gema cogida antes por otro desaparece de la mesa en ese segundo', () => {
    let d = withCards(withCards(newDigital(), 'a', [13]), 'b', [26]);
    d = pick(d, 'a', 8, 3000);
    d = endTurn(d, 'a');
    expect(availableGems(d, 'b', 2000).some((g) => g.id === 8)).toBe(true);
    expect(availableGems(d, 'b', 3000).some((g) => g.id === 8)).toBe(false);
    // b la coge antes (en el segundo 2): se la queda b y a a se le queda sin completar.
    d = pick(d, 'b', 8, 2000);
    d = endTurn(d, 'b');
    expect(slotResults(d, 'a', null)[0].status).toBe('stolen');
    expect(slotResults(d, 'b', null)[0].status).toBe('done');
  });

  it('cartas de número: comprueba los lados y la regla de la gema redonda', () => {
    const d = withCards(newDigital(), 'a', [62]);
    // La carta 62 pide 9 lados: no hay ninguna gema así, vale la redonda.
    expect(autoVerdict(d, 'a', cardById(62), gemById(3), 1000).ok).toBe(true);
    // La 24 pide 4 lados: con cometas en la mesa, la redonda es fallida.
    expect(autoVerdict(d, 'a', cardById(24), gemById(3), 1000).ok).toBe(false);
    expect(autoVerdict(d, 'a', cardById(24), gemById(61), 1000).ok).toBe(true);
    expect(autoVerdict(d, 'a', cardById(24), gemById(41), 1000).ok).toBe(false);
    expect(autoVerdict(d, 'a', cardById(13), gemById(41), 1000).ok).toBeNull();
  });

  it('la redonda vale si ya no quedaba ninguna gema de esos lados', () => {
    let d = withCards(withCards(newDigital(), 'a', [24]), 'b', [1]);
    const fours = GEMS.filter((g) => SHAPES[g.shape].sides === 4).map((g) => g.id);
    d = { ...d, runs: { ...d.runs, b: { cards: fours.map(() => 1), picks: fours.map((gem, i) => ({ slot: i, gem, t: 100 + i })), doneAt: 200, repeat: null } } };
    d = endTurn(d, 'b');
    expect(autoVerdict(d, 'a', cardById(24), gemById(3), 5000).ok).toBe(true);
    expect(autoVerdict(d, 'a', cardById(24), gemById(3), 50).ok).toBe(false);
  });

  it('quien acaba antes coge la joya; lo completado después no cuenta y va al botín', () => {
    let d = withCards(withCards(newDigital(), 'a', [24, 13]), 'b', [63, 26]);
    d = pick(d, 'a', 61, 1000);
    d = pick(d, 'a', 8, 2000);
    d = endTurn(d, 'a');
    d = pick(d, 'b', 7, 1500);
    d = pick(d, 'b', 13, 4000);
    d = endTurn(d, 'b');
    const g = grabberOf(d, ['a', 'b']);
    expect(g).toBe('a');
    const end = d.runs.a.doneAt;
    expect(slotResults(d, 'b', end).map((r) => r.status)).toEqual(['done', 'late']);
    const r = closeRound(d, ['a', 'b'], { a: { 1: true } }, end, g, seq());
    expect(r.entries.a).toEqual({ points: 3, correct: 2, incomplete: 0, wrong: 0 });
    expect(r.entries.b).toEqual({ points: 2, correct: 1, incomplete: 1, wrong: 0 });
    // Sin botín: quien coge la joya y no falla roba 2 cartas de premio.
    expect(r.prizeCards).toHaveLength(2);
    expect(r.d.botin).toEqual([26]);
  });

  it('si quien coge la joya falla, el botín se queda y crece', () => {
    let d: DState = { ...withCards(newDigital(), 'a', [13]), botin: [50] };
    d = pick(d, 'a', 41, 1000);
    d = endTurn(d, 'a');
    const r = closeRound(d, ['a'], { a: { 0: false } }, d.runs.a.doneAt, 'a');
    expect(r.entries.a.wrong).toBe(1);
    expect(r.d.botin).toEqual([50]);
    expect(r.d.discard).toContain(13);
    expect(r.bonusPoints).toBe(0);
  });
});
