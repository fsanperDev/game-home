import { Bot, Eye, EyeOff, PartyPopper } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { clearArcadeSession, loadArcadeSession, saveArcadeSession } from '../../lib/arcadeStore';
import { clearCpuTimeout, cpuTimeout } from '../../lib/cpuSpeed';
import { friegasDishes } from '../../lib/kit/model';
import { saveKit, useKit } from '../../lib/kit/store';
import { haptic, playVictorySound } from '../../lib/sound';
import { cn } from '../../lib/utils';
import {
  canPlaceAny,
  cpuMove,
  cpuRespond,
  currentPlayer,
  DISH_TOTAL,
  dishesRequired,
  newGame,
  nextRound,
  pendingAsk,
  placeDish,
  placements,
  playableSpecials,
  playSpecial,
  respondSkip,
  scrub,
  sinkBounds,
  SPECIAL_LABEL,
  SPECIAL_COLOR,
  SPECIAL_ICON,
  DISH_COLOR,
  DISH_ICON,
  DISH_NAME,
  totals,
  validDistribution,
  type FCard,
  type FState,
  type Special,
} from '../../games/friegas/engine';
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

const GAME = 'friegas' as const;
type G = FState & { dist: Record<number, number> };

interface Session {
  seats: ArcadeSeat[];
  game: G | null;
  recordInStats: boolean;
  soundOn: boolean;
}

const SP_ICON = SPECIAL_ICON;
const slotOf = (c: FCard) => (c.sp ? c.sp : `dish-${c.v}`);

function FFace({ c }: { c: FCard }) {
  if (c.sp)
    return (
      <div className="flex h-full w-full flex-col items-center justify-between p-1 text-white" style={{ background: SPECIAL_COLOR[c.sp] }}>
        <span className="mt-1 text-xl leading-none drop-shadow">{SP_ICON[c.sp]}</span>
        <span className="w-full rounded-sm bg-sky-500/90 px-0.5 py-0.5 text-center text-[7px] leading-tight font-black uppercase">¡{SPECIAL_LABEL[c.sp]}!</span>
      </div>
    );
  const v = c.v!;
  return (
    <div className="flex h-full w-full flex-col justify-between p-1 text-zinc-900" style={{ background: DISH_COLOR[v] ?? '#e5e7eb' }}>
      <span className="font-mono text-[11px] leading-none font-black">{v}</span>
      <span className="text-center text-lg leading-none" title={DISH_NAME[v]}>{DISH_ICON[v] ?? '🍽️'}</span>
      <span className="self-end rotate-180 font-mono text-[11px] leading-none font-black">{v}</span>
    </div>
  );
}

