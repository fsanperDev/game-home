/**
 * Piezas personalizables de cada juego del Salón («kit»): cartas, dados, fichas y tapete.
 *
 * Todo es opcional: lo que no se personaliza usa el aspecto original del juego. Las imágenes
 * se guardan reducidas (data URL) y se adaptan al tamaño de la pieza con su encuadre
 * (recortar / encajar / estirar, posición y zoom), así que el tamaño de las cartas es libre.
 */
import { DISH_COUNTS_FROM_SHEETS as FRIEGAS_DISH_COUNTS, OLD_SHEET_COUNTS as FRIEGAS_OLD_COUNTS } from '../../games/friegas/engine';
import { ARCADE_UNIQUE_CARDS, LACUENTA_COPIES_PER_PRICE, type ArcadeGameId } from '../arcadeStore';

export type ArtFit = 'cover' | 'contain' | 'fill';

/** Aspecto de una pieza. */
export interface PieceArt {
  /** Imagen (data URL o https). Sin imagen se dibuja el diseño original. */
  image?: string | null;
  /** Cómo se adapta la imagen a la pieza. */
  fit?: ArtFit;
  /** Punto de encuadre en % (50/50 = centro). */
  x?: number;
  y?: number;
  /** Zoom de la imagen (1 = tamaño justo). */
  zoom?: number;
  /** Color de fondo (también sin imagen). */
  color?: string | null;
  /** Mostrar el número/valor encima de la imagen. */
  showLabel?: boolean;
}

export interface CardShape {
  /** Tamaño en la mesa, en píxeles. */
  width: number;
  height: number;
  /** Radio de las esquinas en px. */
  radius: number;
  /** Grosor y color del borde. */
  border: number;
  borderColor: string;
}

export type TokenShape = 'circle' | 'rounded' | 'square' | 'hexagon';

export interface GameKit {
  v: 1;
  cards: {
    shape: CardShape;
    back: PieceArt;
    faces: Record<string, PieceArt>;
    /** Copias de cada carta en el mazo. */
    counts: Record<string, number>;
    /** Valor en puntos (solo donde el juego lo permite). */
    values: Record<string, number>;
  };
  dice: {
    /** Tamaño del dado en px. */
    size: number;
    /** Color del cuerpo y de los puntos. */
    body: string;
    pip: string;
    faces: Record<string, PieceArt>;
  };
  tokens: {
    size: number;
    shape: TokenShape;
    /** Ficha de cada asiento (0 = primer jugador). */
    seats: Record<string, PieceArt>;
  };
  table: {
    art: PieceArt;
    /** Oscurecer el tapete para que se lean bien las piezas (0–80 %). */
    dim: number;
  };
  /** Imágenes subidas para arrastrarlas a las piezas. */
  library: string[];
}

// ---------------------------------------------------------------------------
// Catálogo de piezas de cada juego
// ---------------------------------------------------------------------------

export interface PieceSlot {
  key: string;
  label: string;
  group: string;
  /** Texto del diseño original (número, símbolo). */
  badge: string;
  defaultColor: string;
  /** Copias por defecto en el mazo (si el juego permite cambiarlas). */
  count?: number;
  countMax?: number;
  /** Valor por defecto (si el juego permite cambiarlo). */
  value?: number;
}

export const CARD_GAMES = ['flip7', 'skyjo', 'siete_media', 'flip7v', 'jungo', 'virus', 'trio', 'sushigo', 'skullking', 'friegas', 'unoattack', 'nomercy', 'lacuenta', 'morada'] as const;
export const DICE_GAMES = ['poker_dice', 'yahtzee', 'farkle', 'martinetti'] as const;
export const isCardGame = (id: ArcadeGameId) => (CARD_GAMES as readonly string[]).includes(id);
export const isDiceGame = (id: ArcadeGameId) => (DICE_GAMES as readonly string[]).includes(id);

function flip7DefaultCount(key: string): number {
  if (key === 'num-0') return 1;
  if (key.startsWith('num-')) return Number(key.slice(4));
  if (key === 'shield' || key === 'freeze' || key === 'flip3') return 3;
  return 1;
}

