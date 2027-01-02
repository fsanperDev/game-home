import { api } from './api';
import { ACTIONS as MALTRAGO_ACTIONS, BEZTIA as MALTRAGO_BEZTIA, GOBLINS as MALTRAGO_GOBLINS } from '../games/maltrago/engine';
import { DISH_COLOR as FRIEGAS_DISH_COLOR, DISH_NAME as FRIEGAS_DISH_NAME, SPECIAL_COLOR as FRIEGAS_SPECIAL_COLOR, SPECIAL_ICON as FRIEGAS_SPECIAL_ICON, SPECIAL_LABEL as FRIEGAS_SPECIAL_LABEL, SPECIAL_TEXT as FRIEGAS_SPECIAL_TEXT } from '../games/friegas/engine';
import { CARDS as MORADA_CARDS, COLOR_HEX as MORADA_COLORS, GEMS as MORADA_GEMS, KIND_NAME as MORADA_KIND, gemName as moradaGemName } from '../games/morada/digital';
import { isViewOnlyMode } from './editLock';
import { FLIP7V_RULES, FRIEGAS_RULES, LACUENTA_RULES, MALTRAGO_RULES, MORADA_RULES, NOMERCY_RULES, UNOATTACK_RULES, GALAXY_RULES, JUNGO_RULES, SKULLKING_RULES, SUSHIGO_RULES, TRIO_RULES, VIRUS_RULES } from '../games/rules';

export type ArcadeGameId =
  | 'poker_dice'
  | 'yahtzee'
  | 'farkle'
  | 'martinetti'
  | 'flip7'
  | 'skyjo'
  | 'siete_media'
  | 'flip7v'
  | 'jungo'
  | 'trio'
  | 'sushigo'
  | 'skullking'
  | 'friegas'
  | 'unoattack'
  | 'nomercy'
  | 'lacuenta'
  | 'morada'
  | 'maltrago'
  | 'virus'
  | 'galaxy';

export interface ArcadeRulesSpec {
  objective: string;
  setup: string[];
  howToPlay: string[];
  scoring: string[];
}

export interface ArcadeUniqueCardSlot {
  key: string;
  label: string;
  group: string;
  defaultColor: string;
  badgeText: string;
}

export interface ArcadeGameMeta {
  id: ArcadeGameId;
  catalogGameId: string;
  title: string;
  subtitle: string;
  badge: string;
  playersLabel: string;
  color: string;
  secondaryColor: string;
  emoji: string;
  isCardGame?: boolean;
  defaultRules: ArcadeRulesSpec;
}

