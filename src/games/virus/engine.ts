/**
 * VIRUS! — motor de reglas (sin interfaz). Reglamento oficial (Tranjis Games, 2016).
 *
 *  - 68 cartas: órganos (5 rojo, 5 verde, 5 azul, 5 amarillo, 1 multicolor), virus (4 de cada color
 *    y 1 multicolor), medicinas (4 de cada color y 4 multicolor) y tratamientos (Contagio ×2,
 *    Ladrón de órganos ×3, Transplante ×3, Guante de látex ×1, Error médico ×1).
 *  - 2 a 6 jugadores, 3 cartas cada uno. Gana quien tenga 4 órganos sanos de distinto color.
 *  - En tu turno: juega 1 carta o descarta las que quieras; después roba hasta tener 3.
 */

export type Color = 'red' | 'green' | 'blue' | 'yellow' | 'multi';
export type Treatment = 'transplant' | 'thief' | 'contagion' | 'glove' | 'error';

export interface VirusCard {
  uid: string;
  kind: 'organ' | 'virus' | 'medicine' | 'treatment';
  color?: Color;
  treatment?: Treatment;
  slot: string;
}

export interface OrganSlot {
  organ: VirusCard;
  /** Virus o medicinas encima (como mucho 2). */
  on: VirusCard[];
}

export interface VirusState {
  order: string[];
  hands: Record<string, VirusCard[]>;
  bodies: Record<string, OrganSlot[]>;
  deck: VirusCard[];
  discard: VirusCard[];
  turn: number;
  /** Jugadores que perdieron su mano por el Guante de látex. */
  lostTurn: Record<string, boolean>;
  winner: string | null;
  log: string[];
}

export const COLORS: Exclude<Color, 'multi'>[] = ['red', 'green', 'blue', 'yellow'];
export const COLOR_NAMES: Record<Color, string> = { red: 'rojo', green: 'verde', blue: 'azul', yellow: 'amarillo', multi: 'multicolor' };
export const TREATMENT_NAMES: Record<Treatment, string> = {
  transplant: 'Transplante',
  thief: 'Ladrón de órganos',
  contagion: 'Contagio',
  glove: 'Guante de látex',
  error: 'Error médico',
};
export const TREATMENT_COUNTS: Record<Treatment, number> = { contagion: 2, thief: 3, transplant: 3, glove: 1, error: 1 };

export function cardName(c: VirusCard): string {
  if (c.kind === 'treatment') return TREATMENT_NAMES[c.treatment!];
  const k = c.kind === 'organ' ? 'Órgano' : c.kind === 'virus' ? 'Virus' : 'Medicina';
  return `${k} ${COLOR_NAMES[c.color!]}`;
}

