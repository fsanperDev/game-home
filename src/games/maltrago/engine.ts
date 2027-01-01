/**
 * Mal Trago (Rocket Lemon Games, edición 2023). Motor según el manual:
 *  - Cada goblin recibe 1 poción mortal, 3 seguras (boca abajo, barajadas), 1 carta de goblin (lado vivo) y 1 antídoto.
 *    Componentes: 10 goblins, 13 pociones mortales, 30 seguras, 10 antídotos, la BeZtia y las cartas de acción.
 *  - Por turnos, en el sentido de las agujas del reloj: se roba la carta de acción de arriba y se resuelve.
 *    Los conjuros se quedan junto al goblin que los lanza. El orden de turno no cambia nunca (vivos y fantasmas).
 *  - Beber = elegir al azar una de tus pociones y darle la vuelta. Se devuelve a su pila. Mortal: te conviertes en
 *    fantasma salvo que uses un antídoto (no es obligatorio). Fantasma: descarta sus pociones; mantiene antídotos y
 *    conjuros. Si un goblin se queda sin pociones, coge una segura y una mortal.
 *  - Bebida en grupo: de uno en uno en el orden del turno empezando por quien sacó la carta; beben todos los afectados.
 *  - Los fantasmas siguen robando; no beben ni cumplen conjuros. Si durante su turno consiguen que otro goblin se
 *    convierta en fantasma, resucitan al instante (1 mortal + 1 segura). Un fantasma no puede ganar.
 *  - Cartas con icono de fantasma: si las saca un fantasma, se la envía a un goblin vivo, que sufre su efecto.
 *  - «Dos veces»: si con la primera se convierte en fantasma, no bebe la segunda.
 *  - Conjuros: el primer goblin vivo que rompa la condición bebe en el acto (interrumpe lo que se esté haciendo) y se
 *    descarta el conjuro. Si por esa bebida se convierte en fantasma, quien lanzó el conjuro resucita si es fantasma,
 *    salvo que sea el mismo goblin.
 *  - La BeZtia (opcional): en el mazo o junto a él (la regala el primer fantasma). Quien la tiene bebe una poción extra
 *    cada vez que le toca beber; si se convierte en fantasma, la regala a un goblin vivo.
 *  - Fin: cuando solo queda un goblin vivo (gana). Puede acabar sin ganador si todos son fantasmas.
 */

export type Attr = 'gorro' | 'cuernos' | 'venda' | 'tirantes' | 'pendientes';
export const ATTRS: Attr[] = ['gorro', 'cuernos', 'venda', 'tirantes', 'pendientes'];

export interface GoblinDef {
  id: string;
  name: string;
  attrs: Attr[];
}

/** Los 10 goblins del manual y sus atributos (pág. 14-15). */
export const GOBLINS: GoblinDef[] = [
  { id: 'toctoc', name: 'Toc Toc', attrs: ['cuernos', 'pendientes'] },
  { id: 'rambo', name: 'Rambo', attrs: ['gorro', 'pendientes'] },
  { id: 'tirantes', name: 'Tirantes', attrs: ['gorro', 'tirantes'] },
  { id: 'wifly', name: 'Wifly', attrs: ['gorro', 'venda', 'tirantes'] },
  { id: 'goblin', name: 'Goblin', attrs: ['cuernos', 'venda', 'tirantes'] },
  { id: 'morty', name: 'Morty', attrs: ['gorro', 'cuernos', 'tirantes'] },
  { id: 'juk', name: 'Juk', attrs: ['cuernos', 'gorro', 'venda'] },
  { id: 'n2', name: 'Nº 2', attrs: ['tirantes', 'pendientes'] },
  { id: 'bucket', name: 'Bucket', attrs: ['venda', 'pendientes'] },
  { id: 'marvin', name: 'Marvin', attrs: ['cuernos', 'venda', 'pendientes'] },
];
export const goblinById = (id: string) => GOBLINS.find((g) => g.id === id)!;

export type ActionKind =
  | 'bebes'
  | 'elijas'
  | 'mayoria'
  | 'todosMenos'
  | 'con'
  | 'sin'
  | 'elige2'
  | 'ruleta'
  | 'brindis'
  | 'robanIzq'
  | 'robanDer'
  | 'ganas'
  | 'regalas'
  | 'antidoto'
  | 'conjuro'
  | 'beztia';

export interface ActionDef {
  key: string;
  kind: ActionKind;
  title: string;
  text: string;
  count: number;
  times?: 1 | 2;
  attr?: Attr;
  /** Icono de fantasma (regalos fantasmagóricos). */
  ghost?: boolean;
  /** Los conjuros que la app no puede vigilar se rompen con el botón; «precaución» y «acogedor» los aplica sola. */
  auto?: 'precaucion' | 'acogedor';
}