export const ARCADE_GAMES: readonly ArcadeGameMeta[] = [
  {
    id: 'poker_dice',
    catalogGameId: 'cubilete',
    title: 'Dados de Póker',
    subtitle: 'Cubilete 3D de 6 rondas con Punto Rojo comodín, bloqueo de símbolo y plenos.',
    badge: 'Dados 3D',
    playersLabel: '1–8 Jug. / CPU',
    color: '#EF4444',
    secondaryColor: '#F59E0B',
    emoji: '🎲',
    defaultRules: {
      objective: 'Lograr la mayor puntuación total al cabo de 6 rondas (una por cada figura del dado de póker) sin repetir figura.',
      setup: [
        'Se juega con 5 dados de póker españoles: Negros (×1), Rojos (×2), J (×3), Q (×4), K (×5) y Punto Rojo / As (×6).',
        'Elige los jugadores humanos y/o rivales CPU. Cada jugador completará sus 6 casillas a lo largo de las 6 rondas.',
      ],
      howToPlay: [
        'En tu turno dispones de hasta 3 tiradas con los 5 dados (toca el tapete verde o el botón para lanzar).',
        'El Punto Rojo (As) es comodín universal para cualquier figura o puede jugarse como figura propia (×6).',
        'Regla de compromiso: si apartas un símbolo distinto al comodín (ej. J) y vuelves a tirar, quedas fijo a ese símbolo en esa ronda y ya no puedes cambiarlo por otro.',
        'Los símbolos que ya puntuaste en rondas anteriores aparecen marcados con 🔒 Usado para que los identifiques al instante.',
        'Si logras los 5 dados iguales antes de agotar tus tiradas, puedes acumular +5 («dados calientes») y volver a lanzar los 5 dados.',
      ],
      scoring: [
        'Negros = 1 pto/dado · Rojos = 2 pts/dado · J = 3 pts/dado · Q = 4 pts/dado · K = 5 pts/dado · Punto Rojo (As) = 6 pts/dado.',
        'Al terminar la 3ª tirada los dados permanecen visibles en mesa hasta que pulses «Continuar». Gana quien sume más puntos tras las 6 rondas.',
      ],
    },
  },
  {
    id: 'yahtzee',
    catalogGameId: 'cubilete',
    title: 'Generala / Yahtzee',
    subtitle: '5 dados numéricos 3D: busca Full, Escalera, Póker y Generala en 11 categorías.',
    badge: 'Clásico 3D',
    playersLabel: '1–6 Jug. / CPU',
    color: '#3B82F6',
    secondaryColor: '#06B6D4',
    emoji: '🎯',
    defaultRules: {
      objective: 'Conseguir la máxima puntuación rellenando las 11 categorías de combinaciones con 5 dados numéricos.',
      setup: [
        'Se utilizan 5 dados clásicos numerados del 1 al 6.',
        'La partida dura 11 rondas: en cada ronda cada jugador rellena exactamente 1 categoría libre.',
      ],
      howToPlay: [
        'Tienes hasta 3 tiradas por turno. Tras la 1ª y 2ª tirada puedes fijar los dados que te interesen y relanzar el resto.',
        'En cualquier momento tras tirar (o al agotar las 3 tiradas) toca una categoría disponible de la tabla derecha para anotar tus puntos.',
        'Si ninguna combinación encaja, debes tachar (anotar 0) en alguna categoría libre que prefieras sacrificar.',
      ],
      scoring: [
        'Unos a Seises: suma únicamente los dados de ese número. Si entre esas 6 filas alcanzas 63 o más puntos, ganas un Bono extra de +35 puntos.',
        'Trío (3 iguales) y Póker (4 iguales): suman el valor de los 5 dados.',
        'Full (3 iguales + pareja) = 25 pts · Escalera (5 consecutivos) = 35 pts · Generala (5 iguales) = 50 pts.',
      ],
    },
  },
  {
    id: 'farkle',
    catalogGameId: 'cubilete',
    title: 'Farkle · 5.000',
    subtitle: 'Tienta la suerte con 6 dados 3D: aparta 1s, 5s y tríos o arriésgalo todo.',
    badge: 'Riesgo 3D',
    playersLabel: '1–6 Jug. / CPU',
    color: '#F97316',
    secondaryColor: '#EAB308',
    emoji: '🔥',
    defaultRules: {
      objective: 'Ser el primer jugador en alcanzar o superar la meta de puntos (5.000 por defecto) asegurando puntos en el banco sin hacer Farkle.',
      setup: [
        'Se juega con 6 dados numéricos del 1 al 6.',
        'Todos empiezan con 0 puntos en su marcador general.',
      ],
      howToPlay: [
        'Lanza los 6 dados. Después de cada lanzamiento debes apartar al menos 1 dado o combinación que puntúe.',
        'Una vez apartados, decides: «Plantarte» para guardar los puntos del turno en tu marcador seguro, o «Seguir tirando» los dados restantes para sumar más.',
        'Dados calientes: si logras que tus 6 dados puntúen, recuperas los 6 dados y puedes seguir tirando acumulando aún más.',
        '¡Cuidado! Si lanzas y ninguno de los dados recién tirados puntúa (ni 1, ni 5, ni trío), haces FARKLE y pierdes todos los puntos no guardados de ese turno.',
      ],
      scoring: [
        'Cada 1 suelto = 100 pts · Cada 5 suelto = 50 pts.',
        'Trío de 1s = 1.000 pts · Otros tríos (2, 3, 4, 5, 6) = número × 100 pts (ej. tres 4s = 400 pts).',
        '4 iguales = doble del trío · 5 iguales = ×4 del trío · Escalera 1-6 o 3 parejas en una tirada de 6 dados = 1.500 pts.',
      ],
    },
  },
  {
    id: 'martinetti',
    catalogGameId: 'cubilete',
    title: 'Martinetti · Chicago',
    subtitle: 'Carrera de ida y vuelta del 1 al 12 con 3 dados 3D encadenando sumas y números.',
    badge: 'Carrera 3D',
    playersLabel: '1–6 Jug. / CPU',
    color: '#10B981',
    secondaryColor: '#14B8A6',
    emoji: '🏁',
    defaultRules: {
      objective: 'Ser el primero en completar toda la escalera ascendente del 1 al 12 y descendente del 12 al 1.',
      setup: [
        'Se utilizan 3 dados numéricos del 1 al 6.',
        'Todos los jugadores comienzan buscando la primera casilla (el número 1).',
      ],
      howToPlay: [
        'En tu turno lanzas los 3 dados. Para avanzar tu casilla objetivo actual puedes usar el valor de 1 dado suelto, la suma de 2 dados o la suma de los 3 dados.',
        'En una misma tirada puedes tachar varios escalones seguidos si los dados permiten formar también los siguientes números.',
        '¡Racha continua! Siempre que avances al menos una casilla, conservas los dados y vuelves a tirar inmediatamente.',
        'Cuando una tirada no permite formar tu número objetivo actual, pasa el turno al siguiente jugador.',
      ],
      scoring: [
        'Gana automáticamente quien tache el último 1 de regreso (100 % del recorrido).',
      ],
    },
  },
  {
    id: 'flip7',
    catalogGameId: 'flip7',
    title: 'Flip 7',
    subtitle: 'Pide «¡una más!» sin repetir número: Bloqueo, Saca Tres y Vida Extra se juegan sobre quien elijas.',
    badge: 'Cartas Reales',
    playersLabel: '1–8 Jug. / CPU',
    color: '#EC4899',
    secondaryColor: '#8B5CF6',
    emoji: '7️⃣',
    isCardGame: true,
    defaultRules: {
      objective: 'Ser quien más puntos tenga al acabar la ronda en la que alguien llega a 200 puntos.',
      setup: [
        '94 cartas: 79 de Número (doce 12, once 11… un 1 y un 0), 6 de Mejora (+2, +4, +6, +8, +10 y ×2) y 9 de Acción (3 Bloqueo, 3 Vida Extra y 3 Saca Tres).',
        'Se elige al azar quién es el Repartidor de la primera ronda; cada ronda pasa a la persona de su izquierda.',
      ],
      howToPlay: [
        'Empezando a la izquierda del Repartidor, cada persona elige en su turno: PASAR (se planta y sumará sus puntos) o ¡UNA MÁS! (recibe una carta).',
        'Si recibes un Número que ya tienes, fallas: te quedas fuera de la ronda sin puntos. Si consigues 7 Números distintos, haces Flip 7: la ronda acaba al momento y sumas 15 extra.',
        'Bloqueo: eliges a una persona que siga jugando y se planta con lo que tenga (si solo quedas tú, te lo aplicas).',
        'Vida Extra: te salva de un Número repetido (se descartan las dos). Solo puedes tener una: si te sale otra, se la das a otra persona que siga jugando; si nadie puede tenerla, se descarta.',
        'Saca Tres: eliges a una persona que siga jugando (también tú) y recibe 3 cartas, parando si falla o hace Flip 7. Un Bloqueo o Saca Tres que salga se juega después de las tres cartas.',
        'La ronda termina cuando todas las personas se han plantado o han fallado, o alguien hace Flip 7.',
      ],
      scoring: [
        'Suma tus Números; con ×2 se duplican (no las Mejoras ni el Flip 7). Después suma las Mejoras +2 a +10 y, si hiciste Flip 7, 15 puntos.',
        'Si al acabar una ronda alguien tiene 200 o más, gana quien más tenga. Si hay empate, se juega otra ronda para desempatar.',
        'Cuando se acaba el montón se mezclan las cartas descartadas de rondas anteriores (no las de la mesa).',
      ],
    },
  },
  {
    id: 'skyjo',
    catalogGameId: 'skyjo',
    title: 'Skyjo · Matriz 3×4',
    subtitle: 'Descubre y cambia cartas (−2 a 12), elimina columnas de 3 iguales y suma menos.',
    badge: 'Matriz Cartas',
    playersLabel: '1–4 Jug. / CPU',
    color: '#06B6D4',
    secondaryColor: '#3B82F6',
    emoji: '🌈',
    isCardGame: true,
    defaultRules: {
      objective: 'Terminar con la MENOR suma de puntos posible en tu cuadrícula de 3×4 cartas.',
      setup: [
        'El mazo incluye cartas desde −2 hasta 12. Cada jugador recibe una matriz de 12 cartas (3 filas × 4 columnas) con 2 cartas destapadas al inicio.',
      ],
      howToPlay: [
        'En tu turno elige una de dos opciones: (A) Tomar la carta visible del Descarte y cambiarla por cualquier carta (tapada o destapada) de tu matriz.',
        '(B) Robar la carta superior oculta del Mazo: tras verla, puedes cambiarla por una de tu matriz O descartarla directamente y voltear 1 carta oculta de tu matriz.',
        'Regla de columna: si en cualquier momento las 3 cartas destapadas de una misma columna vertical tienen exactamente el mismo número, toda esa columna se elimina (0 puntos).',
        'Cuando un jugador destapa su última carta oculta, todos los demás juegan 1 último turno y se revelan todas las matrices.',
      ],
      scoring: [
        'Se suman los valores de las cartas que sigan en tu matriz. ¡Atención! Quien cerró destapando su última carta debe tener la suma MÁS BAJA estricta de la mesa; si alguien le empata o mejora, su suma positiva se duplica (×2).',
      ],
    },
  },
  {
    id: 'siete_media',
    catalogGameId: 'chinchon',
    title: 'Siete y Media Party',
    subtitle: 'Cartas españolas ilustradas: acércate a 7½ sin pasarte en 5 manos rápidas.',
    badge: 'Naipes',
    playersLabel: '1–6 Jug. / CPU',
    color: '#EAB308',
    secondaryColor: '#F43F5E',
    emoji: '👑',
    isCardGame: true,
    defaultRules: {
      objective: 'Sumar más puntos de campeonato a lo largo de las manos acercándote a 7 y media sin pasarte.',
      setup: [
        'Baraja española de 40 cartas (del 1 al 7 y Sota, Caballo y Rey de Oros, Copas, Espadas y Bastos).',
        'Cada jugador recibe 1 carta inicial al comenzar cada mano.',
      ],
      howToPlay: [
        'En tu turno puedes «Pedir carta» tantas veces como quieras o «Plantarte».',
        'Las cartas del 1 al 7 valen su número nominal (1 a 7 puntos); las figuras (Sota, Caballo y Rey) valen media (0,5 puntos).',
        'Si superas 7,5 puntos te pasas y no puntúas en esa mano.',
      ],
      scoring: [
        'Al cerrar cada mano: quien haya clavado 7½ exactas recibe +20 puntos (bono especial); la mejor mano válida sin llegar a 7½ recibe +12 puntos, y el resto de jugadores no pasados suman el valor entero de su mano.',
      ],
    },
  },
  {
    id: 'flip7v',
    catalogGameId: 'flip7-vengeance',
    title: 'Flip 7: With a Vengeance',
    subtitle: 'Flip 7 con venganza: El Cero, el 13 de la Suerte, restas, robos e intercambios. Ninguna carta está a salvo.',
    badge: 'Cartas Reales',
    playersLabel: '1–8 Jug. / CPU',
    color: '#DC2626',
    secondaryColor: '#7C3AED',
    emoji: '😈',
    isCardGame: true,
    defaultRules: FLIP7V_RULES,
  },
  {
    id: 'jungo',
    catalogGameId: 'jungo',
    title: 'Jungo',
    subtitle: 'Juega cartas iguales y juntas, más fuertes que las de la mesa… sin cambiar nunca el orden de tu mano.',
    badge: 'Mano fija',
    playersLabel: '2–5 Jug. / CPU',
    color: '#16A34A',
    secondaryColor: '#FACC15',
    emoji: '🐒',
    isCardGame: true,
    defaultRules: JUNGO_RULES,
  },
  {
    id: 'trio',
    catalogGameId: 'trio',
    title: 'Trio',
    subtitle: 'Pide la carta más baja o más alta de cualquier mano, o da la vuelta a una del centro, y reúne tríos iguales.',
    badge: 'Memoria',
    playersLabel: '3–6 Jug. / CPU',
    color: '#DB2777',
    secondaryColor: '#16A34A',
    emoji: '🔺',
    isCardGame: true,
    defaultRules: TRIO_RULES,
  },
  {
    id: 'sushigo',
    catalogGameId: 'sushi-go',
    title: 'Sushi Go!',
    subtitle: 'Elige un plato, pasa la mano y suma combos de sushi durante tres rondas. ¡Y guarda sitio para el pudin!',
    badge: 'Draft',
    playersLabel: '2–5 Jug. / CPU',
    color: '#84CC16',
    secondaryColor: '#F43F5E',
    emoji: '🍣',
    isCardGame: true,
    defaultRules: SUSHIGO_RULES,
  },
  {
    id: 'skullking',
    catalogGameId: '175bef58-a502-4d68-b0be-c6d145d5f953',
    title: 'Skull King',
    subtitle: 'Envida cuántas bazas ganarás en cada mano y acierta el número exacto entre piratas, sirenas y el Skull King.',
    badge: 'Bazas',
    playersLabel: '2–8 Jug. / CPU',
    color: '#B91C1C',
    secondaryColor: '#1E293B',
    emoji: '🏴‍☠️',
    isCardGame: true,
    defaultRules: SKULLKING_RULES,
  },
  {
    id: 'friegas',
    catalogGameId: 'friegas-tu',
    title: 'Friegas Tú',
    subtitle: 'Coloca cacharros en el fregadero sin que ninguna fila ni columna pase de 7… o te tocará fregarlo todo.',
    badge: 'Fregadero',
    playersLabel: '2–8 Jug. / CPU',
    color: '#0EA5E9',
    secondaryColor: '#F59E0B',
    emoji: '🧽',
    isCardGame: true,
    defaultRules: FRIEGAS_RULES,
  },
  {
    id: 'unoattack',
    catalogGameId: 'uno-attack',
    title: 'UNO Attack!',
    subtitle: 'Juega como al UNO, pero si no tienes carta… ¡manotazo al lanzador! Nunca sabes cuántas saldrán.',
    badge: 'Lanzador',
    playersLabel: '2–10 Jug. / CPU',
    color: '#DC2626',
    secondaryColor: '#FACC15',
    emoji: '🎯',
    isCardGame: true,
    defaultRules: UNOATTACK_RULES,
  },
  {
    id: 'nomercy',
    catalogGameId: 'uno-no-mercy',
    title: "UNO Show 'Em No Mercy",
    subtitle: 'UNO sin piedad: apila los Toma, cambia manos con el 7 y el 0… y con 25 cartas quedas fuera.',
    badge: 'Sin piedad',
    playersLabel: '2–6 Jug. / CPU',
    color: '#111827',
    secondaryColor: '#DC2626',
    emoji: '💀',
    isCardGame: true,
    defaultRules: NOMERCY_RULES,
  },
  {
    id: 'lacuenta',
    catalogGameId: 'la-cuenta',
    title: 'La Cuenta',
    subtitle: 'De tapas de bar en bar: pide platos, vinos y cafés… y que no te toque pagar la cuenta.',
    badge: 'Tapas',
    playersLabel: '3–8 Jug. / CPU',
    color: '#EA580C',
    secondaryColor: '#0F766E',
    emoji: '🍷',
    isCardGame: true,
    defaultRules: LACUENTA_RULES,
  },
  {
    id: 'morada',
    catalogGameId: 'la-morada-maldita',
    title: 'La Morada Maldita',
    subtitle: 'Mesa digital con las 65 gemas y las 100 cartas de reto, o acompañante para jugar con la caja de verdad.',
    badge: 'Gemas',
    playersLabel: '2–6 Jug.',
    color: '#7C3AED',
    secondaryColor: '#DB2777',
    emoji: '💎',
    isCardGame: true,
    defaultRules: MORADA_RULES,
  },
  {
    id: 'maltrago',
    catalogGameId: 'mal-trago',
    title: 'Mal Trago',
    subtitle: 'Goblins probando las pociones de la bruja: bebe, usa antídotos, lanza conjuros… y sé el último goblin vivo.',
    badge: 'Pociones',
    playersLabel: '2–10 Jug. / CPU',
    color: '#65A30D',
    secondaryColor: '#7C3AED',
    emoji: '🧪',
    isCardGame: true,
    defaultRules: MALTRAGO_RULES,
  },
  {
    id: 'virus',
    catalogGameId: 'virus',
    title: 'VIRUS!',
    subtitle: 'Completa tu cuerpo con 4 órganos sanos mientras infectas, robas y trasplantas los de tus rivales.',
    badge: 'Cartas',
    playersLabel: '2–6 Jug. / CPU',
    color: '#7C3AED',
    secondaryColor: '#22C55E',
    emoji: '🦠',
    isCardGame: true,
    defaultRules: VIRUS_RULES,
  },
  {
    id: 'galaxy',
    catalogGameId: 'monopoly-galaxy',
    title: 'Monopoly Super Mario Galaxy',
    subtitle: 'Compra lugares, coge Destellos al pasar por la SALIDA y enfréntate a Bowsy, que se mueve con su propio dado.',
    badge: 'Tablero',
    playersLabel: '2–6 Jug. / CPU',
    color: '#DB2777',
    secondaryColor: '#7C3AED',
    emoji: '⭐',
    defaultRules: GALAXY_RULES,
  },
] as const;

