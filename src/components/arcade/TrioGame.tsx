import { ArrowDownToLine, ArrowUpToLine, Bot, Eye, EyeOff, Shuffle, Sparkles, Users } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { clearArcadeSession, loadArcadeSession, saveArcadeSession, TRIO_COLORS } from '../../lib/arcadeStore';
import { haptic, playVictorySound } from '../../lib/sound';
import { clearCpuTimeout, cpuTimeout, cpuDelay, getCpuSpeed } from '../../lib/cpuSpeed';
import { cn } from '../../lib/utils';
import {
  CONNECTIONS,
  chooseSwap,
  cpuReveal,
  cpuSwapPick,
  currentPlayer,
  newGame,
  nextTurn,
  ownerOf,
  reveal,
  swapPending,
  teamIndexOf,
  type TCard,
  type TMode,
  type TSource,
  type TState,
} from '../../games/trio/engine';
import { KitCard, SeatToken } from '../kit/Pieces';
import { Button } from '../ui/Button';
import {
  ArcadeMatchSetupCard,
  ArcadeTopBar,
  ArcadeVictoryBanner,
  playSoftDiceOrCardSound,
  recordArcadeResultInStats,
  type ArcadeSeat,
} from './ArcadeSetupAndFinish';

const GAME = 'trio' as const;

interface Session {
  seats: ArcadeSeat[];
  game: TState | null;
  recordInStats: boolean;
  soundOn: boolean;
}

/** Diseño original de cada carta: color del número, número grande y sus conexiones en las esquinas de abajo. */
function TrioFace({ n }: { n: number }) {
  const conn = CONNECTIONS[n];
  const color = TRIO_COLORS[n];
  const mini = (v: number) => (
    <span className="flex h-3.5 w-2.5 items-center justify-center rounded-[2px] text-[6.5px] font-black text-white ring-1 ring-white/80" style={{ background: TRIO_COLORS[v] }}>
      {v}
    </span>
  );
  return (
    <div className="flex h-full w-full flex-col justify-between p-1 text-white" style={{ background: `linear-gradient(160deg, ${color}, color-mix(in srgb, ${color} 60%, #05060a))` }}>
      <div className="flex justify-between font-mono text-[8px] leading-none font-black">
        <span>{n}</span>
        <span>{n}</span>
      </div>
      <span className="text-center font-mono text-xl leading-none font-black drop-shadow">{n}</span>
      <div className="flex justify-between">
        {conn.length === 2 ? mini(conn[0]) : <span />}
        {conn.length ? mini(conn[conn.length - 1]) : <span />}
      </div>
    </div>
  );
}

function Back() {
  return <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-600 to-slate-900 text-[9px] font-black tracking-widest text-white/80">TRIO</span>;
}

function TCardView({ c, scale = 1, faceDown, onClick, title, highlight }: { c?: TCard | null; scale?: number; faceDown?: boolean; onClick?: () => void; title?: string; highlight?: boolean }) {
  const show = c && !faceDown;
  return (
    <KitCard
      gameId={GAME}
      slot={show ? `num-${c!.n}` : 'back'}
      scale={scale}
      as={onClick ? 'button' : 'div'}
      onClick={onClick}
      aria-label={title ?? (show ? `Carta ${c!.n}` : 'Carta boca abajo')}
      title={title}
      className={cn('shadow-md', onClick && 'cursor-pointer transition-transform hover:-translate-y-1', highlight && 'ring-2 ring-amber-300')}
    >
      {show ? <TrioFace n={c!.n} /> : <Back />}
    </KitCard>
  );
}

