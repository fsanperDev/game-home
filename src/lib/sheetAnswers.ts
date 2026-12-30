/**
 * Respuestas de voz a partir de la ficha del juego guardada en el dispositivo (sin IA).
 */
import type { Game } from './types';

export function buildLocalSimpleSummaryFallback(game: Game): string {
  const parts: string[] = [];
  if (game.objective) parts.push(`En ${game.name}, el objetivo es: ${game.objective.replace(/\.$/, '')}.`);
  else if (game.description) parts.push(`${game.name}: ${game.description.replace(/\.$/, '')}.`);
  if (game.setup?.[0]) parts.push(`Para empezar: ${game.setup[0].replace(/\.$/, '')}.`);
  if (game.rules?.length) {
    parts.push(game.rules.slice(0, 3).map((r) => r.replace(/\.$/, '')).join('. ') + '.');
  }
  return parts.join(' ') || `Aún no hay reglas guardadas en la ficha de ${game.name}.`;
}

export function buildLocalCardsDealtAnswer(game: Game): string {
  const rangeTxt =
    game.min_players === game.max_players
      ? `para ${game.min_players} jugadores`
      : `de ${game.min_players} a ${game.max_players} jugadores`;

  if (game.mode === 'dice_matrix') {
    return `${game.name} es un juego ${rangeTxt} y no usa cartas: se juega con 5 dados de póker y un cubilete.`;
  }

  const dealLines = [...(game.setup ?? []), ...(game.rules ?? [])].filter((line) =>
    /\b(reparte(?:n|s)?|repartir|coge(?:n)?|recibe(?:n)?|cartas?|fichas?|mano|boca abajo|boca arriba)\b/i.test(line),
  );

  if (dealLines.length > 0) {
    const cleanDeal = dealLines
      .slice(0, 2)
      .map((s) => s.trim().replace(/\.$/, ''))
      .join('. ');
    return `${game.name} es un juego ${rangeTxt}. ${cleanDeal}.`;
  }

  return `${game.name} es para ${rangeTxt}.${game.setup?.[0] ? ` ${game.setup[0]}` : ''}`;
}
