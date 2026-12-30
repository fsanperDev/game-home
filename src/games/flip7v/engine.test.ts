import { describe, expect, it } from 'vitest';
import {
  buildDeck,
  chooseBrutalFlip7,
  chooseCard,
  chooseTarget,
  cpuDecide,
  cpuWantsHit,
  currentPlayer,
  flip7Count,
  hit,
  isIdle,
  newGame,
  roundScore,
  startRound,
  stay,
  type VCard,
  type VState,
  winners,
} from './engine';

let n = 0;
const num = (v: number, special?: VCard['special']): VCard => ({
  uid: `t${++n}`,
  kind: 'num',
  num: v,
  special,
  slot: special ?? `num-${v}`,
});
const minus = (m: number): VCard => ({ uid: `t${++n}`, kind: 'mod', minus: m, slot: `minus-${m}` });
const half = (): VCard => ({ uid: `t${++n}`, kind: 'mod', half: true, slot: 'half' });
const act = (a: VCard['action']): VCard => ({ uid: `t${++n}`, kind: 'action', action: a, slot: `act-${a}` });
const opts = { target: 200, brutal: false };

/** Partida con el mazo amañado: `top` es lo próximo que sale (la primera, primero). */
function rigged(players: string[], top: VCard[], o = opts): VState {
  const s = newGame(players, o, players.length - 1, () => 0.5);
  // Repartimos de nuevo con un mazo controlado.
  const base: VState = { ...s, deck: [...top].reverse(), discard: [], round: 0, log: [] };
  return startRound(base, true);
}

describe('Mazo de Flip 7: With a Vengeance', () => {
  it('tiene 108 cartas con la composición del reglamento', () => {
    const d = buildDeck();
    expect(d).toHaveLength(108);
    const count = (f: (c: VCard) => boolean) => d.filter(f).length;
    expect(count((c) => c.kind === 'num' && c.num === 13)).toBe(13);
    expect(count((c) => c.kind === 'num' && c.num === 12)).toBe(12);
    expect(count((c) => c.kind === 'num' && c.num === 7)).toBe(7);
    expect(count((c) => c.kind === 'num' && c.num === 1)).toBe(1);
    expect(count((c) => !!c.special)).toBe(3);
    expect(count((c) => c.kind === 'mod')).toBe(6);
    expect(count((c) => c.kind === 'action')).toBe(10);
  });
});

describe('Puntuación (pág. 6)', () => {
  const b = (nums: VCard[], mods: VCard[] = [], flip7 = false) => ({ nums, mods, status: 'stayed' as const, flip7 });
  it('suma números, divide entre 2 redondeando hacia abajo y luego resta', () => {
    expect(roundScore(b([num(12), num(11), num(10), num(9), num(6)]), opts)).toBe(48);
    expect(roundScore(b([num(12), num(11), num(10), num(9), num(6)], [half()]), opts)).toBe(24);
    expect(roundScore(b([num(12), num(11), num(10), num(9), num(6)], [half(), minus(4)]), opts)).toBe(20);
    expect(roundScore(b([num(5), num(4)], [half()]), opts)).toBe(4);
  });
  it('no baja de 0 y el Flip 7 suma 15', () => {
    expect(roundScore(b([num(3)], [minus(10)]), opts)).toBe(0);
    expect(roundScore(b([1, 2, 3, 4, 5, 6, 8].map((v) => num(v)), [], true), opts)).toBe(29 + 15);
  });
  it('El Cero deja la ronda a 0 salvo con Flip 7', () => {
    expect(roundScore(b([num(0, 'zero'), num(12)]), opts)).toBe(0);
    expect(roundScore(b([num(0, 'zero'), 1, 2, 3, 4, 5, 6].map((c) => (typeof c === 'number' ? num(c) : c)), [], true), opts)).toBe(21 + 15);
  });
  it('modo brutal: puede ser negativa', () => {
    expect(roundScore(b([num(3)], [minus(10)]), { target: 200, brutal: true })).toBe(-7);
  });
});