/** Carta levantada este turno, en su sitio de la mesa: boca arriba, con el orden en que salió. */
function MarkedCard({ c, order, tone, scale = 1 }: { c: TCard; order: number; tone: 'play' | 'trio' | 'miss'; scale?: number }) {
  const ring = tone === 'trio' ? 'ring-emerald-400' : tone === 'miss' ? 'ring-rose-400' : 'ring-amber-300';
  const bg = tone === 'trio' ? 'bg-emerald-500' : tone === 'miss' ? 'bg-rose-500' : 'bg-amber-400';
  return (
    <motion.div
      initial={{ rotateY: 90, y: 0 }}
      animate={{ rotateY: 0, y: -6 }}
      transition={{ duration: 0.35 }}
      className={cn('relative rounded-md ring-4 ring-offset-2 ring-offset-zinc-950', ring)}
      aria-label={`${order}.ª carta levantada: ${c.n}`}
    >
      <TCardView c={c} scale={scale} />
      <span className={cn('absolute -top-3 -left-3 flex size-7 items-center justify-center rounded-full text-sm font-black text-zinc-950 shadow-lg ring-2 ring-zinc-950', bg)}>{order}</span>
    </motion.div>
  );
}

export function TrioGame({ customCover, onBackToLobby }: { customCover?: string | null; onBackToLobby: () => void }) {
  const savedInit = useMemo(() => loadArcadeSession<Session>(GAME), []);
  const [phase, setPhase] = useState<'setup' | 'options' | 'playing' | 'finished'>('setup');
  const [hasSaved, setHasSaved] = useState(Boolean(savedInit?.state?.game));
  const [seats, setSeats] = useState<ArcadeSeat[]>([]);
  const [game, setGame] = useState<TState | null>(null);
  const [recordInStats, setRecordInStats] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [savedDone, setSavedDone] = useState(false);
  const [mode, setMode] = useState<TMode>('simple');
  const [teams, setTeams] = useState(false);
  /** Con varios humanos, cada uno ve su mano solo tras pulsar «Ver mi mano». */
  const [revealedFor, setRevealedFor] = useState<string | null>(null);

  const names = useMemo(() => Object.fromEntries(seats.map((s) => [s.id, s.name])), [seats]);
  const seatOf = (pid: string) => seats.find((s) => s.id === pid)!;
  const seatIdx = (pid: string) => seats.findIndex((s) => s.id === pid);
  const humans = seats.filter((s) => !s.isCpu);
  const forget = (g: TState) => {
    // Rivales en nivel normal: memoria imperfecta. En experto, lo recuerdan todo (como un buen jugador).
    const normal = seats.some((s) => s.isCpu && s.cpuLevel === 'normal');
    return normal ? 0.35 : 0;
  };

  useEffect(() => {
    if (phase !== 'playing' || !game) return;
    const tr = Object.values(game.trios).flat().length;
    saveArcadeSession<Session>(GAME, `${game.mode === 'spicy' ? 'Picante' : 'Sencillo'}${game.teams ? ' · equipos' : ''} · ${tr} tríos en mesa`, seats.map((s) => s.name).join(', '), {
      seats,
      game,
      recordInStats,
      soundOn,
    });
  }, [phase, game, seats, recordInStats, soundOn]);

  /** Tríos de cada jugador (en equipos, los del equipo). */
  const triosOf = (g: TState, pid: string) => g.trios[ownerOf(g, pid)] ?? [];
  const ranking = useMemo(() => {
    if (!game) return [];
    const winners = new Set(game.winner ? game.order.filter((p) => ownerOf(game, p) === game.winner) : []);
    return seats
      .map((s) => ({ seat: s, total: triosOf(game, s.id).length + (winners.has(s.id) ? 100 : 0) }))
      .sort((a, b) => b.total - a.total)
      .map((r) => ({ ...r, total: r.total % 100 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seats, game]);

  // Fin de la partida
  useEffect(() => {
    if (phase !== 'playing' || game?.phase !== 'over') return;
    clearArcadeSession(GAME);
    setHasSaved(false);
    setPhase('finished');
    if (soundOn) playVictorySound();
    if (recordInStats) {
      const totals = Object.fromEntries(seats.map((s) => [s.id, triosOf(game, s.id).length + (ownerOf(game, s.id) === game.winner ? 100 : 0)]));
      void recordArcadeResultInStats({ catalogGameId: 'trio', winCondition: 'high', seats, finalTotals: totals }).then((id) => id && setSavedDone(true));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, game, seats, soundOn, recordInStats]);

  // CPU: revela cartas, hace sus cambios y pasa el turno tras enseñar las cartas.
  useEffect(() => {
    if (phase !== 'playing' || !game) return;
    if (game.phase === 'swap') {
      const cpuPending = swapPending(game).filter((p) => seatOf(p)?.isCpu);
      if (!cpuPending.length) return;
      const t = cpuTimeout(() => setGame((g) => (g ? cpuPending.reduce((acc, p) => chooseSwap(acc, p, cpuSwapPick(acc, p), names), g) : g)), 500);
      return () => clearCpuTimeout(t);
    }
    if (game.phase === 'turnEnd') {
      // Si el turno era de la CPU, las cartas se quedan a la vista un momento y sigue sola.
      if (!seatOf(currentPlayer(game))?.isCpu) return;
      const t = cpuTimeout(() => setGame((g) => (g ? nextTurn(g, forget(g)) : g)), 3200);
      return () => clearCpuTimeout(t);
    }
    if (game.phase !== 'play' || !seatOf(currentPlayer(game))?.isCpu) return;
    const t = cpuTimeout(() => {
      const src = cpuReveal(game);
      if (!src) return;
      playSoftDiceOrCardSound(soundOn, 'card');
      setGame((g) => (g ? reveal(g, src, names) : g));
    }, 900);
    return () => clearCpuTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, game, names, soundOn]);

  function startNew(c: { seats: ArcadeSeat[]; recordInStats: boolean; soundOn: boolean }) {
    setSeats(c.seats);
    setRecordInStats(c.recordInStats);
    setSoundOn(c.soundOn);
    setSavedDone(false);
    setGame(null);
    setRevealedFor(null);
    setTeams(false);
    setPhase('options');
  }

  function begin(starterIdx: number) {
    const g = newGame(
      seats.map((s) => s.id),
      { mode, teams: teams && (seats.length === 4 || seats.length === 6), starter: seats[starterIdx].id, cpus: seats.filter((s) => s.isCpu).map((s) => s.id) },
    );
    setGame(g);
    setRevealedFor(null);
    setPhase('playing');
  }

  if (phase === 'setup') {
    const saved = hasSaved ? (loadArcadeSession<Session>(GAME)?.summary ?? null) : null;
    return (
      <ArcadeMatchSetupCard
        gameId={GAME}
        customCover={customCover}
        savedSummary={saved}
        maxPlayers={6}
        minPlayers={3}
        onBackToLobby={onBackToLobby}
        onResumeSaved={() => {
          const env = loadArcadeSession<Session>(GAME);
          if (!env?.state?.game) return;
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
            <b>3 a 6 jugadores.</b> Pide la carta más baja o más alta de una mano (también la tuya) o da la vuelta a una del centro, y reúne
            tríos. Con varios jugadores en el mismo dispositivo, cada uno ve su mano en su turno. Cambia el aspecto de las cartas en <b>Piezas</b>.
          </p>
        }
      />
    );
  }

  if (phase === 'options') {
    const canTeams = seats.length === 4 || seats.length === 6;
    const half = seats.length / 2;
    return (
      <div className="card mx-auto max-w-xl space-y-4 p-5">
        <div>
          <p className="text-lg font-extrabold text-zinc-50">Modo de juego</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(['simple', 'spicy'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className={cn('rounded-xl border p-3 text-left text-xs', mode === m ? 'border-violet-400 bg-violet-500/15' : 'border-line bg-surface-2/40')}
              >
                <b className={m === 'simple' ? 'text-emerald-300' : 'text-rose-300'}>{m === 'simple' ? 'SENCILLO' : 'PICANTE'}</b>
                <span className="mt-1 block text-zinc-300">
                  {m === 'simple' ? 'Gana con tres tríos cualesquiera o el trío del 7. Recomendado la primera vez.' : 'Gana con dos tríos conectados (los números de las esquinas de abajo) o el trío del 7.'}
                </span>
              </button>
            ))}
          </div>
        </div>
        {canTeams && (
          <div className="space-y-2">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-surface-2/40 px-3.5 py-2.5 text-xs">
              <span className="pr-2 text-zinc-200">
                <Users className="mr-1 inline size-3.5" /> <b>Variante por equipos</b> (parejas; se reparten todas las cartas y no hay centro)
              </span>
              <input type="checkbox" checked={teams} onChange={(e) => setTeams(e.target.checked)} className="size-4 accent-violet-500" />
            </label>
            {teams && (
              <div className="rounded-xl bg-white/5 p-3 text-xs text-zinc-300">
                <p className="mb-1.5">Los compañeros se sientan uno enfrente del otro:</p>
                <ul className="space-y-0.5">
                  {Array.from({ length: half }, (_, i) => (
                    <li key={i}>
                      Equipo {i + 1}: <b>{seats[i].name}</b> y <b>{seats[i + half].name}</b>
                    </li>
                  ))}
                </ul>
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-2"
                  onClick={() => {
                    const s = [...seats];
                    for (let i = s.length - 1; i > 0; i--) {
                      const j = Math.floor(Math.random() * (i + 1));
                      [s[i], s[j]] = [s[j], s[i]];
                    }
                    setSeats(s);
                  }}
                >
                  <Shuffle className="size-3.5" /> Hacer otras parejas
                </Button>
              </div>
            )}
          </div>
        )}
        <div>
          <p className="text-sm font-extrabold text-zinc-50">¿Quién empieza?</p>
          <p className="text-xs text-zinc-400">Según el reglamento, empieza quien haya comido algo con aguacate más recientemente. Se juega hacia la izquierda.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {seats.map((s, i) => (
              <Button key={s.id} variant="secondary" onClick={() => begin(i)}>
                {s.avatar} {s.name}
              </Button>
            ))}
            <Button onClick={() => begin(Math.floor(Math.random() * seats.length))}>Al azar</Button>
          </div>
        </div>
      </div>
    );
  }

  if (!game) return null;
  const turnPid = currentPlayer(game);
  const turnSeat = seatOf(turnPid);
  const swappers = swapPending(game);
  const humanSwapper = swappers.find((p) => !seatOf(p)?.isCpu) ?? null;
  const actor = game.phase === 'swap' ? humanSwapper : game.phase === 'play' ? turnPid : null;
  const actorSeat = actor ? seatOf(actor) : null;
  const humanActing = Boolean(actorSeat && !actorSeat.isCpu);
  const viewer = humans.length === 1 ? humans[0].id : humanActing ? actor : null;
  const handVisible = Boolean(viewer && (humans.length === 1 || revealedFor === viewer));
  const canPlay = game.phase === 'play' && humanActing;
  const act = (src: TSource) => {
    if (!canPlay) return;
    haptic(12);
    playSoftDiceOrCardSound(soundOn, 'card');
    setGame((g) => (g ? reveal(g, src, names) : g));
  };
  const last = game.lastTurn;
  const shown: { card: TCard; from: string }[] =
    game.phase === 'turnEnd' && last
      ? last.cards.map((card, i) => ({ card, from: last.from?.[i] ?? '' }))
      : game.revealed.map((r) => ({ card: r.card, from: originText(r.from) }));
  /** Dónde se ha levantado cada carta del turno (las del turno en curso o las del que acaba de terminar). */
  const marks: { card: TCard; from: TState['revealed'][number]['from']; order: number }[] =
    game.phase === 'turnEnd' && last?.origins
      ? last.cards.map((card, i) => ({ card, from: last.origins![i], order: i + 1 }))
      : game.revealed.map((r, i) => ({ card: r.card, from: r.from, order: i + 1 }));
  const tone: 'play' | 'trio' | 'miss' = game.phase === 'turnEnd' && last ? (last.result === 'trio' ? 'trio' : 'miss') : 'play';
  const markAtMiddle = (idx: number) => marks.find((m) => m.from.t === 'middle' && m.from.idx === idx);
  const marksOfHand = (pid: string, side: 'low' | 'high') => marks.filter((m) => m.from.t === 'hand' && m.from.pid === pid && m.from.side === side);
  function originText(f: TState['revealed'][number]['from']) {
    if (f.t === 'middle') return `Centro, carta ${f.idx + 1}`;
    return `${f.pid === currentPlayer(game!) ? 'Su mano' : `Mano de ${seatOf(f.pid)?.name ?? ''}`} · ${f.side === 'low' ? 'la más baja' : 'la más alta'}`;
  }

  return (
    <div className="space-y-4">
      <ArcadeTopBar
        gameId={GAME}
        eyebrow={`Trio · modo ${game.mode === 'spicy' ? 'Picante' : 'Sencillo'}${game.teams ? ' · por equipos' : ''}`}
        title={phase === 'finished' ? `🏆 ${game.teams ? 'Ganan' : 'Gana'} ${game.order.filter((p) => ownerOf(game, p) === game.winner).map((p) => names[p]).join(' y ')}` : game.phase === 'swap' ? 'Cambio de cartas entre compañeros' : `Turno de ${turnSeat?.name ?? ''}`}
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((s) => !s)}
        onBackToLobby={onBackToLobby}
        onRestartSetup={() => {
          setHasSaved(Boolean(loadArcadeSession<Session>(GAME)?.state?.game));
          setPhase('setup');
        }}
      />

      {phase === 'finished' && (
        <>
          <p className="text-center text-sm text-amber-200">Han ganado con {game.winReason}.</p>
          <ArcadeVictoryBanner
            ranking={ranking}
            savedToStats={savedDone}
            onRematch={() => startNew({ seats, recordInStats, soundOn })}
            onChangeSetup={() => setPhase('setup')}
            onBackToLobby={onBackToLobby}
          />
        </>
      )}

      {/* Mesa: cartas reveladas este turno y estado */}
      {phase === 'playing' && (
        <div className={cn('card sticky top-2 z-20 space-y-3 p-4', humanActing && 'ring-2 ring-amber-400')} aria-live="polite">
          {game.phase === 'swap' ? (
            <p className="text-sm text-zinc-200">
              {humanSwapper
                ? `${seatOf(humanSwapper).name}: elige en secreto la carta que das a tu compañero (o no cambies). Los cambios se hacen a la vez.`
                : 'Las parejas eligen la carta que se cambian…'}
            </p>
          ) : game.phase === 'turnEnd' && last ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className={cn('text-sm font-bold', last.result === 'trio' ? 'text-emerald-300' : 'text-rose-300')}>
                {last.result === 'trio' ? `🎉 ¡Trío del ${last.cards[0].n} para ${seatOf(last.pid).name}!` : `${seatOf(last.pid).name}: no coincide. Las cartas vuelven a su sitio.`}
              </p>
              {!seatOf(last.pid).isCpu && (
                <Button onClick={() => setGame((g) => (g ? nextTurn(g, forget(g)) : g))}>
                  {game.swap ? 'Seguir (cambio de cartas)' : `Turno de ${seatOf(game.order[(game.turn + 1) % game.order.length]).name}`}
                </Button>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              {turnSeat && <SeatToken gameId={GAME} seatIndex={seatIdx(turnPid)} avatar={turnSeat.avatar} color={turnSeat.color} size="md" />}
              <p className="text-sm text-zinc-200">
                {turnSeat?.isCpu ? (
                  <span className="inline-flex items-center gap-1.5 text-cyan-200">
                    <Bot className="size-4 animate-bounce" /> {turnSeat.name} piensa…
                  </span>
                ) : game.revealed.length ? (
                  `Sigue: revela otra carta que sea un ${game.revealed[game.revealed.length - 1].card.n}.`
                ) : (
                  `${turnSeat?.name}: revela una carta. Pide la más baja o la más alta de una mano (también la tuya) o da la vuelta a una del centro.`
                )}
              </p>
            </div>
          )}
          {shown.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-xs text-zinc-400">{game.phase === 'turnEnd' ? `Cartas que ha levantado ${seatOf(last!.pid).name}:` : `Cartas que lleva ${turnSeat?.name ?? ''}:`}</span>
              <div className="flex flex-wrap items-start gap-3 pt-2 pl-2">
                {shown.map(({ card, from }, i) => (
                  <motion.div
                    key={card.uid}
                    initial={{ rotateY: 90, scale: 0.7 }}
                    animate={{ rotateY: 0, scale: 1 }}
                    transition={{ duration: 0.35 }}
                    className="flex w-[88px] flex-col items-center gap-1 text-center"
                  >
                    <div className="relative">
                      <TCardView c={card} scale={1.5} />
                      <span className="absolute -top-2.5 -left-2.5 flex size-7 items-center justify-center rounded-full bg-amber-400 text-sm font-black text-zinc-950 shadow-lg ring-2 ring-zinc-950">{i + 1}</span>
                    </div>
                    <span className="text-[10px] leading-tight text-zinc-300">
                      {from}
                    </span>
                  </motion.div>
                ))}
              </div>
              {game.phase === 'turnEnd' && last && seatOf(last.pid).isCpu && getCpuSpeed() !== 'manual' && (
                <div className="flex items-center gap-2">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                    <motion.div key={`${game.turn}-${last.cards.length}`} className="h-full bg-cyan-400/70" initial={{ width: '0%' }} animate={{ width: '100%' }} transition={{ duration: cpuDelay(3200) / 1000, ease: 'linear' }} />
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => setGame((g) => (g ? nextTurn(g, forget(g)) : g))}>
                    Seguir
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Centro boca abajo */}
      {phase === 'playing' && game.middle.length > 0 && (
        <div className="card p-3">
          <p className="mb-2 text-xs font-bold text-zinc-300">Centro (boca abajo)</p>
          <div className="flex flex-wrap gap-2 pt-2 pl-2">
            {game.middle.map((c, idx) => {
              const mk = markAtMiddle(idx);
              if (mk) return <MarkedCard key={idx} c={mk.card} order={mk.order} tone={tone} />;
              return c ? (
                <TCardView key={idx} c={c} faceDown onClick={canPlay ? () => act({ t: 'middle', idx }) : undefined} title={`Dar la vuelta a la carta ${idx + 1} del centro`} />
              ) : (
                <div key={idx} className="rounded-md border border-dashed border-white/10" style={{ width: 50, height: 75 }} aria-hidden />
              );
            })}
          </div>
        </div>
      )}

      {/* Jugadores */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {seats.map((s) => {
          const h = game.hands[s.id] ?? [];
          const isTurn = game.phase === 'play' && s.id === turnPid;
          const tr = triosOf(game, s.id);
          const team = teamIndexOf(game, s.id);
          return (
            <div
              key={s.id}
              className={cn(
                'card space-y-2 p-3 transition-shadow',
                isTurn && 'ring-2 ring-pink-500',
                !isTurn && marks.some((m) => m.from.t === 'hand' && m.from.pid === s.id) && 'ring-2 ring-amber-300/70',
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <SeatToken gameId={GAME} seatIndex={seatIdx(s.id)} avatar={s.avatar} color={s.color} size="sm" />
                  <div>
                    <p className="text-sm font-extrabold text-zinc-100">
                      {s.name} {team >= 0 && <span className="rounded bg-white/10 px-1 text-[10px] text-zinc-300">Equipo {team + 1}</span>}
                    </p>
                    <p className="text-[11px] text-zinc-400">{h.length} cartas en la mano</p>
                  </div>
                </div>
                {canPlay && h.length > 0 && (
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="secondary" onClick={() => act({ t: 'hand', pid: s.id, side: 'low' })} aria-label={`Carta más baja de ${s.name}`}>
                      <ArrowDownToLine className="size-3.5" /> Más baja
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => act({ t: 'hand', pid: s.id, side: 'high' })} aria-label={`Carta más alta de ${s.name}`}>
                      <ArrowUpToLine className="size-3.5" /> Más alta
                    </Button>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-end gap-1 pt-2">
                {(() => {
                  const lows = marksOfHand(s.id, 'low');
                  const highs = marksOfHand(s.id, 'high');
                  // Al fallar, las cartas ya han vuelto a la mano: son sus primeras (más bajas) y últimas (más altas).
                  const returned = game.phase === 'turnEnd' && last?.result === 'mismatch';
                  const rest = returned ? h.slice(lows.length, h.length - highs.length) : h;
                  return (
                    <>
                      {lows.map((m) => (
                        <MarkedCard key={`l${m.order}`} c={m.card} order={m.order} tone={tone} scale={0.8} />
                      ))}
                      {rest.map((c, i) => (
                        <TCardView key={c.uid ?? i} c={c} faceDown scale={0.55} />
                      ))}
                      {[...highs].reverse().map((m) => (
                        <MarkedCard key={`h${m.order}`} c={m.card} order={m.order} tone={tone} scale={0.8} />
                      ))}
                    </>
                  );
                })()}
              </div>
              {tr.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300">
                    <Sparkles className="size-3" /> Tríos{team >= 0 ? ' del equipo' : ''}:
                  </span>
                  {tr.map((n, i) => (
                    <div key={i} className="flex">
                      {[0, 1, 2].map((k) => (
                        <div key={k} style={{ marginLeft: k ? -16 : 0 }}>
                          <TCardView c={{ uid: `tr${n}${k}`, n }} scale={0.55} />
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Mano del jugador (solo la ve él) */}
      {phase === 'playing' && viewer && (
        <div className="card space-y-2 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-extrabold text-zinc-100">Tu mano · {seatOf(viewer).name} (de menor a mayor)</p>
            {humans.length > 1 &&
              (handVisible ? (
                <Button size="sm" variant="ghost" onClick={() => setRevealedFor(null)}>
                  <EyeOff className="size-4" /> Ocultar
                </Button>
              ) : (
                <Button size="sm" onClick={() => setRevealedFor(viewer)}>
                  <Eye className="size-4" /> Ver mi mano
                </Button>
              ))}
          </div>
          {!handVisible ? (
            <p className="text-xs text-zinc-400">Pasa el dispositivo a {seatOf(viewer).name} y pulsa «Ver mi mano».</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                {game.hands[viewer].map((c) => (
                  <TCardView
                    key={c.uid}
                    c={c}
                    onClick={game.phase === 'swap' && humanSwapper === viewer ? () => setGame((g) => (g ? chooseSwap(g, viewer, c.uid, names) : g)) : undefined}
                    title={game.phase === 'swap' && humanSwapper === viewer ? `Dar el ${c.n} a mi compañero` : undefined}
                  />
                ))}
                {!game.hands[viewer].length && <span className="text-xs text-zinc-500">No te quedan cartas: sigues jugando con el centro y las manos de los demás.</span>}
              </div>
              {game.phase === 'swap' && humanSwapper === viewer && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-zinc-400">Toca la carta que das a tu compañero, o:</span>
                  <Button size="sm" variant="secondary" onClick={() => setGame((g) => (g ? chooseSwap(g, viewer, null, names) : g))}>
                    No cambiar
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
