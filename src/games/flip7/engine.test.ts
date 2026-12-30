import { describe, expect, it } from 'vitest';
import { applyCpu, buildDeck, chooseTarget, cpuMove, giveShield, hit, newGame, nextRound, roundScore, stay, type F7Card, type F7State } from './engine';

const P = ['a', 'b', 'c'];
let uid = 0;
const num = (v: number): F7Card => ({ uid: `t${++uid}`, kind: 'num', val: v, slot: `num-${v}` });
const card = (kind: F7Card['kind'], val = 0): F7Card => ({ uid: `t${++uid}`, kind, val, slot: kind === 'plus' ? `plus-${val}` : kind });
/** Mazo en el orden en que se roba (el primero sale primero). */
const stacked = (...cards: F7Card[]) => [...cards].reverse();
const game = (...cards: F7Card[]) => newGame(P, { target: 200 }, stacked(...cards), 2); // reparte c → empieza a

function total(s: F7State) {
  let n = s.deck.length + s.discard.length + s.roundDiscard.length;
  for (const p of s.order) n += s.boards[p].cards.length;
  if (s.pending) n += 1;
  for (const t of s.stack) {
    if (t.t === 'flip3') n += t.collected.length;
    if (t.t === 'resolveList') n += t.cards.length;
    if (t.t === 'resolve') n += 1;
  }
  return n;
}

