/**
 * La Morada Maldita — mesa digital. Las 65 gemas y las 100 cartas de reto están catalogadas a partir de las fotos de la
 * caja del usuario (las fotos no se guardan en el repositorio: se importan como kit en Piezas).
 *
 * Adaptación a un solo dispositivo: en el juego de verdad todos buscan a la vez. Aquí cada jugador juega su turno con
 * su propio cronómetro y la app guarda el segundo exacto en que coge cada gema; luego lo junta todo como si hubieran
 * jugado a la vez:
 *  - Una gema que otro jugador ya había cogido en un segundo anterior no está en la mesa (desaparece al llegar ese
 *    segundo). Si dos jugadores acaban cogiendo la misma gema, se la queda quien la cogió antes; al otro ese reto le
 *    cuenta como no completado.
 *  - Quien termina antes coge la joya morada y la ronda acaba en ese segundo: los retos que los demás completaron
 *    después cuentan como no completados (van al botín).
 *  - Reglamento: si la gema no está disponible, vale una gema redonda; pero si estaba, el reto es fallido. En las
 *    cartas de número de lados la app lo comprueba sola; el resto de retos los comprobáis entre todos, como en la caja.
 */

export type GemColor = 'red' | 'pink' | 'purple' | 'cyan' | 'green' | 'yellow';
export type GemShape = 'round' | 'hex' | 'hept' | 'oct' | 'eoct' | 'ehex' | 'crystal' | 'pent' | 'shield' | 'diamond' | 'rhombus' | 'kite' | 'kiteb';

export const COLOR_NAME: Record<GemColor, string> = { red: 'roja', pink: 'rosa', purple: 'morada', cyan: 'turquesa', green: 'verde', yellow: 'amarilla' };
export const COLOR_HEX: Record<GemColor, string> = { red: '#e11d48', pink: '#f472b6', purple: '#8b5cf6', cyan: '#5eead4', green: '#65a30d', yellow: '#f59e0b' };

/** Formas de las gemas (5 de cada) y sus lados. La redonda no tiene lados: es la que vale si la del reto no está. */
export const SHAPES: Record<GemShape, { name: string; sides: number | null }> = {
  round: { name: 'redonda', sides: null },
  hex: { name: 'hexágono', sides: 6 },
  hept: { name: 'heptágono', sides: 7 },
  oct: { name: 'octógono', sides: 8 },
  eoct: { name: 'octógono alargado', sides: 8 },
  ehex: { name: 'hexágono alargado', sides: 6 },
  crystal: { name: 'cristal', sides: 6 },
  pent: { name: 'pentágono', sides: 5 },
  shield: { name: 'escudo', sides: 7 },
  diamond: { name: 'diamante', sides: 5 },
  rhombus: { name: 'rombo', sides: 4 },
  kite: { name: 'cometa facetada', sides: 4 },
  kiteb: { name: 'cometa con borde', sides: 4 },
};

export interface MGem {
  id: number;
  shape: GemShape;
  colors: GemColor[];
}

const G = (id: number, shape: GemShape, ...colors: GemColor[]): MGem => ({ id, shape, colors });

