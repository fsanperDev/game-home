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
beforeAll(async () => {
  Object.assign(globalThis, { localStorage: new MemStorage(), sessionStorage: new MemStorage(), window: { dispatchEvent() {}, addEventListener() {} } });
  (globalThis as unknown as { Event: unknown }).Event ??= class {};
  store = await import('./arcadeStore');
});

describe('Varias partidas empezadas por juego', () => {
  it('cada partida nueva se guarda aparte y se puede seguir cualquiera', () => {
    store.startNewArcadeSlot('flip7');
    store.saveArcadeSession('flip7', 'Ronda 2', 'Ana, CPU', { n: 1 });
    const a = store.loadArcadeSession<{ n: number }>('flip7')!.summary.slot;
    store.startNewArcadeSlot('flip7');
    store.saveArcadeSession('flip7', 'Ronda 5', 'Luis, CPU', { n: 2 });
    store.startNewArcadeSlot('poker_dice');
    store.saveArcadeSession('poker_dice', 'Turno 1', 'Ana', { n: 3 });
    const all = store.listAllActiveArcadeSessions();
    expect(all.filter((s) => s.gameId === 'flip7')).toHaveLength(2);
    expect(all).toHaveLength(3);
    store.selectArcadeSlot('flip7', a);
    expect(store.loadArcadeSession<{ n: number }>('flip7')!.state.n).toBe(1);
  });

  it('borrar una partida no toca las demás', () => {
    const flip = store.listAllActiveArcadeSessions().filter((s) => s.gameId === 'flip7');
    store.clearArcadeSession('flip7', flip[0].slot);
    const left = store.listAllActiveArcadeSessions().filter((s) => s.gameId === 'flip7');
    expect(left).toHaveLength(1);
    expect(left[0].slot).toBe(flip[1].slot);
  });

  it('sin partida elegida no se carga ninguna (se elige o se empieza otra)', () => {
    store.selectArcadeSlot('poker_dice', null);
    expect(store.loadArcadeSession('poker_dice')).toBeNull();
  });

  it('la partida guardada con el formato antiguo aparece como una más', () => {
    localStorage.setItem('gamehome.arcade.session.v1.jungo', JSON.stringify({ summary: { gameId: 'jungo', savedAt: new Date().toISOString(), label: 'x', playersText: 'y' }, state: { ok: true } }));
    const j = store.listAllActiveArcadeSessions().filter((s) => s.gameId === 'jungo');
    expect(j).toHaveLength(1);
    expect(j[0].slot).toBe('antigua');
  });

  it('«Seguir» desde el Salón continúa esa partida una sola vez', () => {
    const [p] = store.listAllActiveArcadeSessions().filter((s) => s.gameId === 'poker_dice');
    store.selectArcadeSlot('poker_dice', p.slot, { resume: true });
    expect(store.takeArcadeAutoResume('poker_dice')).toBe(true);
    expect(store.takeArcadeAutoResume('poker_dice')).toBe(false);
  });
});
