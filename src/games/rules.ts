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

export const SUSHIGO_RULES: ArcadeRulesSpec = {
  objective: 'Tener más puntos tras tres rondas reuniendo las mejores combinaciones de sushi. Empate: gana quien tenga más púdines.',
  setup: [
    '108 cartas. De 2 a 5 jugadores. Se reparten 10 cartas con 2 jugadores, 9 con 3, 8 con 4 y 7 con 5; el resto queda boca abajo para las rondas siguientes.',
  ],
  howToPlay: [
    'Todos eligen a la vez una carta de su mano y la ponen boca abajo; luego se revelan juntas y cada uno pasa el resto de su mano al jugador de su izquierda.',
    'Wasabi: el siguiente nigiri que elijas va encima y triplica su valor (un nigiri por wasabi).',
    'Palillos: si ya los tienes delante, en un turno posterior puedes decir «¡Sushi Go!» y elegir dos cartas. Los palillos vuelven a tu mano antes de pasarla. Solo unos palillos por turno.',
    'La última carta de cada mano se pone boca arriba directamente. Entonces se puntúa la ronda.',
    'Entre rondas se descartan las cartas jugadas, salvo los púdines, que se guardan hasta el final.',
    'Variante «pasar a ambos lados»: en las rondas 1 y 3 se pasa a la izquierda y en la 2 a la derecha.',
  ],
  scoring: [
    'Maki: quien más rollos tenga gana 6 y el segundo 3 (empates a partes iguales, sin restos; si hay empate en primera posición no hay segundo).',
    'Tempura: 5 por pareja. Sashimi: 10 por trío. Gyoza: 1, 3, 6, 10 o 15 (con 5 o más).',
    'Nigiri: calamar 3, salmón 2, tortilla 1; el triple sobre wasabi. Wasabi sin nigiri y palillos: 0.',
    'Púdines (al final): quien más tenga +6 y quien menos −6 (empates a partes iguales). Si todos tienen los mismos, nada. Con 2 jugadores no se pierden puntos.',
  ],
};

export const SKULLKING_RULES: ArcadeRulesSpec = {
  objective: 'Envidar en cada mano el número exacto de bazas que vas a ganar. Gana quien más puntos tenga tras las 10 manos.',
  setup: [
    'Cartas de 4 palos del 1 al 14: loro (verde), cofre (amarillo), mapa (morado) y bandera pirata (negro, que es triunfo). Especiales: 5 piratas, tigresa, Skull King, 2 sirenas y 5 huidas. Expansión opcional: 2 botines, Kraken y Ballena Blanca.',
    'En la mano N se reparten N cartas (1 en la primera, 10 en la décima). Si sois muchos y no llegan, se repite el número que quepa. Antes de cada mano se baraja todo.',
  ],
  howToPlay: [
    'Envite: todos a la vez dicen cuántas bazas creen que ganarán («¡Ron! ¡Ron! ¡Ron!»).',
    'Abre la primera baza quien está a la izquierda del que reparte. Cada uno juega una carta; quien gana la baza abre la siguiente.',
    'Hay que servir al palo de la primera carta numerada si se tiene (si juegas una carta numerada). Las especiales se pueden jugar siempre. El negro gana a los otros palos.',
    'Si se abre con huida (o tigresa como huida, o botín) fija el palo el siguiente. Si se abre con un personaje, el Kraken o la Ballena, no hay palo.',
    'Huida: pierde siempre. Piratas: ganan a los números (empate: el primero). Tigresa: pirata o huida, tú eliges. Skull King: gana a números y piratas. Sirenas: ganan a números, pierden con los piratas, pero ganan al Skull King. Pirata + Skull King + sirena: gana la sirena. Todo huidas: gana la primera carta.',
    'Kraken: nadie gana la baza; abre la siguiente quien la habría ganado. Ballena Blanca: las especiales no ganan; gana el número más alto sin importar el palo. Si salen los dos, solo cuenta el segundo.',
    'Botín: te alías con quien lo captura; si los dos acertáis el envite, +20 cada uno.',
    '2 jugadores: Barbagrís, un fantasma, juega una tercera mano siempre en segundo lugar (o abre si ganó la anterior) con su carta de arriba, sin servir al palo. No envida ni puntúa. Su tigresa es huida.',
  ],
  scoring: [
    'Recuento de Skull King: envite acertado de 1 o más, 20 por baza; fallado, −10 por cada baza de diferencia. Envite 0 acertado, 10 × cartas repartidas; fallado, −10 × cartas repartidas.',
    'Bonificaciones (solo si aciertas): cada 14 de color capturado 10, el 14 negro 20, cada sirena capturada por un pirata 20, cada pirata capturado por el Skull King 30, el Skull King capturado por una sirena 40.',
    'Recuento del Bribón: puedes ganar 10 × cartas repartidas; exacto todo, fallo por 1 la mitad, por 2 o más nada (las bonificaciones igual). Con balas de cañón: metralla es el bribón normal; bala de cañón da 15 × cartas si aciertas y nada si fallas.',
  ],
};

