# Configurar el Worker de Cloudflare (sincronizar PC ↔ móvil)

El Worker es opcional: sin él, Game Home funciona igual pero cada dispositivo guarda sus propios datos.
Con él, tus jugadores, partidas, ajustes y **piezas personalizadas** viajan cifrados entre dispositivos.

**Qué guarda el Worker:** un único bloque cifrado en tu navegador (AES-256-GCM con tu contraseña maestra)
y la copia anterior. Cloudflare no puede leerlo.
**Qué no hace nunca:** no ve tu contraseña maestra, no recibe tus claves de IA y no hace de proxy hacia otras webs.

Tiempo: unos 10 minutos. El plan gratuito de Cloudflare es suficiente.

---

## Paso 0 · Prepara el secreto (SYNC_SECRET)

Es la contraseña entre Game Home y tu Worker. Debe tener **al menos 24 caracteres** y no ser una palabra ni una frase.

1. Créala con el generador de contraseñas de tu gestor (Bitwarden, 1Password, el de Google o el llavero de Apple):
   longitud 32 o más, letras y números (sin símbolos, para que no dé problemas al copiarla).
2. Guárdala en tu gestor con el nombre «Game Home · SYNC_SECRET»: la necesitarás en Cloudflare y en cada dispositivo.

## Paso 1 · Crea la cuenta y el Worker

1. Entra en <https://dash.cloudflare.com> (crea una cuenta gratis si no tienes).
2. Menú izquierdo → **Compute (Workers)** → **Workers & Pages** → **Create**.
3. Elige **Start with Hello World!** (o «Create Worker»), ponle de nombre `game-home-sync` y pulsa **Deploy**.
4. Pulsa **Edit code**. Borra todo el código de ejemplo.
5. En Game Home → **Ajustes › Nube** → **Copiar código** (al final de la página). Pégalo en el editor de Cloudflare.
   (Es el mismo fichero que `scripts/cloudflare-worker-gamehome.js` del repositorio.)
6. Pulsa **Deploy**. Copia la dirección del Worker, del tipo `https://game-home-sync.TU-USUARIO.workers.dev`.

## Paso 2 · Crea el almacén KV

1. Menú izquierdo → **Storage & Databases** → **Workers KV** → **Create instance** (o «Create namespace»).
2. Nombre: `game-home-vault` → **Create**.

## Paso 3 · Conecta el KV al Worker

1. Vuelve a **Workers & Pages** → `game-home-sync` → pestaña **Settings** → **Bindings** → **Add binding**.
2. Elige **KV namespace**.
3. **Variable name:** `GAMEHOME_KV` (exactamente así, en mayúsculas).
4. **KV namespace:** `game-home-vault` → **Add binding** / **Deploy**.

## Paso 4 · Añade el secreto

1. En el mismo Worker → **Settings** → **Variables and Secrets** → **Add**.
2. **Type:** `Secret` · **Variable name:** `SYNC_SECRET` · **Value:** el secreto del paso 0.
3. **Deploy**.

## Paso 5 (opcional) · Origen permitido

El Worker solo atiende a `https://fsanperdev.github.io` (donde se publica Game Home). Si usas otra dirección
(por ejemplo un dominio propio), añade en **Variables and Secrets** una variable **Text** `ALLOWED_ORIGIN`
con esa dirección exacta, sin barra final. Puedes poner varias separadas por comas.

## Paso 6 · Conecta Game Home

1. Game Home → **Ajustes › Nube**.
2. **URL del Worker:** la del paso 1.
3. **Cerradura 1:** el secreto del paso 0.
4. **Cerradura 2 · Contraseña maestra:** invéntate una de al menos 8 caracteres. **No se guarda en Cloudflare**:
   si la olvidas, el bloque cifrado no se puede recuperar.
5. **Guardar credenciales** → **Diagnosticar**. Debe salir «✅ Conexión y Cerradura 1 verificadas».
6. **Sincronizar ahora**.

## Paso 7 · El otro dispositivo

En el móvil (o el otro PC) abre Game Home → **Ajustes › Nube**, pon **la misma URL, el mismo secreto y la misma
contraseña maestra** → **Guardar credenciales** → **Sincronizar ahora**.

---

## Si algo falla

| Mensaje en Diagnosticar | Qué hacer |
| --- | --- |
| No se pudo conectar con la URL del Worker | Revisa la URL (debe empezar por `https://` y acabar en `.workers.dev`). |
| El Worker rechaza esta web | Falta o está mal `ALLOWED_ORIGIN` (paso 5). |
| No tiene el código de Game Home | Vuelve a pegar el código (paso 1.5) y pulsa **Deploy**. |
| Falta vincular el KV | El binding debe llamarse exactamente `GAMEHOME_KV` (paso 3). |
| SYNC_SECRET demasiado corto / falta | Paso 4, al menos 24 caracteres. |
| SYNC_SECRET incorrecto | El de la app y el de Cloudflare no coinciden (sin espacios). |
| Demasiados intentos fallidos | Espera 10 minutos y revisa el secreto. |

**Límites del plan gratuito de Workers KV** (consúltalos en la documentación de Cloudflare, pueden cambiar):
alrededor de 1.000 escrituras al día y 25 MB por valor. Cada sincronización hace 2 escrituras, así que
no actives la sincronización automática si sincronizas cientos de veces al día. Las imágenes de las piezas
se guardan reducidas (900 px) para que el bloque no crezca demasiado.

**Cambiar el secreto:** crea otro con tu gestor de contraseñas, cámbialo en Cloudflare (paso 4) y en todos tus dispositivos.

**Borrar la nube:** en Cloudflare → Workers KV → `game-home-vault` → borra las claves `game_home_vault_v1` y
`game_home_vault_v1_prev`, o elimina el KV entero.
