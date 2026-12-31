/**
 * Resúmenes de «Cómo se juega» de los juegos nuevos, sacados solo de sus reglamentos oficiales.
 * (Resumen propio: el texto de los reglamentos pertenece a sus editoriales y no se copia.)
 */
import type { ArcadeRulesSpec } from '../lib/arcadeStore';

export const FLIP7V_RULES: ArcadeRulesSpec = {
  objective:
    'Ser el primero en llegar a 200 puntos. Puntúas el valor de los números que tienes delante; si consigues 7 números distintos haces Flip 7 (+15 y la ronda termina para todos). Si levantas un número que ya tienes, te pasas y no puntúas en la ronda.',
  setup: [
    'Mazo de 108 cartas: hay tantas copias de cada número como su valor (doce 13, doce 12, once 11… un 1), contando el 13 de la Suerte y el Siete Desafortunado, más El Cero, 6 modificadores (−2, −4, −6, −8, −10 y ÷2) y 10 acciones (2 de cada).',
    'Se elige un repartidor. Empezando por su izquierda, da una carta boca arriba a cada jugador. Si sale un modificador o una acción, se resuelve en el momento.',
    'Reglamento para 3 o más jugadores (con más de 18, mejor dos mazos). Con 1 o 2 jugadores: ¿en cuántas rondas llegas a 200?',
  ],
  howToPlay: [
    'Por turnos, empezando a la izquierda del repartidor, cada jugador activo decide: levantar carta o plantarse. Plantado sigues en la ronda (tus cartas no están a salvo).',
    'La ronda acaba cuando todos se han plantado o pasado, o en cuanto alguien hace Flip 7.',
    'El Cero: tu ronda vale 0 salvo que hagas Flip 7, y en tu turno tienes que seguir levantando. Cuenta para las 7 cartas.',
    'Siete Desafortunado: al recibirlo descartas tus números y modificadores y te quedas solo con el 7. Al recibirlo no te pasas. En ¡Levanta cuatro!, descartas primero y luego sigues levantando.',
    '13 de la Suerte: puedes tener otro 13 sin pasarte (los dos puntúan y cuentan para el Flip 7); con un tercer 13 te pasas.',
    'Los números especiales se pueden robar o intercambiar: te afectan mientras los tengas.',
    'Modificadores: quien lo levanta se lo pone a cualquier jugador que no se haya pasado (también a sí mismo o a uno plantado). Si es el único que no se ha pasado, se lo queda. No cuentan para el Flip 7, no te hacen pasarte y se pueden intercambiar o descartar.',
    'Acciones: se resuelven al momento sobre cualquier jugador que no se haya pasado (también tú o uno plantado; si eres el único, sobre ti). Si estás plantado y recibes una acción, la resuelves pero no vuelves a la ronda. Se usan una vez y se descartan.',
    '¡Solo una más!: un jugador recibe la siguiente carta (si es una acción, la resuelve él) y después se planta.',
    '¡Levanta cuatro!: un jugador levanta 4 cartas de una en una; se para si hace Flip 7 o se pasa. Las acciones y modificadores que salgan se resuelven en orden al terminar las 4, si no se ha pasado.',
    'Intercambio: cambia dos cartas boca arriba (una tuya con la de otro, o entre otros dos). Robo: quita una carta boca arriba de la mesa y añádela a tu fila. Descarte: obliga a un jugador a descartar la carta que tú elijas. Si no hay cartas a las que apuntar, la acción se descarta.',
    'Entre rondas las cartas se apartan (no vuelven al mazo) y el mazo pasa a la izquierda: ese jugador reparte. Si se acaba el mazo, se barajan los descartes; las cartas que hay delante de los jugadores se quedan donde están.',
  ],
  scoring: [
    '1) Suma tus números. 2) Con ÷2, divide entre 2 redondeando hacia abajo. 3) Resta los demás modificadores (no baja de 0). 4) Flip 7: +15.',
    'Al final de la ronda en la que alguien llega a 200, gana quien tenga más puntos.',
    'Modo brutal (opcional): la ronda puede quedar en negativo, los modificadores se pueden dar también a quien se ha pasado y, al hacer Flip 7, eliges sumar 15 o restar 15 a otro jugador.',
  ],
};

