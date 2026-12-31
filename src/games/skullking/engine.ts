/**
 * Skull King — motor de reglas (sin interfaz), según el reglamento (Grandpa Beck's Games / Devir, 2023).
 *
 *  - Cartas de 4 palos del 1 al 14: loro (verde), cofre (amarillo), mapa (morado) y bandera pirata (negro, triunfo).
 *  - Especiales: 5 piratas, 1 tigresa (pirata o huida, a elección), 1 Skull King, 2 sirenas, 5 huidas.
 *  - Expansión opcional: 2 botines, 1 Kraken, 1 Ballena Blanca.
 *  - 10 manos: en la mano N se reparten N cartas (si no llegan para todos, se repite el número que quepa).
 *    Al empezar cada mano se baraja todo el mazo. El repartidor rota a la izquierda; abre quien está a su izquierda.
 *  - Envite simultáneo: número exacto de bazas que crees que ganarás.
 *  - Servir al palo: la primera carta numerada fija el palo; si tienes carta de ese palo debes jugarla
 *    (si juegas una carta numerada). Las especiales se pueden jugar siempre.
 *    Si se abre con huida, tigresa como huida o botín, fija el palo el siguiente. Si se abre con sirena,
 *    pirata, Skull King, tigresa como pirata, Kraken o Ballena, no hay palo en esa baza.
 *  - Gana la baza: sirena si hay Skull King (aunque haya piratas); si no, Skull King; si no, el primer pirata;
 *    si no, la primera sirena; si no, el triunfo más alto; si no, la más alta del palo. Si todo son huidas
 *    (o tigresa como huida, o botín), gana la primera carta jugada.
 *  - Kraken: la baza se descarta; abre la siguiente quien la habría ganado.
 *    Ballena Blanca: las especiales no pueden ganar; gana el número más alto sin importar el palo (empate: el primero).
 *    Si solo hay especiales, la baza se descarta y abre la siguiente quien jugó la Ballena.
 *    Si se juegan los dos, solo cuenta el segundo; el primero se convierte en una huida.
 *  - Botín: te alías con quien lo captura; si los dos lográis el envite, +20 cada uno.
 *  - Recuento de Skull King: envite ≥1 acertado → 20 por baza; fallado → −10 por baza de diferencia.
 *    Envite 0 acertado → 10 × cartas repartidas; fallado → −10 × cartas repartidas.
 *    Bonificaciones (solo si aciertas): 14 de color 10, 14 negro 20, sirena capturada por pirata 20,
 *    pirata capturado por Skull King 30, Skull King capturado por sirena 40.
 *  - Recuento del Bribón: potencial 10 × cartas; exacto todo; fallo por 1 la mitad; por 2 o más nada (bonificaciones igual).
 *    Opcional: metralla (bribón normal) o bala de cañón (exacto 15 × cartas; si fallas, nada).
 *  - 2 jugadores: Barbagrís juega una tercera mano: siempre en segundo lugar (o abre si ganó la baza anterior),
 *    con la carta de arriba de su mano, sin servir al palo; no envida ni puntúa; su tigresa es huida.
 *    Los dos jugadores se alternan para abrir cada mano.
 */

export type Suit = 'green' | 'yellow' | 'purple' | 'black';
export type SpecialKind = 'pirate' | 'tigress' | 'skull' | 'mermaid' | 'escape' | 'loot' | 'kraken' | 'whale';

export interface KCard {
  uid: string;
  suit?: Suit;
  n?: number;
  sp?: SpecialKind;
}

export interface Played {
  pid: string;
  card: KCard;
  /** Para la tigresa: cómo se juega. */
  as?: 'pirate' | 'escape';
}

export type Scoring = 'skull' | 'rascal' | 'rascal_cannon';

export interface KOptions {
  scoring: Scoring;
  kraken: boolean;
  whale: boolean;
  loot: boolean;
}

