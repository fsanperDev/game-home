import { Bot, Crown, FileUp, Handshake, Star } from 'lucide-react';
import { clearCpuTimeout, cpuTimeout } from '../../lib/cpuSpeed';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { clearArcadeSession, loadArcadeSession, saveArcadeSession } from '../../lib/arcadeStore';
import { haptic, playVictorySound } from '../../lib/sound';
import { cn } from '../../lib/utils';
import {
  afterFight,
  alive,
  askRent,
  bid,
  buy,
  chooseFighter,
  chooseRing,
  cpuStep,
  current,
  declineBuy,
  endTurn,
  fight,
  finalScore,
  goBankrupt,
  groupOf,
  jailRoll,
  JAIL_FEE,
  newGame,
  passAuction,
  payDebt,
  payJail,
  player,
  rentOf,
  resolveCard,
  roll,
  rollBlack,
  rollRed,
  rollsBlack,
  sellToBank,
  skipBlack,
  trade,
  useJailCard,
  type GalaxyBoard,
  type GState,
  type SquareDef,
  type TradeSide,
} from '../../games/galaxy/engine';
import { saveBoardFromText, useGalaxyBoard } from '../../games/galaxy/boardStore';
import { ArtImage, SeatToken } from '../kit/Pieces';
import { useKit } from '../../lib/kit/store';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import {
  ArcadeMatchSetupCard,
  ArcadeTopBar,
  ArcadeVictoryBanner,
  LastMoves,
  playSoftDiceOrCardSound,
  recordArcadeResultInStats,
  type ArcadeSeat,
} from './ArcadeSetupAndFinish';

const GAME = 'galaxy' as const;

const GROUP_COLORS: Record<string, string> = {
  marron: '#8b5a2b',
  celeste: '#9fd8ef',
  rosa: '#e91e8c',
  naranja: '#f7941d',
  rojo: '#e3262b',
  amarillo: '#ffd200',
  verde: '#26a63a',
  azul: '#5b8ed6',
};
const groupColor = (c: string) => GROUP_COLORS[c.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')] ?? c;

const SQUARE_LABEL: Record<Exclude<SquareDef['t'], 'lugar'>, string> = {
  go: 'SALIDA',
  jail: 'Cárcel / Solo visitas',
  parking: 'Parking gratuito',
  gotojail: 'Ve a la cárcel',
  ring: 'Anillo estelar amarillo',
  suerte: 'Suerte',
  furia: 'La furia de Bowsy',
  casino: 'El casino de Wart',
  megatripode: 'El Megatrípode',
};
const SQUARE_ICON: Record<SquareDef['t'], string> = {
  go: '🏁',
  jail: '🚔',
  parking: '🅿️',
  gotojail: '👮',
  ring: '💫',
  suerte: '❓',
  furia: '👑',
  casino: '🎰',
  megatripode: '🤖',
  lugar: '',
};
const squareName = (q: SquareDef) => (q.t === 'lugar' ? q.name : (q.t === 'ring' && q.name) || SQUARE_LABEL[q.t]);

interface Session {
  seats: ArcadeSeat[];
  game: GState | null;
  recordInStats: boolean;
  soundOn: boolean;
}

/**
 * Posición en la cuadrícula, como en el tablero real: la SALIDA abajo a la izquierda,
 * se sube por la izquierda, se cruza por arriba, se baja por la derecha y se vuelve por abajo.
 */
function cellPos(i: number, n: number) {
  const side = n / 4;
  const size = side + 1;
  if (i <= side) return { row: size - i, col: 1 };
  if (i <= side * 2) return { row: 1, col: 1 + (i - side) };
  if (i <= side * 3) return { row: 1 + (i - side * 2), col: size };
  return { row: size, col: size - (i - side * 3) };
}

/** Moneda: la imagen del kit si la hay; si no, el emoji. */
function Coin({ kind = 'coin-1', className }: { kind?: 'coin-1' | 'coin-5'; className?: string }) {
  const kit = useKit(GAME);
  const img = kit.tokens.seats[kind]?.image;
  if (!img) return <span className={className}>🪙</span>;
  return <img src={img} alt="" draggable={false} className={cn('inline-block size-[1.1em] object-contain align-[-0.18em]', className)} />;
}

/** Monedas de un jugador en piezas de 5 y de 1 (solo si el kit tiene sus imágenes). */
function CoinPile({ amount }: { amount: number }) {
  const kit = useKit(GAME);
  const c5 = kit.tokens.seats['coin-5']?.image;
  const c1 = kit.tokens.seats['coin-1']?.image;
  if (!c5 || !c1) return null;
  const fives = Math.floor(Math.max(0, amount) / 5);
  const ones = Math.max(0, amount) % 5;
  return (
    <span className="inline-flex items-center gap-1 text-[10px] text-zinc-300" aria-hidden>
      {fives > 0 && (
        <span className="inline-flex items-center">
          {fives}×<img src={c5} alt="" className="ml-0.5 size-4 object-contain" draggable={false} />
        </span>
      )}
      {ones > 0 && (
        <span className="inline-flex items-center">
          {ones}×<img src={c1} alt="" className="ml-0.5 size-4 object-contain" draggable={false} />
        </span>
      )}
    </span>
  );
}

/** Bowsy: la pieza del kit si está; si no, una corona. */
function BowsyPiece({ big }: { big?: boolean }) {
  const kit = useKit(GAME);
  const img = kit.tokens.seats['bowsy']?.image;
  if (!img) return <span className={big ? 'text-2xl drop-shadow' : 'text-[14px]'}>👑</span>;
  return <img src={img} alt="Bowsy" draggable={false} className={cn('object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.7)]', big ? 'h-[62%] max-h-14 w-auto' : 'h-5 w-auto')} />;
}

function BoardImport() {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="card mx-auto max-w-xl space-y-3 p-5 text-sm text-zinc-200">
      <p className="text-lg font-extrabold text-zinc-50">Falta el tablero</p>
      <p>
        Los nombres, precios y alquileres de las casillas, los valores de los Destellos y el texto de las cartas de Suerte y de La furia de
        Bowsy vienen en el tablero y las cartas de tu juego. Importa el fichero con esos datos (te lo preparo a partir de tus fotos).
      </p>
      <p className="text-xs text-zinc-400">Se guarda solo en este dispositivo y en tu copia de seguridad; no se sube al repositorio.</p>
      <input
        ref={ref}
        type="file"
        accept="application/json,.json"
        className="hidden"
        aria-label="Fichero del tablero"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try {
            await saveBoardFromText(await f.text());
            toast.success('Tablero importado');
          } catch (err) {
            toast.error((err as Error).message);
          }
          e.target.value = '';
        }}
      />
      <Button onClick={() => ref.current?.click()}>
        <FileUp className="size-4" /> Importar tablero
      </Button>
    </div>
  );
}

