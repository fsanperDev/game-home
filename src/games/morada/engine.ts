/**
 * La Morada Maldita — acompañante de mesa (Mercurio, Sergio Ortiz). Se juega con las gemas y las cartas de
 * verdad: la app lleva las rondas, la cuenta atrás, las maldiciones y eventos, el botín y los puntos.
 *
 * Según el reglamento:
 *  - 2 a 6 jugadores. 100 cartas de reto, 65 gemas, 9 cartas a doble cara (maldición / evento) y la joya morada.
 *  - Cartas de reto por jugador: 2 y 3 jugadores → 5; 4, 5 y 6 → 4. En fila, boca abajo.
 *  - Se ponen 5 cartas de maldición/evento (4 con 5 y 6 jugadores): indican las rondas (5 con 2–4 jugadores, 4 con 5–6).
 *  - Cada ronda se juega a la vez: el jugador de más edad dice «3, 2, 1, ¡a por las gemas!». Se cumple cada reto con
 *    una gema (solo una mano). Si la gema no está disponible, vale una redonda (pero si estaba, el reto es fallido).
 *    El primero en completar todos coge la joya morada y la ronda acaba.
 *  - Comprobación: desde quien cogió la joya y en el sentido de las agujas del reloj. Los retos correctos van al montón
 *    de retos conseguidos (puntos al final); los incorrectos se descartan. Los no completados van debajo de la joya
 *    como botín para la ronda siguiente.
 *  - Quien coja la joya en la siguiente ronda se lleva el botín si no ha cometido ningún error; si se equivoca, el botín
 *    sigue y crece. Si quien coge la joya acierta todo y no hay botín (como en la primera ronda), roba 2 cartas de reto
 *    como premio.
 *  - Quien cogió la joya recibe una carta de maldición (acierte o no), que le afecta la ronda siguiente y luego se
 *    descarta. Solo una a la vez: si ya tenía una, se descarta la anterior. En la última ronda se la lleva, pero no se usa.
 *  - Variante con eventos: la cara de evento visible afecta a todos esa ronda; al robar la maldición se descubre otro.
 *    Los eventos se acumulan con la maldición; solo un evento por ronda.
 *  - Final: gana quien más puntos tenga (esquinas de las cartas). Empate: más cartas de reto; si sigue, se comparte.
 */

export interface MCurse {
  id: string;
  name: string;
  text: string;
}

/** Las 9 maldiciones del reglamento. */
export const CURSES: MCurse[] = [
  { id: 'codo', name: '¡Hinca el codo!', text: 'Juegas con el codo pegado a la mesa sin levantarlo y coges las gemas con esa mano. Si alguien ve que lo separas, devuelves al centro la gema que estabas cogiendo. El codo se puede arrastrar por la mesa.' },
  { id: 'atadas', name: '¡Manos atadas!', text: 'Pones las manos detrás de la espalda, como si estuvieras atado, y buscas las gemas con la mirada. Solo puedes mover una mano cuando encuentres la gema; después de colocarla y levantar la siguiente carta, la vuelves a poner detrás.' },
  { id: 'tres', name: '¡Tres veces maldición!', text: 'Después del «3, 2, 1, ¡a por las gemas!», te levantas, te alejas de la mesa y gritas «¡Maldición, maldición y tres veces maldición!». Luego vuelves a sentarte y empiezas a jugar.' },
  { id: 'avaricia', name: 'Avaricia', text: 'Tienes una carta de reto más: juegas con 6 cartas mientras el resto juega con sus 5 (una menos en partidas de 4 a 6 jugadores).' },
  { id: 'giro', name: 'Giro inesperado', text: 'Cuando consigas un reto, te levantas, das una vuelta a la silla y vuelves a sentarte.' },
  { id: 'toma', name: '¡Toma!', text: 'Cuando consigas un reto, das una palmada y gritas «¡Toma!». Con cada reto, más palmadas: primer reto una palmada y un «¡Toma!», segundo reto dos palmadas y un «¡Toma!», y así sucesivamente.' },
  { id: 'doble', name: 'Vista doble', text: 'Una vez completados todos los retos, vuelves a completar el reto que más puntos otorgue (si hay varios, eliges). Puedes seguir cogiendo la gema redonda si no estuviera la gema del reto.' },
  { id: 'ladies', name: 'Ladies and Gentlemen', text: 'Antes de coger una gema, la anuncias dando su descripción. Por ejemplo: «Damas y caballeros, me dispongo a coger la gema verde y morada con 5 lados».' },
  { id: 'bendecidos', name: 'Todos bendecidos… ¡menos tú!', text: 'Consulta el texto de esta maldición en el reglamento (no se pudo leer completo).' },
];