const A = (key: string, kind: ActionKind, title: string, text: string, count: number, extra: Partial<ActionDef> = {}): ActionDef => ({ key, kind, title, text, count, ...extra });

/** Las cartas de acción contadas en las fotos de la caja (51; el manual dice 50). */
export const ACTIONS: ActionDef[] = [
  A('bebes', 'bebes', 'Bebes tú', 'Te toca beber.', 2, { ghost: true }),
  A('bebes2', 'bebes', 'Bebes tú (dos veces)', 'Te toca beber dos veces.', 1, { ghost: true, times: 2 }),
  A('elijas', 'elijas', 'Bebe quien tú elijas', 'El goblin que tú quieras se bebe una poción (puedes elegirte a ti).', 2),
  A('elijas2', 'elijas', 'Bebe quien tú elijas (dos veces)', 'El goblin que tú quieras bebe dos veces.', 1, { times: 2 }),
  A('mayoria', 'mayoria', 'Bebe quien decida la mayoría', 'Votan todos, vivos y fantasmas. Empate: decide quien sacó la carta.', 2),
  A('mayoria2', 'mayoria', 'Bebe (dos veces) quien decida la mayoría', 'Votan todos; el elegido bebe dos veces. Empate: decide quien sacó la carta.', 1, { times: 2 }),
  A('todosmenos', 'todosMenos', 'Beben todos menos tú', 'Todos los goblins, menos tú, beben una poción.', 3),
  ...ATTRS.flatMap((a) => [
    A(`con-${a}`, 'con', `Beben los goblins con ${a}`, `Beben los goblins que tienen ${a} en su carta.`, 1, { attr: a }),
    A(`sin-${a}`, 'sin', `Beben los goblins sin ${a}`, `Beben los goblins que no tienen ${a} en su carta.`, 1, { attr: a }),
  ]),
  A('elige2', 'elige2', 'Elige 2 goblins', 'Cada goblin bebe una poción del otro goblin (puedes elegirte a ti).', 3),
  A('ruleta', 'ruleta', 'Ruleta bruja', 'Beben todos los goblins, empezando por quien la sacó, hasta que uno se convierta en fantasma.', 1),
  A('brindis', 'brindis', '¡Brindis!', 'Todos los goblins beben a la vez. Quien la sacó dice por qué se brinda.', 2),
  A('robanizq', 'robanIzq', 'Roban a su izquierda', 'Todos los goblins vivos roban una poción al goblin vivo de su izquierda (sin beberla).', 2),
  A('robander', 'robanDer', 'Roban a su derecha', 'Todos los goblins vivos roban una poción al goblin vivo de su derecha (sin beberla).', 2),
  A('ganas', 'ganas', 'Ganas una poción mortal', 'Coge una poción mortal de la pila y barájala con tus pociones.', 1, { ghost: true }),
  A('regalas', 'regalas', 'Regalas una poción mortal', 'Coge una poción mortal de la pila y regálasela a un goblin vivo.', 2),
  A('antidoto', 'antidoto', 'Roba un antídoto', 'Roba un antídoto a otro goblin; si nadie tiene, del centro de la mesa.', 3),
  A('c-negativo', 'conjuro', 'Conjuro negativo', 'Bebe el primero que diga «Sí».', 1),
  A('c-positivo', 'conjuro', 'Conjuro positivo', 'Bebe el primero que diga «No».', 1),
  A('c-sediento', 'conjuro', 'Conjuro sediento', 'Bebe el primero que diga «Bebe».', 1),
  A('c-hipnotizador', 'conjuro', 'Conjuro hipnotizador', 'Bebe el primero que mire a este goblin a los ojos.', 1),
  A('c-manco', 'conjuro', 'Conjuro manco', 'Elige una mano (izquierda o derecha). Bebe el primer goblin que toque una carta con esa mano.', 1),
  A('c-conjurito', 'conjuro', 'Conjurito', 'Todos los goblins deberán hablar utilizando diminutivos (bebe el primero que no lo haga).', 1),
  A('c-gracioso', 'conjuro', 'Conjuro gracioso', 'Bebe el primero que se ría.', 1),
  A('c-acogedor', 'conjuro', 'Conjuro acogedor', 'Bebe el primero que resucite.', 1, { auto: 'acogedor' }),
  A('c-zalerozo', 'conjuro', 'Conjuro zalerozo', 'Todoz loz goblinz deben hablar cambiando la letra S por la Z (bebe el primero que no lo haga).', 1),
  A('c-respetuoso', 'conjuro', 'Conjuro respetuoso', 'Los goblins no pueden tutear a este goblin (bebe el primero que lo haga).', 1),
  A('c-precaucion', 'conjuro', 'Conjuro de la precaución extrema', 'Cuando resucites, roba un antídoto. No provoca acción de bebida.', 1, { auto: 'precaucion' }),
  A('c-vocal', 'conjuro', 'Conjuro de la vocal maldita', 'Elige una vocal. Todos los goblins hablarán utilizando solo esa vocal (bebe el primero que no lo haga).', 1),
  A('c-torpe', 'conjuro', 'Conjuro torpe', 'Bebe el primer goblin que toque una carta con sus pulgares.', 1),
];
export const BEZTIA: ActionDef = A('beztia', 'beztia', 'La BeZtia', 'Quien la tenga bebe una poción extra cada vez que le toque beber.', 1);
export const actionByKey = (k: string) => (k === 'beztia' ? BEZTIA : ACTIONS.find((a) => a.key === k)!);