export const GHOST = '__barbagris__';
export const SUITS: Suit[] = ['green', 'yellow', 'purple', 'black'];
export const SUIT_LABEL: Record<Suit, string> = { green: 'Loro', yellow: 'Cofre', purple: 'Mapa', black: 'Bandera pirata' };
export const SP_LABEL: Record<SpecialKind, string> = {
  pirate: 'Pirata',
  tigress: 'Tigresa',
  skull: 'Skull King',
  mermaid: 'Sirena',
  escape: 'Huida',
  loot: 'Botín',
  kraken: 'Kraken',
  whale: 'Ballena Blanca',
};
export const PIRATE_NAMES = ['Rosie de Laney', 'El bandido Bendt', 'Bribón de Roatán', 'Juanita Jade', 'Harry, el Gigante'];

export function cardLabel(c: KCard, as?: 'pirate' | 'escape') {
  if (c.suit) return `${c.n} ${SUIT_LABEL[c.suit]}`;
  if (c.sp === 'tigress' && as) return `Tigresa (${as === 'pirate' ? 'pirata' : 'huida'})`;
  return SP_LABEL[c.sp!];
}

export function buildDeck(o: Pick<KOptions, 'kraken' | 'whale' | 'loot'>): KCard[] {
  const d: KCard[] = [];
  for (const s of SUITS) for (let n = 1; n <= 14; n++) d.push({ uid: `${s}-${n}`, suit: s, n });
  for (let i = 0; i < 5; i++) d.push({ uid: `pirate-${i}`, sp: 'pirate' });
  d.push({ uid: 'tigress', sp: 'tigress' }, { uid: 'skull', sp: 'skull' });
  for (let i = 0; i < 2; i++) d.push({ uid: `mermaid-${i}`, sp: 'mermaid' });
  for (let i = 0; i < 5; i++) d.push({ uid: `escape-${i}`, sp: 'escape' });
  if (o.loot) for (let i = 0; i < 2; i++) d.push({ uid: `loot-${i}`, sp: 'loot' });
  if (o.kraken) d.push({ uid: 'kraken', sp: 'kraken' });
  if (o.whale) d.push({ uid: 'whale', sp: 'whale' });
  return d;
}

export interface KRoundResult {
  hand: number;
  cards: number;
  bids: Record<string, number>;
  won: Record<string, number>;
  bidPoints: Record<string, number>;
  bonus: Record<string, number>;
  total: Record<string, number>;
  cannon?: Record<string, boolean>;
}

export interface KState {
  /** Jugadores reales en orden de mesa. */
  order: string[];
  opts: KOptions;
  hand: number; // 1..10
  cards: number; // cartas repartidas en esta mano
  dealer: number; // índice en order
  hands: Record<string, KCard[]>;
  bids: Record<string, number | undefined>;
  cannon: Record<string, boolean | undefined>;
  phase: 'bid' | 'cannon' | 'play' | 'trickEnd' | 'handEnd' | 'over';
  trick: Played[];
  /** Orden de juego de la baza en curso. */
  trickOrder: string[];
  leader: string;
  won: Record<string, number>;
  bonus: Record<string, number>;
  /** Alianzas por botín: [quien jugó el botín, quien lo capturó]. */
  alliances: [string, string][];
  lastTrick?: { cards: Played[]; winner: string | null; note: string };
  scores: Record<string, number>;
  history: KRoundResult[];
  log: string[];
  /** Solo con 2 jugadores: Barbagrís. */
  ghost: boolean;
  /** Abre la mano quien toca (con 2 jugadores se alternan). */
  opener: string;
}

function shuffle<T>(a: T[], rnd = Math.random): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

export const deckSizeFor = (o: Pick<KOptions, 'kraken' | 'whale' | 'loot'>) => 70 + (o.loot ? 2 : 0) + (o.kraken ? 1 : 0) + (o.whale ? 1 : 0);

/** Cartas que se reparten en la mano N (si no llegan para todos, se repite el máximo posible). */
export function cardsForHand(hand: number, players: number, o: Pick<KOptions, 'kraken' | 'whale' | 'loot'>) {
  const seats = players === 2 ? 3 : players;
  return Math.min(hand, Math.floor(deckSizeFor(o) / seats));
}

