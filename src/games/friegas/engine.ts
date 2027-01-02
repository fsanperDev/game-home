/**
 * Friegas Tú — motor de reglas (sin interfaz), según el reglamento (Cacahuete Games, 2022).
 *
 *  - 54 cartas de cacharro con números y 10 especiales: 5 «Paso de fregar», 2 «Viene el casero»,
 *    1 «Tenemos visita», 2 «Fiesta en casa». El reglamento no dice cuántas cartas hay de cada número:
 *    el reparto lo indica quien juega (según su caja).
 *  - Se reparten 3 cartas a cada persona (5 con 2 jugadores); el resto es el mazo de robo.
 *  - El centro de la mesa es el «fregadero». Se juega en sentido horario hasta que nadie tenga cartas.
 *  - En tu turno: (1) colocar un cacharro en el fregadero, (2) jugar una especial, o (3) fregar
 *    (coger todas las cartas del fregadero y ponerlas delante de ti, en tu «pila de cacharros»).
 *    Si no puedes hacer (1) ni (2), tienes que fregar. También puedes fregar cuando quieras.
 *    Al final del turno robas hasta tener 3 cartas (si quedan en el mazo).
 *  - Colocar: si el fregadero está vacío, en el centro; si no, tocando por un lado al menos una carta
 *    (nunca en diagonal). El fregadero nunca puede pasar de 4×4 cartas, y ninguna fila ni columna puede
 *    sumar más de 7 (contando la fila o columna entera, aunque tenga huecos).
 *  - Paso de fregar: pasas el turno sin colocar (aunque haya Fiesta en casa); o te libras cuando te toca
 *    fregar por «Viene el casero» o «Tenemos visita». Después la descartas y robas otra.
 *  - Viene el casero: friegan todos menos tú; por turnos, empezando por tu izquierda, cada uno coge una
 *    carta del fregadero hasta vaciarlo. Quien juega «Paso de fregar» se libra. Si todos se libran, no tiene
 *    efecto y pasa tu turno. El nuevo fregadero empieza con la siguiente persona.
 *  - Tenemos visita: igual, pero friegan todos, también tú.
 *  - Fiesta en casa: la dejas delante de ti, robas hasta 3 y pasa tu turno. Desde entonces hay que colocar
 *    2 cacharros para pasar el turno (1 si tienes menos de 2 y no queda mazo); no se roba hasta haber colocado
 *    los 2. En vez de colocar se puede jugar Paso de fregar, Tenemos visita o Viene el casero. No puede haber
 *    dos fiestas a la vez. Cuando alguien friega, la fiesta acaba y se descarta.
 *  - Cada carta de la pila vale 1 punto. Quien acaba de fregar empieza el siguiente fregadero.
 *  - Fin de ronda: cuando nadie tiene cartas. Si quedan cartas en el fregadero, se las lleva quien tenga
 *    menos cartas en su pila (empate: la suma más baja de sus números).
 *  - Partida a 1 ronda o a 3 (se suman). Gana quien tenga menos puntos; empate: la suma más baja de su
 *    última pila; si persiste, se comparte la victoria.
 */

export type Special = 'skip' | 'landlord' | 'visitors' | 'party';

export interface FCard {
  uid: string;
  /** Valor del cacharro (solo en las cartas de cacharro). */
  v?: number;
  sp?: Special;
}

