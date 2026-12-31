/**
 * UNO Show 'Em No Mercy — motor de reglas (sin interfaz), según las instrucciones (Mattel, HWV18).
 *
 *  - 168 cartas. Las instrucciones no dicen cuántas hay de cada tipo: la composición la indica quien juega.
 *  - 2 a 6 jugadores, 7 cartas cada uno. La primera carta de la pila para tirar no puede ser de acción
 *    (si lo es, se voltea la siguiente). Empieza quien está a la izquierda del repartidor.
 *  - Juegas una carta que coincida en color, número o símbolo. Si no tienes, robas hasta sacar una que puedas
 *    jugar, y la juegas.
 *  - Apilar: ante una carta para tomar (+2, +4, +6, +10) puedes jugar otra de igual o mayor valor; se suma y
 *    pasa al siguiente. Quien no pueda, se lleva todas y pierde el turno.
 *  - Piedad: con 25 cartas o más quedas fuera; tu mano se aparta hasta que se baraje de nuevo el mazo.
 *  - 7: intercambias tu mano con el jugador que elijas. 0: todos pasan su mano al siguiente en el sentido del juego.
 *  - Toma 2 / Toma 4: el siguiente toma y pierde el turno. Salta: el siguiente pierde el turno. Reversa: cambia el
 *    sentido (con 2 jugadores, vuelves a jugar). Tira un color: bajas todas las cartas de ese color.
 *    Salta a todos: vuelves a jugar.
 *  - Comodín reversa toma 4: invierte el sentido y el siguiente toma 4 y pierde el turno; con 2 jugadores la
 *    sanción es para ti (puedes apilar para devolverla). Comodín toma 6 / toma 10. Comodín ruleta de color: el
 *    siguiente elige un color y voltea cartas hasta sacar una de ese color (los comodines no cuentan), se las lleva
 *    todas y pierde el turno. En los comodines eliges el color con el que se sigue.
 *  - UNO: si te pillan sin decirlo, tomas 2.
 *  - Ganas al jugar tu última carta o si todos los demás quedan fuera.
 *  - Puntos (opcional): el ganador suma las cartas de los rivales (número su valor, acción de color 20,
 *    comodín 50) y 250 por cada jugador eliminado en la mano. Gana quien llega a 1000.
 */

export type NColor = 'red' | 'yellow' | 'green' | 'blue';
export type NColorKind = `n${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}` | 'skip' | 'reverse' | 'draw2' | 'draw4' | 'discard' | 'skipall';
export type NWildKind = 'wrev4' | 'wdraw6' | 'wdraw10' | 'wroulette';
export type NKind = NColorKind | NWildKind;

export interface NCard {
  uid: string;
  kind: NKind;
  color?: NColor;
}

export const COLORS: NColor[] = ['red', 'yellow', 'green', 'blue'];
export const COLOR_LABEL: Record<NColor, string> = { red: 'rojo', yellow: 'amarillo', green: 'verde', blue: 'azul' };
export const COLOR_KINDS: NColorKind[] = ['n0', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'n9', 'skip', 'reverse', 'draw2', 'draw4', 'discard', 'skipall'];
export const WILD_KINDS: NWildKind[] = ['wrev4', 'wdraw6', 'wdraw10', 'wroulette'];
export const KIND_LABEL: Record<NKind, string> = {
  n0: '0', n1: '1', n2: '2', n3: '3', n4: '4', n5: '5', n6: '6', n7: '7', n8: '8', n9: '9',
  skip: 'Salta',
  reverse: 'Reversa',
  draw2: 'Toma 2',
  draw4: 'Toma 4',
  discard: 'Tira un color',
  skipall: 'Salta a todos',
  wrev4: 'Comodín reversa toma 4',
  wdraw6: 'Comodín toma 6',
  wdraw10: 'Comodín toma 10',
  wroulette: 'Comodín ruleta de color',
};
export const DECK_TOTAL = 168;
export const MERCY = 25;

