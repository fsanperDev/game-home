/**
 * La Cuenta — motor de reglas (sin interfaz), según el reglamento (2Tomatoes Games, 2.ª edición, 2025).
 *
 *  - 100 cartas: 48 de tapa (vegetal, carne y pescado, cada una con su precio), 10 de vino y 42 especiales:
 *    8 Plato quemado (−20 €), 4 Cambio de sentido, 4 Premium, 5 Toilette, 10 Café, 1 Tarta de cumpleaños (40 €),
 *    3 A medias, 1 A pachas y 6 Propina. Tapas de la caja: de cada tipo, 2 cartas de 10, 20, 30, 40, 50, 60, 70 y 100 €.
 *  - 3 a 8 participantes. Ahorros iniciales: 3 → 900 €, 4 → 1.000 €, 5 → 1.100 €, 6 → 1.200 €, 7 → 1.300 €, 8 → 1.400 €.
 *    Se reparten 5 cartas. Empieza quien haya pagado una cuenta más recientemente.
 *  - Cada bar es una ronda. En tu turno juegas 1 carta y no robas. Cada tipo de tapa tiene una pila que se abre con
 *    cualquier precio; las siguientes, del mismo tipo y de igual o mayor precio. Siempre puedes jugar un vino.
 *  - Si no puedes jugar, pides la cuenta. También puedes pedirla en cualquier momento si ya se han jugado en la ronda
 *    tantas cartas como participantes.
 *  - Al pedir la cuenta, quien quiera juega sus cartas de después de la cuenta. Luego quien la pidió suma los precios de
 *    todas las cartas jugadas y lo paga de sus ahorros (si sale negativo, no se paga nada).
 *  - Si se jugaron menos cartas que participantes, quien pagó descarta toda su mano y no aumenta. Si se jugaron al
 *    menos tantas, descarta las que no quiera y aumenta su mano en 1 (nadie por encima de 10 cartas). Todos roban hasta
 *    5 + sus aumentos. Empieza la siguiente ronda quien pagó; si no puede jugar nada, descarta su mano, roba y empieza.
 *  - Vino: se agrupan en conjuntos de hasta 5 (30 €, 60 €, 120 €, 180 €, 240 €); el 6.º empieza otro conjunto.
 *  - Plato quemado: sobre una pila de tapas sin mirar su precio; ese tipo queda bloqueado el resto de la ronda.
 *    Cambio de sentido: invierte el orden el resto de la ronda. Premium: se juega junto a una tapa o un plato
 *    quemado y dobla su valor. Toilette: vas al baño hasta tu próximo turno (nadie te puede escoger, no juegas,
 *    no pagas ni pides la cuenta). Café: solo si hay al menos una tapa de cada tipo; el resto de la ronda no se pueden
 *    jugar vinos, tapas, platos quemados, cambios de sentido ni la tarta. Tarta de cumpleaños: el resto de la ronda no
 *    estás obligado a jugar y no puedes pagar ni pedir la cuenta.
 *    Después de pedir la cuenta: A medias (eliges a alguien que no esté en el baño ni de cumpleaños; paga la mitad y tú
 *    la otra; solo tú aumentas), A pachas (se divide entre todos menos quien esté en el baño o de cumpleaños; solo tú
 *    aumentas), Propina (se suma el precio de la tapa más barata).
 *  - La partida acaba cuando a alguien se le acaban los ahorros: gana quien tenga más (empate: se comparte).
 */

export type TapaType = 'veg' | 'meat' | 'fish';
export type SpecialKind = 'burnt' | 'reverse' | 'premium' | 'toilet' | 'coffee' | 'cake' | 'half' | 'split' | 'tip';

export interface CCard {
  uid: string;
  k: 'tapa' | 'wine' | SpecialKind;
  t?: TapaType;
  price?: number;
}

