import { Clock, ImagePlus, Lock, Upload, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { DiceFaceKey } from '../engine/dice';
import { ARCADE_GAMES, loadArcadeDurations, saveArcadeCustomCover, saveArcadeDuration, type ArcadeGameId } from '../lib/arcadeStore';
import { alpha, cn } from '../lib/utils';
import { ResilientGameImg } from './ResilientGameImg';
import { prepareImage } from '../lib/kit/image';
import { Button } from './ui/Button';
import { Dialog } from './ui/Dialog';
import { ArtImage } from './kit/Pieces';
import { useKit } from '../lib/kit/store';
import { defaultKit, type GameKit } from '../lib/kit/model';

const DIE_SCALE = { sm: 0.64, md: 0.82, lg: 1 } as const;

/** Medidas y colores del dado según el kit del juego (sin kit: los originales). */
function useDieLook(gameId: ArcadeGameId | undefined, size: 'sm' | 'md' | 'lg', fallbackPx: number) {
  const kit: GameKit = useKit(gameId ?? 'yahtzee');
  if (!gameId)
    return {
      px: fallbackPx,
      body: null as string | null,
      pip: null as string | null,
      kit: null as GameKit | null,
    };
  const def = defaultKit(gameId).dice;
  const custom = kit.dice.size !== def.size;
  return {
    px: custom ? Math.round(kit.dice.size * DIE_SCALE[size]) : fallbackPx,
    body: kit.dice.body !== def.body ? kit.dice.body : null,
    pip: kit.dice.pip !== def.pip ? kit.dice.pip : null,
    kit,
  };
}

/** Cara personalizada del dado (imagen del kit) o la original. */
function KitFace({ kit, faceKey, children }: { kit: GameKit | null; faceKey: string; children: React.ReactNode }) {
  const art = kit?.dice.faces[faceKey];
  if (!art?.image) return <>{children}</>;
  return (
    <span
      className="absolute inset-0 overflow-hidden"
      style={{ borderRadius: 'inherit', background: art.color ?? undefined }}
    >
      <ArtImage art={art} />
    </span>
  );
}

const POKER_NEIGHBORS: Record<
  DiceFaceKey,
  {
    top: DiceFaceKey;
    right: DiceFaceKey;
    back: DiceFaceKey;
    left: DiceFaceKey;
    bottom: DiceFaceKey;
  }
> = {
  black7: { top: 'ace', right: 'k', back: 'q', left: 'j', bottom: 'red8' },
  red8: { top: 'k', right: 'ace', back: 'j', left: 'q', bottom: 'black7' },
  j: { top: 'ace', right: 'black7', back: 'k', left: 'red8', bottom: 'q' },
  q: { top: 'red8', right: 'j', back: 'ace', left: 'k', bottom: 'black7' },
  k: { top: 'black7', right: 'q', back: 'red8', left: 'ace', bottom: 'j' },
  ace: { top: 'k', right: 'q', back: 'black7', left: 'red8', bottom: 'j' },
};

function PokerFaceSvg({ face, pip }: { face: DiceFaceKey; pip?: string | null }) {
  return (
    <svg viewBox="0 0 64 64" className="h-[78%] w-[78%] select-none" aria-hidden>
      {face === 'black7' && (
        <g fill={pip ?? '#0f172a'}>
          <circle cx="16" cy="15" r="5" />
          <circle cx="16" cy="32" r="5" />
          <circle cx="16" cy="49" r="5" />
          <circle cx="32" cy="32" r="5" />
          <circle cx="48" cy="15" r="5" />
          <circle cx="48" cy="32" r="5" />
          <circle cx="48" cy="49" r="5" />
        </g>
      )}
      {face === 'red8' && (
        <g fill="#dc2626">
          <circle cx="15.5" cy="15" r="4.7" />
          <circle cx="15.5" cy="32" r="4.7" />
          <circle cx="15.5" cy="49" r="4.7" />
          <circle cx="32" cy="22.5" r="4.7" />
          <circle cx="32" cy="41.5" r="4.7" />
          <circle cx="48.5" cy="15" r="4.7" />
          <circle cx="48.5" cy="32" r="4.7" />
          <circle cx="48.5" cy="49" r="4.7" />
        </g>
      )}
      {face === 'j' && (
        <text
          x="32"
          y="47"
          textAnchor="middle"
          fill={pip ?? '#0f172a'}
          fontFamily="Georgia, serif"
          fontWeight="900"
          fontSize="42"
        >
          J
        </text>
      )}
      {face === 'q' && (
        <text
          x="32"
          y="46"
          textAnchor="middle"
          fill={pip ?? '#0f172a'}
          fontFamily="Georgia, serif"
          fontWeight="900"
          fontSize="40"
        >
          Q
        </text>
      )}
      {face === 'k' && (
        <text
          x="32"
          y="47"
          textAnchor="middle"
          fill="#dc2626"
          fontFamily="Georgia, serif"
          fontWeight="900"
          fontSize="42"
        >
          K
        </text>
      )}
      {face === 'ace' && (
        <>
          <circle cx="32" cy="32" r="14.5" fill="#dc2626" />
          <circle cx="27.5" cy="27" r="3.8" fill="#fca5a5" opacity="0.55" />
        </>
      )}
    </svg>
  );
}

/**
 * Dado cúbico real en 3D (6 caras físicas en perspectiva con cara frontal, cara superior iluminada y cara lateral sombreada).
 * Elimina el aspecto plano de ficha y gira en los 3 ejes al lanzar.
 */
export function Die3DPoker({
  face,
  held = false,
  rolling = false,
  alreadyUsedInPrevRound = false,
  lockedOutThisTurn = false,
  size = 'lg',
  delayIdx = 0,
  gameId,
}: {
  gameId?: ArcadeGameId;
  face: DiceFaceKey;
  held?: boolean;
  rolling?: boolean;
  alreadyUsedInPrevRound?: boolean;
  lockedOutThisTurn?: boolean;
  size?: 'sm' | 'md' | 'lg';
  delayIdx?: number;
}) {
  const look = useDieLook(gameId, size, size === 'sm' ? 36 : size === 'md' ? 48 : 58);
  const px = look.px;
  const half = px / 2;
  const radius = size === 'sm' ? 6 : 9;

  const dimmedUsed = face !== 'ace' && alreadyUsedInPrevRound;
  const dimmedIncompatible = face !== 'ace' && !dimmedUsed && lockedOutThisTurn;
  const nb = POKER_NEIGHBORS[face];

  const frontBg = dimmedUsed
    ? 'linear-gradient(145deg, #cbd5e1 0%, #94a3b8 100%)'
    : look.body
      ? look.body
      : 'linear-gradient(145deg, #ffffff 0%, #f1f5f9 85%, #e2e8f0 100%)';
  const topBg = dimmedUsed
    ? 'linear-gradient(135deg, #e2e8f0 0%, #cbd5e1 100%)'
    : look.body
      ? `linear-gradient(135deg, ${look.body} 0%, color-mix(in srgb, ${look.body} 88%, #fff) 100%)`
      : 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)';
  const sideBg = dimmedUsed
    ? 'linear-gradient(160deg, #94a3b8 0%, #64748b 100%)'
    : look.body
      ? `linear-gradient(160deg, color-mix(in srgb, ${look.body} 85%, #000) 0%, color-mix(in srgb, ${look.body} 70%, #000) 100%)`
      : 'linear-gradient(160deg, #e2e8f0 0%, #cbd5e1 100%)';

  const faceBorder = held ? '2px solid #f59e0b' : dimmedUsed ? '1.5px solid #64748b' : '1.5px solid #cbd5e1';

  const commonFaceStyle: React.CSSProperties = {
    position: 'absolute',
    width: px,
    height: px,
    borderRadius: radius,
    border: faceBorder,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backfaceVisibility: 'hidden',
    boxShadow: 'inset 0 0 5px rgba(15,23,42,0.12)',
  };

  return (
    <div
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center select-none',
        dimmedUsed && 'opacity-65',
        dimmedIncompatible && 'opacity-50',
      )}
      style={{
        width: px + 10,
        height: px + 12,
        perspective: 520,
      }}
    >
      {/* Sombra proyectada en el tapete debajo del cubo 3D */}
      <div
        className="pointer-events-none absolute bottom-0.5 rounded-xl blur-[5px] transition-all"
        style={{
          width: px * 0.88,
          height: px * 0.28,
          background: held ? 'rgba(245, 158, 11, 0.65)' : 'rgba(0, 0, 0, 0.62)',
          transform: held ? 'translateY(3px) scale(1.06)' : 'translateY(1px)',
        }}
      />

      <motion.div
        animate={
          rolling
            ? {
                rotateX: [-16, 340, 704],
                rotateY: [-20, -380, -740],
                rotateZ: [0, 145, 0],
                y: [0, -18, 2, -6, 0],
              }
            : {
                rotateX: held ? -12 : -17,
                rotateY: held ? -14 : -21,
                rotateZ: 0,
                y: held ? -6 : 0,
              }
        }
        transition={{
          duration: rolling ? 0.48 : 0.2,
          delay: rolling ? delayIdx * 0.035 : 0,
          ease: rolling ? 'easeOut' : 'easeInOut',
        }}
        style={{
          width: px,
          height: px,
          position: 'relative',
          transformStyle: 'preserve-3d',
        }}
      >
        {/* Núcleo interno sólido para tapar las esquinas redondeadas entre las aristas del cubo */}
        <div
          style={{
            position: 'absolute',
            inset: 2,
            background: held ? '#f59e0b' : dimmedUsed ? '#64748b' : '#cbd5e1',
            transform: 'translateZ(0px)',
            borderRadius: radius,
          }}
        />

        {/* Cara Frontal (resultado principal) */}
        <div
          style={{
            ...commonFaceStyle,
            background: frontBg,
            transform: `rotateY(0deg) translateZ(${half}px)`,
          }}
        >
          <KitFace kit={look.kit} faceKey={face}>
            <PokerFaceSvg face={face} pip={look.pip} />
          </KitFace>
        </div>

        {/* Cara Superior (visible en perspectiva 3D arriba) */}
        <div
          style={{
            ...commonFaceStyle,
            background: topBg,
            transform: `rotateX(90deg) translateZ(${half}px)`,
          }}
        >
          <div className="opacity-85">
            <KitFace kit={look.kit} faceKey={nb.top}>
              <PokerFaceSvg face={nb.top} pip={look.pip} />
            </KitFace>
          </div>
        </div>

        {/* Cara Derecha (visible en perspectiva 3D a la derecha, más sombreada) */}
        <div
          style={{
            ...commonFaceStyle,
            background: sideBg,
            transform: `rotateY(90deg) translateZ(${half}px)`,
          }}
        >
          <div className="opacity-75">
            <KitFace kit={look.kit} faceKey={nb.right}>
              <PokerFaceSvg face={nb.right} pip={look.pip} />
            </KitFace>
          </div>
        </div>

        {/* Caras traseras para el giro completo 360° al rodar */}
        <div
          style={{
            ...commonFaceStyle,
            background: sideBg,
            transform: `rotateY(-90deg) translateZ(${half}px)`,
          }}
        >
          <KitFace kit={look.kit} faceKey={nb.left}>
            <PokerFaceSvg face={nb.left} pip={look.pip} />
          </KitFace>
        </div>
        <div
          style={{
            ...commonFaceStyle,
            background: sideBg,
            transform: `rotateX(-90deg) translateZ(${half}px)`,
          }}
        >
          <KitFace kit={look.kit} faceKey={nb.bottom}>
            <PokerFaceSvg face={nb.bottom} pip={look.pip} />
          </KitFace>
        </div>
        <div
          style={{
            ...commonFaceStyle,
            background: frontBg,
            transform: `rotateY(180deg) translateZ(${half}px)`,
          }}
        >
          <KitFace kit={look.kit} faceKey={nb.back}>
            <PokerFaceSvg face={nb.back} pip={look.pip} />
          </KitFace>
        </div>
      </motion.div>

      {/* Apartado: lo marcan las aristas naranjas del dado (sin recuadro alrededor). */}

      {dimmedUsed && (
        <span
          title="Símbolo ya usado en una ronda anterior"
          className="pointer-events-none absolute -top-1 -right-1 z-20 flex items-center gap-0.5 rounded-full border border-slate-300/60 bg-slate-900/95 px-1.5 py-0.5 text-[8px] font-black text-slate-200 shadow"
        >
          <Lock className="size-2.5 text-rose-400" /> Usado
        </span>
      )}
    </div>
  );
}