/** Los eventos del reglamento (variante con eventos). */
export const EVENTS: MCurse[] = [
  { id: 'arrastrando', name: 'Arrastrando gemas', text: 'Se cogen las gemas con un dedo, arrastrándolas hasta la carta. Una vez que la gema toca la carta, se puede coger para ponerla encima.' },
  { id: 'cielo', name: 'Gemas que caen del cielo', text: 'Los jugadores deben colocar las gemas sobre las cartas de una forma especial: consulta el final de este evento en el reglamento (no se pudo leer completo).' },
  { id: 'tusgemas', name: 'Me gustan tus gemas', text: 'Cada jugador completa los retos del jugador de su izquierda. Al terminar un reto, también le da la vuelta a la siguiente carta, y al final de la ronda puntúa por esos retos, no por los que tiene delante.' },
  { id: 'luz', name: '¿Quién ha apagado la luz?', text: 'Se juega con todas las gemas boca abajo. Al buscar se les puede dar la vuelta, pero si no es la que se busca, se deja de nuevo boca abajo.' },
  { id: 'yujuuu', name: '¡Yujuuu!', text: 'Cada vez que un jugador complete un reto, levanta los brazos y grita «¡Yujuuu!».' },
  { id: 'queman', name: 'Las gemas queman', text: 'Se cogen las gemas con los dos dedos meñiques y se llevan así hasta las cartas.' },
  { id: 'eran', name: '¿Qué gemas eran?', text: 'Antes de empezar la ronda, los jugadores pueden mirar sus cartas de reto para memorizarlas y las vuelven a dejar boca abajo en fila. No pueden volver a mirarlas. Después se comprueba como siempre.' },
  { id: 'pirita', name: 'Poseídos por Pirita', text: 'Pirita era la perrita del dueño de la mansión. Todos hacen de «Piri»: buscan y huelen las gemas, y al encontrar una ladran 2 veces de felicidad.' },
];

export const cardsPerPlayer = (n: number) => (n <= 3 ? 5 : 4);
export const roundsFor = (n: number) => (n <= 4 ? 5 : 4);

export interface MRoundEntry {
  /** Puntos de los retos correctos de esta ronda (los de la esquina de cada carta). */
  points: number;
  /** Número de retos correctos. */
  correct: number;
  /** Retos sin completar (van al botín). */
  incomplete: number;
  /** Retos incorrectos (se descartan). */
  wrong: number;
}

export interface MState {
  order: string[];
  round: number;
  rounds: number;
  events: boolean;
  /** Evento de esta ronda (variante con eventos): la cara que se ve en la mesa. */
  event: string | null;
  usedCurses: string[];
  usedEvents: string[];
  curses: Record<string, string | null>;
  /** Maldición que recibe quien cogió la joya (se aplica la ronda siguiente). */
  nextCurse: Record<string, string | null>;
  botin: { cards: number };
  points: Record<string, number>;
  cards: Record<string, number>;
  phase: 'ready' | 'playing' | 'check' | 'over';
  grabber: string | null;
  startedAt?: number;
  history: { round: number; grabber: string; entries: Record<string, MRoundEntry>; botinTaken: number; prize: boolean; curse: string | null }[];
  log: string[];
}

function shuffle<T>(a: T[], rnd = Math.random): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

export const curseById = (id: string | null | undefined) => CURSES.find((c) => c.id === id) ?? null;
export const eventById = (id: string | null | undefined) => EVENTS.find((c) => c.id === id) ?? null;

export function newGame(order: string[], opts: { events: boolean }, rnd = Math.random): MState {
  if (order.length < 2 || order.length > 6) throw new Error('La Morada Maldita se juega de 2 a 6 jugadores');
  const rounds = roundsFor(order.length);
  const event = opts.events ? shuffle(EVENTS.map((c) => c.id), rnd)[0] : null;
  return {
    order,
    round: 1,
    rounds,
    events: opts.events,
    event,
    usedCurses: [],
    usedEvents: event ? [event] : [],
    curses: Object.fromEntries(order.map((p) => [p, null])),
    nextCurse: Object.fromEntries(order.map((p) => [p, null])),
    botin: { cards: 0 },
    points: Object.fromEntries(order.map((p) => [p, 0])),
    cards: Object.fromEntries(order.map((p) => [p, 0])),
    phase: 'ready',
    grabber: null,
    history: [],
    log: ['Preparad las gemas y repartid las cartas de reto.'],
  };
}

/** Evento de la ronda actual (cara visible de la carta de arriba). */
export const currentEvent = (s: MState) => (s.events ? eventById(s.event) : null);

/** El evento que se ve en la mesa (se puede cambiar para que coincida con tus cartas). */
export function setEvent(s: MState, id: string): MState {
  if (!s.events || s.phase !== 'ready' || !eventById(id)) return s;
  return { ...s, event: id, usedEvents: [...s.usedEvents.filter((e) => e !== s.event), id] };
}

