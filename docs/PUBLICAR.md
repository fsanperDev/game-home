# Publicar Game Home en GitHub (repositorio nuevo)

Fun Party no se toca: Game Home va en su propio repositorio y su propia web.

## 1 · Crear el repositorio

1. <https://github.com/new>
2. **Owner:** `fsanperDev` · **Repository name:** `game-home` · **Public** (Pages gratis necesita público).
3. No marques README, .gitignore ni licencia (ya vienen en el zip) → **Create repository**.

## 2 · Subir el código

**Opción A · desde el navegador (sin instalar nada)**

1. Descomprime `game-home.zip` en tu ordenador.
2. En la página del repositorio vacío → enlace **uploading an existing file**.
3. Arrastra **el contenido** de la carpeta `game-home` (no la carpeta en sí). Incluye la carpeta `.github`:
   si tu sistema oculta las carpetas que empiezan por punto, actívalas (Windows: Vista › Elementos ocultos;
   Mac: `Cmd + Shift + .`).
4. **Commit changes**.

**Opción B · con Git**

```bash
cd game-home
git init -b main
git add .
git commit -m "Game Home 1.0.0"
git remote add origin https://github.com/fsanperDev/game-home.git
git push -u origin main
```

## 3 · Activar GitHub Pages

1. Repositorio → **Settings** → **Pages**.
2. **Build and deployment › Source:** **GitHub Actions**.
3. Pestaña **Actions**: verás «Publicar en GitHub Pages». Si no arrancó, entra en él y pulsa **Run workflow**.
4. Cuando acabe en verde (2–3 minutos), la web está en <https://fsanperdev.github.io/game-home/>.

## 4 · Instalarla como app

- **Móvil (Chrome/Android):** menú ⋮ → **Instalar aplicación**.
- **iPhone (Safari):** Compartir → **Añadir a pantalla de inicio**.
- **PC (Chrome/Edge):** icono de instalar en la barra de direcciones.

## 5 · Sincronizar (opcional)

Sigue [WORKER.md](WORKER.md).