function TradeDialog({ game, seats, onClose, onDone }: { game: GState; seats: ArcadeSeat[]; onClose: () => void; onDone: (g: GState) => void }) {
  const live = seats.filter((s) => !player(game, s.id).bankrupt);
  const [a, setA] = useState(live[0]?.id ?? '');
  const [b, setB] = useState(live[1]?.id ?? '');
  const empty = (): TradeSide => ({ coins: 0, lugares: [], jailCards: 0 });
  const [ga, setGa] = useState<TradeSide>(empty);
  const [gb, setGb] = useState<TradeSide>(empty);
  const seat = (id: string) => seats.find((s) => s.id === id)!;
  const owned = (id: string) => Object.keys(game.owners).map(Number).filter((sq) => game.owners[sq] === id);
  const value = (id: string, g: TradeSide) =>
    g.coins + g.jailCards * 2 + g.lugares.reduce((acc, sq) => acc + (game.board.squares[sq] as { price: number }).price, 0) * (id ? 1 : 1);
  const side = (id: string, g: TradeSide, set: (g: TradeSide) => void) => {
    const p = player(game, id);
    return (
      <div className="space-y-2 rounded-xl border border-line p-2.5">
        <p className="text-xs font-bold text-zinc-300">{seat(id)?.name} da:</p>
        <label className="flex items-center gap-2 text-xs">
          Monedas
          <input type="number" min={0} max={p.coins} value={g.coins} onChange={(e) => set({ ...g, coins: Math.max(0, Math.min(p.coins, Number(e.target.value) || 0)) })} className="field h-8 w-20 font-mono" />
        </label>
        {p.jailCards > 0 && (
          <label className="flex items-center gap-2 text-xs">
            Cartas Quedas libre
            <input type="number" min={0} max={p.jailCards} value={g.jailCards} onChange={(e) => set({ ...g, jailCards: Math.max(0, Math.min(p.jailCards, Number(e.target.value) || 0)) })} className="field h-8 w-16 font-mono" />
          </label>
        )}
        <div className="flex flex-wrap gap-1">
          {owned(id).map((sq) => {
            const q = game.board.squares[sq] as Extract<SquareDef, { t: 'lugar' }>;
            const on = g.lugares.includes(sq);
            return (
              <button
                key={sq}
                type="button"
                onClick={() => set({ ...g, lugares: on ? g.lugares.filter((x) => x !== sq) : [...g.lugares, sq] })}
                className={cn('rounded-lg border px-2 py-1 text-[11px]', on ? 'border-amber-300 bg-amber-500/20' : 'border-line')}
                style={{ borderLeft: `6px solid ${groupColor(q.color)}` }}
              >
                {q.name}
              </button>
            );
          })}
          {!owned(id).length && <span className="text-[11px] text-zinc-500">Sin lugares</span>}
        </div>
      </div>
    );
  };
  const cpuA = seat(a)?.isCpu;
  const cpuB = seat(b)?.isCpu;
  return (
    <Dialog open onClose={onClose} title="Trato entre jugadores" description="Lugares, monedas y cartas de Quedas libre de la cárcel. La cantidad la decidís vosotros.">
      <div className="space-y-3 pt-2">
        <div className="grid grid-cols-2 gap-2">
          {[a, b].map((v, i) => (
            <select key={i} value={v} onChange={(e) => (i ? (setB(e.target.value), setGb(empty())) : (setA(e.target.value), setGa(empty())))} className="field h-9 text-sm">
              {live.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          ))}
        </div>
        {a && b && a !== b && (
          <div className="grid gap-2 sm:grid-cols-2">
            {side(a, ga, setGa)}
            {side(b, gb, setGb)}
          </div>
        )}
        <Button
          disabled={!a || !b || a === b}
          onClick={() => {
            const cpu = cpuA ? a : cpuB ? b : null;
            if (cpu) {
              const gets = cpu === a ? value(b, gb) : value(a, ga);
              const gives = cpu === a ? value(a, ga) : value(b, gb);
              if (gets < gives * 1.2 + 1) return toast.error(`${seat(cpu).name} no acepta el trato.`);
            }
            const next = trade(game, a, b, ga, gb);
            if (next === game) return toast.error('El trato no es válido.');
            onDone(next);
          }}
        >
          <Handshake className="size-4" /> {cpuA || cpuB ? 'Proponer trato' : 'Confirmar trato (aceptado por los dos)'}
        </Button>
      </div>
    </Dialog>
  );
}

export function GalaxyGame({ customCover, onBackToLobby }: { customCover?: string | null; onBackToLobby: () => void }) {
  const { board, loading } = useGalaxyBoard();
  const kit = useKit(GAME);
  const boardPhoto = Boolean(kit.table.art.image);
  const savedInit = useMemo(() => loadArcadeSession<Session>(GAME), []);
  const [phase, setPhase] = useState<'setup' | 'starter' | 'playing' | 'finished'>('setup');
  const [hasSaved, setHasSaved] = useState(Boolean(savedInit));
  const [seats, setSeats] = useState<ArcadeSeat[]>([]);
  const [game, setGame] = useState<GState | null>(null);
  const [recordInStats, setRecordInStats] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [savedDone, setSavedDone] = useState(false);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [starterRolls, setStarterRolls] = useState<Record<string, number> | null>(null);

  const names = useMemo(() => Object.fromEntries(seats.map((s) => [s.id, s.name])), [seats]);
  const seatOf = (pid: string) => seats.find((s) => s.id === pid)!;
  const seatIdx = (pid: string) => seats.findIndex((s) => s.id === pid);
  const isCpu = (pid: string) => Boolean(seatOf(pid)?.isCpu);

  useEffect(() => {
    if (phase !== 'playing' || !game) return;
    saveArcadeSession<Session>(GAME, `Turno de ${names[current(game).id] ?? ''} · Destellos: ${game.pool.length}`, seats.map((s) => s.name).join(', '), {
      seats,
      game,
      recordInStats,
      soundOn,
    });
  }, [phase, game, seats, recordInStats, soundOn, names]);

  const ranking = useMemo(
    () => (game ? seats.map((s) => ({ seat: s, total: player(game, s.id).bankrupt ? 0 : finalScore(game, s.id).total })).sort((a, b) => b.total - a.total) : []),
    [seats, game],
  );

  useEffect(() => {
    if (phase !== 'playing' || game?.phase.t !== 'over') return;
    clearArcadeSession(GAME);
    setHasSaved(false);
    setPhase('finished');
    if (soundOn) playVictorySound();
    if (recordInStats) {
      const totals = Object.fromEntries(ranking.map((r) => [r.seat.id, r.total]));
      void recordArcadeResultInStats({ catalogGameId: 'monopoly-galaxy', winCondition: 'high', seats, finalTotals: totals }).then((id) => id && setSavedDone(true));
    }
  }, [phase, game, seats, soundOn, recordInStats, ranking]);

  // Pasos automáticos (CPU, alquileres que piden las CPU, subastas).
  useEffect(() => {
    if (phase !== 'playing' || !game || game.phase.t === 'over') return;
    const next = cpuStep(game, isCpu, names);
    if (next === game) return;
    const t = cpuTimeout(() => {
      playSoftDiceOrCardSound(soundOn, 'dice');
      setGame(next);
    }, 650);
    return () => clearCpuTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, game, names, soundOn]);

  if (loading) return null;
  if (!board) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={onBackToLobby}>
          ← Salón
        </Button>
        <BoardImport />
      </div>
    );
  }

  function startNew(c: { seats: ArcadeSeat[]; recordInStats: boolean; soundOn: boolean }) {
    setSeats(c.seats);
    setRecordInStats(c.recordInStats);
    setSoundOn(c.soundOn);
    setSavedDone(false);
    setGame(null);
    setStarterRolls(null);
    setPhase('starter');
  }

  if (phase === 'setup') {
    const saved = hasSaved ? (loadArcadeSession<Session>(GAME)?.summary ?? null) : null;
    return (
      <ArcadeMatchSetupCard
        gameId={GAME}
        customCover={customCover}
        savedSummary={saved}
        maxPlayers={6}
        minPlayers={2}
        onBackToLobby={onBackToLobby}
        onResumeSaved={() => {
          const env = loadArcadeSession<Session>(GAME);
          if (!env?.state.game) return;
          setSeats(env.state.seats);
          setGame(env.state.game);
          setRecordInStats(env.state.recordInStats);
          setSoundOn(env.state.soundOn);
          setPhase('playing');
        }}
        onDiscardSaved={() => {
          clearArcadeSession(GAME);
          setHasSaved(false);
        }}
        onStartNew={startNew}
        rulesHighlight={
          <p>
            <b>2 a 6 jugadores · 30 monedas cada uno.</b> Gana quien tenga más monedas cuando se acaben los Destellos o el único que conserve
            monedas.
          </p>
        }
      />
    );
  }

  if (phase === 'starter') {
    const ids = seats.map((s) => s.id);
    return (
      <div className="card mx-auto max-w-lg space-y-3 p-5 text-center">
        <p className="text-lg font-extrabold text-zinc-50">¿Quién empieza?</p>
        <p className="text-xs text-zinc-400">Todos tiran el dado rojo: empieza quien saque más (si hay empate, repiten los empatados).</p>
        {starterRolls && (
          <p className="text-sm text-zinc-200">
            {seats.map((s) => `${s.name}: ${starterRolls[s.id] ?? '—'}`).join(' · ')}
          </p>
        )}
        <Button
          onClick={() => {
            let contenders = ids;
            const shown: Record<string, number> = {};
            for (;;) {
              const r = Object.fromEntries(contenders.map((id) => [id, roll()]));
              Object.assign(shown, r);
              const best = Math.max(...Object.values(r));
              contenders = contenders.filter((id) => r[id] === best);
              if (contenders.length === 1) break;
            }
            setStarterRolls(shown);
            const starter = ids.indexOf(contenders[0]);
            setGame(newGame(board, ids, starter, Math.random, names));
            toast.success(`Empieza ${seatOf(contenders[0]).name}`);
            setTimeout(() => setPhase('playing'), 900);
          }}
        >
          Tirar el dado rojo
        </Button>
      </div>
    );
  }

  if (!game) return null;
  const n = game.board.squares.length;
  const size = n / 4 + 1;
  // Esquinas ≈1,7 veces más anchas que las casillas, como en el tablero de cartón.
  const photoTracks = `1.7fr repeat(${n / 4 - 1}, 1fr) 1.7fr`;
  const cur = current(game);
  const curSeat = seatOf(cur.id);
  const ph = game.phase;
  const humanTurn = !curSeat.isCpu && ph.t !== 'over';
  const act = (fn: (g: GState) => GState) => {
    haptic(12);
    setGame((g) => (g ? fn(g) : g));
  };

  const debtor = ph.t === 'debt' ? player(game, ph.debtor) : null;
  const humanDebtor = debtor && !isCpu(debtor.id);
  const auctionHumans = ph.t === 'auction' ? alive(game).filter((p) => !isCpu(p.id) && !ph.passed.includes(p.id) && ph.bidder !== p.id) : [];

  return (
    <div className="space-y-4">
      <ArcadeTopBar
        gameId={GAME}
        eyebrow={`Monopoly Super Mario Galaxy · Destellos por coger: ${game.pool.length}`}
        title={phase === 'finished' ? `🏆 Ganador: ${ranking[0]?.seat.name}` : `Turno de ${curSeat.name}`}
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((s) => !s)}
        onBackToLobby={onBackToLobby}
        onRestartSetup={() => {
          setHasSaved(Boolean(loadArcadeSession(GAME)));
          setPhase('setup');
        }}
      />

      {phase === 'playing' && game && <LastMoves log={game.log} />}

      {phase === 'finished' && (
        <ArcadeVictoryBanner
          ranking={ranking}
          unitLabel="monedas"
          savedToStats={savedDone}
          onRematch={() => startNew({ seats, recordInStats, soundOn })}
          onChangeSetup={() => setPhase('setup')}
          onBackToLobby={onBackToLobby}
        />
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* Tablero */}
        {boardPhoto ? (
          <div className="card overflow-x-auto p-1.5">
            <div
              className="relative mx-auto aspect-square w-full min-w-[520px] max-w-[min(100%,calc(100vh-7rem))] overflow-hidden rounded-lg"
              data-galaxy-board="photo"
              style={{ background: kit.table.art.color ?? '#000' }}
            >
              <ArtImage art={{ fit: 'fill', ...kit.table.art }} />
              {kit.table.dim > 0 && <div className="pointer-events-none absolute inset-0" style={{ background: `rgba(0,0,0,${kit.table.dim / 100})` }} />}
              <div
                className="absolute inset-0 grid"
                style={{ gridTemplateColumns: photoTracks, gridTemplateRows: photoTracks }}
              >
                {game.board.squares.map((q, i) => {
                  const { row, col } = cellPos(i, n);
                  const owner = game.owners[i];
                  const here = game.players.filter((p) => !p.bankrupt && p.pos === i);
                  const isCur = !cur.bankrupt && cur.pos === i;
                  const full = owner && q.t === 'lugar' && groupOf(game, i).every((k) => game.owners[k] === owner);
                  return (
                    <div
                      key={i}
                      style={{ gridRow: row, gridColumn: col }}
                      title={squareName(q) + (q.t === 'lugar' ? ` · precio ${q.price} · alquiler ${owner ? rentOf(game, i) : q.rent}` : '') + (owner ? ` · de ${seatOf(owner).name}` : '')}
                      className={cn('relative flex items-center justify-center', isCur && phase === 'playing' && 'ring-2 ring-yellow-300 ring-inset')}
                    >
                      {owner && (
                        <span
                          className="absolute top-0.5 left-0.5 flex min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white shadow ring-2 ring-white"
                          style={{ background: seatOf(owner).color }}
                        >
                          {rentOf(game, i)}
                          {full ? '×2' : ''}
                        </span>
                      )}
                      <div className="flex max-w-full flex-wrap items-center justify-center gap-0.5">
                        {here.map((p) => (
                          <span key={p.id} title={seatOf(p.id).name + (p.inJail ? ' (en la cárcel)' : '')} className={cn('drop-shadow-[0_2px_2px_rgba(0,0,0,0.8)]', p.inJail && 'opacity-70 grayscale')}>
                            <SeatToken gameId={GAME} seatIndex={seatIdx(p.id)} avatar={seatOf(p.id).avatar} color={seatOf(p.id).color} size="sm" />
                          </span>
                        ))}
                      </div>
                      {game.bowsy.pos === i && (
                        <span title={'Bowsy' + (game.bowsy.paused ? ' (derrotado, esperando)' : '')} className={cn('absolute inset-0 flex items-end justify-center pb-0.5', game.bowsy.paused && 'opacity-50')}>
                          <BowsyPiece big />
                        </span>
                      )}
                    </div>
                  );
                })}
                {/* Centro: estado de la partida sobre la ilustración */}
                <div className="pointer-events-none flex items-end justify-center p-2" style={{ gridRow: `2 / ${size}`, gridColumn: `2 / ${size}` }}>
                  <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl bg-black/65 px-3 py-1.5 text-[11px] text-zinc-100 backdrop-blur-sm">
                    <span>
                      <Star className="inline size-3 text-yellow-300" /> Destellos en la SALIDA: {game.pool.length}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <BowsyPiece /> {squareName(game.board.squares[game.bowsy.pos])}
                      {game.bowsy.paused ? ' (esperando)' : ''}
                    </span>
                    {(game.dice.red || game.dice.black) && (
                      <span className="flex gap-1 text-base">
                        {game.dice.black && <span className="rounded-md bg-black px-1.5 font-mono text-red-400 ring-1 ring-white/30">{game.dice.black}</span>}
                        {game.dice.red && <span className="rounded-md bg-red-600 px-1.5 font-mono text-white">{game.dice.red}</span>}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
        <div className="card overflow-x-auto p-2">
          <div className="grid min-w-[560px] gap-0.5" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${size}, minmax(58px, auto))` }}>
            {game.board.squares.map((q, i) => {
              const { row, col } = cellPos(i, n);
              const owner = game.owners[i];
              const here = game.players.filter((p) => !p.bankrupt && p.pos === i);
              const corner = i % (n / 4) === 0;
              return (
                <div
                  key={i}
                  style={{ gridRow: row, gridColumn: col }}
                  title={squareName(q)}
                  className={cn('relative flex flex-col overflow-hidden rounded-md border border-white/10 bg-surface-2/70 p-0.5 text-[9px] leading-tight text-zinc-200', corner && 'bg-surface-3/70 font-bold')}
                >
                  {q.t === 'lugar' && <div className="h-1.5 rounded-sm" style={{ background: groupColor(q.color) }} />}
                  <span className="line-clamp-2 px-0.5">
                    {SQUARE_ICON[q.t]} {squareName(q)}
                  </span>
                  {q.t === 'lugar' && (
                    <span className="px-0.5 font-mono text-[9px] text-amber-200">
                      {q.price}<Coin /> · {owner ? rentOf(game, i) : q.rent}
                    </span>
                  )}
                  {owner && <span className="absolute right-0.5 bottom-0.5 size-2.5 rounded-full ring-1 ring-white" style={{ background: seatOf(owner).color }} title={`De ${seatOf(owner).name}`} />}
                  <div className="mt-auto flex flex-wrap gap-0.5">
                    {here.map((p) => (
                      <span key={p.id} title={seatOf(p.id).name + (p.inJail ? ' (en la cárcel)' : '')} className={cn('text-[13px]', p.inJail && 'opacity-60')}>
                        {seatOf(p.id).avatar}
                      </span>
                    ))}
                    {game.bowsy.pos === i && (
                      <span title="Bowsy">
                        <BowsyPiece />
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
            {/* Centro */}
            <div className="flex flex-col items-center justify-center gap-2 p-3 text-center" style={{ gridRow: `2 / ${size}`, gridColumn: `2 / ${size}` }}>
              <p className="text-xs font-bold tracking-widest text-violet-200 uppercase">Super Mario Galaxy</p>
              <div className="flex gap-3 text-[11px] text-zinc-300">
                <span className="rounded-lg border border-line bg-surface px-2 py-1">❓ Suerte</span>
                <span className="rounded-lg border border-line bg-surface px-2 py-1">👑 La furia de Bowsy</span>
              </div>
              <p className="text-[11px] text-zinc-400">
                <Star className="inline size-3 text-yellow-300" /> Destellos en la SALIDA: {game.pool.length}
              </p>
              <p className="text-[11px] text-zinc-400">
                Bowsy: {squareName(game.board.squares[game.bowsy.pos])}
                {game.bowsy.paused ? ' (derrotado, esperando)' : ''}
              </p>
              {(game.dice.red || game.dice.black) && (
                <div className="flex gap-2 text-2xl">
                  {game.dice.black && <span className="rounded-lg bg-black px-2 font-mono text-red-400">{game.dice.black}</span>}
                  {game.dice.red && <span className="rounded-lg bg-red-600 px-2 font-mono text-white">{game.dice.red}</span>}
                </div>
              )}
            </div>
          </div>
        </div>
        )}

        {/* Panel */}
        <div className="space-y-3">
          {phase === 'playing' && (
            <div className="card space-y-2.5 p-4" aria-live="polite">
              <div className="flex items-center gap-2">
                <SeatToken gameId={GAME} seatIndex={seatIdx(cur.id)} avatar={curSeat.avatar} color={curSeat.color} size="sm" />
                <p className="font-extrabold text-zinc-50">
                  {curSeat.name}
                  {cur.inJail ? ' · en la cárcel' : ''}
                </p>
              </div>

              {game.rent && !isCpu(game.rent.owner) && (
                <Button className="w-full bg-amber-500 text-black hover:bg-amber-400" onClick={() => act((g) => askRent(g, names))}>
                  {seatOf(game.rent.owner).name}: pedir el alquiler ({game.rent.amount}) a {seatOf(game.rent.payer).name}
                </Button>
              )}

              {ph.t === 'debt' && debtor && (
                <div className="space-y-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm">
                  <p>
                    <b>{seatOf(debtor.id).name}</b> debe {ph.amount} monedas y tiene {debtor.coins}. Vende lugares a la Banca por el precio de su casilla o declárate en
                    bancarrota.
                  </p>
                  {humanDebtor && (
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" disabled={debtor.coins < ph.amount} onClick={() => act((g) => payDebt(g, names))}>
                        Pagar
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => act((g) => goBankrupt(g, names))}>
                        Bancarrota
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {ph.t === 'auction' && (
                <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
                  <p>
                    🔨 Subasta de <b>{squareName(game.board.squares[ph.square])}</b>: puja actual {ph.high}
                    {ph.bidder ? ` (${seatOf(ph.bidder).name})` : ''}.
                  </p>
                  {auctionHumans.map((p) => (
                    <div key={p.id} className="flex flex-wrap items-center gap-1.5">
                      <span className="w-24 truncate text-xs">{seatOf(p.id).name}</span>
                      {[1, 5].map((inc) => (
                        <Button key={inc} size="sm" variant="secondary" disabled={p.coins < ph.high + inc} onClick={() => act((g) => bid(g, p.id, ph.high + inc, names))}>
                          +{inc}
                        </Button>
                      ))}
                      <Button size="sm" variant="ghost" onClick={() => act((g) => passAuction(g, p.id, names))}>
                        Paso
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              {!humanTurn && ph.t !== 'over' && ph.t !== 'debt' && ph.t !== 'auction' && (
                <p className="inline-flex items-center gap-2 text-sm font-bold text-cyan-200">
                  <Bot className="size-4 animate-bounce" /> {curSeat.name} está jugando…
                </p>
              )}

              {humanTurn && ph.t === 'start' && cur.inJail && (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" disabled={cur.coins < JAIL_FEE} onClick={() => act((g) => payJail(g, names))}>
                    Pagar {JAIL_FEE} moneda
                  </Button>
                  {cur.jailCards > 0 && (
                    <Button size="sm" variant="secondary" onClick={() => act((g) => useJailCard(g, names))}>
                      Usar Quedas libre
                    </Button>
                  )}
                  <Button size="sm" variant="secondary" onClick={() => act((g) => jailRoll(g, roll(), roll(), names))}>
                    Intentar dobles ({cur.jailTries + 1}/3)
                  </Button>
                </div>
              )}
              {humanTurn && ph.t === 'start' && !cur.inJail && (
                <Button className="w-full" onClick={() => act((g) => (rollsBlack(g) ? rollBlack(g, roll(), names) : skipBlack(g)))}>
                  {rollsBlack(game) ? '⚫ Tirar el dado negro (Bowsy)' : 'Bowsy espera en la SALIDA: tirar solo el rojo'}
                </Button>
              )}
              {humanTurn && ph.t === 'chooseFighter' && (
                <div className="space-y-1.5">
                  <p className="text-sm">Bowsy se ha parado donde hay varios jugadores: ¿quién combate?</p>
                  <div className="flex flex-wrap gap-2">
                    {ph.options.map((id) => (
                      <Button key={id} size="sm" variant="secondary" onClick={() => act((g) => chooseFighter(g, id))}>
                        {seatOf(id).name}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
              {ph.t === 'fight' && (!isCpu(ph.fighter) || humanTurn) && (
                <Button className="w-full bg-red-600 hover:bg-red-500" onClick={() => act((g) => fight(g, roll(), roll(), names))}>
                  <Crown className="size-4" /> {seatOf(ph.fighter).name} combate contra Bowsy: tirar los dos dados
                </Button>
              )}
              {ph.t === 'fightResult' && humanTurn && (
                <div className="space-y-2 text-sm">
                  <p>
                    Rojo {ph.red} · Negro {ph.black}: {ph.bowsyWon ? `¡Bowsy gana! ${seatOf(ph.fighter).name} va a la cárcel.` : `¡${seatOf(ph.fighter).name} derrota a Bowsy y cobra 2!`}
                  </p>
                  <Button onClick={() => act(afterFight)}>Seguir</Button>
                </div>
              )}
              {humanTurn && ph.t === 'red' && (
                <Button className="w-full bg-red-600 hover:bg-red-500" onClick={() => act((g) => rollRed(g, roll(), names))}>
                  🔴 Tirar el dado rojo
                </Button>
              )}
              {humanTurn && ph.t === 'buy' && (
                <div className="space-y-2 text-sm">
                  <p>
                    {squareName(game.board.squares[ph.square])} no tiene dueño: precio {(game.board.squares[ph.square] as { price: number }).price}, alquiler{' '}
                    {(game.board.squares[ph.square] as { rent: number }).rent}.
                  </p>
                  <div className="flex gap-2">
                    <Button onClick={() => act((g) => buy(g, names))}>Comprar</Button>
                    <Button variant="secondary" onClick={() => act((g) => declineBuy(g, names))}>
                      Subastar
                    </Button>
                  </div>
                </div>
              )}
              {humanTurn && ph.t === 'ring' && (
                <div className="space-y-2 text-sm">
                  <p>💫 Anillo estelar: puedes avanzar a cualquier casilla hasta el siguiente anillo, o quedarte.</p>
                  <div className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
                    {ph.options.map((i) => (
                      <Button key={i} size="sm" variant="secondary" onClick={() => act((g) => chooseRing(g, i, names))}>
                        {squareName(game.board.squares[i])}
                        {game.owners[i] ? ` (${seatOf(game.owners[i]).name})` : ''}
                      </Button>
                    ))}
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => act((g) => chooseRing(g, null, names))}>
                    Quedarme aquí
                  </Button>
                </div>
              )}
              {humanTurn && ph.t === 'card' && (
                <div className="space-y-2 text-sm">
                  <p className="rounded-xl border border-violet-400/40 bg-violet-500/10 p-3">
                    <b>{ph.deck === 'suerte' ? '❓ Suerte' : '👑 La furia de Bowsy'}:</b> {game.board[ph.deck][ph.card].text}
                  </p>
                  {game.board[ph.deck][ph.card].effects.some((e) => e.t === 'manual') && <p className="text-xs text-amber-200">Esta carta se resuelve a mano entre los jugadores.</p>}
                  <Button onClick={() => act((g) => resolveCard(g, names))}>Hacer lo que dice</Button>
                </div>
              )}
              {humanTurn && ph.t === 'end' && (
                <Button className="w-full" onClick={() => act((g) => endTurn(g, names))}>
                  Terminar turno
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => setTradeOpen(true)}>
                <Handshake className="size-4" /> Trato entre jugadores
              </Button>
            </div>
          )}

          {/* Jugadores */}
          {seats.map((s) => {
            const p = player(game, s.id);
            const mine = Object.keys(game.owners).map(Number).filter((sq) => game.owners[sq] === s.id);
            return (
              <div key={s.id} className={cn('card space-y-1.5 p-3', p.bankrupt && 'opacity-50', s.id === cur.id && 'ring-2 ring-violet-500')}>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-bold">
                    {s.avatar} {s.name}
                    {p.inJail ? ' 🚔' : ''}
                    {p.bankrupt ? ' · bancarrota' : ''}
                  </span>
                  <span className="flex items-center gap-2">
                    <CoinPile amount={p.coins} />
                    <span className="font-mono text-amber-200">
                      {p.coins} <Coin />
                    </span>
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400">
                  ⭐ {p.destellos.length} Destellos{p.jailCards ? ` · 🗝️ ${p.jailCards} Quedas libre` : ''}
                </p>
                {mine.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {mine.map((sq) => {
                      const q = game.board.squares[sq] as Extract<SquareDef, { t: 'lugar' }>;
                      const full = groupOf(game, sq).every((i) => game.owners[i] === s.id);
                      return (
                        <span key={sq} className="inline-flex items-center gap-1 rounded-md border border-line px-1.5 py-0.5 text-[10px]" style={{ borderLeft: `5px solid ${groupColor(q.color)}` }}>
                          {q.name}
                          {full ? ' ×2' : ''}
                          {!s.isCpu && phase === 'playing' && (
                            <button type="button" className="text-zinc-400 underline" onClick={() => act((g) => sellToBank(g, s.id, sq, names))} title={`Vender a la Banca por ${q.price}`}>
                              vender
                            </button>
                          )}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          <details className="card p-3 text-xs text-zinc-300">
            <summary className="cursor-pointer font-bold text-zinc-200">Qué ha pasado</summary>
            <ol className="mt-2 max-h-56 space-y-0.5 overflow-y-auto">
              {[...game.log].reverse().map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ol>
          </details>
        </div>
      </div>

      {tradeOpen && <TradeDialog game={game} seats={seats} onClose={() => setTradeOpen(false)} onDone={(g) => (setGame(g), setTradeOpen(false))} />}
    </div>
  );
}

export type { GalaxyBoard };
