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

let model: typeof import('./model');
beforeAll(async () => {
  Object.assign(globalThis, { localStorage: new MemStorage(), sessionStorage: new MemStorage(), window: { dispatchEvent() {}, addEventListener() {} } });
  (globalThis as unknown as { Event: unknown }).Event ??= class {};
  model = await import('./model');
});

describe('La Cuenta · mazo de la caja', () => {
  it('48 tapas (2 de cada precio de 10 a 70 y 100 € por tipo) y 100 cartas en total', () => {
    const kit = model.defaultKit('lacuenta');
    const tapas = model.lacuentaTapas(kit);
    expect(Object.values(tapas).reduce((a, b) => a + b, 0)).toBe(48);
    expect(Object.keys(tapas).sort()).toEqual(
      ['veg', 'meat', 'fish'].flatMap((t) => [10, 20, 30, 40, 50, 60, 70, 100].map((p) => `${t}-${p}`)).sort(),
    );
    expect(Object.values(tapas).every((n) => n === 2)).toBe(true);
    expect(model.deckSize('lacuenta', kit)).toBe(100);
    expect(model.deckProblems('lacuenta', kit)).toBeNull();
  });
  it('un kit guardado sin precios (todo a 0) pasa al reparto de la caja', () => {
    const k = model.cleanKit('lacuenta', { cards: { counts: { 'veg-10': 0, 'veg-80': 5 } } });
    expect(model.deckSize('lacuenta', k)).toBe(100);
  });
});
