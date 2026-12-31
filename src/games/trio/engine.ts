/**
 * Trio — motor de reglas (sin interfaz), según el reglamento (Happy Camper / Cocktail Games).
 *
 *  - 36 cartas: tres de cada número del 1 al 12. De 3 a 6 jugadores.
 *  - Reparto: 3 jug. → 9 por jugador y 9 en el centro; 4 → 7 y 8; 5 → 6 y 6; 6 → 5 y 6.
 *    Las del centro van boca abajo. Cada jugador ordena su mano de menor a mayor sin enseñarla.
 *  - Modo SENCILLO (gana con 3 tríos cualesquiera) o PICANTE (gana con 2 tríos conectados).
 *    En los dos modos, el trío del 7 gana siempre. Se gana al momento.
 *  - Conexiones (esquinas inferiores de las cartas): 1–6, 1–8, 2–5, 2–9, 3–4, 3–10, 4–11, 5–12.
 *  - En tu turno revelas cartas de una en una:
 *      1. la MÁS BAJA o la MÁS ALTA de la mano de cualquier jugador (también la tuya), o
 *      2. cualquier carta del centro.
 *    Se puede repetir la misma acción (p. ej. pedir otra vez la más alta: la más alta que le quede).
 *  - El turno acaba si la carta revelada no coincide con la anterior (todas vuelven a su sitio: boca abajo
 *    en el centro o a la mano de su dueño) o si completas un trío (te lo quedas boca arriba).
 *  - Sin cartas en la mano se sigue jugando con el centro y las manos de los rivales.
 *  - Variante por equipos (4 o 6 jugadores): parejas sentadas una enfrente de la otra; se reparten todas las
 *    cartas (nada en el centro); tras ordenar, cada pareja puede cambiarse una carta (a la vez, en secreto);
 *    cada vez que un equipo gana un trío, los equipos rivales pueden hacer un nuevo cambio; los tríos son del equipo.
 */

export interface TCard {
  uid: string;
  n: number;
}

export type TSource = { t: 'hand'; pid: string; side: 'low' | 'high' } | { t: 'middle'; idx: number };

export interface TRevealed {
  card: TCard;
  from: { t: 'hand'; pid: string; side: 'low' | 'high' } | { t: 'middle'; idx: number };
}

export type TMode = 'simple' | 'spicy';

/** Conexiones impresas en las esquinas de las cartas. */
export const CONNECTIONS: Record<number, number[]> = {
  1: [6, 8],
  2: [5, 9],
  3: [4, 10],
  4: [3, 11],
  5: [2, 12],
  6: [1],
  7: [],
  8: [1],
  9: [2],
  10: [3],
  11: [4],
  12: [5],
};

export const DEAL: Record<number, { hand: number; middle: number }> = {
  3: { hand: 9, middle: 9 },
  4: { hand: 7, middle: 8 },
  5: { hand: 6, middle: 6 },
  6: { hand: 5, middle: 6 },
};

/** Lo que recuerda un rival CPU de lo que se ha visto en la mesa. */
export interface TMemory {
  /** Posición del centro → número visto. */
  middle: Record<number, number>;
  /** Por jugador: números vistos desde abajo (low[0] = la más baja) y desde arriba (high[0] = la más alta). */
  ends: Record<string, { low: number[]; high: number[] }>;
}

export interface TSwap {
  /** Equipos (índices) que pueden cambiar ahora. */
  teams: number[];
  /** Carta que entrega cada jugador (uid) o `null` si no quiere cambiar. `undefined` = aún no ha elegido. */
  picks: Record<string, string | null>;
}

export interface TState {
  order: string[];
  hands: Record<string, TCard[]>;
  /** Centro boca abajo; `null` = ya no hay carta (se llevó en un trío). */
  middle: (TCard | null)[];
  revealed: TRevealed[];
  turn: number;
  mode: TMode;
  /** Equipos (parejas) en la variante por equipos; `null` en el juego normal. */
  teams: string[][] | null;
  /** Tríos ganados por jugador (o por equipo, con la clave `team:N`). */
  trios: Record<string, number[]>;
  phase: 'swap' | 'play' | 'turnEnd' | 'over';
  /** Qué pasó al acabar el turno (para enseñar las cartas antes de devolverlas). */
  lastTurn: { pid: string; result: 'mismatch' | 'trio'; cards: TCard[]; from?: string[]; origins?: TRevealed['from'][] } | null;
  swap: TSwap | null;
  winner: string | null;
  winReason: string | null;
  memory: Record<string, TMemory>;
  log: string[];
}