function skyjoDefaultCount(key: string): number {
  const v = Number(key.replace('val-', ''));
  return v === -2 ? 5 : v === 0 ? 15 : 10;
}

/** Puntos por defecto de cada carta de la baraja española en Siete y Media. */
export function sieteDefaultValue(key: string): number {
  const rank = Number(key.split('-')[1]);
  return rank >= 10 ? 0.5 : rank;
}

/** Juegos cuyos reversos son cartas propias (uno por tipo de carta): no llevan el reverso general. */
export const OWN_BACKS = new Set<ArcadeGameId>([]);

/** Cartas de cada juego (sin el reverso, que es aparte). */
export function cardSlots(id: ArcadeGameId): PieceSlot[] {
  if (!isCardGame(id)) return [];
  const base = ARCADE_UNIQUE_CARDS[id as (typeof CARD_GAMES)[number]].filter((s) => s.key !== 'back');
  return base.map((s) => {
    const slot: PieceSlot = { key: s.key, label: s.label, group: s.group, badge: s.badgeText, defaultColor: s.defaultColor };
    if (id === 'flip7') Object.assign(slot, { count: flip7DefaultCount(s.key), countMax: 20 });
    if (id === 'skyjo') Object.assign(slot, { count: skyjoDefaultCount(s.key), countMax: 20 });
    if (id === 'siete_media') Object.assign(slot, { count: 1, countMax: 4, value: sieteDefaultValue(s.key) });
    // Friegas Tú: cacharros de la caja (1→15, 2→15, 3→10, 4→7, 5→4, 6→3; 54 en total, como el reglamento).
    if (id === 'friegas' && s.key.startsWith('dish-')) Object.assign(slot, { count: FRIEGAS_DISH_COUNTS[Number(s.key.slice(5))], countMax: 60 });
    // UNO Show 'Em No Mercy: las instrucciones solo dicen «168 cartas»; quien juega indica cuántas hay de cada una.
    if (id === 'nomercy') Object.assign(slot, { count: 0, countMax: 40 });
    // La Cuenta: tapas de la caja, 2 de cada precio (10 a 70 y 100 €) por tipo: 48 en total.
    if (id === 'lacuenta' && /^(veg|meat|fish)-\d+$/.test(s.key)) Object.assign(slot, { count: LACUENTA_COPIES_PER_PRICE, countMax: 48 });
    return slot;
  });
}

export const POKER_FACES: PieceSlot[] = [
  { key: 'black7', label: 'Negros', group: 'Caras del dado de póker', badge: '7♠', defaultColor: '#0f172a' },
  { key: 'red8', label: 'Rojos', group: 'Caras del dado de póker', badge: '8♥', defaultColor: '#dc2626' },
  { key: 'j', label: 'J (Sota)', group: 'Caras del dado de póker', badge: 'J', defaultColor: '#2563eb' },
  { key: 'q', label: 'Q (Reina)', group: 'Caras del dado de póker', badge: 'Q', defaultColor: '#7c3aed' },
  { key: 'k', label: 'K (Rey)', group: 'Caras del dado de póker', badge: 'K', defaultColor: '#b45309' },
  { key: 'ace', label: 'As / Punto Rojo', group: 'Caras del dado de póker', badge: '●', defaultColor: '#dc2626' },
];

export const PIP_FACES: PieceSlot[] = [1, 2, 3, 4, 5, 6].map((n) => ({
  key: `pip-${n}`,
  label: `Cara ${n}`,
  group: 'Caras del dado',
  badge: String(n),
  defaultColor: '#1e293b',
}));

export const diceSlots = (id: ArcadeGameId): PieceSlot[] => (id === 'poker_dice' ? POKER_FACES : isDiceGame(id) ? PIP_FACES : []);

export const MAX_SEATS = 8;