export const SPECIAL_COUNTS: Record<Special, number> = { skip: 5, landlord: 2, visitors: 1, party: 2 };
export const SPECIAL_LABEL: Record<Special, string> = {
  skip: 'Paso de fregar',
  landlord: 'Viene el casero',
  visitors: 'Tenemos visita',
  party: 'Fiesta en casa',
};
/** Dibujo de cada carta especial en la caja: 📖 leyendo un libro, 👴 el casero, 👫 la pareja de visita, 🥤 vasos y platos de la fiesta. */
export const SPECIAL_ICON: Record<Special, string> = { skip: '📖', landlord: '👴', visitors: '👫', party: '🥤' };
/** Color de fondo de cada especial en la caja. */
export const SPECIAL_COLOR: Record<Special, string> = { skip: '#f5d90a', landlord: '#e0488f', visitors: '#3fa3dd', party: '#3fa3dd' };
/** Texto impreso en cada carta especial. */
export const SPECIAL_TEXT: Record<Special, string> = {
  skip: 'Líbrate de fregar o pasa tu turno sin colocar cacharros',
  landlord: '¡Friega todo el mundo menos tú! Reparte los cacharros uno a uno empezando por la persona sentada a tu izquierda',
  visitors: '¡Friega todo el mundo! Reparte los cacharros uno a uno empezando por la persona sentada a tu izquierda',
  party: 'A partir de ahora coloca 2 cacharros en el fregadero. Cuando a alguien le toca fregar, termina la fiesta.',
};
/** Cacharros de la caja: 1 cucharas, 2 vaso, 3 plato, 4 sartén, 5 fuente, 6 olla. */
export const DISH_NAME: Record<number, string> = { 1: 'Cucharas', 2: 'Vaso', 3: 'Plato', 4: 'Sartén', 5: 'Fuente', 6: 'Olla' };
export const DISH_ICON: Record<number, string> = { 1: '🥄', 2: '🥛', 3: '🍽️', 4: '🍳', 5: '🍝', 6: '🍲' };
export const DISH_COLOR: Record<number, string> = { 1: '#d9c3cb', 2: '#73b9d3', 3: '#9dba8c', 4: '#e3cf7c', 5: '#e2b27c', 6: '#cda6b8' };

/** Cacharros que dice el reglamento («54 Dishes Cards»). */
export const DISH_TOTAL = 54;
/** Cartas de cacharro de la caja, contadas por el usuario: 15+15+10+7+4+3 = 54, como dice el reglamento. */
export const DISH_COUNTS_FROM_SHEETS: Record<number, number> = { 1: 15, 2: 15, 3: 10, 4: 7, 5: 4, 6: 3 };
/** Lo que se ponía antes (10 de cada, de las hojas de impresión): se cambia solo por el reparto de la caja. */
export const OLD_SHEET_COUNTS: Record<number, number> = { 1: 10, 2: 10, 3: 10, 4: 10, 5: 10, 6: 10 };
export const MAX_SIDE = 4;
export const MAX_SUM = 7;
/** Los cacharros van del 1 al 6. */
export const MAX_VALUE = 6;

/** Fregadero: posiciones "fila,columna" (pueden ser negativas) → carta. */
export type Sink = Record<string, FCard>;

export interface Pending {
  kind: 'landlord' | 'visitors';
  by: string;
  /** Jugadores que aún tienen que decir si juegan «Paso de fregar» (en orden, desde la izquierda de quien la jugó). */
  ask: string[];
  exempt: string[];
}

export interface FState {
  order: string[];
  deck: FCard[];
  discard: FCard[];
  hands: Record<string, FCard[]>;
  sink: Sink;
  piles: Record<string, FCard[]>;
  turn: number;
  party: string | null; // quien tiene la fiesta delante
  partyCard?: FCard | null;
  /** Cacharros colocados en este turno (con fiesta hay que colocar 2). */
  placedThisTurn: number;
  pending: Pending | null;
  round: number;
  rounds: 1 | 3;
  roundPoints: Record<string, number>[];
  lastPileSum: Record<string, number>;
  phase: 'play' | 'roundEnd' | 'over';
  winners?: string[];
  log: string[];
  handSize: number;
  starter: number;
}

const key = (r: number, c: number) => `${r},${c}`;
const parse = (k: string) => k.split(',').map(Number) as [number, number];

function shuffle<T>(a: T[], rnd = Math.random): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

/** Comprueba el reparto de valores: números del 1 al 6 y al menos una carta (la caja trae 54). */
export function validDistribution(dist: Record<number, number>): boolean {
  const total = Object.values(dist).reduce((a, b) => a + (b || 0), 0);
  return total > 0 && Object.entries(dist).every(([v, n]) => Number(v) >= 1 && Number(v) <= MAX_VALUE && n >= 0);
}