function shuffle<T>(a: T[], rnd = Math.random): T[] {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
}

export function buildDeck(): TCard[] {
  const d: TCard[] = [];
  for (let n = 1; n <= 12; n++) for (let k = 0; k < 3; k++) d.push({ uid: `t${n}-${k}`, n });
  return d;
}

const sortHand = (h: TCard[]) => h.sort((a, b) => a.n - b.n || a.uid.localeCompare(b.uid));
const clone = (s: TState): TState => JSON.parse(JSON.stringify(s)) as TState;
const nm = (pid: string, names?: Record<string, string>) => names?.[pid] ?? pid;
const log = (s: TState, m: string) => (s.log = [...s.log.slice(-29), m]);

/** Clave con la que se guardan los tríos: el equipo en la variante por equipos, si no el jugador. */
export function ownerOf(s: TState, pid: string): string {
  if (!s.teams) return pid;
  const t = s.teams.findIndex((team) => team.includes(pid));
  return `team:${t}`;
}

export const teamIndexOf = (s: TState, pid: string) => (s.teams ? s.teams.findIndex((t) => t.includes(pid)) : -1);

/**
 * Nueva partida. `order` es el orden de juego (a la izquierda). Con `teams`, los compañeros deben estar
 * enfrente: con 4 jugadores, 1.º con 3.º y 2.º con 4.º; con 6, 1.º–4.º, 2.º–5.º, 3.º–6.º.
 */
export function newGame(order: string[], opts: { mode: TMode; teams?: boolean; starter?: string; cpus?: string[] }, rnd = Math.random): TState {
  const n = order.length;
  if (n < 3 || n > 6) throw new Error('Trio se juega de 3 a 6 jugadores.');
  const useTeams = Boolean(opts.teams) && (n === 4 || n === 6);
  const deck = shuffle(buildDeck(), rnd);
  const hands: Record<string, TCard[]> = {};
  let middle: TCard[] = [];
  if (useTeams) {
    const per = 36 / n;
    order.forEach((p, i) => (hands[p] = sortHand(deck.slice(i * per, (i + 1) * per))));
  } else {
    const { hand, middle: mid } = DEAL[n];
    order.forEach((p, i) => (hands[p] = sortHand(deck.slice(i * hand, (i + 1) * hand))));
    middle = deck.slice(n * hand, n * hand + mid);
  }
  const teams = useTeams ? Array.from({ length: n / 2 }, (_, i) => [order[i], order[i + n / 2]]) : null;
  const trios: Record<string, number[]> = {};
  if (teams) teams.forEach((_, i) => (trios[`team:${i}`] = []));
  else order.forEach((p) => (trios[p] = []));
  const memory: Record<string, TMemory> = {};
  for (const c of opts.cpus ?? []) memory[c] = { middle: {}, ends: {} };
  const s: TState = {
    order: [...order],
    hands,
    middle,
    revealed: [],
    turn: Math.max(0, opts.starter ? order.indexOf(opts.starter) : 0),
    mode: opts.mode,
    teams,
    trios,
    phase: teams ? 'swap' : 'play',
    lastTurn: null,
    swap: teams ? { teams: teams.map((_, i) => i), picks: {} } : null,
    winner: null,
    winReason: null,
    memory,
    log: [],
  };
  log(s, teams ? 'Cada pareja puede cambiarse una carta.' : 'Empieza la partida.');
  return s;
}

export const currentPlayer = (s: TState) => s.order[s.turn];

/** ¿Se puede revelar desde aquí ahora? */
export function canReveal(s: TState, src: TSource): boolean {
  if (s.phase !== 'play') return false;
  if (src.t === 'middle') return src.idx >= 0 && src.idx < s.middle.length && Boolean(s.middle[src.idx]);
  return (s.hands[src.pid]?.length ?? 0) > 0;
}

/** El número que va a salir (sin revelarlo): para la CPU y para las pruebas. */
function peek(s: TState, src: TSource): TCard | null {
  if (src.t === 'middle') return s.middle[src.idx] ?? null;
  const h = s.hands[src.pid];
  if (!h?.length) return null;
  return src.side === 'low' ? h[0] : h[h.length - 1];
}

function connected(a: number, b: number) {
  return CONNECTIONS[a]?.includes(b) ?? false;
}