/** Piezas propias del tablero de algunos juegos (se guardan junto a las fichas). */
export const BOARD_PIECES: Partial<Record<ArcadeGameId, PieceSlot[]>> = {
  galaxy: [
    { key: 'bowsy', label: 'Bowsy', group: 'Piezas del tablero', badge: '👑', defaultColor: '#7c3aed' },
    { key: 'coin-1', label: 'Moneda de 1', group: 'Piezas del tablero', badge: '1', defaultColor: '#d97706' },
    { key: 'coin-5', label: 'Moneda de 5', group: 'Piezas del tablero', badge: '5', defaultColor: '#b45309' },
  ],
};
export const boardPieceSlots = (id?: ArcadeGameId): PieceSlot[] => (id && BOARD_PIECES[id]) || [];

export const seatSlots = (): PieceSlot[] =>
  Array.from({ length: MAX_SEATS }, (_, i) => ({
    key: String(i),
    label: `Jugador ${i + 1}`,
    group: 'Fichas de jugador',
    badge: String(i + 1),
    defaultColor: ['#8b5cf6', '#06b6d4', '#f59e0b', '#ef4444', '#10b981', '#ec4899', '#3b82f6', '#84cc16'][i],
  }));
/** Fichas de jugador más las piezas del tablero del juego (si tiene). */
export const tokenSlots = (id?: ArcadeGameId): PieceSlot[] => [...seatSlots(), ...boardPieceSlots(id)];

// ---------------------------------------------------------------------------
// Valores por defecto
// ---------------------------------------------------------------------------

/** Tamaño original de las cartas de cada juego. */
export const DEFAULT_CARD_SHAPE: Record<(typeof CARD_GAMES)[number], CardShape> = {
  flip7: { width: 54, height: 74, radius: 12, border: 2, borderColor: '#ffffffd9' },
  skyjo: { width: 60, height: 80, radius: 12, border: 2, borderColor: '#ffffffd9' },
  siete_media: { width: 58, height: 86, radius: 10, border: 2, borderColor: '#ffffffd9' },
  flip7v: { width: 54, height: 76, radius: 10, border: 2, borderColor: '#ffffffd9' },
  jungo: { width: 50, height: 74, radius: 8, border: 2, borderColor: '#ffffffd9' },
  virus: { width: 52, height: 74, radius: 8, border: 2, borderColor: '#ffffffd9' },
  trio: { width: 50, height: 75, radius: 6, border: 2, borderColor: '#ffffffd9' },
  sushigo: { width: 52, height: 76, radius: 8, border: 2, borderColor: '#ffffffd9' },
  skullking: { width: 50, height: 74, radius: 8, border: 2, borderColor: '#ffffffd9' },
  friegas: { width: 56, height: 56, radius: 8, border: 2, borderColor: '#ffffffd9' },
  unoattack: { width: 50, height: 76, radius: 8, border: 2, borderColor: '#ffffffd9' },
  nomercy: { width: 50, height: 76, radius: 8, border: 2, borderColor: '#ffffffd9' },
  lacuenta: { width: 52, height: 78, radius: 8, border: 2, borderColor: '#ffffffd9' },
  morada: { width: 52, height: 80, radius: 8, border: 2, borderColor: '#ffffffd9' },
};

export const CARD_PRESETS: { id: string; label: string; ratio: [number, number] }[] = [
  { id: 'poker', label: 'Póker (63×88)', ratio: [63, 88] },
  { id: 'bridge', label: 'Bridge (57×89)', ratio: [57, 89] },
  { id: 'spanish', label: 'Española (61×95)', ratio: [61, 95] },
  { id: 'tarot', label: 'Tarot (70×120)', ratio: [70, 120] },
  { id: 'mini', label: 'Mini (44×63)', ratio: [44, 63] },
  { id: 'square', label: 'Cuadrada', ratio: [1, 1] },
];

export function defaultKit(id: ArcadeGameId): GameKit {
  const counts: Record<string, number> = {};
  const values: Record<string, number> = {};
  for (const s of cardSlots(id)) {
    if (s.count !== undefined) counts[s.key] = s.count;
    if (s.value !== undefined) values[s.key] = s.value;
  }
  return {
    v: 1,
    cards: {
      shape: { ...(isCardGame(id) ? DEFAULT_CARD_SHAPE[id as (typeof CARD_GAMES)[number]] : DEFAULT_CARD_SHAPE.flip7) },
      back: {},
      faces: {},
      counts,
      values,
    },
    dice: { size: 56, body: '#ffffff', pip: '#0f172a', faces: {} },
    tokens: { size: 36, shape: 'circle', seats: {} },
    table: { art: {}, dim: 35 },
    library: [],
  };
}

