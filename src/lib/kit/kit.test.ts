import { describe, expect, it } from 'vitest';
import { cardSlots, cleanKit, deckPlan, deckProblems, deckSize, defaultKit } from './model';

describe('kit de piezas', () => {
  it('mazos originales con los recuentos oficiales', () => {
    expect(deckSize('skyjo', defaultKit('skyjo'))).toBe(150);
    expect(deckSize('siete_media', defaultKit('siete_media'))).toBe(40);
    const f7 = defaultKit('flip7');
    expect(cardSlots('flip7').filter((s) => s.key.startsWith('num-')).reduce((n, s) => n + (f7.cards.counts[s.key] ?? s.count ?? 1), 0)).toBe(79);
  });

  it('cleanKit fija el tamaño de las cartas, limita el resto y descarta imágenes no válidas', () => {
    const k = cleanKit('skyjo', {
      cards: { shape: { width: 9999, height: 1, radius: -5, border: 50, borderColor: 'x' }, back: { image: 'javascript:alert(1)' }, faces: { 'val-5': { image: 'data:image/png;base64,AAAA', fit: 'contain' } } },
      dice: { size: 5000 },
      library: ['http://inseguro.test/a.png', 'data:image/png;base64,BBBB'],
    });
    // El tamaño de las cartas es fijo (el del juego): las imágenes se adaptan a él.
    expect(k.cards.shape.width).toBe(60);
    expect(k.cards.shape.height).toBe(80);
    expect(k.cards.shape.radius).toBe(0);
    expect(k.cards.shape.border).toBe(8);
    expect(k.cards.back.image ?? null).toBeNull();
    expect(k.cards.faces['val-5'].fit).toBe('contain');
    expect(k.dice.size).toBe(120);
    expect(k.library).toEqual(['data:image/png;base64,BBBB']);
  });

  it('el mazo usa los recuentos y valores del kit si es válido', () => {
    const k = defaultKit('siete_media');
    k.cards.counts['Oros-1'] = 3;
    k.cards.values['Oros-12'] = 2;
    const plan = deckPlan('siete_media', k);
    expect(plan.find((p) => p.key === 'Oros-1')?.count).toBe(3);
    expect(plan.find((p) => p.key === 'Oros-12')?.value).toBe(2);
  });

  it('un mazo demasiado pequeño se avisa y la partida usa el original', () => {
    const k = defaultKit('skyjo');
    for (const s of cardSlots('skyjo')) k.cards.counts[s.key] = 1;
    expect(deckProblems('skyjo', k)).toMatch(/al menos 40/);
    expect(deckPlan('skyjo', k).find((p) => p.key === 'val-0')?.count).toBe(15);
  });
});

describe('piezas del tablero (Monopoly Galaxy)', () => {
  it('guarda Bowsy y las monedas junto a las fichas y descarta claves desconocidas', () => {
    const img = 'data:image/png;base64,AAAA';
    const k = cleanKit('galaxy', { tokens: { seats: { bowsy: { image: img, fit: 'contain' }, 'coin-1': { image: img }, 'coin-5': { image: img }, raro: { image: img } } } });
    expect(k.tokens.seats.bowsy?.image).toBe(img);
    expect(k.tokens.seats['coin-5']?.image).toBe(img);
    expect(k.tokens.seats.raro).toBeUndefined();
  });
  it('otros juegos no aceptan esas piezas', () => {
    const k = cleanKit('flip7', { tokens: { seats: { bowsy: { image: 'data:image/png;base64,AAAA' } } } });
    expect(k.tokens.seats.bowsy).toBeUndefined();
  });
});