/** ¿Estos tríos ganan la partida en este modo? */
export function winningReason(trios: number[], mode: TMode): string | null {
  if (trios.includes(7)) return 'el trío del 7';
  if (mode === 'simple' && trios.length >= 3) return 'tres tríos';
  if (mode === 'spicy') {
    for (let i = 0; i < trios.length; i++) for (let j = i + 1; j < trios.length; j++) if (connected(trios[i], trios[j])) return `dos tríos conectados (${trios[i]} y ${trios[j]})`;
  }
  return null;
}

function remember(s: TState, src: TSource, depth: number, card: TCard) {
  for (const m of Object.values(s.memory)) {
    if (src.t === 'middle') m.middle[src.idx] = card.n;
    else {
      const e = (m.ends[src.pid] ??= { low: [], high: [] });
      const arr = src.side === 'low' ? e.low : e.high;
      arr.length = Math.min(arr.length, depth);
      arr[depth] = card.n;
    }
  }
}

/** La mano de un jugador ha cambiado de verdad (trío o cambio): lo recordado de ella deja de valer. */
function forgetHand(s: TState, pid: string) {
  for (const m of Object.values(s.memory)) delete m.ends[pid];
}

/** Revela una carta. Devuelve el estado nuevo (el turno puede acabar). */
function originOf(s: TState, r: TRevealed, pid: string, names?: Record<string, string>): string {
  if (r.from.t === 'middle') return `Centro, carta ${r.from.idx + 1}`;
  return `${r.from.pid === pid ? 'Su mano' : `Mano de ${nm(r.from.pid, names)}`} · ${r.from.side === 'low' ? 'la más baja' : 'la más alta'}`;
}

export function reveal(state: TState, src: TSource, names?: Record<string, string>): TState {
  if (!canReveal(state, src)) return state;
  const s = clone(state);
  const pid = currentPlayer(s);
  let card: TCard;
  let depth = 0;
  if (src.t === 'middle') {
    card = s.middle[src.idx]!;
    s.middle[src.idx] = null;
    s.revealed.push({ card, from: { t: 'middle', idx: src.idx } });
    log(s, `${nm(pid, names)} da la vuelta a una carta del centro: ${card.n}.`);
  } else {
    const h = s.hands[src.pid];
    // Cuántas ya se han sacado de ese lado de esa mano en este turno (para recordar la posición).
    depth = s.revealed.filter((r) => r.from.t === 'hand' && r.from.pid === src.pid && r.from.side === src.side).length;
    card = src.side === 'low' ? h.shift()! : h.pop()!;
    s.revealed.push({ card, from: { t: 'hand', pid: src.pid, side: src.side } });
    log(s, `${nm(pid, names)} revela ${src.side === 'low' ? 'la carta más baja' : 'la carta más alta'} ${src.pid === pid ? 'de su mano' : `de ${nm(src.pid, names)}`}: ${card.n}.`);
  }
  remember(s, src, depth, card);

  const prev = s.revealed.length >= 2 ? s.revealed[s.revealed.length - 2].card.n : null;
  if (prev !== null && prev !== card.n) {
    // No coincide: todas vuelven a su sitio y se acaba el turno.
    const cards = s.revealed.map((r) => r.card);
    const from = s.revealed.map((r) => originOf(s, r, pid, names));
    const origins = s.revealed.map((r) => r.from);
    for (const r of s.revealed) {
      if (r.from.t === 'middle') s.middle[r.from.idx] = r.card;
      else s.hands[r.from.pid] = sortHand([...s.hands[r.from.pid], r.card]);
    }
    s.revealed = [];
    s.lastTurn = { pid, result: 'mismatch', cards, from, origins };
    s.phase = 'turnEnd';
    log(s, `No coincide: las cartas vuelven a su sitio.`);
    return s;
  }
  if (s.revealed.length === 3) {
    // ¡Trío!
    const n = card.n;
    const cards = s.revealed.map((r) => r.card);
    const from = s.revealed.map((r) => originOf(s, r, pid, names));
    const origins = s.revealed.map((r) => r.from);
    for (const r of s.revealed) if (r.from.t === 'hand') forgetHand(s, r.from.pid);
    for (const m of Object.values(s.memory)) for (const r of s.revealed) if (r.from.t === 'middle') delete m.middle[r.from.idx];
    s.revealed = [];
    const owner = ownerOf(s, pid);
    s.trios[owner] = [...(s.trios[owner] ?? []), n];
    s.lastTurn = { pid, result: 'trio', cards, from, origins };
    log(s, `🎉 ${nm(pid, names)} consigue el trío del ${n}.`);
    const why = winningReason(s.trios[owner], s.mode);
    if (why) {
      s.winner = owner;
      s.winReason = why;
      s.phase = 'over';
      log(s, `🏆 ${s.teams ? 'Su equipo gana' : 'Gana'} con ${why}.`);
      return s;
    }
    s.phase = 'turnEnd';
    if (s.teams) {
      // Los equipos rivales pueden hacer un nuevo cambio.
      const mine = teamIndexOf(s, pid);
      s.swap = { teams: s.teams.map((_, i) => i).filter((i) => i !== mine), picks: {} };
    }
    return s;
  }
  return s;
}