function shuffle<T>(arr: T[], rnd = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function buildDeck(rnd = Math.random): VirusCard[] {
  const d: VirusCard[] = [];
  let n = 0;
  const add = (kind: VirusCard['kind'], color: Color, times: number) => {
    for (let i = 0; i < times; i++) d.push({ uid: `x${++n}`, kind, color, slot: `${kind}-${color}` });
  };
  for (const c of COLORS) {
    add('organ', c, 5);
    add('virus', c, 4);
    add('medicine', c, 4);
  }
  add('organ', 'multi', 1);
  add('virus', 'multi', 1);
  add('medicine', 'multi', 4);
  for (const [t, times] of Object.entries(TREATMENT_COUNTS) as [Treatment, number][]) {
    for (let i = 0; i < times; i++) d.push({ uid: `x${++n}`, kind: 'treatment', treatment: t, slot: `treat-${t}` });
  }
  return shuffle(d, rnd);
}

const clone = (s: VirusState): VirusState => JSON.parse(JSON.stringify(s)) as VirusState;
const nm = (pid: string, names?: Record<string, string>) => names?.[pid] ?? pid;
const log = (s: VirusState, m: string) => (s.log = [...s.log.slice(-39), m]);

/** Los colores encajan si son iguales o si uno de los dos es multicolor. */
export const matches = (a?: Color, b?: Color) => a === 'multi' || b === 'multi' || a === b;

export type OrganStatus = 'free' | 'infected' | 'vaccinated' | 'immune';
export function status(o: OrganSlot): OrganStatus {
  if (!o.on.length) return 'free';
  if (o.on[0].kind === 'virus') return 'infected';
  return o.on.length >= 2 ? 'immune' : 'vaccinated';
}
export const healthy = (o: OrganSlot) => status(o) !== 'infected';

/** ¿Hay 4 órganos sanos de distinto color? (el multicolor cuenta como el que falte). */
export function isComplete(body: OrganSlot[]): boolean {
  const ok = body.filter(healthy);
  const colors = new Set(ok.filter((o) => o.organ.color !== 'multi').map((o) => o.organ.color));
  return colors.size + (ok.some((o) => o.organ.color === 'multi') ? 1 : 0) >= 4;
}

const hasColor = (body: OrganSlot[], c: Color) => body.some((o) => o.organ.color === c);

/** ¿Puede este cuerpo recibir un órgano de color `c` (sin quitarle `except`)? */
function canHold(body: OrganSlot[], c: Color, except?: VirusCard) {
  return !body.some((o) => o.organ.color === c && o.organ.uid !== except?.uid);
}

function drawOne(s: VirusState): VirusCard | null {
  if (!s.deck.length) {
    if (!s.discard.length) return null;
    // Se voltea la pila de descartes sin barajar: la primera que se descartó queda arriba.
    s.deck = [...s.discard].reverse();
    s.discard = [];
    log(s, '🔄 Se acaba el mazo: se voltea la pila de descartes.');
  }
  return s.deck.pop() ?? null;
}

function refill(s: VirusState, pid: string) {
  while (s.hands[pid].length < 3) {
    const c = drawOne(s);
    if (!c) break;
    s.hands[pid].push(c);
  }
}

export function newGame(order: string[], starter = 0, rnd = Math.random, names?: Record<string, string>): VirusState {
  const deck = buildDeck(rnd);
  const s: VirusState = {
    order,
    hands: {},
    bodies: Object.fromEntries(order.map((p) => [p, []])),
    deck,
    discard: [],
    turn: starter,
    lostTurn: {},
    winner: null,
    log: [],
  };
  for (const p of order) s.hands[p] = deck.splice(deck.length - 3, 3);
  log(s, `🦠 Empieza ${nm(order[starter], names)}.`);
  return s;
}

export const currentPlayer = (s: VirusState) => s.order[s.turn];

function checkWinner(s: VirusState, first: string, names?: Record<string, string>) {
  const ordered = [first, ...s.order.filter((p) => p !== first)];
  for (const p of ordered) {
    if (isComplete(s.bodies[p])) {
      s.winner = p;
      log(s, `🏆 ${nm(p, names)} completa su cuerpo y gana.`);
      return;
    }
  }
}

/** Fases 2 y 3: robar hasta 3 y pasar al siguiente (los que perdieron la mano roban y pierden el turno). */
function endTurn(s: VirusState, names?: Record<string, string>) {
  const pid = currentPlayer(s);
  checkWinner(s, pid, names);
  if (s.winner) return;
  refill(s, pid);
  s.turn = (s.turn + 1) % s.order.length;
  let guard = 0;
  while (s.lostTurn[currentPlayer(s)] && guard++ < s.order.length) {
    const p = currentPlayer(s);
    s.lostTurn[p] = false;
    refill(s, p);
    log(s, `🧤 ${nm(p, names)} solo puede robar una mano nueva y pierde el turno.`);
    s.turn = (s.turn + 1) % s.order.length;
  }
}

// ---------------------------------------------------------------------------
// Jugadas
// ---------------------------------------------------------------------------

export type VirusMove =
  | { t: 'organ'; card: string }
  | { t: 'virus'; card: string; target: string; organ: string }
  | { t: 'medicine'; card: string; organ: string }
  | { t: 'transplant'; card: string; a: { pid: string; organ: string }; b: { pid: string; organ: string } }
  | { t: 'thief'; card: string; from: string; organ: string }
  /** `plan`: a dónde va cada virus (si no se da, se reparte solo). Hay que trasladar tantos como se pueda. */
  | { t: 'contagion'; card: string; plan?: ContagionStep[] }
  | { t: 'glove'; card: string }
  | { t: 'error'; card: string; target: string }
  | { t: 'discard'; cards: string[] };

const findOrgan = (s: VirusState, pid: string, uid: string) => s.bodies[pid]?.find((o) => o.organ.uid === uid);

/** ¿Qué pasa al poner este virus en este órgano? (null si no se puede). */
export function virusEffect(v: VirusCard, o: OrganSlot): 'infect' | 'extirpate' | 'devaccinate' | null {
  if (!matches(v.color, o.organ.color)) return null;
  const st = status(o);
  if (st === 'immune') return null;
  if (st === 'free') return 'infect';
  if (st === 'infected') return 'extirpate';
  return matches(v.color, o.on[0].color) ? 'devaccinate' : null;
}

/** ¿Qué pasa al poner esta medicina en este órgano? (null si no se puede). */
export function medicineEffect(m: VirusCard, o: OrganSlot): 'cure' | 'vaccinate' | 'immunize' | null {
  const st = status(o);
  if (st === 'immune') return null;
  if (st === 'infected') return matches(m.color, o.on[0].color) ? 'cure' : null;
  if (!matches(m.color, o.organ.color)) return null;
  return st === 'free' ? 'vaccinate' : 'immunize';
}

export type ContagionStep = { from: string; to: { pid: string; organ: string } };

/** Virus que se pueden contagiar: asignación máxima de mis virus a órganos libres de otros. */
export function contagionPlan(s: VirusState, pid: string, prefer?: (target: string) => number): { from: string; to: { pid: string; organ: string } }[] {
  const mine = s.bodies[pid].filter((o) => status(o) === 'infected');
  const targets: { pid: string; organ: OrganSlot }[] = [];
  for (const p of s.order) if (p !== pid) for (const o of s.bodies[p]) if (status(o) === 'free') targets.push({ pid: p, organ: o });
  if (prefer) targets.sort((a, b) => prefer(b.pid) - prefer(a.pid));
  // Emparejamiento máximo (caminos aumentantes).
  const match = new Map<number, number>(); // target -> mine index
  const can = (i: number, j: number) => matches(mine[i].on[0].color, targets[j].organ.organ.color);
  const tryAssign = (i: number, seen: Set<number>): boolean => {
    for (let j = 0; j < targets.length; j++) {
      if (!can(i, j) || seen.has(j)) continue;
      seen.add(j);
      if (!match.has(j) || tryAssign(match.get(j)!, seen)) {
        match.set(j, i);
        return true;
      }
    }
    return false;
  };
  for (let i = 0; i < mine.length; i++) tryAssign(i, new Set());
  return [...match.entries()].map(([j, i]) => ({ from: mine[i].organ.uid, to: { pid: targets[j].pid, organ: targets[j].organ.organ.uid } }));
}

/** Un reparto de Contagio elegido a mano: virus propios distintos a órganos libres distintos de otros, del color que toca, y tantos como se pueda. */
export function validContagion(s: VirusState, pid: string, plan: ContagionStep[], max = contagionPlan(s, pid).length): boolean {
  if (plan.length !== max) return false;
  const froms = new Set<string>();
  const tos = new Set<string>();
  for (const p of plan) {
    const src = findOrgan(s, pid, p.from);
    const dst = p.to.pid === pid ? undefined : findOrgan(s, p.to.pid, p.to.organ);
    if (!src || !dst || status(src) !== 'infected' || status(dst) !== 'free') return false;
    if (!matches(src.on[0].color, dst.organ.color)) return false;
    if (froms.has(p.from) || tos.has(`${p.to.pid}:${p.to.organ}`)) return false;
    froms.add(p.from);
    tos.add(`${p.to.pid}:${p.to.organ}`);
  }
  return true;
}

/** Comprueba si una jugada es legal. */
export function isLegal(s: VirusState, m: VirusMove): boolean {
  if (s.winner) return false;
  const pid = currentPlayer(s);
  const hand = s.hands[pid];
  if (m.t === 'discard') return (m.cards.length > 0 || hand.length === 0) && m.cards.every((u) => hand.some((c) => c.uid === u));
  const card = hand.find((c) => c.uid === m.card);
  if (!card) return false;
  const me = s.bodies[pid];
  switch (m.t) {
    case 'organ':
      return card.kind === 'organ' && !hasColor(me, card.color!);
    case 'virus': {
      if (card.kind !== 'virus' || m.target === pid) return false;
      const o = findOrgan(s, m.target, m.organ);
      return Boolean(o && virusEffect(card, o));
    }
    case 'medicine': {
      if (card.kind !== 'medicine') return false;
      const o = findOrgan(s, pid, m.organ);
      return Boolean(o && medicineEffect(card, o));
    }
    case 'transplant': {
      if (card.treatment !== 'transplant' || m.a.pid === m.b.pid) return false;
      const a = findOrgan(s, m.a.pid, m.a.organ);
      const b = findOrgan(s, m.b.pid, m.b.organ);
      if (!a || !b || status(a) === 'immune' || status(b) === 'immune') return false;
      return canHold(s.bodies[m.a.pid], b.organ.color!, a.organ) && canHold(s.bodies[m.b.pid], a.organ.color!, b.organ);
    }
    case 'thief': {
      if (card.treatment !== 'thief' || m.from === pid) return false;
      const o = findOrgan(s, m.from, m.organ);
      return Boolean(o && status(o) !== 'immune' && !hasColor(me, o.organ.color!));
    }
    case 'contagion': {
      if (card.treatment !== 'contagion') return false;
      const max = contagionPlan(s, pid).length;
      if (!max) return false;
      return !m.plan || validContagion(s, pid, m.plan, max);
    }
    case 'glove':
      return card.treatment === 'glove';
    case 'error':
      return card.treatment === 'error' && m.target !== pid && s.order.includes(m.target);
  }
}

export function apply(state: VirusState, m: VirusMove, names?: Record<string, string>, prefer?: (target: string) => number): VirusState {
  if (!isLegal(state, m)) return state;
  const s = clone(state);
  const pid = currentPlayer(s);
  const hand = s.hands[pid];
  const take = (uid: string) => hand.splice(hand.findIndex((c) => c.uid === uid), 1)[0];
  const who = nm(pid, names);
  switch (m.t) {
    case 'discard': {
      for (const u of m.cards) s.discard.push(take(u));
      if (m.cards.length) log(s, `${who} descarta ${m.cards.length} carta${m.cards.length > 1 ? 's' : ''}.`);
      else log(s, `${who} no tiene cartas y pasa.`);
      break;
    }
    case 'organ': {
      const c = take(m.card);
      s.bodies[pid].push({ organ: c, on: [] });
      log(s, `${who} coloca un ${cardName(c).toLowerCase()}.`);
      break;
    }
    case 'virus': {
      const c = take(m.card);
      const body = s.bodies[m.target];
      const o = body.find((x) => x.organ.uid === m.organ)!;
      const eff = virusEffect(c, o)!;
      if (eff === 'infect') {
        o.on.push(c);
        log(s, `🦠 ${who} infecta el órgano ${COLOR_NAMES[o.organ.color!]} de ${nm(m.target, names)}.`);
      } else if (eff === 'extirpate') {
        s.discard.push(o.organ, ...o.on, c);
        body.splice(body.indexOf(o), 1);
        log(s, `💀 ${who} extirpa el órgano ${COLOR_NAMES[o.organ.color!]} de ${nm(m.target, names)}.`);
      } else {
        s.discard.push(...o.on.splice(0), c);
        log(s, `🦠 ${who} destruye la vacuna del órgano ${COLOR_NAMES[o.organ.color!]} de ${nm(m.target, names)}.`);
      }
      break;
    }
    case 'medicine': {
      const c = take(m.card);
      const o = findOrgan(s, pid, m.organ)!;
      const eff = medicineEffect(c, o)!;
      if (eff === 'cure') {
        s.discard.push(...o.on.splice(0), c);
        log(s, `💊 ${who} cura su órgano ${COLOR_NAMES[o.organ.color!]}.`);
      } else {
        o.on.push(c);
        log(s, eff === 'vaccinate' ? `💉 ${who} vacuna su órgano ${COLOR_NAMES[o.organ.color!]}.` : `🛡️ ${who} inmuniza su órgano ${COLOR_NAMES[o.organ.color!]}.`);
      }
      break;
    }
    case 'transplant': {
      s.discard.push(take(m.card));
      const A = s.bodies[m.a.pid];
      const B = s.bodies[m.b.pid];
      const ia = A.findIndex((o) => o.organ.uid === m.a.organ);
      const ib = B.findIndex((o) => o.organ.uid === m.b.organ);
      [A[ia], B[ib]] = [B[ib], A[ia]];
      log(s, `🔁 ${who} hace un Transplante entre ${nm(m.a.pid, names)} y ${nm(m.b.pid, names)}.`);
      break;
    }
    case 'thief': {
      s.discard.push(take(m.card));
      const from = s.bodies[m.from];
      const i = from.findIndex((o) => o.organ.uid === m.organ);
      const [o] = from.splice(i, 1);
      s.bodies[pid].push(o);
      log(s, `🫳 ${who} roba el órgano ${COLOR_NAMES[o.organ.color!]} de ${nm(m.from, names)}.`);
      break;
    }
    case 'contagion': {
      const plan = m.plan ?? contagionPlan(s, pid, prefer);
      s.discard.push(take(m.card));
      for (const p of plan) {
        const src = findOrgan(s, pid, p.from)!;
        const dst = findOrgan(s, p.to.pid, p.to.organ)!;
        dst.on.push(src.on.splice(0, 1)[0]);
      }
      log(s, `🤧 ${who} contagia ${plan.length} virus.`);
      break;
    }
    case 'glove': {
      s.discard.push(take(m.card));
      for (const p of s.order) {
        if (p === pid) continue;
        s.discard.push(...s.hands[p]);
        s.hands[p] = [];
        s.lostTurn[p] = true;
      }
      log(s, `🧤 ${who} usa el Guante de látex: los demás descartan su mano.`);
      break;
    }
    case 'error': {
      s.discard.push(take(m.card));
      [s.bodies[pid], s.bodies[m.target]] = [s.bodies[m.target], s.bodies[pid]];
      log(s, `🔀 Error médico: ${who} cambia su cuerpo con el de ${nm(m.target, names)}.`);
      break;
    }
  }
  endTurn(s, names);
  return s;
}

/** Todas las jugadas legales de una carta (sin descartes). */
export function movesFor(s: VirusState, cardUid: string): VirusMove[] {
  const pid = currentPlayer(s);
  const card = s.hands[pid].find((c) => c.uid === cardUid);
  if (!card) return [];
  const out: VirusMove[] = [];
  const push = (m: VirusMove) => isLegal(s, m) && out.push(m);
  if (card.kind === 'organ') push({ t: 'organ', card: card.uid });
  if (card.kind === 'virus') for (const p of s.order) for (const o of s.bodies[p]) push({ t: 'virus', card: card.uid, target: p, organ: o.organ.uid });
  if (card.kind === 'medicine') for (const o of s.bodies[pid]) push({ t: 'medicine', card: card.uid, organ: o.organ.uid });
  if (card.treatment === 'thief') for (const p of s.order) for (const o of s.bodies[p]) push({ t: 'thief', card: card.uid, from: p, organ: o.organ.uid });
  if (card.treatment === 'transplant') {
    const all = s.order.flatMap((p) => s.bodies[p].map((o) => ({ pid: p, organ: o.organ.uid })));
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) push({ t: 'transplant', card: card.uid, a: all[i], b: all[j] });
  }
  if (card.treatment === 'contagion') push({ t: 'contagion', card: card.uid });
  if (card.treatment === 'glove') push({ t: 'glove', card: card.uid });
  if (card.treatment === 'error') for (const p of s.order) push({ t: 'error', card: card.uid, target: p });
  return out;
}