export function buildDeck(dist: Record<number, number>): FCard[] {
  const d: FCard[] = [];
  for (const [v, n] of Object.entries(dist)) for (let i = 0; i < n; i++) d.push({ uid: `d${v}-${i}`, v: Number(v) });
  for (const [sp, n] of Object.entries(SPECIAL_COUNTS) as [Special, number][]) for (let i = 0; i < n; i++) d.push({ uid: `${sp}-${i}`, sp });
  return d;
}

function dealRound(s: Omit<FState, 'deck' | 'hands' | 'sink' | 'piles'> & Partial<FState>, dist: Record<number, number>, rnd: () => number): FState {
  const deck = shuffle(buildDeck(dist), rnd);
  const hands: Record<string, FCard[]> = {};
  for (const p of s.order) hands[p] = deck.splice(0, s.handSize);
  return {
    ...(s as FState),
    deck,
    discard: [],
    hands,
    sink: {},
    piles: Object.fromEntries(s.order.map((p) => [p, []])),
    turn: s.starter,
    party: null,
    placedThisTurn: 0,
    pending: null,
    phase: 'play',
  };
}

export function newGame(order: string[], opts: { rounds: 1 | 3; dist: Record<number, number>; starter?: number }, rnd = Math.random): FState & { dist: Record<number, number> } {
  if (order.length < 2) throw new Error('Hacen falta al menos 2 jugadores');
  if (!validDistribution(opts.dist)) throw new Error('Hace falta al menos una carta de cacharro');
  const handSize = order.length === 2 ? 5 : 3;
  const s = dealRound(
    {
      order,
      discard: [],
      turn: 0,
      party: null,
      placedThisTurn: 0,
      pending: null,
      round: 1,
      rounds: opts.rounds,
      roundPoints: [],
      lastPileSum: {},
      phase: 'play',
      log: ['Empieza la ronda 1.'],
      handSize,
      starter: opts.starter ?? 0,
    },
    opts.dist,
    rnd,
  );
  return { ...s, dist: opts.dist };
}

export const currentPlayer = (s: FState) => s.order[s.turn];

function bounds(sink: Sink) {
  const ks = Object.keys(sink).map(parse);
  if (!ks.length) return null;
  return {
    r0: Math.min(...ks.map((k) => k[0])),
    r1: Math.max(...ks.map((k) => k[0])),
    c0: Math.min(...ks.map((k) => k[1])),
    c1: Math.max(...ks.map((k) => k[1])),
  };
}

export const sinkBounds = bounds;

/** ¿Se puede colocar un cacharro de valor v en (r,c)? */
export function canPlaceAt(sink: Sink, v: number, r: number, c: number): boolean {
  if (sink[key(r, c)]) return false;
  const b = bounds(sink);
  if (!b) return r === 0 && c === 0;
  const touches = [key(r - 1, c), key(r + 1, c), key(r, c - 1), key(r, c + 1)].some((k) => sink[k]);
  if (!touches) return false;
  if (Math.max(b.r1, r) - Math.min(b.r0, r) + 1 > MAX_SIDE) return false;
  if (Math.max(b.c1, c) - Math.min(b.c0, c) + 1 > MAX_SIDE) return false;
  let row = v;
  let col = v;
  for (const [k, card] of Object.entries(sink)) {
    const [rr, cc] = parse(k);
    if (rr === r) row += card.v ?? 0;
    if (cc === c) col += card.v ?? 0;
  }
  return row <= MAX_SUM && col <= MAX_SUM;
}

/** Huecos donde se podría colocar el valor v. */
export function placements(sink: Sink, v: number): [number, number][] {
  const b = bounds(sink);
  if (!b) return [[0, 0]];
  const out: [number, number][] = [];
  for (let r = b.r1 - MAX_SIDE; r <= b.r0 + MAX_SIDE; r++)
    for (let c = b.c1 - MAX_SIDE; c <= b.c0 + MAX_SIDE; c++) if (canPlaceAt(sink, v, r, c)) out.push([r, c]);
  return out;
}

const dishes = (h: FCard[]) => h.filter((c) => c.v !== undefined);

/** ¿Puede colocar algún cacharro de su mano? */
export const canPlaceAny = (s: FState, pid: string) => dishes(s.hands[pid]).some((c) => placements(s.sink, c.v!).length > 0);

