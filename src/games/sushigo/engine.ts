/**
 * Sushi Go! — motor de reglas (sin interfaz), según el reglamento (Gamewright / Devir).
 *
 *  - 108 cartas: 14 tempura, 14 sashimi, 14 gyoza, 12 maki (2), 8 maki (3), 6 maki (1),
 *    10 nigiri de salmón, 5 de calamar, 5 de tortilla, 10 pudin, 6 wasabi, 4 palillos.
 *  - Reparto: 2 jug. → 10 cartas; 3 → 9; 4 → 8; 5 → 7. El resto, boca abajo en el centro.
 *  - 3 rondas. Cada turno todos eligen una carta a la vez y la revelan; luego pasan la mano a la izquierda.
 *  - Wasabi: el siguiente nigiri que elijas va encima y triplica su valor (un nigiri por wasabi).
 *  - Palillos: en un turno posterior puedes elegir dos cartas; los palillos vuelven a tu mano antes de pasar.
 *    Solo se usan unos palillos por turno.
 *  - La última carta de cada mano se pone boca arriba directamente.
 *  - Puntuación de ronda: maki (más rollos 6, segundo 3; empates a partes iguales sin restos; si hay empate
 *    en primera posición no hay segunda), tempura (pareja 5), sashimi (trío 10), gyoza (1/3/6/10/15),
 *    nigiri (calamar 3, salmón 2, tortilla 1; ×3 sobre wasabi), wasabi y palillos 0.
 *  - Entre rondas se descartan las cartas jugadas, salvo los púdines, que se quedan hasta el final.
 *  - Final: más púdines +6, menos púdines −6 (empates a partes iguales, sin restos); si todos tienen
 *    los mismos, nada; con 2 jugadores no se pierden puntos. Gana quien más puntos tenga; empate → más púdines.
 *  - Variante «pasar a ambos lados»: rondas 1 y 3 a la izquierda; ronda 2 a la derecha.
 */

export type SKind =
  | 'tempura'
  | 'sashimi'
  | 'gyoza'
  | 'maki1'
  | 'maki2'
  | 'maki3'
  | 'salmon'
  | 'squid'
  | 'egg'
  | 'pudding'
  | 'wasabi'
  | 'chopsticks';

export interface SCard {
  uid: string;
  k: SKind;
}

/** Carta delante de un jugador. En los wasabi, `filled` indica si ya tienen nigiri; en los nigiri, `tripled`. */
export interface STableCard extends SCard {
  filled?: boolean;
  tripled?: boolean;
}

export const DECK_COUNTS: Record<SKind, number> = {
  tempura: 14,
  sashimi: 14,
  gyoza: 14,
  maki2: 12,
  maki3: 8,
  maki1: 6,
  salmon: 10,
  squid: 5,
  egg: 5,
  pudding: 10,
  wasabi: 6,
  chopsticks: 4,
};

export const KIND_LABEL: Record<SKind, string> = {
  tempura: 'Tempura',
  sashimi: 'Sashimi',
  gyoza: 'Gyoza',
  maki1: 'Maki (1)',
  maki2: 'Maki (2)',
  maki3: 'Maki (3)',
  salmon: 'Nigiri de salmón',
  squid: 'Nigiri de calamar',
  egg: 'Nigiri de tortilla',
  pudding: 'Pudin',
  wasabi: 'Wasabi',
  chopsticks: 'Palillos',
};

export const HAND_SIZE: Record<number, number> = { 2: 10, 3: 9, 4: 8, 5: 7 };
export const ROUNDS = 3;
const NIGIRI: Record<string, number> = { squid: 3, salmon: 2, egg: 1 };
const GYOZA = [0, 1, 3, 6, 10, 15];
export const isNigiri = (k: SKind) => k in NIGIRI;
export const makiRolls = (k: SKind) => (k === 'maki1' ? 1 : k === 'maki2' ? 2 : k === 'maki3' ? 3 : 0);