const PIP_POSITIONS: Record<number, [number, number][]> = {
  1: [[32, 32]],
  2: [
    [17, 17],
    [47, 47],
  ],
  3: [
    [17, 17],
    [32, 32],
    [47, 47],
  ],
  4: [
    [17, 17],
    [47, 17],
    [17, 47],
    [47, 47],
  ],
  5: [
    [17, 17],
    [47, 17],
    [32, 32],
    [17, 47],
    [47, 47],
  ],
  6: [
    [17, 15],
    [47, 15],
    [17, 32],
    [47, 32],
    [17, 49],
    [47, 49],
  ],
};

const PIP_NEIGHBORS: Record<number, { top: number; right: number; left: number; bottom: number; back: number }> = {
  1: { top: 5, right: 3, left: 4, bottom: 2, back: 6 },
  2: { top: 1, right: 3, left: 4, bottom: 6, back: 5 },
  3: { top: 5, right: 6, left: 1, bottom: 2, back: 4 },
  4: { top: 5, right: 1, left: 6, bottom: 2, back: 3 },
  5: { top: 6, right: 3, left: 4, bottom: 1, back: 2 },
  6: { top: 2, right: 3, left: 4, bottom: 5, back: 1 },
};

function PipFaceSvg({ val, darkBg = false, pip }: { val: number; darkBg?: boolean; pip?: string | null }) {
  const v = Math.min(6, Math.max(1, Math.round(val || 1)));
  const pips = PIP_POSITIONS[v] ?? PIP_POSITIONS[1];
  return (
    <svg viewBox="0 0 64 64" className="h-[78%] w-[78%] select-none" aria-hidden>
      {pips.map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r={v === 1 ? 8 : 5.6}
          fill={pip ?? (v === 1 && !darkBg ? '#dc2626' : '#0f172a')}
        />
      ))}
    </svg>
  );
}

