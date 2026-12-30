/**
 * Jungo — motor de reglas (sin interfaz). Reglamento oficial (Happy Camper / Cocktail Games, 2025):
 *  - 72 cartas: números 1–8 (8 de cada) y dobles 1/2, 3/4, 5/6, 7/8 (2 de cada).
 *  - 2–3 jugadores: 10 cartas cada uno; 4–5 jugadores: 8. El orden de la mano NO se puede cambiar.
 *  - En tu turno: si las cartas de la mesa son tuyas (nadie las superó), descártalas. Después:
 *    A) juega una o varias cartas del mismo número, juntas en tu mano y más fuertes que la combinación
 *       de la mesa (mismo número de cartas y valor mayor, o MÁS cartas); la combinación superada se mete
 *       entera en tu mano (donde quieras) o se descarta; o
 *    B) ve al Jungo: roba 1 carta y métela en tu mano, descártala o canta «¡JUNGO!» y juégala
 *       (sola o con cartas juntas de tu mano del mismo número) si es más fuerte.
 *  - Gana la ronda quien se queda sin cartas. La partida: quien gane antes 2 rondas.
 */

export interface JCard {
  uid: string;
  /** Valores posibles: un número o los dos de una carta doble. */
  vals: number[];
  slot: string;
}

export interface JCombo {
  cards: JCard[];
  value: number;
  by: string;
}

export type JPending =
  /** Colocar en la mano la combinación superada (o descartarla). */
  | { t: 'beaten'; pid: string; cards: JCard[]; placed: number }
  /** Carta robada del Jungo pendiente de decidir. */
  | { t: 'drawn'; pid: string; card: JCard };

export interface JState {
  order: string[];
  hands: Record<string, JCard[]>;
  deck: JCard[];
  discard: JCard[];
  table: JCombo | null;
  turn: number;
  pending: JPending | null;
  roundWinner: string | null;
  wins: Record<string, number>;
  winsNeeded: number;
  round: number;
  starter: number;
  log: string[];
}