/** Las 65 gemas (numeradas como en el kit de fotos). */
export const GEMS: MGem[] = [
  G(1, 'hex', 'red', 'cyan'), G(2, 'hept', 'pink'), G(3, 'round'), G(4, 'shield', 'red'), G(5, 'diamond', 'cyan'),
  G(6, 'kite', 'red', 'pink'), G(7, 'rhombus', 'cyan', 'purple'), G(8, 'kiteb', 'green'), G(9, 'diamond', 'green', 'yellow'), G(10, 'kite', 'cyan'),
  G(11, 'ehex', 'cyan'), G(12, 'hex', 'purple'), G(13, 'rhombus', 'green'), G(14, 'hept', 'green'), G(15, 'shield', 'purple', 'pink'),
  G(16, 'oct', 'yellow'), G(17, 'oct', 'green', 'purple'), G(18, 'diamond', 'pink'), G(19, 'crystal', 'pink', 'yellow'), G(20, 'kite', 'purple', 'red'),
  G(21, 'kiteb', 'purple'), G(22, 'hept', 'yellow', 'green'), G(23, 'hept', 'red', 'cyan'), G(24, 'eoct', 'purple'), G(25, 'crystal', 'pink'),
  G(26, 'round'), G(27, 'hept', 'yellow'), G(28, 'hex', 'red'), G(29, 'kite', 'yellow'), G(30, 'kite', 'pink'),
  G(31, 'shield', 'cyan'), G(32, 'ehex', 'red', 'yellow'), G(33, 'kiteb', 'yellow', 'cyan'), G(34, 'eoct', 'purple', 'red'), G(35, 'diamond', 'purple'),
  G(36, 'ehex', 'purple'), G(37, 'kiteb', 'cyan', 'purple'), G(38, 'oct', 'purple'), G(39, 'eoct', 'cyan', 'green'), G(40, 'eoct', 'red'),
  G(41, 'pent', 'green'), G(42, 'ehex', 'red'), G(43, 'pent', 'yellow'), G(44, 'hex', 'green'), G(45, 'crystal', 'cyan'),
  G(46, 'pent', 'pink', 'green'), G(47, 'rhombus', 'yellow', 'cyan'), G(48, 'crystal', 'pink', 'yellow'), G(49, 'round'), G(50, 'hex', 'cyan', 'green'),
  G(51, 'pent', 'green', 'purple'), G(52, 'eoct', 'cyan'), G(53, 'ehex', 'purple', 'pink'), G(54, 'shield', 'pink', 'green'), G(55, 'round'),
  G(56, 'pent', 'pink'), G(57, 'diamond', 'red', 'pink'), G(58, 'kiteb', 'red'), G(59, 'crystal', 'yellow'), G(60, 'round'),
  G(61, 'rhombus', 'red'), G(62, 'oct', 'red', 'yellow'), G(63, 'rhombus', 'yellow'), G(64, 'oct', 'green'), G(65, 'shield', 'pink'),
];

export const gemById = (id: number) => GEMS.find((g) => g.id === id)!;
export const gemName = (g: MGem) =>
  g.shape === 'round' ? 'gema redonda' : `${SHAPES[g.shape].name} ${g.colors.map((c) => COLOR_NAME[c]).join(' y ')}`;

export type CardKind = 'color' | 'colors2' | 'colorShape' | 'sil' | 'sides' | 'most' | 'sil2';
export const KIND_NAME: Record<CardKind, string> = {
  color: 'Color',
  colors2: 'Dos colores',
  colorShape: 'Color y forma',
  sil: 'Silueta',
  sides: 'Número de lados',
  most: 'La más repetida',
  sil2: 'Dos siluetas',
};
export const KIND_POINTS: Record<CardKind, number> = { color: 1, colors2: 1, colorShape: 1, sil: 1, sides: 2, most: 3, sil2: 3 };

export interface MCard {
  id: number;
  kind: CardKind;
  points: number;
  /** Lo que se ve en la carta (leído de las fotos; la foto importada manda). */
  text: string;
  /** Cartas de número: lados que debe tener la gema. */
  sides?: number;
}

