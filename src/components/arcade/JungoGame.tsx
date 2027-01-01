import { Bot, Eye, Layers, Trophy } from 'lucide-react';
import { clearCpuTimeout, cpuTimeout } from '../../lib/cpuSpeed';
import { motion } from 'motion/react';
import { Fragment, useEffect, useMemo, useState } from 'react';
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
  beats,
  callJungo,
  cardLabel,
  commonValues,
  cpuStep,
  currentPlayer,
  dealRound,
  discardBeaten,
  discardDrawn,
  drawJungo,
  gameWinner,
  keepDrawn,
  newGame,
  placeBeaten,
  play,
  type JCard,
  type JState,
} from '../../games/jungo/engine';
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

const GAME = 'jungo' as const;
const SLOT_COLOR = Object.fromEntries(ARCADE_UNIQUE_CARDS.jungo.map((s) => [s.key, s.defaultColor]));

interface Session {
  seats: ArcadeSeat[];
  game: JState | null;
  recordInStats: boolean;
  soundOn: boolean;
}

function CardFace({ c }: { c: JCard }) {
  const color = SLOT_COLOR[c.slot] ?? '#334155';
  if (c.vals.length === 2) {
    return (
      <div className="flex h-full w-full flex-col text-white" style={{ background: `linear-gradient(160deg, ${color}, #000)` }}>
        <span className="flex flex-1 items-center justify-center font-mono text-base font-black">{c.vals[0]}</span>
        <span className="mx-1.5 border-t border-white/50" />
        <span className="flex flex-1 items-center justify-center font-mono text-base font-black">{c.vals[1]}</span>
      </div>
    );
  }
  return (
    <div
      className="flex h-full w-full flex-col items-center justify-between p-1 text-white"
      style={{ background: `linear-gradient(155deg, ${color}, color-mix(in srgb, ${color} 55%, #05060a))` }}
    >
      <span className="self-start font-mono text-[9px] leading-none font-black">{c.vals[0]}</span>
      <span className="font-mono text-2xl leading-none font-black">{c.vals[0]}</span>
      <span className="self-end font-mono text-[9px] leading-none font-black">{c.vals[0]}</span>
    </div>
  );
}

function JCardView({ c, selected, onClick, small }: { c: JCard; selected?: boolean; onClick?: () => void; small?: boolean }) {
  return (
    <KitCard
      as="button"
      type="button"
      gameId={GAME}
      slot={c.slot}
      label={cardLabel(c)}
      aria-label={`Carta ${cardLabel(c)}`}
      aria-pressed={selected}
      scale={small ? 0.8 : 1}
      disabled={!onClick}
      onClick={onClick}
      className={cn('shadow-md transition-transform', onClick && 'cursor-pointer hover:-translate-y-1', selected && '-translate-y-2 ring-3 ring-amber-300')}
    >
      <CardFace c={c} />
    </KitCard>
  );
}

function Backs({ n }: { n: number }) {
  return (
    <div className="flex -space-x-7">
      {Array.from({ length: Math.min(n, 12) }, (_, i) => (
        <KitCard key={i} gameId={GAME} slot="back" scale={0.6} className="shadow">
          <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-green-700 to-emerald-950 text-xs">🐒</span>
        </KitCard>
      ))}
    </div>
  );
}