/** Colores de las cartas de Trio (1 al 12). */
export const TRIO_COLORS: Record<number, string> = {
  1: '#ba3887', 2: '#db6d2b', 3: '#1555a4', 4: '#cb2335', 5: '#eb2482', 6: '#3cb352',
  7: '#bb9d56', 8: '#079fa2', 9: '#af255c', 10: '#e6af1d', 11: '#bccf31', 12: '#27a1d9',
};

/** Precios posibles de las tapas en Piezas (el reglamento no da la lista). */
export const LACUENTA_PRICES = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

const UNO_COLORS = [
  ['red', 'rojo', '#dc2626'],
  ['yellow', 'amarillo', '#eab308'],
  ['green', 'verde', '#16a34a'],
  ['blue', 'azul', '#2563eb'],
] as const;

/** Catálogo de cartas ÚNICAS personalizables por juego (sin duplicar copias idénticas del mazo). */
export type ArcadeCardGameId = 'flip7' | 'skyjo' | 'siete_media' | 'flip7v' | 'jungo' | 'virus' | 'trio' | 'sushigo' | 'skullking' | 'friegas' | 'unoattack' | 'nomercy' | 'lacuenta' | 'morada' | 'maltrago';

const VIRUS_COLORS = [
  ['red', 'rojo', '#dc2626', '❤️'],
  ['green', 'verde', '#16a34a', '🫃'],
  ['blue', 'azul', '#2563eb', '🧠'],
  ['yellow', 'amarillo', '#eab308', '🦴'],
  ['multi', 'multicolor', '#7c3aed', '🌈'],
] as const;

