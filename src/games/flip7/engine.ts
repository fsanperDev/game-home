/**
 * Flip 7 — motor de reglas (sin interfaz), según el reglamento en español de la caja.
 *
 *  - 94 cartas: 79 de Número (doce 12, once 11 … un 1 y un 0), 6 de Mejora (+2, +4, +6, +8, +10 y ×2)
 *    y 9 de Acción (3 Bloqueo, 3 Vida Extra, 3 Saca Tres). Las copias se pueden cambiar en Piezas.
 *  - Empezando a la izquierda del Repartidor, cada persona elige en su turno PASAR (se planta) o ¡UNA MÁS!.
 *  - Número repetido: falla (0 puntos). 7 números distintos: Flip 7, la ronda acaba y suma 15 extra.
 *  - Bloqueo: quien lo recibe elige a una persona que siga jugando (si solo queda él, a sí mismo); se planta.
 *  - Vida Extra: se coloca delante; salva de un número repetido (se descartan las dos). Máximo una por persona:
 *    la segunda se da a otra persona que siga jugando y no tenga; si no hay, se descarta.
 *  - Saca Tres: se juega contra una persona que siga jugando (incluida quien la recibe). Recibe 3 cartas;
 *    para si falla o hace Flip 7. Una Vida Extra entre ellas se usa normal; Bloqueo y Saca Tres se activan
 *    DESPUÉS de las tres cartas (solo si no ha fallado).
 *  - Fin del juego: al acabar una ronda en la que alguien llega a 200. Gana quien más tenga; si hay empate
 *    en cabeza, se juega otra ronda.
 *  - Sin cartas: se mezclan las descartadas de rondas anteriores (no las de la mesa).
 *
 * El estado es serializable (se guarda la partida). Las funciones públicas devuelven estados nuevos.
 */

export type F7Kind = 'num' | 'plus' | 'mult2' | 'shield' | 'freeze' | 'flip3';

export interface F7Card {
  uid: string;
  kind: F7Kind;
  val: number;
  /** Pieza del kit que la dibuja. */
  slot: string;
}

export interface F7Board {
  cards: F7Card[];
  status: 'active' | 'stayed' | 'busted';
  flip7: boolean;
}

export type F7Task =
  | { t: 'draw'; pid: string }
  | { t: 'flip3'; pid: string; left: number; collected: F7Card[] }
  | { t: 'resolveList'; pid: string; cards: F7Card[] }
  | { t: 'resolve'; pid: string; card: F7Card };

export type F7Pending =
  /** Bloqueo o Saca Tres: elegir a quién se le juega. */
  | { t: 'target'; chooser: string; card: F7Card; options: string[] }
  /** Segunda Vida Extra: elegir a quién dársela. */
  | { t: 'giveShield'; chooser: string; card: F7Card; options: string[] };

export interface F7Options {
  target: number;
  bonus: number;
}

export interface F7State {
  order: string[];
  boards: Record<string, F7Board>;
  deck: F7Card[];
  /** Descartes de rondas anteriores (los únicos que se vuelven a mezclar). */
  discard: F7Card[];
  /** Cartas descartadas durante esta ronda (pasan a `discard` al acabarla). */
  roundDiscard: F7Card[];
  dealer: number;
  turn: number;
  stack: F7Task[];
  pending: F7Pending | null;
  roundOver: boolean;
  lastRound: Record<string, number> | null;
  totals: Record<string, number>;
  round: number;
  log: string[];
  opts: F7Options;
  gameOver: boolean;
  /** Ronda de desempate en curso. */
  tiebreak: boolean;
}

export const CARD_NAMES: Record<Exclude<F7Kind, 'num' | 'plus'>, string> = {
  mult2: '×2',
  shield: 'Vida Extra',
  freeze: 'Bloqueo',
  flip3: 'Saca Tres',
};

export function cardName(c: F7Card): string {
  if (c.kind === 'num') return String(c.val);
  if (c.kind === 'plus') return `+${c.val}`;
  return CARD_NAMES[c.kind];
}

/** Copias de cada carta según el reglamento (clave de pieza → copias). */
export function defaultCopies(slot: string): number {
  if (slot === 'num-0') return 1;
  if (slot.startsWith('num-')) return Number(slot.slice(4));
  if (slot === 'shield' || slot === 'freeze' || slot === 'flip3') return 3;
  return 1;
}