export const isWild = (c: NCard) => (WILD_KINDS as string[]).includes(c.kind);
export const isNumber = (c: NCard) => c.kind.length === 2 && c.kind[0] === 'n';
export const numberOf = (c: NCard) => (isNumber(c) ? Number(c.kind[1]) : null);
export const drawValue = (c: NCard) => (c.kind === 'draw2' ? 2 : c.kind === 'draw4' || c.kind === 'wrev4' ? 4 : c.kind === 'wdraw6' ? 6 : c.kind === 'wdraw10' ? 10 : 0);
export const label = (c: NCard) => (isWild(c) ? KIND_LABEL[c.kind] : `${KIND_LABEL[c.kind]} ${COLOR_LABEL[c.color!]}`);
export const points = (c: NCard) => (isNumber(c) ? numberOf(c)! : isWild(c) ? 50 : 20);

/** Composición: copias de cada carta («color-tipo», p. ej. «red-n7», o el tipo del comodín, p. ej. «wdraw6»). */
export type Composition = Record<string, number>;

export const slotKeys = (): string[] => [...COLORS.flatMap((c) => COLOR_KINDS.map((k) => `${c}-${k}`)), ...WILD_KINDS];

export const compositionTotal = (c: Composition) => slotKeys().reduce((a, k) => a + Math.max(0, Math.round(c[k] ?? 0)), 0);

/** Misma cantidad en los 4 colores (ayuda para rellenar la composición). */
export function evenComposition(perColor: Partial<Record<NColorKind, number>>, wilds: Partial<Record<NWildKind, number>>): Composition {
  const out: Composition = {};
  for (const c of COLORS) for (const k of COLOR_KINDS) out[`${c}-${k}`] = perColor[k] ?? 0;
  for (const k of WILD_KINDS) out[k] = wilds[k] ?? 0;
  return out;
}

export function buildDeck(c: Composition): NCard[] {
  const d: NCard[] = [];
  for (const color of COLORS) for (const k of COLOR_KINDS) for (let i = 0; i < (c[`${color}-${k}`] ?? 0); i++) d.push({ uid: `${color}-${k}-${i}`, kind: k, color });
  for (const k of WILD_KINDS) for (let i = 0; i < (c[k] ?? 0); i++) d.push({ uid: `${k}-${i}`, kind: k });
  return d;
}

export interface NState {
  /** Jugadores que siguen en la mano, en orden de mesa. */
  order: string[];
  all: string[];
  hands: Record<string, NCard[]>;
  deck: NCard[];
  discard: NCard[];
  setAside: NCard[];
  eliminated: string[];
  color: NColor;
  dir: 1 | -1;
  turn: number; // índice en order
  dealer: number; // índice en all
  pending: number; // cartas acumuladas por apilar
  pendingMin: number; // valor de la última carta para tomar
  choose: { pid: string; card: NCard; kind: 'color' | 'swap' | 'roulette' } | null;
  unoPending: string | null;
  saidUno: Record<string, boolean>;
  scores: Record<string, number>;
  scoring: boolean;
  target: number;
  phase: 'play' | 'handEnd' | 'over';
  handWinner?: string;
  handPoints?: number;
  hand: number;
  comp: Composition;
  log: string[];
  /** Cartas robadas por el último jugador (para enseñarlo). */
  lastDraw?: { pid: string; count: number; reason: string };
}

function shuffle<T>(a: T[], rnd = Math.random): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

const len = (s: NState) => s.order.length;
const idx = (s: NState, i: number) => ((i % len(s)) + len(s)) % len(s);
const nextIdx = (s: NState, k = 1) => idx(s, s.turn + s.dir * k);
export const currentPlayer = (s: NState) => s.order[s.turn];
export const top = (s: NState) => s.discard[s.discard.length - 1];