function deal(s: KState, rnd: () => number): KState {
  const cards = cardsForHand(s.hand, s.order.length, s.opts);
  const deck = shuffle(buildDeck(s.opts), rnd);
  const hands: Record<string, KCard[]> = {};
  const seats = s.ghost ? [...s.order, GHOST] : s.order;
  for (const p of seats) hands[p] = deck.splice(0, cards);
  const opener = s.ghost ? s.order[(s.hand - 1) % 2] : s.order[(s.dealer + 1) % s.order.length];
  return {
    ...s,
    cards,
    hands,
    bids: {},
    cannon: {},
    phase: 'bid',
    trick: [],
    trickOrder: [],
    leader: opener,
    opener,
    won: Object.fromEntries(s.order.map((p) => [p, 0])),
    bonus: Object.fromEntries(s.order.map((p) => [p, 0])),
    alliances: [],
    lastTrick: undefined,
  };
}

export function newGame(order: string[], opts: KOptions, firstDealer = 0, rnd = Math.random): KState {
  if (order.length < 2 || order.length > 8) throw new Error('Skull King se juega de 2 a 8 jugadores');
  const s: KState = {
    order,
    opts,
    hand: 1,
    cards: 1,
    dealer: firstDealer,
    hands: {},
    bids: {},
    cannon: {},
    phase: 'bid',
    trick: [],
    trickOrder: [],
    leader: order[0],
    won: {},
    bonus: {},
    alliances: [],
    scores: Object.fromEntries(order.map((p) => [p, 0])),
    history: [],
    log: [],
    ghost: order.length === 2,
    opener: order[0],
  };
  return { ...deal(s, rnd), log: ['Mano 1: se reparte 1 carta.'] };
}

export const allBid = (s: KState) => s.order.every((p) => s.bids[p] !== undefined);

export function setBid(s: KState, pid: string, bid: number): KState {
  if (s.phase !== 'bid') return s;
  return { ...s, bids: { ...s.bids, [pid]: Math.max(0, Math.min(s.cards, Math.round(bid))) } };
}

/** Se revelan los envites a la vez (y, con balas de cañón, se pasa a elegir munición). */
export function revealBids(s: KState, names: Record<string, string> = {}): KState {
  if (s.phase !== 'bid' || !allBid(s)) return s;
  const txt = s.order.map((p) => `${names[p] ?? p} ${s.bids[p]}`).join(', ');
  const log = [...s.log, `¡Ron! ¡Ron! ¡Ron! Envites: ${txt}.`];
  if (s.opts.scoring === 'rascal_cannon') return { ...s, phase: 'cannon', log };
  return startTrick({ ...s, log }, s.leader);
}

export function setCannon(s: KState, pid: string, cannon: boolean): KState {
  if (s.phase !== 'cannon') return s;
  const next = { ...s, cannon: { ...s.cannon, [pid]: cannon } };
  if (s.order.every((p) => next.cannon[p] !== undefined)) return startTrick(next, s.leader);
  return next;
}

function startTrick(s: KState, leader: string): KState {
  let trickOrder: string[];
  if (s.ghost) {
    // Barbagrís juega siempre en segundo lugar, salvo que haya ganado la baza anterior (entonces abre).
    const [a, b] = s.order;
    if (leader === GHOST) trickOrder = [GHOST, s.opener, s.opener === a ? b : a];
    else trickOrder = [leader, GHOST, leader === a ? b : a];
  } else {
    const i = s.order.indexOf(leader);
    trickOrder = s.order.map((_, k) => s.order[(i + k) % s.order.length]);
  }
  return { ...s, phase: 'play', trick: [], trickOrder, leader };
}

export const currentPlayer = (s: KState) => (s.phase === 'play' ? s.trickOrder[s.trick.length] : null);

const isEscapeLike = (p: Played) => p.card.sp === 'escape' || p.card.sp === 'loot' || (p.card.sp === 'tigress' && p.as === 'escape');

/** Palo a seguir de la baza (null si no hay). */
export function leadSuit(trick: Played[]): Suit | null {
  for (const p of trick) {
    if (isEscapeLike(p)) continue;
    return p.card.suit ?? null; // si la primera que no es huida es un personaje o criatura, no hay palo
  }
  return null;
}

/** Cartas que puede jugar un jugador ahora. */
export function legalCards(s: KState, pid: string): KCard[] {
  const hand = s.hands[pid] ?? [];
  if (pid === GHOST) return hand.slice(0, 1);
  const ls = leadSuit(s.trick);
  if (!ls) return hand;
  const hasSuit = hand.some((c) => c.suit === ls);
  if (!hasSuit) return hand;
  return hand.filter((c) => !c.suit || c.suit === ls);
}

