import { Bot, Eye, EyeOff } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { clearArcadeSession, loadArcadeSession, saveArcadeSession } from '../../lib/arcadeStore';
import { cpuDelay } from '../../lib/cpuSpeed';
import { haptic, playVictorySound } from '../../lib/sound';
import { cn } from '../../lib/utils';
import {
  allBid,
  cardLabel,
  cardsForHand,
  continueAfterTrick,
  cpuBid,
  cpuPlay,
  currentPlayer,
  GHOST,
  legalCards,
  newGame,
  nextHand,
  play,
  revealBids,
  setBid,
  setCannon,
  winners,
  type KCard,
  type KOptions,
  type KState,
  type Scoring,
} from '../../games/skullking/engine';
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

const GAME = 'skullking' as const;

interface Session {
  seats: ArcadeSeat[];
  game: KState | null;
  recordInStats: boolean;
  soundOn: boolean;
}

const SUIT_STYLE: Record<string, { bg: string; icon: string }> = {
  green: { bg: '#16a34a', icon: '🦜' },
  yellow: { bg: '#ca8a04', icon: '💰' },
  purple: { bg: '#7c3aed', icon: '🗺' },
  black: { bg: '#111827', icon: '🏴‍☠️' },
};
const SP_STYLE: Record<string, { bg: string; icon: string }> = {
  pirate: { bg: '#b91c1c', icon: '☠️' },
  tigress: { bg: '#ea580c', icon: '🐯' },
  skull: { bg: '#0f172a', icon: '👑' },
  mermaid: { bg: '#0891b2', icon: '🧜' },
  escape: { bg: '#64748b', icon: '🏳️' },
  loot: { bg: '#a16207', icon: '💰' },
  kraken: { bg: '#7f1d1d', icon: '🐙' },
  whale: { bg: '#cbd5e1', icon: '🐋' },
};

const slotOf = (c: KCard) => (c.suit ? `${c.suit}-${c.n}` : c.sp === 'pirate' ? c.uid : c.sp!);

function SkFace({ c, as }: { c: KCard; as?: 'pirate' | 'escape' }) {
  const st = c.suit ? SUIT_STYLE[c.suit] : SP_STYLE[c.sp!];
  const dark = c.sp === 'whale';
  return (
    <div className={cn('flex h-full w-full flex-col items-center justify-between p-1', dark ? 'text-zinc-900' : 'text-white')} style={{ background: `linear-gradient(160deg, ${st.bg}, color-mix(in srgb, ${st.bg} 55%, #05060a))` }}>
      <span className="self-start font-mono text-[9px] leading-none font-black">{c.n ?? ''}</span>
      <span className="text-lg leading-none">{st.icon}</span>
      <span className="w-full truncate text-center text-[7px] leading-tight font-black uppercase">{c.suit ? String(c.n) : cardLabel(c, as)}</span>
    </div>
  );
}

