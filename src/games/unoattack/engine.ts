/**
 * UNO Attack! — motor de reglas (sin interfaz), según las instrucciones (Mattel, T8219).
 *
 *  - 112 cartas: 1 a 9 dos veces en cada color (azul, verde, rojo, amarillo), 8 Doble manotazo (2 por color),
 *    4 Reversa, 8 Salta (2 por color), 8 Tira un color (2 por color), 4 comodines multicolor, 4 comodines de ataque,
 *    3 personalizables (se decide antes cuántas usar: de 0 a 3) y 1 Cuádruple manotazo.
 *    (Las instrucciones dicen «4 cartas Reversa» y 112 en total; con eso sale una Reversa por color.)
 *  - 7 cartas por jugador; una carta empieza la pila para tirar; el resto va al lanzador. 2 a 10 jugadores.
 *  - Reparte quien saca el número más alto; empieza quien está a su izquierda y se sigue a la izquierda.
 *  - Hay que hacer coincidir número, color o símbolo, o bajar un comodín (se pueden bajar siempre).
 *    Si no tienes carta, le das un manotazo al lanzador: si no sale nada, pasa el turno; si salen cartas, a tu mano.
 *    También puedes pasar aunque tengas carta: das un manotazo y se acaba tu turno.
 *  - Reversa: cambia el sentido. Salta: el siguiente pierde el turno. Tira un color: bajas todas las cartas de ese
 *    color de tu mano. Doble manotazo: el siguiente pulsa 2 veces y pierde el turno. Cuádruple manotazo: el siguiente
 *    pulsa 4 veces y pierde el turno; además es comodín (eliges color). Comodín multicolor: eliges color.
 *    Comodín de ataque: eliges color y a un jugador, que pulsa 2 veces; sigue el siguiente a quien lo jugó.
 *    Personalizable: comodín (eliges color); la regla de la casa la aplicáis vosotros.
 *  - UNO: con una carta, hay que decir «UNO»; si te pillan sin decirlo, pulsas 2 veces.
 *  - Si sale una carta a medias, se la queda quien pulsó (aquí se da por salida).
 *  - Puntos: el ganador suma las cartas que les quedan a los demás (números su valor; Reversa, Salta y
 *    Doble manotazo 20; Tira un color 30; Cuádruple manotazo 40; comodines 50). Gana el primero en llegar a 500.
 *  - 2 jugadores: Reversa = Salta; con Salta o Reversa vuelves a jugar; tras Doble manotazo vuelve tu turno.
 *  - El lanzador no está en el manual (es una máquina): aquí se simula con probabilidad y número de cartas ajustables.
 */

export type UColor = 'blue' | 'green' | 'red' | 'yellow';
export type UKind = 'num' | 'reverse' | 'skip' | 'discard' | 'hit2' | 'wild' | 'attack' | 'custom' | 'hit4';

export interface UCard {
  uid: string;
  kind: UKind;
  color?: UColor;
  n?: number;
}

export const COLORS: UColor[] = ['blue', 'green', 'red', 'yellow'];
export const COLOR_LABEL: Record<UColor, string> = { blue: 'azul', green: 'verde', red: 'rojo', yellow: 'amarillo' };
export const KIND_LABEL: Record<UKind, string> = {
  num: 'Número',
  reverse: 'Reversa',
  skip: 'Salta',
  discard: 'Tira un color',
  hit2: 'Doble manotazo',
  wild: 'Comodín multicolor',
  attack: 'Comodín de ataque',
  custom: 'Comodín personalizable',
  hit4: 'Cuádruple manotazo',
};
export const isWild = (c: UCard) => c.kind === 'wild' || c.kind === 'attack' || c.kind === 'custom' || c.kind === 'hit4';
export const label = (c: UCard) => (c.kind === 'num' ? `${c.n} ${COLOR_LABEL[c.color!]}` : c.color ? `${KIND_LABEL[c.kind]} ${COLOR_LABEL[c.color]}` : KIND_LABEL[c.kind]);

export function points(c: UCard): number {
  if (c.kind === 'num') return c.n!;
  if (c.kind === 'reverse' || c.kind === 'skip' || c.kind === 'hit2') return 20;
  if (c.kind === 'discard') return 30;
  if (c.kind === 'hit4') return 40;
  return 50;
}