export const TYPES: TapaType[] = ['veg', 'meat', 'fish'];
export const TYPE_LABEL: Record<TapaType, string> = { veg: 'vegetal', meat: 'carne', fish: 'pescado' };
export const SPECIAL_COUNTS: Record<SpecialKind, number> = { burnt: 8, reverse: 4, premium: 4, toilet: 5, coffee: 10, cake: 1, half: 3, split: 1, tip: 6 };
export const SPECIAL_LABEL: Record<SpecialKind, string> = {
  burnt: 'Plato quemado',
  reverse: 'Cambio de sentido',
  premium: 'Premium',
  toilet: 'Toilette',
  coffee: 'Café',
  cake: 'Tarta de cumpleaños',
  half: 'A medias',
  split: 'A pachas',
  tip: 'Propina',
};
export const WINE_COUNT = 10;
export const TAPA_TOTAL = 48;
export const BURNT_PRICE = -20;
export const CAKE_PRICE = 40;
export const WINE_SET_PRICE = [0, 30, 60, 120, 180, 240];
export const SAVINGS: Record<number, number> = { 3: 900, 4: 1000, 5: 1100, 6: 1200, 7: 1300, 8: 1400 };
export const BASE_HAND = 5;
export const MAX_HAND = 10;
export const AFTER_BILL: SpecialKind[] = ['half', 'split', 'tip'];

export const cardLabel = (c: CCard) => (c.k === 'tapa' ? `${TYPE_LABEL[c.t!]} ${c.price} €` : c.k === 'wine' ? 'Vino' : SPECIAL_LABEL[c.k]);

/** Reparto de tapas: «tipo-precio» → número de cartas (p. ej. «meat-30»: 4). */
export type TapaComposition = Record<string, number>;
export const tapaTotal = (c: TapaComposition) => Object.values(c).reduce((a, b) => a + Math.max(0, Math.round(b || 0)), 0);

export function buildDeck(tapas: TapaComposition): CCard[] {
  const d: CCard[] = [];
  for (const [key, n] of Object.entries(tapas)) {
    const [t, p] = key.split('-');
    for (let i = 0; i < Math.round(n || 0); i++) d.push({ uid: `tapa-${key}-${i}`, k: 'tapa', t: t as TapaType, price: Number(p) });
  }
  for (let i = 0; i < WINE_COUNT; i++) d.push({ uid: `wine-${i}`, k: 'wine' });
  for (const [k, n] of Object.entries(SPECIAL_COUNTS) as [SpecialKind, number][]) for (let i = 0; i < n; i++) d.push({ uid: `${k}-${i}`, k });
  return d;
}

export interface Played {
  pid: string;
  card: CCard;
  /** Premium jugado junto a esta carta. */
  premium?: CCard;
  /** Pila en la que se jugó (tapas y platos quemados). */
  pile?: TapaType;
}

export interface Bill {
  asker: string;
  /** Cartas jugadas en la ronda cuando se pidió (para saber si se aumenta la mano). */
  playedCount: number;
  /** Ronda de cartas de después de la cuenta: a quién le toca decidir. */
  askIdx: number;
  passes: number;
  split: { by: string; kind: 'half' | 'split'; with?: string } | null;
  tips: number;
  afterCards: Played[];
}

export interface CState {
  order: string[];
  savings: Record<string, number>;
  hands: Record<string, CCard[]>;
  increases: Record<string, number>;
  deck: CCard[];
  discard: CCard[];
  round: number;
  turn: number;
  dir: 1 | -1;
  played: Played[];
  piles: Record<TapaType, Played[]>;
  blocked: Record<TapaType, boolean>;
  closed: boolean; // café
  toilet: string[];
  birthday: string | null;
  bill: Bill | null;
  /** Quien ha pagado y tiene que elegir qué cartas descartar. */
  refresh: { pid: string; mayIncrease: boolean } | null;
  phase: 'play' | 'bill' | 'refresh' | 'over';
  lastBill?: { total: number; shares: Record<string, number>; asker: string; detail: string[] };
  log: string[];
  tapas: TapaComposition;
}

function shuffle<T>(a: T[], rnd = Math.random): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

