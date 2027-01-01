import { Gem, Timer } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { clearArcadeSession, loadArcadeSession, saveArcadeSession } from '../../lib/arcadeStore';
import { haptic, playDiceShake, playVictorySound } from '../../lib/sound';
import { cn } from '../../lib/utils';
import {
  cardsPerPlayer,
  checkOrder,
  curseById,
  CURSES,
  currentEvent,
  dealFor,
  EVENTS,
  eventById,
  finishCheck,
  grab,
  newGame,
  setEvent,
  start,
  suggest,
  winners,
  type MRoundEntry,
  type MState,
} from '../../games/morada/engine';
import { closeRound, dealRound, grabberOf, newDigital, type DState } from '../../games/morada/digital';
import { SeatToken } from '../kit/Pieces';
import { DigitalCheck, DigitalTurn } from './MoradaDigital';
import { Button } from '../ui/Button';
import { ArcadeMatchSetupCard, ArcadeTopBar, ArcadeVictoryBanner, LastMoves, recordArcadeResultInStats, type ArcadeSeat } from './ArcadeSetupAndFinish';

const GAME = 'morada' as const;

interface Session {
  seats: ArcadeSeat[];
  game: MState | null;
  recordInStats: boolean;
  soundOn: boolean;
  mode?: 'digital' | 'mesa';
  digital?: DState | null;
}

const emptyEntry = (): MRoundEntry => ({ points: 0, correct: 0, incomplete: 0, wrong: 0 });

function Num({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="flex flex-col gap-0.5 text-[11px] text-zinc-400">
      {label}
      <input type="number" min={0} max={99} inputMode="numeric" value={value} onChange={(e) => onChange(Math.max(0, Math.round(Number(e.target.value) || 0)))} className="w-16 rounded-lg border border-line bg-surface-2 px-1.5 py-1 text-center font-mono text-sm text-zinc-100" />
    </label>
  );
}

function Stopwatch({ since }: { since?: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(t);
  }, []);
  const s = Math.max(0, Math.floor((now - (since ?? now)) / 1000));
  return (
    <span className="font-mono text-4xl font-black text-violet-200 tabular-nums">
      {Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}
    </span>
  );
}

