import { Bot, Eye, EyeOff, RotateCcw, RotateCw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { clearArcadeSession, loadArcadeSession, saveArcadeSession } from '../../lib/arcadeStore';
import { cpuDelay } from '../../lib/cpuSpeed';
import { saveKit, useKit } from '../../lib/kit/store';
import { haptic, playVictorySound } from '../../lib/sound';
import { cn } from '../../lib/utils';
import {
  canPlay,
  catchUno,
  chooseColor,
  COLOR_KINDS,
  COLOR_LABEL,
  COLORS,
  compositionTotal,
  cpuColor,
  cpuRouletteColor,
  cpuSwapTarget,
  cpuTurn,
  currentPlayer,
  DECK_TOTAL,
  drawUntilPlayable,
  KIND_LABEL,
  label,
  MERCY,
  newGame,
  nextHand,
  play,
  sayUno,
  slotKeys,
  swapWith,
  takePenalty,
  WILD_KINDS,
  type Composition,
  type NCard,
  type NState,
} from '../../games/nomercy/engine';
import { SeatToken } from '../kit/Pieces';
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
import { ColorPicker, UNO_HEX, UnoCardView } from './UnoCards';

const GAME = 'nomercy' as const;

interface Session {
  seats: ArcadeSeat[];
  game: NState | null;
  recordInStats: boolean;
  soundOn: boolean;
}

const SYMBOL: Record<string, string> = { skip: '⊘', reverse: '⇄', draw2: '+2', draw4: '+4', discard: '⇊', skipall: '⟳', wrev4: '⇄+4', wdraw6: '+6', wdraw10: '+10', wroulette: '🎡' };
const slotOf = (c: NCard) => (c.color ? `${c.color}-${c.kind}` : c.kind);
const symbolOf = (c: NCard) => (c.kind[0] === 'n' && c.kind.length === 2 ? c.kind[1] : SYMBOL[c.kind]);

function Card({ c, ...rest }: { c: NCard; scale?: number; onClick?: () => void; disabled?: boolean }) {
  return <UnoCardView gameId={GAME} slot={slotOf(c)} color={c.color} symbol={symbolOf(c)} label={label(c)} {...rest} />;
}

/** Composición del mazo según Piezas. */
function useComposition(): Composition {
  const kit = useKit(GAME);
  return Object.fromEntries(slotKeys().map((k) => [k, Math.max(0, Math.round(kit.cards.counts[k] ?? 0))]));
}

/** Editor de la composición: copias por color de cada carta y copias de cada comodín. */
function CompositionEditor() {
  const kit = useKit(GAME);
  const comp = useComposition();
  const total = compositionTotal(comp);
  const uneven = COLOR_KINDS.some((k) => new Set(COLORS.map((c) => comp[`${c}-${k}`])).size > 1);
  const set = (keys: string[], v: number) => {
    const next = structuredClone(kit);
    for (const k of keys) next.cards.counts[k] = Math.max(0, Math.min(40, Math.round(v || 0)));
    void saveKit(GAME, next);
  };
  return (
    <div className="space-y-2">
      <p className="text-sm font-extrabold text-zinc-50">Cartas de tu caja</p>
      <p className="text-xs text-zinc-400">
        Las instrucciones dicen que hay 168 cartas, pero no cuántas de cada una. Cuéntalas y apúntalas aquí: en las de color, cuántas hay <b>de cada color</b>. Se
        guardan en Piezas, donde también puedes cambiarlas carta a carta.
      </p>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {COLOR_KINDS.map((k) => (
          <label key={k} className="flex items-center justify-between gap-1 rounded-lg bg-white/5 px-2 py-1 text-[11px] text-zinc-300">
            <span className="truncate">{KIND_LABEL[k]}</span>
            <input type="number" min={0} max={40} inputMode="numeric" value={comp[`red-${k}`] ?? 0} onChange={(e) => set(COLORS.map((c) => `${c}-${k}`), Number(e.target.value))} aria-label={`Copias por color de ${KIND_LABEL[k]}`} className="w-12 rounded border border-line bg-surface-2 px-1 py-0.5 text-center font-mono text-zinc-100" />
          </label>
        ))}
        {WILD_KINDS.map((k) => (
          <label key={k} className="col-span-3 flex items-center justify-between gap-1 rounded-lg bg-white/5 px-2 py-1 text-[11px] text-zinc-300 sm:col-span-2">
            <span className="truncate">{KIND_LABEL[k]}</span>
            <input type="number" min={0} max={40} inputMode="numeric" value={comp[k] ?? 0} onChange={(e) => set([k], Number(e.target.value))} aria-label={`Copias de ${KIND_LABEL[k]}`} className="w-12 rounded border border-line bg-surface-2 px-1 py-0.5 text-center font-mono text-zinc-100" />
          </label>
        ))}
      </div>
      {uneven && <p className="text-[11px] text-amber-300">En Piezas hay colores con cantidades distintas; aquí ves las del rojo y, si cambias una, se pone igual en los cuatro.</p>}
      <p className={cn('text-xs font-bold', total === DECK_TOTAL ? 'text-emerald-300' : 'text-amber-300')}>
        Total: {total} de {DECK_TOTAL}
        {total !== DECK_TOTAL && ' — tienen que sumar 168 para empezar.'}
      </p>
    </div>
  );
}

export function NoMercyGame({ customCover, onBackToLobby }: { customCover?: string | null; onBackToLobby: () => void }) {
  const savedInit = useMemo(() => loadArcadeSession<Session>(GAME), []);
  const comp = useComposition();
  const [phase, setPhase] = useState<'setup' | 'options' | 'playing' | 'finished'>('setup');
  const [hasSaved, setHasSaved] = useState(Boolean(savedInit?.state?.game));
  const [seats, setSeats] = useState<ArcadeSeat[]>([]);
  const [game, setGame] = useState<NState | null>(null);
  const [recordInStats, setRecordInStats] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [savedDone, setSavedDone] = useState(false);
  const [scoring, setScoring] = useState(false);
  const [revealedFor, setRevealedFor] = useState<string | null>(null);

  const names = useMemo(() => Object.fromEntries(seats.map((s) => [s.id, s.name])), [seats]);
  const seatOf = (pid: string) => seats.find((s) => s.id === pid)!;
  const seatIdx = (pid: string) => seats.findIndex((s) => s.id === pid);
  const humans = seats.filter((s) => !s.isCpu);

  useEffect(() => {
    if (phase !== 'playing' || !game) return;
    saveArcadeSession<Session>(GAME, `Mano ${game.hand}${game.scoring ? ' · a 1000' : ''}`, seats.map((s) => s.name).join(', '), { seats, game, recordInStats, soundOn });
  }, [phase, game, seats, recordInStats, soundOn]);

  const ranking = useMemo(() => {
    if (!game) return [];
    const val = (id: string) => (game.scoring ? game.scores[id] : id === game.handWinner ? 1 : 0);
    return seats.map((s) => ({ seat: s, total: val(s.id) })).sort((a, b) => b.total - a.total);
  }, [seats, game]);

  useEffect(() => {
    if (phase !== 'playing' || game?.phase !== 'over') return;
    clearArcadeSession(GAME);
    setHasSaved(false);
    setPhase('finished');
    if (soundOn) playVictorySound();
    if (recordInStats) {
      const totals = Object.fromEntries(seats.map((s) => [s.id, game.scoring ? game.scores[s.id] : s.id === game.handWinner ? 1 : 0]));
      void recordArcadeResultInStats({ catalogGameId: 'uno-no-mercy', winCondition: 'high', seats, finalTotals: totals }).then((id) => id && setSavedDone(true));
    }
  }, [phase, game, seats, soundOn, recordInStats]);

  // CPU
  useEffect(() => {
    if (phase !== 'playing' || !game || game.phase !== 'play') return;
    const ch = game.choose;
    if (ch) {
      if (!seatOf(ch.pid)?.isCpu) return;
      const t = setTimeout(
        () =>
          setGame((g) => {
            if (!g?.choose) return g;
            const p = g.choose.pid;
            if (g.choose.kind === 'swap') return swapWith(g, p, cpuSwapTarget(g, p), Math.random, names);
            return chooseColor(g, p, g.choose.kind === 'roulette' ? cpuRouletteColor(g) : cpuColor(g, p), Math.random, names);
          }),
        cpuDelay(700),
      );
      return () => clearTimeout(t);
    }
    const p = currentPlayer(game);
    if (!seatOf(p)?.isCpu) return;
    const t = setTimeout(() => {
      setGame((g) => {
        if (!g) return g;
        let st = g;
        if (st.unoPending && !seatOf(st.unoPending)?.isCpu) st = catchUno(st, p, Math.random, names);
        if (st.phase !== 'play' || currentPlayer(st) !== p) return st;
        if (st.hands[p].length === 2) st = sayUno(st, p);
        const m = cpuTurn(st, p);
        playSoftDiceOrCardSound(soundOn, 'card');
        return m.t === 'play' ? play(st, p, m.uid, Math.random, names) : m.t === 'take' ? takePenalty(st, p, Math.random, names) : drawUntilPlayable(st, p, Math.random, names);
      });
    }, cpuDelay(1000));
    return () => clearTimeout(t);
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
        maxPlayers={6}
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
            <b>2 a 6 jugadores, sin piedad.</b> Se apilan los Toma, el 7 y el 0 cambian manos y con 25 cartas quedas fuera. Antes de empezar tendrás que indicar
            cuántas cartas hay de cada tipo en tu caja.
          </p>
        }
      />
    );
  }

  if (phase === 'options') {
    const ok = compositionTotal(comp) === DECK_TOTAL;
    return (
      <div className="card mx-auto max-w-2xl space-y-5 p-5">
        <CompositionEditor />
        <div>
          <p className="text-sm font-extrabold text-zinc-50">Partida</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([false, true] as const).map((v) => (
              <button key={String(v)} type="button" aria-pressed={scoring === v} onClick={() => setScoring(v)} className={cn('rounded-xl border p-3 text-left text-xs', scoring === v ? 'border-violet-400 bg-violet-500/15' : 'border-line bg-surface-2/40')}>
                <b className="text-zinc-50">{v ? 'A 1000 puntos' : 'Una mano'}</b>
                <span className="mt-0.5 block text-zinc-300">{v ? 'Suma de puntos opcional: cartas de los rivales y 250 por eliminado.' : 'Gana quien se queda sin cartas o deja fuera a los demás.'}</span>
              </button>
            ))}
          </div>
        </div>
        <Button
          disabled={!ok}
          onClick={() => {
            const ids = seats.map((s) => s.id);
            setGame(newGame(ids, { comp, scoring, dealer: Math.floor(Math.random() * ids.length) }, Math.random, names));
            setRevealedFor(null);
            setPhase('playing');
          }}
        >
          Repartir
        </Button>
      </div>
    );
  }

  if (!game) return null;
  const turn = currentPlayer(game);
  const topCard = game.discard[game.discard.length - 1];
  const chooser = game.choose && !seatOf(game.choose.pid)?.isCpu ? game.choose.pid : null;
  const actor = chooser ?? (game.phase === 'play' && !game.choose && !seatOf(turn)?.isCpu ? turn : null);
  const viewer = humans.length === 1 ? humans[0].id : actor;
  const handVisible = Boolean(viewer && (humans.length === 1 || revealedFor === viewer));
  const myTurn = Boolean(viewer && viewer === turn && !game.choose && game.phase === 'play' && handVisible);
  const out = (id: string) => game.eliminated.includes(id);
  const act = (fn: (g: NState) => NState) => {
    haptic(12);
    playSoftDiceOrCardSound(soundOn, 'card');
    setGame((g) => (g ? fn(g) : g));
  };

  return (
    <div className="space-y-4">
      <ArcadeTopBar
        gameId={GAME}
        eyebrow={`UNO Show 'Em No Mercy · mano ${game.hand}${game.scoring ? ' · a 1000 puntos' : ''}`}
        title={phase === 'finished' ? `🏆 Gana ${names[game.handWinner!]}` : game.phase === 'handEnd' ? `Mano para ${names[game.handWinner!]}` : `Turno de ${names[turn]}`}
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((s) => !s)}
        onBackToLobby={onBackToLobby}
        onRestartSetup={() => {
          setHasSaved(Boolean(loadArcadeSession<Session>(GAME)?.state?.game));
          setPhase('setup');
        }}
      />

      {phase === 'finished' && <ArcadeVictoryBanner ranking={ranking} unitLabel={game.scoring ? 'pts' : ''} savedToStats={savedDone} onRematch={() => startNew({ seats, recordInStats, soundOn })} onChangeSetup={() => setPhase('setup')} onBackToLobby={onBackToLobby} />}

      {game.phase === 'handEnd' && (
        <div className="card space-y-2 p-4">
          <p className="text-sm font-bold text-emerald-300">
            {names[game.handWinner!]} gana la mano y suma {game.handPoints} puntos.
          </p>
          <p className="text-xs text-zinc-300">{seats.map((s) => `${s.name}: ${game.scores[s.id]}`).join(' · ')}</p>
          <Button onClick={() => setGame((g) => (g ? nextHand(g, Math.random, names) : g))}>Siguiente mano</Button>
        </div>
      )}

      {phase === 'playing' && game.phase === 'play' && (
        <div className={cn('card sticky top-2 z-20 space-y-3 p-4', actor && 'ring-2 ring-amber-400')} aria-live="polite">
          <div className="flex flex-wrap items-center gap-4">
            <Card c={topCard} scale={1.4} />
            <div className="space-y-1 text-sm text-zinc-200">
              <p>
                Color: <b style={{ color: UNO_HEX[game.color] }}>{COLOR_LABEL[game.color]}</b> · sentido {game.dir === 1 ? <RotateCw className="inline size-4" /> : <RotateCcw className="inline size-4" />}
              </p>
              {game.pending > 0 && (
                <p className="text-base font-black text-rose-300">
                  ⚠️ Sanción acumulada: +{game.pending} (para apilar hace falta +{game.pendingMin} o más)
                </p>
              )}
              {game.lastDraw && (
                <p className="text-sm font-bold text-rose-200">
                  {names[game.lastDraw.pid]} ha tomado {game.lastDraw.count} {game.lastDraw.count === 1 ? 'carta' : 'cartas'} ({game.lastDraw.reason}).
                </p>
              )}
              <p>
                {game.choose ? (
                  seatOf(game.choose.pid)?.isCpu ? (
                    <span className="inline-flex items-center gap-1.5 text-cyan-200">
                      <Bot className="size-4 animate-bounce" /> {names[game.choose.pid]} elige…
                    </span>
                  ) : game.choose.kind === 'swap' ? (
                    `${names[game.choose.pid]}: elige con quién intercambias tu mano.`
                  ) : game.choose.kind === 'roulette' ? (
                    `${names[game.choose.pid]}: ¡ruleta de color! Elige un color y voltearás cartas hasta sacarlo.`
                  ) : (
                    `${names[game.choose.pid]}: elige el color.`
                  )
                ) : seatOf(turn)?.isCpu ? (
                  <span className="inline-flex items-center gap-1.5 text-cyan-200">
                    <Bot className="size-4 animate-bounce" /> {names[turn]} juega…
                  </span>
                ) : game.pending > 0 ? (
                  `${names[turn]}: apila una carta para tomar o llévate las ${game.pending}.`
                ) : (
                  `${names[turn]}: juega una carta o roba hasta sacar una que puedas jugar.`
                )}
              </p>
            </div>
          </div>
          {chooser && handVisible && game.choose!.kind === 'swap' && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-zinc-300">Intercambiar mi mano con:</span>
              {game.order
                .filter((p) => p !== chooser)
                .map((p) => (
                  <Button key={p} size="sm" variant="secondary" onClick={() => act((g) => swapWith(g, chooser, p, Math.random, names))}>
                    {seatOf(p).avatar} {names[p]} ({game.hands[p].length})
                  </Button>
                ))}
            </div>
          )}
          {chooser && handVisible && game.choose!.kind !== 'swap' && <ColorPicker title={game.choose!.kind === 'roulette' ? 'Color de la ruleta:' : 'Elige el color:'} onPick={(c) => act((g) => chooseColor(g, chooser, c, Math.random, names))} />}
        </div>
      )}

      {phase === 'playing' && <LastMoves log={game.log} />}

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {seats.map((s) => {
          const nCards = game.hands[s.id].length;
          return (
            <div key={s.id} className={cn('card flex items-center gap-2 p-3', turn === s.id && game.phase === 'play' && 'ring-2 ring-amber-300/70', out(s.id) && 'opacity-50')}>
              <SeatToken gameId={GAME} seatIndex={seatIdx(s.id)} avatar={s.avatar} color={s.color} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-zinc-100">{s.name}</p>
                {out(s.id) ? (
                  <p className="text-[11px] font-bold text-rose-300">Fuera por Piedad</p>
                ) : (
                  <>
                    <p className="text-[11px] text-zinc-400">
                      {nCards} {nCards === 1 ? 'carta' : 'cartas'}
                      {game.scoring ? ` · ${game.scores[s.id]} pts` : ''}
                      {nCards === 1 && game.saidUno[s.id] ? ' · ¡UNO!' : ''}
                    </p>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10" title={`${nCards} de ${MERCY} cartas`}>
                      <div className={cn('h-full', nCards >= 20 ? 'bg-rose-500' : nCards >= 14 ? 'bg-amber-400' : 'bg-emerald-500')} style={{ width: `${Math.min(100, (nCards / MERCY) * 100)}%` }} />
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {phase === 'playing' && game.phase === 'play' && viewer && !out(viewer) && (
        <div className="card space-y-3 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-extrabold text-zinc-100">
              Tu mano · {names[viewer]} ({game.hands[viewer].length} de {MERCY})
            </p>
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
                {game.hands[viewer].map((c) => (
                  <Card key={c.uid} c={c} onClick={myTurn ? () => act((g) => play(g, viewer, c.uid, Math.random, names)) : undefined} disabled={myTurn && !canPlay(game, c)} />
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {myTurn && game.pending > 0 && (
                  <Button variant="secondary" onClick={() => act((g) => takePenalty(g, viewer, Math.random, names))}>
                    Llevarme las {game.pending} cartas
                  </Button>
                )}
                {myTurn && game.pending === 0 && (
                  <Button variant={game.hands[viewer].some((c) => canPlay(game, c)) ? 'ghost' : 'primary'} onClick={() => act((g) => drawUntilPlayable(g, viewer, Math.random, names))}>
                    Robar hasta poder jugar
                  </Button>
                )}
                {(game.hands[viewer].length === 2 || game.unoPending === viewer) && !game.saidUno[viewer] && <Button onClick={() => setGame((g) => (g ? sayUno(g, viewer) : g))}>¡UNO!</Button>}
              </div>
              {game.unoPending && game.unoPending !== viewer && (
                <Button size="sm" variant="secondary" onClick={() => setGame((g) => (g ? catchUno(g, viewer, Math.random, names) : g))}>
                  ¡Pillado! {names[game.unoPending]} no ha dicho UNO
                </Button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