const V_NUM_COLORS = ['#94a3b8', '#a3a3a3', '#84cc16', '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', '#f43f5e', '#ef4444'];

export const ARCADE_UNIQUE_CARDS: Record<ArcadeCardGameId, ArcadeUniqueCardSlot[]> = {
  flip7: [
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => ({
      key: `num-${n}`,
      label: `Carta Número ${n}`,
      group: 'Números (0 al 12)',
      defaultColor: [
        '#38bdf8', '#60a5fa', '#34d399', '#10b981', '#84cc16', '#eab308',
        '#f59e0b', '#f97316', '#ef4444', '#ec4899', '#d946ef', '#8b5cf6', '#6366f1',
      ][n],
      badgeText: String(n),
    })),
    ...[2, 4, 6, 8, 10].map((b) => ({
      key: `plus-${b}`,
      label: `Mejora +${b}`,
      group: 'Cartas de Mejora',
      defaultColor: '#eab308',
      badgeText: `+${b}`,
    })),
    { key: 'mult2', label: 'Mejora ×2', group: 'Cartas de Mejora', defaultColor: '#f97316', badgeText: '×2' },
    { key: 'shield', label: 'Vida Extra', group: 'Cartas de Acción', defaultColor: '#ef4444', badgeText: '❤️' },
    { key: 'freeze', label: 'Bloqueo', group: 'Cartas de Acción', defaultColor: '#06b6d4', badgeText: '❄️' },
    { key: 'flip3', label: 'Saca Tres', group: 'Cartas de Acción', defaultColor: '#ec4899', badgeText: '×3' },
  ],
  skyjo: [
    { key: 'back', label: 'Reverso de carta (Oculta / Mazo)', group: 'Reverso', defaultColor: '#475569', badgeText: '?' },
    ...[-2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((v) => ({
      key: `val-${v}`,
      label: `Carta ${v}`,
      group: 'Valores (−2 al 12)',
      defaultColor: v < 0 ? '#6366f1' : v === 0 ? '#0ea5e9' : v <= 4 ? '#10b981' : v <= 8 ? '#f59e0b' : '#ef4444',
      badgeText: String(v),
    })),
  ],
  siete_media: [
    { key: 'back', label: 'Reverso de Baraja Española', group: 'General', defaultColor: '#b45309', badgeText: '🎴' },
    ...(['Oros', 'Copas', 'Espadas', 'Bastos'] as const).flatMap((suit) => {
      const suitEmoji = suit === 'Oros' ? '🪙' : suit === 'Copas' ? '🏆' : suit === 'Espadas' ? '⚔️' : '🪵';
      const col = suit === 'Oros' ? '#eab308' : suit === 'Copas' ? '#ef4444' : suit === 'Espadas' ? '#3b82f6' : '#10b981';
      return (
        [
          [1, '1 (As)'],
          [2, '2'],
          [3, '3'],
          [4, '4'],
          [5, '5'],
          [6, '6'],
          [7, '7'],
          [10, '10 (Sota)'],
          [11, '11 (Caballo)'],
          [12, '12 (Rey)'],
        ] as const
      ).map(([rank, rName]) => ({
        key: `${suit}-${rank}`,
        label: `${rName} de ${suit}`,
        group: `${suitEmoji} ${suit}`,
        defaultColor: col,
        badgeText: `${rank}${suitEmoji}`,
      }));
    }),
  ],
  flip7v: [
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((n) => ({
      key: `num-${n}`,
      label: `Número ${n}`,
      group: 'Números (1 al 13)',
      defaultColor: V_NUM_COLORS[n],
      badgeText: String(n),
    })),
    { key: 'zero', label: 'El Cero', group: 'Números especiales', defaultColor: '#0f172a', badgeText: '0' },
    { key: 'unlucky7', label: 'Siete Desafortunado', group: 'Números especiales', defaultColor: '#7f1d1d', badgeText: '7☠' },
    { key: 'lucky13', label: '13 de la Suerte', group: 'Números especiales', defaultColor: '#15803d', badgeText: '13🍀' },
    ...[2, 4, 6, 8, 10].map((m) => ({
      key: `minus-${m}`,
      label: `Modificador −${m}`,
      group: 'Modificadores',
      defaultColor: '#dc2626',
      badgeText: `−${m}`,
    })),
    { key: 'half', label: 'Modificador ÷2', group: 'Modificadores', defaultColor: '#b91c1c', badgeText: '÷2' },
    { key: 'act-jom', label: '¡Solo una más!', group: 'Acciones', defaultColor: '#0ea5e9', badgeText: '+1' },
    { key: 'act-flip4', label: '¡Levanta cuatro!', group: 'Acciones', defaultColor: '#eab308', badgeText: '×4' },
    { key: 'act-swap', label: 'Intercambio', group: 'Acciones', defaultColor: '#22c55e', badgeText: '⇄' },
    { key: 'act-steal', label: 'Robo', group: 'Acciones', defaultColor: '#f97316', badgeText: '🫳' },
    { key: 'act-discard', label: 'Descarte', group: 'Acciones', defaultColor: '#8b5cf6', badgeText: '🗑' },
  ],
  trio: Array.from({ length: 12 }, (_, i) => ({
    key: `num-${i + 1}`,
    label: `Número ${i + 1}`,
    group: 'Números (1 al 12)',
    defaultColor: TRIO_COLORS[i + 1],
    badgeText: String(i + 1),
  })),
  sushigo: [
    { key: 'tempura', label: 'Tempura', group: 'Platos', defaultColor: '#a855f7', badgeText: '🍤' },
    { key: 'sashimi', label: 'Sashimi', group: 'Platos', defaultColor: '#84cc16', badgeText: '🐟' },
    { key: 'gyoza', label: 'Gyoza', group: 'Platos', defaultColor: '#3b82f6', badgeText: '🥟' },
    { key: 'maki1', label: 'Maki (1)', group: 'Maki', defaultColor: '#dc2626', badgeText: '🍙' },
    { key: 'maki2', label: 'Maki (2)', group: 'Maki', defaultColor: '#dc2626', badgeText: '🍙🍙' },
    { key: 'maki3', label: 'Maki (3)', group: 'Maki', defaultColor: '#dc2626', badgeText: '🍙×3' },
    { key: 'squid', label: 'Nigiri de calamar', group: 'Nigiri', defaultColor: '#eab308', badgeText: '3' },
    { key: 'salmon', label: 'Nigiri de salmón', group: 'Nigiri', defaultColor: '#f97316', badgeText: '2' },
    { key: 'egg', label: 'Nigiri de tortilla', group: 'Nigiri', defaultColor: '#facc15', badgeText: '1' },
    { key: 'wasabi', label: 'Wasabi', group: 'Otras', defaultColor: '#16a34a', badgeText: '×3' },
    { key: 'pudding', label: 'Pudin', group: 'Otras', defaultColor: '#f472b6', badgeText: '🍮' },
    { key: 'chopsticks', label: 'Palillos', group: 'Otras', defaultColor: '#14b8a6', badgeText: '🥢' },
  ],
  skullking: [
    ...(
      [
        ['green', 'Loro', '#16a34a'],
        ['yellow', 'Cofre', '#ca8a04'],
        ['purple', 'Mapa', '#7c3aed'],
        ['black', 'Bandera pirata', '#111827'],
      ] as const
    ).flatMap(([s, name, color]) =>
      Array.from({ length: 14 }, (_, i) => ({ key: `${s}-${i + 1}`, label: `${name} ${i + 1}`, group: `Palo ${name}`, defaultColor: color, badgeText: String(i + 1) })),
    ),
    ...['Rosie de Laney', 'El bandido Bendt', 'Bribón de Roatán', 'Juanita Jade', 'Harry, el Gigante'].map((name, i) => ({
      key: `pirate-${i}`,
      label: name,
      group: 'Piratas',
      defaultColor: '#b91c1c',
      badgeText: '☠',
    })),
    { key: 'tigress', label: 'Tigresa', group: 'Especiales', defaultColor: '#ea580c', badgeText: '🐯' },
    { key: 'skull', label: 'Skull King', group: 'Especiales', defaultColor: '#0f172a', badgeText: '👑' },
    { key: 'mermaid', label: 'Sirena', group: 'Especiales', defaultColor: '#0891b2', badgeText: '🧜' },
    { key: 'escape', label: 'Huida', group: 'Especiales', defaultColor: '#64748b', badgeText: '🏳' },
    { key: 'loot', label: 'Botín', group: 'Expansión', defaultColor: '#a16207', badgeText: '💰' },
    { key: 'kraken', label: 'Kraken', group: 'Expansión', defaultColor: '#7f1d1d', badgeText: '🐙' },
    { key: 'whale', label: 'Ballena Blanca', group: 'Expansión', defaultColor: '#e2e8f0', badgeText: '🐋' },
  ],
  friegas: [
    ...[1, 2, 3, 4, 5, 6].map((n) => ({ key: `dish-${n}`, label: `Cacharro ${n} · ${FRIEGAS_DISH_NAME[n]}`, group: 'Cacharros', defaultColor: FRIEGAS_DISH_COLOR[n], badgeText: String(n) })),
    ...(['skip', 'landlord', 'visitors', 'party'] as const).map((k) => ({ key: k, label: `${FRIEGAS_SPECIAL_LABEL[k]} · ${FRIEGAS_SPECIAL_TEXT[k]}`, group: 'Especiales', defaultColor: FRIEGAS_SPECIAL_COLOR[k], badgeText: FRIEGAS_SPECIAL_ICON[k] })),
  ],
  unoattack: [
    ...UNO_COLORS.flatMap(([c, name, color]) => [
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ key: `${c}-${n}`, label: `${n} ${name}`, group: `Cartas ${name}s`, defaultColor: color, badgeText: String(n) })),
      { key: `${c}-reverse`, label: `Reversa ${name}`, group: `Cartas ${name}s`, defaultColor: color, badgeText: '⇄' },
      { key: `${c}-skip`, label: `Salta ${name}`, group: `Cartas ${name}s`, defaultColor: color, badgeText: '⊘' },
      { key: `${c}-discard`, label: `Tira un color ${name}`, group: `Cartas ${name}s`, defaultColor: color, badgeText: '⇊' },
      { key: `${c}-hit2`, label: `Doble manotazo ${name}`, group: `Cartas ${name}s`, defaultColor: color, badgeText: '2✋' },
    ]),
    { key: 'wild', label: 'Comodín multicolor', group: 'Comodines', defaultColor: '#111827', badgeText: '🌈' },
    { key: 'attack', label: 'Comodín de ataque', group: 'Comodines', defaultColor: '#111827', badgeText: '🎯' },
    { key: 'custom', label: 'Comodín personalizable', group: 'Comodines', defaultColor: '#111827', badgeText: '✎' },
    { key: 'hit4', label: 'Cuádruple manotazo', group: 'Comodines', defaultColor: '#111827', badgeText: '4✋' },
  ],
  nomercy: [
    ...UNO_COLORS.flatMap(([c, name, color]) =>
      (
        [
          ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [`n${n}`, String(n), String(n)]),
          ['skip', 'Salta', '⊘'],
          ['reverse', 'Reversa', '⇄'],
          ['draw2', 'Toma 2', '+2'],
          ['draw4', 'Toma 4', '+4'],
          ['discard', 'Tira un color', '⇊'],
          ['skipall', 'Salta a todos', '⟳'],
        ] as const
      ).map(([k, l, b]) => ({ key: `${c}-${k}`, label: `${l} ${name}`, group: `Cartas ${name}s`, defaultColor: color, badgeText: b })),
    ),
    { key: 'wrev4', label: 'Comodín reversa toma 4', group: 'Comodines', defaultColor: '#111827', badgeText: '⇄+4' },
    { key: 'wdraw6', label: 'Comodín toma 6', group: 'Comodines', defaultColor: '#111827', badgeText: '+6' },
    { key: 'wdraw10', label: 'Comodín toma 10', group: 'Comodines', defaultColor: '#111827', badgeText: '+10' },
    { key: 'wroulette', label: 'Comodín ruleta de color', group: 'Comodines', defaultColor: '#111827', badgeText: '🎡' },
  ],
  morada: [
    ...MORADA_CARDS.map((c) => ({ key: `reto-${c.id}`, label: `Reto ${c.id} · ${MORADA_KIND[c.kind]}: ${c.text}`, group: 'Cartas de reto', defaultColor: '#312e81', badgeText: String(c.points) })),
    ...MORADA_GEMS.map((g) => ({ key: `gem-${g.id}`, label: `Gema ${g.id} · ${moradaGemName(g)}`, group: 'Gemas', defaultColor: g.colors[0] ? MORADA_COLORS[g.colors[0]] : '#a855f7', badgeText: String(g.id) })),
  ],
  maltrago: [
    ...[...MALTRAGO_ACTIONS, MALTRAGO_BEZTIA].map((a) => ({ key: a.key, label: `${a.title} · ${a.text}`, group: a.kind === 'conjuro' ? 'Conjuros' : a.kind === 'beztia' ? 'La BeZtia' : 'Cartas de acción', defaultColor: '#efe3c4', badgeText: a.ghost ? '👻' : a.kind === 'conjuro' ? '🪄' : '📜' })),
    { key: 'actionback', label: 'Reverso de las cartas de acción y de los conjuros', group: 'Reversos', defaultColor: '#4c1d95', badgeText: '📜' },
    { key: 'potionback', label: 'Reverso de las pociones', group: 'Reversos', defaultColor: '#78350f', badgeText: '🧴' },
    { key: 'beztiaback', label: 'Reverso de la BeZtia', group: 'Reversos', defaultColor: '#3f3f46', badgeText: '📦' },
    ...MALTRAGO_GOBLINS.flatMap((g) => [
      { key: `gob-${g.id}`, label: `${g.name} (goblin vivo)`, group: 'Goblins', defaultColor: '#52525b', badgeText: '👺' },
      { key: `ghost-${g.id}`, label: `${g.name} (goblin fantasma)`, group: 'Goblins', defaultColor: '#4c1d95', badgeText: '👻' },
    ]),
    { key: 'antidote', label: 'Ficha de antídoto', group: 'Fichas', defaultColor: '#22d3ee', badgeText: '💧' },
    { key: 'safe', label: 'Poción segura', group: 'Pociones', defaultColor: '#65a30d', badgeText: '🧪' },
    { key: 'mortal', label: 'Poción mortal', group: 'Pociones', defaultColor: '#a21caf', badgeText: '☠️' },
  ],
  lacuenta: [
    ...(
      [
        ['veg', 'vegetal', '#65a30d'],
        ['meat', 'carne', '#ea580c'],
        ['fish', 'pescado', '#4f46e5'],
      ] as const
    ).flatMap(([t, name, color]) =>
      LACUENTA_PRICES.map((p) => ({ key: `${t}-${p}`, label: `Tapa de ${name} ${p} €`, group: `Tapas de ${name}`, defaultColor: color, badgeText: `${p}€` })),
    ),
    { key: 'wine', label: 'Vino', group: 'Vino y especiales', defaultColor: '#0f766e', badgeText: '🍷' },
    { key: 'burnt', label: 'Plato quemado', group: 'Vino y especiales', defaultColor: '#27272a', badgeText: '🔥' },
    { key: 'reverse', label: 'Cambio de sentido', group: 'Vino y especiales', defaultColor: '#0891b2', badgeText: '⇄' },
    { key: 'premium', label: 'Premium', group: 'Vino y especiales', defaultColor: '#ca8a04', badgeText: '×2' },
    { key: 'toilet', label: 'Toilette', group: 'Vino y especiales', defaultColor: '#7c3aed', badgeText: 'WC' },
    { key: 'coffee', label: 'Café', group: 'Vino y especiales', defaultColor: '#78350f', badgeText: '☕' },
    { key: 'cake', label: 'Tarta de cumpleaños', group: 'Vino y especiales', defaultColor: '#db2777', badgeText: '🎂' },
    { key: 'half', label: 'A medias', group: 'Después de la cuenta', defaultColor: '#1f2937', badgeText: '½' },
    { key: 'split', label: 'A pachas', group: 'Después de la cuenta', defaultColor: '#1f2937', badgeText: '÷' },
    { key: 'tip', label: 'Propina', group: 'Después de la cuenta', defaultColor: '#1f2937', badgeText: '🪙' },
  ],
  jungo: [
    ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
      key: `num-${n}`,
      label: `Número ${n}`,
      group: 'Números (1 al 8)',
      defaultColor: ['#000', '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899'][n],
      badgeText: String(n),
    })),
    ...([[1, 2], [3, 4], [5, 6], [7, 8]] as const).map(([a, b]) => ({
      key: `dbl-${a}-${b}`,
      label: `Doble ${a}/${b}`,
      group: 'Cartas dobles',
      defaultColor: '#1e293b',
      badgeText: `${a}/${b}`,
    })),
  ],
  virus: [
    ...VIRUS_COLORS.flatMap(([key, name, color, icon]) => [
      { key: `organ-${key}`, label: `Órgano ${name}`, group: 'Órganos', defaultColor: color, badgeText: icon },
      { key: `virus-${key}`, label: `Virus ${name}`, group: 'Virus', defaultColor: color, badgeText: '🦠' },
      { key: `medicine-${key}`, label: `Medicina ${name}`, group: 'Medicinas', defaultColor: color, badgeText: '💊' },
    ]),
    { key: 'treat-transplant', label: 'Transplante', group: 'Tratamientos', defaultColor: '#0ea5e9', badgeText: '🔁' },
    { key: 'treat-thief', label: 'Ladrón de órganos', group: 'Tratamientos', defaultColor: '#f97316', badgeText: '🫳' },
    { key: 'treat-contagion', label: 'Contagio', group: 'Tratamientos', defaultColor: '#84cc16', badgeText: '🤧' },
    { key: 'treat-glove', label: 'Guante de látex', group: 'Tratamientos', defaultColor: '#e2e8f0', badgeText: '🧤' },
    { key: 'treat-error', label: 'Error médico', group: 'Tratamientos', defaultColor: '#ef4444', badgeText: '🔀' },
  ],
};