/** Cuántos cacharros hay que colocar este turno (fiesta → 2, o 1 si tiene menos de 2 y no queda mazo). */
export function dishesRequired(s: FState, pid: string): number {
  if (!s.party) return 1;
  const left = s.hands[pid].length + s.placedThisTurn;
  return left < 2 && s.deck.length === 0 ? 1 : 2;
}

/** Especiales que se pueden jugar ahora mismo en el turno. */
export function playableSpecials(s: FState, pid: string): Special[] {
  if (s.pending) return [];
  const sps = [...new Set(s.hands[pid].filter((c) => c.sp).map((c) => c.sp!))];
  return sps.filter((sp) => !(sp === 'party' && (s.party || s.placedThisTurn > 0)));
}

function draw(s: FState, pid: string, upTo = 3): FState {
  const hand = [...s.hands[pid]];
  const deck = [...s.deck];
  while (hand.length < upTo && deck.length) hand.push(deck.shift()!);
  return { ...s, hands: { ...s.hands, [pid]: hand }, deck };
}

const hasCards = (s: FState, p: string) => s.hands[p].length > 0;

/** Pasa el turno a la siguiente persona con cartas (o acaba la ronda). */
function advance(s: FState, from = s.turn): FState {
  const n = s.order.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (hasCards(s, s.order[i])) return { ...s, turn: i, placedThisTurn: 0 };
  }
  return endRound(s);
}

/** El mismo jugador vuelve a jugar (tras fregar empieza el nuevo fregadero); si no tiene cartas, el siguiente. */
function stayOrAdvance(s: FState): FState {
  if (hasCards(s, currentPlayer(s))) return { ...s, placedThisTurn: 0 };
  return advance(s);
}

function finishTurn(s: FState): FState {
  return advance(draw(s, currentPlayer(s)));
}

export function placeDish(s: FState, pid: string, uid: string, r: number, c: number, names: Record<string, string> = {}): FState {
  if (s.phase !== 'play' || s.pending || currentPlayer(s) !== pid) return s;
  const card = s.hands[pid].find((x) => x.uid === uid);
  if (!card || card.v === undefined || !canPlaceAt(s.sink, card.v, r, c)) return s;
  const next: FState = {
    ...s,
    hands: { ...s.hands, [pid]: s.hands[pid].filter((x) => x.uid !== uid) },
    sink: { ...s.sink, [key(r, c)]: card },
    placedThisTurn: s.placedThisTurn + 1,
    log: [...s.log, `${names[pid] ?? pid} coloca un ${card.v}.`],
  };
  if (next.placedThisTurn >= dishesRequired(next, pid)) return finishTurn(next);
  // Con fiesta: le falta otro cacharro. Si ya no tiene cartas, acaba el turno.
  if (!hasCards(next, pid)) return finishTurn(next);
  return next;
}

/** Fregar: coge todo el fregadero. Acaba la fiesta. Quien friega empieza el nuevo fregadero. */
export function scrub(s: FState, pid: string, names: Record<string, string> = {}): FState {
  if (s.phase !== 'play' || s.pending || currentPlayer(s) !== pid) return s;
  const cards = Object.values(s.sink);
  const discard = s.partyCard ? [...s.discard, s.partyCard] : s.discard;
  let next: FState = {
    ...s,
    sink: {},
    piles: { ...s.piles, [pid]: [...s.piles[pid], ...cards] },
    party: null,
    partyCard: null,
    discard,
    log: [...s.log, `${names[pid] ?? pid} friega ${cards.length} ${cards.length === 1 ? 'cacharro' : 'cacharros'}${s.party ? ' y se acaba la fiesta' : ''}.`],
  };
  next = draw(next, pid);
  // Con el fregadero vacío no hay nada que fregar: solo pasa el turno.
  if (!cards.length) return advance(next);
  return stayOrAdvance(next);
}

function takeCard(s: FState, pid: string, uid: string): FState {
  const card = s.hands[pid].find((c) => c.uid === uid)!;
  return { ...s, hands: { ...s.hands, [pid]: s.hands[pid].filter((c) => c.uid !== uid) }, discard: [...s.discard, card] };
}