/** Pasa al siguiente turno (tras ver las cartas del turno anterior) o a los cambios por equipos. */
export function nextTurn(state: TState, forgetChance = 0, rnd = Math.random): TState {
  if (state.phase !== 'turnEnd') return state;
  const s = clone(state);
  s.lastTurn = null;
  s.turn = (s.turn + 1) % s.order.length;
  // Memoria imperfecta de la CPU (nivel normal): olvida algunas cosas.
  if (forgetChance > 0) {
    for (const m of Object.values(s.memory)) {
      for (const k of Object.keys(m.middle)) if (rnd() < forgetChance) delete m.middle[Number(k)];
      for (const k of Object.keys(m.ends)) if (rnd() < forgetChance) delete m.ends[k];
    }
  }
  s.phase = s.swap ? 'swap' : 'play';
  return s;
}

/** Jugadores que tienen que decidir su cambio ahora. */
export function swapPending(s: TState): string[] {
  if (s.phase !== 'swap' || !s.swap || !s.teams) return [];
  return s.swap.teams.flatMap((t) => s.teams![t]).filter((p) => !(p in s.swap!.picks));
}

/** Un jugador elige la carta que da a su compañero (o `null`: no quiere cambiar). */
export function chooseSwap(state: TState, pid: string, uid: string | null, names?: Record<string, string>): TState {
  if (state.phase !== 'swap' || !state.swap || !swapPending(state).includes(pid)) return state;
  if (uid && !state.hands[pid].some((c) => c.uid === uid)) return state;
  const s = clone(state);
  s.swap!.picks[pid] = uid;
  if (swapPending(s).length) return s;
  // Todos han elegido: los cambios se hacen a la vez.
  for (const t of s.swap!.teams) {
    const [a, b] = s.teams![t];
    const ua = s.swap!.picks[a];
    const ub = s.swap!.picks[b];
    if (!ua || !ub) continue;
    const ca = s.hands[a].find((c) => c.uid === ua)!;
    const cb = s.hands[b].find((c) => c.uid === ub)!;
    s.hands[a] = sortHand([...s.hands[a].filter((c) => c.uid !== ua), cb]);
    s.hands[b] = sortHand([...s.hands[b].filter((c) => c.uid !== ub), ca]);
    forgetHand(s, a);
    forgetHand(s, b);
    log(s, `${nm(a, names)} y ${nm(b, names)} se cambian una carta.`);
  }
  s.swap = null;
  s.phase = 'play';
  return s;
}

// ---------------------------------------------------------------------------
// Rivales CPU: juegan con lo que han visto (no miran cartas ocultas).
// ---------------------------------------------------------------------------

interface Known {
  src: TSource;
}

/** Fuentes donde la CPU sabe (o ve) que hay un `n` accesible ahora mismo. */
function knownSources(s: TState, me: string, n: number): Known[] {
  const m = s.memory[me] ?? { middle: {}, ends: {} };
  const out: Known[] = [];
  for (const [k, v] of Object.entries(m.middle)) if (v === n && s.middle[Number(k)]) out.push({ src: { t: 'middle', idx: Number(k) } });
  for (const p of s.order) {
    const h = s.hands[p];
    if (!h.length) continue;
    if (p === me) {
      // Su propia mano la conoce entera.
      const lows = h.filter((c, i) => c.n === n && h.slice(0, i).every((x) => x.n === n)).length;
      const highs = h.filter((c, i) => c.n === n && h.slice(i + 1).every((x) => x.n === n)).length;
      for (let i = 0; i < Math.max(lows, highs); i++) out.push({ src: { t: 'hand', pid: p, side: lows >= highs ? 'low' : 'high' } });
      continue;
    }
    const e = m.ends[p];
    if (!e) continue;
    // Lo recordado de la mano, quitando lo que ya está boca arriba este turno.
    for (const side of ['low', 'high'] as const) {
      // Lo recordado de ese lado, quitando lo que ya está boca arriba este turno.
      const taken = s.revealed.filter((r) => r.from.t === 'hand' && r.from.pid === p && r.from.side === side).length;
      const seen = side === 'low' ? e.low : e.high;
      let cnt = 0;
      while (cnt + taken < seen.length && seen[cnt + taken] === n) cnt++;
      // Solo vale si lo siguiente que saldría es justo eso (no hay huecos sin ver delante).
      if (seen.length <= taken || seen[taken] == null) cnt = 0;
      for (let i = 0; i < cnt; i++) out.push({ src: { t: 'hand', pid: p, side } });
      if (cnt) break;
    }
  }
  return out;
}