function shuffle<T>(arr: T[], rnd = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const DOUBLES: [number, number][] = [
  [1, 2],
  [3, 4],
  [5, 6],
  [7, 8],
];

export function buildDeck(rnd = Math.random): JCard[] {
  const d: JCard[] = [];
  let n = 0;
  for (let v = 1; v <= 8; v++) for (let i = 0; i < 8; i++) d.push({ uid: `j${++n}`, vals: [v], slot: `num-${v}` });
  for (const [a, b] of DOUBLES) for (let i = 0; i < 2; i++) d.push({ uid: `j${++n}`, vals: [a, b], slot: `dbl-${a}-${b}` });
  return shuffle(d, rnd);
}

export const cardsPerPlayer = (players: number) => (players <= 3 ? 10 : 8);
export const cardLabel = (c: JCard) => c.vals.join('/');

const clone = (s: JState): JState => JSON.parse(JSON.stringify(s)) as JState;
const log = (s: JState, m: string) => (s.log = [...s.log.slice(-39), m]);
const nm = (pid: string, names?: Record<string, string>) => names?.[pid] ?? pid;

/** Valores comunes a todas las cartas (vacío si no pueden ser del mismo número). */
export function commonValues(cards: JCard[]): number[] {
  if (!cards.length) return [];
  return cards[0].vals.filter((v) => cards.every((c) => c.vals.includes(v)));
}

/** ¿Es `count` cartas de valor `value` más fuerte que la mesa? */
export function beats(table: JCombo | null, count: number, value: number): boolean {
  if (!table) return count >= 1;
  const tc = table.cards.length;
  return count > tc || (count === tc && value > table.value);
}

export function newGame(order: string[], starter = 0, winsNeeded = 2, rnd = Math.random, names?: Record<string, string>): JState {
  const s: JState = {
    order,
    hands: {},
    deck: [],
    discard: [],
    table: null,
    turn: starter,
    pending: null,
    roundWinner: null,
    wins: Object.fromEntries(order.map((p) => [p, 0])),
    winsNeeded,
    round: 0,
    starter,
    log: [],
  };
  return dealRound(s, starter, rnd, names);
}

export function dealRound(state: JState, starter: number, rnd = Math.random, names?: Record<string, string>): JState {
  const s = clone(state);
  const deck = buildDeck(rnd);
  const per = cardsPerPlayer(s.order.length);
  s.hands = {};
  for (const p of s.order) s.hands[p] = deck.splice(deck.length - per, per);
  s.deck = deck;
  s.discard = [];
  s.table = null;
  s.pending = null;
  s.roundWinner = null;
  s.round += 1;
  s.starter = starter;
  s.turn = starter;
  log(s, `🃏 Ronda ${s.round}: empieza ${nm(s.order[starter], names)}.`);
  return beginTurn(s, names);
}

export const currentPlayer = (s: JState) => s.order[s.turn];

/** Paso 1 del turno: si la combinación de la mesa es tuya, se descarta. */
function beginTurn(s: JState, names?: Record<string, string>): JState {
  const pid = currentPlayer(s);
  if (s.table && s.table.by === pid) {
    s.discard.push(...s.table.cards);
    s.table = null;
    log(s, `Nadie superó a ${nm(pid, names)}: descarta su combinación y empieza otra.`);
  }
  return s;
}

function nextTurn(s: JState, names?: Record<string, string>): JState {
  s.turn = (s.turn + 1) % s.order.length;
  return beginTurn(s, names);
}

function winRound(s: JState, pid: string, names?: Record<string, string>) {
  s.roundWinner = pid;
  s.pending = null;
  s.wins[pid] = (s.wins[pid] ?? 0) + 1;
  log(s, `🏆 ${nm(pid, names)} se queda sin cartas y gana la ronda.`);
}

export const gameWinner = (s: JState) => s.order.find((p) => s.wins[p] >= s.winsNeeded) ?? null;

/** Pone una combinación en la mesa. Devuelve el estado tras comprobar victoria y combinación superada. */
function putOnTable(s: JState, pid: string, cards: JCard[], value: number, names?: Record<string, string>): JState {
  const beaten = s.table?.cards ?? [];
  s.table = { cards, value, by: pid };
  log(s, `${nm(pid, names)} juega ${cards.length} × ${value}.`);
  if (!s.hands[pid].length) {
    s.discard.push(...beaten);
    winRound(s, pid, names);
    return s;
  }
  if (beaten.length) {
    s.pending = { t: 'beaten', pid, cards: beaten, placed: 0 };
    return s;
  }
  return nextTurn(s, names);
}

/** A) Jugar las cartas de la mano entre `from` y `to` (incluidas) con el valor `value`. */
export function play(state: JState, from: number, to: number, value: number, names?: Record<string, string>): JState {
  if (state.pending || state.roundWinner) return state;
  const pid = currentPlayer(state);
  const hand = state.hands[pid];
  if (from < 0 || to >= hand.length || from > to) return state;
  const cards = hand.slice(from, to + 1);
  if (!commonValues(cards).includes(value) || !beats(state.table, cards.length, value)) return state;
  const s = clone(state);
  s.hands[pid].splice(from, to - from + 1);
  return putOnTable(s, pid, cards, value, names);
}

/** B) Ir al Jungo: robar la carta superior. */
export function drawJungo(state: JState, names?: Record<string, string>): JState {
  if (state.pending || state.roundWinner) return state;
  const s = clone(state);
  if (!s.deck.length) {
    if (!s.discard.length) return state;
    s.deck = shuffle(s.discard);
    s.discard = [];
    log(s, '🔀 El Jungo se ha acabado: se barajan los descartes.');
  }
  const card = s.deck.pop()!;
  const pid = currentPlayer(s);
  s.pending = { t: 'drawn', pid, card };
  log(s, `${nm(pid, names)} va al Jungo.`);
  return s;
}

/** Carta robada: meterla en la mano en la posición `at` (0 = a la izquierda del todo). */
export function keepDrawn(state: JState, at: number, names?: Record<string, string>): JState {
  const p = state.pending;
  if (!p || p.t !== 'drawn') return state;
  const s = clone(state);
  const hand = s.hands[p.pid];
  hand.splice(Math.max(0, Math.min(at, hand.length)), 0, p.card);
  s.pending = null;
  log(s, `${nm(p.pid, names)} se queda la carta robada.`);
  return nextTurn(s, names);
}

export function discardDrawn(state: JState, names?: Record<string, string>): JState {
  const p = state.pending;
  if (!p || p.t !== 'drawn') return state;
  const s = clone(state);
  s.discard.push(p.card);
  s.pending = null;
  log(s, `${nm(p.pid, names)} descarta la carta robada.`);
  return nextTurn(s, names);
}

/**
 * ¡JUNGO!: jugar la carta robada, sola (from = -1) o con las cartas de la mano entre `from` y `to`
 * (juntas y del mismo número), si la combinación es más fuerte que la de la mesa.
 */
export function callJungo(state: JState, from: number, to: number, value: number, names?: Record<string, string>): JState {
  const p = state.pending;
  if (!p || p.t !== 'drawn') return state;
  const hand = state.hands[p.pid];
  const extra = from < 0 ? [] : hand.slice(from, to + 1);
  if (from >= 0 && (to >= hand.length || from > to)) return state;
  const cards = [p.card, ...extra];
  if (!commonValues(cards).includes(value) || !beats(state.table, cards.length, value)) return state;
  const s = clone(state);
  if (from >= 0) s.hands[p.pid].splice(from, to - from + 1);
  s.pending = null;
  log(s, `🐒 ¡JUNGO! de ${nm(p.pid, names)}.`);
  return putOnTable(s, p.pid, cards, value, names);
}

/** Combinación superada: meter la siguiente carta en la posición `at` de la mano. */
export function placeBeaten(state: JState, at: number, names?: Record<string, string>): JState {
  const p = state.pending;
  if (!p || p.t !== 'beaten') return state;
  const s = clone(state);
  const pend = s.pending as Extract<JPending, { t: 'beaten' }>;
  const card = pend.cards[pend.placed];
  const hand = s.hands[p.pid];
  hand.splice(Math.max(0, Math.min(at, hand.length)), 0, card);
  pend.placed += 1;
  if (pend.placed >= pend.cards.length) {
    s.pending = null;
    log(s, `${nm(p.pid, names)} mete en su mano la combinación superada.`);
    return nextTurn(s, names);
  }
  return s;
}

export function discardBeaten(state: JState, names?: Record<string, string>): JState {
  const p = state.pending;
  if (!p || p.t !== 'beaten' || p.placed > 0) return state;
  const s = clone(state);
  s.discard.push(...p.cards);
  s.pending = null;
  log(s, `${nm(p.pid, names)} descarta la combinación superada.`);
  return nextTurn(s, names);
}

// ---------------------------------------------------------------------------
// Jugadas posibles y CPU
// ---------------------------------------------------------------------------

export interface JMove {
  from: number;
  to: number;
  value: number;
  count: number;
}

/** Todas las jugadas legales de bloques contiguos de una mano contra la mesa. */
export function legalMoves(hand: JCard[], table: JCombo | null): JMove[] {
  const out: JMove[] = [];
  for (let i = 0; i < hand.length; i++) {
    for (let j = i; j < hand.length; j++) {
      const vals = commonValues(hand.slice(i, j + 1));
      if (!vals.length) break;
      for (const v of vals) if (beats(table, j - i + 1, v)) out.push({ from: i, to: j, value: v, count: j - i + 1 });
    }
  }
  return out;
}

/** Jugadas de JUNGO con una carta robada. */
export function jungoMoves(hand: JCard[], card: JCard, table: JCombo | null): JMove[] {
  const out: JMove[] = [];
  for (const v of card.vals) if (beats(table, 1, v)) out.push({ from: -1, to: -1, value: v, count: 1 });
  for (let i = 0; i < hand.length; i++) {
    for (let j = i; j < hand.length; j++) {
      const vals = commonValues([card, ...hand.slice(i, j + 1)]);
      if (!vals.length) break;
      for (const v of vals) if (beats(table, j - i + 2, v)) out.push({ from: i, to: j, value: v, count: j - i + 2 });
    }
  }
  return out;
}

const moveScore = (m: JMove, handLen: number) => (m.count === handLen ? 1000 : 0) + m.count * 10 - m.value;

/** Posición de la mano junto a una carta del mismo valor (o -1). */
function slotNextTo(hand: JCard[], card: JCard): number {
  const i = hand.findIndex((h) => h.vals.some((v) => card.vals.includes(v)));
  return i < 0 ? -1 : i + 1;
}

export function cpuStep(s: JState, names?: Record<string, string>): JState {
  if (s.roundWinner) return s;
  const p = s.pending;
  if (p?.t === 'beaten') {
    const hand = s.hands[p.pid];
    const allJoin = p.placed === 0 && p.cards.every((c) => slotNextTo(hand, c) >= 0) && hand.length + p.cards.length <= 12;
    if (p.placed === 0 && !allJoin) return discardBeaten(s, names);
    const card = p.cards[p.placed];
    const at = slotNextTo(s.hands[p.pid], card);
    return placeBeaten(s, at < 0 ? s.hands[p.pid].length : at, names);
  }
  if (p?.t === 'drawn') {
    const hand = s.hands[p.pid];
    const jm = jungoMoves(hand, p.card, s.table).sort((a, b) => moveScore(b, hand.length + 1) - moveScore(a, hand.length + 1))[0];
    if (jm) return callJungo(s, jm.from, jm.to, jm.value, names);
    const at = slotNextTo(hand, p.card);
    return at >= 0 ? keepDrawn(s, at, names) : discardDrawn(s, names);
  }
  const pid = currentPlayer(s);
  const hand = s.hands[pid];
  const moves = legalMoves(hand, s.table).sort((a, b) => moveScore(b, hand.length) - moveScore(a, hand.length));
  if (moves[0]) return play(s, moves[0].from, moves[0].to, moves[0].value, names);
  const drawn = drawJungo(s, names);
  return drawn === s ? nextTurn(clone(s), names) : drawn;
}