const emptyPiles = (): Record<TapaType, Played[]> => ({ veg: [], meat: [], fish: [] });
const noBlocks = (): Record<TapaType, boolean> => ({ veg: false, meat: false, fish: false });
export const currentPlayer = (s: CState) => s.order[s.turn];
const idxOf = (s: CState, pid: string) => s.order.indexOf(pid);
const nameOf = (names: Record<string, string>, p: string) => names[p] ?? p;
/** Fichas de aumento de mano (20 en la caja): una cara +1 y la otra +2. */
export const INCREASE_TOKENS = 20;
/**
 * Fichas de un jugador según sus aumentos: cada aumento es coger una ficha nueva (cara +1) o dar la vuelta a una
 * que ya tenga (pasa a +2). Así 1 → [+1], 2 → [+2], 3 → [+2, +1]…
 */
export const increaseTokens = (n: number): (1 | 2)[] => [...Array<2>(Math.floor(n / 2)).fill(2), ...(n % 2 ? [1 as const] : [])];
/** Fichas que quedan junto a la mesa. */
export const tokensLeft = (s: CState) => INCREASE_TOKENS - s.order.reduce((a, p) => a + increaseTokens(s.increases[p] ?? 0).length, 0);
export const handLimit = (s: CState, pid: string) => Math.min(MAX_HAND, BASE_HAND + (s.increases[pid] ?? 0));

function drawTo(s: CState, pid: string, rnd: () => number): CState {
  let deck = [...s.deck];
  let discard = [...s.discard];
  const hand = [...s.hands[pid]];
  while (hand.length < handLimit(s, pid)) {
    if (!deck.length) {
      if (!discard.length) break;
      deck = shuffle(discard, rnd);
      discard = [];
    }
    hand.push(deck.shift()!);
  }
  return { ...s, deck, discard, hands: { ...s.hands, [pid]: hand } };
}

export function newGame(order: string[], opts: { tapas: TapaComposition; starter?: number }, rnd = Math.random): CState {
  if (order.length < 3 || order.length > 8) throw new Error('La Cuenta se juega de 3 a 8 participantes');
  if (tapaTotal(opts.tapas) !== TAPA_TOTAL) throw new Error('El reparto de tapas tiene que sumar 48 cartas');
  const deck = shuffle(buildDeck(opts.tapas), rnd);
  const hands: Record<string, CCard[]> = {};
  for (const p of order) hands[p] = deck.splice(0, BASE_HAND);
  const s: CState = {
    order,
    savings: Object.fromEntries(order.map((p) => [p, SAVINGS[order.length]])),
    hands,
    increases: Object.fromEntries(order.map((p) => [p, 0])),
    deck,
    discard: [],
    round: 1,
    turn: opts.starter ?? 0,
    dir: 1,
    played: [],
    piles: emptyPiles(),
    blocked: noBlocks(),
    closed: false,
    toilet: [],
    birthday: null,
    bill: null,
    refresh: null,
    phase: 'play',
    log: ['Primer bar.'],
    tapas: opts.tapas,
  };
  return ensureStarterCanPlay(s, rnd);
}

const topOf = (s: CState, t: TapaType) => {
  const pile = s.piles[t];
  for (let i = pile.length - 1; i >= 0; i--) if (pile[i].card.k === 'tapa') return pile[i].card;
  return null;
};

/** ¿Se puede jugar esta carta ahora (sin contar la premium)? Con pila elegida para tapas y platos quemados. */
export function canPlayCard(s: CState, pid: string, c: CCard, pile?: TapaType): boolean {
  if (s.phase !== 'play' || currentPlayer(s) !== pid) return false;
  const closedOut = s.closed && ['wine', 'tapa', 'burnt', 'reverse', 'cake'].includes(c.k);
  if (closedOut) return false;
  switch (c.k) {
    case 'tapa': {
      if (s.blocked[c.t!]) return false;
      const top = topOf(s, c.t!);
      return !top || c.price! >= top.price!;
    }
    case 'wine':
    case 'reverse':
    case 'toilet':
    case 'cake':
      return true;
    case 'burnt': {
      const t = pile;
      if (t) return !s.blocked[t] && s.piles[t].some((x) => x.card.k === 'tapa');
      return TYPES.some((x) => !s.blocked[x] && s.piles[x].some((y) => y.card.k === 'tapa'));
    }
    case 'coffee':
      return TYPES.every((t) => s.piles[t].some((x) => x.card.k === 'tapa'));
    case 'premium':
      // Va junto a una tapa o un plato quemado que se pueda jugar.
      return s.hands[pid].some((o) => o.uid !== c.uid && (o.k === 'tapa' || o.k === 'burnt') && canPlayCard(s, pid, o));
    default:
      return false; // las de después de la cuenta
  }
}