function deal(s: NState, rnd: () => number, names: Record<string, string>): NState {
  const deck = shuffle(buildDeck(s.comp), rnd);
  const hands: Record<string, NCard[]> = {};
  for (const p of s.all) hands[p] = deck.splice(0, 7);
  // La primera carta no puede ser de acción: se voltean hasta sacar un número.
  const discard: NCard[] = [];
  while (deck.length) {
    const c = deck.shift()!;
    discard.push(c);
    if (isNumber(c)) break;
  }
  const first = discard[discard.length - 1];
  const order = [...s.all];
  return {
    ...s,
    order,
    hands,
    deck,
    discard,
    setAside: [],
    eliminated: [],
    color: first.color ?? 'red',
    dir: 1,
    turn: (s.dealer + 1) % order.length,
    pending: 0,
    pendingMin: 0,
    choose: null,
    unoPending: null,
    saidUno: {},
    phase: 'play',
    handWinner: undefined,
    handPoints: undefined,
    lastDraw: undefined,
    log: [...s.log, `Mano ${s.hand}: reparte ${names[s.all[s.dealer]] ?? s.all[s.dealer]}. Primera carta: ${label(first)}.`],
  };
}

export function newGame(players: string[], opts: { comp: Composition; scoring: boolean; target?: number; dealer?: number }, rnd = Math.random, names: Record<string, string> = {}): NState {
  if (players.length < 2 || players.length > 6) throw new Error('UNO Show ’Em No Mercy se juega de 2 a 6 jugadores');
  if (compositionTotal(opts.comp) !== DECK_TOTAL) throw new Error('La composición tiene que sumar 168 cartas');
  const s = {
    all: players,
    order: players,
    scores: Object.fromEntries(players.map((p) => [p, 0])),
    scoring: opts.scoring,
    target: opts.target ?? 1000,
    hand: 1,
    comp: opts.comp,
    dealer: opts.dealer ?? 0,
    log: [],
  } as unknown as NState;
  return deal(s, rnd, names);
}

/** ¿Se puede jugar esta carta ahora? (con sanción pendiente, solo cartas para tomar de igual o mayor valor). */
export function canPlay(s: NState, c: NCard): boolean {
  if (s.pending > 0) return drawValue(c) >= s.pendingMin && drawValue(c) > 0;
  if (isWild(c)) return true;
  const t = top(s);
  if (c.color === s.color) return true;
  if (isNumber(c) && isNumber(t)) return c.kind === t.kind;
  if (!isNumber(c) && !isWild(t)) return c.kind === t.kind;
  return false;
}

export const playable = (s: NState, pid: string) => s.hands[pid].filter((c) => canPlay(s, c));

/** Roba una carta del mazo (barajando la pila para tirar y las manos apartadas si hace falta). */
function drawOne(s: NState, rnd: () => number): { s: NState; card: NCard | null } {
  let deck = s.deck;
  let discard = s.discard;
  let setAside = s.setAside;
  if (!deck.length) {
    const t = discard[discard.length - 1];
    const pool = [...discard.slice(0, -1), ...setAside];
    if (!pool.length) return { s, card: null };
    deck = shuffle(pool, rnd);
    discard = [t];
    setAside = [];
  }
  const [card, ...rest] = deck;
  return { s: { ...s, deck: rest, discard, setAside }, card };
}

/** Elimina por Piedad a quien tenga 25 cartas o más. */
function mercy(s: NState, pid: string, names: Record<string, string>): NState {
  if (s.hands[pid].length < MERCY || !s.order.includes(pid)) return s;
  const i = s.order.indexOf(pid);
  const order = s.order.filter((p) => p !== pid);
  let turn = s.turn;
  if (i < turn) turn -= 1;
  else if (i === turn) turn = s.dir === 1 ? turn % Math.max(1, order.length) : (turn - 1 + order.length) % Math.max(1, order.length);
  const next: NState = {
    ...s,
    order,
    turn: order.length ? turn % order.length : 0,
    setAside: [...s.setAside, ...s.hands[pid]],
    hands: { ...s.hands, [pid]: [] },
    eliminated: [...s.eliminated, pid],
    log: [...s.log, `¡Piedad! ${names[pid] ?? pid} llega a ${s.hands[pid].length} cartas y queda fuera.`],
  };
  if (order.length === 1) return endHand(next, order[0], names);
  return next;
}

/** Tras cambiar manos (7 o 0), cualquiera puede haber llegado a 25. */
function mercyAll(s: NState, names: Record<string, string>): NState {
  let st = s;
  for (const p of [...s.order]) {
    if (st.phase !== 'play') break;
    st = mercy(st, p, names);
  }
  return st;
}

