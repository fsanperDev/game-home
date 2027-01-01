import { Bot, Flame, Hand, Heart, Layers, Lock, Skull, Target } from 'lucide-react';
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
import { deckPlan } from '../../lib/kit/model';
import { getKit } from '../../lib/kit/store';
import { haptic, playVictorySound } from '../../lib/sound';
import { cn } from '../../lib/utils';
import {
  activePlayers,
  actorOf,
  applyCpu,
  buildDeck,
  bustChance,
  cardName,
  chooseTarget,
  cpuMove,
  currentPlayer,
  defaultCopies,
  giveShield,
  hasShield,
  hit,
  newGame,
  nextRound,
  numbersOf,
  roundScore,
  stay,
  type F7Card,
  type F7State,
} from '../../games/flip7/engine';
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

const GAME = 'flip7' as const;
const SLOT_COLOR = Object.fromEntries(ARCADE_UNIQUE_CARDS.flip7.map((s) => [s.key, s.defaultColor]));

interface Session {
  seats: ArcadeSeat[];
  game: F7State | null;
  recordInStats: boolean;
  soundOn: boolean;
}

/** Copias de cada carta: las del kit (Piezas) o las del reglamento. */
function kitCopies(): (slot: string) => number {
  const plan = new Map(deckPlan(GAME, getKit(GAME)).map((p) => [p.key, p.count]));
  return (slot) => plan.get(slot) ?? defaultCopies(slot);
}

/** Diseño original de cada carta (si no tiene imagen en el kit). */
function CardFace({ c }: { c: F7Card }) {
  const color = SLOT_COLOR[c.slot] ?? '#334155';
  const big = c.kind === 'num' ? String(c.val) : c.kind === 'plus' ? `+${c.val}` : c.kind === 'mult2' ? '×2' : null;
  return (
    <div
      className="flex h-full w-full flex-col items-center justify-between p-1 text-white"
      style={{ background: `linear-gradient(155deg, ${color}, color-mix(in srgb, ${color} 55%, #05060a))` }}
    >
      <span className="self-start font-mono text-[8px] leading-none font-black">{big ?? ''}</span>
      {big !== null ? (
        <span className="font-mono text-lg leading-none font-black">{big}</span>
      ) : (
        <span className="px-0.5 text-center text-[8.5px] leading-tight font-black uppercase">{cardName(c)}</span>
      )}
      <span className="self-end font-mono text-[8px] leading-none font-black">{big ?? ''}</span>
    </div>
  );
}

