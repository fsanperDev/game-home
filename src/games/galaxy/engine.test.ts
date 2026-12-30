import { describe, expect, it } from 'vitest';
import {
  afterFight,
  askRent,
  bid,
  boardProblems,
  buy,
  chooseRing,
  cpuStep,
  current,
  declineBuy,
  endTurn,
  fight,
  finalScore,
  goBankrupt,
  jailRoll,
  newGame,
  passAuction,
  payJail,
  player,
  rentOf,
  resolveCard,
  rollBlack,
  rollRed,
  sellToBank,
  setDice,
  skipBlack,
  trade,
  type GalaxyBoard,
  type GState,
  type SquareDef,
} from './engine';

/** Tablero de PRUEBA (inventado, solo para las pruebas del motor). */
const L = (name: string, color: string, price: number, rent: number): SquareDef => ({ t: 'lugar', name, color, price, rent });
const squares: SquareDef[] = [
  { t: 'go' }, L('A1', 'a', 1, 1), L('A2', 'a', 1, 1), { t: 'suerte' }, { t: 'ring' }, L('B1', 'b', 2, 1), L('B2', 'b', 2, 1), { t: 'casino' },
  { t: 'jail' }, L('C1', 'c', 2, 1), { t: 'furia' }, L('C2', 'c', 2, 1), { t: 'ring' }, L('D1', 'd', 3, 2), L('D2', 'd', 3, 2), { t: 'megatripode' },
  { t: 'parking' }, L('E1', 'e', 3, 2), { t: 'suerte' }, L('E2', 'e', 3, 2), { t: 'ring' }, L('F1', 'f', 4, 2), L('F2', 'f', 4, 2), { t: 'furia' },
  { t: 'gotojail' }, L('G1', 'g', 4, 3), L('G2', 'g', 4, 3), { t: 'suerte' }, { t: 'ring' }, L('H1', 'h', 5, 3), L('H2', 'h', 5, 3), { t: 'casino' },
];
const board: GalaxyBoard = {
  version: 1,
  squares,
  destellos: [1, 2, 3, 4, 5, 1, 2, 3, 4, 5],
  suerte: [
    { text: 'Cobra 3', effects: [{ t: 'collect', amount: 3 }] },
    { text: 'Quedas libre de la cárcel', effects: [{ t: 'jailFree' }] },
  ],
  furia: [{ text: 'Bowsy avanza 2', effects: [{ t: 'bowsyMoveBy', n: 2 }] }],
};
const fixed = (s: GState): GState => ({ ...s, suerte: [0, 1], furia: [0] });

describe('Tablero', () => {
  it('valida los datos del tablero', () => {
    expect(boardProblems(board)).toBeNull();
    expect(boardProblems({ version: 1, squares: [{ t: 'go' }] })).toMatch(/múltiplo/);
  });
});

describe('Preparación y turno', () => {
  it('30 monedas cada uno y Bowsy en Parking gratuito', () => {
    const s = newGame(board, ['A', 'B']);
    expect(s.players.every((p) => p.coins === 30 && p.pos === 0)).toBe(true);
    expect(s.bowsy.pos).toBe(16);
  });
  it('dado negro para Bowsy, rojo para el peón y comprar', () => {
    let s = newGame(board, ['A', 'B']);
    s = rollBlack(s, 2);
    expect(s.bowsy.pos).toBe(18);
    s = rollRed(s, 1);
    expect(s.phase.t).toBe('buy');
    s = buy(s);
    expect(s.owners[1]).toBe('A');
    expect(player(s, 'A').coins).toBe(29);
    s = endTurn(s);
    expect(current(s).id).toBe('B');
  });
  it('por SALIDA: 4 monedas y un Destello', () => {
    let s = newGame(board, ['A', 'B']);
    s.players[0].pos = 30;
    s = rollBlack(s, 1);
    s = rollRed(s, 3);
    expect(player(s, 'A').coins).toBe(34);
    expect(player(s, 'A').destellos).toHaveLength(1);
  });
  it('subasta si no se compra', () => {
    let s = newGame(board, ['A', 'B']);
    s = rollRed(rollBlack(s, 1), 2);
    s = declineBuy(s);
    s = bid(s, 'B', 1);
    s = bid(s, 'A', 2);
    s = passAuction(s, 'B');
    expect(s.owners[2]).toBe('A');
    expect(player(s, 'A').coins).toBe(28);
  });
  it('alquiler: solo si el dueño lo pide antes de la siguiente tirada, y doble con el grupo', () => {
    let s = newGame(board, ['A', 'B']);
    s.owners[5] = 'B';
    s.owners[6] = 'B';
    expect(rentOf(s, 5)).toBe(2);
    s = rollRed(rollBlack(s, 1), 5);
    expect(s.rent?.amount).toBe(2);
    const paid = askRent(s);
    expect(player(paid, 'A').coins).toBe(28);
    // Si no lo pide, al tirar el siguiente jugador se pierde.
    let t = endTurn(s);
    t = rollBlack(t, 1);
    expect(t.rent).toBeNull();
    expect(player(t, 'A').coins).toBe(30);
  });
});