function giveCards(s: NState, pid: string, count: number, rnd: () => number, names: Record<string, string>, reason: string): NState {
  let st = s;
  const got: NCard[] = [];
  for (let k = 0; k < count; k++) {
    const r = drawOne(st, rnd);
    if (!r.card) break;
    st = r.s;
    got.push(r.card);
  }
  st = { ...st, hands: { ...st.hands, [pid]: [...st.hands[pid], ...got] }, saidUno: { ...st.saidUno, [pid]: false }, lastDraw: { pid, count: got.length, reason } };
  st = { ...st, log: [...st.log, `${names[pid] ?? pid} toma ${got.length} ${got.length === 1 ? 'carta' : 'cartas'}${reason ? ` (${reason})` : ''}.`] };
  return mercy(st, pid, names);
}

function endHand(s: NState, winner: string, names: Record<string, string>): NState {
  const elimThisHand = s.eliminated.length;
  const pts = s.all.filter((p) => p !== winner && !s.eliminated.includes(p)).reduce((a, p) => a + s.hands[p].reduce((x, c) => x + points(c), 0), 0) + 250 * elimThisHand;
  const scores = { ...s.scores, [winner]: s.scores[winner] + (s.scoring ? pts : 0) };
  const over = !s.scoring || scores[winner] >= s.target;
  return {
    ...s,
    scores,
    handWinner: winner,
    handPoints: pts,
    phase: over ? 'over' : 'handEnd',
    choose: null,
    pending: 0,
    log: [...s.log, `¡${names[winner] ?? winner} gana la mano${s.scoring ? ` y suma ${pts} puntos` : ''}!`],
  };
}

const goTo = (s: NState, i: number): NState => ({ ...s, turn: idx(s, i) });

/** Pasa el turno: k = 1 al siguiente, k = 2 salta a uno. */
const advance = (s: NState, k = 1) => goTo(s, s.turn + s.dir * k);

function afterPlay(s: NState, pid: string, card: NCard, rnd: () => number, names: Record<string, string>): NState {
  let st = s;
  const two = len(st) === 2;
  if (st.hands[pid].length === 0) return endHand(st, pid, names);
  const dv = drawValue(card);
  if (dv > 0) {
    st = { ...st, pending: st.pending + dv, pendingMin: dv };
    if (card.kind === 'wrev4') {
      st = { ...st, dir: (st.dir * -1) as 1 | -1 };
      if (two) return st; // con 2 jugadores la sanción es para quien la jugó (puede apilar para devolverla)
    }
    return advance(st);
  }
  switch (card.kind) {
    case 'skip':
      return advance(st, 2);
    case 'reverse':
      if (two) return st;
      st = { ...st, dir: (st.dir * -1) as 1 | -1 };
      return advance(st);
    case 'skipall':
      return st; // vuelves a jugar
    case 'n0': {
      // Todos pasan su mano al siguiente en el sentido del juego.
      const hands = { ...st.hands };
      st.order.forEach((p, i) => {
        hands[st.order[idx(st, i + st.dir)]] = st.hands[p];
      });
      st = { ...st, hands, log: [...st.log, 'Todos pasan su mano al siguiente.'] };
      const cur = currentPlayer(st);
      st = mercyAll(st, names);
      if (st.phase !== 'play') return st;
      // Si quien jugó el 0 ha quedado fuera, el turno ya apunta al siguiente.
      return st.order.includes(cur) ? goTo(st, st.order.indexOf(cur) + st.dir) : st;
    }
    default:
      return advance(st);
  }
}