/** Dado numérico clásico (1 al 6) como cubo real de 6 caras en 3D con perspectiva volumétrica. */
export function Die3DPip({
  value,
  held = false,
  banked = false,
  rolling = false,
  accentHex = '#3B82F6',
  size = 'lg',
  delayIdx = 0,
  gameId,
}: {
  gameId?: ArcadeGameId;
  value: number;
  held?: boolean;
  banked?: boolean;
  rolling?: boolean;
  accentHex?: string;
  size?: 'sm' | 'md' | 'lg';
  delayIdx?: number;
}) {
  const v = Math.min(6, Math.max(1, Math.round(value || 1)));
  const nb = PIP_NEIGHBORS[v] ?? PIP_NEIGHBORS[1];
  const look = useDieLook(gameId, size, size === 'sm' ? 34 : size === 'md' ? 46 : 56);
  const px = look.px;
  const half = px / 2;
  const radius = size === 'sm' ? 6 : 9;

  const frontBg = banked
    ? 'linear-gradient(145deg, #fde68a 0%, #f59e0b 100%)'
    : look.body
      ? look.body
      : 'linear-gradient(145deg, #ffffff 0%, #f1f5f9 85%, #e2e8f0 100%)';
  const topBg = banked
    ? 'linear-gradient(135deg, #fef3c7 0%, #fbbf24 100%)'
    : look.body
      ? `linear-gradient(135deg, ${look.body} 0%, color-mix(in srgb, ${look.body} 88%, #fff) 100%)`
      : 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)';
  const sideBg = banked
    ? 'linear-gradient(160deg, #f59e0b 0%, #b45309 100%)'
    : look.body
      ? `linear-gradient(160deg, color-mix(in srgb, ${look.body} 85%, #000) 0%, color-mix(in srgb, ${look.body} 70%, #000) 100%)`
      : 'linear-gradient(160deg, #e2e8f0 0%, #cbd5e1 100%)';

  const faceBorder = held ? `2px solid ${accentHex}` : banked ? '1.5px solid #b45309' : '1.5px solid #cbd5e1';

  const commonFaceStyle: React.CSSProperties = {
    position: 'absolute',
    width: px,
    height: px,
    borderRadius: radius,
    border: faceBorder,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backfaceVisibility: 'hidden',
    boxShadow: 'inset 0 0 5px rgba(15,23,42,0.12)',
  };

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center select-none"
      style={{
        width: px + 10,
        height: px + 12,
        perspective: 520,
      }}
    >
      <div
        className="pointer-events-none absolute bottom-0.5 rounded-xl blur-[5px] transition-all"
        style={{
          width: px * 0.88,
          height: px * 0.28,
          background: held ? alpha(accentHex, 0.65) : 'rgba(0, 0, 0, 0.62)',
          transform: held ? 'translateY(3px) scale(1.06)' : 'translateY(1px)',
        }}
      />

      <motion.div
        animate={
          rolling
            ? {
                rotateX: [-16, 360, 704],
                rotateY: [-20, 380, 700],
                rotateZ: [0, -140, 0],
                y: [0, -16, 2, 0],
              }
            : {
                rotateX: held ? -12 : -17,
                rotateY: held ? -14 : -21,
                rotateZ: 0,
                y: held ? -6 : 0,
              }
        }
        transition={{
          duration: rolling ? 0.46 : 0.2,
          delay: rolling ? delayIdx * 0.035 : 0,
          ease: rolling ? 'easeOut' : 'easeInOut',
        }}
        style={{
          width: px,
          height: px,
          position: 'relative',
          transformStyle: 'preserve-3d',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 2,
            background: held ? accentHex : banked ? '#d97706' : '#cbd5e1',
            borderRadius: radius,
          }}
        />
        <div
          style={{
            ...commonFaceStyle,
            background: frontBg,
            transform: `rotateY(0deg) translateZ(${half}px)`,
          }}
        >
          <KitFace kit={look.kit} faceKey={`pip-${v}`}>
            <PipFaceSvg val={v} darkBg={banked} pip={look.pip} />
          </KitFace>
        </div>
        <div
          style={{
            ...commonFaceStyle,
            background: topBg,
            transform: `rotateX(90deg) translateZ(${half}px)`,
          }}
        >
          <KitFace kit={look.kit} faceKey={`pip-${nb.top}`}>
            <PipFaceSvg val={nb.top} darkBg={banked} pip={look.pip} />
          </KitFace>
        </div>
        <div
          style={{
            ...commonFaceStyle,
            background: sideBg,
            transform: `rotateY(90deg) translateZ(${half}px)`,
          }}
        >
          <KitFace kit={look.kit} faceKey={`pip-${nb.right}`}>
            <PipFaceSvg val={nb.right} darkBg={banked} pip={look.pip} />
          </KitFace>
        </div>
        <div
          style={{
            ...commonFaceStyle,
            background: sideBg,
            transform: `rotateY(-90deg) translateZ(${half}px)`,
          }}
        >
          <KitFace kit={look.kit} faceKey={`pip-${nb.left}`}>
            <PipFaceSvg val={nb.left} darkBg={banked} pip={look.pip} />
          </KitFace>
        </div>
        <div
          style={{
            ...commonFaceStyle,
            background: sideBg,
            transform: `rotateX(-90deg) translateZ(${half}px)`,
          }}
        >
          <KitFace kit={look.kit} faceKey={`pip-${nb.bottom}`}>
            <PipFaceSvg val={nb.bottom} darkBg={banked} pip={look.pip} />
          </KitFace>
        </div>
        <div
          style={{
            ...commonFaceStyle,
            background: frontBg,
            transform: `rotateY(180deg) translateZ(${half}px)`,
          }}
        >
          <KitFace kit={look.kit} faceKey={`pip-${nb.back}`}>
            <PipFaceSvg val={nb.back} darkBg={banked} pip={look.pip} />
          </KitFace>
        </div>
      </motion.div>

      {/* Apartado: lo marcan las aristas del dado (sin recuadro alrededor). */}
    </div>
  );
}