export function buildDeck(customCards = 0): UCard[] {
  const d: UCard[] = [];
  for (const color of COLORS) {
    for (let n = 1; n <= 9; n++) for (let k = 0; k < 2; k++) d.push({ uid: `${color}-${n}-${k}`, kind: 'num', color, n });
    for (const kind of ['hit2', 'skip', 'discard'] as const) for (let k = 0; k < 2; k++) d.push({ uid: `${color}-${kind}-${k}`, kind, color });
    d.push({ uid: `${color}-reverse`, kind: 'reverse', color });
  }
  for (let k = 0; k < 4; k++) d.push({ uid: `wild-${k}`, kind: 'wild' }, { uid: `attack-${k}`, kind: 'attack' });
  for (let k = 0; k < Math.max(0, Math.min(3, customCards)); k++) d.push({ uid: `custom-${k}`, kind: 'custom' });
  d.push({ uid: 'hit4', kind: 'hit4' });
  return d;
}

export interface Launcher {
  /** Probabilidad de que dispare en cada manotazo (0..1). */
  chance: number;
  /** Máximo de cartas por disparo (sale entre 1 y este número). */
  maxCards: number;
}

export interface UState {
  order: string[];
  hands: Record<string, UCard[]>;
  launcher: UCard[];
  discard: UCard[];
  color: UColor;
  dir: 1 | -1;
  turn: number;
  dealer: number;
  /** Quien ha bajado la penúltima carta y aún no ha dicho UNO (se le puede pillar). */
  unoPending: string | null;
  saidUno: Record<string, boolean>;
  /** Hace falta que el jugador elija color (y, con el ataque, a quién). */
  choose: { pid: string; card: UCard; attack: boolean } | null;
  scores: Record<string, number>;
  target: number;
  phase: 'play' | 'handEnd' | 'over';
  handWinner?: string;
  handPoints?: number;
  log: string[];
  /** Último manotazo, para enseñarlo: quién, cuántas pulsaciones y cuántas cartas salieron. */
  lastHit?: { pid: string; presses: number; cards: number };
  opts: { customCards: number; launcher: Launcher };
  hand: number;
}

function shuffle<T>(a: T[], rnd = Math.random): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

const n = (s: UState) => s.order.length;
const at = (s: UState, i: number) => ((i % n(s)) + n(s)) % n(s);
const step = (s: UState, k = 1) => at(s, s.turn + s.dir * k);
export const currentPlayer = (s: UState) => s.order[s.turn];

/** Pulsa el lanzador `presses` veces: cada vez puede disparar entre 1 y maxCards cartas. */
function hit(s: UState, pid: string, presses: number, rnd: () => number, names: Record<string, string>): UState {
  let launcher = [...s.launcher];
  let discard = [...s.discard];
  const got: UCard[] = [];
  for (let k = 0; k < presses; k++) {
    if (rnd() >= s.opts.launcher.chance) continue;
    const count = 1 + Math.floor(rnd() * Math.max(1, s.opts.launcher.maxCards));
    for (let c = 0; c < count; c++) {
      if (!launcher.length) {
        // Se baraja la pila para tirar (menos la carta de arriba) y se vuelve a cargar el lanzador.
        if (discard.length <= 1) break;
        const top = discard[discard.length - 1];
        launcher = shuffle(discard.slice(0, -1), rnd);
        discard = [top];
      }
      got.push(launcher.shift()!);
    }
  }
  const nm = names[pid] ?? pid;
  return {
    ...s,
    launcher,
    discard,
    hands: { ...s.hands, [pid]: [...s.hands[pid], ...got] },
    saidUno: got.length ? { ...s.saidUno, [pid]: false } : s.saidUno,
    lastHit: { pid, presses, cards: got.length },
    log: [...s.log, `${nm} da ${presses === 1 ? 'un manotazo' : `${presses} manotazos`} al lanzador: ${got.length ? `salen ${got.length} ${got.length === 1 ? 'carta' : 'cartas'}` : 'no sale nada'}.`],
  };
}

/** Aplica el efecto de la primera carta que se voltea. */
function applyFirstCard(s: UState, rnd: () => number, names: Record<string, string>): UState {
  const top = s.discard[s.discard.length - 1];
  const left = at(s, s.dealer + 1);
  let st: UState = { ...s, turn: left, dir: 1 };
  if (top.kind === 'reverse') return { ...st, dir: -1, turn: s.dealer };
  if (top.kind === 'skip') return { ...st, turn: at(st, left + 1) };
  if (top.kind === 'hit2' || top.kind === 'hit4') {
    st = hit(st, st.order[left], top.kind === 'hit2' ? 2 : 4, rnd, names);
    return { ...st, turn: at(st, left + 1) };
  }
  if (isWild(top)) return { ...st, choose: { pid: st.order[left], card: top, attack: false } };
  return st;
}