export function playSpecial(s: FState, pid: string, sp: Special, names: Record<string, string> = {}): FState {
  if (s.phase !== 'play' || s.pending || currentPlayer(s) !== pid || !playableSpecials(s, pid).includes(sp)) return s;
  const card = s.hands[pid].find((c) => c.sp === sp)!;
  const nm = names[pid] ?? pid;
  if (sp === 'skip') {
    const next = takeCard(s, pid, card.uid);
    return finishTurn({ ...next, log: [...s.log, `${nm} juega «Paso de fregar» y pasa el turno.`] });
  }
  if (sp === 'party') {
    const next: FState = { ...s, hands: { ...s.hands, [pid]: s.hands[pid].filter((c) => c.uid !== card.uid) }, party: pid, partyCard: card, log: [...s.log, `${nm} monta una «Fiesta en casa»: ahora hay que colocar 2 cacharros por turno.`] };
    return finishTurn(next);
  }
  // Casero o visita: se pregunta, desde la izquierda, quién juega «Paso de fregar».
  const n = s.order.length;
  const i = s.order.indexOf(pid);
  const fromLeft = Array.from({ length: n - 1 }, (_, k) => s.order[(i + 1 + k) % n]);
  const involved = sp === 'visitors' ? [...fromLeft, pid] : fromLeft;
  const next = takeCard(s, pid, card.uid);
  const pending: Pending = { kind: sp, by: pid, ask: involved, exempt: [] };
  return resolvePending({ ...next, pending, log: [...s.log, `${nm} juega «${SPECIAL_LABEL[sp]}».`] });
}

/** Siguiente persona a la que se pregunta por «Paso de fregar» (solo si tiene una). */
export const pendingAsk = (s: FState): string | null => {
  if (!s.pending) return null;
  return s.pending.ask.find((p) => s.hands[p].some((c) => c.sp === 'skip')) ?? null;
};

/** Respuesta a «Viene el casero» / «Tenemos visita»: jugar o no «Paso de fregar». */
export function respondSkip(s: FState, pid: string, useSkip: boolean, names: Record<string, string> = {}): FState {
  if (!s.pending || pendingAsk(s) !== pid) return s;
  let next: FState = s;
  const pending = { ...s.pending, ask: s.pending.ask.filter((p) => p !== pid) };
  if (useSkip) {
    const card = s.hands[pid].find((c) => c.sp === 'skip')!;
    next = draw(takeCard(s, pid, card.uid), pid);
    pending.exempt = [...pending.exempt, pid];
    next = { ...next, log: [...next.log, `${names[pid] ?? pid} juega «Paso de fregar» y se libra.`] };
  }
  return resolvePending({ ...next, pending }, names);
}

function resolvePending(s: FState, names: Record<string, string> = {}): FState {
  const p = s.pending!;
  if (pendingAsk(s)) return s; // aún hay alguien que puede librarse
  const n = s.order.length;
  const i = s.order.indexOf(p.by);
  const fromLeft = Array.from({ length: n - 1 }, (_, k) => s.order[(i + 1 + k) % n]);
  const takers = (p.kind === 'visitors' ? [...fromLeft, p.by] : fromLeft).filter((x) => !p.exempt.includes(x));
  // El jugador de la especial roba al acabar su turno.
  let next: FState = { ...s, pending: null };
  if (takers.length && Object.keys(s.sink).length) {
    // Por turnos, cada uno coge una carta del fregadero (la de menor número, que es lo que le conviene para el desempate).
    const left = Object.entries(next.sink).sort((a, b) => (a[1].v ?? 0) - (b[1].v ?? 0));
    const piles = { ...next.piles };
    let k = 0;
    for (const [, card] of left) {
      const who = takers[k % takers.length];
      piles[who] = [...piles[who], card];
      k++;
    }
    const discard = next.partyCard ? [...next.discard, next.partyCard] : next.discard;
    next = { ...next, sink: {}, piles, party: null, partyCard: null, discard, log: [...next.log, `Friegan: ${takers.map((x) => names[x] ?? x).join(', ')}.`] };
  } else if (!takers.length) {
    next = { ...next, log: [...next.log, 'Todos se libran: la carta no tiene efecto.'] };
  }
  // El nuevo fregadero empieza con la siguiente persona.
  return advance(draw(next, p.by), s.order.indexOf(p.by));
}