export const FRIEGAS_RULES: ArcadeRulesSpec = {
  objective: 'Fregar lo menos posible: gana quien tenga menos puntos (cada carta de tu pila de cacharros vale 1).',
  setup: [
    '54 cartas de cacharro (del 1 al 6) y 10 especiales (5 Paso de fregar, 2 Viene el casero, 1 Tenemos visita, 2 Fiesta en casa). Cuántos cacharros hay de cada número no lo dice el reglamento: indícalo según tu caja.',
    'Se reparten 3 cartas a cada uno (5 con 2 jugadores). El resto es el mazo de robo. Se juega a 1 ronda o a 3.',
  ],
  howToPlay: [
    'El centro de la mesa es el fregadero. Empieza la persona más joven y se sigue en sentido horario hasta que nadie tenga cartas.',
    'En tu turno: coloca un cacharro, juega una especial o friega (coge todo el fregadero y ponlo en tu pila). Si no puedes colocar ni jugar una especial, friegas. Puedes fregar cuando quieras.',
    'Al acabar el turno robas hasta tener 3 cartas (si quedan).',
    'Colocar: tocando por un lado al menos una carta (nunca en diagonal). El fregadero no puede pasar de 4×4 y ninguna fila ni columna puede sumar más de 7, contando la línea entera aunque tenga huecos.',
    'Paso de fregar: pasas el turno sin colocar, o te libras de fregar con el casero o la visita. Luego robas otra.',
    'Viene el casero: friegan todos menos tú, por turnos desde tu izquierda, una carta cada uno hasta vaciar el fregadero. Tenemos visita: igual, pero también tú. Después empieza el fregadero la siguiente persona.',
    'Fiesta en casa: la dejas delante; desde entonces hay que colocar 2 cacharros por turno (1 si te queda menos de 2 y no hay mazo). No puede haber dos fiestas. Cuando alguien friega, se acaba.',
    'Quien acaba de fregar empieza el nuevo fregadero.',
  ],
  scoring: [
    'Al acabar la ronda, si quedan cartas en el fregadero se las lleva quien tenga menos en su pila (empate: la suma más baja de sus números).',
    'Gana quien menos puntos tenga. Empate: la suma más baja de su última pila; si sigue el empate, se comparte la victoria.',
  ],
};

export const UNOATTACK_RULES: ArcadeRulesSpec = {
  objective: 'Ser el primero en llegar a 500 puntos. Quien se queda sin cartas suma las cartas que les quedan a los demás.',
  setup: [
    '112 cartas: del 1 al 9 dos veces en cada color, 8 Doble manotazo, 4 Reversa, 8 Salta, 8 Tira un color, 4 comodines multicolor, 4 comodines de ataque, 3 personalizables (antes de empezar decidís cuántas usar) y 1 Cuádruple manotazo.',
    'Reparte quien saque el número más alto. 7 cartas a cada uno; una carta empieza la pila para tirar y el resto va al lanzador. Empieza quien está a la izquierda del repartidor.',
  ],
  howToPlay: [
    'Haz coincidir la carta de la pila por número, color o símbolo, o baja un comodín (se pueden bajar siempre).',
    'Si no tienes carta, dale un manotazo al lanzador: si no sale nada, pasa el turno; si salen cartas, van a tu mano. También puedes pasar aunque tengas carta: das un manotazo y se acaba tu turno.',
    'Reversa: cambia el sentido. Salta: el siguiente pierde el turno. Tira un color: bajas todas las cartas de ese color, con la Tira un color encima. Doble manotazo: el siguiente pulsa 2 veces y pierde el turno. Cuádruple manotazo: el siguiente pulsa 4 veces y pierde el turno; además eliges color.',
    'Comodín de ataque: eliges color y a un jugador, que pulsa 2 veces; luego sigue el siguiente a ti. Comodín personalizable: es un comodín (eliges color); la regla de la casa la aplicáis vosotros.',
    'Cuando te quede una carta, di «UNO». Si te pillan sin decirlo, pulsas 2 veces.',
    '2 jugadores: la Reversa es como Salta; con Salta o Reversa vuelves a jugar; tras un Doble manotazo vuelve tu turno.',
    'El lanzador no siempre dispara. En la app se simula: en Opciones decides con qué probabilidad dispara y cuántas cartas puede sacar como mucho.',
  ],
  scoring: [
    'Números: su valor. Reversa, Salta y Doble manotazo: 20. Tira un color: 30. Cuádruple manotazo: 40. Comodines: 50.',
  ],
};