describe('Turno: levantar, plantarse y pasarse', () => {
  it('reparte una carta a cada jugador desde la izquierda del repartidor y empieza por ahí', () => {
    const s = rigged(['A', 'B', 'C'], [num(5), num(6), num(8)]);
    // Repartidor = C (último), así que reparte A, B, C.
    expect(s.boards.A.nums[0].num).toBe(5);
    expect(s.boards.B.nums[0].num).toBe(6);
    expect(s.boards.C.nums[0].num).toBe(8);
    expect(currentPlayer(s)).toBe('A');
  });
  it('un número repetido hace pasarse; plantarse conserva las cartas', () => {
    let s = rigged(['A', 'B'], [num(5), num(6), num(5), num(9)]);
    s = hit(s); // A levanta otro 5
    expect(s.boards.A.status).toBe('busted');
    expect(currentPlayer(s)).toBe('B');
    s = stay(s);
    expect(s.roundOver).toBe(true);
    expect(s.lastRound).toEqual({ A: 0, B: 6 });
  });
  it('con El Cero no te puedes plantar', () => {
    let s = rigged(['A', 'B'], [num(0, 'zero'), num(6), num(9)]);
    const before = s;
    s = stay(s);
    expect(s).toBe(before);
    s = hit(s);
    expect(s.boards.A.nums).toHaveLength(2);
  });
  it('13 de la Suerte: permite un segundo 13; el tercero hace pasarse', () => {
    let s = rigged(['A', 'B'], [num(13, 'lucky13'), num(2), num(13), num(3), num(13)]);
    s = hit(s); // A: segundo 13
    expect(s.boards.A.status).toBe('active');
    expect(flip7Count(s.boards.A)).toBe(2);
    s = hit(s); // B: 3
    s = hit(s); // A: tercer 13
    expect(s.boards.A.status).toBe('busted');
  });
  it('Siete Desafortunado: descarta números y modificadores y no te hace pasarte', () => {
    let s = rigged(['A', 'B'], [num(7), num(2), num(7, 'unlucky7')]);
    s = hit(s);
    expect(s.boards.A.status).toBe('active');
    expect(s.boards.A.nums.map((c) => c.special)).toEqual(['unlucky7']);
  });
  it('Flip 7 termina la ronda al momento', () => {
    let s = rigged(['A', 'B'], [num(1), num(9), num(2), num(9), num(3), num(4), num(5), num(6), num(8)]);
    // B se pasa con el segundo 9; A sigue levantando sola.
    for (let i = 0; i < 8 && !s.roundOver; i++) s = hit(s);
    expect(s.boards.A.flip7).toBe(true);
    expect(s.roundOver).toBe(true);
    expect(s.lastRound!.A).toBe(1 + 2 + 3 + 4 + 5 + 6 + 8 + 15);
  });
});