/** Propuesta al azar de la siguiente carta (maldición o evento) entre las que aún no han salido. */
export function suggest(list: MCurse[], used: string[], rnd = Math.random): string {
  const left = list.filter((c) => !used.includes(c.id));
  const pool = left.length ? left : list;
  return pool[Math.floor(rnd() * pool.length)].id;
}

export function start(s: MState): MState {
  if (s.phase !== 'ready') return s;
  return { ...s, phase: 'playing', startedAt: Date.now(), log: [...s.log, `Ronda ${s.round}: «3, 2, 1, ¡a por las gemas!»`] };
}

/** Alguien ha completado todos sus retos y coge la joya morada: la ronda acaba. */
export function grab(s: MState, pid: string, names: Record<string, string> = {}): MState {
  if (s.phase !== 'playing' || !s.order.includes(pid)) return s;
  return { ...s, phase: 'check', grabber: pid, log: [...s.log, `¡${names[pid] ?? pid} coge la joya morada!`] };
}

/** Orden de comprobación: desde quien cogió la joya, en el sentido de las agujas del reloj. */
export const checkOrder = (s: MState) => {
  const i = Math.max(0, s.order.indexOf(s.grabber ?? s.order[0]));
  return s.order.map((_, k) => s.order[(i + k) % s.order.length]);
};

export interface CheckInput {
  entries: Record<string, MRoundEntry>;
  /** Puntos de las cartas que se lleva quien cogió la joya (botín o las 2 de premio), si acertó todo. */
  bonusPoints: number;
  /** Maldición que ha robado quien cogió la joya (la de tu mesa). */
  curse: string;
  /** Evento que se descubre para la siguiente ronda (variante con eventos). */
  nextEvent?: string;
}

export function finishCheck(s: MState, input: CheckInput, names: Record<string, string> = {}): MState {
  if (s.phase !== 'check' || !s.grabber) return s;
  const g = s.grabber;
  const points = { ...s.points };
  const cards = { ...s.cards };
  let incomplete = 0;
  for (const p of s.order) {
    const e = input.entries[p] ?? { points: 0, correct: 0, incomplete: 0, wrong: 0 };
    points[p] += Math.max(0, e.points);
    cards[p] += Math.max(0, e.correct);
    incomplete += Math.max(0, e.incomplete);
  }
  const ge = input.entries[g];
  const grabberPerfect = Boolean(ge && ge.wrong === 0);
  let botinTaken = 0;
  let prize = false;
  const log = [...s.log];
  if (grabberPerfect) {
    if (s.botin.cards > 0) {
      botinTaken = s.botin.cards;
      log.push(`${names[g] ?? g} no ha fallado ninguno y se lleva el botín (${botinTaken} cartas).`);
    } else {
      prize = true;
      log.push(`${names[g] ?? g} no ha fallado ninguno y no había botín: roba 2 cartas de reto como premio.`);
    }
    points[g] += Math.max(0, input.bonusPoints);
    cards[g] += prize ? 2 : botinTaken;
  } else if (s.botin.cards > 0) log.push('Quien cogió la joya ha fallado algún reto: el botín se queda en el centro.');
  // Los retos no completados van al botín para la siguiente ronda.
  const botin = { cards: (grabberPerfect ? 0 : s.botin.cards) + incomplete };
  // Quien cogió la joya recibe la maldición (se descarta la que tuviera); se descubre el evento siguiente.
  const curse = curseById(input.curse)?.id ?? null;
  const curses = Object.fromEntries(s.order.map((p) => [p, p === g ? curse : null]));
  log.push(curse ? `${names[g] ?? g} recibe la maldición «${curseById(curse)?.name}»${s.round >= s.rounds ? ' (ya no se usa: era la última ronda)' : ''}.` : '');
  const history = [...s.history, { round: s.round, grabber: g, entries: input.entries, botinTaken, prize, curse }];
  const nextEvent = s.events && s.round < s.rounds ? (eventById(input.nextEvent)?.id ?? null) : null;
  const base: MState = {
    ...s,
    points,
    cards,
    botin,
    curses,
    history,
    grabber: null,
    usedCurses: curse ? [...s.usedCurses, curse] : s.usedCurses,
    event: nextEvent,
    usedEvents: nextEvent ? [...s.usedEvents, nextEvent] : s.usedEvents,
    log: log.filter(Boolean),
  };
  if (s.round >= s.rounds) return { ...base, phase: 'over' };
  return { ...base, phase: 'ready', round: s.round + 1 };
}

export function winners(s: MState): string[] {
  const best = Math.max(...s.order.map((p) => s.points[p]));
  let w = s.order.filter((p) => s.points[p] === best);
  const mc = Math.max(...w.map((p) => s.cards[p]));
  w = w.filter((p) => s.cards[p] === mc);
  return w;
}

/** Cartas de reto que hay que repartir a cada jugador esta ronda (Avaricia: una más). */
export const dealFor = (s: MState, pid: string) => cardsPerPlayer(s.order.length) + (s.curses[pid] === 'avaricia' ? 1 : 0);