export const NOMERCY_RULES: ArcadeRulesSpec = {
  objective: 'Ser el primero en quedarte sin cartas, o dejar fuera a todos los demás.',
  setup: [
    '168 cartas (las instrucciones no dicen cuántas hay de cada una: indícalo según tu caja). De 2 a 6 jugadores, 7 cartas cada uno.',
    'El resto es la pila para tomar. Se voltea la primera carta; si es de acción, se voltea la siguiente. Empieza quien está a la izquierda del repartidor.',
  ],
  howToPlay: [
    'Juega una carta que coincida en color, número o símbolo. Si no tienes, roba hasta sacar una que puedas jugar y juégala.',
    'Apilar: ante una carta para tomar (+2, +4, +6, +10) puedes jugar otra de igual o mayor valor; se suma y pasa al siguiente. Quien no pueda, se lleva todas y pierde el turno.',
    'Piedad: con 25 cartas o más quedas fuera; tu mano se aparta hasta que se vuelve a barajar.',
    '7: intercambias tu mano con quien elijas. 0: todos pasan su mano al siguiente en el sentido del juego.',
    'Toma 2 y Toma 4: el siguiente toma y pierde el turno. Salta: el siguiente pierde el turno. Reversa: cambia el sentido (con 2 jugadores vuelves a jugar). Tira un color: bajas todas las de ese color. Salta a todos: vuelves a jugar.',
    'Comodín reversa toma 4: invierte el sentido y el siguiente toma 4 (con 2 jugadores te las llevas tú, salvo que apiles). Comodín toma 6 y toma 10. Comodín ruleta de color: el siguiente elige un color y voltea cartas hasta sacar una de ese color (los comodines no cuentan); se lleva todas y pierde el turno.',
    'Con una carta, di «UNO». Si te pillan sin decirlo, tomas 2.',
  ],
  scoring: [
    'Opcional: el ganador de la mano suma las cartas de los rivales (números su valor, acción de color 20, comodín 50) y 250 por cada jugador eliminado. Gana quien llega a 1000.',
  ],
};

export const LACUENTA_RULES: ArcadeRulesSpec = {
  objective: 'Os vais de tapas de bar en bar y en cada bar alguien paga la cuenta. Cuando a alguien se le acaban los ahorros, gana quien tenga más.',
  setup: [
    '100 cartas: 48 de tapa (vegetal, carne y pescado), 10 de vino y 42 especiales. El reglamento no dice el precio de cada tapa: indícalo según tu caja.',
    'Ahorros: 3 participantes 900 €, 4 → 1.000 €, 5 → 1.100 €, 6 → 1.200 €, 7 → 1.300 €, 8 → 1.400 €. Se reparten 5 cartas. Empieza quien haya pagado una cuenta más recientemente.',
  ],
  howToPlay: [
    'Cada bar es una ronda. En tu turno juegas 1 carta y no robas; luego sigue el de la izquierda.',
    'Cada tipo de tapa tiene una pila que se abre con cualquier precio; las siguientes, del mismo tipo y de igual o mayor precio. Siempre puedes jugar un vino.',
    'Si no puedes jugar, pides la cuenta. También puedes pedirla cuando quieras si ya se han jugado en la ronda tantas cartas como participantes.',
    'Al pedirla, quien quiera juega sus cartas de después de la cuenta. Después quien la pidió suma todo lo jugado y lo paga (si sale negativo, nada).',
    'Si se jugaron menos cartas que participantes, quien pagó descarta toda su mano y no aumenta. Si no, descarta las que quiera y aumenta su mano en 1 (máximo 10 cartas). Todos roban hasta 5 + sus aumentos. Empieza el siguiente bar quien pagó.',
    'Vino: conjuntos de hasta 5 (30, 60, 120, 180 y 240 €). Plato quemado (−20 €): sobre una pila sin mirar el precio; ese tipo queda bloqueado. Premium: junto a una tapa o un plato quemado, dobla su valor. Cambio de sentido: invierte el orden. Toilette: al baño hasta tu próximo turno. Café: con al menos una tapa de cada tipo; el resto de la ronda ya no se piden vinos, tapas, platos quemados, cambios de sentido ni la tarta. Tarta de cumpleaños (40 €): no estás obligado a jugar y no pagas ni pides la cuenta.',
    'Después de la cuenta: A medias (pagas la mitad con quien elijas), A pachas (se divide entre todos menos quien esté en el baño o de cumpleaños), Propina (se suma el precio de la tapa más barata).',
  ],
  scoring: ['Gana quien tenga más ahorros cuando a alguien se le acaban. Si hay empate, se comparte la victoria.'],
};