const RAW: [CardKind, string, number?][] = [
  ['colors2', 'Morada y roja'],
  ['most', 'Octógonos verdes y amarillos'],
  ['sides', '2 + 4', 6],
  ['sil2', 'Heptágono y octógono'],
  ['sil', 'Octógono'],
  ['sil', 'Octógono alargado'],
  ['colorShape', 'Roja con silueta de diamante'],
  ['sil2', 'Pentágono y hexágono'],
  ['sil2', 'Pentágono y heptágono'],
  ['most', 'Gemas rosas'],
  ['sil2', 'Heptágono y pentágono'],
  ['sil', 'Rombo'],
  ['color', 'Verde'],
  ['sil2', 'Dos siluetas'],
  ['sil2', 'Dos siluetas'],
  ['sil2', 'Dos siluetas'],
  ['most', 'Turquesas y rojas'],
  ['most', 'Turquesas y rojas'],
  ['sides', '4 + 3', 7],
  ['sides', '5 + 3', 8],
  ['colorShape', 'Amarilla con silueta de rombo'],
  ['sides', '9 − 5', 4],
  ['sides', '5', 5],
  ['sides', '4', 4],
  ['sil', 'Octógono'],
  ['color', 'Verde'],
  ['colors2', 'Turquesa y amarilla'],
  ['color', 'Roja'],
  ['color', 'Turquesa'],
  ['color', 'Turquesa'],
  ['color', 'Amarilla'],
  ['color', 'Amarilla'],
  ['color', 'Rosa'],
  ['color', 'Morada'],
  ['color', 'Morada'],
  ['color', 'Rosa'],
  ['sil', 'Octógono'],
  ['sides', '8 − 3', 5],
  ['sil2', 'Dos cuadriláteros'],
  ['sil2', 'Dos cuadriláteros'],
  ['colors2', 'Amarilla y verde'],
  ['sil', 'Pentágono'],
  ['sil', 'Pentágono'],
  ['sil', 'Rombo'],
  ['most', 'Pentágonos y hexágonos verdes'],
  ['most', 'Pentágonos y hexágonos verdes'],
  ['color', 'Morada'],
  ['colorShape', 'Roja con silueta de rombo'],
  ['colorShape', 'Morada con silueta de octógono'],
  ['colors2', 'Turquesa y morada'],
  ['colors2', 'Verde y rosa'],
  ['color', 'Morada'],
  ['color', 'Roja'],
  ['colors2', 'Amarilla y roja'],
  ['colors2', 'Morada y rosa'],
  ['color', 'Rosa'],
  ['sil', 'Hexágono'],
  ['sides', '9 − 2', 7],
  ['sil2', 'Dos siluetas'],
  ['sil2', 'Dos siluetas'],
  ['sides', '7 − 1', 6],
  ['sides', '9', 9],
  ['sides', '4', 4],
  ['color', 'Rosa'],
  ['sil', 'Pentágono'],
  ['color', 'Verde'],
  ['color', 'Verde'],
  ['sil', 'Pentágono'],
  ['colorShape', 'Turquesa con silueta de octógono alargado'],
  ['colorShape', 'Verde con silueta de rombo'],
  ['sides', '5', 5],
  ['color', 'Turquesa'],
  ['color', 'Turquesa'],
  ['colors2', 'Turquesa y verde'],
  ['sides', '8 − 0', 8],
  ['colors2', 'Amarilla y rosa'],
  ['sides', '6', 6],
  ['most', 'Cometas turquesas, rosas y amarillas'],
  ['sil', 'Escudo'],
  ['colors2', 'Rosa y roja'],
  ['sides', '7', 7],
  ['sil2', 'Dos cuadriláteros'],
  ['sil', 'Hexágono'],
  ['colors2', 'Roja y turquesa'],
  ['color', 'Roja'],
  ['most', 'Octógonos amarillos y verdes'],
  ['sides', '7', 7],
  ['colors2', 'Morada y verde'],
  ['color', 'Roja'],
  ['most', 'Gemas rosas'],
  ['sides', '8', 8],
  ['colorShape', 'Rosa con silueta de heptágono'],
  ['color', 'Amarilla'],
  ['sides', '1 + 3', 4],
  ['sides', '8', 8],
  ['sil', 'Hexágono'],
  ['color', 'Amarilla'],
  ['sides', '3 + 2', 5],
  ['most', 'Cometas turquesas, rosas y amarillas'],
  ['sil', 'Escudo'],
];

export const CARDS: MCard[] = RAW.map(([kind, text, sides], i) => ({ id: i + 1, kind, points: KIND_POINTS[kind], text, ...(sides ? { sides } : {}) }));
export const cardById = (id: number) => CARDS[id - 1];

// ---------------------------------------------------------------------------
// Ronda digital
// ---------------------------------------------------------------------------

export interface DPick {
  /** Índice de la carta (en la fila del jugador) a la que va la gema; -1 = repetición de «Vista doble». */
  slot: number;
  gem: number;
  /** Milisegundos desde el «¡a por las gemas!» de ese jugador. */
  t: number;
}

export interface DRun {
  cards: number[];
  picks: DPick[];
  /** Milisegundos en que terminó todos sus retos (null = no terminó). */
  doneAt: number | null;
  /** «Vista doble»: carta que repite. */
  repeat?: number | null;
}

export interface DState {
  deck: number[];
  discard: number[];
  /** Cartas bajo la joya (botín). */
  botin: number[];
  runs: Record<string, DRun>;
  /** Jugadores que ya han jugado su turno esta ronda. */
  played: string[];
}

export function shuffle<T>(a: T[], rnd = Math.random): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

export function newDigital(rnd = Math.random): DState {
  return { deck: shuffle(CARDS.map((c) => c.id), rnd), discard: [], botin: [], runs: {}, played: [] };
}

