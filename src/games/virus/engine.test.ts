import { describe, expect, it } from 'vitest';
import { apply, buildDeck, contagionPlan, cpuMove, isComplete, isLegal, newGame, status, type VirusCard, type VirusState } from './engine';

let n = 0;
const organ = (color: VirusCard['color']): VirusCard => ({ uid: `o${++n}`, kind: 'organ', color, slot: `organ-${color}` });
const virus = (color: VirusCard['color']): VirusCard => ({ uid: `v${++n}`, kind: 'virus', color, slot: `virus-${color}` });
const med = (color: VirusCard['color']): VirusCard => ({ uid: `m${++n}`, kind: 'medicine', color, slot: `medicine-${color}` });
const treat = (t: VirusCard['treatment']): VirusCard => ({ uid: `t${++n}`, kind: 'treatment', treatment: t, slot: `treat-${t}` });
const slot = (o: VirusCard, ...on: VirusCard[]) => ({ organ: o, on });

function setup(handA: VirusCard[], bodies: VirusState['bodies'] = { A: [], B: [] }, hands: Record<string, VirusCard[]> = {}): VirusState {
  const s = newGame(['A', 'B'], 0, () => 0.5);
  return { ...s, hands: { A: handA, B: hands.B ?? [organ('red'), organ('red'), organ('red')] }, bodies: { A: [], B: [], ...bodies }, log: [] };
}

describe('Mazo de VIRUS!', () => {
  it('68 cartas con la composición del reglamento', () => {
    const d = buildDeck();
    expect(d).toHaveLength(68);
    const c = (f: (x: VirusCard) => boolean) => d.filter(f).length;
    expect(c((x) => x.kind === 'organ')).toBe(21);
    expect(c((x) => x.kind === 'virus')).toBe(17);
    expect(c((x) => x.kind === 'medicine')).toBe(20);
    expect(c((x) => x.kind === 'treatment')).toBe(10);
    expect(c((x) => x.kind === 'medicine' && x.color === 'multi')).toBe(4);
  });
  it('3 cartas a cada jugador', () => {
    const s = newGame(['A', 'B', 'C'], 0);
    expect(Object.values(s.hands).every((h) => h.length === 3)).toBe(true);
    expect(s.deck).toHaveLength(59);
  });
});

describe('Órganos, virus y medicinas', () => {
  it('no puedes tener dos órganos del mismo color', () => {
    const r = organ('red');
    const s = setup([organ('red')], { A: [slot(r)] });
    expect(isLegal(s, { t: 'organ', card: s.hands.A[0].uid })).toBe(false);
  });
  it('infectar, extirpar y destruir vacuna', () => {
    const r = organ('red');
    const v1 = virus('red');
    let s = setup([v1, virus('red'), virus('blue')], { B: [slot(r)] });
    s = apply(s, { t: 'virus', card: v1.uid, target: 'B', organ: r.uid });
    expect(status(s.bodies.B[0])).toBe('infected');
    // Turno de B: descarta; vuelve A.
    s = apply(s, { t: 'discard', cards: [s.hands.B[0].uid] });
    const v2 = s.hands.A.find((c) => c.kind === 'virus' && c.color === 'red')!;
    s = apply(s, { t: 'virus', card: v2.uid, target: 'B', organ: r.uid });
    expect(s.bodies.B).toHaveLength(0);
    const g = organ('green');
    const t = setup([virus('green')], { B: [slot(g, med('green'))] });
    const t2 = apply(t, { t: 'virus', card: t.hands.A[0].uid, target: 'B', organ: g.uid });
    expect(status(t2.bodies.B[0])).toBe('free');
  });
  it('los colores deben coincidir salvo el multicolor', () => {
    const r = organ('red');
    const s = setup([virus('blue'), virus('multi')], { B: [slot(r)] });
    expect(isLegal(s, { t: 'virus', card: s.hands.A[0].uid, target: 'B', organ: r.uid })).toBe(false);
    expect(isLegal(s, { t: 'virus', card: s.hands.A[1].uid, target: 'B', organ: r.uid })).toBe(true);
  });
  it('curar, vacunar e inmunizar; el inmune no se puede tocar', () => {
    const b = organ('blue');
    let s = setup([med('multi')], { A: [slot(b, virus('multi'))] });
    s = apply(s, { t: 'medicine', card: s.hands.A[0].uid, organ: b.uid });
    expect(status(s.bodies.A[0])).toBe('free');
    const y = organ('yellow');
    const m1 = med('yellow');
    const m2 = med('yellow');
    let t = setup([m1, m2], { A: [slot(y)] });
    t = apply(t, { t: 'medicine', card: m1.uid, organ: y.uid });
    t = apply(t, { t: 'discard', cards: [t.hands.B[0].uid] });
    t = apply(t, { t: 'medicine', card: m2.uid, organ: y.uid });
    expect(status(t.bodies.A[0])).toBe('immune');
    const th = setup([treat('thief')], { B: [slot(y, med('yellow'), med('yellow'))] });
    expect(isLegal(th, { t: 'thief', card: th.hands.A[0].uid, from: 'B', organ: y.uid })).toBe(false);
  });
  it('gana con 4 órganos sanos de distinto color (multicolor como comodín)', () => {
    expect(isComplete([slot(organ('red')), slot(organ('green')), slot(organ('blue')), slot(organ('multi'))])).toBe(true);
    expect(isComplete([slot(organ('red')), slot(organ('green')), slot(organ('blue')), slot(organ('yellow'), virus('yellow'))])).toBe(false);
    const s = setup([organ('yellow')], { A: [slot(organ('red')), slot(organ('green')), slot(organ('blue'), med('blue'))] });
    expect(apply(s, { t: 'organ', card: s.hands.A[0].uid }).winner).toBe('A');
  });
});