export function play(s: NState, pid: string, uid: string, rnd = Math.random, names: Record<string, string> = {}): NState {
  if (s.phase !== 'play' || s.choose || currentPlayer(s) !== pid) return s;
  const card = s.hands[pid].find((c) => c.uid === uid);
  if (!card || !canPlay(s, card)) return s;
  let hand = s.hands[pid].filter((c) => c.uid !== uid);
  const placed: NCard[] = [];
  if (card.kind === 'discard') {
    placed.push(...hand.filter((c) => c.color === card.color));
    hand = hand.filter((c) => c.color !== card.color);
  }
  placed.push(card);
  let st: NState = {
    ...s,
    hands: { ...s.hands, [pid]: hand },
    discard: [...s.discard, ...placed],
    color: card.color ?? s.color,
    unoPending: hand.length === 1 && !s.saidUno[pid] ? pid : null,
    lastDraw: undefined,
    log: [...s.log, `${names[pid] ?? pid} juega ${label(card)}${placed.length > 1 ? ` y ${placed.length - 1} cartas más de ese color` : ''}${s.pending ? ` (se acumulan ${s.pending + drawValue(card)})` : ''}.`],
  };
  if (hand.length !== 1) st = { ...st, saidUno: { ...st.saidUno, [pid]: false } };
  if (hand.length === 0) return endHand(st, pid, names);
  if (isWild(card)) return { ...st, choose: { pid, card, kind: 'color' } };
  if (card.kind === 'n7') return { ...st, choose: { pid, card, kind: 'swap' } };
  return afterPlay(st, pid, card, rnd, names);
}

/** Color tras un comodín. En la ruleta, el color lo elige el siguiente jugador. */
export function chooseColor(s: NState, pid: string, color: NColor, rnd = Math.random, names: Record<string, string> = {}): NState {
  if (!s.choose || s.choose.pid !== pid || s.choose.kind === 'swap') return s;
  const { card } = s.choose;
  if (s.choose.kind === 'roulette') {
    // El jugador voltea cartas hasta sacar una del color elegido (los comodines no cuentan) y se las lleva todas.
    let st: NState = { ...s, choose: null, color };
    const got: NCard[] = [];
    for (let guard = 0; guard < 400; guard++) {
      const r = drawOne(st, rnd);
      if (!r.card) break;
      st = r.s;
      got.push(r.card);
      if (!isWild(r.card) && r.card.color === color) break;
    }
    st = { ...st, hands: { ...st.hands, [pid]: [...st.hands[pid], ...got] }, saidUno: { ...st.saidUno, [pid]: false }, lastDraw: { pid, count: got.length, reason: `ruleta de color: ${COLOR_LABEL[color]}` } };
    st = { ...st, log: [...st.log, `${names[pid] ?? pid} elige ${COLOR_LABEL[color]} y voltea ${got.length} ${got.length === 1 ? 'carta' : 'cartas'} hasta sacar ese color.`] };
    const before = st.order.length;
    st = mercy(st, pid, names);
    if (st.phase !== 'play') return st;
    // Pierde el turno: si ha quedado fuera, el turno ya apunta al siguiente.
    return st.order.length < before ? st : advance(st);
  }
  const st: NState = { ...s, color, choose: null, log: [...s.log, `${names[pid] ?? pid} elige el color ${COLOR_LABEL[color]}.`] };
  if (card.kind === 'wroulette') {
    const victim = st.order[nextIdx(st)];
    return { ...advance(st), choose: { pid: victim, card, kind: 'roulette' } };
  }
  return afterPlay(st, pid, card, rnd, names);
}

/** Tras un 7: intercambias tu mano con el jugador elegido. */
export function swapWith(s: NState, pid: string, target: string, rnd = Math.random, names: Record<string, string> = {}): NState {
  if (!s.choose || s.choose.kind !== 'swap' || s.choose.pid !== pid || target === pid || !s.order.includes(target)) return s;
  const hands = { ...s.hands, [pid]: s.hands[target], [target]: s.hands[pid] };
  const st: NState = { ...s, hands, choose: null, saidUno: { ...s.saidUno, [pid]: false, [target]: false }, unoPending: null, log: [...s.log, `${names[pid] ?? pid} intercambia su mano con ${names[target] ?? target}.`] };
  const after = mercyAll(st, names);
  if (after.phase !== 'play') return after;
  if (!after.order.includes(pid)) return after;
  return advance(goTo(after, after.order.indexOf(pid)));
}

/** Con sanción pendiente: se lleva todas las cartas acumuladas y pierde el turno. */
export function takePenalty(s: NState, pid: string, rnd = Math.random, names: Record<string, string> = {}): NState {
  if (s.phase !== 'play' || s.choose || currentPlayer(s) !== pid || s.pending === 0) return s;
  const before = s.order.length;
  let st = giveCards({ ...s, pending: 0, pendingMin: 0, unoPending: null }, pid, s.pending, rnd, names, 'sanción acumulada');
  if (st.phase !== 'play') return st;
  if (st.order.length < before) return st; // ha quedado fuera: el turno ya es del siguiente
  st = advance(st);
  return st;
}

