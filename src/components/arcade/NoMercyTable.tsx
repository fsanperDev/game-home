import { Bot, Eye, EyeOff, RotateCcw, RotateCw } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { canPlay, COLOR_LABEL, MERCY, type NCard, type NState } from '../../games/nomercy/engine';
import { cn } from '../../lib/utils';
import { SeatToken } from '../kit/Pieces';
import type { ArcadeSeat } from './ArcadeSetupAndFinish';
import { UNO_HEX, UnoCardView } from './UnoCards';

const GAME = 'nomercy' as const;

/** Ancho de la mesa, para que cartas y fichas crezcan con ella. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(900);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/**
 * Mesa de UNO Show 'Em No Mercy en horizontal: los rivales alrededor con sus cartas en abanico y el
 * número de cartas, el mazo y la pila en el centro con el sentido del juego, y tu mano abajo.
 */
export function NoMercyTable({
  game,
  turn,
  seats,
  viewer,
  handVisible,
  myTurn,
  manyHumans,
  status,
  chooserUi,
  renderCard,
  onPlay,
  onDraw,
  onTake,
  onUno,
  onCatch,
  onReveal,
}: {
  game: NState;
  turn: string;
  seats: ArcadeSeat[];
  viewer: string | null;
  handVisible: boolean;
  myTurn: boolean;
  manyHumans: boolean;
  status: ReactNode;
  chooserUi: ReactNode;
  renderCard: (c: NCard, p: { scale: number; onClick?: () => void; disabled?: boolean }) => ReactNode;
  onPlay: (uid: NCard["uid"]) => void;
  onDraw: () => void;
  onTake: () => void;
  onUno: () => void;
  onCatch: () => void;
  onReveal: (show: boolean) => void;
}) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const s = Math.max(0.55, Math.min(1.6, w / 900));
  const seatOf = (pid: string) => seats.find((x) => x.id === pid)!;
  const seatIdx = (pid: string) => seats.findIndex((x) => x.id === pid);
  const me = viewer ?? seats.find((x) => !x.isCpu)?.id ?? game.order[0];
  // Rivales en el sentido del turno, empezando por el siguiente a ti: de izquierda a derecha por arriba.
  const i0 = game.order.indexOf(me);
  const rivals = game.order.map((_, k) => game.order[(i0 + k + 1) % game.order.length]).filter((p) => p !== me);
  const top = game.discard[game.discard.length - 1];
  const out = (p: string) => game.eliminated.includes(p);
  const hand = game.hands[me] ?? [];
  const fanGap = Math.min(44 * s, (w * 0.6) / Math.max(1, hand.length));

  const badge = (p: string, mine = false) => {
    const n = game.hands[p].length;
    const isTurn = p === turn && game.phase === 'play';
    return (
      <div className={cn('flex flex-col items-center gap-1', out(p) && 'opacity-45 grayscale')}>
        <div
          className={cn(
            'flex items-center gap-1.5 rounded-xl border bg-black/55 py-1 pr-2 pl-1 shadow-lg backdrop-blur',
            isTurn ? 'border-amber-300 ring-2 ring-amber-300/80' : 'border-white/15',
          )}
        >
          <SeatToken gameId={GAME} seatIndex={seatIdx(p)} avatar={seatOf(p).avatar} color={seatOf(p).color} size="sm" />
          <div className="min-w-0 leading-tight">
            <p className="max-w-[7rem] truncate text-[11px] font-bold text-white">
              {seatOf(p).name}
              {seatOf(p).isCpu && <Bot className="ml-0.5 inline size-3 text-cyan-300" />}
            </p>
            <p className="text-[10px] text-zinc-300">
              {out(p) ? 'Fuera por Piedad' : `${n} ${n === 1 ? 'carta' : 'cartas'}${game.scoring ? ` · ${game.scores[p]} pts` : ''}`}
              {n === 1 && game.saidUno[p] ? ' · ¡UNO!' : ''}
            </p>
          </div>
          {!out(p) && (
            <span className={cn('ml-1 rounded-md px-1.5 font-mono text-sm font-black', n >= 20 ? 'bg-rose-500 text-white' : 'bg-white text-zinc-900')} title={`${n} de ${MERCY}`}>
              {n}
            </span>
          )}
        </div>
        {!mine && !out(p) && (
          <div className="flex" style={{ height: 40 * s }}>
            {Array.from({ length: Math.min(n, 12) }, (_, k) => (
              <div key={k} style={{ marginLeft: k ? -22 * s : 0, transform: `rotate(${(k - Math.min(n, 12) / 2) * 3}deg)` }}>
                <UnoCardView gameId={GAME} slot="back" symbol="" label="Carta" faceDown scale={0.52 * s} />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      ref={ref}
      className="relative w-full overflow-hidden rounded-3xl border border-white/10 shadow-2xl"
      style={{
        aspectRatio: '16 / 9',
        width: 'min(100%, calc((var(--gate-h, 100dvh) - var(--gate-reserve, 190px)) * 16 / 9))',
        marginInline: 'auto',
        background: 'radial-gradient(ellipse at 50% 45%, #b91c1c 0%, #7f1d1d 45%, #3b0a0a 100%)',
      }}
    >
      {/* Rivales alrededor de la mesa */}
      {rivals.map((p, k) => {
        const a = Math.PI + ((k + 1) * Math.PI) / (rivals.length + 1);
        const x = 50 + 41 * Math.cos(a);
        const y = 48 + 36 * Math.sin(a);
        return (
          <div key={p} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${x}%`, top: `${Math.max(13, y)}%` }}>
            {badge(p)}
          </div>
        );
      })}

      {/* Centro: mazo, pila y sentido */}
      <div className="absolute top-[41%] left-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className="relative flex items-center justify-center" style={{ width: 200 * s, height: 200 * s }}>
          <div
            className={cn('absolute inset-0 rounded-full border-[6px] border-dashed opacity-80', game.dir === 1 ? 'animate-[spin_12s_linear_infinite]' : 'animate-[spin_12s_linear_infinite_reverse]')}
            style={{ borderColor: UNO_HEX[game.color] }}
            aria-hidden
          />
          <span className="absolute -top-1 right-2 rounded-full bg-black/60 p-1 text-white" title={game.dir === 1 ? 'Sentido horario' : 'Sentido antihorario'}>
            {game.dir === 1 ? <RotateCw className="size-5" /> : <RotateCcw className="size-5" />}
          </span>
          <div className="rotate-[-6deg]">{renderCard(top, { scale: 1.4 * s })}</div>
          <span className="absolute -top-1 left-2 rounded-full px-2 py-0.5 text-[11px] font-black text-white shadow" style={{ background: UNO_HEX[game.color] }}>
            {COLOR_LABEL[game.color]}
          </span>
          {game.pending > 0 && (
            <span className="absolute -right-10 bottom-4 text-3xl font-black text-amber-300 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]" style={{ fontSize: 34 * s }}>
              +{game.pending}
            </span>
          )}
        </div>
      </div>
      <div className="absolute top-[30%] left-[22%] flex flex-col items-center gap-1 text-[10px] font-bold text-white/80">
        <div className="relative" style={{ width: 52 * s, height: 80 * s }}>
          {[0, 1, 2].map((k) => (
            <div key={k} className="absolute" style={{ left: k * 2, top: -k * 2 }}>
              <UnoCardView gameId={GAME} slot="back" symbol="" label="Mazo" faceDown scale={1.02 * s} />
            </div>
          ))}
        </div>
        <span>Mazo: {game.deck.length}</span>
      </div>

      {/* Mensaje del turno */}
      <div className="absolute bottom-[31%] left-1/2 z-[4] w-[46%] -translate-x-1/2 rounded-xl bg-black/55 px-3 py-1 text-center text-[11px] leading-snug text-white backdrop-blur" aria-live="polite">
        {status}
      </div>

      {chooserUi && <div className="absolute top-[47%] left-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-xl bg-black/75 p-2 shadow-xl backdrop-blur">{chooserUi}</div>}

      {/* Tú: abajo a la izquierda */}
      <div className="absolute bottom-2 left-2">{badge(me, true)}</div>

      {/* Tu mano en abanico */}
      <div className="absolute inset-x-0 bottom-1 flex justify-center">
        {handVisible ? (
          <div className="flex items-end">
            {hand.map((c, k) => {
              const playable = myTurn && canPlay(game, c);
              const mid = (hand.length - 1) / 2;
              return (
                <div
                  key={c.uid}
                  className={cn('transition-transform', playable && '-translate-y-3')}
                  style={{ marginLeft: k ? fanGap - 50 * 1.3 * s : 0, transform: `rotate(${(k - mid) * Math.min(3, 30 / Math.max(1, hand.length))}deg)`, zIndex: k }}
                >
                  {renderCard(c, { scale: 1.3 * s, onClick: myTurn ? () => onPlay(c.uid) : undefined, disabled: myTurn && !playable })}
                </div>
              );
            })}
          </div>
        ) : (
          viewer && (
            <button type="button" onClick={() => onReveal(true)} className="mb-3 rounded-xl bg-amber-400 px-4 py-2 text-sm font-black text-zinc-900 shadow-lg">
              <Eye className="mr-1 inline size-4" /> {seatOf(viewer).name}: ver mi mano
            </button>
          )
        )}
      </div>

      {/* Acciones: abajo a la derecha */}
      <div className="absolute right-2 bottom-2 flex max-w-[28%] flex-col items-end gap-1.5">
        {manyHumans && handVisible && (
          <button type="button" onClick={() => onReveal(false)} className="rounded-lg bg-black/60 px-2 py-1 text-[11px] text-white">
            <EyeOff className="mr-1 inline size-3.5" /> Ocultar
          </button>
        )}
        {myTurn && game.pending > 0 && (
          <button type="button" onClick={onTake} className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-black text-white shadow-lg">
            Llevarme las {game.pending}
          </button>
        )}
        {myTurn && game.pending === 0 && (
          <button
            type="button"
            onClick={onDraw}
            className={cn('rounded-xl px-3 py-2 text-xs font-black shadow-lg', hand.some((c) => canPlay(game, c)) ? 'bg-black/60 text-white' : 'bg-amber-400 text-zinc-900')}
          >
            Robar hasta poder jugar
          </button>
        )}
        {viewer && handVisible && (hand.length === 2 || game.unoPending === viewer) && !game.saidUno[viewer] && (
          <button type="button" onClick={onUno} className="rounded-full bg-yellow-300 px-4 py-2 text-sm font-black text-red-700 italic shadow-lg ring-2 ring-red-600">
            ¡UNO!
          </button>
        )}
        {viewer && game.unoPending && game.unoPending !== viewer && (
          <button type="button" onClick={onCatch} className="rounded-xl bg-black/70 px-3 py-1.5 text-[11px] font-bold text-white">
            ¡Pillado! {seatOf(game.unoPending).name} no ha dicho UNO
          </button>
        )}
      </div>
    </div>
  );
}