export const JUNGO_RULES: ArcadeRulesSpec = {
  objective:
    'Ser el primero en quedarse sin cartas. Juegas cartas del mismo número, juntas en tu mano y más fuertes que las de la mesa… pero nunca puedes cambiar el orden de tu mano.',
  setup: [
    '72 cartas: números del 1 al 8 (8 de cada) y 8 cartas dobles 1/2, 3/4, 5/6 y 7/8 (2 de cada).',
    'Se reparten 10 cartas por jugador con 2–3 jugadores y 8 con 4–5. Mira tus cartas sin enseñarlas. No puedes cambiar su orden.',
    'El resto forma el Jungo (mazo boca abajo); deja sitio para el descarte. Empieza quien haya comido un plátano más recientemente y se sigue hacia la izquierda.',
  ],
  howToPlay: [
    'Al empezar tu turno, si las cartas de la mesa son las que jugaste tú en tu turno anterior (nadie las superó), descártalas: empiezas una nueva combinación.',
    'Después haz una de estas dos cosas:',
    'A) Jugar una o varias cartas: del mismo número, juntas en tu mano y más fuertes que la combinación de la mesa (si la hay). Más fuerte es: el mismo número de cartas con un valor más alto, o MÁS cartas (de cualquier valor). Las cartas de la combinación superada las metes TODAS en tu mano (donde quieras, aunque sea en sitios distintos) o las descartas. Tu combinación es la que debe superar el siguiente.',
    'B) Ir al Jungo: roba la carta de arriba y elige: meterla en tu mano (donde quieras), descartarla o cantar «¡JUNGO!» y jugarla. Con ¡JUNGO! puedes añadirle cartas de tu mano del mismo número que estén juntas para formar una combinación más fuerte, o jugarla sola si ya es más fuerte.',
    'Cartas dobles: valen cualquiera de sus dos números, a elección de quien las juega (si juegas una doble sola, di su valor). Una doble que te quedas puede valer después cualquiera de los dos.',
    'Si se acaba el Jungo, se barajan los descartes para formar uno nuevo.',
  ],
  scoring: [
    'Gana la ronda quien juegue todas sus cartas.',
    'Partida recomendada: varias rondas seguidas; gana quien gane antes 2 rondas.',
  ],
};

export const VIRUS_RULES: ArcadeRulesSpec = {
  objective:
    'Ser el primero en completar tu cuerpo: 4 órganos sanos de distinto color delante de ti. Sanos son los libres de virus, los vacunados y los inmunizados.',
  setup: [
    '68 cartas: 21 órganos (5 de cada color y 1 multicolor), 17 virus (4 de cada color y 1 multicolor), 20 medicinas (4 de cada color y 4 multicolor) y 10 tratamientos.',
    'Se reparten 3 cartas a cada jugador. El mazo queda boca abajo y al lado se forma el descarte boca arriba. Cuando se acaba el mazo, se voltea el descarte sin barajar.',
    'De 2 a 6 jugadores.',
  ],
  howToPlay: [
    'En tu turno: 1) juega UNA carta o descarta las que quieras; 2) roba hasta tener 3; 3) pasa el turno. No puedes pasar sin jugar o descartar.',
    'Órganos: los pones delante de ti. Nunca puedes tener dos del mismo color. El multicolor es comodín (puedes llegar a tener 5 órganos y ganas si 4 están sanos).',
    'Virus (sobre órganos de tus rivales del mismo color): infectar un órgano libre; extirpar (un segundo virus destruye el órgano infectado); o destruir una vacuna (virus y medicina al descarte). El virus multicolor sirve para cualquier color, pero lo cura cualquier medicina.',
    'Medicinas (sobre tus órganos del mismo color): curar (descarta un virus), vacunar un órgano libre (harán falta dos virus) o inmunizar con una segunda medicina: el órgano queda protegido para siempre y no le afectan los tratamientos. Las multicolor sirven para cualquier color y las destruye cualquier virus.',
    'Tratamientos (al descarte, efecto inmediato): Transplante cambia un órgano entre dos jugadores cualesquiera (sin repetir color y sin inmunes); Ladrón de órganos te llevas uno que no sea inmune; Contagio pasa todos los virus que puedas de tus órganos a órganos libres de otros; Guante de látex hace que los demás descarten su mano y en su siguiente turno solo roben (pierden el turno); Error médico cambia tu cuerpo entero por el de otro, inmunes incluidos.',
  ],
  scoring: ['Gana quien reúne primero 4 órganos sanos de distinto color.'],
};

