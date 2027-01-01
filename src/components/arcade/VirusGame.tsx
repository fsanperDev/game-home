import { Bot, Eye, Trash2 } from 'lucide-react';
import { clearCpuTimeout, cpuTimeout } from '../../lib/cpuSpeed';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { ARCADE_UNIQUE_CARDS, clearArcadeSession, loadArcadeSession, saveArcadeSession } from '../../lib/arcadeStore';
import { haptic, playVictorySound } from '../../lib/sound';
import { cn } from '../../lib/utils';
import {
  apply,
  bodyScore,
  cardName,
  contagionPlan,
  cpuMove,
  currentPlayer,
  healthy,
  isComplete,
  medicineEffect,
  movesFor,
  newGame,
  status,
  validContagion,
  virusEffect,
  type ContagionStep,
  type OrganSlot,
  type VirusCard,
  type VirusMove,
  type VirusState,
} from '../../games/virus/engine';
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

const GAME = 'virus' as const;
const SLOTS = Object.fromEntries(ARCADE_UNIQUE_CARDS.virus.map((s) => [s.key, s]));

interface Session {
  seats: ArcadeSeat[];
  game: VirusState | null;
  recordInStats: boolean;
  soundOn: boolean;
}

const STATUS_LABEL = { free: 'Libre', infected: 'Infectado', vaccinated: 'Vacunado', immune: 'Inmune' } as const;

function CardFace({ c }: { c: VirusCard }) {
  const s = SLOTS[c.slot];
  const color = c.color === 'multi' ? 'linear-gradient(135deg,#dc2626,#eab308,#16a34a,#2563eb)' : s?.defaultColor ?? '#334155';
  const kind = c.kind === 'organ' ? 'Órgano' : c.kind === 'virus' ? 'Virus' : c.kind === 'medicine' ? 'Medicina' : 'Tratamiento';
  return (
    <div
      className="flex h-full w-full flex-col items-center justify-between p-1 text-white"
      style={{ background: c.color ? (c.color === 'multi' ? color : `linear-gradient(155deg, ${color}, color-mix(in srgb, ${color} 50%, #05060a))`) : `linear-gradient(155deg, ${s?.defaultColor}, #1e1b4b)` }}
    >
      <span className="self-start text-[7.5px] leading-none font-black uppercase opacity-90">{kind}</span>
      <span className="text-xl leading-none">{s?.badgeText}</span>
      <span className="px-0.5 text-center text-[7.5px] leading-tight font-bold">{c.kind === 'treatment' ? cardName(c) : s?.label.split(' ').slice(1).join(' ')}</span>
    </div>
  );
}

function VCardView({ c, onClick, selected, small, highlight }: { c: VirusCard; onClick?: () => void; selected?: boolean; small?: boolean; highlight?: boolean }) {
  return (
    <KitCard
      as={onClick ? 'button' : 'div'}
      {...(onClick ? { type: 'button' as const, 'aria-pressed': selected } : {})}
      gameId={GAME}
      slot={c.slot}
      label={cardName(c)}
      aria-label={cardName(c)}
      scale={small ? 0.72 : 1}
      disabled={!onClick}
      onClick={onClick}
      className={cn('shadow-md transition-transform', onClick && 'cursor-pointer hover:-translate-y-1', selected && '-translate-y-2 ring-3 ring-amber-300', highlight && 'ring-3 ring-emerald-300')}
    >
      <CardFace c={c} />
    </KitCard>
  );
}

function OrganView({ o, onClick, highlight, hint }: { o: OrganSlot; onClick?: () => void; highlight?: boolean; hint?: string }) {
  const st = status(o);
  return (
    <div className="flex flex-col items-center gap-0.5">
      <button
        type="button"
        disabled={!onClick}
        onClick={onClick}
        title={hint}
        aria-label={`${cardName(o.organ)} (${STATUS_LABEL[st]})${hint ? ` · ${hint}` : ''}`}
        className={cn('relative rounded-xl transition-transform', onClick && 'cursor-pointer hover:-translate-y-1', highlight && 'ring-3 ring-amber-300 ring-offset-2 ring-offset-transparent')}
      >
        <VCardView c={o.organ} small />
        {o.on.map((c, i) => (
          <div key={c.uid} className={cn('absolute', st === 'immune' && 'rotate-90')} style={{ left: 10 + i * 8, top: 14 + i * 8 }}>
            <VCardView c={c} small />
          </div>
        ))}
      </button>
      <span className={cn('mt-5 text-[10px] font-bold', st === 'infected' ? 'text-rose-300' : st === 'immune' ? 'text-amber-200' : st === 'vaccinated' ? 'text-sky-300' : 'text-emerald-300')}>
        {STATUS_LABEL[st]}
      </span>
    </div>
  );
}