/** Arte visual 3D de portada por defecto para cada juego del salón Jugar (si el usuario no ha subido foto personalizada). */
/**
 * Portada del Salón como en las fichas de Fun Party: la imagen con su proporción natural (sin recortar ni deformar),
 * centrada, con esquinas redondeadas y borde del color del juego. Sin imagen, la escena 3D del juego, más grande.
 */
export function SalonGameCover({ gameId, src, color }: { gameId: ArcadeGameId; src?: string | null; color: string }) {
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  useEffect(() => setState('loading'), [src]);
  // Mientras la portada carga (o si no se puede cargar) se ve el dibujo del juego: el hueco nunca queda vacío.
  const showArt = !src || state !== 'ok';
  return (
    <div className="flex h-44 w-full items-center justify-center px-3 pt-3.5 pb-1">
      {showArt && (
        <div className="origin-center scale-[1.45]">
          <ArcadeGameHeroArt gameId={gameId} />
        </div>
      )}
      {src && state !== 'error' && (
        <ResilientGameImg
          src={src}
          alt=""
          onLoadSuccess={() => setState('ok')}
          onAllFailed={() => setState('error')}
          style={{ borderColor: `color-mix(in srgb, ${color} 55%, transparent)` }}
          className={cn(
            'block h-auto max-h-40 w-auto max-w-full rounded-2xl border-2 shadow-[0_8px_22px_-8px_rgba(0,0,0,0.5)] transition-opacity duration-200',
            state === 'ok' ? 'opacity-100' : 'h-0 opacity-0',
          )}
        />
      )}
    </div>
  );
}