function deal(s: UState, rnd: () => number, names: Record<string, string>): UState {
  const deck = shuffle(buildDeck(s.opts.customCards), rnd);
  const hands: Record<string, UCard[]> = {};
  for (const p of s.order) hands[p] = deck.splice(0, 7);
  const first = deck.shift()!;
  const base: UState = {
    ...s,
    hands,
    launcher: deck,
    discard: [first],
    color: first.color ?? 'red',
    dir: 1,
    unoPending: null,
    saidUno: {},
    choose: null,
    phase: 'play',
    handWinner: undefined,
    handPoints: undefined,
    lastHit: undefined,
    log: [...s.log, `Mano ${s.hand}: reparte ${names[s.order[s.dealer]] ?? s.order[s.dealer]}. Primera carta: ${label(first)}.`],
  };
  return applyFirstCard(base, rnd, names);
}

export function newGame(order: string[], opts: { customCards: number; launcher: Launcher; target?: number; dealer?: number }, rnd = Math.random, names: Record<string, string> = {}): UState {
  if (order.length < 2 || order.length > 10) throw new Error('UNO Attack! se juega de 2 a 10 jugadores');
  const s: UState = {
    order,
    hands: {},
    launcher: [],
    discard: [],
    color: 'red',
    dir: 1,
    turn: 0,
    dealer: opts.dealer ?? 0,
    unoPending: null,
    saidUno: {},
    choose: null,
    scores: Object.fromEntries(order.map((p) => [p, 0])),
    target: opts.target ?? 500,
    phase: 'play',
    log: [],
    opts: { customCards: opts.customCards, launcher: opts.launcher },
    hand: 1,
  };
  return deal(s, rnd, names);
}

export function canPlay(s: UState, c: UCard): boolean {
  const top = s.discard[s.discard.length - 1];
  if (isWild(c)) return true;
  if (c.color === s.color) return true;
  if (c.kind === 'num' && top.kind === 'num' && c.n === top.n) return true;
  if (c.kind !== 'num' && !isWild(top) && c.kind === top.kind) return true;
  return false;
}

export const playable = (s: UState, pid: string) => s.hands[pid].filter((c) => canPlay(s, c));

/** Pasar al siguiente (k = 1) o saltar (k = 2). */
function advance(s: UState, k = 1): UState {
  return { ...s, turn: step(s, k) };
}

function endHand(s: UState, winner: string, names: Record<string, string> = {}): UState {
  const pts = s.order.filter((p) => p !== winner).reduce((a, p) => a + s.hands[p].reduce((x, c) => x + points(c), 0), 0);
  const scores = { ...s.scores, [winner]: s.scores[winner] + pts };
  const over = scores[winner] >= s.target;
  return { ...s, scores, handWinner: winner, handPoints: pts, phase: over ? 'over' : 'handEnd', log: [...s.log, `Se acaba la mano: gana ${names[winner] ?? winner} y suma ${pts} puntos.`] };
}

/** «¡UNO!»: el jugador lo dice (antes o justo después de bajar la penúltima carta). */
export function sayUno(s: UState, pid: string): UState {
  return { ...s, saidUno: { ...s.saidUno, [pid]: true }, unoPending: s.unoPending === pid ? null : s.unoPending };
}

/** Otro jugador pilla a quien no ha dicho UNO: pulsa 2 veces. */
export function catchUno(s: UState, by: string, rnd = Math.random, names: Record<string, string> = {}): UState {
  const p = s.unoPending;
  if (!p || p === by || s.hands[p].length !== 1) return s;
  const next = hit({ ...s, unoPending: null, log: [...s.log, `${names[by] ?? by} pilla a ${names[p] ?? p} sin decir «UNO».`] }, p, 2, rnd, names);
  return next;
}

/** Efecto de una carta de color tras jugarla (y a quién le toca después). */
function resolveAfter(s: UState, pid: string, card: UCard, rnd: () => number, names: Record<string, string>, attackTarget?: string): UState {
  const two = n(s) === 2;
  let st = s;
  if (st.hands[pid].length === 0 && card.kind !== 'attack') return endHand(st, pid, names);
  switch (card.kind) {
    case 'reverse':
      if (two) return st; // con 2 jugadores es como Salta: vuelves a jugar
      st = { ...st, dir: (st.dir * -1) as 1 | -1 };
      return advance(st);
    case 'skip':
      if (two) return st;
      return advance(st, 2);
    case 'hit2':
    case 'hit4': {
      const victim = st.order[step(st)];
      st = hit(st, victim, card.kind === 'hit2' ? 2 : 4, rnd, names);
      if (two) return st; // vuelve a tocarle a quien la jugó
      return advance(st, 2);
    }
    case 'attack': {
      const victim = attackTarget ?? st.order[step(st)];
      st = hit(st, victim, 2, rnd, names);
      if (st.hands[pid].length === 0) return endHand(st, pid, names);
      return advance(st);
    }
    default:
      return advance(st);
  }
}