// ---------------------------------------------------------------------------
// Configuración y Reglas Personalizables por Juego del Salón
// ---------------------------------------------------------------------------
export interface ArcadeGameConfig {
  // Reglas editables (si están definidas sobrescriben defaultRules)
  customRules?: ArcadeRulesSpec | null;
  // Opciones específicas por juego
  rollsPerTurn?: number; // poker_dice (2-3), yahtzee (2-3)
  allowHotDicePleno?: boolean; // poker_dice
  upperBonusThreshold?: number; // yahtzee (63)
  upperBonusPoints?: number; // yahtzee (35)
  targetScore?: number; // farkle (5000), flip7 (200), skyjo (100)
  roundTrip?: boolean; // martinetti (true = 1->12->1, false = 1->12)
  flip7Bonus?: number; // flip7 (15)
  includeActionCards?: boolean; // flip7 (true)
  doublePenaltyOnFailClose?: boolean; // skyjo (true)
  eliminateColumnsOf3?: boolean; // skyjo (true)
  totalHands?: number; // siete_media (5)
  exactBonusPoints?: number; // siete_media (20)
  winHandPoints?: number; // siete_media (12)
  brutalMode?: boolean; // flip7v (false)
  roundsToWin?: number; // jungo (2)
}

export const DEFAULT_ARCADE_CONFIGS: Record<ArcadeGameId, ArcadeGameConfig> = {
  poker_dice: { rollsPerTurn: 3, allowHotDicePleno: true },
  yahtzee: { rollsPerTurn: 3, upperBonusThreshold: 63, upperBonusPoints: 35 },
  farkle: { targetScore: 5000 },
  martinetti: { roundTrip: true },
  flip7: { targetScore: 200, flip7Bonus: 15, includeActionCards: true },
  skyjo: { doublePenaltyOnFailClose: true, eliminateColumnsOf3: true },
  siete_media: { totalHands: 5, exactBonusPoints: 20, winHandPoints: 12 },
  flip7v: { targetScore: 200, brutalMode: false },
  jungo: { roundsToWin: 2 },
  trio: {},
  sushigo: {},
  skullking: {},
  friegas: {},
  unoattack: {},
  nomercy: {},
  lacuenta: {},
  morada: {},
  maltrago: {},
  virus: {},
  galaxy: {},
};

