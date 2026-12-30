/**
 * Game Home — Cloudflare Worker v2.0 (solo bóveda cifrada).
 *
 * Qué hace: guarda y devuelve UN bloque cifrado (AES-256-GCM) con tus datos de Game Home para
 * sincronizar PC ↔ móvil. El cifrado se hace en tu navegador con tu contraseña maestra: este Worker
 * nunca ve tus datos en claro, ni tu contraseña maestra, ni tus claves de IA (no se suben nunca).
 *
 * Qué NO hace (a propósito): no es un proxy. No reenvía peticiones a otras webs ni a proveedores de IA.
 *
 * Configuración en dash.cloudflare.com → Workers → tu Worker → Settings:
 *   - Bindings → KV namespace → nombre de la variable: GAMEHOME_KV
 *   - Variables and Secrets → Secret → SYNC_SECRET  (mínimo 24 caracteres; créalo con tu gestor de contraseñas)
 *   - Variables and Secrets → Text   → ALLOWED_ORIGIN = https://fsanperdev.github.io   (opcional; es el valor por defecto)
 */

const VAULT_PRIMARY_KEY = 'game_home_vault_v1';
const VAULT_BACKUP_KEY = 'game_home_vault_v1_prev';
const DEFAULT_ORIGIN = 'https://fsanperdev.github.io';
const MIN_SECRET = 24;
const MAX_BODY = 24 * 1024 * 1024;
const SERVICE = 'game-home-vault-v2';

// Freno a intentos de adivinar el secreto (por instancia del Worker; sin coste de KV).
const FAILS = new Map();
const MAX_FAILS = 8;
const WINDOW_MS = 10 * 60 * 1000;

function allowedOrigins(env) {
  const raw = env && env.ALLOWED_ORIGIN ? String(env.ALLOWED_ORIGIN) : DEFAULT_ORIGIN;
  return raw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter((s) => s && s !== '*');
}

function corsHeaders(origin) {
  const h = new Headers();
  if (origin) h.set('Access-Control-Allow-Origin', origin);
  h.set('Vary', 'Origin');
  h.set('Access-Control-Allow-Methods', 'GET, PUT, DELETE, OPTIONS');
  h.set('Access-Control-Allow-Headers', 'Content-Type, Accept, X-Sync-Token');
  h.set('Access-Control-Max-Age', '86400');
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('Cache-Control', 'no-store');
  return h;
}

function json(obj, status, cors) {
  const h = new Headers(cors);
  h.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(obj), { status, headers: h });
}

function sameSecret(a, b) {
  const enc = new TextEncoder();
  const x = enc.encode(String(a || ''));
  const y = enc.encode(String(b || ''));
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0 && x.length > 0;
}

function tooManyFails(ip) {
  const now = Date.now();
  const f = FAILS.get(ip);
  if (!f || now - f.first > WINDOW_MS) return false;
  return f.count >= MAX_FAILS;
}

function noteFail(ip) {
  const now = Date.now();
  const f = FAILS.get(ip);
  if (!f || now - f.first > WINDOW_MS) FAILS.set(ip, { first: now, count: 1 });
  else f.count++;
  if (FAILS.size > 5000) FAILS.clear();
}

export default {
  async fetch(request, env) {
    const origin = (request.headers.get('Origin') || '').replace(/\/+$/, '');
    const allowed = allowedOrigins(env);
    const originOk = Boolean(origin) && allowed.includes(origin);
    const cors = corsHeaders(originOk ? origin : '');

    // Solo responde a la app desde su propia web (y nunca como proxy).
    if (!originOk) return json({ ok: false, code: 'ORIGIN', error: 'Origen no permitido.' }, 403, cors);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const url = new URL(request.url);
    const kv = env && env.GAMEHOME_KV ? env.GAMEHOME_KV : null;
    const secret = env && env.SYNC_SECRET ? String(env.SYNC_SECRET).trim() : '';

    if (url.searchParams.get('ping') === '1') {
      return json(
        {
          ok: true,
          service: SERVICE,
          kvBound: Boolean(kv),
          secretConfigured: secret.length >= MIN_SECRET,
          secretTooShort: secret.length > 0 && secret.length < MIN_SECRET,
        },
        200,
        cors,
      );
    }

    if (url.searchParams.get('vault') !== '1') {
      return json({ ok: false, code: 'NOT_FOUND', error: 'Ruta no válida.' }, 404, cors);
    }
    if (!kv) return json({ ok: false, code: 'KV_NOT_BOUND', error: 'Falta vincular el KV con el nombre GAMEHOME_KV.' }, 500, cors);
    if (secret.length < MIN_SECRET) {
      return json({ ok: false, code: 'SECRET_NOT_SET', error: `Falta el secreto SYNC_SECRET (mínimo ${MIN_SECRET} caracteres).` }, 500, cors);
    }

    const ip = request.headers.get('CF-Connecting-IP') || 'desconocida';
    if (tooManyFails(ip)) {
      return json({ ok: false, code: 'RATE_LIMIT', error: 'Demasiados intentos fallidos. Espera 10 minutos.' }, 429, cors);
    }
    if (!sameSecret(request.headers.get('X-Sync-Token'), secret)) {
      noteFail(ip);
      return json({ ok: false, code: 'INVALID_TOKEN', error: 'SYNC_SECRET incorrecto.' }, 401, cors);
    }
    FAILS.delete(ip);

    if (request.method === 'GET') {
      const key = url.searchParams.get('backup') === '1' ? VAULT_BACKUP_KEY : VAULT_PRIMARY_KEY;
      const raw = await kv.get(key);
      if (!raw) return json({ ok: true, empty: true, envelope: null }, 200, cors);
      try {
        return json({ ok: true, empty: false, envelope: JSON.parse(raw) }, 200, cors);
      } catch {
        return json({ ok: false, error: 'El bloque guardado está dañado.' }, 500, cors);
      }
    }

    if (request.method === 'PUT') {
      const len = Number(request.headers.get('Content-Length') || 0);
      if (len > MAX_BODY) return json({ ok: false, error: 'Demasiado grande (máx. 24 MB).' }, 413, cors);
      const text = await request.text();
      if (!text || text.length > MAX_BODY) return json({ ok: false, error: 'Tamaño no válido (máx. 24 MB).' }, 413, cors);
      let env1;
      try {
        env1 = JSON.parse(text);
      } catch {
        return json({ ok: false, error: 'JSON no válido.' }, 400, cors);
      }
      const okShape =
        env1 && env1.alg === 'AES-256-GCM' && typeof env1.ct === 'string' && typeof env1.iv === 'string' && typeof env1.salt === 'string';
      if (!okShape) return json({ ok: false, error: 'Solo se admiten bloques cifrados AES-256-GCM.' }, 400, cors);
      const existing = await kv.get(VAULT_PRIMARY_KEY);
      if (existing) await kv.put(VAULT_BACKUP_KEY, existing);
      const savedAt = new Date().toISOString();
      await kv.put(VAULT_PRIMARY_KEY, JSON.stringify({ ...env1, serverSavedAt: savedAt }));
      return json({ ok: true, savedAt, hadPreviousBackup: Boolean(existing) }, 200, cors);
    }

    if (request.method === 'DELETE') {
      await kv.delete(VAULT_PRIMARY_KEY);
      if (url.searchParams.get('all') === '1') await kv.delete(VAULT_BACKUP_KEY);
      return json({ ok: true, deleted: true }, 200, cors);
    }

    return json({ ok: false, error: 'Método no permitido.' }, 405, cors);
  },
};
