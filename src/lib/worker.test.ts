import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS del Worker sin tipos
import worker from '../../scripts/cloudflare-worker-gamehome.js';

const ORIGIN = 'https://fsanperdev.github.io';
const SECRET = 'a'.repeat(30);
const kvMap = new Map<string, string>();
const kv = { get: async (k: string) => kvMap.get(k) ?? null, put: async (k: string, v: string) => void kvMap.set(k, v), delete: async (k: string) => void kvMap.delete(k) };
const env = { GAMEHOME_KV: kv, SYNC_SECRET: SECRET };
const call = (path: string, init: RequestInit & { origin?: string | null } = {}, e: object = env) => {
  const headers = new Headers(init.headers);
  if (init.origin !== null) headers.set('Origin', init.origin ?? ORIGIN);
  headers.set('CF-Connecting-IP', (init as { ip?: string }).ip ?? '1.1.1.1');
  return worker.fetch(new Request('https://w.test/' + path, { ...init, headers }), e) as Promise<Response>;
};
const envelope = JSON.stringify({ alg: 'AES-256-GCM', ct: 'x', iv: 'y', salt: 'z' });

describe('Worker de Game Home', () => {
  it('rechaza otros orígenes y peticiones sin origen', async () => {
    expect((await call('?ping=1', { origin: 'https://malo.test' })).status).toBe(403);
    expect((await call('?ping=1', { origin: null })).status).toBe(403);
    expect((await call('?ping=1')).status).toBe(200);
  });

  it('no hace de proxy', async () => {
    const r = await call('?url=' + encodeURIComponent('https://example.com'));
    expect(r.status).toBe(404);
  });

  it('exige un secreto largo y correcto', async () => {
    const short = await (await call('?ping=1', {}, { GAMEHOME_KV: kv, SYNC_SECRET: 'corto' })).json();
    expect(short.secretTooShort).toBe(true);
    expect((await call('?vault=1', { headers: { 'X-Sync-Token': 'mal' } })).status).toBe(401);
    expect((await call('?vault=1', { headers: { 'X-Sync-Token': SECRET } })).status).toBe(200);
  });

  it('guarda solo bloques cifrados y conserva el anterior', async () => {
    const bad = await call('?vault=1', { method: 'PUT', body: '{"hola":1}', headers: { 'X-Sync-Token': SECRET } });
    expect(bad.status).toBe(400);
    for (let i = 0; i < 2; i++) {
      const ok = await call('?vault=1', { method: 'PUT', body: envelope, headers: { 'X-Sync-Token': SECRET } });
      expect(ok.status).toBe(200);
    }
    const prev = await (await call('?vault=1&backup=1', { headers: { 'X-Sync-Token': SECRET } })).json();
    expect(prev.envelope.alg).toBe('AES-256-GCM');
  });

  it('frena los intentos repetidos de adivinar el secreto', async () => {
    let last = 0;
    for (let i = 0; i < 10; i++) last = (await call('?vault=1', { headers: { 'X-Sync-Token': 'x' + i }, ip: '9.9.9.9' } as RequestInit)).status;
    expect(last).toBe(429);
  });
});