const COVERS_STORAGE_KEY = 'gamehome.arcade.covers.v1';
const CONFIGS_STORAGE_KEY = 'gamehome.arcade.configs.v1';
const CARD_IMAGES_STORAGE_KEY = 'gamehome.arcade.card_images.v1';
const SESSION_PREFIX = 'gamehome.arcade.session.v1.';
export const ARCADE_STORE_EVENT = 'gamehome:arcade-store';

/**
 * Portadas, opciones e imágenes de cartas: la copia buena está en la base de datos del dispositivo.
 * Se guarda también en memoria (y en localStorage como respaldo), para que un localStorage lleno
 * no deje una versión vieja ni se pierdan imágenes al recargar.
 */
const stored = new Map<string, string>();
/** Cambios locales de cada clave (para no pisarlos con una copia vieja de la base de datos). */
const localVersion = new Map<string, number>();
/** Escrituras en la base de datos que aún no han terminado, por clave. */
const pendingDb = new Map<string, number>();
async function saveToDb(key: string, json: string) {
  pendingDb.set(key, (pendingDb.get(key) ?? 0) + 1);
  try {
    await api.settings.set(key, json);
  } finally {
    const n = (pendingDb.get(key) ?? 1) - 1;
    if (n <= 0) pendingDb.delete(key);
    else pendingDb.set(key, n);
  }
}
function readStored(key: string): string | null {
  if (stored.has(key)) return stored.get(key)!;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeStored(key: string, json: string, fromDb = false) {
  if (!fromDb) localVersion.set(key, (localVersion.get(key) ?? 0) + 1);
  stored.set(key, json);
  try {
    localStorage.setItem(key, json);
  } catch {
    // localStorage lleno: no pasa nada, la copia buena es la de la base de datos.
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  }
}

function emitArcadeStoreChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(ARCADE_STORE_EVENT));
  }
}