export function ArcadeGameHeroArt({ gameId, customSrc }: { gameId: ArcadeGameId; customSrc?: string | null }) {
  const [failed, setFailed] = useState(false);

  if (customSrc && !failed) {
    return (
      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl border-2 border-white/25 bg-surface-2 shadow-lg">
        {/* Fondo: la misma imagen difuminada, para que la portada entera quepa sin deformarse ni recortarse. */}
        <img src={customSrc} alt="" aria-hidden draggable={false} className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-md" />
        <ResilientGameImg
          src={customSrc}
          alt={gameId}
          onAllFailed={() => setFailed(true)}
          className="relative block h-full w-full object-contain drop-shadow-md"
        />
      </div>
    );
  }

  // Escenas 3D con dados y naipes reales para cada uno de los 7 juegos
  switch (gameId) {
    case 'poker_dice':
      return (
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-rose-400/35 bg-gradient-to-br from-rose-600/30 via-amber-500/15 to-zinc-950 shadow-lg">
          <div className="-rotate-12 translate-x-1 -translate-y-1">
            <Die3DPoker face="k" size="sm" />
          </div>
          <div className="z-10 rotate-6 -translate-x-1 translate-y-2">
            <Die3DPoker face="ace" size="sm" />
          </div>
        </div>
      );
    case 'yahtzee':
      return (
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-blue-400/35 bg-gradient-to-br from-blue-600/30 via-cyan-500/15 to-zinc-950 shadow-lg">
          <div className="-rotate-12 translate-x-1 -translate-y-1.5">
            <Die3DPip value={6} size="sm" />
          </div>
          <div className="z-10 rotate-12 -translate-x-1 translate-y-2">
            <Die3DPip value={5} size="sm" />
          </div>
        </div>
      );
    case 'farkle':
      return (
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-orange-400/35 bg-gradient-to-br from-orange-600/35 via-amber-500/15 to-zinc-950 shadow-lg">
          <div className="-rotate-12 translate-x-1 -translate-y-1.5">
            <Die3DPip value={1} banked size="sm" />
          </div>
          <div className="z-10 rotate-12 -translate-x-1 translate-y-2">
            <Die3DPip value={5} banked size="sm" />
          </div>
        </div>
      );
    case 'martinetti':
      return (
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/35 bg-gradient-to-br from-emerald-600/30 via-teal-500/15 to-zinc-950 shadow-lg">
          <div className="-rotate-12 translate-x-1.5 -translate-y-2">
            <Die3DPip value={1} size="sm" />
          </div>
          <div className="z-10 rotate-6 translate-y-1">
            <Die3DPip value={2} size="sm" />
          </div>
          <div className="z-20 rotate-12 -translate-x-1.5 translate-y-2.5">
            <Die3DPip value={3} size="sm" />
          </div>
        </div>
      );
    case 'flip7':
      return (
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-pink-400/35 bg-gradient-to-br from-pink-600/30 via-violet-600/20 to-zinc-950 shadow-lg">
          <div className="flex h-15 w-11 -rotate-12 flex-col items-center justify-center rounded-xl border-2 border-white/85 bg-gradient-to-b from-amber-400 to-orange-600 font-mono text-lg font-black text-white shadow-md">
            ×2
          </div>
          <div className="-ml-3 flex h-16 w-12 rotate-8 flex-col items-center justify-between rounded-xl border-2 border-white bg-gradient-to-b from-pink-500 to-violet-700 p-1 text-white shadow-xl">
            <span className="self-start font-mono text-[8px] font-black">7</span>
            <span className="font-mono text-2xl leading-none font-black">7</span>
            <span className="self-end font-mono text-[8px] font-black">7</span>
          </div>
        </div>
      );
    case 'skyjo':
      return (
        <div className="relative grid h-24 w-24 shrink-0 grid-cols-2 gap-1.5 rounded-2xl border border-cyan-400/35 bg-gradient-to-br from-cyan-600/30 via-blue-600/15 to-zinc-950 p-3 shadow-lg">
          {[
            ['-2', 'bg-indigo-600'],
            ['0', 'bg-sky-500'],
            ['4', 'bg-emerald-500'],
            ['12', 'bg-rose-600'],
          ].map(([num, cls]) => (
            <div
              key={num}
              className={cn(
                'flex items-center justify-center rounded-lg border border-white/85 font-mono text-xs font-black text-white shadow',
                cls,
              )}
            >
              {num}
            </div>
          ))}
        </div>
      );
    case 'flip7v':
      return (
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-red-400/35 bg-gradient-to-br from-red-700/35 via-violet-700/20 to-zinc-950 shadow-lg">
          <div className="flex h-15 w-11 -rotate-12 flex-col items-center justify-center rounded-xl border-2 border-white/85 bg-gradient-to-b from-red-500 to-red-800 font-mono text-base font-black text-white shadow-md">
            ÷2
          </div>
          <div className="-ml-3 flex h-16 w-12 rotate-8 flex-col items-center justify-between rounded-xl border-2 border-white bg-gradient-to-b from-emerald-500 to-green-800 p-1 text-white shadow-xl">
            <span className="self-start font-mono text-[8px] font-black">13</span>
            <span className="font-mono text-xl leading-none font-black">13</span>
            <span className="self-end text-[9px]">🍀</span>
          </div>
        </div>
      );
    case 'galaxy':
      return (
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-pink-400/35 bg-gradient-to-br from-pink-600/35 via-violet-700/25 to-zinc-950 shadow-lg">
          <div className="grid grid-cols-3 gap-0.5 rounded-lg border border-white/40 p-1">
            {['#8b5a2b', '#9fd8ef', '#e91e8c', '#f7941d', '#ffd200', '#e3262b', '#26a63a', '#5b8ed6', '#ffffff'].map((c, i) => (
              <span key={i} className="size-3.5 rounded-sm" style={{ background: i === 8 ? 'transparent' : c }} />
            ))}
          </div>
          <span className="absolute right-2 bottom-1.5 text-xl">⭐</span>
        </div>
      );
    case 'virus':
      return (
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-violet-400/35 bg-gradient-to-br from-violet-700/35 via-lime-500/15 to-zinc-950 shadow-lg">
          <div className="flex h-15 w-11 -rotate-12 flex-col items-center justify-center rounded-xl border-2 border-white/85 bg-gradient-to-b from-red-500 to-red-800 text-xl shadow-md">❤️</div>
          <div className="-ml-3 flex h-16 w-12 rotate-8 flex-col items-center justify-center rounded-xl border-2 border-white bg-gradient-to-b from-violet-500 to-violet-900 text-2xl shadow-xl">🦠</div>
        </div>
      );
    case 'maltrago':
      return (
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-lime-400/35 bg-gradient-to-br from-lime-600/35 via-violet-700/25 to-zinc-950 shadow-lg">
          <span className="-rotate-12 text-4xl drop-shadow">🧪</span>
          <span className="-ml-2 rotate-12 text-4xl drop-shadow">☠️</span>
          <span className="absolute right-2 bottom-1.5 text-lg">👺</span>
        </div>
      );
    case 'morada':
      return (
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-violet-400/35 bg-gradient-to-br from-violet-600/40 via-fuchsia-600/20 to-zinc-950 shadow-lg">
          <span className="text-5xl drop-shadow-[0_0_12px_rgba(167,139,250,0.9)]">💎</span>
          <span className="absolute top-2 left-2 text-base">🔷</span>
          <span className="absolute right-2 bottom-2 text-base">🔶</span>
        </div>
      );
    case 'lacuenta':
      return (
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-orange-400/35 bg-gradient-to-br from-orange-500/35 via-teal-600/20 to-zinc-950 shadow-lg">
          <div className="flex h-15 w-11 -rotate-12 flex-col items-center justify-between rounded-xl border-2 border-white/85 bg-gradient-to-b from-lime-500 to-lime-800 p-1 text-white shadow-md">
            <span className="self-start font-mono text-[8px] font-black">20€</span>
            <span className="text-lg leading-none">🥗</span>
            <span />
          </div>
          <div className="-ml-3 flex h-16 w-12 rotate-8 items-center justify-center rounded-xl border-2 border-white bg-teal-700 text-2xl shadow-xl">🍷</div>
          <span className="absolute right-1.5 bottom-1 text-xl">🧾</span>
        </div>
      );
    case 'unoattack':
      return (
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-red-400/35 bg-gradient-to-br from-red-600/35 via-yellow-500/15 to-zinc-950 shadow-lg">
          <div className="flex h-15 w-11 -rotate-12 items-center justify-center rounded-xl border-2 border-white/85 bg-red-600 font-black text-white shadow-md">2✋</div>
          <div className="-ml-3 flex h-16 w-12 rotate-8 items-center justify-center rounded-xl border-2 border-white bg-black text-2xl shadow-xl">🎯</div>
        </div>
      );
    case 'nomercy':
      return (
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-zinc-400/35 bg-gradient-to-br from-zinc-700/40 via-red-700/20 to-zinc-950 shadow-lg">
          <div className="flex h-15 w-11 -rotate-12 items-center justify-center rounded-xl border-2 border-white/85 bg-blue-600 font-mono text-lg font-black text-white shadow-md">+6</div>
          <div className="-ml-3 flex h-16 w-12 rotate-8 items-center justify-center rounded-xl border-2 border-white bg-black font-mono text-lg font-black text-red-500 shadow-xl">+10</div>
        </div>
      );
    case 'sushigo':
      return (
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-lime-400/35 bg-gradient-to-br from-lime-500/30 via-rose-500/15 to-zinc-950 shadow-lg">
          <div className="flex h-15 w-11 -rotate-12 items-center justify-center rounded-xl border-2 border-white/85 bg-gradient-to-b from-orange-400 to-orange-700 text-2xl shadow-md">🍣</div>
          <div className="-ml-3 flex h-16 w-12 rotate-8 items-center justify-center rounded-xl border-2 border-white bg-gradient-to-b from-pink-400 to-pink-700 text-2xl shadow-xl">🍮</div>
        </div>
      );
    case 'skullking':
      return (
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-red-400/35 bg-gradient-to-br from-red-700/35 via-zinc-800/30 to-zinc-950 shadow-lg">
          <div className="flex h-15 w-11 -rotate-12 flex-col items-center justify-between rounded-xl border-2 border-white/85 bg-gradient-to-b from-zinc-700 to-black p-1 text-white shadow-md">
            <span className="self-start font-mono text-[8px] font-black">14</span>
            <span className="text-lg leading-none">🏴‍☠️</span>
            <span />
          </div>
          <div className="-ml-3 flex h-16 w-12 rotate-8 items-center justify-center rounded-xl border-2 border-white bg-gradient-to-b from-slate-800 to-black text-2xl shadow-xl">👑</div>
        </div>
      );
    case 'friegas':
      return (
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-sky-400/35 bg-gradient-to-br from-sky-600/35 via-amber-500/15 to-zinc-950 shadow-lg">
          <div className="grid grid-cols-2 gap-1 -rotate-6">
            {['#f472b6', '#38bdf8', '#4ade80', '#facc15'].map((c, i) => (
              <span key={i} className="flex size-7 items-center justify-center rounded-md border border-white/80 font-mono text-xs font-black text-zinc-900" style={{ background: c }}>
                {[1, 2, 3, 1][i]}
              </span>
            ))}
          </div>
          <span className="absolute right-1.5 bottom-1 text-xl">🧽</span>
        </div>
      );
    case 'trio':
      return (
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-pink-400/35 bg-gradient-to-br from-pink-600/35 via-green-500/15 to-zinc-950 shadow-lg">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="flex h-14 w-10 flex-col items-center justify-center rounded-lg border-2 border-white/90 bg-gradient-to-b from-amber-500 to-amber-800 font-mono text-xl font-black text-white shadow-md"
              style={{ transform: `rotate(${(i - 1) * 10}deg)`, marginLeft: i ? -18 : 0 }}
            >
              7
            </div>
          ))}
        </div>
      );
    case 'jungo':
      return (
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-green-400/35 bg-gradient-to-br from-green-600/35 via-yellow-500/15 to-zinc-950 shadow-lg">
          <div className="flex h-15 w-11 -rotate-10 flex-col items-center justify-center rounded-xl border-2 border-white/85 bg-gradient-to-b from-blue-500 to-blue-800 font-mono text-xl font-black text-white shadow-md">
            7
          </div>
          <div className="-ml-3 flex h-16 w-12 rotate-8 flex-col rounded-xl border-2 border-white bg-gradient-to-b from-teal-600 to-teal-900 text-white shadow-xl">
            <span className="flex flex-1 items-center justify-center font-mono text-sm font-black">7</span>
            <span className="mx-1.5 border-t border-white/60" />
            <span className="flex flex-1 items-center justify-center font-mono text-sm font-black">8</span>
          </div>
        </div>
      );
    case 'siete_media':
      return (
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-amber-400/35 bg-gradient-to-br from-amber-500/30 via-rose-600/20 to-zinc-950 shadow-lg">
          <div className="flex h-15 w-11 -rotate-10 flex-col items-center justify-between rounded-xl border-2 border-amber-700/60 bg-[#fffbeb] p-1 text-amber-900 shadow-md">
            <span className="self-start font-mono text-[9px] font-black">7</span>
            <span className="text-base">🪙</span>
            <span className="self-end font-mono text-[9px] font-black">7</span>
          </div>
          <div className="-ml-2.5 flex h-16 w-12 rotate-10 flex-col items-center justify-between rounded-xl border-2 border-amber-600 bg-[#fef3c7] p-1 text-rose-700 shadow-xl">
            <span className="self-start font-mono text-[8px] font-black">12</span>
            <span className="text-lg">👑</span>
            <span className="self-end font-mono text-[8px] font-black">½</span>
          </div>
        </div>
      );
  }
}