export const SAFE_TOTAL = 30;
export const MORTAL_TOTAL = 13;
export const ANTIDOTE_TOTAL = 10;
export const MAX_PLAYERS = 10;

export type Potion = 's' | 'm';
export interface MCard {
  uid: number;
  key: string;
}

export interface GState {
  alive: boolean;
  potions: Potion[];
  antidotes: number;
  goblin: string;
  conjuros: MCard[];
}

export type Purpose = 'elijas' | 'ghostSend' | 'regalar' | 'robar' | 'elige2' | 'tie' | 'beztia' | 'precaucion';

export type Task =
  | { t: 'drink'; pid: string; from?: string; left: number; stage: 'pick' | 'antidote'; cause: 'card' | 'conjuro'; caster?: string }
  | { t: 'choose'; chooser: string; purpose: Purpose; options: string[]; n: 1 | 2; times?: number; card?: string }
  | { t: 'vote'; times: number }
  | { t: 'roulette'; last: string | null; deathsAt: number };

export interface MTState {
  order: string[];
  g: Record<string, GState>;
  deck: MCard[];
  discard: MCard[];
  safe: number;
  mortal: number;
  antidotes: number;
  turn: number;
  phase: 'draw' | 'resolve' | 'over';
  current: { card: MCard; drawer: string } | null;
  queue: Task[];
  /** Fantasma que juega este turno (resucita si consigue que otro se convierta en fantasma). */
  resGhost: string | null;
  deaths: number;
  beztia: { mode: 'off' | 'deck' | 'side'; holder: string | null; placed: boolean };
  winner: string | null;
  last: { pid: string; potion: Potion; saved?: boolean } | null;
  log: string[];
  uid: number;
}

export function shuffle<T>(a: T[], rnd = Math.random): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

const nm = (names: Record<string, string>, p: string) => names[p] ?? p;

export function newGame(order: string[], opts: { beztia?: 'off' | 'deck' | 'side'; starter?: number } = {}, rnd = Math.random): MTState {
  if (order.length < 2 || order.length > MAX_PLAYERS) throw new Error('Mal Trago: de 2 a 10 goblins');
  const gobs = shuffle(GOBLINS.map((g) => g.id), rnd);
  let uid = 1;
  const cards: MCard[] = ACTIONS.flatMap((a) => Array.from({ length: a.count }, () => ({ uid: uid++, key: a.key })));
  const mode = opts.beztia ?? 'off';
  if (mode === 'deck') cards.push({ uid: uid++, key: 'beztia' });
  const g: Record<string, GState> = {};
  order.forEach((p, i) => {
    g[p] = { alive: true, potions: shuffle<Potion>(['m', 's', 's', 's'], rnd), antidotes: 1, goblin: gobs[i], conjuros: [] };
  });
  return {
    order,
    g,
    deck: shuffle(cards, rnd),
    discard: [],
    safe: SAFE_TOTAL - 3 * order.length,
    mortal: MORTAL_TOTAL - order.length,
    antidotes: ANTIDOTE_TOTAL - order.length,
    turn: Math.max(0, Math.min(order.length - 1, opts.starter ?? 0)),
    phase: 'draw',
    current: null,
    queue: [],
    resGhost: null,
    deaths: 0,
    beztia: { mode, holder: null, placed: false },
    winner: null,
    last: null,
    log: ['Cada goblin tiene 1 poción mortal, 3 seguras y 1 antídoto.'],
    uid,
  };
}

const clone = (s: MTState): MTState => structuredClone(s);
export const living = (s: MTState) => s.order.filter((p) => s.g[p].alive);
/** Orden del turno empezando por `from`. */
export const fromSeat = (s: MTState, from: string) => {
  const i = Math.max(0, s.order.indexOf(from));
  return s.order.map((_, k) => s.order[(i + k) % s.order.length]);
};
export const currentPlayer = (s: MTState) => s.order[s.turn];

