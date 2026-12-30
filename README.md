# Game Home · Salón de juegos

Juegos de mesa para jugar en el móvil, el PC o la tele, contra amigos o contra la CPU, sin conexión.
Cada juego es **editable**: cambias sus cartas, dados, fichas y tapete arrastrando tus propias imágenes.

Web: <https://fsanperdev.github.io/game-home/> (se instala como app desde el navegador).

## Juegos

| Dados | Cartas | Tablero |
| --- | --- | --- |
| Dados de Póker · Generala / Yahtzee · Farkle 5.000 · Martinetti | Flip 7 · Flip 7: With a Vengeance · Skyjo · Siete y Media · Jungo · VIRUS! | Monopoly Super Mario Galaxy La Película (con el tablero importado) |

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
  Flip 7: With a Vengeance (108 cartas), Jungo (72) y VIRUS! (68) usan la composición de su reglamento: solo se cambia el aspecto.
  Si el mazo queda demasiado pequeño para jugar, se avisa y la partida usa el oficial.
- **Dados:** tamaño, color del cuerpo y de los puntos, e imagen para cada cara.
- **Fichas** de cada jugador (forma, tamaño e imagen) y **tapete** (imagen de fondo y oscurecido).
- **Exportar / Importar** el kit de un juego como fichero `.json`; **Restablecer** vuelve al original.

Las reglas de cada juego no cambian; sus opciones (puntos objetivo, rondas…) están en **Ajustes** del juego.

**Monopoly Super Mario Galaxy:** las reglas están en la app, pero los nombres, precios y alquileres del tablero, los
valores de los Destellos y el texto de las cartas son del juego: se importan desde un fichero (botón «Importar tablero»)
y se guardan solo en tu dispositivo, nunca en el repositorio.
El aspecto también se puede poner con piezas reales: en **Piezas › Tapete** va una foto cenital y recta del tablero
(cuadrada; las fichas, los dueños y Bowsy se dibujan encima) y en **Piezas › Fichas › Piezas del tablero** las imágenes
de Bowsy y de las monedas de 1 y de 5. Esas fotos tampoco se suben al repositorio: se importan con un kit (`.json`).

## Ajustes de la app

Jugadores · Temas y logo · Pantalla · IA (respuestas sobre reglas) · Nube (sincronizar PC ↔ móvil) · Voz ·
Partidas · Espacio · Registros.

## Privacidad y seguridad

- Todo se guarda **en tu navegador** (IndexedDB). No hay servidor propio.
- **Claves de IA:** solo en tu navegador y solo se envían al proveedor elegido (Gemini, Groq, Claude u OpenAI).
  No se suben a la nube ni pasan por el Worker. NVIDIA NIM no está disponible porque no admite llamadas
  directas desde el navegador.
- **Nube opcional:** un Worker de Cloudflare tuyo guarda un bloque cifrado en tu dispositivo (PBKDF2 + AES-256-GCM).
  Solo atiende a la web de Game Home y no hace de proxy. Guía: [docs/WORKER.md](docs/WORKER.md).
- En el repositorio no hay claves ni tokens. CI falla si aparece algo con forma de clave (`sk-ant-`, `sk-`, `AIza`,
  `gsk_`, `nvapi-`) en el código o en la web compilada (`scripts/check-secrets.mjs`).
- Los textos de los reglamentos de las editoriales no se incluyen en el repositorio.

## Desarrollo

```bash
npm ci
npm run dev         # http://localhost:5173
npm test            # pruebas (puntuación, voz, IA, kit de piezas y Worker)
npm run typecheck
npm run build       # web estática en dist/
```

Publicación: cada `push` a `main` compila y publica en GitHub Pages (`.github/workflows/deploy.yml`).
Pasos para crear el repositorio: [docs/PUBLICAR.md](docs/PUBLICAR.md).

Game Home nace de Fun Party v5.3.2, pero es una app aparte: usa sus propios datos (`gamehome.*`, base de datos
`game-home`), así que las dos pueden convivir en `fsanperdev.github.io` sin mezclarse.