export function ArcadeCoverEditorModal({
  gameId,
  currentCustomSrc,
  catalogDuration,
  open,
  onClose,
}: {
  gameId: ArcadeGameId;
  currentCustomSrc?: string | null;
  /** Duración de la ficha del juego (se muestra si no se pone otra). */
  catalogDuration?: string | null;
  open: boolean;
  onClose: () => void;
}) {
  const meta = ARCADE_GAMES.find((g) => g.id === gameId)!;
  const [image, setImage] = useState(currentCustomSrc ?? '');
  const [duration, setDuration] = useState(() => loadArcadeDurations()[gameId] ?? '');
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Sube o arrastra un archivo de imagen (.jpg, .png, .webp)');
    setBusy(true);
    try {
      // Se guarda con su forma original (sin estirarla); al mostrarla se encaja entera en el recuadro.
      const dataUrl = await prepareImage(file);
      setImage(dataUrl);
      toast.success('Imagen lista: se verá entera en el recuadro');
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await saveArcadeCustomCover(gameId, image.trim() ? image.trim() : null);
      saveArcadeDuration(gameId, duration);
      toast.success(image.trim() ? `Imagen personalizada guardada en «${meta.title}»` : 'Icono 3D original restaurado');
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Portada y duración · ${meta.title}`}
      description="Arrastra o sube cualquier imagen o pega una URL (se verá entera en el recuadro, sin recortarla ni deformarla), o restaura el arte 3D integrado."
      className="max-w-md"
    >
      <form onSubmit={handleSave} className="space-y-3.5 pt-2">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void handleFile(e.dataTransfer.files?.[0]);
          }}
          className={cn(
            'flex items-center gap-4 rounded-2xl border-2 border-dashed p-3.5 transition-colors',
            dragging ? 'border-violet-400 bg-violet-500/15' : 'border-line bg-surface-2/40',
          )}
        >
          <ArcadeGameHeroArt gameId={gameId} customSrc={image.trim() || null} />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-xs font-bold text-zinc-100">Vista previa del icono</p>
            <p className="text-[11px] text-zinc-400">Pincha y arrastra una foto aquí o súbela desde tu dispositivo.</p>
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => fileRef.current?.click()}
                disabled={busy}
              >
                <ImagePlus className="size-3.5" /> Subir imagen
              </Button>
              {image && (
                <Button type="button" size="sm" variant="outline" onClick={() => setImage('')}>
                  <X className="size-3.5" /> Arte 3D original
                </Button>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handleFile(e.target.files?.[0])}
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Upload className="size-4 shrink-0 text-zinc-500" />
          <input
            className="field h-9 flex-1 text-xs"
            placeholder="O pega URL directa de una imagen (https://...)"
            value={image.startsWith('data:') ? '' : image}
            onChange={(e) => setImage(e.target.value)}
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-zinc-300">
          <Clock className="size-4 shrink-0 text-zinc-500" />
          <span className="shrink-0">Duración</span>
          <input
            className="field h-9 flex-1 text-xs"
            placeholder={catalogDuration ? `${catalogDuration} (de su ficha)` : 'Por ejemplo: 20 min'}
            value={duration}
            maxLength={24}
            onChange={(e) => setDuration(e.target.value)}
            aria-label="Duración de la partida"
          />
        </label>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={busy}>
            Guardar
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