export interface SState {
  order: string[];
  deck: SCard[];
  hands: Record<string, SCard[]>;
  table: Record<string, STableCard[]>;
  puddings: Record<string, number>;
  /** Cartas elegidas este turno (boca abajo), en el orden en que se eligieron. */
  picks: Record<string, string[]>;
  round: number;
  scores: Record<string, number>;
  roundScores: { round: number; points: Record<string, number>; detail: Record<string, string[]> }[];
  bothWays: boolean;
  phase: 'pick' | 'roundEnd' | 'over';
  finalPudding?: Record<string, number>;
  winners?: string[];
  log: string[];
  /** Lo que se reveló en el último turno, para enseñarlo. */
  lastReveal?: Record<string, SKind[]>;
}

function shuffle<T>(a: T[], rnd = Math.random): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

export function buildDeck(): SCard[] {
  const d: SCard[] = [];
  for (const [k, n] of Object.entries(DECK_COUNTS) as [SKind, number][]) for (let i = 0; i < n; i++) d.push({ uid: `${k}-${i}`, k });
  return d;
}

function dealRound(s: SState): SState {
  const n = HAND_SIZE[s.order.length];
  const deck = [...s.deck];
  const hands: Record<string, SCard[]> = {};
  for (const p of s.order) hands[p] = deck.splice(0, n);
  return { ...s, deck, hands, table: Object.fromEntries(s.order.map((p) => [p, []])), picks: {}, phase: 'pick', lastReveal: undefined };
}

export function newGame(order: string[], opts: { bothWays?: boolean } = {}, rnd = Math.random): SState {
  if (order.length < 2 || order.length > 5) throw new Error('Sushi Go! se juega de 2 a 5 jugadores');
  const base: SState = {
    order,
    deck: shuffle(buildDeck(), rnd),
    hands: {},
    table: {},
    puddings: Object.fromEntries(order.map((p) => [p, 0])),
    picks: {},
    round: 1,
    scores: Object.fromEntries(order.map((p) => [p, 0])),
    roundScores: [],
    bothWays: Boolean(opts.bothWays),
    phase: 'pick',
    log: ['Ronda 1: cada uno elige una carta.'],
  };
  return dealRound(base);
}

export const hasChopsticks = (s: SState, pid: string) => s.table[pid]?.some((c) => c.k === 'chopsticks') ?? false;

/** Cuántas cartas puede elegir el jugador este turno (2 si tiene palillos delante y le quedan al menos 2). */
export const maxPicks = (s: SState, pid: string) => (hasChopsticks(s, pid) && s.hands[pid].length >= 2 ? 2 : 1);

export const allPicked = (s: SState) => s.order.every((p) => (s.picks[p]?.length ?? 0) >= 1);

/** Elige (o cambia) las cartas de un jugador este turno. */
export function setPicks(s: SState, pid: string, uids: string[]): SState {
  if (s.phase !== 'pick') return s;
  const hand = s.hands[pid];
  const valid = [...new Set(uids)].filter((u) => hand.some((c) => c.uid === u)).slice(0, maxPicks(s, pid));
  return { ...s, picks: { ...s.picks, [pid]: valid } };
}

function place(table: STableCard[], card: SCard): STableCard[] {
  const t = [...table];
  if (isNigiri(card.k)) {
    const w = t.findIndex((c) => c.k === 'wasabi' && !c.filled);
    if (w >= 0) {
      t[w] = { ...t[w], filled: true };
      t.push({ ...card, tripled: true });
      return t;
    }
  }
  t.push({ ...card });
  return t;
}