describe('Flip 7 (reglamento)', () => {
  it('el mazo tiene 94 cartas: 79 números, 6 mejoras y 9 acciones', () => {
    const d = buildDeck();
    expect(d).toHaveLength(94);
    expect(d.filter((c) => c.kind === 'num')).toHaveLength(79);
    expect(d.filter((c) => c.kind === 'plus' || c.kind === 'mult2')).toHaveLength(6);
    expect(d.filter((c) => ['shield', 'freeze', 'flip3'].includes(c.kind))).toHaveLength(9);
  });

  it('no se reparte nada al empezar: empieza quien está a la izquierda del Repartidor', () => {
    const s = game(num(5));
    expect(s.order.every((p) => s.boards[p].cards.length === 0)).toBe(true);
    expect(s.order[s.turn]).toBe('a');
  });

  it('un número repetido hace fallar; con Vida Extra se descartan las dos y sigue', () => {
    let s = game(num(5), num(3), num(4), num(5));
    s = hit(s); // a 5
    s = hit(s); // b 3
    s = hit(s); // c 4
    s = hit(s); // a 5 → falla
    expect(s.boards.a.status).toBe('busted');
    let t = game(card('shield'), num(1), num(2), num(9), num(9));
    t = hit(t); // a Vida Extra
    t = hit(t);
    t = hit(t);
    t = hit(t); // a 9
    t = stay(t);
    t = stay(t);
    t = hit(t); // a 9 repetido → salva
    expect(t.boards.a.status).toBe('active');
    expect(t.boards.a.cards.map((c) => c.kind)).toEqual(['num']);
    expect(t.roundDiscard).toHaveLength(2);
  });

  it('Bloqueo: quien lo recibe elige a una persona que siga jugando (también a sí mismo)', () => {
    let s = game(card('freeze'));
    s = hit(s);
    expect(s.pending?.t).toBe('target');
    expect(s.pending && s.pending.t === 'target' && s.pending.options).toEqual(['a', 'b', 'c']);
    s = chooseTarget(s, 'b');
    expect(s.boards.b.status).toBe('stayed');
    expect(s.order[s.turn]).toBe('c');
  });

  it('Bloqueo con una sola persona jugando: se lo aplica a sí misma', () => {
    let s = game(num(2), card('freeze'));
    s = stay(s); // a
    s = stay(s); // b
    s = hit(s); // c 2
    s = hit(s); // c Bloqueo → para sí
    expect(s.pending).toBeNull();
    expect(s.roundOver).toBe(true);
    expect(s.lastRound?.c).toBe(2);
  });

  it('Saca Tres: recibe 3 cartas y el Bloqueo que salga se activa después', () => {
    let s = game(card('flip3'), num(1), card('freeze'), num(2));
    s = hit(s);
    s = chooseTarget(s, 'b');
    expect(s.boards.b.cards.map((c) => c.val)).toEqual([1, 2]);
    expect(s.pending?.t).toBe('target'); // el Bloqueo, después de las tres cartas
    expect(s.pending?.chooser).toBe('b');
    s = chooseTarget(s, 'c');
    expect(s.boards.c.status).toBe('stayed');
    expect(total(s)).toBe(4);
  });

  it('Saca Tres: si falla, no se activan las acciones guardadas', () => {
    let s = game(num(4), num(1), num(1), card('flip3'), card('freeze'), num(4));
    s = hit(s); // a 4
    s = hit(s); // b 1
    s = hit(s); // c 1
    s = hit(s); // a Saca Tres
    s = chooseTarget(s, 'a');
    expect(s.boards.a.status).toBe('busted');
    expect(s.pending).toBeNull();
    expect(total(s)).toBe(6);
  });

  it('segunda Vida Extra: se da a otra persona que siga jugando y no tenga; si no hay, se descarta', () => {
    let s = game(card('shield'), num(3), num(4), card('shield'));
    s = hit(s);
    s = hit(s);
    s = hit(s);
    s = hit(s); // a segunda Vida Extra
    expect(s.pending?.t).toBe('giveShield');
    s = giveShield(s, 'c');
    expect(s.boards.c.cards.some((c) => c.kind === 'shield')).toBe(true);
    let t = newGame(['a', 'b'], {}, stacked(card('shield'), card('shield')), 1);
    t = hit(t); // a Vida Extra
    t = stay(t); // b se planta
    t = hit(t); // a otra Vida Extra: nadie puede recibirla
    expect(t.pending).toBeNull();
    expect(t.roundDiscard.map((c) => c.kind)).toEqual(['shield']);
  });

  it('Flip 7: siete números distintos acaban la ronda y suman 15', () => {
    const order = ['a'];
    let s = newGame(order, {}, stacked(num(1), num(2), num(3), num(4), num(5), num(6), num(7)), 0);
    for (let i = 0; i < 7; i++) s = hit(s);
    expect(s.roundOver).toBe(true);
    expect(s.lastRound?.a).toBe(28 + 15);
  });

  it('×2 duplica solo los números; las mejoras se suman después', () => {
    const b = { cards: [num(3), num(10), card('mult2', 2), card('plus', 10)], status: 'stayed' as const, flip7: false };
    expect(roundScore(b)).toBe(36);
  });

  it('el Repartidor pasa a la izquierda y las cartas usadas van al descarte', () => {
    let s = game(num(5), num(6), num(7));
    s = hit(s);
    s = stay(s);
    s = stay(s);
    s = stay(s);
    expect(s.roundOver).toBe(true);
    s = nextRound(s);
    expect(s.dealer).toBe(0);
    expect(s.order[s.turn]).toBe('b');
    expect(s.discard).toHaveLength(1);
  });

  it('empate en cabeza al llegar a la meta: se juega otra ronda', () => {
    let s = newGame(['a', 'b'], { target: 5 }, stacked(num(5), num(5)), 1);
    s = hit(s); // a 5
    s = hit(s); // b 5
    s = stay(s);
    s = stay(s);
    expect(s.gameOver).toBe(false);
    expect(s.tiebreak).toBe(true);
  });

  it('partidas completas de CPU conservan todas las cartas', () => {
    for (let g = 0; g < 120; g++) {
      let s = newGame(['a', 'b', 'c', 'd'], { target: 200 }, buildDeck(), g % 4);
      let guard = 0;
      while (!s.gameOver && guard++ < 5000) {
        if (s.roundOver) s = nextRound(s);
        else s = applyCpu(s, cpuMove(s));
        expect(total(s)).toBe(94);
      }
      expect(s.gameOver).toBe(true);
    }
  });
});
