import { describe, expect, it } from 'vitest';
import { ACTIONS, breakConjuro, choose, cpuStep, draw, living, newGame, pickPotion, prompt, useAntidote, vote, type MTState } from './engine';

const seq = (seed = 7) => {
  let i = seed;
  return () => ((i = (i * 9301 + 49297) % 233280), i / 233280);
};

/** Pone la carta `key` arriba del mazo. */
const top = (s: MTState, key: string): MTState => {
  const i = s.deck.findIndex((c) => c.key === key);
  const deck = [...s.deck];
  const [c] = deck.splice(i, 1);
  return { ...s, deck: [c, ...deck] };
};

describe('Mal Trago', () => {
  it('51 cartas de acción contadas en la caja; reparto del manual', () => {
    expect(ACTIONS.reduce((a, c) => a + c.count, 0)).toBe(51);
    const s = newGame(['a', 'b', 'c'], {}, seq());
    for (const p of s.order) {
      expect(s.g[p].potions.filter((x) => x === 'm')).toHaveLength(1);
      expect(s.g[p].potions.filter((x) => x === 's')).toHaveLength(3);
      expect(s.g[p].antidotes).toBe(1);
    }
    expect(s.mortal).toBe(10);
    expect(s.safe).toBe(21);
    expect(s.antidotes).toBe(7);
  });

  it('beber una mortal sin antídoto te convierte en fantasma y descartas tus pociones', () => {
    let s = top(newGame(['a', 'b', 'c'], {}, seq()), 'bebes');
    s = { ...s, g: { ...s.g, a: { ...s.g.a, antidotes: 0, potions: ['m', 's'] } } };
    s = draw(s);
    expect(prompt(s)).toMatchObject({ kind: 'pick', pid: 'a' });
    s = pickPotion(s, 0);
    expect(s.g.a.alive).toBe(false);
    expect(s.g.a.potions).toHaveLength(0);
    expect(s.turn).toBe(1);
  });

  it('el antídoto es opcional; usarlo te salva', () => {
    let s = top(newGame(['a', 'b'], {}, seq()), 'bebes');
    s = { ...s, g: { ...s.g, a: { ...s.g.a, potions: ['m', 's'] } } };
    s = pickPotion(draw(s), 0);
    expect(prompt(s).kind).toBe('antidote');
    s = useAntidote(s, true);
    expect(s.g.a.alive).toBe(true);
    expect(s.g.a.antidotes).toBe(0);
    expect(s.antidotes).toBe(9);
  });

  it('sin pociones se coge una segura y una mortal', () => {
    let s = top(newGame(['a', 'b'], {}, seq()), 'bebes');
    s = { ...s, g: { ...s.g, a: { ...s.g.a, potions: ['s'] } } };
    s = pickPotion(draw(s), 0);
    expect([...s.g.a.potions].sort()).toEqual(['m', 's']);
  });

  it('un fantasma que consigue que otro sea fantasma en su turno resucita', () => {
    let s = newGame(['a', 'b', 'c'], {}, seq());
    s = { ...s, g: { ...s.g, a: { ...s.g.a, alive: false, potions: [] }, b: { ...s.g.b, antidotes: 0, potions: ['m'] } } };
    s = draw(top(s, 'elijas'));
    expect(prompt(s)).toMatchObject({ kind: 'choose', pid: 'a' });
    s = choose(s, ['b']);
    s = pickPotion(s, 0);
    expect(s.g.b.alive).toBe(false);
    expect(s.g.a.alive).toBe(true);
    expect(s.g.a.potions).toHaveLength(2);
    expect(s.phase).toBe('draw');
  });

  it('carta con icono de fantasma: el fantasma se la envía a un goblin vivo', () => {
    let s = newGame(['a', 'b', 'c'], {}, seq());
    s = { ...s, g: { ...s.g, a: { ...s.g.a, alive: false, potions: [] } } };
    s = draw(top(s, 'bebes'));
    expect(prompt(s)).toMatchObject({ kind: 'choose', purpose: 'ghostSend' });
    s = choose(s, ['c']);
    expect(prompt(s)).toMatchObject({ kind: 'pick', pid: 'c' });
  });

  it('dos veces: si con la primera se convierte en fantasma, no bebe la segunda', () => {
    let s = newGame(['a', 'b', 'c'], {}, seq());
    s = { ...s, g: { ...s.g, a: { ...s.g.a, antidotes: 0, potions: ['m', 's', 's'] } } };
    s = pickPotion(draw(top(s, 'bebes2')), 0);
    expect(s.g.a.alive).toBe(false);
    expect(s.queue).toHaveLength(0);
  });

  it('la mayoría decide; empate lo decide quien sacó la carta', () => {
    let s = draw(top(newGame(['a', 'b', 'c'], {}, seq()), 'mayoria'));
    expect(prompt(s).kind).toBe('vote');
    const t = vote(s, { a: 'b', b: 'c', c: 'a' });
    expect(prompt(t)).toMatchObject({ kind: 'choose', purpose: 'tie', pid: 'a' });
    s = vote(s, { a: 'b', b: 'c', c: 'b' });
    expect(prompt(s)).toMatchObject({ kind: 'pick', pid: 'b' });
  });

  it('conjuro roto: bebe en el acto; si se vuelve fantasma, resucita quien lo lanzó', () => {
    let s = newGame(['a', 'b', 'c'], {}, seq());
    s = draw(top(s, 'c-gracioso'));
    expect(s.g.a.conjuros).toHaveLength(1);
    s = { ...s, g: { ...s.g, a: { ...s.g.a, alive: false, potions: [] }, c: { ...s.g.c, antidotes: 0, potions: ['m'] } } };
    s = breakConjuro(s, 'a', s.g.a.conjuros[0].uid, 'c');
    s = pickPotion(s, 0);
    expect(s.g.c.alive).toBe(false);
    expect(s.g.a.alive).toBe(true);
    expect(s.g.a.conjuros).toHaveLength(0);
  });

  it('beben los goblins con / sin un atributo de su carta', () => {
    let s = newGame(['a', 'b', 'c', 'd'], {}, seq());
    s = { ...s, g: { ...s.g, a: { ...s.g.a, goblin: 'wifly' }, b: { ...s.g.b, goblin: 'toctoc' }, c: { ...s.g.c, goblin: 'rambo' }, d: { ...s.g.d, goblin: 'bucket' } } };
    s = draw(top(s, 'con-gorro'));
    expect(s.queue.map((t) => (t.t === 'drink' ? t.pid : ''))).toEqual(['a', 'c']);
  });

  it('partidas completas entre CPU terminan con un ganador o sin ninguno', () => {
    for (let k = 0; k < 40; k++) {
      const rnd = seq(k + 1);
      let s = newGame(['a', 'b', 'c', 'd', 'e'].slice(0, 2 + (k % 4)), { beztia: (['off', 'deck', 'side'] as const)[k % 3] }, rnd);
      let n = 0;
      while (s.phase !== 'over' && n < 5000) {
        s = cpuStep(s, {}, rnd);
        n++;
      }
      expect(s.phase).toBe('over');
      expect(living(s).length).toBeLessThanOrEqual(1);
      const pots = s.order.reduce((a, p) => a + s.g[p].potions.filter((x) => x === 'm').length, 0);
      expect(pots + s.mortal).toBe(13);
    }
  });
});