describe('Modificadores y acciones', () => {
  it('un modificador se pone a quien elija quien lo levanta', () => {
    let s = rigged(['A', 'B'], [num(5), num(6), minus(4)]);
    s = hit(s);
    expect(s.pending?.t).toBe('target');
    s = chooseTarget(s, 'B');
    expect(s.boards.B.mods).toHaveLength(1);
    expect(currentPlayer(s)).toBe('B');
  });
  it('si eres el único que no se ha pasado te quedas el modificador', () => {
    let s = rigged(['A', 'B'], [num(5), num(6), num(5), minus(4)]);
    s = hit(s); // A se pasa
    s = hit(s); // B levanta −4 y es el único vivo
    expect(s.pending).toBeNull();
    expect(s.boards.B.mods).toHaveLength(1);
  });
  it('¡Solo una más!: el objetivo recibe la siguiente carta y se planta', () => {
    let s = rigged(['A', 'B'], [num(5), num(6), act('jom'), num(9)]);
    s = hit(s);
    s = chooseTarget(s, 'B');
    expect(s.boards.B.nums.map((c) => c.num)).toEqual([6, 9]);
    expect(s.boards.B.status).toBe('stayed');
  });
  it('¡Levanta cuatro!: cuatro cartas, acciones al final y se para al pasarse', () => {
    let s = rigged(['A', 'B'], [num(5), num(6), act('flip4'), num(1), minus(2), num(3), num(4)]);
    s = hit(s);
    s = chooseTarget(s, 'B');
    expect(s.boards.B.nums.map((c) => c.num)).toEqual([6, 1, 3, 4]);
    expect(s.pending?.t).toBe('target'); // el −2 se resuelve después de las 4
    expect(s.pending?.chooser).toBe('B');
    let t = rigged(['A', 'B'], [num(5), num(6), act('flip4'), num(6), minus(2)]);
    t = hit(t);
    t = chooseTarget(t, 'B');
    expect(t.boards.B.status).toBe('busted');
    expect(t.pending).toBeNull();
  });
  it('Robo y Descarte', () => {
    let s = rigged(['A', 'B'], [num(5), num(12), act('steal')]);
    s = hit(s);
    expect(s.pending?.t).toBe('steal');
    const uid = s.boards.B.nums[0].uid;
    s = chooseCard(s, 'B', uid);
    expect(s.boards.A.nums.map((c) => c.num)).toEqual([5, 12]);
    expect(s.boards.B.nums).toHaveLength(0);
    let d = rigged(['A', 'B'], [num(5), num(12), act('discard')]);
    d = hit(d);
    d = chooseCard(d, 'B', d.boards.B.nums[0].uid);
    expect(d.boards.B.nums).toHaveLength(0);
  });
  it('Intercambio de dos cartas de jugadores distintos', () => {
    let s = rigged(['A', 'B'], [num(5), num(12), act('swap')]);
    s = hit(s);
    s = chooseCard(s, 'A', s.boards.A.nums[0].uid);
    s = chooseCard(s, 'B', s.boards.B.nums[0].uid);
    expect(s.boards.A.nums[0].num).toBe(12);
    expect(s.boards.B.nums[0].num).toBe(5);
  });
  it('acción sin cartas a las que apuntar se descarta', () => {
    const s = rigged(['A', 'B'], [act('steal'), num(4)]);
    expect(s.pending).toBeNull();
    expect(s.boards.A.nums).toHaveLength(0);
  });
});

describe('Fin de partida y modo brutal', () => {
  it('gana quien más tenga cuando alguien llega a la meta', () => {
    let s = rigged(['A', 'B'], [num(12), num(11)], { target: 10, brutal: false });
    s = stay(s);
    s = stay(s);
    expect(s.gameOver).toBe(true);
    expect(winners(s)).toEqual(['A']);
  });
  it('brutal: tras un Flip 7 puedes restar 15 a otro', () => {
    const cards = [num(1), num(9), num(2), num(9), num(3), num(4), num(5), num(6), num(8)];
    let s = rigged(['A', 'B'], cards, { target: 200, brutal: true });
    for (let i = 0; i < 8 && !s.pending && !s.roundOver; i++) s = hit(s);
    expect(s.pending?.t).toBe('brutalFlip7');
    s = chooseBrutalFlip7(s, { minusTo: 'B' });
    expect(s.lastRound!.A).toBe(29);
    expect(s.lastRound!.B).toBe(-15);
  });
});

describe('CPU', () => {
  it('juega partidas completas sin bloquearse', () => {
    for (let g = 0; g < 30; g++) {
      let s = newGame(['A', 'B', 'C', 'D'], { target: 200, brutal: g % 2 === 1 });
      let steps = 0;
      while (!s.gameOver && steps++ < 20000) {
        if (s.roundOver) s = startRound(s);
        else if (s.pending) s = cpuDecide(s);
        else if (isIdle(s)) s = cpuWantsHit(s, currentPlayer(s)) ? hit(s) : stay(s);
        else throw new Error('estado atascado');
      }
      expect(s.gameOver).toBe(true);
      const all = [...s.deck, ...s.discard, ...Object.values(s.boards).flatMap((b) => [...b.nums, ...b.mods])];
      expect(new Set(all.map((c) => c.uid)).size).toBe(108);
    }
  });
});