function draw(d: DState, n: number, rnd = Math.random): { d: DState; cards: number[] } {
  let deck = [...d.deck];
  let discard = [...d.discard];
  const cards: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!deck.length && discard.length) {
      deck = shuffle(discard, rnd);
      discard = [];
    }
    const c = deck.shift();
    if (c !== undefined) cards.push(c);
  }
  return { d: { ...d, deck, discard }, cards };
}

/** Reparte las cartas de la ronda (número de cartas por jugador según el reglamento y la maldición «Avaricia»). */
export function dealRound(d: DState, counts: Record<string, number>, rnd = Math.random): DState {
  let cur: DState = { ...d, runs: {}, played: [] };
  const runs: Record<string, DRun> = {};
  for (const [pid, n] of Object.entries(counts)) {
    const r = draw(cur, n, rnd);
    cur = r.d;
    runs[pid] = { cards: r.cards, picks: [], doneAt: null, repeat: null };
  }
  return { ...cur, runs };
}

/** ¿Está la gema en la mesa para `pid` en el segundo `t`? (no la ha cogido él ni otro jugador antes de ese segundo) */
export function gemAvailable(d: DState, pid: string, gem: number, t: number): boolean {
  if (d.runs[pid]?.picks.some((p) => p.gem === gem)) return false;
  for (const other of d.played) {
    if (other === pid) continue;
    if (d.runs[other]?.picks.some((p) => p.gem === gem && p.t <= t)) return false;
  }
  return true;
}

export const availableGems = (d: DState, pid: string, t: number) => GEMS.filter((g) => gemAvailable(d, pid, g.id, t));

/** Casilla que toca rellenar ahora: la primera carta sin gema; -1 si toca la repetición de «Vista doble». */
export function nextSlot(run: DRun, doubleCurse: boolean): number | null {
  for (let i = 0; i < run.cards.length; i++) if (!run.picks.some((p) => p.slot === i)) return i;
  if (doubleCurse && !run.picks.some((p) => p.slot === -1)) return -1;
  return null;
}

/** Cartas que valen más puntos en la fila (para «Vista doble»: se repite una de ellas). */
export const bestCards = (run: DRun) => {
  const max = Math.max(...run.cards.map((c) => cardById(c).points));
  return run.cards.filter((c) => cardById(c).points === max);
};

export function pick(d: DState, pid: string, gem: number, t: number, doubleCurse = false): DState {
  const run = d.runs[pid];
  if (!run || run.doneAt !== null || !gemAvailable(d, pid, gem, t)) return d;
  const slot = nextSlot(run, doubleCurse);
  if (slot === null) return d;
  if (slot === -1 && !run.repeat) return d;
  const picks = [...run.picks, { slot, gem, t }];
  const next = { ...run, picks };
  if (nextSlot(next, doubleCurse) === null) next.doneAt = t;
  return { ...d, runs: { ...d.runs, [pid]: next } };
}

export function chooseRepeat(d: DState, pid: string, card: number): DState {
  const run = d.runs[pid];
  if (!run || !bestCards(run).includes(card)) return d;
  return { ...d, runs: { ...d.runs, [pid]: { ...run, repeat: card } } };
}

/** Termina el turno de un jugador (haya acabado o se haya rendido). */
export function endTurn(d: DState, pid: string): DState {
  return d.played.includes(pid) ? d : { ...d, played: [...d.played, pid] };
}

/** Quién coge la joya: quien terminó antes (a igualdad, quien jugó antes). */
export function grabberOf(d: DState, order: string[]): string | null {
  let best: string | null = null;
  for (const p of order) {
    const r = d.runs[p];
    if (r?.doneAt == null) continue;
    if (best === null || r.doneAt < d.runs[best].doneAt!) best = p;
  }
  return best;
}

export type SlotStatus = 'done' | 'late' | 'stolen' | 'empty';

export interface SlotResult {
  slot: number;
  card: number;
  gem: number | null;
  t: number | null;
  status: SlotStatus;
  /** Veredicto automático (solo cartas de número de lados); null = lo decidís en la mesa. */
  auto: boolean | null;
  reason?: string;
}