function drinkTasks(s: MTState, pid: string, times: number, extra: Partial<Extract<Task, { t: 'drink' }>> = {}): Task[] {
  const base: Task = { t: 'drink', pid, left: times, stage: 'pick', cause: 'card', ...extra };
  const out: Task[] = [base];
  if (s.beztia.holder === pid) {
    if (extra.from) out.push({ t: 'drink', pid, left: 1, stage: 'pick', cause: extra.cause ?? 'card', caster: extra.caster });
    else (base as Extract<Task, { t: 'drink' }>).left += 1;
  }
  return out;
}

function refill(s: MTState, pid: string, rnd: () => number) {
  const p: Potion[] = [];
  if (s.safe > 0) (p.push('s'), s.safe--);
  if (s.mortal > 0) (p.push('m'), s.mortal--);
  s.g[pid].potions = shuffle([...s.g[pid].potions, ...p], rnd);
}

function resurrect(s: MTState, pid: string, names: Record<string, string>, rnd: () => number) {
  const gs = s.g[pid];
  if (gs.alive) return;
  gs.alive = true;
  gs.potions = [];
  refill(s, pid, rnd);
  s.log.push(`👻➜💚 ${nm(names, pid)} resucita y recibe una poción mortal y una segura.`);
  // Conjuro acogedor: bebe el primero que resucite.
  for (const q of s.order) {
    const c = s.g[q].conjuros.find((x) => actionByKey(x.key).auto === 'acogedor');
    if (c) {
      s.g[q].conjuros = s.g[q].conjuros.filter((x) => x.uid !== c.uid);
      s.discard.push(c);
      s.log.push(`🪄 ${nm(names, pid)} rompe el «Conjuro acogedor» de ${nm(names, q)} al resucitar: bebe.`);
      s.queue.unshift(...drinkTasks(s, pid, 1, { cause: 'conjuro', caster: q }));
      break;
    }
  }
  // Conjuro de la precaución extrema: si quien lo lanzó resucita, roba un antídoto.
  if (gs.conjuros.some((x) => actionByKey(x.key).auto === 'precaucion')) {
    const opts = s.order.filter((q) => q !== pid && s.g[q].antidotes > 0);
    if (opts.length) s.queue.unshift({ t: 'choose', chooser: pid, purpose: 'precaucion', options: opts, n: 1 });
    else if (s.antidotes > 0) {
      s.antidotes--;
      gs.antidotes++;
      s.log.push(`🧪 ${nm(names, pid)} roba un antídoto del centro (precaución extrema).`);
    }
  }
}

function kill(s: MTState, pid: string, cause: 'card' | 'conjuro', caster: string | undefined, names: Record<string, string>, rnd: () => number) {
  const gs = s.g[pid];
  gs.alive = false;
  for (const p of gs.potions) p === 'm' ? s.mortal++ : s.safe++;
  gs.potions = [];
  s.deaths++;
  s.log.push(`👻 ${nm(names, pid)} se convierte en fantasma.`);
  // La BeZtia: si quien la tiene se convierte en fantasma, la regala a un goblin vivo; si estaba junto al mazo, la regala el primer fantasma.
  const alive = living(s);
  if (s.beztia.holder === pid || (s.beztia.mode === 'side' && !s.beztia.placed)) {
    s.beztia.placed = true;
    s.beztia.holder = null;
    if (alive.length) s.queue.unshift({ t: 'choose', chooser: pid, purpose: 'beztia', options: alive, n: 1 });
  }
  if (cause === 'conjuro') {
    if (caster && caster !== pid && !s.g[caster].alive) resurrect(s, caster, names, rnd);
  } else if (s.resGhost && s.resGhost !== pid && !s.g[s.resGhost].alive) {
    const gh = s.resGhost;
    s.resGhost = null;
    resurrect(s, gh, names, rnd);
  }
}

