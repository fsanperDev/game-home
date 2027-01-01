import { Bot, Eye, EyeOff, Hand } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { clearArcadeSession, loadArcadeSession, saveArcadeSession } from '../../lib/arcadeStore';
import { clearCpuTimeout, cpuTimeout } from '../../lib/cpuSpeed';
import { haptic, playVictorySound } from '../../lib/sound';
import { cn } from '../../lib/utils';
import {
  allPicked,
  cpuPick,
  HAND_SIZE,
  KIND_LABEL,
  maxPicks,
  newGame,
  nextRound,
  revealAll,
  setPicks,
  tableBreakdown,
  type SKind,
  type SState,
  type STableCard,
} from '../../games/sushigo/engine';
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

const GAME = 'sushigo' as const;

interface Session {
  seats: ArcadeSeat[];
  game: SState | null;
  recordInStats: boolean;
  soundOn: boolean;
}

const FACE: Record<SKind, { bg: string; icon: string; foot: string }> = {
  tempura: { bg: '#a855f7', icon: '🍤', foot: '×2 = 5' },
  sashimi: { bg: '#84cc16', icon: '🐟', foot: '×3 = 10' },
  gyoza: { bg: '#3b82f6', icon: '🥟', foot: '1 3 6 10 15' },
  maki1: { bg: '#dc2626', icon: '🍙', foot: 'Maki 1' },
  maki2: { bg: '#dc2626', icon: '🍙🍙', foot: 'Maki 2' },
  maki3: { bg: '#dc2626', icon: '🍙🍙🍙', foot: 'Maki 3' },
  squid: { bg: '#eab308', icon: '🦑', foot: 'Nigiri 3' },
  salmon: { bg: '#f97316', icon: '🍣', foot: 'Nigiri 2' },
  egg: { bg: '#facc15', icon: '🍳', foot: 'Nigiri 1' },
  wasabi: { bg: '#16a34a', icon: '🟢', foot: 'Nigiri ×3' },
  pudding: { bg: '#f472b6', icon: '🍮', foot: 'Final ±6' },
  chopsticks: { bg: '#14b8a6', icon: '🥢', foot: 'Elige dos' },
};

function SushiFace({ k }: { k: SKind }) {
  const f = FACE[k];
  return (
    <div className="flex h-full w-full flex-col items-center justify-between p-1 text-white" style={{ background: `linear-gradient(160deg, ${f.bg}, color-mix(in srgb, ${f.bg} 55%, #05060a))` }}>
      <span className="w-full truncate text-center text-[7px] leading-tight font-black uppercase">{KIND_LABEL[k]}</span>
      <span className="text-lg leading-none">{f.icon}</span>
      <span className="text-[7px] font-bold">{f.foot}</span>
    </div>
  );
}

function SCardView({ k, scale = 1, onClick, selected, title, faceDown, tripled }: { k?: SKind; scale?: number; onClick?: () => void; selected?: number; title?: string; faceDown?: boolean; tripled?: boolean }) {
  return (
    <div className="relative">
      <KitCard
        gameId={GAME}
        slot={faceDown || !k ? 'back' : k}
        scale={scale}
        as={onClick ? 'button' : 'div'}
        onClick={onClick}
        aria-label={title ?? (k && !faceDown ? KIND_LABEL[k] : 'Carta boca abajo')}
        aria-pressed={onClick ? Boolean(selected) : undefined}
        title={title}
        className={cn('shadow-md', onClick && 'cursor-pointer transition-transform hover:-translate-y-1', selected && '-translate-y-2 ring-4 ring-amber-300')}
      >
        {faceDown || !k ? <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-700 to-zinc-900 text-[9px] font-black text-white/80">SUSHI GO!</span> : <SushiFace k={k} />}
      </KitCard>
      {selected ? <span className="absolute -top-2.5 -left-2.5 flex size-6 items-center justify-center rounded-full bg-amber-400 text-xs font-black text-zinc-950 ring-2 ring-zinc-950">{selected}</span> : null}
      {tripled && <span className="absolute -right-1.5 -bottom-1.5 rounded-full bg-emerald-500 px-1 text-[9px] font-black text-white ring-2 ring-zinc-950">×3</span>}
    </div>
  );
}

/** Mesa de un jugador agrupada por tipo, con los nigiri sobre su wasabi. */
function Tableau({ cards }: { cards: STableCard[] }) {
  if (!cards.length) return <p className="text-[11px] text-zinc-500">Aún no tiene cartas delante.</p>;
  const order: SKind[] = ['maki3', 'maki2', 'maki1', 'tempura', 'sashimi', 'gyoza', 'wasabi', 'squid', 'salmon', 'egg', 'pudding', 'chopsticks'];
  const sorted = [...cards].sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k));
  return (
    <div className="flex flex-wrap gap-1">
      {sorted.map((c) => (
        <SCardView key={c.uid} k={c.k} scale={0.6} tripled={c.tripled} />
      ))}
    </div>
  );
}

