import { beforeAll, describe, expect, it } from 'vitest';

class MemStorage {
  private m = new Map<string, string>();
  get length() {
    return this.m.size;
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.m.has(k) ? this.m.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, String(v));
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

let store: typeof import('./arcadeStore');
let apiMod: typeof import('./api');
const db = new Map<string, string>();
let release: (() => void) | null = null;

beforeAll(async () => {
  Object.assign(globalThis, { localStorage: new MemStorage(), sessionStorage: new MemStorage(), window: { dispatchEvent() {}, addEventListener() {} } });
  (globalThis as unknown as { Event: unknown }).Event ??= class {};
  apiMod = await import('./api');
  store = await import('./arcadeStore');
  apiMod.setApi({
    ...apiMod.api,
    settings: {
      get: async (k: string) => db.get(k) ?? null,
      // La escritura en la base de datos tarda: no termina hasta que el test la suelta.
      set: (k: string, v: string | null) =>
        new Promise<void>((res) => {
          release = () => {
            if (v === null) db.delete(k);
            else db.set(k, v);
            res();
          };
        }),
    },
  } as typeof apiMod.api);
});

describe('Portadas al volver al Salón', () => {
  it('una portada recién puesta no se pierde si la base de datos aún tiene la copia vieja', async () => {
    db.set('gamehome.arcade.covers.v1', JSON.stringify({ trio: 'data:image/png;base64,VIEJA' }));
    await store.hydrateArcadeCoversFromDb();
    expect(store.loadArcadeCustomCovers().trio).toContain('VIEJA');
    const saving = store.saveArcadeCustomCover('trio', 'data:image/png;base64,NUEVA');
    // Se vuelve al Salón (o termina una sincronización) antes de que acabe de guardarse.
    await store.hydrateArcadeCoversFromDb();
    expect(store.loadArcadeCustomCovers().trio).toContain('NUEVA');
    release?.();
    await saving;
    await store.hydrateArcadeCoversFromDb();
    expect(store.loadArcadeCustomCovers().trio).toContain('NUEVA');
  });
});