/** Crea las tareas de la carta de acción robada. */
function resolveCard(s: MTState, drawer: string, card: MCard, names: Record<string, string>, target?: string, rnd: () => number = Math.random) {
  const a = actionByKey(card.key);
  const times = a.times ?? 1;
  const alive = living(s);
  const who = target ?? drawer;
  const inOrder = (ps: string[]) => fromSeat(s, drawer).filter((p) => ps.includes(p));
  switch (a.kind) {
    case 'bebes':
      if (!s.g[who].alive) {
        if (alive.length) s.queue.push({ t: 'choose', chooser: drawer, purpose: 'ghostSend', options: alive, n: 1, card: card.key });
      } else s.queue.push(...drinkTasks(s, who, times));
      break;
    case 'ganas':
      if (!s.g[who].alive) {
        if (alive.length) s.queue.push({ t: 'choose', chooser: drawer, purpose: 'ghostSend', options: alive, n: 1, card: card.key });
      } else if (s.mortal > 0) {
        s.mortal--;
        s.g[who].potions = shuffle<Potion>([...s.g[who].potions, 'm'], rnd);
        s.log.push(`☠️ ${nm(names, who)} gana una poción mortal.`);
      }
      break;
    case 'elijas':
      if (alive.length) s.queue.push({ t: 'choose', chooser: drawer, purpose: 'elijas', options: alive, n: 1, times });
      break;
    case 'mayoria':
      if (alive.length) s.queue.push({ t: 'vote', times });
      break;
    case 'todosMenos':
      for (const p of inOrder(alive.filter((p) => p !== drawer))) s.queue.push(...drinkTasks(s, p, 1));
      break;
    case 'con':
    case 'sin': {
      const has = (p: string) => goblinById(s.g[p].goblin).attrs.includes(a.attr!);
      for (const p of inOrder(alive.filter((p) => (a.kind === 'con' ? has(p) : !has(p))))) s.queue.push(...drinkTasks(s, p, 1));
      break;
    }
    case 'brindis':
      for (const p of inOrder(alive)) s.queue.push(...drinkTasks(s, p, 1));
      break;
    case 'ruleta':
      s.queue.push({ t: 'roulette', last: null, deathsAt: s.deaths });
      break;
    case 'elige2':
      if (alive.length >= 2) s.queue.push({ t: 'choose', chooser: drawer, purpose: 'elige2', options: alive, n: 2 });
      break;
    case 'robanIzq':
    case 'robanDer':
      steal(s, a.kind === 'robanIzq' ? 1 : -1, names, rnd);
      break;
    case 'regalas': {
      const opts = s.g[drawer].alive && alive.length > 1 ? alive.filter((p) => p !== drawer) : alive;
      if (opts.length && s.mortal > 0) s.queue.push({ t: 'choose', chooser: drawer, purpose: 'regalar', options: opts, n: 1 });
      break;
    }
    case 'antidoto': {
      const opts = s.order.filter((p) => p !== drawer && s.g[p].antidotes > 0);
      if (opts.length) s.queue.push({ t: 'choose', chooser: drawer, purpose: 'robar', options: opts, n: 1 });
      else if (s.antidotes > 0) {
        s.antidotes--;
        s.g[drawer].antidotes++;
        s.log.push(`🧪 Nadie tiene antídoto: ${nm(names, drawer)} lo roba del centro.`);
      } else s.log.push('No queda ningún antídoto que robar.');
      break;
    }
    case 'conjuro':
      s.g[drawer].conjuros.push(card);
      s.log.push(`🪄 ${nm(names, drawer)} lanza el «${a.title}»: ${a.text}`);
      break;
    case 'beztia':
      s.beztia.placed = true;
      if (s.g[drawer].alive) {
        s.beztia.holder = drawer;
        s.log.push(`🐈‍⬛ ${nm(names, drawer)} se queda con la BeZtia.`);
      } else if (alive.length) s.queue.push({ t: 'choose', chooser: drawer, purpose: 'beztia', options: alive, n: 1 });
      break;
  }
}

/** «Todos los goblins vivos roban una poción al goblin vivo de su izquierda (+1) / derecha (−1)». Simultáneo. */
function steal(s: MTState, dir: 1 | -1, names: Record<string, string>, rnd = Math.random) {
  const alive = living(s);
  if (alive.length < 2) return;
  const took: Record<string, { from: string; idx: number }> = {};
  alive.forEach((p, i) => {
    const from = alive[(i + dir + alive.length) % alive.length];
    const n = s.g[from].potions.length;
    if (n) took[p] = { from, idx: Math.floor(rnd() * n) };
  });
  const before = Object.fromEntries(alive.map((p) => [p, [...s.g[p].potions]]));
  const gained: Record<string, Potion[]> = {};
  const lost: Record<string, Set<number>> = {};
  for (const [p, { from, idx }] of Object.entries(took)) {
    (gained[p] ??= []).push(before[from][idx]);
    (lost[from] ??= new Set()).add(idx);
  }
  for (const p of alive) s.g[p].potions = shuffle([...before[p].filter((_, i) => !lost[p]?.has(i)), ...(gained[p] ?? [])], rnd);
  s.log.push(`🔄 Todos los goblins vivos roban una poción al de su ${dir === 1 ? 'izquierda' : 'derecha'}.`);
  void names;
}

export type Prompt =
  | { kind: 'draw'; pid: string }
  | { kind: 'pick'; pid: string; owner: string; count: number; left: number; cause: 'card' | 'conjuro' }
  | { kind: 'antidote'; pid: string }
  | { kind: 'choose'; pid: string; purpose: Purpose; options: string[]; n: 1 | 2 }
  | { kind: 'vote'; pid: string; options: string[]; voters: string[] }
  | { kind: 'over' };

