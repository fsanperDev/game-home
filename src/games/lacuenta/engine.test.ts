import { describe, expect, it } from 'vitest';
import { askBill, billDecider, billPass, billPlay, billTotal, buildDeck, canAskBill, canPlayCard, cpuBill, cpuMove, cpuRefreshDiscards, currentPlayer, finishRefresh, increaseTokens, newGame, tokensLeft, pass, play, type CCard, type CState, type TapaComposition } from './engine';

const seeded = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
// Reparto de prueba (el reglamento no lo da): 16 de cada tipo.
const T: TapaComposition = Object.fromEntries(['veg', 'meat', 'fish'].flatMap((t) => [10, 20, 30, 40].map((p) => [`${t}-${p}`, 4])));
const tapa = (t: CCard['t'], price: number, uid = `${t}${price}${Math.random()}`): CCard => ({ uid, k: 'tapa', t, price });
const sp = (k: CCard['k'], uid = `${k}${Math.random()}`): CCard => ({ uid, k });
const fresh = (g: CState, hands: Record<string, CCard[]>): CState => ({ ...g, hands: { ...g.hands, ...hands }, played: [], piles: { veg: [], meat: [], fish: [] }, blocked: { veg: false, meat: false, fish: false }, turn: 0, dir: 1, closed: false, toilet: [], birthday: null });

describe('La Cuenta', () => {
  it('100 cartas y ahorros según participantes', () => {
    expect(buildDeck(T)).toHaveLength(100);
    expect(newGame(['a', 'b', 'c'], { tapas: T }, seeded()).savings.a).toBe(900);
    expect(newGame(Array.from({ length: 8 }, (_, i) => `p${i}`), { tapas: T }, seeded()).savings.p0).toBe(1400);
    expect(() => newGame(['a', 'b'], { tapas: T })).toThrow();
  });
  it('pilas: mismo tipo, igual o mayor precio; el vino siempre', () => {
    let g = fresh(newGame(['a', 'b', 'c'], { tapas: T }, seeded()), { a: [tapa('meat', 30, 'm30')], b: [tapa('meat', 20, 'm20'), tapa('meat', 30, 'm30b'), sp('wine', 'w')] });
    g = play(g, 'a', 'm30');
    expect(canPlayCard(g, 'b', g.hands.b[0])).toBe(false);
    expect(canPlayCard(g, 'b', g.hands.b[1])).toBe(true);
    expect(canPlayCard(g, 'b', g.hands.b[2])).toBe(true);
  });
  it('plato quemado bloquea el tipo; premium dobla; vinos por conjuntos', () => {
    let g = fresh(newGame(['a', 'b', 'c'], { tapas: T }, seeded()), { a: [tapa('fish', 40, 'f40'), sp('premium', 'P')], b: [sp('burnt', 'B'), tapa('fish', 50, 'f50')], c: [sp('wine', 'w1')] });
    g = play(g, 'a', 'f40', { premium: 'P' });
    expect(billTotal(g).total).toBe(80);
    g = play(g, 'b', 'B', { pile: 'fish' });
    expect(g.blocked.fish).toBe(true);
    expect(billTotal(g).total).toBe(60);
    g = play(g, 'c', 'w1');
    expect(billTotal(g).total).toBe(90);
    const w = { ...g, played: Array.from({ length: 6 }, (_, i) => ({ pid: 'a', card: sp('wine', `x${i}`) })) };
    expect(billTotal(w).total).toBe(240 + 30);
  });
  it('pedir la cuenta: solo si no puedes jugar o ya se jugaron tantas como participantes; A medias reparte', () => {
    let g = fresh(newGame(['a', 'b', 'c'], { tapas: T }, seeded()), { a: [tapa('veg', 10, 'v1')], b: [tapa('veg', 20, 'v2')], c: [tapa('veg', 30, 'v3'), sp('half', 'H')] });
    expect(canAskBill(g, 'a')).toBe(false);
    g = play(play(play(g, 'a', 'v1'), 'b', 'v2'), 'c', 'v3');
    expect(canAskBill(g, 'b')).toBe(true);
    g = askBill(g, 'c');
    expect(billDecider(g)).toBe('c');
    g = billPlay(g, 'c', 'H', 'a');
    while (g.phase === 'bill') g = billPass(g, billDecider(g)!);
    expect(g.savings.c).toBe(870);
    expect(g.savings.a).toBe(870);
    expect(g.refresh).toMatchObject({ pid: 'c', mayIncrease: true });
    g = finishRefresh(g, []);
    expect(g.increases.c).toBe(1);
    expect(g.hands.c).toHaveLength(6);
    expect(currentPlayer(g)).toBe('c');
  });
  it('fichas de aumento de mano: una nueva de +1 y luego se le da la vuelta a +2; nunca más de 10 cartas', () => {
    expect(increaseTokens(0)).toEqual([]);
    expect(increaseTokens(1)).toEqual([1]);
    expect(increaseTokens(2)).toEqual([2]);
    expect(increaseTokens(3)).toEqual([2, 1]);
    expect(increaseTokens(5)).toEqual([2, 2, 1]);
    const g = newGame(['a', 'b', 'c'], { tapas: T }, seeded());
    expect(tokensLeft(g)).toBe(20);
    const r = (n: number): CState => ({ ...g, phase: 'refresh', refresh: { pid: 'a', mayIncrease: true }, increases: { ...g.increases, a: n } });
    expect(finishRefresh(r(1), []).log.join(' ')).toContain('da la vuelta');
    expect(finishRefresh(r(2), []).log.join(' ')).toContain('coge una ficha');
    expect(finishRefresh(r(5), []).increases.a).toBe(5);
  });
  it('tarta: puede pasar y no pagar', () => {
    let g = fresh(newGame(['a', 'b', 'c'], { tapas: T }, seeded()), { a: [sp('cake', 'K'), tapa('veg', 10)] });
    g = play(g, 'a', 'K');
    g = { ...g, turn: 0 };
    expect(canAskBill(g, 'a')).toBe(false);
    expect(pass(g, 'a').turn).toBe(1);
  });
  it('partidas completas con CPU (3 a 8) hasta que alguien se queda sin ahorros', () => {
    for (let k = 0; k < 24; k++) {
      const rnd = seeded(k + 41);
      const np = 3 + (k % 6);
      let g: CState = newGame(Array.from({ length: np }, (_, i) => `p${i}`), { tapas: T }, rnd);
      let guard = 0;
      while (g.phase !== 'over' && guard++ < 20000) {
        if (g.phase === 'refresh') { g = finishRefresh(g, cpuRefreshDiscards(g, g.refresh!.pid), rnd); continue; }
        if (g.phase === 'bill') { const p = billDecider(g)!; const m = cpuBill(g, p); g = m ? billPlay(g, p, m.uid, m.target) : billPass(g, p); continue; }
        const p = currentPlayer(g);
        const m = cpuMove(g, p);
        const before = g;
        g = m.t === 'play' ? play(g, p, m.uid, { pile: m.pile, premium: m.premium }) : m.t === 'bill' ? askBill(g, p) : pass(g, p);
        expect(g).not.toBe(before);
        if (g.phase === 'play') {
          const all = [...g.deck, ...g.discard, ...Object.values(g.hands).flat(), ...g.played.map((x) => x.card)];
          expect(new Set(all.map((c) => c.uid)).size).toBe(100);
        }
      }
      expect(g.phase).toBe('over');
    }
  });
});
