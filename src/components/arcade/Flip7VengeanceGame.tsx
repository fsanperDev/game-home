import { Bot, Flame, Hand, Layers, Skull } from 'lucide-react';
import { clearCpuTimeout, cpuTimeout } from '../../lib/cpuSpeed';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import {
  ARCADE_STORE_EVENT,
  ARCADE_UNIQUE_CARDS,
  clearArcadeSession,
  loadArcadeGameConfig,
  loadArcadeSession,
  saveArcadeSession,
} from '../../lib/arcadeStore';
import { haptic, playVictorySound } from '../../lib/sound';
import { cn } from '../../lib/utils';
import {
  ACTION_NAMES,
  bustChance,
  cardName,
  chooseBrutalFlip7,
  chooseCard,
  chooseTarget,
  cpuDecide,
  cpuWantsHit,
  currentPlayer,
  faceUpCards,
  flip7Count,
  hit,
  isIdle,
  mustHit,
  newGame,
  roundScore,
  startRound,
  stay,
  type VCard,
  type VState,
} from '../../games/flip7v/engine';
import { KitCard, SeatToken } from '../kit/Pieces';
import { Button } from '../ui/Button';
import {
  ArcadeMatchSetupCard,
  ArcadeTopBar,
  ArcadeVictoryBanner,
  LastMoves,
  playSoftDiceOrCardSound,
  recordArcadeResultInStats,
  type ArcadeSeat,
} from './ArcadeSetupAndFinish';

const GAME = 'flip7v' as const;
const SLOT_COLOR = Object.fromEntries(ARCADE_UNIQUE_CARDS.flip7v.map((s) => [s.key, s.defaultColor]));

interface Session {
  seats: ArcadeSeat[];
  game: VState | null;
  recordInStats: boolean;
  soundOn: boolean;
}

/** Diseño original de cada carta (si no tiene imagen en el kit). */
function CardFace({ c }: { c: VCard }) {
  const color = SLOT_COLOR[c.slot] ?? '#334155';
  const big = c.kind === 'num' ? String(c.num) : c.kind === 'mod' ? (c.half ? '÷2' : `−${c.minus}`) : null;
  return (
    <div
      className="flex h-full w-full flex-col items-center justify-between p-1 text-white"
      style={{ background: `linear-gradient(155deg, ${color}, color-mix(in srgb, ${color} 55%, #05060a))` }}
    >
      <span className="self-start font-mono text-[8px] leading-none font-black">{big ?? ''}</span>
      {big !== null ? (
        <span className="font-mono text-lg leading-none font-black">{big}</span>
      ) : (
        <span className="px-0.5 text-center text-[8.5px] leading-tight font-black uppercase">{ACTION_NAMES[c.action!]}</span>
      )}
      <span className="text-[7.5px] leading-none font-bold opacity-90">
        {c.special === 'zero' ? 'Puntúa 0' : c.special === 'unlucky7' ? 'Descarta todo' : c.special === 'lucky13' ? '+1 trece' : ''}
      </span>
    </div>
  );
}