/** Sin carta que jugar: roba hasta sacar una que pueda jugar, y la juega. */
export function drawUntilPlayable(s: NState, pid: string, rnd = Math.random, names: Record<string, string> = {}): NState {
  if (s.phase !== 'play' || s.choose || currentPlayer(s) !== pid || s.pending > 0) return s;
  let st: NState = { ...s, unoPending: null };
  let got = 0;
  let found: NCard | null = null;
  for (let guard = 0; guard < 400; guard++) {
    const r = drawOne(st, rnd);
    if (!r.card) break;
    st = { ...r.s, hands: { ...r.s.hands, [pid]: [...r.s.hands[pid], r.card] } };
    got++;
    if (canPlay(st, r.card)) {
      found = r.card;
      break;
    }
  }
  st = { ...st, saidUno: { ...st.saidUno, [pid]: false }, lastDraw: { pid, count: got, reason: 'hasta sacar una que pueda jugar' }, log: [...st.log, `${names[pid] ?? pid} roba ${got} ${got === 1 ? 'carta' : 'cartas'}.`] };
  const before = st.order.length;
  st = mercy(st, pid, names);
  if (st.phase !== 'play' || st.order.length < before) return st;
  if (!found) return advance(st);
  return play(st, pid, found.uid, rnd, names);
}

export function sayUno(s: NState, pid: string): NState {
  return { ...s, saidUno: { ...s.saidUno, [pid]: true }, unoPending: s.unoPending === pid ? null : s.unoPending };
}

/** Pillar a quien no ha dicho UNO: toma 2. */
export function catchUno(s: NState, by: string, rnd = Math.random, names: Record<string, string> = {}): NState {
  const p = s.unoPending;
  if (!p || p === by || s.hands[p]?.length !== 1) return s;
  return giveCards({ ...s, unoPending: null, log: [...s.log, `${names[by] ?? by} pilla a ${names[p] ?? p} sin decir «UNO».`] }, p, 2, rnd, names, 'no dijo UNO');
}

export function nextHand(s: NState, rnd = Math.random, names: Record<string, string> = {}): NState {
  if (s.phase !== 'handEnd') return s;
  return deal({ ...s, hand: s.hand + 1, dealer: (s.dealer + 1) % s.all.length }, rnd, names);
}

// ---------------------------------------------------------------------------
// CPU
// ---------------------------------------------------------------------------
export type NMove = { t: 'play'; uid: string } | { t: 'draw' } | { t: 'take' };

export function cpuTurn(s: NState, pid: string): NMove {
  const ps = playable(s, pid);
  if (s.pending > 0) return ps.length ? { t: 'play', uid: [...ps].sort((a, b) => drawValue(a) - drawValue(b))[0].uid } : { t: 'take' };
  if (!ps.length) return { t: 'draw' };
  const score = (c: NCard) => (c.kind === 'discard' ? 10 + s.hands[pid].filter((x) => x.color === c.color).length : isWild(c) ? 1 + drawValue(c) / 10 : drawValue(c) ? 6 : isNumber(c) ? numberOf(c)! / 10 + 2 : 4);
  return { t: 'play', uid: [...ps].sort((a, b) => score(b) - score(a))[0].uid };
}

export function cpuColor(s: NState, pid: string): NColor {
  const count = (c: NColor) => s.hands[pid].filter((x) => x.color === c).length;
  return [...COLORS].sort((a, b) => count(b) - count(a))[0];
}

/** Con un 7, la CPU se cambia con quien menos cartas tenga. */
export const cpuSwapTarget = (s: NState, pid: string) => s.order.filter((p) => p !== pid).sort((a, b) => s.hands[a].length - s.hands[b].length)[0];

/** En la ruleta, la CPU elige el color que más se ve en la pila (para que salga pronto). */
export const cpuRouletteColor = (s: NState): NColor => s.color;