export function loadArcadeCustomCovers(): Partial<Record<ArcadeGameId, string>> {
  try {
    const raw = readStored(COVERS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Partial<Record<ArcadeGameId, string>>) : {};
  } catch {
    return {};
  }
}

export async function saveArcadeCustomCover(gameId: ArcadeGameId, imageUrlOrData: string | null): Promise<void> {
  if (isViewOnlyMode()) throw new Error('Modo Visualización activo: desactívalo en Ajustes para editar.');
  const cur = loadArcadeCustomCovers();
  if (!imageUrlOrData) delete cur[gameId];
  else cur[gameId] = imageUrlOrData;
  const json = JSON.stringify(cur);
  try {
    writeStored(COVERS_STORAGE_KEY, json);
  } catch {
    // ignore
  }
  try {
    await saveToDb(COVERS_STORAGE_KEY, json);
  } catch {
    // ignore
  }
  emitArcadeStoreChanged();
}

export function loadAllArcadeConfigs(): Record<ArcadeGameId, ArcadeGameConfig> {
  const out = { ...DEFAULT_ARCADE_CONFIGS };
  try {
    const raw = readStored(CONFIGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<ArcadeGameId, ArcadeGameConfig>>;
      for (const k of Object.keys(DEFAULT_ARCADE_CONFIGS) as ArcadeGameId[]) {
        if (parsed?.[k]) out[k] = { ...DEFAULT_ARCADE_CONFIGS[k], ...parsed[k] };
      }
    }
  } catch {
    // ignore
  }
  return out;
}

export function loadArcadeGameConfig(gameId: ArcadeGameId): ArcadeGameConfig {
  return loadAllArcadeConfigs()[gameId] ?? DEFAULT_ARCADE_CONFIGS[gameId];
}

export function getEffectiveArcadeRules(gameId: ArcadeGameId): ArcadeRulesSpec {
  const meta = ARCADE_GAMES.find((g) => g.id === gameId)!;
  const cfg = loadArcadeGameConfig(gameId);
  return cfg.customRules ?? meta.defaultRules;
}

export async function saveArcadeGameConfig(gameId: ArcadeGameId, patch: Partial<ArcadeGameConfig>): Promise<ArcadeGameConfig> {
  if (isViewOnlyMode()) throw new Error('Modo Visualización activo: desactívalo en Ajustes para editar.');
  const all = loadAllArcadeConfigs();
  const next: ArcadeGameConfig = { ...all[gameId], ...patch };
  all[gameId] = next;
  const json = JSON.stringify(all);
  try {
    writeStored(CONFIGS_STORAGE_KEY, json);
  } catch {
    // ignore
  }
  try {
    await saveToDb(CONFIGS_STORAGE_KEY, json);
  } catch {
    // ignore
  }
  emitArcadeStoreChanged();
  return next;
}

export async function resetArcadeGameConfig(gameId: ArcadeGameId): Promise<ArcadeGameConfig> {
  if (isViewOnlyMode()) throw new Error('Modo Visualización activo: desactívalo en Ajustes para editar.');
  const all = loadAllArcadeConfigs();
  all[gameId] = { ...DEFAULT_ARCADE_CONFIGS[gameId], customRules: null };
  const json = JSON.stringify(all);
  try {
    writeStored(CONFIGS_STORAGE_KEY, json);
  } catch {
    // ignore
  }
  try {
    await saveToDb(CONFIGS_STORAGE_KEY, json);
  } catch {
    // ignore
  }
  emitArcadeStoreChanged();
  return all[gameId];
}

/** Imágenes personalizadas de cartas únicas: `{ flip7: { "num-6": "data:image/..." }, skyjo: { ... } }` */
export type ArcadeCardImagesMap = Partial<Record<ArcadeGameId, Record<string, string>>>;

export function loadAllArcadeCardImages(): ArcadeCardImagesMap {
  try {
    const raw = readStored(CARD_IMAGES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as ArcadeCardImagesMap) : {};
  } catch {
    return {};
  }
}

export function loadGameCardImages(gameId: ArcadeGameId): Record<string, string> {
  return loadAllArcadeCardImages()[gameId] ?? {};
}

export async function saveGameCardImage(
  gameId: ArcadeGameId,
  cardKey: string,
  imageUrlOrData: string | null,
): Promise<Record<string, string>> {
  if (isViewOnlyMode()) throw new Error('Modo Visualización activo: desactívalo en Ajustes para editar.');
  const all = loadAllArcadeCardImages();
  const curGame = { ...(all[gameId] ?? {}) };
  if (!imageUrlOrData) delete curGame[cardKey];
  else curGame[cardKey] = imageUrlOrData;
  all[gameId] = curGame;
  const json = JSON.stringify(all);
  try {
    writeStored(CARD_IMAGES_STORAGE_KEY, json);
  } catch {
    // ignore
  }
  try {
    await saveToDb(CARD_IMAGES_STORAGE_KEY, json);
  } catch {
    // ignore
  }
  emitArcadeStoreChanged();
  return curGame;
}

export async function hydrateArcadeCoversFromDb(): Promise<void> {
  try {
    for (const key of [COVERS_STORAGE_KEY, CONFIGS_STORAGE_KEY, CARD_IMAGES_STORAGE_KEY]) {
      const before = localVersion.get(key) ?? 0;
      const dbVal = await api.settings.get(key);
      // Si mientras tanto se ha cambiado algo aquí (o aún se está guardando), la copia buena es la de memoria:
      // así una portada recién puesta no se pierde al volver al Salón.
      if (!dbVal || pendingDb.has(key) || (localVersion.get(key) ?? 0) !== before) continue;
      writeStored(key, dbVal, true);
    }
    emitArcadeStoreChanged();
  } catch {
    // ignore
  }
}