export const canPlayAny = (s: CState, pid: string) => s.hands[pid].some((c) => canPlayCard(s, pid, c));

/** ¿Puede pedir la cuenta? */
export function canAskBill(s: CState, pid: string): boolean {
  if (s.phase !== 'play' || s.toilet.includes(pid) || s.birthday === pid) return false;
  if (s.played.length >= s.order.length) return true;
  return currentPlayer(s) === pid && !canPlayAny(s, pid);
}

/** ¿Puede pasar sin jugar? (solo quien está de cumpleaños). */
export const canPass = (s: CState, pid: string) => s.phase === 'play' && currentPlayer(s) === pid && s.birthday === pid;

function nextTurn(s: CState): CState {
  const n = s.order.length;
  const turn = (((s.turn + s.dir) % n) + n) % n;
  const pid = s.order[turn];
  // Vuelve del baño al llegar su turno.
  return { ...s, turn, toilet: s.toilet.filter((p) => p !== pid) };
}

/** Si quien empieza la ronda no puede jugar ninguna carta, descarta su mano, roba y vuelve a empezar. */
function ensureStarterCanPlay(s: CState, rnd: () => number): CState {
  let st = s;
  const pid = currentPlayer(st);
  for (let k = 0; k < 6 && !canPlayAny(st, pid); k++) {
    st = { ...st, discard: [...st.discard, ...st.hands[pid]], hands: { ...st.hands, [pid]: [] }, log: [...st.log, 'Quien empieza no puede jugar nada: descarta su mano y roba.'] };
    st = drawTo(st, pid, rnd);
  }
  return st;
}

export interface PlayOpts {
  pile?: TapaType;
  premium?: string;
}

export function play(s: CState, pid: string, uid: string, o: PlayOpts = {}, names: Record<string, string> = {}): CState {
  const card = s.hands[pid]?.find((c) => c.uid === uid);
  if (!card || !canPlayCard(s, pid, card, o.pile)) return s;
  if (card.k === 'premium') return s; // la premium se juega junto a la tapa o el plato quemado
  const prem = o.premium ? s.hands[pid].find((c) => c.uid === o.premium && c.k === 'premium') : undefined;
  if (o.premium && (!prem || (card.k !== 'tapa' && card.k !== 'burnt'))) return s;
  const pile = card.k === 'tapa' ? card.t : card.k === 'burnt' ? (o.pile ?? TYPES.find((t) => canPlayCard(s, pid, card, t))) : undefined;
  const entry: Played = { pid, card, premium: prem, pile };
  let st: CState = {
    ...s,
    hands: { ...s.hands, [pid]: s.hands[pid].filter((c) => c.uid !== uid && c.uid !== prem?.uid) },
    played: [...s.played, entry, ...(prem ? [{ pid, card: prem }] : [])],
    log: [...s.log, `${nameOf(names, pid)} juega ${cardLabel(card)}${prem ? ' con Premium' : ''}${card.k === 'burnt' && pile ? ` sobre ${TYPE_LABEL[pile]}` : ''}.`],
  };
  if (pile) st = { ...st, piles: { ...st.piles, [pile]: [...st.piles[pile], entry] } };
  if (card.k === 'burnt' && pile) st = { ...st, blocked: { ...st.blocked, [pile]: true } };
  if (card.k === 'reverse') st = { ...st, dir: (st.dir * -1) as 1 | -1 };
  if (card.k === 'toilet') st = { ...st, toilet: [...st.toilet, pid] };
  if (card.k === 'cake') st = { ...st, birthday: pid };
  if (card.k === 'coffee') st = { ...st, closed: true };
  return nextTurn(st);
}