export function JungoGame({ customCover, onBackToLobby }: { customCover?: string | null; onBackToLobby: () => void }) {
  const savedInit = useMemo(() => loadArcadeSession<Session>(GAME), []);
  const [phase, setPhase] = useState<'setup' | 'starter' | 'playing' | 'finished'>('setup');
  const [hasSaved, setHasSaved] = useState(Boolean(savedInit));
  const [cfg, setCfg] = useState(() => loadArcadeGameConfig(GAME));
  useEffect(() => {
    const sync = () => setCfg(loadArcadeGameConfig(GAME));
    window.addEventListener(ARCADE_STORE_EVENT, sync);
    return () => window.removeEventListener(ARCADE_STORE_EVENT, sync);
  }, []);

  const [seats, setSeats] = useState<ArcadeSeat[]>([]);
  const [game, setGame] = useState<JState | null>(null);
  const [recordInStats, setRecordInStats] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [savedDone, setSavedDone] = useState(false);
  // Cartas marcadas una a una (sin rellenar huecos). Solo se pueden jugar si están juntas en la mano.
  const [picked, setPicked] = useState<number[]>([]);
  const setSel = (v: null) => setPicked(v ?? []);
  /** Con varios humanos, la mano solo se ve tras pulsar «Ver mi mano». */
  const [revealedFor, setRevealedFor] = useState<string | null>(null);

  const names = useMemo(() => Object.fromEntries(seats.map((s) => [s.id, s.name])), [seats]);
  const seatOf = (pid: string) => seats.find((s) => s.id === pid)!;
  const humans = seats.filter((s) => !s.isCpu);

  useEffect(() => {
    if (phase !== 'playing' || !game) return;
    saveArcadeSession<Session>(GAME, `Ronda ${game.round} · a ${game.winsNeeded} victorias`, seats.map((s) => s.name).join(', '), {
      seats,
      game,
      recordInStats,
      soundOn,
    });
  }, [phase, game, seats, recordInStats, soundOn]);

  const ranking = useMemo(
    () => seats.map((s) => ({ seat: s, total: game?.wins[s.id] ?? 0 })).sort((a, b) => b.total - a.total),
    [seats, game],
  );

  const actor = game ? (game.pending ? game.pending.pid : currentPlayer(game)) : null;

  useEffect(() => {
    setSel(null);
  }, [actor, game?.pending?.t]);

  // Fin de la partida
  useEffect(() => {
    if (phase !== 'playing' || !game) return;
    const w = gameWinner(game);
    if (!w) return;
    clearArcadeSession(GAME);
    setHasSaved(false);
    setPhase('finished');
    if (soundOn) playVictorySound();
    if (recordInStats) {
      void recordArcadeResultInStats({ catalogGameId: 'jungo', winCondition: 'high', seats, finalTotals: game.wins }).then((id) => id && setSavedDone(true));
    }
  }, [phase, game, seats, soundOn, recordInStats]);

  // CPU
  useEffect(() => {
    if (phase !== 'playing' || !game || game.roundWinner || !actor || !seatOf(actor)?.isCpu) return;
    const t = cpuTimeout(() => {
      playSoftDiceOrCardSound(soundOn, 'card');
      setGame((g) => (g ? cpuStep(g, names) : g));
    }, 850);
    return () => clearCpuTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, game, actor, names, soundOn]);

  function startNew(c: { seats: ArcadeSeat[]; recordInStats: boolean; soundOn: boolean }) {
    setSeats(c.seats);
    setRecordInStats(c.recordInStats);
    setSoundOn(c.soundOn);
    setSavedDone(false);
    setGame(null);
    setRevealedFor(null);
    setPhase('starter');
  }

  function chooseStarter(idx: number) {
    const n = Object.fromEntries(seats.map((s) => [s.id, s.name]));
    if (!game || gameWinner(game)) {
      setGame(newGame(seats.map((s) => s.id), idx, cfg.roundsToWin ?? 2, Math.random, n));
    } else setGame(dealRound(game, idx, Math.random, n));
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
        maxPlayers={5}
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
            <b>2 a 5 jugadores · gana quien gane antes {cfg.roundsToWin ?? 2} rondas.</b> Con varios jugadores humanos en el mismo
            dispositivo, cada uno ve su mano en su turno. Cambia el aspecto de las cartas en <b>Piezas</b>.
          </p>
        }
      />
    );
  }

  if (phase === 'starter') {
    const prev = game?.starter ?? -1;
    return (
      <div className="card mx-auto max-w-lg space-y-3 p-5 text-center">
        <p className="text-lg font-extrabold text-zinc-50">¿Quién empieza{game ? ` la ronda ${game.round + 1}` : ''}?</p>
        <p className="text-xs text-zinc-400">
          {game ? 'El reglamento no dice quién empieza las rondas siguientes: elegidlo vosotros.' : 'Según el reglamento, empieza quien haya comido un plátano más recientemente. Se juega hacia la izquierda.'}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {seats.map((s, i) => (
            <Button key={s.id} variant={i === (prev + 1) % seats.length && game ? 'primary' : 'secondary'} onClick={() => chooseStarter(i)}>
              {s.avatar} {s.name}
            </Button>
          ))}
          <Button variant="secondary" onClick={() => chooseStarter(Math.floor(Math.random() * seats.length))}>
            Al azar
          </Button>
        </div>
      </div>
    );
  }

  if (!game) return null;

  const turnPid = currentPlayer(game);
  const turnSeat = seatOf(turnPid);
  const pend = game.pending;
  const actorSeat = actor ? seatOf(actor) : null;
  const humanActing = Boolean(actorSeat && !actorSeat.isCpu && !game.roundWinner);
  const viewer = humans.length === 1 ? humans[0].id : humanActing ? actor : null;
  const handVisible = Boolean(viewer && (humans.length === 1 || revealedFor === viewer));
  const hand = viewer ? game.hands[viewer] : [];
  const sortedPicked = [...picked].sort((a, b) => a - b);
  const together = sortedPicked.every((v, k) => k === 0 || v === sortedPicked[k - 1] + 1);
  const sel = picked.length && together ? { from: sortedPicked[0], to: sortedPicked[sortedPicked.length - 1] } : null;
  const apart = picked.length > 1 && !together;
  const selCards = sel ? hand.slice(sel.from, sel.to + 1) : [];

  const tapCard = (i: number) => {
    if (!humanActing || viewer !== actor) return;
    if (pend?.t === 'beaten') return;
    setPicked((cur) => (cur.includes(i) ? cur.filter((k) => k !== i) : [...cur, i]));
  };

  // Jugadas posibles con la selección
  const playVals = !pend && sel ? commonValues(selCards).filter((v) => beats(game.table, selCards.length, v)) : [];
  const jungoCards = pend?.t === 'drawn' ? [pend.card, ...selCards] : [];
  const jungoVals = pend?.t === 'drawn' ? commonValues(jungoCards).filter((v) => beats(game.table, jungoCards.length, v)) : [];
  const insertMode = humanActing && (pend?.t === 'beaten' || (pend?.t === 'drawn' && !picked.length));

  const insertAt = (at: number) => {
    haptic(10);
    setGame((g) => (g ? (g.pending?.t === 'beaten' ? placeBeaten(g, at, names) : keepDrawn(g, at, names)) : g));
  };

  return (
    <div className="space-y-4">
      <ArcadeTopBar
        gameId={GAME}
        eyebrow={`Jungo · Ronda ${game.round} · gana quien llegue a ${game.winsNeeded} rondas`}
        title={phase === 'finished' ? `🏆 Ganador: ${ranking[0]?.seat.name}` : game.roundWinner ? `${seatOf(game.roundWinner).name} gana la ronda` : `Turno de ${turnSeat?.name ?? ''}`}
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
          unitLabel="rondas"
          savedToStats={savedDone}
          onRematch={() => startNew({ seats, recordInStats, soundOn })}
          onChangeSetup={() => setPhase('setup')}
          onBackToLobby={onBackToLobby}
        />
      )}

      {/* Rivales */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {seats.map((s, i) => (
          <div key={s.id} className={cn('card flex items-center justify-between gap-2 p-2.5', s.id === turnPid && !game.roundWinner && 'ring-2 ring-green-500')}>
            <div className="flex items-center gap-2">
              <SeatToken gameId={GAME} seatIndex={i} avatar={s.avatar} color={s.color} size="sm" />
              <div>
                <p className="text-sm font-extrabold text-zinc-100">{s.name}</p>
                <p className="text-[11px] text-zinc-400">
                  {game.hands[s.id].length} cartas · <Trophy className="inline size-3 text-amber-300" /> {game.wins[s.id] ?? 0}
                </p>
              </div>
            </div>
            <Backs n={game.hands[s.id].length} />
          </div>
        ))}
      </div>

      {/* Mesa */}
      <div className="card flex flex-wrap items-center gap-4 p-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={!humanActing || Boolean(pend) || viewer !== actor}
            onClick={() => {
              haptic(12);
              playSoftDiceOrCardSound(soundOn, 'card');
              setGame((g) => (g ? drawJungo(g, names) : g));
            }}
            className="text-center disabled:opacity-60"
            aria-label={`Ir al Jungo (${game.deck.length} cartas)`}
          >
            <KitCard gameId={GAME} slot="back" className="shadow-lg">
              <span className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-green-700 to-emerald-950 text-white">
                <span className="text-lg">🐒</span>
                <span className="text-[9px] font-black uppercase">Jungo</span>
              </span>
            </KitCard>
            <span className="text-[10px] text-zinc-400">{game.deck.length} cartas</span>
          </button>
          <div className="text-center text-[10px] text-zinc-400">
            Descarte
            <br />
            <b className="font-mono text-zinc-200">{game.discard.length}</b>
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <p className="mb-1.5 text-xs text-zinc-400">
            {game.table
              ? `Combinación a superar: ${game.table.cards.length} × ${game.table.value} (de ${seatOf(game.table.by).name})`
              : 'Mesa vacía: se puede jugar cualquier carta o grupo de cartas juntas e iguales.'}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {game.table?.cards.map((c) => (
              <motion.div key={c.uid} initial={{ y: -14, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
                <JCardView c={c} />
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* Estado / acciones */}
      {phase === 'playing' && (
        <div className="card space-y-3 p-4" aria-live="polite">
          {game.roundWinner ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-extrabold text-zinc-50">🏆 {seatOf(game.roundWinner).name} se ha quedado sin cartas.</p>
              {!gameWinner(game) && <Button onClick={() => setPhase('starter')}>Siguiente ronda</Button>}
            </div>
          ) : !humanActing ? (
            <p className="inline-flex items-center gap-2 text-sm font-bold text-cyan-200">
              <Bot className="size-4 animate-bounce" /> {actorSeat?.name} está jugando…
            </p>
          ) : !handVisible ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-zinc-200">
                Pasa el dispositivo a <b>{actorSeat?.name}</b>. Los demás, no miréis.
              </p>
              <Button onClick={() => setRevealedFor(actor)}>
                <Eye className="size-4" /> Ver mi mano
              </Button>
            </div>
          ) : pend?.t === 'beaten' ? (
            <div className="space-y-2">
              <p className="text-sm font-bold text-amber-200">
                Superaste la combinación. Mete TODAS sus cartas en tu mano (toca un hueco «+» para la carta {cardLabel(pend.cards[pend.placed])}) o descártalas.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {pend.cards.slice(pend.placed).map((c, i) => (
                  <div key={c.uid} className={cn(i === 0 && 'ring-2 ring-amber-300 rounded-lg')}>
                    <JCardView c={c} small />
                  </div>
                ))}
                {pend.placed === 0 && (
                  <Button variant="secondary" onClick={() => setGame((g) => (g ? discardBeaten(g, names) : g))}>
                    Descartarlas todas
                  </Button>
                )}
              </div>
            </div>
          ) : pend?.t === 'drawn' ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <JCardView c={pend.card} />
                <p className="flex-1 text-sm text-zinc-200">
                  Has robado un <b>{cardLabel(pend.card)}</b>. Toca un hueco «+» de tu mano para meterla, descártala o canta ¡JUNGO! (puedes añadirle cartas juntas
                  del mismo número tocándolas en tu mano).
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => setGame((g) => (g ? discardDrawn(g, names) : g))}>
                  Descartarla
                </Button>
                {jungoVals.map((v) => (
                  <Button
                    key={v}
                    className="bg-green-600 hover:bg-green-500"
                    onClick={() => setGame((g) => (g ? callJungo(g, sel ? sel.from : -1, sel ? sel.to : -1, v, names) : g))}
                  >
                    🐒 ¡JUNGO! {jungoCards.length} × {v}
                  </Button>
                ))}
                {!jungoVals.length && (
                  <span className="self-center text-xs text-zinc-400">
                    {apart ? 'Las cartas que añadas tienen que estar juntas en tu mano.' : sel ? 'Esa combinación no supera la de la mesa.' : 'Sola no supera la mesa.'}
                  </span>
                )}
                {picked.length > 0 && (
                  <Button variant="ghost" onClick={() => setSel(null)}>
                    Quitar selección
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <p className="flex-1 text-sm text-zinc-200">
                Toca las cartas que quieras jugar, una a una. Tienen que estar juntas en tu mano, ser del mismo número y superar la mesa.
              </p>
              {playVals.map((v) => (
                <Button
                  key={v}
                  onClick={() => {
                    haptic(14);
                    playSoftDiceOrCardSound(soundOn, 'card');
                    setGame((g) => (g && sel ? play(g, sel.from, sel.to, v, names) : g));
                  }}
                >
                  Jugar {selCards.length} × {v}
                </Button>
              ))}
              {apart && <span className="text-xs text-amber-200">Las cartas tienen que estar juntas en tu mano (no se puede cambiar su orden).</span>}
              {sel && !playVals.length && <span className="text-xs text-amber-200">Esa selección no se puede jugar.</span>}
              {picked.length > 0 && (
                <Button variant="ghost" onClick={() => setSel(null)}>
                  Quitar selección
                </Button>
              )}
              <Button
                variant="secondary"
                onClick={() => {
                  haptic(12);
                  playSoftDiceOrCardSound(soundOn, 'card');
                  setGame((g) => (g ? drawJungo(g, names) : g));
                }}
              >
                <Layers className="size-4" /> Ir al Jungo
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Mano */}
      {viewer && handVisible && phase === 'playing' && (
        <div className="card space-y-2 p-4">
          <p className="text-xs font-bold text-zinc-300">
            Mano de {seatOf(viewer).name} ({hand.length}) · el orden no se puede cambiar
          </p>
          <div className="flex flex-wrap items-end gap-1">
            {hand.map((c, i) => (
              <Fragment key={c.uid}>
                {insertMode && (
                  <button type="button" onClick={() => insertAt(i)} className="h-14 w-5 rounded-md border border-dashed border-amber-300/70 text-amber-200" aria-label={`Meter la carta en la posición ${i + 1}`}>
                    +
                  </button>
                )}
                <JCardView c={c} selected={picked.includes(i)} onClick={humanActing && viewer === actor && pend?.t !== 'beaten' ? () => tapCard(i) : undefined} />
              </Fragment>
            ))}
            {insertMode && (
              <button type="button" onClick={() => insertAt(hand.length)} className="h-14 w-5 rounded-md border border-dashed border-amber-300/70 text-amber-200" aria-label={`Meter la carta en la posición ${hand.length + 1}`}>
                +
              </button>
            )}
          </div>
        </div>
      )}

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