// ---------------------------------------------------------------------------
// Validación (al cargar, importar o sincronizar)
// ---------------------------------------------------------------------------

const clamp = (v: unknown, min: number, max: number, def: number) => {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : def;
  return Math.min(max, Math.max(min, n));
};
const isImage = (v: unknown): v is string =>
  typeof v === 'string' && (v.startsWith('data:image/') ? v.length <= 4_000_000 : /^https:\/\//i.test(v) && v.length <= 2000);

export function cleanArt(a: unknown): PieceArt {
  if (!a || typeof a !== 'object') return {};
  const o = a as Record<string, unknown>;
  const out: PieceArt = {};
  if (isImage(o.image)) out.image = o.image;
  if (o.fit === 'cover' || o.fit === 'contain' || o.fit === 'fill') out.fit = o.fit;
  if (o.x !== undefined) out.x = clamp(o.x, 0, 100, 50);
  if (o.y !== undefined) out.y = clamp(o.y, 0, 100, 50);
  if (o.zoom !== undefined) out.zoom = clamp(o.zoom, 1, 4, 1);
  if (typeof o.color === 'string' && /^#[0-9a-f]{3,8}$/i.test(o.color)) out.color = o.color;
  if (typeof o.showLabel === 'boolean') out.showLabel = o.showLabel;
  return out;
}

const cleanArtMap = (m: unknown, allowed?: Set<string>) => {
  const out: Record<string, PieceArt> = {};
  if (m && typeof m === 'object')
    for (const [k, v] of Object.entries(m as Record<string, unknown>)) {
      if (allowed && !allowed.has(k)) continue;
      const art = cleanArt(v);
      if (Object.keys(art).length) out[k] = art;
    }
  return out;
};

export function cleanKit(id: ArcadeGameId, raw: unknown): GameKit {
  const d = defaultKit(id);
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, Record<string, unknown>>;
  const slots = cardSlots(id);
  const cardKeys = new Set(slots.map((s) => s.key));
  const c = r.cards ?? {};
  const sh = (c.shape ?? {}) as Record<string, unknown>;
  const counts = { ...d.cards.counts };
  const values = { ...d.cards.values };
  for (const s of slots) {
    const rc = (c.counts as Record<string, unknown> | undefined)?.[s.key];
    if (s.count !== undefined && rc !== undefined) counts[s.key] = Math.round(clamp(rc, 0, s.countMax ?? 20, s.count));
    const rv = (c.values as Record<string, unknown> | undefined)?.[s.key];
    if (s.value !== undefined && rv !== undefined) values[s.key] = Math.round(clamp(rv, -20, 50, s.value) * 2) / 2;
  }
  // La Cuenta: si lo guardado no suma las 48 tapas (o es de antes, sin precios), se pone el reparto de la caja.
  if (id === 'lacuenta') {
    const keys = slots.filter((s) => /^(veg|meat|fish)-\d+$/.test(s.key)).map((s) => s.key);
    if (keys.reduce((a, k) => a + (counts[k] ?? 0), 0) !== 48) for (const k of keys) counts[k] = LACUENTA_COPIES_PER_PRICE;
  }
  // Friegas Tú: un kit con el reparto antiguo (10 de cada) o sin cacharros pasa al reparto de la caja.
  if (id === 'friegas') {
    const nums = [1, 2, 3, 4, 5, 6];
    const old = nums.every((n) => counts[`dish-${n}`] === FRIEGAS_OLD_COUNTS[n]);
    const none = nums.every((n) => !counts[`dish-${n}`]);
    if (old || none) for (const n of nums) counts[`dish-${n}`] = FRIEGAS_DISH_COUNTS[n];
  }
  const dice = r.dice ?? {};
  const tokens = r.tokens ?? {};
  const table = r.table ?? {};
  const diceKeys = new Set(diceSlots(id).map((s) => s.key));
  const tokenKeys = new Set(tokenSlots(id).map((s) => s.key));
  const color = (v: unknown, def: string) => (typeof v === 'string' && /^#[0-9a-f]{3,8}$/i.test(v) ? v : def);
  return {
    v: 1,
    cards: {
      shape: {
        // Tamaño fijo de cada juego: las imágenes se adaptan a él (no al revés).
        width: d.cards.shape.width,
        height: d.cards.shape.height,
        radius: Math.round(clamp(sh.radius, 0, 60, d.cards.shape.radius)),
        border: Math.round(clamp(sh.border, 0, 8, d.cards.shape.border)),
        borderColor: color(sh.borderColor, d.cards.shape.borderColor),
      },
      back: cleanArt(c.back),
      faces: cleanArtMap(c.faces, cardKeys),
      counts,
      values,
    },
    dice: {
      size: Math.round(clamp(dice.size, 28, 120, d.dice.size)),
      body: color(dice.body, d.dice.body),
      pip: color(dice.pip, d.dice.pip),
      faces: cleanArtMap(dice.faces, diceKeys),
    },
    tokens: {
      size: Math.round(clamp(tokens.size, 20, 96, d.tokens.size)),
      shape: (['circle', 'rounded', 'square', 'hexagon'] as const).find((s) => s === tokens.shape) ?? d.tokens.shape,
      seats: cleanArtMap(tokens.seats, tokenKeys),
    },
    table: { art: cleanArt(table.art), dim: Math.round(clamp(table.dim, 0, 80, d.table.dim)) },
    library: Array.isArray(r.library) ? (r.library as unknown[]).filter(isImage).slice(0, 120) : [],
  };
}

/** Cantidad total de cartas del mazo según el kit. */
/** Mazos con la composición fija del reglamento (no se pueden cambiar las copias). */
export const FIXED_DECKS: Partial<Record<ArcadeGameId, Record<string, number>>> = {
  flip7v: {
    ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((n) => [`num-${n}`, n === 13 ? 12 : n === 7 ? 6 : n])),
    zero: 1, unlucky7: 1, lucky13: 1, 'minus-2': 1, 'minus-4': 1, 'minus-6': 1, 'minus-8': 1, 'minus-10': 1, half: 1,
    'act-jom': 2, 'act-flip4': 2, 'act-swap': 2, 'act-steal': 2, 'act-discard': 2,
  },
  virus: {
    ...Object.fromEntries(['red', 'green', 'blue', 'yellow'].flatMap((c) => [[`organ-${c}`, 5], [`virus-${c}`, 4], [`medicine-${c}`, 4]])),
    'organ-multi': 1, 'virus-multi': 1, 'medicine-multi': 4,
    'treat-contagion': 2, 'treat-thief': 3, 'treat-transplant': 3, 'treat-glove': 1, 'treat-error': 1,
  },
  trio: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`num-${i + 1}`, 3])),
  unoattack: {
    ...Object.fromEntries(['red', 'yellow', 'green', 'blue'].flatMap((c) => [
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [`${c}-${n}`, 2]),
      [`${c}-reverse`, 1], [`${c}-skip`, 2], [`${c}-discard`, 2], [`${c}-hit2`, 2],
    ])),
    wild: 4, attack: 4, custom: 3, hit4: 1,
  },
  skullking: {
    ...Object.fromEntries(['green', 'yellow', 'purple', 'black'].flatMap((c) => Array.from({ length: 14 }, (_, i) => [`${c}-${i + 1}`, 1]))),
    ...Object.fromEntries([0, 1, 2, 3, 4].map((i) => [`pirate-${i}`, 1])),
    tigress: 1, skull: 1, mermaid: 2, escape: 5, loot: 2, kraken: 1, whale: 1,
  },
  morada: Object.fromEntries([...Array.from({ length: 100 }, (_, i) => [`reto-${i + 1}`, 1]), ...Array.from({ length: 65 }, (_, i) => [`gem-${i + 1}`, 1])]),
  sushigo: { tempura: 14, sashimi: 14, gyoza: 14, maki1: 6, maki2: 12, maki3: 8, squid: 5, salmon: 10, egg: 5, wasabi: 6, pudding: 10, chopsticks: 4 },
  jungo: {
    ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [`num-${n}`, 8])),
    'dbl-1-2': 2, 'dbl-3-4': 2, 'dbl-5-6': 2, 'dbl-7-8': 2,
  },
};