/** Quien está de cumpleaños puede pasar sin jugar. */
export function pass(s: CState, pid: string, names: Record<string, string> = {}): CState {
  if (!canPass(s, pid)) return s;
  return nextTurn({ ...s, log: [...s.log, `${nameOf(names, pid)} pasa (¡es su cumpleaños!).`] });
}

/** Importe actual de la cuenta (sin propinas aún). */
export function billTotal(s: CState, tips = 0): { total: number; detail: string[] } {
  let total = 0;
  const detail: string[] = [];
  let tapas = 0;
  let burnt = 0;
  let wines = 0;
  let cake = 0;
  for (const p of s.played) {
    const mult = p.premium ? 2 : 1;
    if (p.card.k === 'tapa') tapas += p.card.price! * mult;
    else if (p.card.k === 'burnt') burnt += BURNT_PRICE * mult;
    else if (p.card.k === 'wine') wines++;
    else if (p.card.k === 'cake') cake += CAKE_PRICE;
  }
  let winePrice = 0;
  for (let left = wines; left > 0; left -= 5) winePrice += WINE_SET_PRICE[Math.min(5, left)];
  total = tapas + burnt + winePrice + cake;
  if (tapas) detail.push(`Tapas ${tapas} €`);
  if (burnt) detail.push(`Platos quemados ${burnt} €`);
  if (wines) detail.push(`${wines} ${wines === 1 ? 'vino' : 'vinos'} ${winePrice} €`);
  if (cake) detail.push(`Tarta ${cake} €`);
  if (tips) {
    const cheapest = Math.min(...s.played.filter((p) => p.card.k === 'tapa').map((p) => p.card.price!));
    const tip = Number.isFinite(cheapest) ? cheapest * tips : 0;
    total += tip;
    if (tip) detail.push(`Propina ${tip} €`);
  }
  return { total, detail };
}

export function askBill(s: CState, pid: string, names: Record<string, string> = {}): CState {
  if (!canAskBill(s, pid)) return s;
  return {
    ...s,
    phase: 'bill',
    bill: { asker: pid, playedCount: s.played.length, askIdx: idxOf(s, pid), passes: 0, split: null, tips: 0, afterCards: [] },
    log: [...s.log, `${nameOf(names, pid)} pide la cuenta (${billTotal(s).total} € por ahora).`],
  };
}

/** Quién decide ahora si juega una carta de después de la cuenta. */
export const billDecider = (s: CState) => (s.phase === 'bill' && s.bill ? s.order[s.bill.askIdx] : null);

/** Cartas de después de la cuenta que puede jugar alguien. */
export function afterBillOptions(s: CState, pid: string): CCard[] {
  if (s.phase !== 'bill' || s.toilet.includes(pid)) return [];
  // Quien está de cumpleaños no puede pagar: no puede ir a medias ni a pachas (sí dejar propina).
  return s.hands[pid].filter((c) => AFTER_BILL.includes(c.k as SpecialKind) && !(s.birthday === pid && c.k !== 'tip'));
}

/** Con quién se puede ir a medias. */
export const halfTargets = (s: CState, pid: string) => s.order.filter((p) => p !== pid && !s.toilet.includes(p) && s.birthday !== p);

function advanceBill(s: CState, passed: boolean): CState {
  const b = s.bill!;
  const passes = passed ? b.passes + 1 : 0;
  const n = s.order.length;
  const next: CState = { ...s, bill: { ...b, passes, askIdx: (((b.askIdx + s.dir) % n) + n) % n } };
  // Cuando nadie quiere jugar más, se paga.
  if (passes >= n) return settle(next);
  return next;
}

export function billPass(s: CState, pid: string): CState {
  if (billDecider(s) !== pid) return s;
  return advanceBill(s, true);
}