export function prompt(s: MTState): Prompt {
  if (s.phase === 'over') return { kind: 'over' };
  const h = s.queue[0];
  if (!h) return { kind: 'draw', pid: currentPlayer(s) };
  if (h.t === 'drink') {
    const owner = h.from ?? h.pid;
    return h.stage === 'antidote' ? { kind: 'antidote', pid: h.pid } : { kind: 'pick', pid: h.pid, owner, count: s.g[owner].potions.length, left: h.left, cause: h.cause };
  }
  if (h.t === 'choose') return { kind: 'choose', pid: h.chooser, purpose: h.purpose, options: h.options, n: h.n };
  if (h.t === 'vote') return { kind: 'vote', pid: s.current?.drawer ?? currentPlayer(s), options: living(s), voters: s.order };
  return { kind: 'draw', pid: currentPlayer(s) };
}

/** Resuelve todo lo automático hasta que haga falta una decisión; al acabar la carta, pasa el turno. */
function settle(s: MTState, names: Record<string, string>, rnd: () => number): MTState {
  for (let guard = 0; guard < 500; guard++) {
    const h = s.queue[0];
    if (!h) break;
    if (h.t === 'drink') {
      const owner = h.from ?? h.pid;
      if (h.stage === 'pick' && (!s.g[h.pid].alive || !s.g[owner].alive || !s.g[owner].potions.length)) {
        s.queue.shift();
        continue;
      }
      return s;
    }
    if (h.t === 'roulette') {
      s.queue.shift();
      if (s.deaths > h.deathsAt) continue;
      const drawer = s.current?.drawer ?? currentPlayer(s);
      const seq = fromSeat(s, drawer);
      let next: string | undefined;
      if (h.last === null) next = seq.find((p) => s.g[p].alive);
      else {
        const i = seq.indexOf(h.last);
        next = [...seq.slice(i + 1), ...seq.slice(0, i + 1)].find((p) => s.g[p].alive);
      }
      if (!next) continue;
      s.queue.unshift(...drinkTasks(s, next, 1), { t: 'roulette', last: next, deathsAt: h.deathsAt });
      continue;
    }
    if (h.t === 'choose' && h.options.filter((p) => valid(s, h, p)).length === 0) {
      s.queue.shift();
      continue;
    }
    return s;
  }
  if (s.queue.length) return s;
  // Cola vacía: fin de la carta (si la había) y comprobación del final.
  if (s.phase === 'resolve' && s.current) {
    const { card } = s.current;
    const a = actionByKey(card.key);
    if (a.kind !== 'conjuro' && a.kind !== 'beztia') s.discard.push(card);
    s.current = null;
    s.resGhost = null;
    s.phase = 'draw';
    s.turn = (s.turn + 1) % s.order.length;
  }
  const alive = living(s);
  if (alive.length <= 1) {
    s.phase = 'over';
    s.winner = alive[0] ?? null;
    s.log.push(alive.length ? `🏆 ${nm(names, alive[0])} es el único goblin vivo: ¡gana!` : '💀 Todos los goblins son fantasmas: no hay ganador. ¡Qué dezaztre!');
  }
  return s;
}

function valid(s: MTState, h: Extract<Task, { t: 'choose' }>, p: string) {
  if (h.purpose === 'robar' || h.purpose === 'precaucion') return s.g[p].antidotes > 0;
  return s.g[p].alive;
}

export function draw(s0: MTState, names: Record<string, string> = {}, rnd = Math.random): MTState {
  if (s0.phase !== 'draw' || s0.queue.length) return s0;
  const s = clone(s0);
  if (!s.deck.length) {
    // El manual no dice qué pasa al acabarse el mazo: se baraja la pila de descartes.
    s.deck = shuffle(s.discard, rnd);
    s.discard = [];
    s.log.push('Se acaba el mazo de acciones: se baraja la pila de descartes.');
  }
  const card = s.deck.shift();
  if (!card) return s0;
  const drawer = currentPlayer(s);
  s.current = { card, drawer };
  s.phase = 'resolve';
  s.resGhost = s.g[drawer].alive ? null : drawer;
  s.last = null;
  s.log.push(`🃏 ${nm(names, drawer)}${s.g[drawer].alive ? '' : ' (fantasma)'} saca «${actionByKey(card.key).title}».`);
  resolveCard(s, drawer, card, names, undefined, rnd);
  return settle(s, names, rnd);
}