describe('Bowsy', () => {
  it('se para en la primera casilla con jugadores y combate', () => {
    let s = newGame(board, ['A', 'B']);
    s.players[1].pos = 19;
    s = rollBlack(s, 5);
    expect(s.bowsy.pos).toBe(19);
    expect(s.phase).toEqual({ t: 'fight', fighter: 'B' });
    const won = fight(s, 4, 4);
    expect(player(won, 'B').coins).toBe(32);
    expect(won.bowsy).toMatchObject({ pos: 0, paused: true, keeper: 'A' });
    const lost = fight(s, 2, 5);
    expect(player(lost, 'B').inJail).toBe(true);
    expect(lost.bowsy.pos).toBe(19);
    expect(afterFight(lost).phase.t).toBe('red');
  });
  it('derrotado: espera en la SALIDA hasta que vuelve el turno de quien lo movió', () => {
    let s = newGame(board, ['A', 'B', 'C']);
    s.players[1].pos = 17;
    s = afterFight(fight(rollBlack(s, 1), 6, 1));
    s = endTurn(rollRed(s, 3)); // A cae en suerte? no: posición 3 = suerte → resolver
    if (s.phase.t !== 'start') s = endTurn(resolveCard(s));
    expect(current(s).id).toBe('B');
    expect(rollBlack(s, 3)).toBe(s); // B no tira el negro
    s = skipBlack(s);
    s = endTurn(chooseRing(rollRed(s, 3), null));
    s = skipBlack(s);
    s = rollRed(s, 1);
    if (s.phase.t === 'buy') s = buy(s);
    s = endTurn(s);
    expect(current(s).id).toBe('A');
    expect(s.bowsy.paused).toBe(false);
  });
  it('en Parking gratuito no se combate', () => {
    let s = newGame(board, ['A', 'B']);
    s.bowsy.pos = 15;
    s.players[1].pos = 16;
    s = rollBlack(s, 1);
    expect(s.phase.t).toBe('red');
  });
  it('nunca combate con los que están en la cárcel', () => {
    let s = newGame(board, ['A', 'B']);
    s.bowsy.pos = 7;
    s.players[1].pos = 8;
    s.players[1].inJail = true;
    s = rollBlack(s, 1);
    expect(s.phase.t).toBe('red');
  });
});

describe('Cárcel y casillas de acción', () => {
  it('pagar 1 o sacar dobles', () => {
    let s = newGame(board, ['A', 'B']);
    s.players[0].pos = 8;
    s.players[0].inJail = true;
    const paid = payJail(s);
    expect(player(paid, 'A')).toMatchObject({ inJail: false, coins: 29 });
    const dbl = jailRoll(s, 3, 3);
    expect(player(dbl, 'A').inJail).toBe(false);
    expect(player(dbl, 'A').pos).toBe(11);
    const fail = jailRoll(s, 2, 3);
    expect(player(fail, 'A').inJail).toBe(true);
    expect(fail.bowsy.pos).toBe(19);
    expect(fail.phase.t).toBe('end');
  });
  it('tercer intento sin dobles: paga 1 y avanza', () => {
    let s = newGame(board, ['A', 'B']);
    s.players[0].pos = 8;
    s.players[0].inJail = true;
    s.players[0].jailTries = 2;
    s = jailRoll(s, 1, 2);
    expect(player(s, 'A')).toMatchObject({ inJail: false, pos: 9, coins: 29 });
  });
  it('anillo estelar: avanzar hasta antes del siguiente anillo o quedarse', () => {
    let s = newGame(board, ['A', 'B']);
    s = rollRed(rollBlack(s, 1), 4);
    expect(s.phase).toEqual({ t: 'ring', options: [5, 6, 7, 8, 9, 10, 11] });
    s = chooseRing(s, 7);
    expect(player(s, 'A').pos).toBe(7);
  });
  it('cartas: se resuelven y vuelven abajo; la de la cárcel se guarda', () => {
    let s = fixed(newGame(board, ['A', 'B']));
    s = rollRed(rollBlack(s, 1), 3);
    s = resolveCard(s);
    expect(player(s, 'A').coins).toBe(33);
    expect(s.suerte).toEqual([1, 0]);
  });
});

describe('Deudas y fin', () => {
  it('vender a la Banca, bancarrota y entregar al acreedor', () => {
    let s = newGame(board, ['A', 'B', 'C']);
    s.owners[29] = 'A';
    s = sellToBank(s, 'A', 29);
    expect(player(s, 'A').coins).toBe(35);
    s.players[0].coins = 0;
    s.owners[1] = 'A';
    s.players[0].destellos = [3];
    s.phase = { t: 'debt', debtor: 'A', creditor: 'B', amount: 5, resume: { t: 'end' } };
    s = goBankrupt(s);
    expect(player(s, 'A').bankrupt).toBe(true);
    expect(s.owners[1]).toBe('B');
    expect(player(s, 'B').destellos).toEqual([3]);
  });
  it('puntuación final: monedas + Destellos + alquiler de cada lugar', () => {
    const s = newGame(board, ['A', 'B']);
    s.owners[1] = 'A';
    s.owners[2] = 'A';
    s.owners[5] = 'A';
    s.players[0].destellos = [3, 4];
    s.players[0].coins = 4;
    expect(finalScore(s, 'A').total).toBe(4 + 7 + 2 + 2 + 1);
  });
  it('tratos entre jugadores', () => {
    let s = newGame(board, ['A', 'B']);
    s.owners[1] = 'A';
    s = trade(s, 'A', 'B', { coins: 0, lugares: [1], jailCards: 0 }, { coins: 5, lugares: [], jailCards: 0 });
    expect(s.owners[1]).toBe('B');
    expect(player(s, 'A').coins).toBe(35);
  });
  it('la CPU juega partidas completas', () => {
    let i = 0;
    for (let g = 0; g < 60; g++) {
      setDice(() => 1 + Math.floor(Math.random() * 6));
      let s = newGame(board, ['A', 'B', 'C', 'D'].slice(0, 2 + (g % 3)));
      let steps = 0;
      while (s.phase.t !== 'over' && steps++ < 20000) {
        const prev = s;
        s = cpuStep(s, () => true);
        if (s === prev) throw new Error(`atascado en ${s.phase.t}`);
      }
      expect(s.phase.t).toBe('over');
      i++;
    }
    expect(i).toBe(60);
  });
});
