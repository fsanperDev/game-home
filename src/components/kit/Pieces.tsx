import type { CSSProperties, ReactNode } from 'react';
import type { ArcadeGameId } from '../../lib/arcadeStore';
import type { CardShape, GameKit, PieceArt, TokenShape } from '../../lib/kit/model';
import { useKit } from '../../lib/kit/store';
import { cn } from '../../lib/utils';
import { PlayerAvatar } from '../PlayerAvatar';

/** Imagen de una pieza adaptada a su tamaño según su encuadre (recortar, encajar o estirar; posición y zoom). */
export function ArtImage({ art, alt = '', className }: { art: PieceArt; alt?: string; className?: string }) {
  if (!art.image) return null;
  const fit = art.fit ?? 'cover';
  const x = art.x ?? 50;
  const y = art.y ?? 50;
  const zoom = art.zoom ?? 1;
  return (
    <img
      src={art.image}
      alt={alt}
      draggable={false}
      referrerPolicy="no-referrer"
      className={cn('pointer-events-none absolute inset-0 block h-full w-full select-none', className)}
      style={{
        objectFit: fit,
        objectPosition: `${x}% ${y}%`,
        transform: zoom !== 1 ? `scale(${zoom})` : undefined,
        transformOrigin: `${x}% ${y}%`,
      }}
    />
  );
}

export const cardBoxStyle = (shape: CardShape, scale = 1, fluid = false): CSSProperties =>
  fluid
    ? { width: '100%', aspectRatio: `${shape.width} / ${shape.height}`, borderRadius: shape.radius * scale, borderWidth: shape.border, borderColor: shape.borderColor }
    : {
        width: Math.round(shape.width * scale),
        height: Math.round(shape.height * scale),
        borderRadius: shape.radius * scale,
        borderWidth: shape.border,
        borderColor: shape.borderColor,
      };

/**
 * Una carta con el aspecto del kit: tamaño y forma libres, imagen adaptada y, si no hay
 * imagen, el diseño original (`children`).
 */
export function KitCard({
  gameId,
  slot,
  label,
  scale = 1,
  fluid = false,
  className,
  style,
  children,
  as = 'div',
  kitOverride,
  ...rest
}: {
  gameId: ArcadeGameId;
  /** Kit a usar en lugar del guardado (vista previa del editor). */
  kitOverride?: GameKit;
  /** Clave de la carta o «back» para el reverso. */
  slot: string;
  label?: string;
  scale?: number;
  /** Ocupa el ancho disponible manteniendo la proporción (p. ej. en la matriz de Skyjo). */
  fluid?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  as?: 'div' | 'button';
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'style' | 'className' | 'children'>) {
  const saved = useKit(gameId);
  const kit = kitOverride ?? saved;
  const art: PieceArt = slot === 'back' ? kit.cards.back : (kit.cards.faces[slot] ?? {});
  const Tag = as as 'div';
  const hasImg = Boolean(art.image);
  return (
    <Tag
      {...(rest as Record<string, unknown>)}
      data-kit-card={slot}
      className={cn('relative shrink-0 overflow-hidden border-solid select-none', className)}
      style={{
        ...style,
        ...cardBoxStyle(kit.cards.shape, scale, fluid),
        ...(art.color ? { background: art.color } : {}),
        ...(hasImg ? { backgroundImage: 'none' } : {}),
      }}
    >
      {hasImg ? (
        <>
          {/* Las cartas tienen tamaño fijo: la imagen se adapta a él entera (sin recortes ni bordes vacíos). */}
          <ArtImage art={{ ...art, fit: 'fill', x: 50, y: 50, zoom: 1 }} alt={label ?? slot} />
          {art.showLabel && label && (
            <span className="absolute top-1 left-1 rounded-md bg-black/60 px-1 font-mono text-[11px] font-black text-white">{label}</span>
          )}
        </>
      ) : (
        children
      )}
    </Tag>
  );
}

const TOKEN_RADIUS: Record<TokenShape, string> = { circle: '9999px', rounded: '28%', square: '8%', hexagon: '0' };
const HEX = 'polygon(25% 3%, 75% 3%, 100% 50%, 75% 97%, 25% 97%, 0 50%)';

/** Ficha de un jugador: la del kit si está personalizada; si no, su avatar. */
export function SeatToken({
  gameId,
  seatIndex,
  avatar,
  color,
  size = 'sm',
}: {
  gameId: ArcadeGameId;
  seatIndex: number;
  avatar: string;
  color: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}) {
  const kit = useKit(gameId);
  const art = kit.tokens.seats[String(seatIndex)];
  if (!art || (!art.image && !art.color)) return <PlayerAvatar avatar={avatar} color={color} size={size} />;
  return <TokenView art={art} shape={kit.tokens.shape} px={tokenPx(kit.tokens.size, size)} fallback={avatar} color={color} />;
}

export const tokenPx = (base: number, size: 'xs' | 'sm' | 'md' | 'lg') => Math.round(base * { xs: 0.6, sm: 1, md: 1.3, lg: 1.7 }[size]);

export function TokenView({ art, shape, px, fallback, color }: { art: PieceArt; shape: TokenShape; px: number; fallback?: string; color?: string }) {
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden shadow-md"
      style={{
        width: px,
        height: px,
        borderRadius: TOKEN_RADIUS[shape],
        clipPath: shape === 'hexagon' ? HEX : undefined,
        background: art.color ?? color ?? '#334155',
        border: shape === 'hexagon' ? undefined : '2px solid rgba(255,255,255,0.8)',
        fontSize: px * 0.5,
      }}
    >
      {art.image ? <ArtImage art={art} /> : fallback}
    </span>
  );
}

/** Tapete del juego: imagen o color de fondo detrás de toda la partida. */
export function KitTable({ gameId, children }: { gameId: ArcadeGameId; children: ReactNode }) {
  const kit = useKit(gameId);
  const art = kit.table.art;
  const custom = Boolean(art.image || art.color);
  return (
    <div className="relative" data-kit-table={custom ? 'custom' : 'default'}>
      {custom && (
        <div aria-hidden className="pointer-events-none fixed inset-0 -z-0 overflow-hidden" style={{ background: art.color ?? '#0b0f19' }}>
          <ArtImage art={art} />
          <div className="absolute inset-0" style={{ background: `rgba(0,0,0,${kit.table.dim / 100})` }} />
        </div>
      )}
      <div className="relative z-[1]">{children}</div>
    </div>
  );
}