export function MoradaGame({ customCover, onBackToLobby }: { customCover?: string | null; onBackToLobby: () => void }) {
  const savedInit = useMemo(() => loadArcadeSession<Session>(GAME), []);
  const [phase, setPhase] = useState<'setup' | 'options' | 'playing' | 'finished'>('setup');
  const [hasSaved, setHasSaved] = useState(Boolean(savedInit?.state?.game));
  const [seats, setSeats] = useState<ArcadeSeat[]>([]);
  const [game, setGame] = useState<MState | null>(null);
  const [recordInStats, setRecordInStats] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [savedDone, setSavedDone] = useState(false);
  const [withEvents, setWithEvents] = useState(false);
  const [count, setCount] = useState<string | null>(null);
  const [entries, setEntries] = useState<Record<string, MRoundEntry>>({});
  const [bonus, setBonus] = useState(0);
  const [curse, setCurse] = useState<string>('');
  const [nextEvent, setNextEvent] = useState<string>('');
  const [mode, setMode] = useState<'digital' | 'mesa'>('digital');
  const [digital, setDigital] = useState<DState | null>(null);

  const names = useMemo(() => Object.fromEntries(seats.map((s) => [s.id, s.name])), [seats]);
  const seatIdx = (pid: string) => seats.findIndex((s) => s.id === pid);
  const seatOf = (pid: string) => seats.find((s) => s.id === pid)!;

  useEffect(() => {
    if (phase !== 'playing' || !game) return;
    saveArcadeSession<Session>(GAME, `Ronda ${game.round} de ${game.rounds}`, seats.map((s) => s.name).join(', '), { seats, game, recordInStats, soundOn, mode, digital });
  }, [phase, game, seats, recordInStats, soundOn, mode, digital]);

  const ranking = useMemo(() => (game ? seats.map((s) => ({ seat: s, total: game.points[s.id] ?? 0 })).sort((a, b) => b.total - a.total || (game.cards[b.seat.id] ?? 0) - (game.cards[a.seat.id] ?? 0)) : []), [seats, game]);

  useEffect(() => {
    if (phase !== 'playing' || game?.phase !== 'over') return;
    clearArcadeSession(GAME);
    setHasSaved(false);
    setPhase('finished');
    if (soundOn) playVictorySound();
    if (recordInStats) void recordArcadeResultInStats({ catalogGameId: 'la-morada-maldita', winCondition: 'high', seats, finalTotals: game.points }).then((id) => id && setSavedDone(true));
  }, [phase, game, seats, soundOn, recordInStats]);

  // Al entrar en la comprobación, se prepara el formulario con propuestas de maldición y evento.
  useEffect(() => {
    if (game?.phase !== 'check') return;
    setEntries(Object.fromEntries(game.order.map((p) => [p, emptyEntry()])));
    setBonus(0);
    setCurse(suggest(CURSES, game.usedCurses));
    setNextEvent(game.events ? suggest(EVENTS, game.usedEvents) : '');
  }, [game?.phase, game?.round]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mesa digital: se reparten las cartas de reto al empezar cada ronda.
  useEffect(() => {
    if (mode !== 'digital' || phase !== 'playing' || !game || game.phase !== 'ready') return;
    setDigital((d) => {
      const base = d ?? newDigital();
      if (Object.keys(base.runs).length) return base;
      return dealRound(base, Object.fromEntries(game.order.map((p) => [p, dealFor(game, p)])));
    });
  }, [mode, phase, game]);

  // Cuenta atrás «3, 2, 1, ¡a por las gemas!» (la pulsa alguien: no avanza sola por turnos).
  function countdown() {
    const steps = ['3', '2', '1', '¡A por las gemas!'];
    steps.forEach((t, i) =>
      window.setTimeout(() => {
        setCount(t);
        haptic(20);
        if (soundOn) playDiceShake(i === 3 ? 500 : 120);
        if (i === 3) {
          setGame((g) => (g ? start(g) : g));
          window.setTimeout(() => setCount(null), 900);
        }
      }, i * 800),
    );
  }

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
        maxPlayers={6}
        minPlayers={2}
        noCpu
        onBackToLobby={onBackToLobby}
        onResumeSaved={() => {
          const env = loadArcadeSession<Session>(GAME);
          if (!env?.state?.game) return;
          setSeats(env.state.seats);
          setGame(env.state.game);
          setRecordInStats(env.state.recordInStats);
          setSoundOn(env.state.soundOn);
          setMode(env.state.mode ?? 'mesa');
          setDigital(env.state.digital ?? null);
          setPhase('playing');
        }}
        onDiscardSaved={() => {
          clearArcadeSession(GAME);
          setHasSaved(false);
        }}
        onStartNew={startNew}
        rulesHighlight={
          <p>
            <b>2 a 6 jugadores.</b> Mesa digital con las 65 gemas y las 100 cartas de reto (cada uno juega su turno con cronómetro), o acompañante
            para jugar con la caja de verdad.
          </p>
        }
      />
    );
  }

  if (phase === 'options') {
    const n = seats.length;
    return (
      <div className="card mx-auto max-w-xl space-y-4 p-5">
        <p className="text-lg font-extrabold text-zinc-50">Preparación</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {(
            [
              ['digital', 'Mesa digital', 'Las 65 gemas y las 100 cartas en la pantalla. Cada uno juega su turno con cronómetro y la app lo junta como si hubierais jugado a la vez.'],
              ['mesa', 'Con la caja de verdad', 'Jugáis con las gemas y las cartas físicas; la app lleva la cuenta atrás, las rondas, el botín y los puntos.'],
            ] as const
          ).map(([id, t, d]) => (
            <button key={id} type="button" onClick={() => setMode(id)} className={cn('rounded-xl border p-3 text-left', mode === id ? 'border-violet-400 bg-violet-500/15' : 'border-line bg-surface-2/40')}>
              <p className="text-sm font-bold text-zinc-100">{t}</p>
              <p className="text-[11px] text-zinc-400">{d}</p>
            </button>
          ))}
        </div>
        {mode === 'digital' ? (
          <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-300">
            <li>
              Se reparten <b>{cardsPerPlayer(n)} cartas de reto</b> a cada jugador y se juegan <b>{n <= 4 ? 5 : 4} rondas</b>.
            </li>
            <li>Las fotos de tus gemas y cartas se importan en Ajustes → Piezas (kit de La Morada Maldita). Sin fotos se ven dibujadas con su forma y color.</li>
            <li>Las cartas de número de lados y la regla de la gema redonda las comprueba la app; el resto de retos los comprobáis entre todos.</li>
          </ul>
        ) : (
        <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-300">
          <li>Extended las 65 gemas boca arriba, todas a la vista, con la joya morada en el centro.</li>
          <li>
            Mezclad las cartas de reto y repartid <b>{cardsPerPlayer(n)} a cada jugador</b>, en fila y boca abajo, sin mirarlas.
          </li>
          <li>
            Mezclad las cartas de maldición/evento y poned <b>{n <= 4 ? 5 : 4}</b> a un lado: se juegan <b>{n <= 4 ? 5 : 4} rondas</b>. El resto, a la caja.
          </li>
        </ul>
        )}
        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-surface-2/40 px-3.5 py-2.5 text-xs">
          <span className="pr-2 text-zinc-200">
            <b>Variante con eventos</b>: la cara de evento que se ve afecta a todos esa ronda.
          </span>
          <input type="checkbox" checked={withEvents} onChange={(e) => setWithEvents(e.target.checked)} className="size-4 accent-violet-500" />
        </label>
        <Button
          onClick={() => {
            setGame(newGame(seats.map((s) => s.id), { events: withEvents }));
            setDigital(mode === 'digital' ? newDigital() : null);
            setPhase('playing');
          }}
        >
          Empezar
        </Button>
      </div>
    );
  }

  if (!game) return null;
  const ev = currentEvent(game);
  const order = game.phase === 'check' ? checkOrder(game) : game.order;
  const g = game.grabber;
  const gEntry = g ? entries[g] : null;
  const perfect = Boolean(gEntry && gEntry.wrong === 0);
  const setE = (p: string, k: keyof MRoundEntry, v: number) => setEntries((e) => ({ ...e, [p]: { ...(e[p] ?? emptyEntry()), [k]: v } }));

  return (
    <div className="space-y-4">
      <ArcadeTopBar
        gameId={GAME}
        eyebrow={`La Morada Maldita · ronda ${game.round} de ${game.rounds}`}
        title={phase === 'finished' ? `🏆 ${winners(game).length > 1 ? 'Ganan' : 'Gana'} ${winners(game).map((p) => names[p]).join(' y ')}` : game.phase === 'playing' || (mode === 'digital' && game.phase === 'ready') ? '¡A por las gemas!' : game.phase === 'check' ? 'Comprobación de los retos' : 'Preparad la ronda'}
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((s) => !s)}
        onBackToLobby={onBackToLobby}
        onRestartSetup={() => {
          setHasSaved(Boolean(loadArcadeSession<Session>(GAME)?.state?.game));
          setPhase('setup');
        }}
      />

      {phase === 'finished' && <ArcadeVictoryBanner ranking={ranking} savedToStats={savedDone} onRematch={() => startNew({ seats, recordInStats, soundOn })} onChangeSetup={() => setPhase('setup')} onBackToLobby={onBackToLobby} />}

      {count && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/70">
          <span className="animate-pulse text-center text-6xl font-black text-violet-200 drop-shadow-lg sm:text-8xl">{count}</span>
        </div>
      )}

      {phase === 'playing' && mode === 'mesa' && game.phase === 'ready' && (
        <div className="card space-y-4 p-4">
          <p className="text-sm text-zinc-200">
            Repartid las cartas de reto boca abajo, en fila.{' '}
            {game.order.map((p) => `${names[p]}: ${dealFor(game, p)}`).join(' · ')}. Botín bajo la joya: <b>{game.botin.cards}</b> {game.botin.cards === 1 ? 'carta' : 'cartas'}.
          </p>
          {game.events && (
            <div className="rounded-xl border border-cyan-400/30 bg-cyan-500/10 p-3 text-sm text-cyan-100">
              <div className="flex flex-wrap items-center gap-2">
                <b>Evento de esta ronda:</b>
                <select value={game.event ?? ''} onChange={(e) => setGame((x) => (x ? setEvent(x, e.target.value) : x))} className="rounded-lg border border-line bg-surface-2 px-2 py-1 text-xs text-zinc-100" aria-label="Evento que se ve en la mesa">
                  {EVENTS.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
                <span className="text-[11px] text-cyan-200/70">(elige el que se ve en tu mesa)</span>
              </div>
              {ev && <p className="mt-1 text-xs">{ev.text}</p>}
            </div>
          )}
          <Button className="h-14 w-full text-lg" onClick={countdown}>
            <Gem className="size-5" /> 3, 2, 1… ¡a por las gemas!
          </Button>
        </div>
      )}

      {phase === 'playing' && mode === 'mesa' && game.phase === 'playing' && (
        <div className="card space-y-4 p-4">
          <div className="flex items-center justify-center gap-3">
            <Timer className="size-7 text-violet-300" />
            <Stopwatch since={game.startedAt} />
          </div>
          {ev && (
            <p className="rounded-xl border border-cyan-400/30 bg-cyan-500/10 p-2 text-xs text-cyan-100">
              <b>Evento · {ev.name}:</b> {ev.text}
            </p>
          )}
          <p className="text-center text-sm text-zinc-300">Solo una mano. ¿Quién ha completado todos sus retos y coge la joya morada?</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {game.order.map((p) => (
              <Button key={p} variant="secondary" className="h-14 text-base" onClick={() => setGame((x) => (x ? grab(x, p, names) : x))}>
                💜 {seatOf(p).avatar} {names[p]}
              </Button>
            ))}
          </div>
        </div>
      )}

      {phase === 'playing' && mode === 'digital' && digital && game.phase === 'ready' && (() => {
        const pid = game.order.find((p) => !digital.played.includes(p));
        if (!pid || !digital.runs[pid]) return null;
        return (
          <DigitalTurn
            key={`${game.round}-${pid}`}
            game={game}
            d={digital}
            pid={pid}
            name={names[pid]}
            soundOn={soundOn}
            onChange={setDigital}
            onDone={(d) => {
              setDigital(d);
              if (game.order.every((p) => d.played.includes(p))) {
                const gb = grabberOf(d, game.order) ?? game.order[0];
                setGame((x) => (x ? grab(start(x), gb, names) : x));
              }
            }}
          />
        );
      })()}

      {phase === 'playing' && mode === 'digital' && digital && game.phase === 'check' && g && (
        <DigitalCheck
          game={game}
          d={digital}
          names={names}
          onFinish={(verdicts) => {
            const endAt = digital.runs[g]?.doneAt ?? null;
            const r = closeRound(digital, game.order, verdicts, endAt, g);
            const cu = suggest(CURSES, game.usedCurses);
            const ne = game.events && game.round < game.rounds ? suggest(EVENTS, game.usedEvents) : undefined;
            setDigital(r.d);
            setGame((x) => (x ? finishCheck(x, { entries: r.entries, bonusPoints: r.bonusPoints, curse: cu, nextEvent: ne }, names) : x));
          }}
        />
      )}

      {phase === 'playing' && mode === 'mesa' && game.phase === 'check' && g && (
        <div className="card space-y-4 p-4">
          <p className="text-sm text-zinc-200">
            Comprobad empezando por <b>{names[g]}</b> y en el sentido de las agujas del reloj. Apunta, para cada uno, los retos correctos (y los puntos de sus
            esquinas), los incorrectos (se descartan) y los que no completó (van al botín). Las gemas vuelven al centro cuando todos hayan comprobado.
          </p>
          <div className="space-y-2">
            {order.map((p) => (
              <div key={p} className={cn('flex flex-wrap items-end gap-3 rounded-xl border p-3', p === g ? 'border-violet-400/60 bg-violet-500/10' : 'border-line bg-white/5')}>
                <p className="w-full text-sm font-bold text-zinc-100 sm:w-40">
                  {seatOf(p).avatar} {names[p]} {p === g && '💜'}
                </p>
                <Num label="Retos correctos" value={entries[p]?.correct ?? 0} onChange={(v) => setE(p, 'correct', v)} />
                <Num label="Sus puntos" value={entries[p]?.points ?? 0} onChange={(v) => setE(p, 'points', v)} />
                <Num label="Incorrectos" value={entries[p]?.wrong ?? 0} onChange={(v) => setE(p, 'wrong', v)} />
                <Num label="Sin completar" value={entries[p]?.incomplete ?? 0} onChange={(v) => setE(p, 'incomplete', v)} />
              </div>
            ))}
          </div>
          {perfect ? (
            <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-sm text-amber-100">
              {game.botin.cards > 0 ? (
                <p>
                  {names[g]} no ha fallado ninguno: <b>se lleva el botín ({game.botin.cards} cartas)</b>.
                </p>
              ) : (
                <p>
                  {names[g]} no ha fallado ninguno y no hay botín: <b>roba 2 cartas de reto como premio</b>.
                </p>
              )}
              <div className="mt-2">
                <Num label="Puntos de esas cartas" value={bonus} onChange={setBonus} />
              </div>
            </div>
          ) : (
            game.botin.cards > 0 && <p className="text-xs text-zinc-400">{names[g]} ha fallado algún reto: el botín se queda en el centro y crece.</p>
          )}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/10 p-3 text-sm text-fuchsia-100">
            <b>{names[g]} roba la carta de maldición:</b>
            <select value={curse} onChange={(e) => setCurse(e.target.value)} className="rounded-lg border border-line bg-surface-2 px-2 py-1 text-xs text-zinc-100" aria-label="Maldición que ha salido">
              {CURSES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <span className="text-[11px] text-fuchsia-200/70">{game.round >= game.rounds ? 'Es la última ronda: se la lleva, pero no se usa.' : 'Le afecta la ronda siguiente.'}</span>
            {game.events && game.round < game.rounds && (
              <>
                <b className="ml-2">Nuevo evento a la vista:</b>
                <select value={nextEvent} onChange={(e) => setNextEvent(e.target.value)} className="rounded-lg border border-line bg-surface-2 px-2 py-1 text-xs text-zinc-100" aria-label="Evento que se descubre">
                  {EVENTS.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
          <Button onClick={() => setGame((x) => (x ? finishCheck(x, { entries, bonusPoints: perfect ? bonus : 0, curse, nextEvent: nextEvent || undefined }, names) : x))}>
            {game.round >= game.rounds ? 'Terminar la partida' : `Pasar a la ronda ${game.round + 1}`}
          </Button>
        </div>
      )}

      {phase === 'playing' && <LastMoves log={game.log} />}

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {seats.map((s) => {
          const c = curseById(game.curses[s.id]);
          return (
            <div key={s.id} className={cn('card space-y-1.5 p-3', c && 'ring-2 ring-fuchsia-400/60')}>
              <div className="flex items-center gap-2">
                <SeatToken gameId={GAME} seatIndex={seatIdx(s.id)} avatar={s.avatar} color={s.color} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-zinc-100">{s.name}</p>
                  <p className="text-[11px] text-zinc-400">
                    {game.points[s.id]} puntos · {game.cards[s.id]} retos conseguidos
                  </p>
                </div>
              </div>
              {c && game.phase !== 'over' && (
                <p className="rounded-lg bg-fuchsia-500/15 p-2 text-[11px] text-fuchsia-100">
                  <b>Maldito · {c.name}:</b> {c.text}
                </p>
              )}
            </div>
          );
        })}
      </div>
      {game.events && game.phase === 'over' && <p className="text-xs text-zinc-500">Eventos jugados: {game.usedEvents.map((e) => eventById(e)?.name).join(', ')}.</p>}
    </div>
  );
}
