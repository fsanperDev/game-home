/**
 * Flip 7: With a Vengeance — motor de reglas (sin interfaz).
 *
 * Reglamento oficial (Ruleset Edition 1, The Op 2026):
 *  - 108 cartas. Números: doce 13 + el 13 de la Suerte, doce 12, once 11, diez 10, nueve 9, ocho 8,
 *    seis 7 + el Siete Desafortunado, seis 6, cinco 5, cuatro 4, tres 3, dos 2, un 1, y El Cero.
 *    Modificadores −2, −4, −6, −8, −10 y ÷2 (1 de cada). Acciones ¡Solo una más!, ¡Levanta cuatro!,
 *    Intercambio, Robo y Descarte (2 de cada).
 *  - Gana quien más puntos tenga al final de la ronda en la que alguien llega a 200.
 *
 * El estado es serializable (se guarda la partida). Las funciones públicas devuelven estados nuevos.
 */

export type ActionKind = 'jom' | 'flip4' | 'swap' | 'steal' | 'discard';
export type SpecialKind = 'zero' | 'unlucky7' | 'lucky13';

export interface VCard {
  uid: string;
  kind: 'num' | 'mod' | 'action';
  num?: number;
  special?: SpecialKind;
  minus?: number;
  half?: boolean;
  action?: ActionKind;
  /** Pieza del kit que la dibuja. */
  slot: string;
}

export interface VBoard {
  nums: VCard[];
  mods: VCard[];
  status: 'active' | 'stayed' | 'busted';
  flip7: boolean;
}

export type VTask =
  | { t: 'draw'; pid: string; src: 'deal' | 'hit' | 'jom' }
  | { t: 'flip4'; pid: string; left: number; collected: VCard[] }
  | { t: 'resolve'; pid: string; card: VCard }
  | { t: 'resolveList'; pid: string; cards: VCard[] }
  | { t: 'forceStay'; pid: string }
  | { t: 'afterTurn' }
  | { t: 'startTurns' };

export type VPending =
  /** Elegir jugador para un modificador, ¡Solo una más! o ¡Levanta cuatro!. */
  | { t: 'target'; chooser: string; card: VCard; options: string[] }
  /** Robo: elegir una carta boca arriba de otro jugador. */
  | { t: 'steal'; chooser: string; card: VCard }
  /** Intercambio: elegir dos cartas boca arriba de jugadores distintos. */
  | { t: 'swap'; chooser: string; card: VCard; first?: { pid: string; uid: string } }
  /** Descarte: elegir qué carta descarta un jugador. */
  | { t: 'discard'; chooser: string; card: VCard }
  /** Modo brutal: tras un Flip 7, sumar 15 o restar 15 a otro jugador. */
  | { t: 'brutalFlip7'; chooser: string };

export interface VOptions {
  target: number;
  brutal: boolean;
}

export interface VState {
  order: string[];
  boards: Record<string, VBoard>;
  deck: VCard[];
  discard: VCard[];
  dealer: number;
  turn: number;
  stack: VTask[];
  pending: VPending | null;
  roundOver: boolean;
  lastRound: Record<string, number> | null;
  totals: Record<string, number>;
  round: number;
  brutalPenalty: Record<string, number>;
  log: string[];
  opts: VOptions;
  gameOver: boolean;
}

export const NUMBER_COPIES: Record<number, number> = {
  13: 12, 12: 12, 11: 11, 10: 10, 9: 9, 8: 8, 7: 6, 6: 6, 5: 5, 4: 4, 3: 3, 2: 2, 1: 1,
};
export const MINUS_VALUES = [2, 4, 6, 8, 10];
export const ACTIONS: ActionKind[] = ['jom', 'flip4', 'swap', 'steal', 'discard'];

export const ACTION_NAMES: Record<ActionKind, string> = {
  jom: '¡Solo una más!',
  flip4: '¡Levanta cuatro!',
  swap: 'Intercambio',
  steal: 'Robo',
  discard: 'Descarte',
};
export const SPECIAL_NAMES: Record<SpecialKind, string> = {
  zero: 'El Cero',
  unlucky7: 'Siete Desafortunado',
  lucky13: '13 de la Suerte',
};