/** Ganador de una baza sin criaturas (índice en la baza). */
function normalWinner(trick: Played[]): number {
  const idx = (f: (p: Played) => boolean) => trick.findIndex(f);
  const mermaid = idx((p) => p.card.sp === 'mermaid');
  const skull = idx((p) => p.card.sp === 'skull');
  const pirate = idx((p) => p.card.sp === 'pirate' || (p.card.sp === 'tigress' && p.as === 'pirate'));
  if (skull >= 0 && mermaid >= 0) return mermaid;
  if (skull >= 0) return skull;
  if (pirate >= 0) return pirate;
  if (mermaid >= 0) return mermaid;
  let best = -1;
  trick.forEach((p, i) => {
    if (p.card.suit === 'black' && (best < 0 || p.card.n! > trick[best].card.n!)) best = i;
  });
  if (best >= 0) return best;
  const ls = leadSuit(trick);
  if (ls) {
    trick.forEach((p, i) => {
      if (p.card.suit === ls && (best < 0 || p.card.n! > trick[best].card.n!)) best = i;
    });
    if (best >= 0) return best;
  }
  return 0; // todo huidas: gana la primera carta jugada
}

export interface TrickOutcome {
  /** Índice ganador en la baza, o null si se descarta. */
  winner: number | null;
  /** Quien abre la siguiente baza. */
  nextLeader: string;
  creature: 'kraken' | 'whale' | null;
  note: string;
}

export function resolveTrick(trick: Played[]): TrickOutcome {
  const ki = trick.findIndex((p) => p.card.sp === 'kraken');
  const wi = trick.findIndex((p) => p.card.sp === 'whale');
  let creature: 'kraken' | 'whale' | null = null;
  if (ki >= 0 && wi >= 0) creature = ki > wi ? 'kraken' : 'whale';
  else if (ki >= 0) creature = 'kraken';
  else if (wi >= 0) creature = 'whale';
  // La criatura derrotada (la primera) se convierte en una huida.
  const asEscape = (i: number): Played => ({ ...trick[i], card: { ...trick[i].card, sp: 'escape' } });
  const t = trick.map((p, i) => ((creature === 'kraken' && i === wi) || (creature === 'whale' && i === ki) ? asEscape(i) : p));
  if (creature === 'kraken') {
    const w = normalWinner(t.map((p) => (p.card.sp === 'kraken' ? { ...p, card: { ...p.card, sp: 'escape' as const } } : p)));
    return { winner: null, nextLeader: t[w].pid, creature, note: 'El Kraken destruye la baza: nadie la gana.' };
  }
  if (creature === 'whale') {
    let best = -1;
    t.forEach((p, i) => {
      if (p.card.n !== undefined && (best < 0 || p.card.n > t[best].card.n!)) best = i;
    });
    const whaleIdx = trick.findIndex((p) => p.card.sp === 'whale');
    if (best < 0) return { winner: null, nextLeader: trick[whaleIdx].pid, creature, note: 'La Ballena Blanca: solo había especiales y la baza se descarta.' };
    return { winner: best, nextLeader: t[best].pid, creature, note: 'La Ballena Blanca: gana el número más alto, sin importar el palo.' };
  }
  const w = normalWinner(t);
  return { winner: w, nextLeader: t[w].pid, creature: null, note: '' };
}

/** Bonificaciones de la baza para su ganador. */
export function trickBonus(trick: Played[], winnerIdx: number, creature: TrickOutcome['creature']): number {
  let b = 0;
  for (const p of trick) {
    if (p.card.n === 14) b += p.card.suit === 'black' ? 20 : 10;
  }
  if (creature === 'whale') return b; // con la Ballena, las especiales están destruidas
  const w = trick[winnerIdx];
  const winnerIsPirate = w.card.sp === 'pirate' || (w.card.sp === 'tigress' && w.as === 'pirate');
  if (winnerIsPirate) b += 20 * trick.filter((p) => p.card.sp === 'mermaid').length;
  if (w.card.sp === 'skull') b += 30 * trick.filter((p) => p.card.sp === 'pirate' || (p.card.sp === 'tigress' && p.as === 'pirate')).length;
  if (w.card.sp === 'mermaid' && trick.some((p) => p.card.sp === 'skull')) b += 40;
  return b;
}