export const ALL_SLOTS = [
  ...Array.from({ length: 13 }, (_, n) => `num-${n}`),
  'plus-2',
  'plus-4',
  'plus-6',
  'plus-8',
  'plus-10',
  'mult2',
  'shield',
  'freeze',
  'flip3',
];

function shuffle<T>(arr: T[], rnd = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Construye y baraja el mazo. `copies` permite cambiar cuántas hay de cada carta (Piezas). */
export function buildDeck(copies: (slot: string) => number = defaultCopies, includeActions = true, rnd = Math.random): F7Card[] {
  const d: F7Card[] = [];
  let n = 0;
  for (const slot of ALL_SLOTS) {
    const kind: F7Kind = slot.startsWith('num-') ? 'num' : slot.startsWith('plus-') ? 'plus' : (slot as F7Kind);
    if (!includeActions && kind !== 'num') continue;
    const val = kind === 'num' || kind === 'plus' ? Number(slot.split('-')[1]) : kind === 'mult2' ? 2 : 0;
    for (let i = 0; i < Math.max(0, copies(slot)); i++) d.push({ uid: `f${++n}`, kind, val, slot });
  }
  return shuffle(d, rnd);
}

const clone = (s: F7State): F7State => JSON.parse(JSON.stringify(s)) as F7State;
const nm = (pid: string, names?: Record<string, string>) => names?.[pid] ?? pid;
const log = (s: F7State, msg: string) => (s.log = [...s.log.slice(-39), msg]);

export const numbersOf = (b: F7Board) => b.cards.filter((c) => c.kind === 'num');
export const hasShield = (b: F7Board) => b.cards.some((c) => c.kind === 'shield');
const distinct = (b: F7Board) => new Set(numbersOf(b).map((c) => c.val)).size;

/** Personas que siguen jugando la ronda (ni plantadas ni falladas). */
export const activePlayers = (s: F7State) => s.order.filter((p) => s.boards[p].status === 'active');

export function roundScore(b: F7Board, bonus = 15): number {
  if (b.status === 'busted') return 0;
  const nums = numbersOf(b).reduce((a, c) => a + c.val, 0);
  const mult = b.cards.some((c) => c.kind === 'mult2') ? 2 : 1;
  const plus = b.cards.filter((c) => c.kind === 'plus').reduce((a, c) => a + c.val, 0);
  return nums * mult + plus + (b.flip7 ? bonus : 0);
}

export function newGame(order: string[], opts: Partial<F7Options>, deck: F7Card[], dealer = 0): F7State {
  const s: F7State = {
    order: [...order],
    boards: {},
    deck,
    discard: [],
    roundDiscard: [],
    dealer: ((dealer % order.length) + order.length) % order.length,
    turn: 0,
    stack: [],
    pending: null,
    roundOver: false,
    lastRound: null,
    totals: Object.fromEntries(order.map((p) => [p, 0])),
    round: 0,
    log: [],
    opts: { target: opts.target ?? 200, bonus: opts.bonus ?? 15 },
    gameOver: false,
    tiebreak: false,
  };
  return beginRound(s, false);
}

function beginRound(s: F7State, rotateDealer: boolean): F7State {
  // Las cartas de la ronda anterior se descartan (no se mezclan con el montón que queda).
  for (const p of s.order) if (s.boards[p]) s.discard.push(...s.boards[p].cards);
  s.discard.push(...s.roundDiscard);
  s.roundDiscard = [];
  if (rotateDealer) s.dealer = (s.dealer + 1) % s.order.length;
  s.boards = Object.fromEntries(s.order.map((p) => [p, { cards: [], status: 'active', flip7: false } as F7Board]));
  s.round += 1;
  s.roundOver = false;
  s.lastRound = null;
  s.stack = [];
  s.pending = null;
  s.turn = (s.dealer + 1) % s.order.length;
  log(s, `— Ronda ${s.round}${s.tiebreak ? ' (desempate)' : ''} —`);
  return s;
}

/** Siguiente ronda (pasa el turno de Repartidor a la izquierda). */
export function nextRound(state: F7State): F7State {
  if (!state.roundOver || state.gameOver) return state;
  return beginRound(clone(state), true);
}

export const currentPlayer = (s: F7State) => s.order[s.turn];

function drawCard(s: F7State): F7Card | null {
  if (!s.deck.length && s.discard.length) {
    s.deck = shuffle(s.discard);
    s.discard = [];
    log(s, '🔀 Se acaba el montón: se mezclan las cartas descartadas.');
  }
  return s.deck.pop() ?? null;
}

function endRound(s: F7State, names?: Record<string, string>) {
  s.roundOver = true;
  // Las acciones que quedaban por activarse se descartan con la ronda.
  for (const t of s.stack) {
    if (t.t === 'flip3' || t.t === 'resolveList') s.roundDiscard.push(...(t.t === 'flip3' ? t.collected : t.cards));
    if (t.t === 'resolve') s.roundDiscard.push(t.card);
  }
  s.stack = [];
  s.pending = null;
  s.lastRound = {};
  for (const p of s.order) {
    const b = s.boards[p];
    // Una Vida Extra sin usar se descarta al acabar la ronda (ya está en la mesa: se descarta con el resto).
    const pts = roundScore(b, s.opts.bonus);
    s.lastRound[p] = pts;
    s.totals[p] += pts;
  }
  const best = Math.max(...s.order.map((p) => s.totals[p]));
  if (best >= s.opts.target) {
    const leaders = s.order.filter((p) => s.totals[p] === best);
    if (leaders.length === 1) {
      s.gameOver = true;
      log(s, `🏆 ${nm(leaders[0], names)} gana con ${best} puntos.`);
    } else {
      s.tiebreak = true;
      log(s, `Empate a ${best}: se juega otra ronda para desempatar.`);
    }
  }
}

/** Pasa el turno a la siguiente persona que siga jugando, o acaba la ronda si no queda nadie. */
function passTurn(s: F7State, names?: Record<string, string>) {
  if (s.roundOver) return;
  if (!activePlayers(s).length) return endRound(s, names);
  for (let k = 1; k <= s.order.length; k++) {
    const i = (s.turn + k) % s.order.length;
    if (s.boards[s.order[i]].status === 'active') {
      s.turn = i;
      return;
    }
  }
}

function finishFlip7(s: F7State, pid: string, names?: Record<string, string>) {
  s.boards[pid].flip7 = true;
  s.boards[pid].status = 'stayed';
  log(s, `🔥 ¡Flip 7 de ${nm(pid, names)}! La ronda acaba (+${s.opts.bonus}).`);
  endRound(s, names);
}

/** Un número para `pid`. Devuelve false si la ronda ha acabado (Flip 7). */
function receiveNumber(s: F7State, pid: string, c: F7Card, names?: Record<string, string>) {
  const b = s.boards[pid];
  if (numbersOf(b).some((x) => x.val === c.val)) {
    const sh = b.cards.findIndex((x) => x.kind === 'shield');
    if (sh >= 0) {
      const [shield] = b.cards.splice(sh, 1);
      s.roundDiscard.push(shield, c);
      log(s, `❤️ La Vida Extra salva a ${nm(pid, names)} del ${c.val} repetido (se descartan las dos).`);
      return;
    }
    b.cards.push(c);
    b.status = 'busted';
    log(s, `💥 ${nm(pid, names)} saca un ${c.val} repetido y falla (0 puntos).`);
    return;
  }
  b.cards.push(c);
  log(s, `${nm(pid, names)} recibe un ${c.val}.`);
  if (distinct(b) >= 7) finishFlip7(s, pid, names);
}

/** Vida Extra que recibe `pid` (fuera de un Saca Tres o dentro, se resuelve al momento). */
function receiveShield(s: F7State, pid: string, c: F7Card, names?: Record<string, string>) {
  const b = s.boards[pid];
  if (!hasShield(b)) {
    b.cards.push(c);
    log(s, `❤️ ${nm(pid, names)} guarda una Vida Extra.`);
    return;
  }
  const options = activePlayers(s).filter((p) => p !== pid && !hasShield(s.boards[p]));
  if (!options.length) {
    s.roundDiscard.push(c);
    log(s, `❤️ ${nm(pid, names)} ya tiene Vida Extra y nadie más puede recibirla: se descarta.`);
    return;
  }
  if (options.length === 1) {
    s.boards[options[0]].cards.push(c);
    log(s, `❤️ ${nm(pid, names)} ya tenía Vida Extra y se la da a ${nm(options[0], names)}.`);
    return;
  }
  s.pending = { t: 'giveShield', chooser: pid, card: c, options };
}

/** Bloqueo o Saca Tres recibido por `pid`: hay que elegir a quién se juega. */
function startAction(s: F7State, pid: string, c: F7Card, names?: Record<string, string>) {
  const alive = activePlayers(s);
  const options = alive.length ? alive : [pid];
  if (options.length === 1) return playAction(s, options[0], c, names);
  s.pending = { t: 'target', chooser: pid, card: c, options };
}

function playAction(s: F7State, target: string, c: F7Card, names?: Record<string, string>) {
  s.roundDiscard.push(c);
  if (c.kind === 'freeze') {
    if (s.boards[target].status === 'active') s.boards[target].status = 'stayed';
    log(s, `🔒 Bloqueo a ${nm(target, names)}: se planta con ${roundScore(s.boards[target], s.opts.bonus)} puntos.`);
  } else {
    log(s, `🎯 Saca Tres para ${nm(target, names)}.`);
    s.stack.push({ t: 'flip3', pid: target, left: 3, collected: [] });
  }
}

/** Resuelve una carta recibida en un robo normal. */
function receive(s: F7State, pid: string, c: F7Card, names?: Record<string, string>) {
  if (c.kind === 'num') return receiveNumber(s, pid, c, names);
  if (c.kind === 'plus' || c.kind === 'mult2') {
    s.boards[pid].cards.push(c);
    log(s, `${nm(pid, names)} recibe ${cardName(c)}.`);
    return;
  }
  if (c.kind === 'shield') return receiveShield(s, pid, c, names);
  log(s, `${nm(pid, names)} recibe ${cardName(c)}.`);
  return startAction(s, pid, c, names);
}

/** Ejecuta tareas pendientes hasta que haga falta una decisión o se acaben. */
function advance(s: F7State, names?: Record<string, string>): F7State {
  let guard = 0;
  while (!s.pending && !s.roundOver && s.stack.length && guard++ < 500) {
    const task = s.stack.pop()!;
    switch (task.t) {
      case 'draw': {
        const c = drawCard(s);
        if (!c) {
          s.boards[task.pid].status = 'stayed';
          log(s, 'No quedan cartas: se planta.');
          break;
        }
        receive(s, task.pid, c, names);
        break;
      }
      case 'flip3': {
        const b = s.boards[task.pid];
        if (b.status === 'busted') {
          // Si falla, las acciones guardadas no se activan.
          s.roundDiscard.push(...task.collected);
          break;
        }
        const c = task.left > 0 ? drawCard(s) : null;
        if (!c) {
          if (task.collected.length) s.stack.push({ t: 'resolveList', pid: task.pid, cards: task.collected });
          break;
        }
        const collected = [...task.collected];
        if (c.kind === 'freeze' || c.kind === 'flip3') {
          log(s, `${nm(task.pid, names)} recibe ${cardName(c)} (se activa después de las tres cartas).`);
          collected.push(c);
        } else receive(s, task.pid, c, names);
        if (s.roundOver) {
          s.roundDiscard.push(...collected);
          break;
        }
        s.stack.push({ t: 'flip3', pid: task.pid, left: task.left - 1, collected });
        break;
      }
      case 'resolveList': {
        if (!task.cards.length) break;
        if (s.boards[task.pid].status === 'busted') {
          s.roundDiscard.push(...task.cards);
          break;
        }
        const [first, ...rest] = task.cards;
        if (rest.length) s.stack.push({ t: 'resolveList', pid: task.pid, cards: rest });
        s.stack.push({ t: 'resolve', pid: task.pid, card: first });
        break;
      }
      case 'resolve':
        startAction(s, task.pid, task.card, names);
        break;
    }
  }
  if (!s.pending && !s.roundOver && !s.stack.length) passTurn(s, names);
  return s;
}

/** ¡UNA MÁS!: la persona del turno recibe una carta. */
export function hit(state: F7State, names?: Record<string, string>): F7State {
  if (state.pending || state.roundOver || state.gameOver) return state;
  const s = clone(state);
  const pid = currentPlayer(s);
  if (s.boards[pid].status !== 'active') return state;
  s.stack.push({ t: 'draw', pid });
  return advance(s, names);
}

/** PASAR: la persona del turno se planta. */
export function stay(state: F7State, names?: Record<string, string>): F7State {
  if (state.pending || state.roundOver || state.gameOver) return state;
  const s = clone(state);
  const pid = currentPlayer(s);
  if (s.boards[pid].status !== 'active') return state;
  s.boards[pid].status = 'stayed';
  log(s, `✋ ${nm(pid, names)} se planta con ${roundScore(s.boards[pid], s.opts.bonus)} puntos.`);
  passTurn(s, names);
  return s;
}

/** Elegir a quién se juega el Bloqueo o el Saca Tres pendiente. */
export function chooseTarget(state: F7State, target: string, names?: Record<string, string>): F7State {
  const p = state.pending;
  if (!p || p.t !== 'target' || !p.options.includes(target)) return state;
  const s = clone(state);
  s.pending = null;
  playAction(s, target, p.card, names);
  return advance(s, names);
}

/** Elegir a quién se da la segunda Vida Extra. */
export function giveShield(state: F7State, target: string, names?: Record<string, string>): F7State {
  const p = state.pending;
  if (!p || p.t !== 'giveShield' || !p.options.includes(target)) return state;
  const s = clone(state);
  s.pending = null;
  s.boards[target].cards.push(p.card);
  log(s, `❤️ ${nm(p.chooser, names)} da su segunda Vida Extra a ${nm(target, names)}.`);
  return advance(s, names);
}

// ---------------------------------------------------------------------------
// Rivales CPU
// ---------------------------------------------------------------------------

/** Probabilidad de fallar con la siguiente carta, contando solo lo que se ve en la mesa y los descartes. */
export function bustChance(s: F7State, pid: string, copies: (slot: string) => number = defaultCopies): number {
  const b = s.boards[pid];
  const mine = new Set(numbersOf(b).map((c) => c.val));
  if (!mine.size) return 0;
  const seen: Record<string, number> = {};
  const count = (c: F7Card) => (seen[c.slot] = (seen[c.slot] ?? 0) + 1);
  for (const p of s.order) s.boards[p].cards.forEach(count);
  s.discard.forEach(count);
  s.roundDiscard.forEach(count);
  let unseen = 0;
  let bad = 0;
  for (const slot of ALL_SLOTS) {
    const left = Math.max(0, copies(slot) - (seen[slot] ?? 0));
    unseen += left;
    if (slot.startsWith('num-') && mine.has(Number(slot.slice(4)))) bad += left;
  }
  if (!unseen) return 0;
  return hasShield(b) ? 0 : bad / unseen;
}

export type CpuMove = { t: 'hit' } | { t: 'stay' } | { t: 'target'; pid: string } | { t: 'give'; pid: string };

/** Decisión de la CPU para la decisión pendiente o para su turno. */
export function cpuMove(s: F7State): CpuMove {
  const p = s.pending;
  const score = (pid: string) => s.totals[pid] + roundScore(s.boards[pid], s.opts.bonus);
  if (p?.t === 'target') {
    const rivals = p.options.filter((x) => x !== p.chooser);
    if (!rivals.length) return { t: 'target', pid: p.options[0] };
    if (p.card.kind === 'freeze') {
      // Bloquea a quien más puntos lleva en la ronda (le corta la racha) o a quien va primero.
      const best = [...rivals].sort((a, b) => roundScore(s.boards[b], s.opts.bonus) - roundScore(s.boards[a], s.opts.bonus) || score(b) - score(a))[0];
      return { t: 'target', pid: best };
    }
    // Saca Tres: a quien más riesgo tiene de fallar.
    const risky = [...rivals].sort((a, b) => bustChance(s, b) - bustChance(s, a) || score(b) - score(a))[0];
    return { t: 'target', pid: risky };
  }
  if (p?.t === 'giveShield') {
    const weakest = [...p.options].sort((a, b) => score(a) - score(b))[0];
    return { t: 'give', pid: weakest };
  }
  const pid = currentPlayer(s);
  const b = s.boards[pid];
  const pts = roundScore(b, s.opts.bonus);
  if (s.totals[pid] + pts >= s.opts.target && pts > 0) return { t: 'stay' };
  const risk = bustChance(s, pid);
  if (risk === 0) return { t: 'hit' };
  return risk > 0.3 || (pts >= 25 && risk > 0.2) ? { t: 'stay' } : { t: 'hit' };
}

export function applyCpu(s: F7State, m: CpuMove, names?: Record<string, string>): F7State {
  if (m.t === 'hit') return hit(s, names);
  if (m.t === 'stay') return stay(s, names);
  if (m.t === 'target') return chooseTarget(s, m.pid, names);
  return giveShield(s, m.pid, names);
}

/** Quién tiene que decidir ahora (la persona del turno o quien eligió una acción). */
export function actorOf(s: F7State): string | null {
  if (s.roundOver || s.gameOver) return null;
  return s.pending ? s.pending.chooser : currentPlayer(s);
}