export const MALTRAGO_RULES: ArcadeRulesSpec = {
  objective: 'Ser el único goblin superviviente: sobrevive a las pociones mortales de la bruja siendo el único goblin vivo.',
  setup: [
    'Cada goblin recibe una poción mortal, tres seguras (barajadas, boca abajo, en fila), una carta de goblin con el lado «goblin vivo» arriba y una ficha de antídoto.',
    'El mazo de acciones, barajado y boca abajo en el centro. Las pociones, goblins y antídotos sobrantes, junto a él. Empieza el jugador con la piel más verde.',
  ],
  howToPlay: [
    'Por turnos y en el sentido de las agujas del reloj: roba la carta de arriba del mazo de acciones y haz lo que dice. Los conjuros se quedan junto a tu carta de goblin.',
    'Beber es elegir al azar una de tus pociones y darle la vuelta (vuelve a su pila). Segura: no pasa nada. Mortal: te conviertes en fantasma, salvo que uses un antídoto (no es obligatorio).',
    'Si te quedas sin pociones, coges una segura y una mortal. Si beben varios, lo hacen de uno en uno, en el orden del turno empezando por quien sacó la carta.',
    'Los fantasmas descartan sus pociones, pero conservan antídotos y conjuros; siguen robando cartas, pero no beben ni cumplen conjuros. Si durante su turno consiguen que otro goblin se convierta en fantasma, resucitan con una mortal y una segura.',
    'Cartas con icono de fantasma: si las saca un fantasma, se la envía a un goblin vivo y es este quien sufre su efecto. «Dos veces»: si con la primera te conviertes en fantasma, no bebes la segunda.',
    'Conjuros: el primer goblin vivo que rompa la condición bebe en el acto. Si por eso se convierte en fantasma, quien lanzó el conjuro resucita (salvo que sea el mismo). En la app, un botón marca quién lo ha roto; el acogedor y la precaución extrema los aplica ella sola.',
    'La BeZtia (opcional): en el mazo o junto a él. Quien la tenga bebe una poción extra cada vez que le toque beber; si se convierte en fantasma, la regala a un goblin vivo.',
  ],
  scoring: ['Gana el último goblin vivo. Si todos acaban convertidos en fantasma, no hay ganador. Si se acaba el mazo (el manual no lo dice), la app baraja los descartes.'],
};

export const MORADA_RULES: ArcadeRulesSpec = {
  objective: 'Conseguir el mayor número de puntos completando los retos de las cartas con las gemas necesarias a lo largo de varias rondas. En la app: mesa digital con las 65 gemas y las 100 cartas, o acompañante para jugar con la caja de verdad.',
  setup: [
    '65 gemas boca arriba extendidas, todas a la vista, con la joya morada en el centro. Se reparten cartas de reto: 5 con 2 y 3 jugadores; 4 con 4, 5 y 6. En fila y boca abajo, sin mirarlas.',
    'Se ponen 5 cartas de maldición/evento (4 con 5 y 6 jugadores): son las rondas de la partida.',
  ],
  howToPlay: [
    'Todos juegan a la vez. El de más edad dice «3, 2, 1, ¡a por las gemas!» y cada uno da la vuelta a su primera carta, empezando por la izquierda.',
    'Para cada reto hay que buscar una gema que lo cumpla, ponerla sobre la carta y dar la vuelta a la siguiente. Solo con una mano.',
    'Si la gema no está disponible, vale una gema redonda; pero si al final resulta que sí estaba, el reto es fallido.',
    'El primero en completar todos sus retos coge la joya morada y la ronda acaba.',
    'Comprobación desde quien cogió la joya y en el sentido de las agujas del reloj: los correctos se guardan (puntos al final) y los incorrectos se descartan. Los no completados van bajo la joya como botín.',
    'Quien coja la joya se lleva el botín si no ha fallado ninguno; si falla, el botín sigue y crece. Si acierta todo y no hay botín (como en la primera ronda), roba 2 cartas de reto de premio.',
    'Quien coge la joya recibe una maldición para la ronda siguiente (solo una a la vez; no se acumulan). Variante con eventos: la cara de evento visible afecta a todos esa ronda.',
    'Mesa digital (adaptación a un solo dispositivo): cada jugador juega su turno con cronómetro y la app guarda el segundo en que coge cada gema. Una gema que otro cogió antes desaparece de la mesa en ese segundo; si dos cogen la misma, se la queda quien la cogió antes. Quien termina antes coge la joya y lo que los demás completaron después cuenta como no completado.',
  ],
  scoring: ['Tras las rondas, gana quien más puntos tenga (los de las esquinas de sus retos). Empate: más cartas de reto; si sigue, se comparte la victoria.'],
};