/** Revela las cartas elegidas por todos y pasa las manos. */
export function revealAll(s: SState, names: Record<string, string> = {}): SState {
  if (s.phase !== 'pick' || !allPicked(s)) return s;
  const hands = { ...s.hands };
  const table = { ...s.table };
  const lastReveal: Record<string, SKind[]> = {};
  const log = [...s.log];
  for (const p of s.order) {
    const uids = s.picks[p];
    const chosen = uids.map((u) => hands[p].find((c) => c.uid === u)!).filter(Boolean);
    let hand = hands[p].filter((c) => !uids.includes(c.uid));
    let t = table[p];
    for (const c of chosen) t = place(t, c);
    if (chosen.length === 2) {
      // Los palillos vuelven a la mano antes de pasar.
      const i = t.findIndex((c) => c.k === 'chopsticks');
      if (i >= 0) {
        const [cs] = t.splice(i, 1);
        hand = [...hand, { uid: cs.uid, k: cs.k }];
      }
      log.push(`${names[p] ?? p} dice «¡Sushi Go!» y usa los palillos.`);
    }
    hands[p] = hand;
    table[p] = t;
    lastReveal[p] = chosen.map((c) => c.k);
  }
  // Pasar las manos: a la izquierda (siguiente en el orden). En la variante, la ronda 2 a la derecha.
  const n = s.order.length;
  const right = s.bothWays && s.round === 2;
  const passed: Record<string, SCard[]> = {};
  s.order.forEach((p, i) => {
    const to = s.order[(i + (right ? n - 1 : 1)) % n];
    passed[to] = hands[p];
  });
  let next: SState = { ...s, hands: passed, table, picks: {}, lastReveal, log };
  // La última carta de cada mano se pone boca arriba directamente.
  if (s.order.every((p) => passed[p].length === 1)) {
    const t2 = { ...table };
    for (const p of s.order) t2[p] = place(t2[p], passed[p][0]);
    next = { ...next, table: t2, hands: Object.fromEntries(s.order.map((p) => [p, []])) };
  }
  if (s.order.every((p) => next.hands[p].length === 0)) return scoreRound(next);
  return next;
}

/** Puntos de las cartas de un jugador (sin maki, que se compara entre todos). */
export function tableBreakdown(t: STableCard[]) {
  const count = (k: SKind) => t.filter((c) => c.k === k).length;
  const tempura = Math.floor(count('tempura') / 2) * 5;
  const sashimi = Math.floor(count('sashimi') / 3) * 10;
  const gyoza = GYOZA[Math.min(5, count('gyoza'))];
  const nigiri = t.filter((c) => isNigiri(c.k)).reduce((a, c) => a + NIGIRI[c.k] * (c.tripled ? 3 : 1), 0);
  const rolls = t.reduce((a, c) => a + makiRolls(c.k), 0);
  return { tempura, sashimi, gyoza, nigiri, rolls, puddings: count('pudding') };
}

/** Reparte `pts` entre los que tienen el valor que cumple `pick` (sin restos). */
function share(values: Record<string, number>, which: 'max' | 'min', pts: number, exclude: Set<string> = new Set()): Record<string, number> {
  const ids = Object.keys(values).filter((p) => !exclude.has(p));
  if (!ids.length) return {};
  const target = which === 'max' ? Math.max(...ids.map((p) => values[p])) : Math.min(...ids.map((p) => values[p]));
  const tied = ids.filter((p) => values[p] === target);
  const each = Math.floor(pts / tied.length);
  return Object.fromEntries(tied.map((p) => [p, each]));
}

export function makiPoints(rolls: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  const withRolls = Object.fromEntries(Object.entries(rolls).filter(([, r]) => r > 0));
  if (!Object.keys(withRolls).length) return out;
  const first = share(withRolls, 'max', 6);
  Object.assign(out, first);
  if (Object.keys(first).length > 1) return out; // empate en primera posición: no hay segunda
  const rest = Object.fromEntries(Object.entries(withRolls).filter(([p]) => !(p in first)));
  if (Object.keys(rest).length) for (const [p, v] of Object.entries(share(rest, 'max', 3))) out[p] = (out[p] ?? 0) + v;
  return out;
}

export function puddingPoints(puddings: Record<string, number>): Record<string, number> {
  const ids = Object.keys(puddings);
  const vals = ids.map((p) => puddings[p]);
  const out: Record<string, number> = Object.fromEntries(ids.map((p) => [p, 0]));
  if (Math.max(...vals) === Math.min(...vals)) return out; // todos iguales: nada
  for (const [p, v] of Object.entries(share(puddings, 'max', 6))) out[p] += v;
  if (ids.length > 2) for (const [p, v] of Object.entries(share(puddings, 'min', 6))) out[p] -= v;
  return out;
}

