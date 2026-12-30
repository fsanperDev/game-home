/**
 * MONOPOLY Super Mario Galaxy La Película — motor de reglas (sin interfaz).
 *
 * Sigue el reglamento del juego (Hasbro, ref. G2638):
 *  - 2 a 6 jugadores, 30 monedas cada uno (5 de 1 y 5 de 5). Bowsy empieza en Parking gratuito.
 *  - En tu turno: dado NEGRO para Bowsy (si pasa o cae donde hay jugadores, se para y combate),
 *    dado ROJO para tu peón. Por SALIDA: 4 monedas y un Destello.
 *  - Un solo tipo de propiedad (los lugares, en grupos de color). Grupo completo = alquiler doble.
 *  - Fin: cuando se han cogido todos los Destellos o solo queda un jugador con monedas.
 *
 * Los datos del tablero (casillas, precios, alquileres, Destellos y cartas) llegan aparte
 * (`GalaxyBoard`): no forman parte del código.
 */

// ---------------------------------------------------------------------------
// Datos del tablero
// ---------------------------------------------------------------------------

export type SquareDef =
  | { t: 'go' }
  | { t: 'jail' }
  | { t: 'parking' }
  | { t: 'gotojail' }
  | { t: 'lugar'; name: string; color: string; price: number; rent: number }
  | { t: 'ring'; name?: string }
  | { t: 'suerte' }
  | { t: 'furia' }
  | { t: 'casino' }
  | { t: 'megatripode' };

export type CardEffect =
  | { t: 'collect'; amount: number }
  | { t: 'pay'; amount: number }
  | { t: 'collectFromEach'; amount: number }
  | { t: 'payEach'; amount: number }
  | { t: 'moveTo'; square: number }
  | { t: 'moveBy'; n: number }
  | { t: 'moveToNext'; kind: SquareDef['t'] }
  | { t: 'jail' }
  | { t: 'jailFree' }
  | { t: 'destello' }
  | { t: 'bowsyMoveBy'; n: number }
  | { t: 'bowsyMoveTo'; square: number }
  | { t: 'bowsyRoll' }
  /** Efecto que la app no sabe aplicar sola: se muestra el texto y los jugadores lo resuelven a mano. */
  | { t: 'manual' };

export interface CardDef {
  text: string;
  effects: CardEffect[];
}

export interface GalaxyBoard {
  version: 1;
  squares: SquareDef[];
  /** Valores de los 10 Destellos. */
  destellos: number[];
  suerte: CardDef[];
  furia: CardDef[];
}

export function boardProblems(b: unknown): string | null {
  const x = b as GalaxyBoard;
  if (!x || x.version !== 1 || !Array.isArray(x.squares)) return 'El fichero no es un tablero de Game Home.';
  if (x.squares.length < 8 || x.squares.length % 4) return 'El tablero debe tener un número de casillas múltiplo de 4.';
  for (const t of ['go', 'jail', 'parking', 'gotojail'] as const) {
    if (x.squares.filter((s) => s.t === t).length !== 1) return `Falta (o sobra) la casilla «${t}».`;
  }
  if (x.squares[0].t !== 'go') return 'La primera casilla debe ser la SALIDA.';
  for (const s of x.squares) {
    if (s.t === 'lugar' && (!s.name || !(s.price > 0) || !(s.rent >= 0) || !s.color)) return 'Hay un lugar sin nombre, precio, alquiler o color.';
  }
  if (!Array.isArray(x.destellos) || !x.destellos.length) return 'Faltan los valores de los Destellos.';
  if (!Array.isArray(x.suerte) || !Array.isArray(x.furia)) return 'Faltan las cartas.';
  return null;
}

// ---------------------------------------------------------------------------
// Estado
// ---------------------------------------------------------------------------

export interface GPlayer {
  id: string;
  pos: number;
  coins: number;
  inJail: boolean;
  jailTries: number;
  jailCards: number;
  destellos: number[];
  bankrupt: boolean;
}

export type GPhase =
  /** Inicio de turno (en la cárcel se elige cómo salir). */
  | { t: 'start' }
  | { t: 'chooseFighter'; options: string[] }
  | { t: 'fight'; fighter: string }
  | { t: 'fightResult'; fighter: string; red: number; black: number; bowsyWon: boolean }
  | { t: 'red' }
  | { t: 'buy'; square: number }
  | { t: 'auction'; square: number; high: number; bidder: string | null; passed: string[] }
  | { t: 'ring'; options: number[] }
  | { t: 'card'; deck: 'suerte' | 'furia'; card: number }
  | { t: 'debt'; debtor: string; creditor: string | null; amount: number; resume: GPhase }
  | { t: 'end' }
  | { t: 'over' };