/** Friegas Tú: cacharros de cada número según el kit (las 10 especiales son fijas). */
export const friegasDishes = (kit: GameKit): Record<number, number> =>
  Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [n, Math.max(0, Math.round(kit.cards.counts[`dish-${n}`] ?? FRIEGAS_DISH_COUNTS[n]))]).filter(([, c]) => c > 0));

/** La Cuenta: tapas por «tipo-precio» según el kit. */
export const lacuentaTapas = (kit: GameKit): Record<string, number> =>
  Object.fromEntries(Object.entries(kit.cards.counts).filter(([k, v]) => /^(veg|meat|fish)-\d+$/.test(k) && v > 0).map(([k, v]) => [k, Math.round(v)]));

export const deckSize = (id: ArcadeGameId, kit: GameKit) =>
  id === 'lacuenta'
    ? Object.values(lacuentaTapas(kit)).reduce((a, b) => a + b, 0) + 52
    : id === 'friegas'
    ? Object.values(friegasDishes(kit)).reduce((a, b) => a + b, 0) + 10
    : FIXED_DECKS[id] ? Object.values(FIXED_DECKS[id]!).reduce((a, b) => a + b, 0) : cardSlots(id).reduce((n, s) => n + (kit.cards.counts[s.key] ?? s.count ?? 1), 0);