export function Flip7Game({ customCover, onBackToLobby }: { customCover?: string | null; onBackToLobby: () => void }) {
  const savedInit = useMemo(() => loadArcadeSession<Session>(GAME), []);
  const [phase, setPhase] = useState<'setup' | 'dealer' | 'playing' | 'finished'>('setup');
  const [hasSaved, setHasSaved] = useState(Boolean(savedInit?.state?.game));
  const [cfg, setCfg] = useState(() => loadArcadeGameConfig(GAME));
  useEffect(() => {
    const sync = () => setCfg(loadArcadeGameConfig(GAME));
    window.addEventListener(ARCADE_STORE_EVENT, sync);
    return () => window.removeEventListener(ARCADE_STORE_EVENT, sync);
  }, []);

  const [seats, setSeats] = useState<ArcadeSeat[]>([]);
  const [game, setGame] = useState<F7State | null>(null);
  const [recordInStats, setRecordInStats] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [savedDone, setSavedDone] = useState(false);

  const names = useMemo(() => Object.fromEntries(seats.map((s) => [s.id, s.name])), [seats]);
  const seatOf = (pid: string) => seats.find((s) => s.id === pid)!;
  const seatIdx = (pid: string) => seats.findIndex((s) => s.id === pid);

  useEffect(() => {
    if (phase !== 'playing' || !game) return;
    saveArcadeSession<Session>(GAME, `Ronda ${game.round} · Meta ${game.opts.target} pts`, seats.map((s) => s.name).join(', '), {
      seats,
      game,
      recordInStats,
      soundOn,
    });
  }, [phase, game, seats, recordInStats, soundOn]);

  const ranking = useMemo(
    () => seats.map((s) => ({ seat: s, total: game?.totals[s.id] ?? 0 })).sort((a, b) => b.total - a.total),
    [seats, game],
  );

  // Fin de la partida
  useEffect(() => {
    if (phase !== 'playing' || !game?.gameOver) return;
    clearArcadeSession(GAME);
    setHasSaved(false);
    setPhase('finished');
    if (soundOn) playVictorySound();
    if (recordInStats) {
      void recordArcadeResultInStats({ catalogGameId: 'flip7', winCondition: 'high', seats, finalTotals: game.totals }).then((id) => id && setSavedDone(true));
    }
  }, [phase, game, seats, soundOn, recordInStats]);

  // CPU: su turno y sus decisiones (a quién bloquear, a quién dar la Vida Extra…)
  useEffect(() => {
    if (phase !== 'playing' || !game || game.roundOver) return;
    const actor = actorOf(game);
    if (!actor || !seatOf(actor)?.isCpu) return;
    const t = cpuTimeout(() => {
      const m = cpuMove(game);
      if (m.t === 'hit' || m.t === 'target') playSoftDiceOrCardSound(soundOn, 'card');
      setGame((g) => (g ? applyCpu(g, cpuMove(g), names) : g));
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
    const deck = buildDeck(kitCopies(), cfg.includeActionCards !== false);
    setGame(newGame(seats.map((s) => s.id), { target: cfg.targetScore ?? 200, bonus: cfg.flip7Bonus ?? 15 }, deck, idx));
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
            <b>
              Meta: {cfg.targetScore ?? 200} pts · Flip 7: +{cfg.flip7Bonus ?? 15} pts.
            </b>{' '}
            Bloqueo, Saca Tres y la segunda Vida Extra se juegan sobre quien tú elijas. Cambia el aspecto de las cartas en <b>Piezas</b>.
          </p>
        }
      />
    );
  }

  if (phase === 'dealer') {
    return (
      <div className="card mx-auto max-w-lg space-y-3 p-5 text-center">
        <p className="text-lg font-extrabold text-zinc-50">¿Quién es el Repartidor de la primera ronda?</p>
        <p className="text-xs text-zinc-400">Empieza la persona de su izquierda. Cada ronda, el Repartidor pasa a la izquierda.</p>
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
  const humanTurn = !p && !game.roundOver && turnSeat && !turnSeat.isCpu && game.boards[turnPid].status === 'active';
  const alive = activePlayers(game);

  function promptText(): string {
    if (!p || !chooser) return '';
    if (p.t === 'giveShield') return `${chooser.name} ya tiene una Vida Extra: ¿a quién le da esta?`;
    if (p.card.kind === 'freeze') return `${chooser.name} ha recibido un Bloqueo: ¿a quién se lo juega? Esa persona se planta con lo que tenga.`;
    return `${chooser.name} ha recibido un Saca Tres: ¿quién recibe las 3 cartas?`;
  }

  return (
    <div className="space-y-4">
      <ArcadeTopBar
        gameId={GAME}
        eyebrow={`Flip 7 · Ronda ${game.round}${game.tiebreak ? ' (desempate)' : ''} · Meta ${game.opts.target} pts`}
        title={phase === 'finished' ? `🏆 Ganador: ${ranking[0]?.seat.name}` : game.roundOver ? 'Fin de la ronda' : `Turno de ${turnSeat?.name ?? ''}`}
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((s) => !s)}
        onBackToLobby={onBackToLobby}
        onRestartSetup={() => {
          setHasSaved(Boolean(loadArcadeSession<Session>(GAME)?.state?.game));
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
        <div
          className={cn('card sticky top-2 z-20 flex flex-wrap items-center justify-between gap-3 p-4', humanChoosing && 'ring-2 ring-amber-400')}
          aria-live="polite"
        >
          {game.roundOver ? (
            <>
              <div className="text-sm text-zinc-200">
                <p className="font-extrabold text-zinc-50">Ronda {game.round} terminada</p>
                <p className="text-xs text-zinc-400">{seats.map((s) => `${s.name} +${game.lastRound?.[s.id] ?? 0}`).join(' · ')}</p>
                {game.tiebreak && <p className="text-xs text-amber-200">Empate en cabeza: se juega otra ronda para desempatar.</p>}
              </div>
              <Button onClick={() => setGame((g) => (g ? nextRound(g) : g))}>Siguiente ronda (reparte {seats[(game.dealer + 1) % seats.length].name})</Button>
            </>
          ) : p ? (
            <div className="w-full space-y-2.5">
              <p className={cn('flex items-center gap-1.5 text-sm font-bold', humanChoosing ? 'text-amber-200' : 'text-cyan-200')}>
                {chooser?.isCpu ? <Bot className="size-4 animate-bounce" /> : p.t === 'giveShield' ? <Heart className="size-4" /> : p.card.kind === 'freeze' ? <Lock className="size-4" /> : <Target className="size-4" />}
                {promptText()}
              </p>
              {humanChoosing && (
                <div className="flex flex-wrap gap-2">
                  {p.options.map((pid) => (
                    <Button
                      key={pid}
                      variant="secondary"
                      onClick={() => {
                        haptic(12);
                        setGame((g) => (g ? (p.t === 'giveShield' ? giveShield(g, pid, names) : chooseTarget(g, pid, names)) : g));
                      }}
                    >
                      {seatOf(pid).avatar} {seatOf(pid).name}
                      {pid === p.chooser ? ' (tú)' : ''}
                      <span className="font-mono text-[11px] text-zinc-400">· {roundScore(game.boards[pid], game.opts.bonus)} pts</span>
                    </Button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2.5">
                {turnSeat && <SeatToken gameId={GAME} seatIndex={seatIdx(turnPid)} avatar={turnSeat.avatar} color={turnSeat.color} size="md" />}
                <div>
                  <p className="font-extrabold text-zinc-50">Turno de {turnSeat?.name}</p>
                  <p className="text-xs text-zinc-400">
                    En mesa: <b className="font-mono text-emerald-300">{roundScore(game.boards[turnPid], game.opts.bonus)} pts</b> · Riesgo de fallar:{' '}
                    <b className="font-mono">{Math.round(bustChance(game, turnPid, kitCopies()) * 100)}%</b> · Montón: {game.deck.length} · Siguen jugando: {alive.length}
                  </p>
                </div>
              </div>
              {humanTurn ? (
                <div className="flex gap-2">
                  <Button
                    className="h-11 bg-pink-600 px-5 hover:bg-pink-500"
                    onClick={() => {
                      haptic(14);
                      playSoftDiceOrCardSound(soundOn, 'card');
                      setGame((g) => (g ? hit(g, names) : g));
                    }}
                  >
                    <Layers className="size-4" /> ¡Una más!
                  </Button>
                  <Button variant="secondary" className="h-11 px-5" onClick={() => setGame((g) => (g ? stay(g, names) : g))}>
                    <Hand className="size-4 text-emerald-400" /> Pasar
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
          const isOption = Boolean(humanChoosing && p?.options.includes(s.id));
          const nums = numbersOf(b);
          const extras = b.cards.filter((c) => c.kind !== 'num');
          const renderCard = (c: F7Card) => (
            <motion.div key={c.uid} initial={{ rotateY: 90, scale: 0.85 }} animate={{ rotateY: 0, scale: 1 }} transition={{ duration: 0.22 }} className="shrink-0">
              <KitCard gameId={GAME} slot={b.status === 'busted' ? 'back' : c.slot} label={cardName(c)} aria-label={`${cardName(c)} de ${s.name}`} className="shadow-md">
                {b.status === 'busted' ? (
                  <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-700 to-slate-900 text-white">✕</span>
                ) : (
                  <CardFace c={c} />
                )}
              </KitCard>
            </motion.div>
          );
          return (
            <div
              key={s.id}
              className={cn(
                'card space-y-2.5 p-3.5 transition-all',
                isTurn && 'ring-2 ring-pink-500',
                isOption && 'ring-2 ring-amber-400',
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
                    <p className="text-[10px] text-zinc-400">
                      {new Set(nums.map((c) => c.val)).size}/7 números distintos
                      {hasShield(b) ? ' · ❤️ Vida Extra' : ''}
                    </p>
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
                      <Skull className="size-3" /> Ha fallado
                    </>
                  ) : b.flip7 ? (
                    <>
                      <Flame className="size-3" /> Flip 7
                    </>
                  ) : b.status === 'stayed' ? (
                    'Plantado'
                  ) : (
                    'Jugando'
                  )}{' '}
                  · {roundScore(b, game.opts.bonus)} pts
                </span>
              </div>
              {extras.length > 0 && <div className="flex flex-wrap gap-1.5">{extras.map(renderCard)}</div>}
              <div className="flex min-h-12 flex-wrap gap-1.5">{nums.length ? nums.map(renderCard) : <span className="text-xs text-zinc-500">Sin cartas</span>}</div>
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