/** Bebe: se da la vuelta a la poción `idx` (elegida al azar entre las boca abajo). */
export function pickPotion(s0: MTState, idx: number, names: Record<string, string> = {}, rnd = Math.random): MTState {
  const h0 = s0.queue[0];
  if (!h0 || h0.t !== 'drink' || h0.stage !== 'pick') return s0;
  const s = clone(s0);
  const h = s.queue[0] as Extract<Task, { t: 'drink' }>;
  const owner = h.from ?? h.pid;
  const pots = s.g[owner].potions;
  if (idx < 0 || idx >= pots.length) return s0;
  const [p] = pots.splice(idx, 1);
  p === 'm' ? s.mortal++ : s.safe++;
  s.last = { pid: h.pid, potion: p };
  if (p === 's') {
    s.log.push(`🧪 ${nm(names, h.pid)} bebe${owner !== h.pid ? ` de las pociones de ${nm(names, owner)}` : ''}: poción segura. No pasa nada.`);
    afterDrink(s, h, names, rnd);
  } else if (s.g[h.pid].antidotes > 0) {
    s.log.push(`☠️ ${nm(names, h.pid)} bebe una poción mortal…`);
    h.stage = 'antidote';
  } else {
    s.log.push(`☠️ ${nm(names, h.pid)} bebe una poción mortal y no tiene antídoto.`);
    s.queue.shift();
    if (s.g[owner].alive && owner !== h.pid && !s.g[owner].potions.length) refill(s, owner, rnd);
    kill(s, h.pid, h.cause, h.caster, names, rnd);
  }
  return settle(s, names, rnd);
}

function afterDrink(s: MTState, h: Extract<Task, { t: 'drink' }>, names: Record<string, string>, rnd: () => number) {
  const owner = h.from ?? h.pid;
  if (s.g[owner].alive && !s.g[owner].potions.length) {
    refill(s, owner, rnd);
    s.log.push(`${nm(names, owner)} se queda sin pociones y coge una segura y una mortal.`);
  }
  h.left--;
  h.stage = 'pick';
  if (h.left <= 0 || !s.g[h.pid].alive) s.queue.shift();
}

export function useAntidote(s0: MTState, yes: boolean, names: Record<string, string> = {}, rnd = Math.random): MTState {
  const h0 = s0.queue[0];
  if (!h0 || h0.t !== 'drink' || h0.stage !== 'antidote') return s0;
  const s = clone(s0);
  const h = s.queue[0] as Extract<Task, { t: 'drink' }>;
  if (yes && s.g[h.pid].antidotes > 0) {
    s.g[h.pid].antidotes--;
    s.antidotes++;
    if (s.last) s.last.saved = true;
    s.log.push(`💧 ${nm(names, h.pid)} usa un antídoto y sigue con vida.`);
    afterDrink(s, h, names, rnd);
  } else {
    s.queue.shift();
    const owner = h.from ?? h.pid;
    if (s.g[owner].alive && owner !== h.pid && !s.g[owner].potions.length) refill(s, owner, rnd);
    kill(s, h.pid, h.cause, h.caster, names, rnd);
  }
  return settle(s, names, rnd);
}

export function choose(s0: MTState, ids: string[], names: Record<string, string> = {}, rnd = Math.random): MTState {
  const h0 = s0.queue[0];
  if (!h0 || h0.t !== 'choose') return s0;
  const uniq = [...new Set(ids)];
  if (uniq.length !== h0.n || !uniq.every((p) => h0.options.includes(p) && valid(s0, h0, p))) return s0;
  const s = clone(s0);
  const h = s.queue.shift() as Extract<Task, { t: 'choose' }>;
  const drawer = h.chooser;
  const [t] = uniq;
  switch (h.purpose) {
    case 'elijas':
    case 'tie':
      s.log.push(`👉 Bebe ${nm(names, t)}${(h.times ?? 1) > 1 ? ' (dos veces)' : ''}.`);
      s.queue.unshift(...drinkTasks(s, t, h.times ?? 1));
      break;
    case 'ghostSend': {
      s.log.push(`👻 ${nm(names, drawer)} envía la carta a ${nm(names, t)}.`);
      const card = s.current?.card ?? { uid: -1, key: h.card! };
      const before = s.queue.length;
      resolveCard(s, drawer, card, names, t, rnd);
      // Las tareas nuevas van antes que las pendientes.
      const added = s.queue.splice(before);
      s.queue.unshift(...added);
      break;
    }
    case 'regalar':
      if (s.mortal > 0) {
        s.mortal--;
        s.g[t].potions = shuffle([...s.g[t].potions, 'm'], rnd);
        s.log.push(`🎁 ${nm(names, drawer)} regala una poción mortal a ${nm(names, t)}.`);
      }
      break;
    case 'robar':
    case 'precaucion':
      s.g[t].antidotes--;
      s.g[drawer].antidotes++;
      s.log.push(`🧪 ${nm(names, drawer)} roba un antídoto a ${nm(names, t)}.`);
      break;
    case 'beztia':
      s.beztia.holder = t;
      s.log.push(`🐈‍⬛ La BeZtia pasa a ${nm(names, t)}.`);
      break;
    case 'elige2': {
      const [a, b] = fromSeat(s, s.current?.drawer ?? drawer).filter((p) => uniq.includes(p));
      s.log.push(`🔀 ${nm(names, a)} bebe una poción de ${nm(names, b)} y ${nm(names, b)} una de ${nm(names, a)}.`);
      s.queue.unshift(...drinkTasks(s, a, 1, { from: b }), ...drinkTasks(s, b, 1, { from: a }));
      break;
    }
  }
  return settle(s, names, rnd);
}