export function billPlay(s: CState, pid: string, uid: string, target?: string, names: Record<string, string> = {}): CState {
  if (billDecider(s) !== pid) return s;
  const card = afterBillOptions(s, pid).find((c) => c.uid === uid);
  if (!card) return s;
  const b = s.bill!;
  let bill: Bill = { ...b, afterCards: [...b.afterCards, { pid, card }] };
  let msg = '';
  if (card.k === 'tip') {
    bill = { ...bill, tips: bill.tips + 1 };
    msg = `${nameOf(names, pid)} deja Propina.`;
  } else if (card.k === 'half') {
    const t = target && halfTargets(s, pid).includes(target) ? target : null;
    if (!t) return s;
    bill = { ...bill, split: { by: pid, kind: 'half', with: t } };
    msg = `${nameOf(names, pid)} juega A medias con ${nameOf(names, t)}.`;
  } else if (card.k === 'split') {
    bill = { ...bill, split: { by: pid, kind: 'split' } };
    msg = `${nameOf(names, pid)} juega A pachas: se paga entre todos.`;
  }
  const st: CState = { ...s, bill, hands: { ...s.hands, [pid]: s.hands[pid].filter((c) => c.uid !== uid) }, log: [...s.log, msg] };
  return advanceBill(st, false);
}

function settle(s: CState): CState {
  const b = s.bill!;
  const { total: raw, detail } = billTotal(s, b.tips);
  const total = Math.max(0, raw);
  const shares: Record<string, number> = {};
  let refresher = b.asker;
  if (b.split?.kind === 'half' && b.split.with) {
    shares[b.split.by] = total / 2;
    shares[b.split.with] = total / 2;
    refresher = b.split.by;
  } else if (b.split?.kind === 'split') {
    const payers = s.order.filter((p) => !s.toilet.includes(p) && s.birthday !== p);
    for (const p of payers) shares[p] = total / payers.length;
    refresher = b.split.by;
  } else shares[b.asker] = total;
  const savings = { ...s.savings };
  for (const [p, v] of Object.entries(shares)) savings[p] = Math.round((savings[p] - v) * 100) / 100;
  const discard = [...s.discard, ...s.played.map((p) => p.card), ...b.afterCards.map((p) => p.card)];
  const broke = s.order.some((p) => savings[p] <= 0);
  const base: CState = {
    ...s,
    savings,
    discard,
    lastBill: { total, shares, asker: b.asker, detail },
    log: [...s.log, `La cuenta: ${total} € (${detail.join(', ') || 'nada'}).`],
  };
  if (broke) return { ...base, phase: 'over', bill: null };
  return { ...base, phase: 'refresh', refresh: { pid: refresher, mayIncrease: b.playedCount >= s.order.length }, bill: b };
}

/** Quien pagó elige qué cartas descarta (si se jugaron menos cartas que participantes, descarta toda la mano). */
export function finishRefresh(s: CState, discardUids: string[], rnd = Math.random, names: Record<string, string> = {}): CState {
  if (s.phase !== 'refresh' || !s.refresh) return s;
  const { pid, mayIncrease } = s.refresh;
  const toDrop = mayIncrease ? s.hands[pid].filter((c) => discardUids.includes(c.uid)) : s.hands[pid];
  const increases = { ...s.increases };
  // Coger una ficha nueva necesita que quede alguna; dar la vuelta a una de +1, no.
  const n = increases[pid] ?? 0;
  const canFlip = n % 2 === 1;
  if (mayIncrease && handLimit(s, pid) < MAX_HAND && (canFlip || tokensLeft(s) > 0)) increases[pid] = n + 1;
  let st: CState = {
    ...s,
    increases,
    hands: { ...s.hands, [pid]: s.hands[pid].filter((c) => !toDrop.some((d) => d.uid === c.uid)) },
    discard: [...s.discard, ...toDrop],
    log: [
      ...s.log,
      !mayIncrease
        ? `${nameOf(names, pid)} descarta toda su mano (se jugaron pocas cartas).`
        : increases[pid] === n
          ? `${nameOf(names, pid)} descarta ${toDrop.length} (su mano ya es de ${MAX_HAND} cartas).`
          : `${nameOf(names, pid)} descarta ${toDrop.length} y aumenta su mano: ${canFlip ? 'da la vuelta a su ficha de +1 (ahora +2)' : 'coge una ficha de +1'}.`,
    ],
  };
  // Todos roban hasta su límite, empezando por quien pagó.
  const start = idxOf(st, pid);
  for (let k = 0; k < st.order.length; k++) st = drawTo(st, st.order[(start + k) % st.order.length], rnd);
  st = {
    ...st,
    round: st.round + 1,
    turn: start,
    dir: 1,
    played: [],
    piles: emptyPiles(),
    blocked: noBlocks(),
    closed: false,
    toilet: [],
    birthday: null,
    bill: null,
    refresh: null,
    phase: 'play',
    log: [...st.log, `Siguiente bar (ronda ${st.round + 1}). Empieza ${nameOf(names, pid)}.`],
  };
  return ensureStarterCanPlay(st, rnd);
}