export function SushiGoGame({ customCover, onBackToLobby }: { customCover?: string | null; onBackToLobby: () => void }) {
  const savedInit = useMemo(() => loadArcadeSession<Session>(GAME), []);
  const [phase, setPhase] = useState<'setup' | 'options' | 'playing' | 'finished'>('setup');
  const [hasSaved, setHasSaved] = useState(Boolean(savedInit?.state?.game));
  const [seats, setSeats] = useState<ArcadeSeat[]>([]);
  const [game, setGame] = useState<SState | null>(null);
  const [recordInStats, setRecordInStats] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [savedDone, setSavedDone] = useState(false);
  const [bothWays, setBothWays] = useState(false);
  const [sel, setSel] = useState<string[]>([]);
  const [revealedFor, setRevealedFor] = useState<string | null>(null);

  const names = useMemo(() => Object.fromEntries(seats.map((s) => [s.id, s.name])), [seats]);
  const seatOf = (pid: string) => seats.find((s) => s.id === pid)!;
  const seatIdx = (pid: string) => seats.findIndex((s) => s.id === pid);
  const humans = seats.filter((s) => !s.isCpu);

  useEffect(() => {
    if (phase !== 'playing' || !game) return;
    saveArcadeSession<Session>(GAME, `Ronda ${game.round} de 3`, seats.map((s) => s.name).join(', '), { seats, game, recordInStats, soundOn });
  }, [phase, game, seats, recordInStats, soundOn]);

  const ranking = useMemo(() => {
    if (!game) return [];
    return seats.map((s) => ({ seat: s, total: game.scores[s.id] ?? 0 })).sort((a, b) => b.total - a.total || (game.puddings[b.seat.id] ?? 0) - (game.puddings[a.seat.id] ?? 0));
  }, [seats, game]);

  // Fin de la partida
  useEffect(() => {
    if (phase !== 'playing' || game?.phase !== 'over') return;
    clearArcadeSession(GAME);
    setHasSaved(false);
    setPhase('finished');
    if (soundOn) playVictorySound();
    if (recordInStats) {
      void recordArcadeResultInStats({ catalogGameId: 'sushi-go', winCondition: 'high', seats, finalTotals: game.scores }).then((id) => id && setSavedDone(true));
    }
  }, [phase, game, seats, soundOn, recordInStats]);

  // CPU: elige sus cartas en cuanto empieza el turno; cuando todos han elegido, se revelan.
  useEffect(() => {
    if (phase !== 'playing' || !game || game.phase !== 'pick') return;
    const cpus = seats.filter((s) => s.isCpu && !(game.picks[s.id]?.length));
    if (cpus.length) {
      const t = cpuTimeout(() => setGame((g) => (g ? cpus.reduce((acc, s) => setPicks(acc, s.id, cpuPick(acc, s.id)), g) : g)), 400);
      return () => clearCpuTimeout(t);
    }
    if (allPicked(game)) {
      const t = cpuTimeout(() => {
        playSoftDiceOrCardSound(soundOn, 'card');
        setGame((g) => (g ? revealAll(g, names) : g));
        setRevealedFor(null);
      }, 350);
      return () => clearCpuTimeout(t);
    }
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
        maxPlayers={5}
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
            <b>2 a 5 jugadores, 3 rondas.</b> Todos eligen una carta a la vez, la revelan y pasan la mano a la izquierda. Con varios jugadores en el mismo
            dispositivo, cada uno elige en secreto. Cambia el aspecto de las cartas en <b>Piezas</b>.
          </p>
        }
      />
    );
  }

  if (phase === 'options') {
    return (
      <div className="card mx-auto max-w-xl space-y-4 p-5">
        <p className="text-lg font-extrabold text-zinc-50">Opciones</p>
        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-surface-2/40 px-3.5 py-2.5 text-xs">
          <span className="pr-2 text-zinc-200">
            <b>Variante «pasar a ambos lados»</b>: en las rondas 1 y 3 se pasa a la izquierda y en la 2 a la derecha.
          </span>
          <input type="checkbox" checked={bothWays} onChange={(e) => setBothWays(e.target.checked)} className="size-4 accent-violet-500" />
        </label>
        <p className="text-xs text-zinc-400">
          Se reparten {HAND_SIZE[seats.length]} cartas a cada uno. La variante de 2 jugadores con jugador ficticio del reglamento no está incluida: con 2 se juega con las reglas normales.
        </p>
        <Button
          onClick={() => {
            setGame(newGame(seats.map((s) => s.id), { bothWays }));
            setSel([]);
            setRevealedFor(null);
            setPhase('playing');
          }}
        >
          Empezar
        </Button>
      </div>
    );
  }

  if (!game) return null;
  // Quién tiene que elegir ahora (humanos en orden, de uno en uno si hay varios).
  const waiting = humans.filter((s) => !(game.picks[s.id]?.length));
  const chooser = game.phase === 'pick' ? (waiting[0]?.id ?? null) : null;
  const viewer = humans.length === 1 ? humans[0].id : chooser;
  const handVisible = Boolean(viewer && (humans.length === 1 || revealedFor === viewer));
  const canChoose = Boolean(chooser && viewer === chooser && handVisible);
  const limit = chooser ? maxPicks(game, chooser) : 1;
  const toggle = (uid: string) => {
    haptic(10);
    setSel((s) => (s.includes(uid) ? s.filter((x) => x !== uid) : s.length >= limit ? (limit === 1 ? [uid] : s) : [...s, uid]));
  };
  const confirm = () => {
    if (!chooser || !sel.length) return;
    playSoftDiceOrCardSound(soundOn, 'card');
    setGame((g) => (g ? setPicks(g, chooser, sel) : g));
    setSel([]);
    setRevealedFor(null);
  };
  const current = game.roundScores[game.roundScores.length - 1];

  return (
    <div className="space-y-4">
      <ArcadeTopBar
        gameId={GAME}
        eyebrow={`Sushi Go! · ronda ${game.round} de 3${game.bothWays ? ' · a ambos lados' : ''}`}
        title={phase === 'finished' ? `🏆 Gana ${(game.winners ?? []).map((p) => names[p]).join(' y ')}` : game.phase === 'roundEnd' ? `Fin de la ronda ${game.round}` : 'Elegid una carta'}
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
          <div className="card space-y-1 p-4 text-sm text-zinc-200">
            <p className="font-bold text-pink-200">🍮 Postre</p>
            {seats.map((s) => (
              <p key={s.id}>
                {s.name}: {game.puddings[s.id]} {game.puddings[s.id] === 1 ? 'pudin' : 'púdines'} → <b>{(game.finalPudding?.[s.id] ?? 0) >= 0 ? '+' : ''}{game.finalPudding?.[s.id] ?? 0}</b>
              </p>
            ))}
          </div>
          <ArcadeVictoryBanner ranking={ranking} savedToStats={savedDone} onRematch={() => startNew({ seats, recordInStats, soundOn })} onChangeSetup={() => setPhase('setup')} onBackToLobby={onBackToLobby} />
        </>
      )}

      {phase === 'playing' && (
        <div className={cn('card sticky top-2 z-20 space-y-3 p-4', canChoose && 'ring-2 ring-amber-400')} aria-live="polite">
          {game.phase === 'roundEnd' && current ? (
            <div className="space-y-2">
              <p className="text-sm font-bold text-emerald-300">Puntos de la ronda {current.round}</p>
              <ul className="space-y-0.5 text-xs text-zinc-200">
                {seats.map((s) => (
                  <li key={s.id}>
                    <b>{s.name}</b>: +{current.points[s.id]} {current.detail[s.id].length ? `(${current.detail[s.id].join(', ')})` : ''} · total {game.scores[s.id]}
                  </li>
                ))}
              </ul>
              <Button onClick={() => setGame((g) => (g ? nextRound(g) : g))}>Empezar la ronda {game.round + 1}</Button>
            </div>
          ) : chooser ? (
            <p className="text-sm text-zinc-200">
              <Hand className="mr-1 inline size-4" />
              {seatOf(chooser).name}: elige {limit === 2 ? 'una carta (o dos con tus palillos: «¡Sushi Go!»)' : 'una carta'} y pulsa «Elegir».
            </p>
          ) : (
            <p className="inline-flex items-center gap-1.5 text-sm text-cyan-200">
              <Bot className="size-4 animate-bounce" /> Revelando las cartas…
            </p>
          )}
          {game.lastReveal && game.phase === 'pick' && (
            <div>
              <p className="mb-1 text-[11px] text-zinc-400">Última jugada (revelada a la vez):</p>
              <div className="flex flex-wrap gap-3">
                {seats.map((s) => (
                  <div key={s.id} className="flex items-center gap-1">
                    <span className="text-[11px] font-bold text-zinc-300">{s.name}</span>
                    {(game.lastReveal![s.id] ?? []).map((k, i) => (
                      <SCardView key={i} k={k} scale={0.7} />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {phase === 'playing' && <LastMoves log={game.log} />}

      <div className="grid gap-3 md:grid-cols-2">
        {seats.map((s) => {
          const b = tableBreakdown(game.table[s.id] ?? []);
          return (
            <div key={s.id} className="card space-y-2 p-3">
              <div className="flex items-center gap-2">
                <SeatToken gameId={GAME} seatIndex={seatIdx(s.id)} avatar={s.avatar} color={s.color} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-zinc-100">{s.name}</p>
                  <p className="text-[11px] text-zinc-400">
                    {game.scores[s.id]} pts · {b.rolls} rollos de maki · 🍮 {game.puddings[s.id] + (game.phase === 'pick' ? b.puddings : 0)}
                  </p>
                </div>
                {game.phase === 'pick' && <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold', game.picks[s.id]?.length ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/5 text-zinc-400')}>{game.picks[s.id]?.length ? 'Ha elegido' : 'Eligiendo'}</span>}
              </div>
              <Tableau cards={game.table[s.id] ?? []} />
            </div>
          );
        })}
      </div>

      {phase === 'playing' && game.phase === 'pick' && viewer && (
        <div className="card space-y-2 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-extrabold text-zinc-100">Tu mano · {seatOf(viewer).name}</p>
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
              <div className="flex flex-wrap gap-2 pt-2 pl-2">
                {game.hands[viewer].map((c) => (
                  <SCardView key={c.uid} k={c.k} onClick={canChoose ? () => toggle(c.uid) : undefined} selected={sel.indexOf(c.uid) + 1 || undefined} />
                ))}
              </div>
              {canChoose && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button disabled={!sel.length} onClick={confirm}>
                    {sel.length === 2 ? '¡Sushi Go! Elegir las dos' : 'Elegir'}
                  </Button>
                  {limit === 2 && <span className="text-xs text-zinc-400">Tienes palillos delante: puedes elegir dos cartas.</span>}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