export function cardName(c: VCard): string {
  if (c.kind === 'num') return c.special ? SPECIAL_NAMES[c.special] : String(c.num);
  if (c.kind === 'mod') return c.half ? '÷2' : `−${c.minus}`;
  return ACTION_NAMES[c.action!];
}

function shuffle<T>(arr: T[], rnd = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function buildDeck(rnd = Math.random): VCard[] {
  const d: VCard[] = [];
  let n = 0;
  const id = () => `v${++n}`;
  for (const [v, copies] of Object.entries(NUMBER_COPIES)) {
    for (let i = 0; i < copies; i++) d.push({ uid: id(), kind: 'num', num: Number(v), slot: `num-${v}` });
  }
  d.push({ uid: id(), kind: 'num', num: 0, special: 'zero', slot: 'zero' });
  d.push({ uid: id(), kind: 'num', num: 7, special: 'unlucky7', slot: 'unlucky7' });
  d.push({ uid: id(), kind: 'num', num: 13, special: 'lucky13', slot: 'lucky13' });
  for (const m of MINUS_VALUES) d.push({ uid: id(), kind: 'mod', minus: m, slot: `minus-${m}` });
  d.push({ uid: id(), kind: 'mod', half: true, slot: 'half' });
  for (const a of ACTIONS) for (let i = 0; i < 2; i++) d.push({ uid: id(), kind: 'action', action: a, slot: `act-${a}` });
  return shuffle(d, rnd);
}

const clone = (s: VState): VState => JSON.parse(JSON.stringify(s)) as VState;
const has = (b: VBoard, sp: SpecialKind) => b.nums.some((c) => c.special === sp);
const nm = (pid: string, names?: Record<string, string>) => names?.[pid] ?? pid;
const log = (s: VState, msg: string) => (s.log = [...s.log.slice(-39), msg]);

/** Cartas de número que cuentan para el Flip 7: distintas, y con el 13 de la Suerte dos 13. */
export function flip7Count(b: VBoard): number {
  let n = new Set(b.nums.map((c) => c.num)).size;
  if (has(b, 'lucky13') && b.nums.filter((c) => c.num === 13).length >= 2) n += 1;
  return n;
}

/** ¿Te pasas al levantar esta carta? (El Siete Desafortunado nunca te hace pasarte al recibirlo.) */
export function wouldBust(b: VBoard, c: VCard): boolean {
  if (c.kind !== 'num' || c.special === 'unlucky7') return false;
  const same = b.nums.filter((x) => x.num === c.num).length;
  if (same === 0) return false;
  const lucky = has(b, 'lucky13') || c.special === 'lucky13';
  return !(c.num === 13 && lucky && same < 2);
}

/** Puntos de la ronda (pág. 6): números; ÷2 redondeando hacia abajo; restar; mínimo 0; +15 por Flip 7. */
export function roundScore(b: VBoard, opts: VOptions): number {
  const minus = b.mods.reduce((a, c) => a + (c.minus ?? 0), 0);
  if (b.status === 'busted') return opts.brutal ? -minus : 0;
  if (has(b, 'zero') && !b.flip7) return opts.brutal ? -minus : 0;
  let sum = b.nums.reduce((a, c) => a + (c.num ?? 0), 0);
  if (b.mods.some((c) => c.half)) sum = Math.floor(sum / 2);
  sum -= minus;
  if (!opts.brutal) sum = Math.max(0, sum);
  if (b.flip7) sum += 15;
  return sum;
}

export const nonBusted = (s: VState) => s.order.filter((p) => s.boards[p].status !== 'busted');

function drawCard(s: VState): VCard | null {
  if (!s.deck.length) {
    if (!s.discard.length) return null;
    s.deck = shuffle(s.discard);
    s.discard = [];
    log(s, '🔀 Se acaba el mazo: se barajan los descartes.');
  }
  return s.deck.pop() ?? null;
}

/** Una carta de número llega a un jugador: levantada (puede pasarse) o robada/intercambiada (no). */
function receiveNumber(s: VState, pid: string, c: VCard, flipped: boolean, names?: Record<string, string>) {
  const b = s.boards[pid];
  if (flipped && wouldBust(b, c)) {
    b.nums.push(c);
    b.status = 'busted';
    log(s, `💥 ${nm(pid, names)} levanta otro ${c.num} y se pasa.`);
    return;
  }
  if (c.special === 'unlucky7') {
    s.discard.push(...b.nums, ...b.mods);
    b.nums = [];
    b.mods = [];
    log(s, `😱 Siete Desafortunado: ${nm(pid, names)} descarta sus números y modificadores y se queda con el 7.`);
  }
  b.nums.push(c);
  if (c.special === 'zero') log(s, `0️⃣ El Cero para ${nm(pid, names)}: puntúa 0 salvo que haga Flip 7.`);
  if (c.special === 'lucky13') log(s, `🍀 13 de la Suerte para ${nm(pid, names)}: puede tener otro 13.`);
}

function checkFlip7(s: VState, pid: string, names?: Record<string, string>): boolean {
  const b = s.boards[pid];
  if (b.status === 'busted' || flip7Count(b) < 7) return false;
  b.flip7 = true;
  log(s, `🔥 ¡FLIP 7 de ${nm(pid, names)}! La ronda termina (+15).`);
  return true;
}

/** Cartas boca arriba de la mesa (las de quien se ha pasado están boca abajo). */
export function faceUpCards(s: VState): { pid: string; card: VCard }[] {
  const out: { pid: string; card: VCard }[] = [];
  for (const pid of nonBusted(s)) for (const c of [...s.boards[pid].nums, ...s.boards[pid].mods]) out.push({ pid, card: c });
  return out;
}

/** Al cortar la ronda, las cartas que esperaban resolverse van al descarte (no se pierden). */
function flushStack(s: VState) {
  for (const t of s.stack) {
    if (t.t === 'resolve') s.discard.push(t.card);
    if (t.t === 'resolveList') s.discard.push(...t.cards);
    if (t.t === 'flip4') s.discard.push(...t.collected);
  }
  s.stack = [];
}

function endRound(s: VState) {
  flushStack(s);
  if (s.pending && 'card' in s.pending) s.discard.push(s.pending.card);
  s.pending = null;
  s.roundOver = true;
  const pts: Record<string, number> = {};
  for (const pid of s.order) {
    pts[pid] = roundScore(s.boards[pid], s.opts) + (s.brutalPenalty[pid] ?? 0);
    s.totals[pid] = (s.totals[pid] ?? 0) + pts[pid];
  }
  s.lastRound = pts;
  if (s.order.some((p) => s.totals[p] >= s.opts.target)) s.gameOver = true;
  log(s, `🏁 Fin de la ronda ${s.round}.`);
}

function firstActiveFrom(s: VState, start: number): number {
  for (let k = 0; k < s.order.length; k++) {
    const i = (start + k) % s.order.length;
    if (s.boards[s.order[i]].status === 'active') return i;
  }
  return -1;
}

function finishFlip7(s: VState, pid: string) {
  if (s.opts.brutal && s.order.length > 1) {
    flushStack(s);
    s.pending = { t: 'brutalFlip7', chooser: pid };
    return;
  }
  endRound(s);
}

/** Ejecuta las tareas automáticas hasta que haga falta una decisión. */
export function advance(s: VState, names?: Record<string, string>): VState {
  let guard = 0;
  while (!s.pending && !s.roundOver && s.stack.length && guard++ < 1000) {
    const task = s.stack.pop()!;
    switch (task.t) {
      case 'startTurns': {
        s.turn = firstActiveFrom(s, (s.dealer + 1) % s.order.length);
        if (s.turn < 0) endRound(s);
        break;
      }
      case 'afterTurn': {
        const next = firstActiveFrom(s, (s.turn + 1) % s.order.length);
        if (next < 0) endRound(s);
        else s.turn = next;
        break;
      }
      case 'forceStay': {
        const b = s.boards[task.pid];
        if (b.status === 'active') {
          b.status = 'stayed';
          log(s, `✋ ${nm(task.pid, names)} queda plantado.`);
        }
        break;
      }
      case 'draw': {
        const b = s.boards[task.pid];
        if (b.status === 'busted') break;
        const c = drawCard(s);
        if (!c) {
          log(s, 'No quedan cartas que levantar.');
          if (b.status === 'active') b.status = 'stayed';
          break;
        }
        log(s, `🂠 ${nm(task.pid, names)} recibe ${cardName(c)}.`);
        if (c.kind === 'num') {
          receiveNumber(s, task.pid, c, true, names);
          if (checkFlip7(s, task.pid, names)) finishFlip7(s, task.pid);
        } else s.stack.push({ t: 'resolve', pid: task.pid, card: c });
        break;
      }
      case 'flip4': {
        const b = s.boards[task.pid];
        if (b.status === 'busted') {
          s.discard.push(...task.collected);
          break;
        }
        const c = task.left > 0 ? drawCard(s) : null;
        if (!c) {
          s.stack.push({ t: 'resolveList', pid: task.pid, cards: task.collected });
          break;
        }
        log(s, `🂠 ¡Levanta cuatro! ${nm(task.pid, names)} recibe ${cardName(c)}.`);
        const collected = [...task.collected];
        if (c.kind === 'num') {
          receiveNumber(s, task.pid, c, true, names);
          if (checkFlip7(s, task.pid, names)) {
            s.discard.push(...collected);
            finishFlip7(s, task.pid);
            break;
          }
        } else collected.push(c);
        s.stack.push({ t: 'flip4', pid: task.pid, left: task.left - 1, collected });
        break;
      }
      case 'resolveList': {
        if (!task.cards.length) break;
        const [first, ...rest] = task.cards;
        if (rest.length) s.stack.push({ t: 'resolveList', pid: task.pid, cards: rest });
        s.stack.push({ t: 'resolve', pid: task.pid, card: first });
        break;
      }
      case 'resolve':
        startResolve(s, task.pid, task.card, names);
        break;
    }
  }
  return s;
}

/** Empieza a resolver un modificador o una acción que ha recibido `pid`. */
function startResolve(s: VState, pid: string, card: VCard, names?: Record<string, string>) {
  const alive = nonBusted(s);
  if (card.kind === 'mod') {
    const options = s.opts.brutal ? [...s.order] : alive;
    if (options.length <= 1) return placeMod(s, options[0] ?? pid, card, names);
    s.pending = { t: 'target', chooser: pid, card, options };
    return;
  }
  const a = card.action!;
  if (a === 'jom' || a === 'flip4') {
    if (alive.length <= 1) return playTargetAction(s, alive[0] ?? pid, card, names);
    s.pending = { t: 'target', chooser: pid, card, options: alive };
    return;
  }
  const cards = faceUpCards(s);
  if (a === 'steal') {
    if (!cards.some((x) => x.pid !== pid)) return discardUseless(s, card);
    s.pending = { t: 'steal', chooser: pid, card };
    return;
  }
  if (a === 'swap') {
    if (new Set(cards.map((x) => x.pid)).size < 2) return discardUseless(s, card);
    s.pending = { t: 'swap', chooser: pid, card };
    return;
  }
  if (!cards.length) return discardUseless(s, card);
  s.pending = { t: 'discard', chooser: pid, card };
}

function discardUseless(s: VState, card: VCard) {
  s.discard.push(card);
  log(s, `${cardName(card)} no tiene cartas a las que apuntar y se descarta.`);
}

function placeMod(s: VState, target: string, card: VCard, names?: Record<string, string>) {
  s.boards[target].mods.push(card);
  log(s, `${cardName(card)} para ${nm(target, names)}.`);
}

function playTargetAction(s: VState, target: string, card: VCard, names?: Record<string, string>) {
  s.discard.push(card);
  if (card.action === 'jom') {
    log(s, `👉 ¡Solo una más! ${nm(target, names)} recibe la siguiente carta y se planta.`);
    s.stack.push({ t: 'forceStay', pid: target }, { t: 'draw', pid: target, src: 'jom' });
  } else {
    log(s, `👉 ¡Levanta cuatro! para ${nm(target, names)}.`);
    s.stack.push({ t: 'flip4', pid: target, left: 4, collected: [] });
  }
}

// ---------------------------------------------------------------------------
// Decisiones
// ---------------------------------------------------------------------------

export function chooseTarget(state: VState, target: string, names?: Record<string, string>): VState {
  const p = state.pending;
  if (!p || p.t !== 'target' || !p.options.includes(target)) return state;
  const s = clone(state);
  s.pending = null;
  if (p.card.kind === 'mod') placeMod(s, target, p.card, names);
  else playTargetAction(s, target, p.card, names);
  return advance(s, names);
}

function findCard(s: VState, pid: string, uid: string): { list: 'nums' | 'mods'; idx: number } | null {
  const b = s.boards[pid];
  if (!b || b.status === 'busted') return null;
  let idx = b.nums.findIndex((c) => c.uid === uid);
  if (idx >= 0) return { list: 'nums', idx };
  idx = b.mods.findIndex((c) => c.uid === uid);
  return idx >= 0 ? { list: 'mods', idx } : null;
}

function putCard(s: VState, pid: string, c: VCard, names?: Record<string, string>) {
  if (c.kind === 'num') receiveNumber(s, pid, c, false, names);
  else s.boards[pid].mods.push(c);
}

/** Elegir una carta de la mesa para la decisión pendiente (Robo, Descarte o Intercambio). */
export function chooseCard(state: VState, pid: string, uid: string, names?: Record<string, string>): VState {
  const p = state.pending;
  if (!p || (p.t !== 'steal' && p.t !== 'discard' && p.t !== 'swap')) return state;
  const s = clone(state);
  const at = findCard(s, pid, uid);
  if (!at) return state;
  const b = s.boards[pid];
  if (p.t === 'steal') {
    if (pid === p.chooser) return state;
    const [c] = b[at.list].splice(at.idx, 1);
    s.pending = null;
    s.discard.push(p.card);
    log(s, `🫳 ${nm(p.chooser, names)} roba ${cardName(c)} a ${nm(pid, names)}.`);
    putCard(s, p.chooser, c, names);
    if (checkFlip7(s, p.chooser, names)) finishFlip7(s, p.chooser);
    return advance(s, names);
  }
  if (p.t === 'discard') {
    const [c] = b[at.list].splice(at.idx, 1);
    s.pending = null;
    s.discard.push(p.card, c);
    log(s, `🗑️ ${nm(pid, names)} descarta ${cardName(c)}.`);
    return advance(s, names);
  }
  // Intercambio
  if (!p.first || p.first.pid === pid) {
    s.pending = { ...p, first: p.first?.uid === uid ? undefined : { pid, uid } };
    return s;
  }
  const a = findCard(s, p.first.pid, p.first.uid);
  if (!a) return state;
  const [ca] = s.boards[p.first.pid][a.list].splice(a.idx, 1);
  const bt = findCard(s, pid, uid)!;
  const [cb] = s.boards[pid][bt.list].splice(bt.idx, 1);
  s.pending = null;
  s.discard.push(p.card);
  log(s, `🔁 Intercambio: ${cardName(ca)} (${nm(p.first.pid, names)}) ↔ ${cardName(cb)} (${nm(pid, names)}).`);
  putCard(s, pid, ca, names);
  putCard(s, p.first.pid, cb, names);
  for (const who of [p.first.pid, pid]) {
    if (s.pending || s.roundOver) break;
    if (checkFlip7(s, who, names)) finishFlip7(s, who);
  }
  return advance(s, names);
}

export function chooseBrutalFlip7(state: VState, choice: { add: true } | { minusTo: string }, names?: Record<string, string>): VState {
  const p = state.pending;
  if (!p || p.t !== 'brutalFlip7') return state;
  const s = clone(state);
  s.pending = null;
  if ('minusTo' in choice && choice.minusTo !== p.chooser) {
    // Sigue siendo Flip 7 (cuenta para El Cero), pero en vez de los +15 se restan 15 al rival elegido.
    s.brutalPenalty[choice.minusTo] = (s.brutalPenalty[choice.minusTo] ?? 0) - 15;
    s.brutalPenalty[p.chooser] = (s.brutalPenalty[p.chooser] ?? 0) - 15;
    log(s, `😈 ${nm(p.chooser, names)} resta 15 a ${nm(choice.minusTo, names)}.`);
  }
  endRound(s);
  return s;
}

// ---------------------------------------------------------------------------
// Turno
// ---------------------------------------------------------------------------

export const currentPlayer = (s: VState) => s.order[s.turn];

/** Con El Cero en tu fila debes seguir levantando en tu turno. */
export const mustHit = (s: VState, pid: string) => has(s.boards[pid], 'zero');

export const isIdle = (s: VState) => !s.pending && !s.roundOver && !s.stack.length;

export function hit(state: VState, names?: Record<string, string>): VState {
  if (!isIdle(state)) return state;
  const pid = currentPlayer(state);
  if (state.boards[pid].status !== 'active') return state;
  const s = clone(state);
  s.stack.push({ t: 'afterTurn' }, { t: 'draw', pid, src: 'hit' });
  return advance(s, names);
}

export function stay(state: VState, names?: Record<string, string>): VState {
  if (!isIdle(state)) return state;
  const pid = currentPlayer(state);
  if (state.boards[pid].status !== 'active' || mustHit(state, pid)) return state;
  const s = clone(state);
  s.boards[pid].status = 'stayed';
  log(s, `✋ ${nm(pid, names)} se planta.`);
  s.stack.push({ t: 'afterTurn' });
  return advance(s, names);
}

const emptyBoard = (): VBoard => ({ nums: [], mods: [], status: 'active', flip7: false });

export function newGame(order: string[], opts: VOptions, dealer = 0, rnd = Math.random, names?: Record<string, string>): VState {
  const s: VState = {
    order,
    boards: {},
    deck: buildDeck(rnd),
    discard: [],
    dealer,
    turn: 0,
    stack: [],
    pending: null,
    roundOver: true,
    lastRound: null,
    totals: Object.fromEntries(order.map((p) => [p, 0])),
    round: 0,
    brutalPenalty: {},
    log: [],
    opts,
    gameOver: false,
  };
  return startRound(s, true, names);
}

/**
 * Nueva ronda: las cartas de la ronda anterior se apartan (no vuelven al mazo), el mazo pasa a la
 * izquierda (nuevo repartidor) y se da una carta boca arriba a cada jugador desde su izquierda.
 */
export function startRound(state: VState, first = false, names?: Record<string, string>): VState {
  const s = clone(state);
  if (!first) {
    for (const pid of s.order) s.discard.push(...s.boards[pid].nums, ...s.boards[pid].mods);
    s.dealer = (s.dealer + 1) % s.order.length;
  }
  s.round += 1;
  s.boards = Object.fromEntries(s.order.map((p) => [p, emptyBoard()]));
  s.roundOver = false;
  s.lastRound = null;
  s.brutalPenalty = {};
  s.pending = null;
  s.stack = [{ t: 'startTurns' }];
  const n = s.order.length;
  const dealOrder = Array.from({ length: n }, (_, k) => s.order[(s.dealer + 1 + k) % n]);
  for (const pid of [...dealOrder].reverse()) s.stack.push({ t: 'draw', pid, src: 'deal' });
  log(s, `🃏 Ronda ${s.round}: reparte ${nm(s.order[s.dealer], names)}.`);
  return advance(s, names);
}

export function winners(s: VState): string[] {
  const best = Math.max(...s.order.map((p) => s.totals[p]));
  return s.order.filter((p) => s.totals[p] === best);
}

// ---------------------------------------------------------------------------
// CPU
// ---------------------------------------------------------------------------

const COMPOSITION: Map<string, number> = (() => {
  const m = new Map<string, number>();
  for (const c of buildDeck(() => 0)) m.set(c.slot, (m.get(c.slot) ?? 0) + 1);
  return m;
})();

/** Probabilidad de pasarse con la siguiente carta (contando solo las cartas que no se ven). */
export function bustChance(s: VState, pid: string): number {
  const counts = new Map(COMPOSITION);
  const seen = [...s.discard];
  for (const p of s.order) seen.push(...s.boards[p].nums, ...s.boards[p].mods);
  for (const c of seen) counts.set(c.slot, (counts.get(c.slot) ?? 0) - 1);
  const b = s.boards[pid];
  let total = 0;
  let bad = 0;
  for (const [slot, n] of counts) {
    if (n <= 0) continue;
    total += n;
    const probe: VCard | null = slot.startsWith('num-')
      ? { uid: 'x', kind: 'num', num: Number(slot.slice(4)), slot }
      : slot === 'lucky13'
        ? { uid: 'x', kind: 'num', num: 13, special: 'lucky13', slot }
        : null;
    if (probe && wouldBust(b, probe)) bad += n;
  }
  return total ? bad / total : 0;
}

export function cpuWantsHit(s: VState, pid: string): boolean {
  if (mustHit(s, pid)) return true;
  const b = s.boards[pid];
  const p = bustChance(s, pid);
  const pts = roundScore(b, s.opts);
  if (s.totals[pid] + pts >= s.opts.target) return false;
  if (flip7Count(b) >= 6) return p < 0.55;
  return p < 0.3 && pts < 40;
}

const standing = (s: VState, pid: string) => s.totals[pid] + roundScore(s.boards[pid], s.opts);

/** Decisión automática de la CPU para la decisión pendiente. */
export function cpuDecide(s: VState, names?: Record<string, string>): VState {
  const p = s.pending;
  if (!p) return s;
  const me = p.chooser;
  const rivals = (list: string[]) => list.filter((x) => x !== me).sort((a, b) => standing(s, b) - standing(s, a));
  if (p.t === 'target') {
    if (p.card.kind === 'mod' || p.card.action === 'jom') return chooseTarget(s, rivals(p.options)[0] ?? p.options[0], names);
    const pick = rivals(p.options).sort((a, b) => bustChance(s, b) - bustChance(s, a))[0] ?? p.options[0];
    return chooseTarget(s, pick, names);
  }
  if (p.t === 'brutalFlip7') {
    const lead = rivals(s.order)[0];
    return chooseBrutalFlip7(s, lead && s.totals[lead] > s.totals[me] ? { minusTo: lead } : { add: true }, names);
  }
  const all = faceUpCards(s);
  const mine = s.boards[me];
  const good = (c: VCard) => c.kind === 'num' && !c.special && !mine.nums.some((x) => x.num === c.num);
  const value = (c: VCard) =>
    c.kind === 'num' ? (c.special === 'zero' ? -20 : c.special === 'unlucky7' ? -15 : c.num!) : c.half ? -12 : -(c.minus ?? 0);
  if (p.t === 'steal') {
    const opts = all
      .filter((x) => x.pid !== me)
      .sort((a, b) => (good(b.card) ? 100 : 0) + value(b.card) - ((good(a.card) ? 100 : 0) + value(a.card)));
    return opts[0] ? chooseCard(s, opts[0].pid, opts[0].card.uid, names) : s;
  }
  if (p.t === 'discard') {
    const myWorst = all.filter((x) => x.pid === me && value(x.card) < 0).sort((a, b) => value(a.card) - value(b.card))[0];
    if (myWorst) return chooseCard(s, me, myWorst.card.uid, names);
    const lead = rivals([...new Set(all.map((x) => x.pid))])[0] ?? me;
    const t = all.filter((x) => x.pid === lead).sort((a, b) => value(b.card) - value(a.card))[0] ?? all[0];
    return chooseCard(s, t.pid, t.card.uid, names);
  }
  // Intercambio: mi peor carta por la mejor de un rival (o, sin cartas propias, entre dos rivales).
  let a = all.filter((x) => x.pid === me).sort((x, y) => value(x.card) - value(y.card))[0];
  let b = all.filter((x) => x.pid !== me).sort((x, y) => (good(y.card) ? 100 : 0) + value(y.card) - ((good(x.card) ? 100 : 0) + value(x.card)))[0];
  if (!a) {
    const lead = rivals([...new Set(all.map((x) => x.pid))])[0];
    a = all.filter((x) => x.pid === lead).sort((x, y) => value(y.card) - value(x.card))[0];
    b = all.filter((x) => x.pid !== lead).sort((x, y) => value(x.card) - value(y.card))[0];
  }
  if (!a || !b) return s;
  return chooseCard(chooseCard(s, a.pid, a.card.uid, names), b.pid, b.card.uid, names);
}