export function winners(s: CState): string[] {
  const best = Math.max(...s.order.map((p) => s.savings[p]));
  return s.order.filter((p) => s.savings[p] === best);
}

// ---------------------------------------------------------------------------
// CPU
// ---------------------------------------------------------------------------
export type CMove = { t: 'play'; uid: string; pile?: TapaType; premium?: string } | { t: 'bill' } | { t: 'pass' };

export function cpuMove(s: CState, pid: string): CMove {
  const total = billTotal(s).total;
  // Pide la cuenta pronto si sale barata (así renueva la mano y puede aumentarla).
  if (canAskBill(s, pid) && s.played.length >= s.order.length && total <= 20 * s.order.length) return { t: 'bill' };
  const hand = s.hands[pid];
  const ok = hand.filter((c) => c.k !== 'premium' && canPlayCard(s, pid, c));
  if (!ok.length) return canPass(s, pid) ? { t: 'pass' } : { t: 'bill' };
  // Prefiere cerrar tipos caros con plato quemado, luego tapas baratas, luego el resto; el vino al final.
  const score = (c: CCard) => (c.k === 'burnt' ? 50 : c.k === 'toilet' ? 45 : c.k === 'cake' ? 40 : c.k === 'reverse' ? 20 : c.k === 'tapa' ? 30 - c.price! / 10 : c.k === 'coffee' ? 10 : c.k === 'wine' ? 5 : 0);
  const best = [...ok].sort((a, b) => score(b) - score(a))[0];
  if (best.k === 'burnt') {
    const pile = [...TYPES].filter((t) => canPlayCard(s, pid, best, t)).sort((a, b) => (topOf(s, b)?.price ?? 0) - (topOf(s, a)?.price ?? 0))[0];
    return { t: 'play', uid: best.uid, pile };
  }
  return { t: 'play', uid: best.uid };
}

/** Después de la cuenta: quien la pidió intenta repartirla; los demás dejan propina. */
export function cpuBill(s: CState, pid: string): { uid: string; target?: string } | null {
  const opts = afterBillOptions(s, pid);
  const b = s.bill!;
  const payer = b.split ? (b.split.kind === 'half' ? [b.split.by, b.split.with] : ['*']) : [b.asker];
  const iPay = payer.includes(pid) || payer.includes('*');
  if (iPay && !b.split) {
    const split = opts.find((c) => c.k === 'split');
    if (split) return { uid: split.uid };
    const half = opts.find((c) => c.k === 'half');
    if (half) {
      const t = halfTargets(s, pid).sort((a, c) => s.savings[c] - s.savings[a])[0];
      if (t) return { uid: half.uid, target: t };
    }
  }
  if (!iPay) {
    const tip = opts.find((c) => c.k === 'tip');
    if (tip) return { uid: tip.uid };
  }
  return null;
}

/** Al renovar, la CPU se queda con tapas baratas y especiales útiles. */
export function cpuRefreshDiscards(s: CState, pid: string): string[] {
  return s.hands[pid].filter((c) => (c.k === 'tapa' && c.price! >= 50) || c.k === 'coffee').map((c) => c.uid);
}