export interface SavedArcadeSessionSummary {
  gameId: ArcadeGameId;
  /** Hueco de la partida: cada juego puede tener varias partidas empezadas a la vez. */
  slot: string;
  savedAt: string;
  label: string;
  playersText: string;
}

export interface SavedArcadeSessionEnvelope<T = unknown> {
  summary: SavedArcadeSessionSummary;
  state: T;
}

// ---------------------------------------------------------------------------
// Varias partidas por juego. Cada juego guarda y carga su «partida activa»; el Salón elige cuál
// (seguir una concreta o empezar otra) antes de abrir el juego. La elección se recuerda en la pestaña.
// ---------------------------------------------------------------------------

const ACTIVE_SLOT_KEY = 'gamehome.arcade.active_slot.v1.';
const slotKey = (gameId: ArcadeGameId, slot: string) => `${SESSION_PREFIX}${gameId}.${slot}`;
const newSlotId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function getActiveSlot(gameId: ArcadeGameId): string | null {
  try {
    return globalThis.sessionStorage?.getItem(ACTIVE_SLOT_KEY + gameId) || null;
  } catch {
    return null;
  }
}

const AUTO_RESUME_KEY = 'gamehome.arcade.auto_resume.v1.';

/** Elige qué partida de este juego se va a seguir (`null`: ninguna, se elige en la pantalla del juego). */
export function selectArcadeSlot(gameId: ArcadeGameId, slot: string | null, opts: { resume?: boolean } = {}): void {
  try {
    if (slot) globalThis.sessionStorage?.setItem(ACTIVE_SLOT_KEY + gameId, slot);
    else globalThis.sessionStorage?.removeItem(ACTIVE_SLOT_KEY + gameId);
    if (opts.resume && slot) globalThis.sessionStorage?.setItem(AUTO_RESUME_KEY + gameId, slot);
    else globalThis.sessionStorage?.removeItem(AUTO_RESUME_KEY + gameId);
  } catch {
    // ignore
  }
}

/** ¿Hay que seguir directamente la partida elegida al abrir el juego? (solo una vez) */
export function takeArcadeAutoResume(gameId: ArcadeGameId): boolean {
  try {
    const slot = globalThis.sessionStorage?.getItem(AUTO_RESUME_KEY + gameId);
    globalThis.sessionStorage?.removeItem(AUTO_RESUME_KEY + gameId);
    return Boolean(slot && slot === getActiveSlot(gameId) && localStorage.getItem(slotKey(gameId, slot)));
  } catch {
    return false;
  }
}

/** Empieza una partida nueva de este juego sin tocar las que ya hay guardadas. */
export function startNewArcadeSlot(gameId: ArcadeGameId): string {
  const slot = newSlotId();
  selectArcadeSlot(gameId, slot);
  return slot;
}

/** Las partidas guardadas con el formato antiguo (una por juego) pasan a ser un hueco más. */
function migrateLegacy(gameId: ArcadeGameId) {
  try {
    const raw = localStorage.getItem(SESSION_PREFIX + gameId);
    if (!raw) return;
    localStorage.setItem(slotKey(gameId, 'antigua'), raw);
    localStorage.removeItem(SESSION_PREFIX + gameId);
  } catch {
    // ignore
  }
}

export function saveArcadeSession<T>(gameId: ArcadeGameId, label: string, playersText: string, state: T): void {
  try {
    const slot = getActiveSlot(gameId) ?? startNewArcadeSlot(gameId);
    const env: SavedArcadeSessionEnvelope<T> = {
      summary: { gameId, slot, savedAt: new Date().toISOString(), label, playersText },
      state,
    };
    localStorage.setItem(slotKey(gameId, slot), JSON.stringify(env));
    // Partida en curso en esta pestaña: si el juego se vuelve a montar (p. ej. al girar la pantalla,
    // que cambia el diseño), se sigue donde estaba en vez de volver a la pantalla de inicio.
    globalThis.sessionStorage?.setItem(AUTO_RESUME_KEY + gameId, slot);
  } catch {
    // ignore quota
  }
}

function readSlot<T>(gameId: ArcadeGameId, slot: string): SavedArcadeSessionEnvelope<T> | null {
  try {
    const raw = localStorage.getItem(slotKey(gameId, slot));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedArcadeSessionEnvelope<T>;
    if (!parsed?.state) return null;
    return { ...parsed, summary: { ...parsed.summary, gameId, slot } };
  } catch {
    return null;
  }
}

/** La partida activa de este juego (la elegida en el Salón), si está guardada. */
export function loadArcadeSession<T>(gameId: ArcadeGameId): SavedArcadeSessionEnvelope<T> | null {
  migrateLegacy(gameId);
  const slot = getActiveSlot(gameId);
  return slot ? readSlot<T>(gameId, slot) : null;
}

/** Borra la partida activa de este juego (las demás se quedan). */
export function clearArcadeSession(gameId: ArcadeGameId, slot = getActiveSlot(gameId)): void {
  try {
    if (slot) localStorage.removeItem(slotKey(gameId, slot));
    emitArcadeStoreChanged();
  } catch {
    // ignore
  }
}

/** Todas las partidas empezadas de todos los juegos, de la más reciente a la más antigua. */
export function listAllActiveArcadeSessions(): SavedArcadeSessionSummary[] {
  const out: SavedArcadeSessionSummary[] = [];
  for (const g of ARCADE_GAMES) migrateLegacy(g.id);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(SESSION_PREFIX)) continue;
      const rest = k.slice(SESSION_PREFIX.length);
      const dot = rest.indexOf('.');
      if (dot < 0) continue;
      const gameId = rest.slice(0, dot) as ArcadeGameId;
      if (!ARCADE_GAMES.some((g) => g.id === gameId)) continue;
      const env = readSlot(gameId, rest.slice(dot + 1));
      if (env?.summary) out.push(env.summary);
    }
  } catch {
    // ignore
  }
  out.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  return out;
}

// ---------------------------------------------------------------------------
// Duración de cada juego del Salón (la que se ve en su tarjeta). Si no se pone, se usa la de su ficha.
// ---------------------------------------------------------------------------
const DURATIONS_KEY = 'gamehome.arcade.durations.v1';

export function loadArcadeDurations(): Partial<Record<ArcadeGameId, string>> {
  try {
    const raw = localStorage.getItem(DURATIONS_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    const out: Partial<Record<ArcadeGameId, string>> = {};
    for (const g of ARCADE_GAMES) {
      const v = parsed[g.id];
      if (typeof v === 'string' && v.trim()) out[g.id] = v.trim().slice(0, 24);
    }
    return out;
  } catch {
    return {};
  }
}

export function saveArcadeDuration(gameId: ArcadeGameId, text: string | null): void {
  try {
    const cur = loadArcadeDurations();
    if (text && text.trim()) cur[gameId] = text.trim().slice(0, 24);
    else delete cur[gameId];
    localStorage.setItem(DURATIONS_KEY, JSON.stringify(cur));
    emitArcadeStoreChanged();
  } catch {
    // ignore
  }
}
