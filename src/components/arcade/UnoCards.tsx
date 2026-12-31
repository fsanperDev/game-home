import { cn } from '../../lib/utils';
import type { ArcadeGameId } from '../../lib/arcadeStore';
import { KitCard } from '../kit/Pieces';

export const UNO_HEX: Record<string, string> = { red: '#dc2626', yellow: '#eab308', green: '#16a34a', blue: '#2563eb' };
export const UNO_COLOR_NAME: Record<string, string> = { red: 'Rojo', yellow: 'Amarillo', green: 'Verde', blue: 'Azul' };

/** Diseño original de una carta tipo UNO: óvalo central con el símbolo y esquinas. */
export function UnoFace({ color, symbol, small }: { color?: string; symbol: string; small?: string }) {
  const bg = color ? UNO_HEX[color] : '#111827';
  return (
    <div className="relative flex h-full w-full items-center justify-center p-1" style={{ background: bg }}>
      <span className="absolute top-0.5 left-1 font-mono text-[8px] leading-none font-black text-white">{small ?? symbol}</span>
      <span className="absolute right-1 bottom-0.5 rotate-180 font-mono text-[8px] leading-none font-black text-white">{small ?? symbol}</span>
      <span
        className="flex h-[70%] w-[80%] -rotate-12 items-center justify-center rounded-[50%] bg-white font-black shadow-inner"
        style={{ color: color ? bg : '#111827', background: color ? '#fff' : 'conic-gradient(#dc2626 0 25%, #eab308 0 50%, #16a34a 0 75%, #2563eb 0)' }}
      >
        <span className={cn('rotate-12 text-center leading-none', symbol.length > 2 ? 'text-[10px]' : 'text-lg', !color && 'rounded bg-black/70 px-0.5 text-white')}>{symbol}</span>
      </span>
    </div>
  );
}

export function UnoCardView({
  gameId,
  slot,
  color,
  symbol,
  small,
  label,
  scale = 1,
  onClick,
  disabled,
  faceDown,
  highlight,
}: {
  gameId: ArcadeGameId;
  slot: string;
  color?: string;
  symbol: string;
  small?: string;
  label: string;
  scale?: number;
  onClick?: () => void;
  disabled?: boolean;
  faceDown?: boolean;
  highlight?: boolean;
}) {
  return (
    <KitCard
      gameId={gameId}
      slot={faceDown ? 'back' : slot}
      scale={scale}
      as={onClick ? 'button' : 'div'}
      onClick={disabled ? undefined : onClick}
      aria-label={faceDown ? 'Carta boca abajo' : label}
      aria-disabled={disabled || undefined}
      title={faceDown ? undefined : label}
      className={cn('shadow-md', onClick && !disabled && 'cursor-pointer transition-transform hover:-translate-y-1', disabled && 'opacity-40', highlight && 'ring-4 ring-amber-300')}
    >
      {faceDown ? (
        <span className="flex h-full w-full items-center justify-center bg-black">
          <span className="-rotate-12 rounded-[50%] bg-red-600 px-1.5 py-1 text-[10px] font-black text-yellow-300 italic">UNO</span>
        </span>
      ) : (
        <UnoFace color={color} symbol={symbol} small={small} />
      )}
    </KitCard>
  );
}

export function ColorPicker({ onPick, title }: { onPick: (c: 'red' | 'yellow' | 'green' | 'blue') => void; title: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-zinc-300">{title}</span>
      {(['red', 'yellow', 'green', 'blue'] as const).map((c) => (
        <button key={c} type="button" onClick={() => onPick(c)} className="rounded-lg px-3 py-1.5 text-xs font-black text-white shadow ring-2 ring-white/30 hover:ring-white" style={{ background: UNO_HEX[c] }}>
          {UNO_COLOR_NAME[c]}
        </button>
      ))}
    </div>
  );
}