export function Flip7VengeanceGame({ customCover, onBackToLobby }: { customCover?: string | null; onBackToLobby: () => void }) {
  const savedInit = useMemo(() => loadArcadeSession<Session>(GAME), []);
  const [phase, setPhase] = useState<'setup' | 'dealer' | 'playing' | 'finished'>('setup');
  const [hasSaved, setHasSaved] = useState(Boolean(savedInit));
  const [cfg, setCfg] = useState(() => loadArcadeGameConfig(GAME));
  useEffect(() => {
    const sync = () => setCfg(loadArcadeGameConfig(GAME));
    window.addEventListener(ARCADE_STORE_EVENT, sync);
    return () => window.removeEventListener(ARCADE_STORE_EVENT, sync);
  }, []);

  const [seats, setSeats] = useState<ArcadeSeat[]>([]);
  const [game, setGame] = useState<VState | null>(null);
  const [recordInStats, setRecordInStats] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [savedDone, setSavedDone] = useState(false);
  /** Jugador elegido en Robo, Descarte o Intercambio (paso «¿sobre quién?»). */
  const [focusPid, setFocusPid] = useState<string | null>(null);
  useEffect(() => setFocusPid(null), [game?.pending?.t, game?.pending?.chooser, game?.pending && 'first' in game.pending ? game.pending.first?.uid : null]);

  const names = useMemo(() => Object.fromEntries(seats.map((s) => [s.id, s.name])), [seats]);
  const seatOf = (pid: string) => seats.find((s) => s.id === pid)!;
  const seatIdx = (pid: string) => seats.findIndex((s) => s.id === pid);

  useEffect(() => {
    if (phase !== 'playing' || !game) return;
    saveArcadeSession<Session>(
      GAME,
      `Ronda ${game.round} · Meta ${game.opts.target} pts`,
      seats.map((s) => s.name).join(', '),
      { seats, game, recordInStats, soundOn },
    );
  }, [phase, game, seats, recordInStats, soundOn]);

  const ranking = useMemo(
    () => seats.map((s) => ({ seat: s, total: game?.totals[s.id] ?? 0 })).sort((a, b) => b.total - a.total),
    [seats, game],
  );

  // Fin de la partida
  useEffect(() => {
    if (phase !== 'playing' || !game?.gameOver || !game.roundOver) return;
    clearArcadeSession(GAME);
    setHasSaved(false);
    setPhase('finished');
    if (soundOn) playVictorySound();
    if (recordInStats) {
      void recordArcadeResultInStats({ catalogGameId: 'flip7-vengeance', winCondition: 'high', seats, finalTotals: game.totals }).then(
        (id) => id && setSavedDone(true),
      );
    }
  }, [phase, game, seats, soundOn, recordInStats]);

  // CPU
  useEffect(() => {
    if (phase !== 'playing' || !game || game.roundOver) return;
    const p = game.pending;
    if (p) {
      if (!seatOf(p.chooser)?.isCpu) return;
      const t = cpuTimeout(() => setGame((g) => (g ? cpuDecide(g, names) : g)), 900);
      return () => clearCpuTimeout(t);
    }
    if (!isIdle(game)) return;
    const pid = currentPlayer(game);
    if (!seatOf(pid)?.isCpu) return;
    const t = cpuTimeout(() => {
      const wants = cpuWantsHit(game, pid);
      if (wants) playSoftDiceOrCardSound(soundOn, 'card');
      setGame((g) => (g ? (wants ? hit(g, names) : stay(g, names)) : g));
    }, 850);
    return () => clearCpuTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, game, names, soundOn]);

  function startNew(c: { seats: ArcadeSeat[]; recordInStats: boolean; soundOn: boolean }) {
    setSeats(c.seats);
    setRecordInStats(c.recordInStats);
    setSoundOn(c.soundOn);
    setSavedDone(false);
    setGame(null);
    setPhase('dealer');
  }

  function chooseDealer(idx: number) {
    const n = Object.fromEntries(seats.map((s) => [s.id, s.name]));
    setGame(newGame(seats.map((s) => s.id), { target: cfg.targetScore ?? 200, brutal: Boolean(cfg.brutalMode) }, idx, Math.random, n));
    setPhase('playing');
  }

  if (phase === 'setup') {
    const saved = hasSaved ? (loadArcadeSession<Session>(GAME)?.summary ?? null) : null;
    return (
      <ArcadeMatchSetupCard
        gameId={GAME}
        customCover={customCover}
        savedSummary={saved}
        maxPlayers={8}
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
            <b>
              Meta: {cfg.targetScore ?? 200} pts{cfg.brutalMode ? ' · Modo brutal' : ''}.
            </b>{' '}
            El reglamento es para 3 o más jugadores; con menos, intenta llegar a 200 en las mínimas rondas. Cambia el aspecto de las
            108 cartas en <b>Piezas</b>.
          </p>
        }
      />
    );
  }

  if (phase === 'dealer') {
    return (
      <div className="card mx-auto max-w-lg space-y-3 p-5 text-center">
        <p className="text-lg font-extrabold text-zinc-50">¿Quién reparte la primera ronda?</p>
        <p className="text-xs text-zinc-400">Reparte una carta boca arriba a cada jugador empezando por su izquierda. Cada ronda, el mazo pasa a la izquierda.</p>
        <div className="flex flex-wrap justify-center gap-2">
          {seats.map((s, i) => (
            <Button key={s.id} variant="secondary" onClick={() => chooseDealer(i)}>
              {s.avatar} {s.name}
            </Button>
          ))}
          <Button onClick={() => chooseDealer(Math.floor(Math.random() * seats.length))}>Al azar</Button>
        </div>
      </div>
    );
  }

  if (!game) return null;
  const turnPid = currentPlayer(game);
  const turnSeat = seatOf(turnPid);
  const p = game.pending;
  const chooser = p ? seatOf(p.chooser) : null;
  const humanChoosing = Boolean(p && chooser && !chooser.isCpu);
  const humanTurn = isIdle(game) && turnSeat && !turnSeat.isCpu && game.boards[turnPid].status === 'active';
  const pickable = new Set<string>();
  if (humanChoosing && p && (p.t === 'steal' || p.t === 'discard' || p.t === 'swap')) {
    for (const x of faceUpCards(game)) {
      if (p.t === 'steal' && x.pid === p.chooser) continue;
      if (p.t === 'swap' && p.first && x.pid === p.first.pid && x.card.uid !== p.first.uid) continue;
      pickable.add(x.card.uid);
    }
  }
  /** Jugadores con cartas que se pueden elegir ahora. */
  const pickPlayers = humanChoosing && p ? seats.map((x) => x.id).filter((id) => faceUpCards(game).some((x) => x.pid === id && pickable.has(x.card.uid))) : [];
  const focus = focusPid && pickPlayers.includes(focusPid) ? focusPid : pickPlayers.length === 1 ? pickPlayers[0] : null;
  if (focus) for (const x of faceUpCards(game)) if (x.pid !== focus) pickable.delete(x.card.uid);

  function promptText(): string {
    if (!p || !chooser) return '';
    const who = chooser.name;
    if (p.t === 'target') {
      if (p.card.kind === 'mod') return `${who}: ¿a quién le pones ${cardName(p.card)}?`;
      return `${who}: ¿sobre quién juegas ${cardName(p.card)}?`;
    }
    if (p.t === 'steal') return `${who}: Robo, ¿a qué jugador le robas una carta?`;
    if (p.t === 'discard') return `${who}: Descarte, ¿qué jugador descarta una carta? Tú eliges cuál.`;
    if (p.t === 'swap') return p.first ? `${who}: Intercambio, ¿con la carta de qué otro jugador la cambias?` : `${who}: Intercambio, ¿de qué jugador es la primera carta?`;
    return `${who} hizo Flip 7: ¿suma 15 o resta 15 a otro jugador?`;
  }

  return (
    <div className="space-y-4">
      <ArcadeTopBar
        gameId={GAME}
        eyebrow={`Flip 7: With a Vengeance · Ronda ${game.round} · Meta ${game.opts.target} pts${game.opts.brutal ? ' · Brutal' : ''}`}
        title={phase === 'finished' ? `🏆 Ganador: ${ranking[0]?.seat.name}` : game.roundOver ? 'Fin de la ronda' : `Turno de ${turnSeat?.name ?? ''}`}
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
          savedToStats={savedDone}
          onRematch={() => startNew({ seats, recordInStats, soundOn })}
          onChangeSetup={() => setPhase('setup')}
          onBackToLobby={onBackToLobby}
        />
      )}

      {phase === 'playing' && (
        <div className={cn('card sticky top-2 z-20 flex flex-wrap items-center justify-between gap-3 p-4', humanChoosing && 'ring-2 ring-amber-400')} aria-live="polite">
          {game.roundOver ? (
            <>
              <div className="text-sm text-zinc-200">
                <p className="font-extrabold text-zinc-50">Ronda {game.round} terminada</p>
                <p className="text-xs text-zinc-400">
                  {seats.map((s) => { const v = game.lastRound?.[s.id] ?? 0; return `${s.name} ${v >= 0 ? '+' : ''}${v}`; }).join(' · ')}
                </p>
              </div>
              <Button onClick={() => setGame((g) => (g ? startRound(g, false, names) : g))}>Siguiente ronda (reparte {seats[(game.dealer + 1) % seats.length].name})</Button>
            </>
          ) : p ? (
            <div className="w-full space-y-2.5">
              <p className={cn('text-sm font-bold', humanChoosing ? 'text-amber-200' : 'text-cyan-200')}>
                {humanChoosing ? '👉 ' : ''}
                {chooser?.isCpu ? <Bot className="mr-1 inline size-4 animate-bounce" /> : null}
                {promptText()}
              </p>
              {humanChoosing && p.t === 'target' && (
                <div className="flex flex-wrap gap-2">
                  {p.options.map((pid) => (
                    <Button key={pid} variant="secondary" onClick={() => setGame((g) => (g ? chooseTarget(g, pid, names) : g))}>
                      {seatOf(pid).avatar} {seatOf(pid).name}
                      {pid === p.chooser ? ' (tú)' : ''}
                    </Button>
                  ))}
                </div>
              )}
              {humanChoosing && (p.t === 'steal' || p.t === 'discard' || p.t === 'swap') && (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    {pickPlayers.map((pid) => (
                      <Button key={pid} variant={focus === pid ? 'primary' : 'secondary'} aria-pressed={focus === pid} onClick={() => setFocusPid(pid)}>
                        {seatOf(pid).avatar} {seatOf(pid).name}
                        {pid === p.chooser ? ' (tú)' : ''}
                      </Button>
                    ))}
                  </div>
                  {focus && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-zinc-400">¿Qué carta de {seatOf(focus).name}? (también puedes tocarla en la mesa)</span>
                      {faceUpCards(game)
                        .filter((x) => x.pid === focus && pickable.has(x.card.uid))
                        .map((x) => (
                          <Button key={x.card.uid} onClick={() => setGame((g) => (g ? chooseCard(g, focus, x.card.uid, names) : g))}>
                            {cardName(x.card)}
                          </Button>
                        ))}
                    </div>
                  )}
                </div>
              )}
              {humanChoosing && p.t === 'brutalFlip7' && (
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => setGame((g) => (g ? chooseBrutalFlip7(g, { add: true }, names) : g))}>Sumarme +15</Button>
                  {seats
                    .filter((s) => s.id !== p.chooser)
                    .map((s) => (
                      <Button key={s.id} variant="secondary" onClick={() => setGame((g) => (g ? chooseBrutalFlip7(g, { minusTo: s.id }, names) : g))}>
                        −15 a {s.name}
                      </Button>
                    ))}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2.5">
                {turnSeat && <SeatToken gameId={GAME} seatIndex={game.turn} avatar={turnSeat.avatar} color={turnSeat.color} size="md" />}
                <div>
                  <p className="font-extrabold text-zinc-50">Turno de {turnSeat?.name}</p>
                  <p className="text-xs text-zinc-400">
                    En mesa: <b className="font-mono text-emerald-300">{roundScore(game.boards[turnPid], game.opts)} pts</b> · Riesgo de pasarse:{' '}
                    <b className="font-mono">{Math.round(bustChance(game, turnPid) * 100)}%</b> · Mazo: {game.deck.length}
                  </p>
                </div>
              </div>
              {humanTurn ? (
                <div className="flex gap-2">
                  <Button
                    className="h-11 bg-red-600 px-5 hover:bg-red-500"
                    onClick={() => {
                      haptic(14);
                      playSoftDiceOrCardSound(soundOn, 'card');
                      setGame((g) => (g ? hit(g, names) : g));
                    }}
                  >
                    <Layers className="size-4" /> Levantar carta
                  </Button>
                  <Button
                    variant="secondary"
                    className="h-11 px-5"
                    disabled={mustHit(game, turnPid)}
                    title={mustHit(game, turnPid) ? 'Con El Cero tienes que seguir levantando' : undefined}
                    onClick={() => setGame((g) => (g ? stay(g, names) : g))}
                  >
                    <Hand className="size-4 text-emerald-400" /> Plantarse
                  </Button>
                </div>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-bold text-cyan-200">
                  <Bot className="size-4 animate-bounce" /> {turnSeat?.name} piensa…
                </span>
              )}
            </>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {seats.map((s) => {
          const b = game.boards[s.id];
          if (!b) return null;
          const isTurn = !game.roundOver && s.id === turnPid && b.status === 'active';
          const firstUid = b.nums[0]?.uid ?? b.mods[0]?.uid;
          const renderCard = (c: VCard) => {
            const canPick = pickable.has(c.uid);
            const selected = p?.t === 'swap' && p.first?.uid === c.uid;
            return (
              <motion.div
                key={c.uid}
                initial={{ rotateY: 90, scale: 0.85 }}
                animate={{ rotateY: 0, scale: 1, rotate: b.status === 'stayed' && c.uid === firstUid ? 90 : 0 }}
                transition={{ duration: 0.22 }}
                className={cn('shrink-0', b.status === 'stayed' && c.uid === firstUid && 'mx-3')}
              >
                <KitCard
                  as="button"
                  type="button"
                  gameId={GAME}
                  slot={b.status === 'busted' ? 'back' : c.slot}
                  label={cardName(c)}
                  aria-label={`${cardName(c)} de ${s.name}`}
                  disabled={!canPick}
                  onClick={() => canPick && setGame((g) => (g ? chooseCard(g, s.id, c.uid, names) : g))}
                  className={cn('shadow-md', canPick && 'cursor-pointer ring-2 ring-amber-300', selected && 'ring-4 ring-amber-400')}
                >
                  {b.status === 'busted' ? <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-700 to-slate-900 text-white">✕</span> : <CardFace c={c} />}
                </KitCard>
              </motion.div>
            );
          };
          return (
            <div
              key={s.id}
              className={cn(
                'card space-y-2.5 p-3.5 transition-all',
                isTurn && 'ring-2 ring-red-500',
                b.status === 'busted' && 'border-rose-500/40 bg-rose-950/15 opacity-75',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <SeatToken gameId={GAME} seatIndex={seatIdx(s.id)} avatar={s.avatar} color={s.color} size="sm" />
                  <div>
                    <p className="text-sm font-extrabold text-zinc-100">
                      {s.name}{' '}
                      <span className="font-mono text-xs text-zinc-400">
                        ({game.totals[s.id] ?? 0}/{game.opts.target})
                      </span>
                      {seatIdx(s.id) === game.dealer && <span className="ml-1 rounded bg-white/10 px-1 text-[10px] text-zinc-300">Reparte</span>}
                    </p>
                    <p className="text-[10px] text-zinc-400">{flip7Count(b)}/7 para Flip 7</p>
                  </div>
                </div>
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold',
                    b.status === 'busted' ? 'bg-rose-500/20 text-rose-300' : b.flip7 ? 'bg-amber-500/25 text-amber-200' : b.status === 'stayed' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-zinc-200',
                  )}
                >
                  {b.status === 'busted' ? (
                    <>
                      <Skull className="size-3" /> Se pasó
                    </>
                  ) : b.flip7 ? (
                    <>
                      <Flame className="size-3" /> Flip 7
                    </>
                  ) : b.status === 'stayed' ? (
                    'Plantado'
                  ) : (
                    'Activo'
                  )}{' '}
                  · {roundScore(b, game.opts)} pts
                </span>
              </div>
              {b.mods.length > 0 && <div className="flex flex-wrap gap-1.5">{b.mods.map(renderCard)}</div>}
              <div className="flex min-h-12 flex-wrap gap-1.5">{b.nums.length ? b.nums.map(renderCard) : <span className="text-xs text-zinc-500">Sin cartas</span>}</div>
            </div>
          );
        })}
      </div>

      <details className="card p-3 text-xs text-zinc-300">
        <summary className="cursor-pointer font-bold text-zinc-200">Qué ha pasado</summary>
        <ol className="mt-2 max-h-56 space-y-0.5 overflow-y-auto">
          {[...game.log].reverse().map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ol>
      </details>
    </div>
  );
}