/** Lo mínimo para que cada juego se pueda jugar. */
export function deckProblems(id: ArcadeGameId, kit: GameKit): string | null {
  const total = deckSize(id, kit);
  if (id === 'skyjo' && total < 40) return `Skyjo necesita al menos 40 cartas en el mazo (ahora hay ${total}).`;
  if (id === 'flip7') {
    const nums = cardSlots(id).filter((s) => s.key.startsWith('num-')).reduce((n, s) => n + (kit.cards.counts[s.key] ?? 0), 0);
    if (nums < 20) return `Flip 7 necesita al menos 20 cartas de número (ahora hay ${nums}).`;
  }
  if (id === 'friegas') {
    const dishes = total - 10;
    if (dishes < 1) return 'Friegas Tú necesita cartas de cacharro: indica cuántas hay de cada número.';
  }
  if (id === 'lacuenta' && total - 52 !== 48)
    return `La Cuenta lleva 48 cartas de tapa (2 de cada precio, de 10 a 70 y 100 €, por tipo); ahora suman ${total - 52}.`;
  if (id === 'nomercy' && total !== 168)
    return `UNO Show 'Em No Mercy lleva 168 cartas, pero las instrucciones no dicen cuántas hay de cada una. Indica las copias de cada carta según tu caja (ahora suman ${total}).`;
  if (id === 'siete_media' && total < 12) return `Siete y Media necesita al menos 12 cartas (ahora hay ${total}).`;
  return null;
}

/** Composición del mazo según el kit: lista de [clave, copias, valor]. Si el kit no es válido, la original. */
export function deckPlan(id: ArcadeGameId, kit: GameKit): { key: string; count: number; value?: number }[] {
  const useKit = !deckProblems(id, kit);
  return cardSlots(id).map((s) => ({
    key: s.key,
    count: useKit ? Math.max(0, Math.round(kit.cards.counts[s.key] ?? s.count ?? 1)) : s.count ?? 1,
    value: s.value === undefined ? undefined : useKit ? kit.cards.values[s.key] ?? s.value : s.value,
  }));
}

/** Juegos de tablero en los que el tapete es el propio tablero (foto cuadrada). */
export const BOARD_TABLE_GAMES: ArcadeGameId[] = ['galaxy'];