const pileSum = (pile: FCard[]) => pile.reduce((a, c) => a + (c.v ?? 0), 0);

function endRound(s: FState): FState {
  let piles = s.piles;
  const left = Object.values(s.sink);
  const log = [...s.log];
  if (left.length) {
    const min = Math.min(...s.order.map((p) => piles[p].length));
    let cand = s.order.filter((p) => piles[p].length === min);
    const minSum = Math.min(...cand.map((p) => pileSum(piles[p])));
    cand = cand.filter((p) => pileSum(piles[p]) === minSum);
    const who = cand[0];
    piles = { ...piles, [who]: [...piles[who], ...left] };
    log.push(`Quedaban ${left.length} cacharros en el fregadero: se los lleva quien tenía menos en su pila.`);
  }
  const pts = Object.fromEntries(s.order.map((p) => [p, piles[p].length]));
  const lastPileSum = Object.fromEntries(s.order.map((p) => [p, pileSum(piles[p])]));
  const roundPoints = [...s.roundPoints, pts];
  const base: FState = { ...s, piles, sink: {}, roundPoints, lastPileSum, log: [...log, `Fin de la ronda ${s.round}.`], party: null, partyCard: null, pending: null };
  if (s.round >= s.rounds) {
    const total = totals(base);
    const min = Math.min(...s.order.map((p) => total[p]));
    let w = s.order.filter((p) => total[p] === min);
    const ms = Math.min(...w.map((p) => lastPileSum[p]));
    w = w.filter((p) => lastPileSum[p] === ms);
    return { ...base, phase: 'over', winners: w };
  }
  return { ...base, phase: 'roundEnd' };
}

export const totals = (s: FState) => Object.fromEntries(s.order.map((p) => [p, s.roundPoints.reduce((a, r) => a + (r[p] ?? 0), 0)]));

export function nextRound(s: FState & { dist: Record<number, number> }, rnd = Math.random): FState & { dist: Record<number, number> } {
  if (s.phase !== 'roundEnd') return s;
  const ns = dealRound({ ...s, round: s.round + 1, log: [...s.log, `Empieza la ronda ${s.round + 1}.`] }, s.dist, rnd);
  return { ...ns, dist: s.dist };
}

// ---------------------------------------------------------------------------
// CPU
// ---------------------------------------------------------------------------
export type FMove = { t: 'place'; uid: string; r: number; c: number } | { t: 'special'; sp: Special } | { t: 'scrub' };

export function cpuMove(s: FState, pid: string): FMove {
  const sinkSize = Object.keys(s.sink).length;
  const sps = playableSpecials(s, pid);
  if (sps.includes('landlord') && sinkSize >= 3) return { t: 'special', sp: 'landlord' };
  // Coloca el cacharro más alto que quepa, en el hueco que más llene las líneas (para cerrar el paso a los demás).
  let best: { uid: string; r: number; c: number; score: number } | null = null;
  for (const card of dishes(s.hands[pid])) {
    for (const [r, c] of placements(s.sink, card.v!)) {
      let line = 0;
      for (const [k, x] of Object.entries(s.sink)) {
        const [rr, cc] = parse(k);
        if (rr === r || cc === c) line += x.v ?? 0;
      }
      const score = card.v! * 2 + line;
      if (!best || score > best.score) best = { uid: card.uid, r, c, score };
    }
  }
  if (best) return { t: 'place', uid: best.uid, r: best.r, c: best.c };
  if (sps.includes('skip')) return { t: 'special', sp: 'skip' };
  if (sps.includes('landlord') && sinkSize > 0) return { t: 'special', sp: 'landlord' };
  if (sps.includes('party') && sinkSize === 0) return { t: 'special', sp: 'party' };
  if (sinkSize === 0 && sps.length) return { t: 'special', sp: sps[0] };
  return { t: 'scrub' };
}

/** La CPU se libra siempre que puede (fregar solo suma puntos). */
export const cpuRespond = () => true;