/** ¿Alguien cogió esta gema antes que `pid`? */
function stolenBy(d: DState, pid: string, gem: number, t: number): string | null {
  for (const other of d.played) {
    if (other === pid) continue;
    const p = d.runs[other]?.picks.find((x) => x.gem === gem);
    if (p && p.t < t) return other;
  }
  return null;
}

/** ¿Estaba la gema en la mesa para `pid` justo antes del segundo `t`? */
function onTableAt(d: DState, pid: string, gem: number, t: number) {
  if (d.runs[pid]?.picks.some((p) => p.gem === gem && p.t < t)) return false;
  for (const other of d.played) if (other !== pid && d.runs[other]?.picks.some((p) => p.gem === gem && p.t <= t)) return false;
  return true;
}

export function autoVerdict(d: DState, pid: string, card: MCard, gem: MGem, t: number): { ok: boolean | null; reason?: string } {
  if (card.kind !== 'sides' || !card.sides) return { ok: null };
  if (gem.shape === 'round') {
    const there = GEMS.some((g) => SHAPES[g.shape].sides === card.sides && onTableAt(d, pid, g.id, t));
    return there
      ? { ok: false, reason: `Había una gema de ${card.sides} lados en la mesa` }
      : { ok: true, reason: `No quedaba ninguna gema de ${card.sides} lados: vale la redonda` };
  }
  const s = SHAPES[gem.shape].sides;
  return s === card.sides ? { ok: true, reason: `Tiene ${s} lados` } : { ok: false, reason: `Tiene ${s} lados` };
}

/** Resultado de cada carta de un jugador al juntar todos los turnos. */
export function slotResults(d: DState, pid: string, endAt: number | null): SlotResult[] {
  const run = d.runs[pid];
  if (!run) return [];
  return run.cards.map((card, slot) => {
    const p = run.picks.find((x) => x.slot === slot);
    if (!p) return { slot, card, gem: null, t: null, status: 'empty', auto: null };
    if (endAt !== null && p.t > endAt) return { slot, card, gem: p.gem, t: p.t, status: 'late', auto: null };
    if (stolenBy(d, pid, p.gem, p.t)) return { slot, card, gem: p.gem, t: p.t, status: 'stolen', auto: null };
    const v = autoVerdict(d, pid, cardById(card), gemById(p.gem), p.t);
    return { slot, card, gem: p.gem, t: p.t, status: 'done', auto: v.ok, reason: v.reason };
  });
}

/** Cierra la ronda: correctas → retos conseguidos; incorrectas → descarte; no completadas → botín (o se lo lleva la joya). */
export function closeRound(
  d: DState,
  order: string[],
  verdicts: Record<string, Record<number, boolean>>,
  endAt: number | null,
  grabber: string | null,
  rnd = Math.random,
): { d: DState; entries: Record<string, { points: number; correct: number; incomplete: number; wrong: number }>; bonusPoints: number; prizeCards: number[]; botinTaken: number[] } {
  let discard = [...d.discard];
  const incomplete: number[] = [];
  const entries: Record<string, { points: number; correct: number; incomplete: number; wrong: number }> = {};
  for (const p of order) {
    const e = { points: 0, correct: 0, incomplete: 0, wrong: 0 };
    for (const r of slotResults(d, p, endAt)) {
      if (r.status !== 'done') {
        e.incomplete++;
        incomplete.push(r.card);
        continue;
      }
      const ok = r.auto ?? verdicts[p]?.[r.slot] ?? false;
      if (ok) {
        e.correct++;
        e.points += cardById(r.card).points;
      } else {
        e.wrong++;
        discard.push(r.card);
      }
    }
    entries[p] = e;
  }
  let cur: DState = { ...d, discard };
  let bonusPoints = 0;
  let prizeCards: number[] = [];
  let botinTaken: number[] = [];
  let botin = [...d.botin];
  if (grabber && entries[grabber]?.wrong === 0) {
    if (botin.length) {
      botinTaken = botin;
      botin = [];
    } else {
      const r = draw(cur, 2, rnd);
      cur = r.d;
      prizeCards = r.cards;
    }
    bonusPoints = [...botinTaken, ...prizeCards].reduce((a, c) => a + cardById(c).points, 0);
  }
  discard = cur.discard;
  return { d: { ...cur, discard, botin: [...botin, ...incomplete], runs: {}, played: [] }, entries, bonusPoints, prizeCards, botinTaken };
}