export function play(s: KState, pid: string, uid: string, as?: 'pirate' | 'escape', names: Record<string, string> = {}): KState {
  if (s.phase !== 'play' || currentPlayer(s) !== pid) return s;
  const card = legalCards(s, pid).find((c) => c.uid === uid);
  if (!card) return s;
  const tigAs = card.sp === 'tigress' ? (pid === GHOST ? 'escape' : (as ?? 'pirate')) : undefined;
  const trick = [...s.trick, { pid, card, as: tigAs }];
  const hands = { ...s.hands, [pid]: s.hands[pid].filter((c) => c.uid !== uid) };
  const next: KState = { ...s, trick, hands };
  if (trick.length < s.trickOrder.length) return next;
  // Baza completa
  const out = resolveTrick(trick);
  const won = { ...s.won };
  const bonus = { ...s.bonus };
  const alliances = [...s.alliances];
  let winnerPid: string | null = null;
  if (out.winner !== null) {
    winnerPid = trick[out.winner].pid;
    if (winnerPid !== GHOST) {
      won[winnerPid] += 1;
      bonus[winnerPid] += trickBonus(trick, out.winner, out.creature);
    }
    for (const p of trick) if (p.card.sp === 'loot' && p.pid !== winnerPid && p.pid !== GHOST && winnerPid !== GHOST) alliances.push([p.pid, winnerPid]);
  }
  const nm = (p: string) => (p === GHOST ? 'Barbagrís' : (names[p] ?? p));
  const note = out.note || (winnerPid ? `${nm(winnerPid)} gana la baza.` : '');
  return {
    ...next,
    won,
    bonus,
    alliances,
    phase: 'trickEnd',
    leader: out.nextLeader,
    lastTrick: { cards: trick, winner: winnerPid, note: out.winner !== null && out.note ? `${out.note} ${nm(winnerPid!)} gana la baza.` : note },
    log: [...s.log, `${trick.map((p) => `${nm(p.pid)}: ${cardLabel(p.card, p.as)}`).join(' · ')} → ${out.winner !== null ? `${nm(winnerPid!)} gana` : 'baza descartada'}.`],
  };
}

/** Tras enseñar la baza, sigue la mano o se puntúa. */
export function continueAfterTrick(s: KState): KState {
  if (s.phase !== 'trickEnd') return s;
  if (s.order.some((p) => s.hands[p].length > 0)) return startTrick({ ...s, lastTrick: s.lastTrick }, s.leader);
  return scoreHand(s);
}

export function handPoints(o: KOptions, cards: number, bid: number, won: number, bonus: number, cannon?: boolean): { bidPoints: number; bonus: number } {
  const diff = Math.abs(bid - won);
  if (o.scoring === 'skull') {
    if (diff === 0) return { bidPoints: bid === 0 ? 10 * cards : 20 * bid, bonus };
    return { bidPoints: bid === 0 ? -10 * cards : -10 * diff, bonus: 0 };
  }
  if (o.scoring === 'rascal_cannon' && cannon) return diff === 0 ? { bidPoints: 15 * cards, bonus } : { bidPoints: 0, bonus: 0 };
  const pot = 10 * cards;
  if (diff === 0) return { bidPoints: pot, bonus };
  if (diff === 1) return { bidPoints: pot / 2, bonus: bonus / 2 };
  return { bidPoints: 0, bonus: 0 };
}

