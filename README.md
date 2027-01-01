# Game Home · Salón de juegos

Juegos de mesa para jugar en el móvil, el PC o la tele, contra amigos o contra la CPU, sin conexión.

**Se instala como app (PWA).** En Chrome, Edge o Android: **Ajustes › Pantalla › Instalar la app** (o el menú del navegador).
En iPhone/iPad: Safari › Compartir › *Añadir a pantalla de inicio*. Al abrirla una vez con internet se guarda entera
(todos los juegos) y funciona sin conexión. Cuando se publica una versión nueva sale un aviso con **Actualizar**:
no se recarga sola en mitad de una partida. La compilación escribe en `dist/sw.js` la lista de ficheros y una versión
única, así que no hay que tocar nada a mano al publicar.
Cada juego es **editable**: cambias sus cartas, dados, fichas y tapete arrastrando tus propias imágenes.

Web: <https://fsanperdev.github.io/game-home/> (se instala como app desde el navegador).

## Juegos

| Dados | Cartas | Tablero |
| --- | --- | --- |
| Dados de Póker · Generala / Yahtzee · Farkle 5.000 · Martinetti | Flip 7 · Flip 7: With a Vengeance · Skyjo · Siete y Media · Jungo · Trio · Sushi Go! · Skull King · Friegas Tú · UNO Attack! · UNO Show 'Em No Mercy · La Cuenta · Mal Trago · La Morada Maldita (mesa digital con las 65 gemas y las 100 cartas, o acompañante de mesa) · VIRUS! | Monopoly Super Mario Galaxy La Película (con el tablero importado) |

## Editar las piezas de un juego

En el Salón, botón **Piezas** de cada juego (o «Cambiar piezas» al preparar la partida).

- **Biblioteca:** sube varias imágenes de golpe (o suéltalas desde el ordenador).
- **Arrastra** una imagen a cualquier pieza. En el móvil: **toca la imagen y luego la pieza**.
  «Rellenar con mis imágenes» las reparte en orden por un grupo entero.
- **Cartas:** tamaño libre (arrastra la esquina o escribe ancho/alto, con o sin proporción), formatos rápidos
  (póker, bridge, española, tarot, mini, cuadrada), esquinas, borde y color. Reverso y cada cara por separado.
- **La imagen se ajusta sola** al tamaño de la carta: recortar, encajar o estirar, con zoom y encuadre
  (arrastra la imagen en la vista previa).
- **Mazo:** copias de cada carta (Flip 7, Skyjo, Siete y Media) y puntos de cada carta en Siete y Media.
  Flip 7: With a Vengeance (108 cartas), Jungo (72), Trio (36), Sushi Go! (108), Skull King (70 + 4 de expansión) y VIRUS! (68) usan la composición de su reglamento: solo se cambia el aspecto. En Friegas Tú indicas cuántos cacharros hay de cada número (el reglamento no lo dice; tienen que sumar 54).
  Si el mazo queda demasiado pequeño para jugar, se avisa y la partida usa el oficial.
- **Dados:** tamaño, color del cuerpo y de los puntos, e imagen para cada cara.
- **Fichas** de cada jugador (forma, tamaño e imagen) y **tapete** (imagen de fondo y oscurecido).
- **Exportar / Importar** el kit de un juego como fichero `.json`; **Restablecer** vuelve al original.

**La Morada Maldita:** la mesa digital usa las 65 gemas y las 100 cartas de reto catalogadas de la caja (forma, colores, puntos
y lados). Las fotos no están en el repositorio: se importan con el kit `kit-la-morada-maldita.json` en las Piezas del juego; sin
fotos, las gemas se dibujan con su forma y sus colores y las cartas muestran lo que piden. Cada jugador juega su turno con
cronómetro y la app lo junta como si hubierais jugado a la vez. Las cartas de número de lados (y la regla de la gema redonda) se
comprueban solas; el resto de retos los comprobáis entre todos, como en la caja.

Las reglas de cada juego no cambian; sus opciones (puntos objetivo, rondas…) están en **Ajustes** del juego.

**Monopoly Super Mario Galaxy:** las reglas están en la app, pero los nombres, precios y alquileres del tablero, los
valores de los Destellos y el texto de las cartas son del juego: se importan desde un fichero (botón «Importar tablero»)
y se guardan solo en tu dispositivo, nunca en el repositorio.
El aspecto también se puede poner con piezas reales: en **Piezas › Tapete** va una foto cenital y recta del tablero
(cuadrada; las fichas, los dueños y Bowsy se dibujan encima) y en **Piezas › Fichas › Piezas del tablero** las imágenes
de Bowsy y de las monedas de 1 y de 5. Esas fotos tampoco se suben al repositorio: se importan con un kit (`.json`).

## Ajustes de la app

Jugadores · Temas y logo · Pantalla · Nube (sincronizar PC ↔ móvil) · Voz ·
Partidas · Espacio · Registros.

## Privacidad y seguridad

- Todo se guarda **en tu navegador** (IndexedDB). No hay servidor propio.
- **Sin IA:** la app no usa ni pide claves de ningún proveedor de IA. La voz responde con la ficha del juego guardada.
- **Nube opcional:** un Worker de Cloudflare tuyo guarda un bloque cifrado en tu dispositivo (PBKDF2 + AES-256-GCM).
  Solo atiende a la web de Game Home y no hace de proxy. Guía: [docs/WORKER.md](docs/WORKER.md).
- En el repositorio no hay claves ni tokens. CI falla si aparece algo con forma de clave (`sk-ant-`, `sk-`, `AIza`,
  `gsk_`, `nvapi-`) en el código o en la web compilada (`scripts/check-secrets.mjs`).
- Los textos de los reglamentos de las editoriales no se incluyen en el repositorio.

## Desarrollo

```bash
npm ci
npm run dev         # http://localhost:5173
npm test            # pruebas (juegos, puntuación, voz, kit de piezas y Worker)
npm run typecheck
npm run build       # web estática en dist/
```

Publicación: cada `push` a `main` compila y publica en GitHub Pages (`.github/workflows/deploy.yml`).
Pasos para crear el repositorio: [docs/PUBLICAR.md](docs/PUBLICAR.md).

Game Home nace de Fun Party v5.3.2, pero es una app aparte: usa sus propios datos (`gamehome.*`, base de datos
`game-home`), así que las dos pueden convivir en `fsanperdev.github.io` sin mezclarse.