/** «Bebe quien decida la mayoría»: votan todos (vivos y fantasmas). Empate: decide quien sacó la carta. */
export function vote(s0: MTState, votes: Record<string, string>, names: Record<string, string> = {}, rnd = Math.random): MTState {
  const h0 = s0.queue[0];
  if (!h0 || h0.t !== 'vote') return s0;
  const alive = living(s0);
  const tally: Record<string, number> = {};
  for (const v of s0.order) if (alive.includes(votes[v])) tally[votes[v]] = (tally[votes[v]] ?? 0) + 1;
  const max = Math.max(0, ...Object.values(tally));
  const top = alive.filter((p) => (tally[p] ?? 0) === max && max > 0);
  const s = clone(s0);
  s.queue.shift();
  const drawer = s.current?.drawer ?? currentPlayer(s);
  s.log.push(`🗳️ Votos: ${alive.map((p) => `${nm(names, p)} ${tally[p] ?? 0}`).join(' · ')}.`);
  if (top.length === 1) {
    s.log.push(`👉 La mayoría decide que beba ${nm(names, top[0])}${h0.times > 1 ? ' (dos veces)' : ''}.`);
    s.queue.unshift(...drinkTasks(s, top[0], h0.times));
  } else s.queue.unshift({ t: 'choose', chooser: drawer, purpose: 'tie', options: top.length ? top : alive, n: 1, times: h0.times });
  return settle(s, names, rnd);
}

/** Conjuros que se rompen con el botón (los que la app no puede vigilar). */
export const breakable = (s: MTState) =>
  s.order.flatMap((caster) => s.g[caster].conjuros.filter((c) => !actionByKey(c.key).auto).map((c) => ({ caster, card: c })));

export const canBreak = (s: MTState) => s.phase !== 'over' && !(s.queue[0]?.t === 'drink' && s.queue[0].stage === 'antidote');

/** El primer goblin vivo que rompe un conjuro bebe en el acto (interrumpe lo que se esté haciendo). */
export function breakConjuro(s0: MTState, caster: string, uid: number, breaker: string, names: Record<string, string> = {}, rnd = Math.random): MTState {
  if (!canBreak(s0) || !s0.g[breaker]?.alive) return s0;
  const c = s0.g[caster]?.conjuros.find((x) => x.uid === uid);
  if (!c || actionByKey(c.key).auto) return s0;
  const s = clone(s0);
  s.g[caster].conjuros = s.g[caster].conjuros.filter((x) => x.uid !== uid);
  s.discard.push(c);
  s.log.push(`🪄 ${nm(names, breaker)} rompe el «${actionByKey(c.key).title}» de ${nm(names, caster)} y bebe.`);
  s.queue.unshift(...drinkTasks(s, breaker, 1, { cause: 'conjuro', caster }));
  return settle(s, names, rnd);
}

/** Decisión de la CPU para la tarea actual. */
export function cpuStep(s: MTState, names: Record<string, string> = {}, rnd = Math.random): MTState {
  const p = prompt(s);
  const pickRand = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  switch (p.kind) {
    case 'draw':
      return draw(s, names, rnd);
    case 'pick':
      return pickPotion(s, Math.floor(rnd() * p.count), names, rnd);
    case 'antidote':
      return useAntidote(s, true, names, rnd);
    case 'choose': {
      const h = s.queue[0] as Extract<Task, { t: 'choose' }>;
      const opts = p.options.filter((x) => valid(s, h, x));
      const others = opts.filter((x) => x !== p.pid);
      const pool = (p.purpose === 'elijas' || p.purpose === 'tie' || p.purpose === 'elige2' || p.purpose === 'ghostSend') && others.length >= p.n ? others : opts;
      return choose(s, shuffle(pool, rnd).slice(0, p.n), names, rnd);
    }
    case 'vote':
      return vote(s, cpuVotes(s, s.order, rnd), names, rnd);
    default:
      return s;
  }
}

/** Voto de la CPU: alguien vivo que no sea él mismo (si puede). */
export function cpuVotes(s: MTState, voters: string[], rnd = Math.random): Record<string, string> {
  const alive = living(s);
  return Object.fromEntries(voters.map((v) => {
    const o = alive.filter((p) => p !== v);
    const pool = o.length ? o : alive;
    return [v, pool[Math.floor(rnd() * pool.length)]];
  }));
}