function scoreHand(s: KState): KState {
  const bids = Object.fromEntries(s.order.map((p) => [p, s.bids[p] ?? 0]));
  const bonusAll = { ...s.bonus };
  // Botín: si los dos aliados aciertan, +20 cada uno.
  for (const [a, b] of s.alliances) {
    if (bids[a] === s.won[a] && bids[b] === s.won[b]) {
      bonusAll[a] += 20;
      bonusAll[b] += 20;
    }
  }
  const bidPoints: Record<string, number> = {};
  const bonus: Record<string, number> = {};
  const total: Record<string, number> = {};
  const scores = { ...s.scores };
  for (const p of s.order) {
    const r = handPoints(s.opts, s.cards, bids[p], s.won[p], bonusAll[p], s.cannon[p]);
    bidPoints[p] = r.bidPoints;
    bonus[p] = r.bonus;
    total[p] = r.bidPoints + r.bonus;
    scores[p] += total[p];
  }
  const res: KRoundResult = { hand: s.hand, cards: s.cards, bids, won: { ...s.won }, bidPoints, bonus, total, cannon: s.opts.scoring === 'rascal_cannon' ? (s.cannon as Record<string, boolean>) : undefined };
  return { ...s, scores, history: [...s.history, res], phase: s.hand >= 10 ? 'over' : 'handEnd', log: [...s.log, `Fin de la mano ${s.hand}.`] };
}

export function nextHand(s: KState, rnd = Math.random): KState {
  if (s.phase !== 'handEnd') return s;
  const dealer = (s.dealer + 1) % s.order.length;
  const ns = deal({ ...s, hand: s.hand + 1, dealer }, rnd);
  return { ...ns, log: [...s.log, `Mano ${ns.hand}: se reparten ${ns.cards} cartas.`] };
}

export const winners = (s: KState) => {
  const best = Math.max(...s.order.map((p) => s.scores[p]));
  return s.order.filter((p) => s.scores[p] === best);
};

// ---------------------------------------------------------------------------
// CPU
// ---------------------------------------------------------------------------
function strength(c: KCard): number {
  if (c.sp === 'skull') return 0.9;
  if (c.sp === 'pirate' || c.sp === 'tigress') return 0.8;
  if (c.sp === 'mermaid') return 0.6;
  if (c.sp === 'kraken' || c.sp === 'escape' || c.sp === 'loot' || c.sp === 'whale') return 0;
  if (c.suit === 'black') return 0.25 + c.n! * 0.05;
  return c.n! >= 12 ? 0.35 : c.n! >= 10 ? 0.15 : 0;
}

export function cpuBid(s: KState, pid: string): number {
  const e = s.hands[pid].reduce((a, c) => a + strength(c), 0);
  return Math.max(0, Math.min(s.cards, Math.round(e)));
}

/** ¿Ganaría esta carta la baza tal como va ahora? */
function wouldWin(s: KState, pid: string, c: KCard, as?: 'pirate' | 'escape'): boolean {
  const t = [...s.trick, { pid, card: c, as }];
  const o = resolveTrick(t);
  return o.winner === t.length - 1;
}

export function cpuPlay(s: KState, pid: string): { uid: string; as?: 'pirate' | 'escape' } {
  const legal = legalCards(s, pid);
  if (pid === GHOST) return { uid: legal[0].uid, as: 'escape' };
  const need = (s.bids[pid] ?? 0) - s.won[pid];
  type Opt = { c: KCard; as?: 'pirate' | 'escape' };
  const opts: Opt[] = legal.flatMap((c): Opt[] => (c.sp === 'tigress' ? [{ c, as: 'pirate' }, { c, as: 'escape' }] : [{ c }]));
  const rank = (x: { c: KCard; as?: 'pirate' | 'escape' }) => (x.c.sp === 'tigress' && x.as === 'escape' ? 0 : strength(x.c)) + (x.c.n ?? 0) / 100;
  if (need > 0) {
    // Quiere ganar: la carta más floja que gane.
    const winning = opts.filter((x) => wouldWin(s, pid, x.c, x.as)).sort((a, b) => rank(a) - rank(b));
    if (winning.length) return { uid: winning[0].c.uid, as: winning[0].as };
    const low = [...opts].sort((a, b) => rank(a) - rank(b))[0];
    return { uid: low.c.uid, as: low.as };
  }
  // No quiere ganar: la carta más fuerte que pierda; si todas ganan, la más floja.
  const losing = opts.filter((x) => !wouldWin(s, pid, x.c, x.as)).sort((a, b) => rank(b) - rank(a));
  const pick = losing[0] ?? [...opts].sort((a, b) => rank(a) - rank(b))[0];
  return { uid: pick.c.uid, as: pick.as };
}