const sameSrc = (a: TSource, b: TSource) => a.t === b.t && (a.t === 'middle' ? a.idx === (b as { idx: number }).idx : a.pid === (b as { pid: string }).pid && a.side === (b as { side: string }).side);

/** Elige qué revelar (la CPU que tiene el turno). */
export function cpuReveal(s: TState, rnd = Math.random): TSource | null {
  const me = currentPlayer(s);
  const opts: TSource[] = [];
  s.middle.forEach((c, idx) => c && opts.push({ t: 'middle', idx }));
  for (const p of s.order) if (s.hands[p].length) opts.push({ t: 'hand', pid: p, side: 'low' }, { t: 'hand', pid: p, side: 'high' });
  if (!opts.length) return null;
  const myTrios = s.trios[ownerOf(s, me)] ?? [];
  const value = (n: number) => (n === 7 ? 3 : s.mode === 'spicy' && myTrios.some((t) => connected(t, n)) ? 2 : 1);

  if (!s.revealed.length) {
    // Inicio del turno: el número con más copias localizadas.
    let best: { n: number; k: Known[]; score: number } | null = null;
    for (let n = 1; n <= 12; n++) {
      const k = knownSources(s, me, n);
      const score = Math.min(3, k.length) * 10 + value(n);
      if (k.length && (!best || score > best.score)) best = { n, k, score };
    }
    if (best && best.k.length >= 2) return best.k[0].src;
    // Si no sabe nada útil, empieza por su propia mano (sabe qué sale) o por el centro.
    const mine = s.hands[me];
    if (mine.length) return mine[0].n === mine[mine.length - 1].n || rnd() < 0.5 ? { t: 'hand', pid: me, side: 'low' } : { t: 'hand', pid: me, side: 'high' };
    return opts[Math.floor(rnd() * opts.length)];
  }

  const v = s.revealed[s.revealed.length - 1].card.n;
  const k = knownSources(s, me, v);
  if (k.length) return k[0].src;
  // No sabe dónde hay otro: prueba en el centro (cartas que no recuerda) o en el extremo de un rival que
  // podría tenerlo según lo que recuerda de su mano ordenada.
  const m = s.memory[me] ?? { middle: {}, ends: {} };
  const unknownMiddle = opts.filter((o) => o.t === 'middle' && !(o.idx in m.middle));
  const handGuess = opts.filter((o) => {
    if (o.t !== 'hand' || o.pid === me) return false;
    const e = m.ends[o.pid];
    if (!e) return true;
    if (o.side === 'low') return e.low.length === 0 || e.low[0] <= v;
    return e.high.length === 0 || e.high[0] >= v;
  });
  const pool = [...unknownMiddle, ...handGuess];
  const pick = pool.length ? pool : opts.filter((o) => !(o.t === 'hand' && o.pid === me));
  const choice = (pick.length ? pick : opts)[Math.floor(rnd() * (pick.length ? pick.length : opts.length))];
  return opts.find((o) => sameSrc(o, choice)) ?? choice;
}

/** Cambio por equipos de la CPU: da la carta que menos le sirve (una suelta, sin pareja en su mano). */
export function cpuSwapPick(s: TState, pid: string): string | null {
  const h = s.hands[pid];
  if (!h.length) return null;
  const count = (n: number) => h.filter((c) => c.n === n).length;
  const single = [...h].sort((a, b) => count(a.n) - count(b.n) || (a.n === 7 ? 1 : 0) - (b.n === 7 ? 1 : 0))[0];
  return count(single.n) === 1 ? single.uid : null;
}