// ---------------------------------------------------------------------------
// CPU
// ---------------------------------------------------------------------------

/** Valor de un cuerpo: órganos sanos distintos y protegidos. */
export function bodyScore(body: OrganSlot[]): number {
  let v = 0;
  for (const o of body) {
    const st = status(o);
    v += st === 'immune' ? 4 : st === 'vaccinated' ? 2.5 : st === 'free' ? 2 : 0.5;
  }
  return v + (isComplete(body) ? 100 : 0);
}

export function cpuMove(s: VirusState, names?: Record<string, string>): VirusState {
  if (s.winner) return s;
  const me = currentPlayer(s);
  const hand = s.hands[me];
  if (!hand.length) return apply(s, { t: 'discard', cards: [] }, names);
  const standing = (p: string) => bodyScore(s.bodies[p]);
  const prefer = (p: string) => standing(p);
  let best: { m: VirusMove; v: number } | null = null;
  for (const c of hand) {
    for (const m of movesFor(s, c.uid)) {
      const next = apply(s, m, names, prefer);
      if (next === s) continue;
      if (next.winner === me) return next;
      const rivals = s.order.filter((p) => p !== me);
      const rivalBest = Math.max(0, ...rivals.map((p) => bodyScore(next.bodies[p])));
      let v = bodyScore(next.bodies[me]) - rivalBest * 0.9;
      if (next.winner && next.winner !== me) v -= 1000;
      if (m.t === 'glove') v += 0.5;
      if (!best || v > best.v) best = { m, v };
    }
  }
  const baseline = bodyScore(s.bodies[me]) - Math.max(0, ...s.order.filter((p) => p !== me).map(standing)) * 0.9;
  if (best && best.v > baseline - 0.01) return apply(s, best.m, names, prefer);
  // Sin buena jugada: descarta las cartas que no sirven (o una cualquiera).
  const useless = hand.filter((c) => movesFor(s, c.uid).length === 0 || (c.kind === 'organ' && hasColor(s.bodies[me], c.color!)));
  return apply(s, { t: 'discard', cards: (useless.length ? useless : [hand[0]]).map((c) => c.uid) }, names);
}