export function VirusGame({ customCover, onBackToLobby }: { customCover?: string | null; onBackToLobby: () => void }) {
  const savedInit = useMemo(() => loadArcadeSession<Session>(GAME), []);
  const [phase, setPhase] = useState<'setup' | 'starter' | 'playing' | 'finished'>('setup');
  const [hasSaved, setHasSaved] = useState(Boolean(savedInit));
  const [seats, setSeats] = useState<ArcadeSeat[]>([]);
  const [game, setGame] = useState<VirusState | null>(null);
  const [recordInStats, setRecordInStats] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [savedDone, setSavedDone] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [firstOrgan, setFirstOrgan] = useState<{ pid: string; organ: string } | null>(null);
  /** Jugador elegido como destino de la carta (paso 1 de «¿a quién?»). */
  const [targetPid, setTargetPid] = useState<string | null>(null);
  /** Reparto del Contagio que va eligiendo el jugador. */
  const [spread, setSpread] = useState<ContagionStep[] | null>(null);
  const [discarding, setDiscarding] = useState<string[] | null>(null);
  const [revealedFor, setRevealedFor] = useState<string | null>(null);

  const names = useMemo(() => Object.fromEntries(seats.map((s) => [s.id, s.name])), [seats]);
  const seatOf = (pid: string) => seats.find((s) => s.id === pid)!;
  const humans = seats.filter((s) => !s.isCpu);

  useEffect(() => {
    if (phase !== 'playing' || !game) return;
    saveArcadeSession<Session>(GAME, `Turno de ${names[currentPlayer(game)] ?? ''}`, seats.map((s) => s.name).join(', '), { seats, game, recordInStats, soundOn });
  }, [phase, game, seats, recordInStats, soundOn, names]);

  const turnPid = game ? currentPlayer(game) : null;
  useEffect(() => {
    setSel(null);
    setFirstOrgan(null);
    setDiscarding(null);
    setTargetPid(null);
    setSpread(null);
  }, [game]);

  const ranking = useMemo(
    () =>
      seats
        .map((s) => ({ seat: s, total: game ? game.bodies[s.id].filter(healthy).length : 0 }))
        .sort((a, b) => (a.seat.id === game?.winner ? -1 : b.seat.id === game?.winner ? 1 : b.total - a.total)),
    [seats, game],
  );

  useEffect(() => {
    if (phase !== 'playing' || !game?.winner) return;
    clearArcadeSession(GAME);
    setHasSaved(false);
    setPhase('finished');
    if (soundOn) playVictorySound();
    if (recordInStats) {
      const totals = Object.fromEntries(seats.map((s) => [s.id, s.id === game.winner ? 1 : 0]));
      void recordArcadeResultInStats({ catalogGameId: 'virus', winCondition: 'high', seats, finalTotals: totals }).then((id) => id && setSavedDone(true));
    }
  }, [phase, game, seats, soundOn, recordInStats]);

  useEffect(() => {
    if (phase !== 'playing' || !game || game.winner || !turnPid || !seatOf(turnPid)?.isCpu) return;
    const t = cpuTimeout(() => {
      playSoftDiceOrCardSound(soundOn, 'card');
      setGame((g) => (g ? cpuMove(g, names) : g));
    }, 950);
    return () => clearCpuTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, game, turnPid, names, soundOn]);

  function startNew(c: { seats: ArcadeSeat[]; recordInStats: boolean; soundOn: boolean }) {
    setSeats(c.seats);
    setRecordInStats(c.recordInStats);
    setSoundOn(c.soundOn);
    setSavedDone(false);
    setGame(null);
    setRevealedFor(null);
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
            <b>2 a 6 jugadores · gana quien complete antes su cuerpo con 4 órganos sanos.</b> Con varios jugadores humanos en el mismo
            dispositivo, cada uno ve su mano en su turno. Cambia el aspecto de las 68 cartas en <b>Piezas</b>.
          </p>
        }
      />
    );
  }

  if (phase === 'starter') {
    return (
      <div className="card mx-auto max-w-lg space-y-3 p-5 text-center">
        <p className="text-lg font-extrabold text-zinc-50">¿Quién empieza?</p>
        <p className="text-xs text-zinc-400">El reglamento no dice quién empieza: elegidlo vosotros. El turno pasa al siguiente jugador.</p>
        <div className="flex flex-wrap justify-center gap-2">
          {seats.map((s, i) => (
            <Button key={s.id} variant="secondary" onClick={() => (setGame(newGame(seats.map((x) => x.id), i, Math.random, names)), setPhase('playing'))}>
              {s.avatar} {s.name}
            </Button>
          ))}
          <Button
            onClick={() => {
              setGame(newGame(seats.map((x) => x.id), Math.floor(Math.random() * seats.length), Math.random, names));
              setPhase('playing');
            }}
          >
            Al azar
          </Button>
        </div>
      </div>
    );
  }

  if (!game || !turnPid) return null;
  const turnSeat = seatOf(turnPid);
  const humanTurn = !game.winner && !turnSeat.isCpu;
  const viewer = humans.length === 1 ? humans[0].id : humanTurn ? turnPid : null;
  const handVisible = Boolean(viewer && (humans.length === 1 || revealedFor === viewer));
  const canAct = humanTurn && handVisible && viewer === turnPid;
  const selCard = sel ? game.hands[turnPid].find((c) => c.uid === sel) ?? null : null;
  const moves: VirusMove[] = canAct && sel ? movesFor(game, sel) : [];

  const play = (m: VirusMove) => {
    haptic(14);
    playSoftDiceOrCardSound(soundOn, 'card');
    setGame((g) => (g ? apply(g, m, names, (p) => bodyScore(g.bodies[p])) : g));
  };

  /** Jugada que corresponde a tocar este órgano con la carta seleccionada. */
  const organMove = (pid: string, organ: string): VirusMove | null => {
    for (const m of moves) {
      if (m.t === 'virus' && m.target === pid && m.organ === organ) return m;
      if (m.t === 'medicine' && pid === turnPid && m.organ === organ) return m;
      if (m.t === 'thief' && m.from === pid && m.organ === organ) return m;
      if (m.t === 'transplant') {
        if (!firstOrgan) {
          if ((m.a.pid === pid && m.a.organ === organ) || (m.b.pid === pid && m.b.organ === organ)) return m;
        } else {
          const pair = [m.a, m.b];
          if (pair.some((x) => x.pid === firstOrgan.pid && x.organ === firstOrgan.organ) && pair.some((x) => x.pid === pid && x.organ === organ)) return m;
        }
      }
    }
    return null;
  };

  const hintFor = (o: OrganSlot): string | undefined => {
    if (!selCard) return undefined;
    if (selCard.kind === 'virus') return { infect: 'Infectar', extirpate: 'Extirpar', devaccinate: 'Destruir vacuna' }[virusEffect(selCard, o) ?? 'infect'];
    if (selCard.kind === 'medicine') return { cure: 'Curar', vaccinate: 'Vacunar', immunize: 'Inmunizar' }[medicineEffect(selCard, o) ?? 'cure'];
    if (selCard.treatment === 'thief') return 'Robar';
    if (selCard.treatment === 'transplant') return firstOrgan ? 'Cambiar por este' : 'Elegir para el Transplante';
    return undefined;
  };

  const tapOrgan = (pid: string, organ: string) => {
    const m = organMove(pid, organ);
    if (!m) return;
    if (m.t === 'transplant' && !firstOrgan) return setFirstOrgan({ pid, organ });
    play(m);
  };

  const g0: VirusState = game;
  const directMove = moves.find((m) => m.t === 'organ' || m.t === 'glove');
  const contagionMove = moves.find((m) => m.t === 'contagion');

  /** Jugadores a los que se puede lanzar la carta elegida (virus, Ladrón, Transplante). */
  const playersFor = (): string[] => {
    const out = new Set<string>();
    for (const m of moves) {
      if (m.t === 'virus') out.add(m.target);
      if (m.t === 'thief') out.add(m.from);
      if (m.t === 'transplant') {
        if (!firstOrgan) {
          out.add(m.a.pid);
          out.add(m.b.pid);
        } else {
          const pair = [m.a, m.b];
          const other = pair.find((x) => !(x.pid === firstOrgan.pid && x.organ === firstOrgan.organ));
          if (pair.some((x) => x.pid === firstOrgan.pid && x.organ === firstOrgan.organ) && other) out.add(other.pid);
        }
      }
    }
    return seats.map((x) => x.id).filter((id) => out.has(id));
  };
  const organsOf = (pid: string) => g0.bodies[pid].filter((o) => organMove(pid, o.organ.uid));
  const organLabel = (o: OrganSlot) => `${cardName(o.organ).replace('Órgano ', 'órgano ')}${status(o) === 'free' ? '' : ` (${{ infected: 'infectado', vaccinated: 'vacunado', immune: 'inmune' }[status(o) as 'infected' | 'vaccinated' | 'immune']})`}`;

  function actionPanel() {
    if (!selCard) {
      return (
        <div className="flex flex-wrap items-center gap-2">
          <p className="flex-1 text-sm text-zinc-200">Toca una carta de tu mano para jugarla. También puedes descartar las que quieras (una, dos o las tres).</p>
          <Button variant="secondary" onClick={() => setDiscarding([])}>
            <Trash2 className="size-4" /> Descartar cartas
          </Button>
        </div>
      );
    }
    const name = cardName(selCard);
    const discardBtn = (
      <Button variant="ghost" onClick={() => setDiscarding([selCard.uid])}>
        <Trash2 className="size-4" /> Descartar cartas
      </Button>
    );
    if (!moves.length) {
      return (
        <div className="flex flex-wrap items-center gap-2">
          <p className="flex-1 text-sm text-zinc-200">{name}: ahora mismo no se puede jugar. Elige otra o descártala.</p>
          {discardBtn}
        </div>
      );
    }
    if (directMove) {
      return (
        <div className="flex flex-wrap items-center gap-2">
          <p className="flex-1 text-sm text-zinc-200">{selCard.kind === 'organ' ? `${name}: va a tu cuerpo.` : `${name}: todos los demás descartan su mano y pierden su próximo turno.`}</p>
          <Button onClick={() => play(directMove)}>Jugar {name}</Button>
          {discardBtn}
        </div>
      );
    }
    if (errorMoves.length) {
      return (
        <div className="space-y-2">
          <p className="text-sm text-zinc-200">Error médico: ¿con quién cambias todo tu cuerpo?</p>
          <div className="flex flex-wrap gap-2">
            {errorMoves.map((m) => (
              <Button key={m.target} variant="secondary" onClick={() => play(m)}>
                {seatOf(m.target).avatar} {seatOf(m.target).name} · {g0.bodies[m.target].filter(healthy).length} sanos
              </Button>
            ))}
            {discardBtn}
          </div>
        </div>
      );
    }
    if (contagionMove) {
      const plan = spread ?? contagionPlan(g0, turnPid!, (pp) => bodyScore(g0.bodies[pp]));
      const mine = g0.bodies[turnPid!].filter((o) => status(o) === 'infected');
      const max = contagionPlan(g0, turnPid!).length;
      const ok = validContagion(g0, turnPid!, plan, max);
      const destFor = (o: OrganSlot) => {
        const used = new Set(plan.filter((x) => x.from !== o.organ.uid).map((x) => `${x.to.pid}:${x.to.organ}`));
        const out: { pid: string; organ: OrganSlot }[] = [];
        for (const p of seats) {
          if (p.id === turnPid) continue;
          for (const d of g0.bodies[p.id]) {
            if (status(d) !== 'free' || used.has(`${p.id}:${d.organ.uid}`)) continue;
            if (virusEffect(o.on[0], d) === 'infect') out.push({ pid: p.id, organ: d });
          }
        }
        return out;
      };
      const setDest = (from: string, value: string) => {
        const rest = plan.filter((x) => x.from !== from);
        if (value) {
          const [pid, organ] = value.split('|');
          rest.push({ from, to: { pid, organ } });
        }
        setSpread(rest);
      };
      return (
        <div className="space-y-2">
          <p className="text-sm text-zinc-200">
            Contagio: elige a qué órgano libre de otro jugador va cada virus. Hay que trasladar tantos como se pueda ({max}).
          </p>
          <div className="space-y-1.5">
            {mine.map((o) => {
              const cur = plan.find((x) => x.from === o.organ.uid);
              return (
                <label key={o.organ.uid} className="flex flex-wrap items-center gap-2 text-xs text-zinc-300">
                  <span className="w-44">{cardName(o.on[0])} de tu {organLabel(o).replace(' (infectado)', '')}</span>
                  <select
                    className="field h-9 min-w-48 px-2 text-xs"
                    value={cur ? `${cur.to.pid}|${cur.to.organ}` : ''}
                    onChange={(e) => setDest(o.organ.uid, e.target.value)}
                    aria-label={`Destino del ${cardName(o.on[0])}`}
                  >
                    <option value="">No lo traslado</option>
                    {destFor(o).map((d) => (
                      <option key={`${d.pid}|${d.organ.organ.uid}`} value={`${d.pid}|${d.organ.organ.uid}`}>
                        {seatOf(d.pid).name} · {organLabel(d.organ)}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button disabled={!ok} onClick={() => play({ t: 'contagion', card: contagionMove.card, plan })}>
              Contagiar {plan.length} virus
            </Button>
            {!ok && <span className="text-xs text-amber-200">Tienes que trasladar {max} virus (los que se puedan).</span>}
            {discardBtn}
          </div>
        </div>
      );
    }
    if (selCard.kind === 'medicine') {
      const mine = organsOf(turnPid!);
      return (
        <div className="space-y-2">
          <p className="text-sm text-zinc-200">{name}: ¿sobre cuál de tus órganos?</p>
          <div className="flex flex-wrap gap-2">
            {mine.map((o) => (
              <Button key={o.organ.uid} variant="secondary" onClick={() => tapOrgan(turnPid!, o.organ.uid)}>
                {hintFor(o)} {organLabel(o)}
              </Button>
            ))}
            {discardBtn}
          </div>
        </div>
      );
    }
    // Virus, Ladrón de órganos y Transplante: primero a qué jugador, luego a qué órgano.
    const players = playersFor();
    const isTransplant = selCard.treatment === 'transplant';
    const step = isTransplant ? (firstOrgan ? 'segundo' : 'primer') : '';
    const pick = targetPid && players.includes(targetPid) ? targetPid : players.length === 1 ? players[0] : null;
    const question =
      selCard.kind === 'virus'
        ? `${name}: ¿a qué jugador se lo lanzas?`
        : selCard.treatment === 'thief'
          ? 'Ladrón de órganos: ¿a qué jugador le robas?'
          : `Transplante: ¿de qué jugador es el ${step} órgano?`;
    return (
      <div className="space-y-2">
        <p className="text-sm text-zinc-200">{question}</p>
        <div className="flex flex-wrap gap-2">
          {players.map((pid) => (
            <Button key={pid} variant={pick === pid ? 'primary' : 'secondary'} aria-pressed={pick === pid} onClick={() => setTargetPid(pid)}>
              {seatOf(pid).avatar} {seatOf(pid).name}
              {pid === turnPid ? ' (tú)' : ''}
            </Button>
          ))}
          {firstOrgan && (
            <Button variant="ghost" onClick={() => setFirstOrgan(null)}>
              Cambiar el primer órgano
            </Button>
          )}
        </div>
        {pick && (
          <>
            <p className="text-xs text-zinc-400">¿Qué órgano de {seatOf(pick).name}? (también puedes tocarlo en la mesa)</p>
            <div className="flex flex-wrap gap-2">
              {organsOf(pick).map((o) => (
                <Button
                  key={o.organ.uid}
                  onClick={() => {
                    setTargetPid(null);
                    tapOrgan(pick, o.organ.uid);
                  }}
                >
                  {hintFor(o)} {organLabel(o)}
                </Button>
              ))}
            </div>
          </>
        )}
        <div>{discardBtn}</div>
      </div>
    );
  }
  const errorMoves = moves.filter((m): m is Extract<VirusMove, { t: 'error' }> => m.t === 'error');

  return (
    <div className="space-y-4">
      <ArcadeTopBar
        gameId={GAME}
        eyebrow="VIRUS! · 4 órganos sanos de distinto color para ganar"
        title={phase === 'finished' ? `🏆 Ganador: ${seatOf(game.winner!).name}` : `Turno de ${turnSeat.name}`}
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
          unitLabel="órganos sanos"
          savedToStats={savedDone}
          onRematch={() => startNew({ seats, recordInStats, soundOn })}
          onChangeSetup={() => setPhase('setup')}
          onBackToLobby={onBackToLobby}
        />
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {seats.map((s, i) => {
          const body = game.bodies[s.id];
          return (
            <div key={s.id} className={cn('card space-y-2 p-3', s.id === turnPid && !game.winner && 'ring-2 ring-violet-500', isComplete(body) && 'ring-2 ring-amber-400')}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <SeatToken gameId={GAME} seatIndex={i} avatar={s.avatar} color={s.color} size="sm" />
                  <div>
                    <p className="text-sm font-extrabold text-zinc-100">{s.name}</p>
                    <p className="text-[11px] text-zinc-400">
                      {body.filter(healthy).length} órganos sanos · {game.hands[s.id].length} cartas en mano
                      {game.lostTurn[s.id] ? ' · pierde el turno' : ''}
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex min-h-24 flex-wrap gap-4 pb-1">
                {body.length ? (
                  body.map((o) => {
                    const m = canAct && selCard ? organMove(s.id, o.organ.uid) : null;
                    const isFirst = firstOrgan?.pid === s.id && firstOrgan.organ === o.organ.uid;
                    return <OrganView key={o.organ.uid} o={o} highlight={Boolean(m) || isFirst} hint={m ? hintFor(o) : undefined} onClick={m ? () => tapOrgan(s.id, o.organ.uid) : undefined} />;
                  })
                ) : (
                  <span className="self-center text-xs text-zinc-500">Sin órganos</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {phase === 'playing' && (
        <div className="card space-y-3 p-4" aria-live="polite">
          {!humanTurn ? (
            <p className="inline-flex items-center gap-2 text-sm font-bold text-cyan-200">
              <Bot className="size-4 animate-bounce" /> {turnSeat.name} está jugando…
            </p>
          ) : !handVisible ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-zinc-200">
                Pasa el dispositivo a <b>{turnSeat.name}</b>. Los demás, no miréis.
              </p>
              <Button onClick={() => setRevealedFor(turnPid)}>
                <Eye className="size-4" /> Ver mi mano
              </Button>
            </div>
          ) : discarding ? (
            <div className="flex flex-wrap items-center gap-2">
              <p className="flex-1 text-sm text-zinc-200">Toca las cartas que quieres descartar (tantas como quieras) y confirma. Luego robarás hasta tener 3.</p>
              <Button variant="secondary" onClick={() => setDiscarding(game.hands[turnPid].map((c) => c.uid))}>
                Todas
              </Button>
              <Button disabled={!discarding.length} onClick={() => play({ t: 'discard', cards: discarding })}>
                <Trash2 className="size-4" /> Descartar {discarding.length || ''}
              </Button>
              <Button variant="ghost" onClick={() => setDiscarding(null)}>
                Cancelar
              </Button>
            </div>
          ) : (
            actionPanel()
          )}
        </div>
      )}

      {viewer && handVisible && phase === 'playing' && (
        <div className="card space-y-2 p-4">
          <p className="text-xs font-bold text-zinc-300">Mano de {seatOf(viewer).name}</p>
          <div className="flex flex-wrap gap-2">
            {game.hands[viewer].map((c) => (
              <motion.div key={c.uid} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
                <VCardView
                  c={c}
                  selected={discarding ? discarding.includes(c.uid) : sel === c.uid}
                  highlight={!discarding && canAct && movesFor(game, c.uid).length > 0 && sel !== c.uid}
                  onClick={
                    canAct
                      ? () => {
                          if (discarding) setDiscarding((d) => (d!.includes(c.uid) ? d!.filter((x) => x !== c.uid) : [...d!, c.uid]));
                          else {
                            setFirstOrgan(null);
                            setTargetPid(null);
                            setSpread(null);
                            setSel((cur) => (cur === c.uid ? null : c.uid));
                          }
                        }
                      : undefined
                  }
                />
              </motion.div>
            ))}
          </div>
          <p className="text-[10px] text-zinc-500">Con borde verde: cartas que puedes jugar ahora. Mazo: {game.deck.length} · Descarte: {game.discard.length}</p>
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