export function play(s: UState, pid: string, uid: string, rnd = Math.random, names: Record<string, string> = {}): UState {
  if (s.phase !== 'play' || s.choose || currentPlayer(s) !== pid) return s;
  const card = s.hands[pid].find((c) => c.uid === uid);
  if (!card || !canPlay(s, card)) return s;
  let hand = s.hands[pid].filter((c) => c.uid !== uid);
  const placed: UCard[] = [];
  if (card.kind === 'discard') {
    // Bajas todas las cartas de ese color, con «Tira un color» encima.
    placed.push(...hand.filter((c) => c.color === card.color));
    hand = hand.filter((c) => c.color !== card.color);
  }
  placed.push(card);
  const nm = names[pid] ?? pid;
  let st: UState = {
    ...s,
    hands: { ...s.hands, [pid]: hand },
    discard: [...s.discard, ...placed],
    color: card.color ?? s.color,
    lastHit: undefined,
    unoPending: hand.length === 1 && !s.saidUno[pid] ? pid : null,
    log: [...s.log, `${nm} baja ${label(card)}${placed.length > 1 ? ` y ${placed.length - 1} cartas más de ese color` : ''}.`],
  };
  if (hand.length !== 1) st = { ...st, saidUno: { ...st.saidUno, [pid]: false } };
  if (isWild(card)) return { ...st, choose: { pid, card, attack: card.kind === 'attack' } };
  return resolveAfter(st, pid, card, rnd, names);
}

/** Tras un comodín: el color elegido (y, con el ataque, el jugador atacado). */
export function chooseColor(s: UState, pid: string, color: UColor, target?: string, rnd = Math.random, names: Record<string, string> = {}): UState {
  if (!s.choose || s.choose.pid !== pid) return s;
  const { card } = s.choose;
  const st: UState = { ...s, color, choose: null, log: [...s.log, `${names[pid] ?? pid} elige el color ${COLOR_LABEL[color]}.`] };
  // Comodín al voltear la primera carta: el jugador elige y juega él.
  if (s.discard.length === 1 && s.discard[0].uid === card.uid) return st;
  if (card.kind === 'attack') {
    const t = target && target !== pid && s.order.includes(target) ? target : s.order[step(s)];
    return resolveAfter({ ...st, log: [...st.log, `${names[pid] ?? pid} ataca a ${names[t] ?? t}.`] }, pid, card, rnd, names, t);
  }
  return resolveAfter(st, pid, card, rnd, names);
}

/** Manotazo voluntario o por no tener carta: pulsa una vez y se acaba el turno. */
export function slap(s: UState, pid: string, rnd = Math.random, names: Record<string, string> = {}): UState {
  if (s.phase !== 'play' || s.choose || currentPlayer(s) !== pid) return s;
  const st = hit({ ...s, unoPending: null }, pid, 1, rnd, names);
  return advance(st);
}

export function nextHand(s: UState, rnd = Math.random, names: Record<string, string> = {}): UState {
  if (s.phase !== 'handEnd') return s;
  return deal({ ...s, hand: s.hand + 1, dealer: at(s, s.dealer + 1) }, rnd, names);
}

// ---------------------------------------------------------------------------
// CPU
// ---------------------------------------------------------------------------
export function cpuTurn(s: UState, pid: string): { t: 'play'; uid: string } | { t: 'slap' } {
  const ps = playable(s, pid);
  if (!ps.length) return { t: 'slap' };
  // Primero cartas de color (las de acción antes), los comodines al final.
  const score = (c: UCard) => (isWild(c) ? -10 : c.kind === 'discard' ? 5 + s.hands[pid].filter((x) => x.color === c.color).length : c.kind === 'num' ? c.n! / 10 : 3);
  const best = [...ps].sort((a, b) => score(b) - score(a))[0];
  return { t: 'play', uid: best.uid };
}

export function cpuColor(s: UState, pid: string): UColor {
  const count = (c: UColor) => s.hands[pid].filter((x) => x.color === c).length;
  return [...COLORS].sort((a, b) => count(b) - count(a))[0];
}

/** A quién ataca la CPU: a quien menos cartas tenga. */
export function cpuAttackTarget(s: UState, pid: string): string {
  return s.order.filter((p) => p !== pid).sort((a, b) => s.hands[a].length - s.hands[b].length)[0];
}