function KCardView({ c, scale = 1, onClick, disabled, as, faceDown, highlight }: { c?: KCard; scale?: number; onClick?: () => void; disabled?: boolean; as?: 'pirate' | 'escape'; faceDown?: boolean; highlight?: boolean }) {
  const show = c && !faceDown;
  return (
    <KitCard
      gameId={GAME}
      slot={show ? slotOf(c!) : 'back'}
      scale={scale}
      as={onClick ? 'button' : 'div'}
      onClick={disabled ? undefined : onClick}
      aria-label={show ? cardLabel(c!, as) : 'Carta boca abajo'}
      aria-disabled={disabled || undefined}
      className={cn('shadow-md', onClick && !disabled && 'cursor-pointer transition-transform hover:-translate-y-1', disabled && 'opacity-35', highlight && 'ring-4 ring-amber-300')}
    >
      {show ? <SkFace c={c!} as={as} /> : <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-700 to-black text-base">☠️</span>}
    </KitCard>
  );
}

export function SkullKingGame({ customCover, onBackToLobby }: { customCover?: string | null; onBackToLobby: () => void }) {
  const savedInit = useMemo(() => loadArcadeSession<Session>(GAME), []);
  const [phase, setPhase] = useState<'setup' | 'options' | 'playing' | 'finished'>('setup');
  const [hasSaved, setHasSaved] = useState(Boolean(savedInit?.state?.game));
  const [seats, setSeats] = useState<ArcadeSeat[]>([]);
  const [game, setGame] = useState<KState | null>(null);
  const [recordInStats, setRecordInStats] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [savedDone, setSavedDone] = useState(false);
  const [opts, setOpts] = useState<KOptions>({ scoring: 'skull', kraken: false, whale: false, loot: false });
  const [revealedFor, setRevealedFor] = useState<string | null>(null);
  const [bidDraft, setBidDraft] = useState(0);
  const [tigress, setTigress] = useState<string | null>(null);

  const names = useMemo(() => Object.fromEntries(seats.map((s) => [s.id, s.name])), [seats]);
  const nm = (p: string) => (p === GHOST ? 'Barbagrís 👻' : (names[p] ?? p));
  const seatOf = (pid: string) => seats.find((s) => s.id === pid);
  const seatIdx = (pid: string) => seats.findIndex((s) => s.id === pid);
  const humans = seats.filter((s) => !s.isCpu);
  const isCpu = (p: string) => p === GHOST || Boolean(seatOf(p)?.isCpu);

  useEffect(() => {
    if (phase !== 'playing' || !game) return;
    saveArcadeSession<Session>(GAME, `Mano ${game.hand} de 10`, seats.map((s) => s.name).join(', '), { seats, game, recordInStats, soundOn });
  }, [phase, game, seats, recordInStats, soundOn]);

  const ranking = useMemo(() => (game ? seats.map((s) => ({ seat: s, total: game.scores[s.id] ?? 0 })).sort((a, b) => b.total - a.total) : []), [seats, game]);

  useEffect(() => {
    if (phase !== 'playing' || game?.phase !== 'over') return;
    clearArcadeSession(GAME);
    setHasSaved(false);
    setPhase('finished');
    if (soundOn) playVictorySound();
    if (recordInStats) void recordArcadeResultInStats({ catalogGameId: '175bef58-a502-4d68-b0be-c6d145d5f953', winCondition: 'high', seats, finalTotals: game.scores }).then((id) => id && setSavedDone(true));
  }, [phase, game, seats, soundOn, recordInStats]);

  // CPU y avance automático
  useEffect(() => {
    if (phase !== 'playing' || !game) return;
    if (game.phase === 'bid') {
      const cpus = seats.filter((s) => s.isCpu && game.bids[s.id] === undefined);
      if (cpus.length) {
        const t = setTimeout(() => setGame((g) => (g ? cpus.reduce((acc, s) => setBid(acc, s.id, cpuBid(acc, s.id)), g) : g)), cpuDelay(400));
        return () => clearTimeout(t);
      }
      if (allBid(game)) {
        const t = setTimeout(() => setGame((g) => (g ? revealBids(g, names) : g)), cpuDelay(300));
        return () => clearTimeout(t);
      }
      return;
    }
    if (game.phase === 'cannon') {
      const cpus = seats.filter((s) => s.isCpu && game.cannon[s.id] === undefined);
      if (!cpus.length) return;
      const t = setTimeout(() => setGame((g) => (g ? cpus.reduce((acc, s) => setCannon(acc, s.id, (acc.bids[s.id] ?? 0) <= 1), g) : g)), cpuDelay(400));
      return () => clearTimeout(t);
    }
    if (game.phase === 'trickEnd') {
      // Si en la baza no hay humanos que tengan que pulsar, sigue sola tras enseñarla.
      if (humans.length) return;
      const t = setTimeout(() => setGame((g) => (g ? continueAfterTrick(g) : g)), cpuDelay(2600));
      return () => clearTimeout(t);
    }
    if (game.phase === 'handEnd' && !humans.length) {
      const t = setTimeout(() => setGame((g) => (g ? nextHand(g) : g)), cpuDelay(2600));
      return () => clearTimeout(t);
    }
    const p = currentPlayer(game);
    if (game.phase !== 'play' || !p || !isCpu(p)) return;
    const t = setTimeout(() => {
      const m = cpuPlay(game, p);
      playSoftDiceOrCardSound(soundOn, 'card');
      setGame((g) => (g ? play(g, p, m.uid, m.as, names) : g));
    }, cpuDelay(900));
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, game, seats, names, soundOn]);

  function startNew(c: { seats: ArcadeSeat[]; recordInStats: boolean; soundOn: boolean }) {
    setSeats(c.seats);
    setRecordInStats(c.recordInStats);
    setSoundOn(c.soundOn);
    setSavedDone(false);
    setGame(null);
    setPhase('options');
  }

  if (phase === 'setup') {
    const saved = hasSaved ? (loadArcadeSession<Session>(GAME)?.summary ?? null) : null;
    return (
      <ArcadeMatchSetupCard
        gameId={GAME}
        customCover={customCover}
        savedSummary={saved}
        maxPlayers={8}
        minPlayers={2}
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
            <b>2 a 8 jugadores, 10 manos.</b> Envida cuántas bazas ganarás y acierta el número exacto. Con 2 jugadores se juega con Barbagrís, el fantasma
            del reglamento. Cambia el aspecto de las cartas en <b>Piezas</b>.
          </p>
        }
      />
    );
  }

  if (phase === 'options') {
    const scorings: [Scoring, string, string][] = [
      ['skull', 'Recuento de Skull King', 'El clásico: si aciertas 20 por baza; si fallas, pierdes puntos.'],
      ['rascal', 'Recuento del Bribón', 'Todos pueden ganar 10 × cartas; exacto todo, fallo por 1 la mitad.'],
      ['rascal_cannon', 'Bribón con balas de cañón', 'Tras envidar, metralla (bribón normal) o bala de cañón (15 × cartas o nada).'],
    ];
    return (
      <div className="card mx-auto max-w-xl space-y-4 p-5">
        <div>
          <p className="text-lg font-extrabold text-zinc-50">Puntuación</p>
          <div className="mt-2 grid gap-2">
            {scorings.map(([id, label, txt]) => (
              <button key={id} type="button" aria-pressed={opts.scoring === id} onClick={() => setOpts((o) => ({ ...o, scoring: id }))} className={cn('rounded-xl border p-3 text-left text-xs', opts.scoring === id ? 'border-violet-400 bg-violet-500/15' : 'border-line bg-surface-2/40')}>
                <b className="text-zinc-50">{label}</b>
                <span className="mt-0.5 block text-zinc-300">{txt}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-extrabold text-zinc-50">Reglas avanzadas (opcionales)</p>
          {(
            [
              ['kraken', 'Kraken: la baza se destruye; abre la siguiente quien la habría ganado.'],
              ['whale', 'Ballena Blanca: las especiales no ganan; gana el número más alto.'],
              ['loot', 'Botín (2): te alías con quien lo captura; +20 cada uno si los dos acertáis.'],
            ] as const
          ).map(([k, txt]) => (
            <label key={k} className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-surface-2/40 px-3.5 py-2.5 text-xs">
              <span className="pr-2 text-zinc-200">{txt}</span>
              <input type="checkbox" checked={opts[k]} onChange={(e) => setOpts((o) => ({ ...o, [k]: e.target.checked }))} className="size-4 accent-violet-500" />
            </label>
          ))}
          <p className="text-[11px] text-zinc-500">No se incluyen las habilidades avanzadas de los piratas ni la cantidad de cartas variable.</p>
        </div>
        <p className="text-xs text-zinc-400">
          Cartas por mano: {Array.from({ length: 10 }, (_, i) => cardsForHand(i + 1, seats.length, opts)).join(', ')}.
        </p>
        <Button
          onClick={() => {
            setGame(newGame(seats.map((s) => s.id), opts, Math.floor(Math.random() * seats.length)));
            setRevealedFor(null);
            setBidDraft(0);
            setPhase('playing');
          }}
        >
          Repartir la primera mano
        </Button>
      </div>
    );
  }

  if (!game) return null;
  const turn = currentPlayer(game);
  const bidWaiting = humans.filter((s) => game.bids[s.id] === undefined);
  const cannonWaiting = humans.filter((s) => game.cannon[s.id] === undefined);
  const actor =
    game.phase === 'bid' ? (bidWaiting[0]?.id ?? null) : game.phase === 'cannon' ? (cannonWaiting[0]?.id ?? null) : game.phase === 'play' && turn && !isCpu(turn) ? turn : null;
  const viewer = humans.length === 1 ? humans[0].id : actor;
  const handVisible = Boolean(viewer && (humans.length === 1 || revealedFor === viewer));
  const legal = turn && viewer === turn ? legalCards(game, turn).map((c) => c.uid) : [];
  const doPlay = (uid: string, as?: 'pirate' | 'escape') => {
    if (!turn) return;
    haptic(12);
    playSoftDiceOrCardSound(soundOn, 'card');
    setTigress(null);
    setGame((g) => (g ? play(g, turn, uid, as, names) : g));
    if (humans.length > 1) setRevealedFor(null);
  };
  const trickShown = game.phase === 'trickEnd' ? game.lastTrick?.cards : game.trick;
  const lastHand = game.history[game.history.length - 1];
  const showBids = game.phase !== 'bid';

  return (
    <div className="space-y-4">
      <ArcadeTopBar
        gameId={GAME}
        eyebrow={`Skull King · mano ${game.hand} de 10 · ${game.cards} ${game.cards === 1 ? 'carta' : 'cartas'}`}
        title={
          phase === 'finished'
            ? `🏆 Gana ${winners(game).map((p) => names[p]).join(' y ')}`
            : game.phase === 'bid'
              ? 'Envites'
              : game.phase === 'cannon'
                ? 'Metralla o bala de cañón'
                : game.phase === 'handEnd'
                  ? `Fin de la mano ${game.hand}`
                  : `Turno de ${turn ? nm(turn) : ''}`
        }
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((s) => !s)}
        onBackToLobby={onBackToLobby}
        onRestartSetup={() => {
          setHasSaved(Boolean(loadArcadeSession<Session>(GAME)?.state?.game));
          setPhase('setup');
        }}
      />

      {phase === 'finished' && <ArcadeVictoryBanner ranking={ranking} savedToStats={savedDone} onRematch={() => startNew({ seats, recordInStats, soundOn })} onChangeSetup={() => setPhase('setup')} onBackToLobby={onBackToLobby} />}

      {(phase === 'playing' || phase === 'finished') && (game.phase === 'handEnd' || game.phase === 'over') && lastHand && (
        <div className="card space-y-2 p-4">
          <p className="text-sm font-bold text-emerald-300">Puntos de la mano {lastHand.hand}</p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-zinc-200">
              <thead className="text-zinc-400">
                <tr>
                  <th className="text-left">Jugador</th>
                  <th>Envite</th>
                  <th>Bazas</th>
                  {lastHand.cannon && <th>Munición</th>}
                  <th>Envite</th>
                  <th>Bonus</th>
                  <th>Mano</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {seats.map((s) => (
                  <tr key={s.id} className="text-center">
                    <td className="text-left font-bold">{s.name}</td>
                    <td>{lastHand.bids[s.id]}</td>
                    <td>{lastHand.won[s.id]}</td>
                    {lastHand.cannon && <td>{lastHand.cannon[s.id] ? 'Bala' : 'Metralla'}</td>}
                    <td>{lastHand.bidPoints[s.id]}</td>
                    <td>{lastHand.bonus[s.id]}</td>
                    <td className={cn('font-bold', lastHand.total[s.id] >= 0 ? 'text-emerald-300' : 'text-rose-300')}>{lastHand.total[s.id]}</td>
                    <td className="font-mono">{game.scores[s.id]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {game.phase === 'handEnd' && <Button onClick={() => setGame((g) => (g ? nextHand(g) : g))}>Repartir la mano {game.hand + 1}</Button>}
        </div>
      )}

      {phase === 'playing' && (game.phase === 'play' || game.phase === 'trickEnd') && (
        <div className={cn('card sticky top-2 z-20 space-y-3 p-4', actor && 'ring-2 ring-amber-400')} aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-zinc-200">
              {game.phase === 'trickEnd' ? (
                <b className="text-emerald-300">{game.lastTrick?.note}</b>
              ) : turn && isCpu(turn) ? (
                <span className="inline-flex items-center gap-1.5 text-cyan-200">
                  <Bot className="size-4 animate-bounce" /> {nm(turn)} juega…
                </span>
              ) : (
                `${nm(turn!)}: juega una carta${game.trick.length ? '' : ' para abrir la baza'}.`
              )}
            </p>
            {game.phase === 'trickEnd' && humans.length > 0 && <Button onClick={() => setGame((g) => (g ? continueAfterTrick(g) : g))}>{game.order.some((p) => game.hands[p].length) ? 'Siguiente baza' : 'Ver los puntos'}</Button>}
          </div>
          <div className="flex min-h-24 flex-wrap items-end gap-3 pt-2 pl-2">
            {(trickShown ?? []).map((p, i) => {
              const won = game.phase === 'trickEnd' && game.lastTrick?.winner === p.pid;
              return (
                <div key={i} className="flex flex-col items-center gap-1">
                  <div className={cn('relative rounded-md', won && 'ring-4 ring-emerald-400 ring-offset-2 ring-offset-zinc-950')}>
                    <KCardView c={p.card} as={p.as} scale={1.3} />
                    <span className="absolute -top-2.5 -left-2.5 flex size-6 items-center justify-center rounded-full bg-amber-400 text-xs font-black text-zinc-950 ring-2 ring-zinc-950">{i + 1}</span>
                  </div>
                  <span className={cn('max-w-24 truncate text-[11px]', won ? 'font-bold text-emerald-300' : 'text-zinc-400')}>{nm(p.pid)}</span>
                </div>
              );
            })}
            {!trickShown?.length && <span className="text-xs text-zinc-500">La baza está vacía.</span>}
          </div>
        </div>
      )}

      {phase === 'playing' && <LastMoves log={game.log} />}

      {/* Jugadores */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {[...seats.map((s) => s.id), ...(game.ghost ? [GHOST] : [])].map((pid) => {
          const s = seatOf(pid);
          return (
            <div key={pid} className={cn('card flex items-center gap-2 p-3', turn === pid && game.phase === 'play' && 'ring-2 ring-amber-300/70')}>
              {s ? <SeatToken gameId={GAME} seatIndex={seatIdx(pid)} avatar={s.avatar} color={s.color} size="sm" /> : <span className="text-xl">👻</span>}
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-zinc-100">{nm(pid)}</p>
                <p className="text-[11px] text-zinc-400">
                  {pid === GHOST ? 'No envida ni puntúa' : `${game.scores[pid]} pts · envite ${showBids ? game.bids[pid] : game.bids[pid] === undefined ? '…' : '✓'} · bazas ${game.won[pid] ?? 0}`}
                  {game.cannon[pid] !== undefined && ` · ${game.cannon[pid] ? 'bala de cañón' : 'metralla'}`}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Mano del jugador */}
      {phase === 'playing' && viewer && game.phase !== 'handEnd' && (
        <div className="card space-y-3 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-extrabold text-zinc-100">Tu mano · {names[viewer]}</p>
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
            <p className="text-xs text-zinc-400">Pasa el dispositivo a {names[viewer]} y pulsa «Ver mi mano».</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                {game.hands[viewer].map((c) => {
                  const canPlay = game.phase === 'play' && turn === viewer;
                  const ok = legal.includes(c.uid);
                  return <KCardView key={c.uid} c={c} onClick={canPlay ? () => (c.sp === 'tigress' ? setTigress(c.uid) : doPlay(c.uid)) : undefined} disabled={canPlay && !ok} highlight={tigress === c.uid} />;
                })}
              </div>
              {tigress && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-zinc-300">¿Cómo juegas la tigresa?</span>
                  <Button size="sm" onClick={() => doPlay(tigress, 'pirate')}>
                    Como pirata
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => doPlay(tigress, 'escape')}>
                    Como huida
                  </Button>
                </div>
              )}
              {game.phase === 'play' && turn === viewer && legal.length < game.hands[viewer].length && <p className="text-[11px] text-zinc-400">Tienes que servir al palo: las cartas apagadas no se pueden jugar ahora.</p>}
              {game.phase === 'bid' && actor === viewer && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-zinc-300">¿Cuántas bazas ganarás?</span>
                  {Array.from({ length: game.cards + 1 }, (_, i) => (
                    <button key={i} type="button" onClick={() => setBidDraft(i)} aria-pressed={bidDraft === i} className={cn('size-9 rounded-lg border font-mono font-black', bidDraft === i ? 'border-amber-300 bg-amber-400 text-zinc-950' : 'border-line bg-surface-2/50 text-zinc-100')}>
                      {i}
                    </button>
                  ))}
                  <Button
                    onClick={() => {
                      setGame((g) => (g ? setBid(g, viewer, bidDraft) : g));
                      setBidDraft(0);
                      setRevealedFor(null);
                    }}
                  >
                    Envidar {bidDraft}
                  </Button>
                </div>
              )}
              {game.phase === 'cannon' && actor === viewer && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-zinc-300">Has envidado {game.bids[viewer]}. Elige munición:</span>
                  <Button size="sm" variant="secondary" onClick={() => setGame((g) => (g ? setCannon(g, viewer, false) : g))}>
                    Metralla (mano abierta)
                  </Button>
                  <Button size="sm" onClick={() => setGame((g) => (g ? setCannon(g, viewer, true) : g))}>
                    Bala de cañón (puño cerrado)
                  </Button>
                </div>
              )}
              {game.phase === 'bid' && actor !== viewer && <p className="text-xs text-zinc-400">Esperando a los demás envites…</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