export interface GState {
  board: GalaxyBoard;
  players: GPlayer[];
  owners: Record<number, string>;
  turn: number;
  phase: GPhase;
  bowsy: { pos: number; paused: boolean; keeper: string | null };
  suerte: number[];
  furia: number[];
  pool: number[];
  /** Alquiler que el dueño puede pedir hasta que el siguiente jugador tire los dados. */
  rent: { payer: string; owner: string; amount: number } | null;
  dice: { red?: number; black?: number };
  /** El turno acaba después de resolver la casilla. */
  endAfter: boolean;
  log: string[];
}

const clone = (s: GState): GState => JSON.parse(JSON.stringify(s)) as GState;
const nm = (pid: string, names?: Record<string, string>) => names?.[pid] ?? pid;
const log = (s: GState, m: string) => (s.log = [...s.log.slice(-49), m]);

function shuffle<T>(arr: T[], rnd = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const START_COINS = 30;
export const GO_COINS = 4;
export const BOWSY_WIN_COINS = 2;
export const JAIL_FEE = 1;

export const current = (s: GState) => s.players[s.turn];
export const player = (s: GState, id: string) => s.players.find((p) => p.id === id)!;
export const squareIndex = (s: GState, t: SquareDef['t']) => s.board.squares.findIndex((q) => q.t === t);
export const alive = (s: GState) => s.players.filter((p) => !p.bankrupt);

export function newGame(board: GalaxyBoard, ids: string[], starter = 0, rnd = Math.random, names?: Record<string, string>): GState {
  const s: GState = {
    board,
    players: ids.map((id) => ({ id, pos: 0, coins: START_COINS, inJail: false, jailTries: 0, jailCards: 0, destellos: [], bankrupt: false })),
    owners: {},
    turn: starter,
    phase: { t: 'start' },
    bowsy: { pos: Math.max(0, board.squares.findIndex((q) => q.t === 'parking')), paused: false, keeper: null },
    suerte: shuffle(board.suerte.map((_, i) => i), rnd),
    furia: shuffle(board.furia.map((_, i) => i), rnd),
    pool: shuffle([...board.destellos], rnd),
    rent: null,
    dice: {},
    endAfter: false,
    log: [],
  };
  log(s, `🌌 Empieza ${nm(ids[starter], names)}.`);
  return s;
}

// ---------------------------------------------------------------------------
// Utilidades de reglas
// ---------------------------------------------------------------------------

export function groupOf(s: GState, sq: number): number[] {
  const q = s.board.squares[sq];
  if (q.t !== 'lugar') return [];
  return s.board.squares.map((x, i) => (x.t === 'lugar' && x.color === q.color ? i : -1)).filter((i) => i >= 0);
}

/** Alquiler de un lugar: el de su carta, doble si el dueño tiene todo el grupo de color. */
export function rentOf(s: GState, sq: number): number {
  const q = s.board.squares[sq];
  if (q.t !== 'lugar') return 0;
  const owner = s.owners[sq];
  if (!owner) return 0;
  const full = groupOf(s, sq).every((i) => s.owners[i] === owner);
  return full ? q.rent * 2 : q.rent;
}

export function finalScore(s: GState, pid: string): { coins: number; destellos: number; rents: number; total: number } {
  const p = player(s, pid);
  const destellos = p.destellos.reduce((a, b) => a + b, 0);
  const rents = Object.entries(s.owners)
    .filter(([, o]) => o === pid)
    .reduce((a, [sq]) => a + rentOf(s, Number(sq)), 0);
  return { coins: p.coins, destellos, rents, total: p.coins + destellos + rents };
}

export function winners(s: GState): string[] {
  const list = alive(s);
  const best = Math.max(...list.map((p) => finalScore(s, p.id).total));
  return list.filter((p) => finalScore(s, p.id).total === best).map((p) => p.id);
}

/** Destino de los dados: casillas entre este anillo y el siguiente (sin incluir los anillos). */
export function ringOptions(s: GState, from: number): number[] {
  const n = s.board.squares.length;
  const out: number[] = [];
  for (let k = 1; k < n; k++) {
    const i = (from + k) % n;
    if (s.board.squares[i].t === 'ring') break;
    out.push(i);
  }
  return out;
}

function checkOver(s: GState, names?: Record<string, string>) {
  if (s.phase.t === 'over') return true;
  if (!s.pool.length || alive(s).length <= 1) {
    s.phase = { t: 'over' };
    s.rent = null;
    log(s, s.pool.length ? '🏁 Solo queda un jugador con monedas: fin de la partida.' : '🏁 Se han cogido todos los Destellos: fin de la partida.');
    void names;
    return true;
  }
  return false;
}

function passGo(s: GState, p: GPlayer, names?: Record<string, string>) {
  p.coins += GO_COINS;
  const d = s.pool.pop();
  if (d !== undefined) p.destellos.push(d);
  log(s, `⭐ ${nm(p.id, names)} pasa por la SALIDA: +${GO_COINS} monedas${d !== undefined ? ' y un Destello' : ''}.`);
}

/** Mueve el peón `steps` casillas hacia delante (cobrando SALIDA) y resuelve la casilla. */
function movePawn(s: GState, p: GPlayer, steps: number, names?: Record<string, string>) {
  const n = s.board.squares.length;
  for (let k = 0; k < steps; k++) {
    p.pos = (p.pos + 1) % n;
    if (p.pos === 0) passGo(s, p, names);
  }
  land(s, p, names);
}

function moveTo(s: GState, p: GPlayer, target: number, names?: Record<string, string>) {
  const n = s.board.squares.length;
  movePawn(s, p, (target - p.pos + n) % n, names);
}

function sendToJail(s: GState, p: GPlayer, names?: Record<string, string>) {
  p.pos = squareIndex(s, 'jail');
  p.inJail = true;
  p.jailTries = 0;
  log(s, `🚔 ${nm(p.id, names)} va a la cárcel.`);
}

/** Cobra `amount` a `pid`. Si no le llega, abre la fase de deudas. */
function charge(s: GState, pid: string, creditor: string | null, amount: number, resume: GPhase, names?: Record<string, string>) {
  const p = player(s, pid);
  if (amount <= 0) return;
  if (p.coins >= amount) {
    p.coins -= amount;
    if (creditor) player(s, creditor).coins += amount;
    return;
  }
  s.phase = { t: 'debt', debtor: pid, creditor, amount, resume };
  log(s, `💸 ${nm(pid, names)} debe ${amount} monedas y no le llegan.`);
}

function land(s: GState, p: GPlayer, names?: Record<string, string>) {
  const sq = s.board.squares[p.pos];
  const who = nm(p.id, names);
  switch (sq.t) {
    case 'lugar': {
      const owner = s.owners[p.pos];
      if (!owner) {
        s.phase = p.coins >= sq.price ? { t: 'buy', square: p.pos } : { t: 'auction', square: p.pos, high: 0, bidder: null, passed: [] };
        if (s.phase.t === 'auction') log(s, `🔨 ${who} no puede comprar ${sq.name}: se subasta.`);
        return;
      }
      if (owner !== p.id) {
        s.rent = { payer: p.id, owner, amount: rentOf(s, p.pos) };
        log(s, `🏠 ${who} cae en ${sq.name} (de ${nm(owner, names)}): alquiler ${s.rent.amount}.`);
      }
      return;
    }
    case 'ring':
      s.phase = { t: 'ring', options: ringOptions(s, p.pos) };
      return;
    case 'suerte':
    case 'furia': {
      const deck = s[sq.t];
      const card = deck.shift();
      if (card === undefined) return;
      s.phase = { t: 'card', deck: sq.t, card };
      log(s, `🃏 ${who}: ${s.board[sq.t][card].text}`);
      return;
    }
    case 'casino': {
      const r = rollDie();
      p.coins += r;
      log(s, `🎰 Casino de Wart: ${who} saca un ${r} y cobra ${r}.`);
      return;
    }
    case 'megatripode': {
      const r = rollDie();
      log(s, `🤖 Megatrípode: ${who} saca un ${r} y paga ${r}.`);
      charge(s, p.id, null, r, { t: 'end' }, names);
      return;
    }
    case 'gotojail':
      sendToJail(s, p, names);
      s.endAfter = true;
      return;
    default:
      return;
  }
}

let rollDie = () => 1 + Math.floor(Math.random() * 6);
/** Para pruebas: dados predecibles. */
export function setDice(fn: () => number) {
  rollDie = fn;
}
export const roll = () => rollDie();

// ---------------------------------------------------------------------------
// Bowsy
// ---------------------------------------------------------------------------

/** Jugadores con los que Bowsy combatiría en una casilla (los de la cárcel nunca). */
function fightersAt(s: GState, sq: number): string[] {
  if (s.board.squares[sq].t === 'parking') return [];
  return alive(s)
    .filter((p) => p.pos === sq && !p.inJail)
    .map((p) => p.id);
}

/** Mueve a Bowsy `steps` casillas; se detiene en la primera casilla con jugadores. */
function moveBowsy(s: GState, steps: number, names?: Record<string, string>) {
  const n = s.board.squares.length;
  for (let k = 0; k < steps; k++) {
    s.bowsy.pos = (s.bowsy.pos + 1) % n;
    const f = fightersAt(s, s.bowsy.pos);
    if (f.length) {
      s.bowsy.keeper = current(s).id;
      log(s, `👑 ¡Bowsy se para en la casilla de ${f.map((x) => nm(x, names)).join(', ')}!`);
      s.phase = f.length > 1 ? { t: 'chooseFighter', options: f } : { t: 'fight', fighter: f[0] };
      return;
    }
  }
  s.phase = { t: 'red' };
}

// ---------------------------------------------------------------------------
// Acciones del turno
// ---------------------------------------------------------------------------

/** ¿Tira el dado negro este jugador? (no mientras Bowsy espera en la SALIDA tras ser derrotado). */
export const rollsBlack = (s: GState) => !s.bowsy.paused;

/** Paso 1–2: tirar el dado negro y avanzar a Bowsy. */
export function rollBlack(state: GState, black: number, names?: Record<string, string>): GState {
  if (state.phase.t !== 'start' || current(state).inJail || !rollsBlack(state)) return state;
  const s = clone(state);
  s.rent = null;
  s.dice = { black };
  log(s, `⚫ ${nm(current(s).id, names)} tira el dado negro: ${black}.`);
  moveBowsy(s, black, names);
  return s;
}

/** Si no hay dado negro (Bowsy derrotado), se pasa directamente al dado rojo. */
export function skipBlack(state: GState): GState {
  if (state.phase.t !== 'start' || current(state).inJail || rollsBlack(state)) return state;
  const s = clone(state);
  s.rent = null;
  s.phase = { t: 'red' };
  return s;
}

export function chooseFighter(state: GState, fighter: string): GState {
  if (state.phase.t !== 'chooseFighter' || !state.phase.options.includes(fighter)) return state;
  const s = clone(state);
  s.phase = { t: 'fight', fighter };
  return s;
}

/** Combate: rojo ≥ negro, Bowsy derrotado; negro > rojo, Bowsy gana. */
export function fight(state: GState, red: number, black: number, names?: Record<string, string>): GState {
  if (state.phase.t !== 'fight') return state;
  const s = clone(state);
  const f = player(s, (state.phase as { fighter: string }).fighter);
  const bowsyWon = black > red;
  if (!bowsyWon) {
    f.coins += BOWSY_WIN_COINS;
    s.bowsy.pos = 0;
    s.bowsy.paused = true;
    log(s, `🎉 ${nm(f.id, names)} derrota a Bowsy (${red} contra ${black}) y cobra ${BOWSY_WIN_COINS}. Bowsy espera en la SALIDA.`);
  } else {
    sendToJail(s, f, names);
    log(s, `😈 Bowsy gana (${black} contra ${red}).`);
  }
  s.phase = { t: 'fightResult', fighter: f.id, red, black, bowsyWon };
  return s;
}

/** Tras ver el combate, sigue el turno del jugador que movió a Bowsy. */
export function afterFight(state: GState): GState {
  if (state.phase.t !== 'fightResult') return state;
  const s = clone(state);
  s.phase = current(s).inJail ? { t: 'end' } : { t: 'red' };
  return s;
}

/** Pasos 3–5: dado rojo, mover el peón y resolver la casilla. */
export function rollRed(state: GState, red: number, names?: Record<string, string>): GState {
  if (state.phase.t !== 'red') return state;
  const s = clone(state);
  const p = current(s);
  s.dice = { ...s.dice, red };
  s.phase = { t: 'end' };
  log(s, `🔴 ${nm(p.id, names)} saca un ${red}.`);
  movePawn(s, p, red, names);
  checkOver(s, names);
  return s;
}

// --- Cárcel ---

export function payJail(state: GState, names?: Record<string, string>): GState {
  const p = current(state);
  if (state.phase.t !== 'start' || !p.inJail || p.coins < JAIL_FEE) return state;
  const s = clone(state);
  const q = current(s);
  q.coins -= JAIL_FEE;
  q.inJail = false;
  log(s, `🔓 ${nm(q.id, names)} paga ${JAIL_FEE} moneda y sale de la cárcel.`);
  return s;
}

export function useJailCard(state: GState, names?: Record<string, string>): GState {
  const p = current(state);
  if (state.phase.t !== 'start' || !p.inJail || p.jailCards < 1) return state;
  const s = clone(state);
  const q = current(s);
  q.jailCards -= 1;
  q.inJail = false;
  const idx = s.board.suerte.findIndex((c) => c.effects.some((e) => e.t === 'jailFree'));
  if (idx >= 0) s.suerte.push(idx);
  log(s, `🔓 ${nm(q.id, names)} usa una carta de Quedas libre de la cárcel.`);
  return s;
}

/** Intento de dobles en la cárcel (se tiran los dos dados). */
export function jailRoll(state: GState, red: number, black: number, names?: Record<string, string>): GState {
  const p = current(state);
  if (state.phase.t !== 'start' || !p.inJail) return state;
  const s = clone(state);
  const q = current(s);
  s.rent = null;
  s.dice = { red, black };
  q.jailTries += 1;
  const doubles = red === black;
  const third = q.jailTries >= 3;
  if (doubles || third) {
    if (!doubles) {
      log(s, `${nm(q.id, names)} no saca dobles en el tercer intento: paga ${JAIL_FEE} y sale.`);
      charge(s, q.id, null, JAIL_FEE, { t: 'red' }, names);
      if (s.phase.t === 'debt') {
        q.inJail = false;
        q.jailTries = 0;
        return s;
      }
    } else log(s, `🎲 ¡Dobles! ${nm(q.id, names)} queda libre.`);
    q.inJail = false;
    q.jailTries = 0;
  } else log(s, `${nm(q.id, names)} no saca dobles (intento ${q.jailTries} de 3).`);
  // Bowsy avanza igualmente con el dado negro (si está en juego).
  const free = !q.inJail;
  if (!s.bowsy.paused) {
    moveBowsy(s, black, names);
    if (s.phase.t === 'red') s.phase = free ? { t: 'red' } : { t: 'end' };
    if (free) s.dice.red = red;
  } else s.phase = free ? { t: 'red' } : { t: 'end' };
  // Con dobles (o al pagar en el tercer intento) se avanza con el dado rojo de esta tirada.
  if (free && s.phase.t === 'red') return rollRed(s, red, names);
  return s;
}

// --- Decisiones de casilla ---

export function buy(state: GState, names?: Record<string, string>): GState {
  if (state.phase.t !== 'buy') return state;
  const s = clone(state);
  const sq = (state.phase as { square: number }).square;
  const q = s.board.squares[sq] as Extract<SquareDef, { t: 'lugar' }>;
  const p = current(s);
  p.coins -= q.price;
  s.owners[sq] = p.id;
  log(s, `🛒 ${nm(p.id, names)} compra ${q.name} por ${q.price}.`);
  s.phase = { t: 'end' };
  checkOver(s, names);
  return s;
}

export function declineBuy(state: GState, names?: Record<string, string>): GState {
  if (state.phase.t !== 'buy') return state;
  const s = clone(state);
  const sq = (state.phase as { square: number }).square;
  s.phase = { t: 'auction', square: sq, high: 0, bidder: null, passed: [] };
  log(s, `🔨 Se subasta ${(s.board.squares[sq] as { name: string }).name}.`);
  void names;
  return s;
}

/** Puja en la subasta (mínimo 1 moneda más que la puja actual). */
export function bid(state: GState, pid: string, amount: number, names?: Record<string, string>): GState {
  const ph = state.phase;
  if (ph.t !== 'auction' || amount <= ph.high || ph.passed.includes(pid)) return state;
  const p = player(state, pid);
  if (p.bankrupt || p.coins < amount) return state;
  const s = clone(state);
  s.phase = { ...ph, high: amount, bidder: pid };
  log(s, `🔨 ${nm(pid, names)} puja ${amount}.`);
  if (alive(s).filter((p) => p.id !== pid).every((p) => ph.passed.includes(p.id))) return closeAuction(s, names);
  return s;
}

export function passAuction(state: GState, pid: string, names?: Record<string, string>): GState {
  const ph = state.phase;
  if (ph.t !== 'auction' || ph.passed.includes(pid) || ph.bidder === pid) return state;
  const s = clone(state);
  const passed = [...ph.passed, pid];
  s.phase = { ...ph, passed };
  const others = alive(s).filter((p) => p.id !== ph.bidder);
  if (others.every((p) => passed.includes(p.id))) return closeAuction(s, names);
  return s;
}

function closeAuction(s: GState, names?: Record<string, string>): GState {
  const ph = s.phase as Extract<GPhase, { t: 'auction' }>;
  const q = s.board.squares[ph.square] as Extract<SquareDef, { t: 'lugar' }>;
  if (ph.bidder) {
    player(s, ph.bidder).coins -= ph.high;
    s.owners[ph.square] = ph.bidder;
    log(s, `🔨 ${nm(ph.bidder, names)} gana la subasta de ${q.name} por ${ph.high}.`);
  } else log(s, `🔨 Nadie puja por ${q.name}: se queda en la Banca.`);
  s.phase = { t: 'end' };
  checkOver(s, names);
  return s;
}

export function chooseRing(state: GState, target: number | null, names?: Record<string, string>): GState {
  if (state.phase.t !== 'ring') return state;
  if (target !== null && !state.phase.options.includes(target)) return state;
  const s = clone(state);
  s.phase = { t: 'end' };
  if (target !== null) {
    log(s, `💫 ${nm(current(s).id, names)} viaja por el anillo estelar.`);
    moveTo(s, current(s), target, names);
  }
  checkOver(s, names);
  return s;
}

/** Aplica la carta que se está mostrando. */
export function resolveCard(state: GState, names?: Record<string, string>): GState {
  if (state.phase.t !== 'card') return state;
  const s = clone(state);
  const ph = state.phase;
  const card = s.board[ph.deck][ph.card];
  const p = current(s);
  let keep = false;
  s.phase = { t: 'end' };
  for (const e of card.effects) {
    if ((s.phase as GPhase).t !== 'end') break;
    switch (e.t) {
      case 'collect':
        p.coins += e.amount;
        break;
      case 'pay':
        charge(s, p.id, null, e.amount, { t: 'end' }, names);
        break;
      case 'collectFromEach':
        for (const o of alive(s)) if (o.id !== p.id) charge(s, o.id, p.id, e.amount, { t: 'end' }, names);
        break;
      case 'payEach':
        for (const o of alive(s)) if (o.id !== p.id) charge(s, p.id, o.id, e.amount, { t: 'end' }, names);
        break;
      case 'moveTo':
        moveTo(s, p, e.square, names);
        break;
      case 'moveBy':
        movePawn(s, p, e.n, names);
        break;
      case 'moveToNext': {
        const n = s.board.squares.length;
        for (let k = 1; k <= n; k++) {
          const i = (p.pos + k) % n;
          if (s.board.squares[i].t === e.kind) {
            moveTo(s, p, i, names);
            break;
          }
        }
        break;
      }
      case 'jail':
        sendToJail(s, p, names);
        break;
      case 'jailFree':
        p.jailCards += 1;
        keep = true;
        break;
      case 'destello': {
        const d = s.pool.pop();
        if (d !== undefined) p.destellos.push(d);
        break;
      }
      case 'bowsyMoveBy':
        if (!s.bowsy.paused) moveBowsy(s, e.n, names);
        if ((s.phase as GPhase).t === 'red') s.phase = { t: 'end' };
        break;
      case 'bowsyRoll':
        if (!s.bowsy.paused) moveBowsy(s, rollDie(), names);
        if ((s.phase as GPhase).t === 'red') s.phase = { t: 'end' };
        break;
      case 'bowsyMoveTo': {
        if (s.bowsy.paused) break;
        const n = s.board.squares.length;
        moveBowsy(s, (e.square - s.bowsy.pos + n) % n, names);
        if ((s.phase as GPhase).t === 'red') s.phase = { t: 'end' };
        break;
      }
      case 'manual':
        break;
    }
  }
  if (!keep) s[ph.deck].push(ph.card);
  checkOver(s, names);
  return s;
}

/** El dueño pide el alquiler (solo hasta que el siguiente jugador tire los dados). */
export function askRent(state: GState, names?: Record<string, string>): GState {
  if (!state.rent || state.phase.t === 'over') return state;
  const s = clone(state);
  const r = s.rent!;
  s.rent = null;
  log(s, `💰 ${nm(r.owner, names)} pide el alquiler: ${nm(r.payer, names)} paga ${r.amount}.`);
  charge(s, r.payer, r.owner, r.amount, s.phase, names);
  checkOver(s, names);
  return s;
}

/** Vender un lugar a la Banca por el precio de su casilla (en cualquier momento). */
export function sellToBank(state: GState, pid: string, sq: number, names?: Record<string, string>): GState {
  if (state.owners[sq] !== pid || state.phase.t === 'over') return state;
  const s = clone(state);
  const q = s.board.squares[sq] as Extract<SquareDef, { t: 'lugar' }>;
  delete s.owners[sq];
  player(s, pid).coins += q.price;
  log(s, `🏦 ${nm(pid, names)} vende ${q.name} a la Banca por ${q.price}.`);
  return s;
}

/** Pagar la deuda pendiente (cuando ya hay monedas suficientes). */
export function payDebt(state: GState, names?: Record<string, string>): GState {
  const ph = state.phase;
  if (ph.t !== 'debt') return state;
  const d = player(state, ph.debtor);
  if (d.coins < ph.amount) return state;
  const s = clone(state);
  player(s, ph.debtor).coins -= ph.amount;
  if (ph.creditor) player(s, ph.creditor).coins += ph.amount;
  s.phase = ph.resume;
  log(s, `${nm(ph.debtor, names)} paga su deuda.`);
  return s;
}

/** Bancarrota: se queda eliminado. */
export function goBankrupt(state: GState, names?: Record<string, string>): GState {
  const ph = state.phase;
  if (ph.t !== 'debt') return state;
  const s = clone(state);
  const d = player(s, ph.debtor);
  const owned = Object.keys(s.owners).map(Number).filter((sq) => s.owners[sq] === d.id);
  if (ph.creditor) {
    const c = player(s, ph.creditor);
    c.coins += d.coins;
    for (const sq of owned) s.owners[sq] = c.id;
    c.destellos.push(...d.destellos);
    c.jailCards += d.jailCards;
  } else {
    for (const sq of owned) delete s.owners[sq];
    s.pool = shuffle([...s.pool, ...d.destellos]);
    const idx = s.board.suerte.findIndex((c) => c.effects.some((e) => e.t === 'jailFree'));
    for (let k = 0; k < d.jailCards; k++) if (idx >= 0) s.suerte.push(idx);
  }
  d.coins = 0;
  d.destellos = [];
  d.jailCards = 0;
  d.bankrupt = true;
  log(s, `☠️ ${nm(d.id, names)} queda en bancarrota y sale de la partida.`);
  if (d.id === current(s).id) {
    s.phase = { t: 'end' };
    if (!checkOver(s, names)) return endTurn(s, names);
    return s;
  }
  s.phase = ph.resume;
  checkOver(s, names);
  return s;
}

export interface TradeSide {
  coins: number;
  lugares: number[];
  jailCards: number;
}

/** Trato entre dos jugadores (ya aceptado por los dos). */
export function trade(state: GState, a: string, b: string, giveA: TradeSide, giveB: TradeSide, names?: Record<string, string>): GState {
  const pa = player(state, a);
  const pb = player(state, b);
  const ok = (p: GPlayer, g: TradeSide) => p.coins >= g.coins && p.jailCards >= g.jailCards && g.lugares.every((sq) => state.owners[sq] === p.id);
  if (a === b || !ok(pa, giveA) || !ok(pb, giveB) || state.phase.t === 'over') return state;
  const s = clone(state);
  const A = player(s, a);
  const B = player(s, b);
  A.coins += giveB.coins - giveA.coins;
  B.coins += giveA.coins - giveB.coins;
  A.jailCards += giveB.jailCards - giveA.jailCards;
  B.jailCards += giveA.jailCards - giveB.jailCards;
  for (const sq of giveA.lugares) s.owners[sq] = b;
  for (const sq of giveB.lugares) s.owners[sq] = a;
  log(s, `🤝 Trato entre ${nm(a, names)} y ${nm(b, names)}.`);
  return s;
}

/** Fin del turno: pasa al siguiente jugador (Bowsy vuelve cuando el turno llega a quien lo movió). */
export function endTurn(state: GState, names?: Record<string, string>): GState {
  if (state.phase.t !== 'end') return state;
  const s = clone(state);
  if (checkOver(s, names)) return s;
  const n = s.players.length;
  for (let k = 1; k <= n; k++) {
    const i = (s.turn + k) % n;
    if (s.players[i].bankrupt) continue;
    s.turn = i;
    break;
  }
  const keeper = s.bowsy.keeper ? player(s, s.bowsy.keeper) : null;
  if (s.bowsy.paused && (!keeper || keeper.bankrupt || keeper.id === current(s).id)) {
    s.bowsy.paused = false;
    log(s, '👑 ¡Bowsy vuelve a la partida!');
  }
  s.phase = { t: 'start' };
  s.dice = {};
  s.endAfter = false;
  return s;
}

// ---------------------------------------------------------------------------
// CPU
// ---------------------------------------------------------------------------

const lugarValue = (s: GState, pid: string, sq: number) => {
  const q = s.board.squares[sq] as Extract<SquareDef, { t: 'lugar' }>;
  const g = groupOf(s, sq);
  const completes = g.filter((i) => i !== sq).every((i) => s.owners[i] === pid);
  return q.price + (completes ? q.price : 0);
};

/** Un paso automático de la CPU (o de la parte automática del turno). Devuelve el mismo estado si no le toca. */
export function cpuStep(s: GState, isCpu: (pid: string) => boolean, names?: Record<string, string>): GState {
  const ph = s.phase;
  const me = current(s);
  // Los dueños CPU piden siempre el alquiler.
  if (s.rent && isCpu(s.rent.owner)) return askRent(s, names);
  if (ph.t === 'debt') {
    if (!isCpu(ph.debtor)) return s;
    const d = player(s, ph.debtor);
    if (d.coins >= ph.amount) return payDebt(s, names);
    const mine = Object.keys(s.owners).map(Number).filter((sq) => s.owners[sq] === d.id);
    if (!mine.length) return goBankrupt(s, names);
    mine.sort((a, b) => (s.board.squares[a] as { price: number }).price - (s.board.squares[b] as { price: number }).price);
    return sellToBank(s, d.id, mine[0], names);
  }
  if (ph.t === 'auction') {
    for (const p of alive(s)) {
      if (!isCpu(p.id) || ph.passed.includes(p.id) || ph.bidder === p.id) continue;
      const v = lugarValue(s, p.id, ph.square);
      if (ph.high + 1 <= Math.min(v, p.coins - 2)) return bid(s, p.id, ph.high + 1, names);
      return passAuction(s, p.id, names);
    }
    return s;
  }
  if (!isCpu(me.id)) return s;
  switch (ph.t) {
    case 'start':
      if (me.inJail) {
        if (me.jailCards) return useJailCard(s, names);
        if (me.coins > 6) return payJail(s, names);
        return jailRoll(s, rollDie(), rollDie(), names);
      }
      return rollsBlack(s) ? rollBlack(s, rollDie(), names) : skipBlack(s);
    case 'chooseFighter': {
      const rivals = ph.options.filter((x) => x !== me.id);
      const pick = (rivals.length ? rivals : ph.options).sort((a, b) => player(s, b).coins - player(s, a).coins)[0];
      return chooseFighter(s, pick);
    }
    case 'fight':
      return fight(s, rollDie(), rollDie(), names);
    case 'fightResult':
      return afterFight(s);
    case 'red':
      return rollRed(s, rollDie(), names);
    case 'buy': {
      const q = s.board.squares[ph.square] as Extract<SquareDef, { t: 'lugar' }>;
      return me.coins - q.price >= 3 || lugarValue(s, me.id, ph.square) > q.price ? buy(s, names) : declineBuy(s, names);
    }
    case 'ring': {
      const best = ph.options
        .filter((i) => {
          const q = s.board.squares[i];
          return (q.t === 'lugar' && !s.owners[i] && q.price <= me.coins) || q.t === 'casino';
        })
        .sort((a, b) => lugarValue(s, me.id, b) - lugarValue(s, me.id, a))[0];
      return chooseRing(s, best ?? null, names);
    }
    case 'card':
      return resolveCard(s, names);
    case 'end':
      return endTurn(s, names);
    default:
      return s;
  }
}