function FCardView({ c, scale = 1, onClick, selected, disabled }: { c?: FCard; scale?: number; onClick?: () => void; selected?: boolean; disabled?: boolean }) {
  return (
    <KitCard
      gameId={GAME}
      slot={c ? slotOf(c) : 'back'}
      scale={scale}
      as={onClick ? 'button' : 'div'}
      onClick={disabled ? undefined : onClick}
      aria-label={c ? (c.sp ? SPECIAL_LABEL[c.sp] : `Cacharro ${c.v}`) : 'Carta boca abajo'}
      aria-pressed={onClick ? Boolean(selected) : undefined}
      className={cn('shadow-md', onClick && !disabled && 'cursor-pointer transition-transform hover:-translate-y-1', selected && '-translate-y-2 ring-4 ring-amber-300', disabled && 'opacity-40')}
    >
      {c ? <FFace c={c} /> : <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-sky-700 to-zinc-900 text-lg">🧽</span>}
    </KitCard>
  );
}

/** El fregadero: rejilla con las cartas y, si hay un cacharro elegido, los huecos donde se puede colocar. */
function SinkGrid({ sink, value, onPlace }: { sink: FState['sink']; value: number | null; onPlace: (r: number, c: number) => void }) {
  const b = sinkBounds(sink) ?? { r0: 0, r1: 0, c0: 0, c1: 0 };
  const valid = new Set(value !== null ? placements(sink, value).map(([r, c]) => `${r},${c}`) : []);
  const rows: number[] = [];
  const cols: number[] = [];
  const empty = !Object.keys(sink).length;
  for (let r = empty ? 0 : b.r0 - 1; r <= (empty ? 0 : b.r1 + 1); r++) rows.push(r);
  for (let c = empty ? 0 : b.c0 - 1; c <= (empty ? 0 : b.c1 + 1); c++) cols.push(c);
  const rowSum = (r: number) => Object.entries(sink).reduce((a, [k, x]) => a + (Number(k.split(',')[0]) === r ? (x.v ?? 0) : 0), 0);
  const colSum = (c: number) => Object.entries(sink).reduce((a, [k, x]) => a + (Number(k.split(',')[1]) === c ? (x.v ?? 0) : 0), 0);
  return (
    <div className="overflow-x-auto">
      <table className="mx-auto border-separate border-spacing-1">
        <tbody>
          {rows.map((r) => (
            <tr key={r}>
              {cols.map((c) => {
                const k = `${r},${c}`;
                const card = sink[k];
                if (card)
                  return (
                    <td key={c}>
                      <FCardView c={card} scale={0.95} />
                    </td>
                  );
                const ok = valid.has(k);
                return (
                  <td key={c}>
                    <button
                      type="button"
                      disabled={!ok}
                      onClick={() => onPlace(r, c)}
                      aria-label={ok ? `Colocar aquí (fila ${r - b.r0 + 1}, columna ${c - b.c0 + 1})` : 'Hueco'}
                      className={cn('block rounded-lg border-2 border-dashed', ok ? 'border-amber-300 bg-amber-300/15 hover:bg-amber-300/30' : 'border-transparent')}
                      style={{ width: 53, height: 53 }}
                    >
                      {ok && <span className="text-lg font-black text-amber-200">+</span>}
                    </button>
                  </td>
                );
              })}
              {!empty && <td className="pl-1 font-mono text-[11px] text-zinc-400">{rowSum(r) ? `Σ${rowSum(r)}` : ''}</td>}
            </tr>
          ))}
          {!empty && (
            <tr>
              {cols.map((c) => (
                <td key={c} className="text-center font-mono text-[11px] text-zinc-400">
                  {colSum(c) ? `Σ${colSum(c)}` : ''}
                </td>
              ))}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** Reparto de cacharros por número (el reglamento no lo indica): se guarda en Piezas. */
function DistributionEditor() {
  const kit = useKit(GAME);
  const dist = friegasDishes(kit);
  const total = Object.values(dist).reduce((a, b) => a + b, 0);
  const set = (n: number, v: number) => {
    const next = structuredClone(kit);
    next.cards.counts[`dish-${n}`] = Math.max(0, Math.min(60, Math.round(v || 0)));
    void saveKit(GAME, next);
  };
  return (
    <div className="space-y-2">
      <p className="text-sm font-extrabold text-zinc-50">Cartas de cacharro de tu caja</p>
      <p className="text-xs text-zinc-400">
        Los cacharros van del 1 al 6. Tu caja trae 15 del 1, 15 del 2, 10 del 3, 7 del 4, 4 del 5 y 3 del 6 (54, como dice el reglamento). Si
        alguna vez cambian, apúntalo aquí: se guarda en Piezas y sirve para todas las partidas.
      </p>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <label key={n} className="flex flex-col items-center gap-1 text-xs text-zinc-300">
            <span className="flex size-7 items-center justify-center rounded-md font-mono font-black text-zinc-900" style={{ background: DISH_COLOR[n] }} title={DISH_NAME[n]}>
              {n}
            </span>
            <input type="number" min={0} max={60} inputMode="numeric" value={dist[n] ?? 0} onChange={(e) => set(n, Number(e.target.value))} aria-label={`Cartas del número ${n}`} className="w-14 rounded-lg border border-line bg-surface-2 px-1.5 py-1 text-center font-mono text-zinc-100" />
          </label>
        ))}
      </div>
      <p className={cn('text-xs font-bold', total > 0 ? 'text-emerald-300' : 'text-amber-300')}>
        Total: {total} cartas de cacharro{total === 0 ? ' — pon al menos una para empezar.' : total !== DISH_TOTAL ? ` (el reglamento dice ${DISH_TOTAL})` : ''}
      </p>
    </div>
  );
}

export function FriegasGame({ customCover, onBackToLobby }: { customCover?: string | null; onBackToLobby: () => void }) {
  const savedInit = useMemo(() => loadArcadeSession<Session>(GAME), []);
  const kit = useKit(GAME);
  const [phase, setPhase] = useState<'setup' | 'options' | 'playing' | 'finished'>('setup');
  const [hasSaved, setHasSaved] = useState(Boolean(savedInit?.state?.game));
  const [seats, setSeats] = useState<ArcadeSeat[]>([]);
  const [game, setGame] = useState<G | null>(null);
  const [recordInStats, setRecordInStats] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [savedDone, setSavedDone] = useState(false);
  const [rounds, setRounds] = useState<1 | 3>(1);
  const [sel, setSel] = useState<string | null>(null);
  const [revealedFor, setRevealedFor] = useState<string | null>(null);

  const names = useMemo(() => Object.fromEntries(seats.map((s) => [s.id, s.name])), [seats]);
  const seatOf = (pid: string) => seats.find((s) => s.id === pid)!;
  const seatIdx = (pid: string) => seats.findIndex((s) => s.id === pid);
  const humans = seats.filter((s) => !s.isCpu);
  const keepDist = (g: FState, d: Record<number, number>): G => ({ ...g, dist: d });

  useEffect(() => {
    if (phase !== 'playing' || !game) return;
    saveArcadeSession<Session>(GAME, `Ronda ${game.round} de ${game.rounds}`, seats.map((s) => s.name).join(', '), { seats, game, recordInStats, soundOn });
  }, [phase, game, seats, recordInStats, soundOn]);

  const ranking = useMemo(() => {
    if (!game) return [];
    const t = totals(game);
    return seats.map((s) => ({ seat: s, total: t[s.id] ?? 0 })).sort((a, b) => a.total - b.total || (game.lastPileSum[a.seat.id] ?? 0) - (game.lastPileSum[b.seat.id] ?? 0));
  }, [seats, game]);

  useEffect(() => {
    if (phase !== 'playing' || game?.phase !== 'over') return;
    clearArcadeSession(GAME);
    setHasSaved(false);
    setPhase('finished');
    if (soundOn) playVictorySound();
    if (recordInStats) void recordArcadeResultInStats({ catalogGameId: 'friegas-tu', winCondition: 'low', seats, finalTotals: totals(game) }).then((id) => id && setSavedDone(true));
  }, [phase, game, seats, soundOn, recordInStats]);

  // CPU
  useEffect(() => {
    if (phase !== 'playing' || !game || game.phase !== 'play') return;
    const ask = pendingAsk(game);
    if (ask) {
      if (!seatOf(ask)?.isCpu) return;
      const t = cpuTimeout(() => setGame((g) => (g ? keepDist(respondSkip(g, ask, cpuRespond(), names), g.dist) : g)), 700);
      return () => clearCpuTimeout(t);
    }
    const p = currentPlayer(game);
    if (!seatOf(p)?.isCpu) return;
    const t = cpuTimeout(() => {
      const m = cpuMove(game, p);
      playSoftDiceOrCardSound(soundOn, 'card');
      setGame((g) => {
        if (!g) return g;
        const n = m.t === 'place' ? placeDish(g, p, m.uid, m.r, m.c, names) : m.t === 'special' ? playSpecial(g, p, m.sp, names) : scrub(g, p, names);
        return keepDist(n, g.dist);
      });
    }, 1000);
    return () => clearCpuTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, game, names, soundOn]);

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
            <b>Gana quien menos friegue.</b> Coloca cacharros en el fregadero (máximo 4×4) sin que ninguna fila ni columna pase de 7. Antes de empezar
            tendrás que indicar cuántos cacharros hay de cada número en tu caja.
          </p>
        }
      />
    );
  }

  if (phase === 'options') {
    const dist = friegasDishes(kit);
    const ok = validDistribution(dist);
    const begin = (starter: number) => {
      setGame(newGame(seats.map((s) => s.id), { rounds, dist, starter }));
      setSel(null);
      setRevealedFor(null);
      setPhase('playing');
    };
    return (
      <div className="card mx-auto max-w-xl space-y-5 p-5">
        <DistributionEditor />
        <div>
          <p className="text-sm font-extrabold text-zinc-50">Partida</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([1, 3] as const).map((r) => (
              <button key={r} type="button" aria-pressed={rounds === r} onClick={() => setRounds(r)} className={cn('rounded-xl border p-3 text-left text-xs', rounds === r ? 'border-violet-400 bg-violet-500/15' : 'border-line bg-surface-2/40')}>
                <b className="text-zinc-50">{r === 1 ? 'Una ronda' : 'Al mejor de 3'}</b>
                <span className="mt-0.5 block text-zinc-300">{r === 1 ? 'Gana quien menos cacharros tenga.' : 'Se suman los puntos de las 3 rondas.'}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="text-sm font-extrabold text-zinc-50">¿Quién empieza?</p>
          <p className="text-xs text-zinc-400">Según el reglamento, empieza la persona más joven. Se juega en sentido horario.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {seats.map((s, i) => (
              <Button key={s.id} variant="secondary" disabled={!ok} onClick={() => begin(i)}>
                {s.avatar} {s.name}
              </Button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!game) return null;
  const turn = currentPlayer(game);
  const ask = pendingAsk(game);
  const actor = ask ? (seatOf(ask)?.isCpu ? null : ask) : game.phase === 'play' && !seatOf(turn)?.isCpu ? turn : null;
  const viewer = humans.length === 1 ? humans[0].id : actor;
  const handVisible = Boolean(viewer && (humans.length === 1 || revealedFor === viewer));
  const myTurn = Boolean(viewer && viewer === turn && !ask && game.phase === 'play' && handVisible);
  const selCard = sel && viewer ? game.hands[viewer].find((c) => c.uid === sel) : null;
  const specials = myTurn ? playableSpecials(game, turn) : [];
  const mustScrub = myTurn && !canPlaceAny(game, turn) && specials.length === 0;
  const apply = (fn: (g: FState) => FState) => {
    haptic(12);
    playSoftDiceOrCardSound(soundOn, 'card');
    setSel(null);
    setGame((g) => (g ? keepDist(fn(g), g.dist) : g));
  };
  const t = totals(game);
  const lastRound = game.roundPoints[game.roundPoints.length - 1];

  return (
    <div className="space-y-4">
      <ArcadeTopBar
        gameId={GAME}
        eyebrow={`Friegas Tú · ronda ${game.round} de ${game.rounds}`}
        title={phase === 'finished' ? `🏆 ${(game.winners ?? []).length > 1 ? 'Ganan' : 'Gana'} ${(game.winners ?? []).map((p) => names[p]).join(' y ')}` : game.phase === 'roundEnd' ? `Fin de la ronda ${game.round}` : `Turno de ${names[turn]}`}
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((s) => !s)}
        onBackToLobby={onBackToLobby}
        onRestartSetup={() => {
          setHasSaved(Boolean(loadArcadeSession<Session>(GAME)?.state?.game));
          setPhase('setup');
        }}
      />

      {phase === 'finished' && <ArcadeVictoryBanner ranking={ranking} unitLabel="cacharros" savedToStats={savedDone} onRematch={() => startNew({ seats, recordInStats, soundOn })} onChangeSetup={() => setPhase('setup')} onBackToLobby={onBackToLobby} />}

      {(game.phase === 'roundEnd' || game.phase === 'over') && lastRound && (
        <div className="card space-y-2 p-4">
          <p className="text-sm font-bold text-emerald-300">Cacharros de la ronda {game.round}</p>
          <ul className="space-y-0.5 text-xs text-zinc-200">
            {seats.map((s) => (
              <li key={s.id}>
                <b>{s.name}</b>: {lastRound[s.id]} (suma de números {game.lastPileSum[s.id]}) · total {t[s.id]}
              </li>
            ))}
          </ul>
          {game.phase === 'roundEnd' && <Button onClick={() => setGame((g) => (g ? nextRound(g) : g))}>Empezar la ronda {game.round + 1}</Button>}
        </div>
      )}

      {phase === 'playing' && game.phase === 'play' && (
        <div className={cn('card sticky top-2 z-20 space-y-3 p-4', actor && 'ring-2 ring-amber-400')} aria-live="polite">
          <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-200">
            {game.party && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-200">
                <PartyPopper className="size-3.5" /> Fiesta en casa de {names[game.party]}: 2 cacharros por turno
              </span>
            )}
            {ask ? (
              seatOf(ask)?.isCpu ? (
                <span className="inline-flex items-center gap-1.5 text-cyan-200">
                  <Bot className="size-4 animate-bounce" /> {names[ask]} decide si se libra…
                </span>
              ) : (
                <span>
                  <b>{names[game.pending!.by]}</b> ha jugado «{SPECIAL_LABEL[game.pending!.kind]}». {names[ask]}, ¿juegas «Paso de fregar» para librarte?
                </span>
              )
            ) : seatOf(turn)?.isCpu ? (
              <span className="inline-flex items-center gap-1.5 text-cyan-200">
                <Bot className="size-4 animate-bounce" /> {names[turn]} piensa…
              </span>
            ) : (
              <span>
                {names[turn]}: {game.placedThisTurn ? `coloca tu ${game.placedThisTurn + 1}.º cacharro` : 'coloca un cacharro, juega una especial o friega'}
                {dishesRequired(game, turn) === 2 && !game.placedThisTurn ? ' (con fiesta hay que colocar 2)' : ''}.
              </span>
            )}
          </div>
          {ask && actor === ask && handVisible && (
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => apply((g) => respondSkip(g, ask, true, names))}>📖 Jugar «Paso de fregar»</Button>
              <Button variant="secondary" onClick={() => apply((g) => respondSkip(g, ask, false, names))}>
                Fregar mi parte
              </Button>
            </div>
          )}
          <SinkGrid sink={game.sink} value={myTurn && selCard?.v !== undefined ? selCard.v : null} onPlace={(r, c) => sel && apply((g) => placeDish(g, turn, sel, r, c, names))} />
          {myTurn && selCard?.v !== undefined && !placements(game.sink, selCard.v).length && <p className="text-center text-xs text-amber-300">Ese cacharro no cabe en ningún sitio.</p>}
          <p className="text-center text-[11px] text-zinc-500">
            Mazo: {game.deck.length} cartas · en el fregadero: {Object.keys(game.sink).length}
          </p>
        </div>
      )}

      {phase === 'playing' && <LastMoves log={game.log} />}

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {seats.map((s) => (
          <div key={s.id} className={cn('card flex items-center gap-2 p-3', turn === s.id && game.phase === 'play' && 'ring-2 ring-amber-300/70')}>
            <SeatToken gameId={GAME} seatIndex={seatIdx(s.id)} avatar={s.avatar} color={s.color} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-zinc-100">{s.name}</p>
              <p className="text-[11px] text-zinc-400">
                🧽 {game.piles[s.id].length} en su pila · {game.hands[s.id].length} en la mano{game.rounds === 3 ? ` · total ${t[s.id] + (game.phase === 'play' ? game.piles[s.id].length : 0)}` : ''}
              </p>
            </div>
          </div>
        ))}
      </div>

      {phase === 'playing' && game.phase === 'play' && viewer && (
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
              <div className="flex flex-wrap gap-2 pt-2 pl-2">
                {game.hands[viewer].map((c) => (
                  <FCardView key={c.uid} c={c} selected={sel === c.uid} onClick={myTurn && c.v !== undefined ? () => setSel(sel === c.uid ? null : c.uid) : undefined} />
                ))}
                {!game.hands[viewer].length && <span className="text-xs text-zinc-500">No te quedan cartas.</span>}
              </div>
              {myTurn && (
                <div className="flex flex-wrap items-center gap-2">
                  {!sel && canPlaceAny(game, turn) && <span className="text-xs text-zinc-400">Toca un cacharro y luego un hueco del fregadero.</span>}
                  {specials.map((sp) => (
                    <Button key={sp} size="sm" variant="secondary" onClick={() => apply((g) => playSpecial(g, turn, sp, names))}>
                      {SP_ICON[sp]} {SPECIAL_LABEL[sp]}
                    </Button>
                  ))}
                  <Button size="sm" variant={mustScrub ? 'primary' : 'ghost'} onClick={() => apply((g) => scrub(g, turn, names))}>
                    🧽 Fregar todo{Object.keys(game.sink).length ? ` (${Object.keys(game.sink).length})` : ''}
                  </Button>
                  {mustScrub && <span className="text-xs text-amber-300">No puedes colocar ni jugar una especial: te toca fregar.</span>}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