describe('Tratamientos', () => {
  it('Ladrón de órganos y Transplante respetan los colores', () => {
    const r = organ('red');
    const g = organ('green');
    const s = setup([treat('thief'), treat('transplant')], { A: [slot(organ('red'))], B: [slot(r), slot(g, virus('green'))] });
    expect(isLegal(s, { t: 'thief', card: s.hands.A[0].uid, from: 'B', organ: r.uid })).toBe(false);
    const s2 = apply(s, { t: 'thief', card: s.hands.A[0].uid, from: 'B', organ: g.uid });
    expect(s2.bodies.A.map((o) => o.organ.color)).toEqual(['red', 'green']);
    expect(status(s2.bodies.A[1])).toBe('infected');
  });
  it('Contagio pasa virus solo a órganos libres', () => {
    const s = setup([treat('contagion')], {
      A: [slot(organ('red'), virus('red')), slot(organ('blue'), virus('multi'))],
      B: [slot(organ('red')), slot(organ('green'), med('green'))],
    });
    expect(contagionPlan(s, 'A')).toHaveLength(1);
    const s2 = apply(s, { t: 'contagion', card: s.hands.A[0].uid });
    expect(s2.bodies.A.filter((o) => status(o) === 'infected')).toHaveLength(1);
    expect(status(s2.bodies.B[0])).toBe('infected');
    expect(status(s2.bodies.B[1])).toBe('vaccinated');
  });
  it('Contagio elegido a mano: el jugador decide a dónde va cada virus, pero tiene que pasar todos los que pueda', () => {
    const r1 = organ('red');
    const r2 = organ('red');
    const mine = organ('red');
    const s = setup([treat('contagion')], {
      A: [slot(mine, virus('red'))],
      B: [slot(r1)],
      C: [slot(r2)],
    });
    const card = s.hands.A[0].uid;
    expect(isLegal(s, { t: 'contagion', card, plan: [] })).toBe(false);
    expect(isLegal(s, { t: 'contagion', card, plan: [{ from: mine.uid, to: { pid: 'A', organ: mine.uid } }] })).toBe(false);
    const s2 = apply(s, { t: 'contagion', card, plan: [{ from: mine.uid, to: { pid: 'C', organ: r2.uid } }] });
    expect(status(s2.bodies.C[0])).toBe('infected');
    expect(status(s2.bodies.B[0])).toBe('free');
  });
  it('Descartar varias cartas de la mano a la vez', () => {
    const s = setup([organ('red'), organ('blue'), organ('green')]);
    const s2 = apply(s, { t: 'discard', cards: s.hands.A.map((c) => c.uid) });
    expect(s2.discard.length).toBeGreaterThanOrEqual(3);
    expect(s2.hands.A).toHaveLength(3);
  });
  it('Guante de látex: los demás descartan y pierden el turno', () => {
    const s = setup([treat('glove'), organ('red'), organ('blue')]);
    const s2 = apply(s, { t: 'glove', card: s.hands.A[0].uid });
    expect(s2.turn).toBe(0); // B solo roba y pierde el turno
    expect(s2.hands.B).toHaveLength(3);
  });
  it('Error médico cambia los cuerpos, incluidos los inmunes', () => {
    const y = organ('yellow');
    const s = setup([treat('error')], { A: [], B: [slot(y, med('yellow'), med('yellow'))] });
    const s2 = apply(s, { t: 'error', card: s.hands.A[0].uid, target: 'B' });
    expect(s2.bodies.A[0].organ.uid).toBe(y.uid);
    expect(s2.bodies.B).toHaveLength(0);
  });
});

describe('CPU', () => {
  it('juega partidas completas sin atascarse ni perder cartas', () => {
    for (let g = 0; g < 80; g++) {
      const players = ['A', 'B', 'C', 'D', 'E', 'F'].slice(0, 2 + (g % 5));
      let s = newGame(players, 0);
      let steps = 0;
      while (!s.winner && steps++ < 3000) {
        const prev = s;
        s = cpuMove(s);
        if (s === prev) throw new Error('atascado');
      }
      const total = s.deck.length + s.discard.length + Object.values(s.hands).flat().length + Object.values(s.bodies).flat().reduce((a, o) => a + 1 + o.on.length, 0);
      expect(total).toBe(68);
    }
  });
});