export const GALAXY_RULES: ArcadeRulesSpec = {
  objective:
    'Recorrer el tablero comprando lugares y cobrando alquileres. Gana quien tenga más monedas cuando se hayan cogido todos los Destellos, o el único jugador al que le queden monedas.',
  setup: [
    'Se elige un Banquero (aquí lo hace la app). Cada jugador recibe 30 monedas: 5 de 1 y 5 de 5.',
    'Bowsy empieza en Parking gratuito. Se barajan las cartas de Suerte y las de La furia de Bowsy. Los 10 Destellos se dejan en la SALIDA con su valor boca abajo. Todos los peones empiezan en la SALIDA.',
    'Todos tiran el dado rojo: empieza quien saque más y se sigue hacia la izquierda.',
  ],
  howToPlay: [
    'En tu turno: 1) tira el dado negro y avanza a Bowsy (si desde tu último turno alguien derrotó a Bowsy, sáltate este paso); 2) tira el dado rojo y avanza tu peón; 3) haz lo que diga la casilla.',
    'Si Bowsy pasa o cae en la casilla de algún jugador, se para y ese jugador combate (si hay varios, elige quien tiró el dado negro). Se tiran los dos dados: si el rojo es igual o mayor que el negro, Bowsy es derrotado: el jugador cobra 2 monedas y Bowsy espera en la SALIDA (todos tiran solo el rojo) hasta que vuelve a tocarle a quien lo movió. Si el negro es mayor, el jugador va a la cárcel y Bowsy se queda donde está. Si tú pasas a Bowsy o caes en su casilla, no pasa nada.',
    'Lugar sin dueño: lo compras por el precio de la casilla o se subasta (pujas desde 1 moneda; si nadie puja, se queda en la Banca). Lugar de otro: pagas su alquiler si el dueño te lo pide antes de que el siguiente jugador tire los dados. Con todo el grupo de color, el alquiler es doble.',
    'SALIDA: al pasar o caer cobras 4 monedas y coges un Destello (no le des la vuelta hasta el final). Suerte y La furia de Bowsy: coge la carta de arriba, haz lo que dice y devuélvela abajo. El casino de Wart: tira el rojo y cobra eso. El Megatrípode: tira el rojo y paga eso. Anillo estelar amarillo: puedes avanzar a cualquier casilla hasta el siguiente anillo (cobrando si pasas por la SALIDA) o quedarte. Parking gratuito: no pasa nada (si Bowsy cae aquí, no se combate).',
    'Ve a la cárcel: vas directo, sin cobrar por la SALIDA. En la cárcel puedes cobrar alquileres, pujar y hacer tratos, y Bowsy no te ataca. Para salir: paga 1 moneda al empezar tu turno, usa una carta de Quedas libre de la cárcel o saca dobles (Bowsy avanza igualmente con el negro). Al tercer intento fallido pagas 1 y avanzas con esa tirada.',
    'Tratos: en cualquier momento puedes comprar, vender o cambiar lugares y cartas de Quedas libre de la cárcel con otros jugadores; la cantidad la decidís vosotros. No se prestan monedas.',
    '¿No puedes pagar? Vende lugares a la Banca por el precio de su casilla. Si aun así no te llega, quedas en bancarrota: si debes a otro jugador, le das tus lugares, Destellos y cartas de Quedas libre; si debes a la Banca, los lugares vuelven a la Banca, los Destellos a la SALIDA y las cartas al fondo del mazo de Suerte.',
  ],
  scoring: [
    'Al final, cada jugador da la vuelta a sus Destellos y suma su valor, cobra de la Banca el alquiler de cada lugar que tenga y suma todas sus monedas. Gana quien tenga más.',
  ],
};

export const TRIO_RULES: ArcadeRulesSpec = {
  objective:
    'Ser el primero en reunir tríos (tres cartas del mismo número): tres tríos cualesquiera en el modo Sencillo o dos tríos conectados en el modo Picante. El trío del 7 gana siempre. Se gana en el momento.',
  setup: [
    '36 cartas: tres de cada número del 1 al 12. De 3 a 6 jugadores.',
    'Se reparten boca abajo: 3 jugadores, 9 cartas cada uno y 9 en el centro; 4 jugadores, 7 y 8; 5 jugadores, 6 y 6; 6 jugadores, 5 y 6. Las del centro se dejan boca abajo, unas junto a otras.',
    'Cada uno ordena su mano de menor a mayor sin enseñarla. Se elige el modo: Sencillo (recomendado la primera vez) o Picante.',
  ],
  howToPlay: [
    'Empieza quien haya comido algo con aguacate más recientemente y se sigue hacia la izquierda.',
    'En tu turno revelas cartas de una en una, de dos formas: pides a un jugador su carta MÁS BAJA o MÁS ALTA (también puedes revelar la tuya), o das la vuelta a cualquier carta del centro.',
    'Puedes repetir la misma acción (por ejemplo, pedir otra vez la más alta al mismo jugador: sale la más alta que le queda). De tu propia mano solo puedes revelar la más baja o la más alta.',
    'Sigues hasta que revelas una carta que no coincide con la anterior (todas vuelven a su sitio: boca abajo al centro o a la mano de su dueño) o hasta que completas un trío (te lo quedas boca arriba). En los dos casos se acaba tu turno.',
    'Si no te quedan cartas en la mano, sigues jugando con el centro y las manos de los rivales.',
    'Variante por equipos (4 o 6 jugadores): parejas sentadas una enfrente de la otra; se reparten todas las cartas (nada en el centro). Tras ordenar, cada pareja puede cambiarse una carta a la vez y en secreto; cada vez que un equipo gana un trío, los equipos rivales pueden hacer un cambio nuevo. Los tríos son del equipo. Cambiarse la carta es la única comunicación permitida entre compañeros.',
  ],
  scoring: [
    'Modo Sencillo: gana quien reúne tres tríos cualesquiera.',
    'Modo Picante: gana quien reúne dos tríos conectados. Los números conectados están en las esquinas de abajo de cada carta: 1–6, 1–8, 2–5, 2–9, 3–4, 3–10, 4–11 y 5–12.',
    'En los dos modos, el trío del 7 gana siempre.',
  ],
};