function scoreRound(s: SState): SState {
  const rolls: Record<string, number> = {};
  const pts: Record<string, number> = {};
  const detail: Record<string, string[]> = {};
  const puddings = { ...s.puddings };
  for (const p of s.order) {
    const b = tableBreakdown(s.table[p]);
    rolls[p] = b.rolls;
    pts[p] = b.tempura + b.sashimi + b.gyoza + b.nigiri;
    detail[p] = [];
    if (b.tempura) detail[p].push(`Tempura ${b.tempura}`);
    if (b.sashimi) detail[p].push(`Sashimi ${b.sashimi}`);
    if (b.gyoza) detail[p].push(`Gyoza ${b.gyoza}`);
    if (b.nigiri) detail[p].push(`Nigiri ${b.nigiri}`);
    puddings[p] += b.puddings;
  }
  for (const [p, v] of Object.entries(makiPoints(rolls))) {
    pts[p] += v;
    detail[p].push(`Maki ${v}`);
  }
  const scores = { ...s.scores };
  for (const p of s.order) scores[p] += pts[p];
  const roundScores = [...s.roundScores, { round: s.round, points: pts, detail }];
  const base: SState = { ...s, scores, roundScores, puddings, phase: 'roundEnd', log: [...s.log, `Fin de la ronda ${s.round}.`] };
  if (s.round < ROUNDS) return base;
  const fp = puddingPoints(puddings);
  for (const p of s.order) scores[p] += fp[p];
  const best = Math.max(...s.order.map((p) => scores[p]));
  let winners = s.order.filter((p) => scores[p] === best);
  if (winners.length > 1) {
    const mp = Math.max(...winners.map((p) => puddings[p]));
    winners = winners.filter((p) => puddings[p] === mp);
  }
  return { ...base, scores, finalPudding: fp, winners, phase: 'over' };
}

/** Siguiente ronda: se descartan las cartas jugadas (los púdines ya están contados aparte). */
export function nextRound(s: SState): SState {
  if (s.phase !== 'roundEnd') return s;
  return dealRound({ ...s, round: s.round + 1, log: [...s.log, `Ronda ${s.round + 1}.`] });
}

// ---------------------------------------------------------------------------
// CPU: elige la carta que más puntos le añade ahora (con un poco de previsión).
// ---------------------------------------------------------------------------
function valueOf(s: SState, pid: string, k: SKind): number {
  const t = s.table[pid];
  const count = (x: SKind) => t.filter((c) => c.k === x).length;
  const left = s.hands[pid].length;
  switch (k) {
    case 'tempura':
      return count('tempura') % 2 === 1 ? 5 : left > 2 ? 2.5 : 0;
    case 'sashimi':
      return count('sashimi') % 3 === 2 ? 10 : count('sashimi') % 3 === 1 ? (left > 2 ? 4 : 0) : left > 4 ? 3 : 0;
    case 'gyoza': {
      const g = Math.min(5, count('gyoza'));
      return GYOZA[Math.min(5, g + 1)] - GYOZA[g];
    }
    case 'maki1':
    case 'maki2':
    case 'maki3':
      return makiRolls(k) * 1.2;
    case 'squid':
    case 'salmon':
    case 'egg': {
      const w = t.some((c) => c.k === 'wasabi' && !c.filled);
      return NIGIRI[k] * (w ? 3 : 1);
    }
    case 'wasabi':
      return left > 3 ? 3.5 : 0.5;
    case 'pudding':
      return s.round === 3 ? 3.5 : 2.5;
    case 'chopsticks':
      return left > 4 ? 2.5 : 0;
  }
}

export function cpuPick(s: SState, pid: string, rnd = Math.random): string[] {
  const hand = s.hands[pid];
  const scored = hand.map((c) => ({ c, v: valueOf(s, pid, c.k) + rnd() * 0.4 })).sort((a, b) => b.v - a.v);
  if (maxPicks(s, pid) === 2 && scored.length >= 2 && scored[1].v >= 3) return [scored[0].c.uid, scored[1].c.uid];
  return [scored[0].c.uid];
}
