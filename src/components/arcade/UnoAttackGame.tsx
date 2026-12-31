import { Bot, Eye, EyeOff, RotateCcw, RotateCw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { clearArcadeSession, loadArcadeSession, saveArcadeSession } from '../../lib/arcadeStore';
import { cpuDelay } from '../../lib/cpuSpeed';
import { haptic, playVictorySound } from '../../lib/sound';
import { cn } from '../../lib/utils';
import {
  canPlay,
  catchUno,
  chooseColor,
  COLOR_LABEL,
  cpuAttackTarget,
  cpuColor,
  cpuTurn,
  currentPlayer,
  label,
  newGame,
  nextHand,
  play,
  sayUno,
  slap,
  type Launcher,
  type UCard,
  type UState,
} from '../../games/unoattack/engine';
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

const GAME = 'unoattack' as const;

interface Session {
  seats: ArcadeSeat[];
  game: UState | null;
  recordInStats: boolean;
  soundOn: boolean;
}

const SYMBOL: Record<string, string> = { reverse: '⇄', skip: '⊘', discard: '⇊', hit2: '2✋', wild: '🌈', attack: '🎯', custom: '✎', hit4: '4✋' };
const slotOf = (c: UCard) => (c.kind === 'num' ? `${c.color}-${c.n}` : c.color ? `${c.color}-${c.kind}` : c.kind);

function Card({ c, ...rest }: { c: UCard; scale?: number; onClick?: () => void; disabled?: boolean; highlight?: boolean }) {
  return <UnoCardView gameId={GAME} slot={slotOf(c)} color={c.color} symbol={c.kind === 'num' ? String(c.n) : SYMBOL[c.kind]} label={label(c)} {...rest} />;
}

export function UnoAttackGame({ customCover, onBackToLobby }: { customCover?: string | null; onBackToLobby: () => void }) {
  const savedInit = useMemo(() => loadArcadeSession<Session>(GAME), []);
  const [phase, setPhase] = useState<'setup' | 'options' | 'playing' | 'finished'>('setup');
  const [hasSaved, setHasSaved] = useState(Boolean(savedInit?.state?.game));
  const [seats, setSeats] = useState<ArcadeSeat[]>([]);
  const [game, setGame] = useState<UState | null>(null);
  const [recordInStats, setRecordInStats] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [savedDone, setSavedDone] = useState(false);
  const [customCards, setCustomCards] = useState(3);
  const [launcher, setLauncher] = useState<Launcher>({ chance: 0.3, maxCards: 4 });
  const [revealedFor, setRevealedFor] = useState<string | null>(null);
  const [attackColor, setAttackColor] = useState<UState['color'] | null>(null);

  const names = useMemo(() => Object.fromEntries(seats.map((s) => [s.id, s.name])), [seats]);
  const seatOf = (pid: string) => seats.find((s) => s.id === pid)!;
  const seatIdx = (pid: string) => seats.findIndex((s) => s.id === pid);
  const humans = seats.filter((s) => !s.isCpu);

  useEffect(() => {
    if (phase !== 'playing' || !game) return;
    saveArcadeSession<Session>(GAME, `Mano ${game.hand}`, seats.map((s) => s.name).join(', '), { seats, game, recordInStats, soundOn });
  }, [phase, game, seats, recordInStats, soundOn]);

  const ranking = useMemo(() => (game ? seats.map((s) => ({ seat: s, total: game.scores[s.id] ?? 0 })).sort((a, b) => b.total - a.total) : []), [seats, game]);

  useEffect(() => {
    if (phase !== 'playing' || game?.phase !== 'over') return;
    clearArcadeSession(GAME);
    setHasSaved(false);
    setPhase('finished');
    if (soundOn) playVictorySound();
    if (recordInStats) void recordArcadeResultInStats({ catalogGameId: 'uno-attack', winCondition: 'high', seats, finalTotals: game.scores }).then((id) => id && setSavedDone(true));
  }, [phase, game, seats, soundOn, recordInStats]);

  // CPU (y las CPU pillan a quien no dice UNO)
  useEffect(() => {
    if (phase !== 'playing' || !game || game.phase !== 'play') return;
    const ch = game.choose;
    if (ch) {
      if (!seatOf(ch.pid)?.isCpu) return;
      const t = setTimeout(() => setGame((g) => (g ? chooseColor(g, ch.pid, cpuColor(g, ch.pid), cpuAttackTarget(g, ch.pid), Math.random, names) : g)), cpuDelay(600));
      return () => clearTimeout(t);
    }
    const p = currentPlayer(game);
    if (!seatOf(p)?.isCpu) return;
    const t = setTimeout(() => {
      setGame((g) => {
        if (!g) return g;
        let st = g;
        if (st.unoPending && !seatOf(st.unoPending)?.isCpu) st = catchUno(st, p, Math.random, names);
        if (st.hands[p].length === 2) st = sayUno(st, p);
        const m = cpuTurn(st, p);
        playSoftDiceOrCardSound(soundOn, 'card');
        return m.t === 'play' ? play(st, p, m.uid, Math.random, names) : slap(st, p, Math.random, names);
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
            <b>2 a 10 jugadores (aquí hasta 8).</b> Como el UNO, pero sin carta toca darle un manotazo al lanzador. Primero a 500 puntos. Cambia el aspecto
            de las cartas en <b>Piezas</b>.
          </p>
        }
      />
    );
  }

  if (phase === 'options') {
    return (
      <div className="card mx-auto max-w-xl space-y-5 p-5">
        <div className="space-y-2">
          <p className="text-lg font-extrabold text-zinc-50">El lanzador</p>
          <p className="text-xs text-zinc-400">
            Las instrucciones dicen que el lanzador no siempre dispara, pero no cuántas veces ni cuántas cartas saca: eso lo hace la máquina. Aquí se simula; ajústalo
            a cómo funciona el tuyo.
          </p>
          <label className="block text-xs text-zinc-300">
            Probabilidad de que dispare en cada manotazo: <b>{Math.round(launcher.chance * 100)} %</b>
            <input type="range" min={10} max={90} step={5} value={Math.round(launcher.chance * 100)} onChange={(e) => setLauncher((l) => ({ ...l, chance: Number(e.target.value) / 100 }))} className="mt-1 w-full accent-violet-500" />
          </label>
          <label className="block text-xs text-zinc-300">
            Cartas que puede sacar de golpe: <b>de 1 a {launcher.maxCards}</b>
            <input type="range" min={1} max={10} value={launcher.maxCards} onChange={(e) => setLauncher((l) => ({ ...l, maxCards: Number(e.target.value) }))} className="mt-1 w-full accent-violet-500" />
          </label>
        </div>
        <div>
          <p className="text-sm font-extrabold text-zinc-50">Comodines personalizables</p>
          <p className="text-xs text-zinc-400">Antes de empezar decidís cuántos usar. En la app son comodines (eliges color); la regla de la casa la aplicáis vosotros.</p>
          <div className="mt-2 flex gap-2">
            {[0, 1, 2, 3].map((n) => (
              <button key={n} type="button" aria-pressed={customCards === n} onClick={() => setCustomCards(n)} className={cn('size-9 rounded-lg border font-mono font-black', customCards === n ? 'border-amber-300 bg-amber-400 text-zinc-950' : 'border-line bg-surface-2/50 text-zinc-100')}>
                {n}
              </button>
            ))}
          </div>
        </div>
        <Button
          onClick={() => {
            const ids = seats.map((s) => s.id);
            setGame(newGame(ids, { customCards, launcher, dealer: Math.floor(Math.random() * ids.length) }, Math.random, names));
            setRevealedFor(null);
            setPhase('playing');
          }}
        >
          Repartir
        </Button>
        <p className="text-[11px] text-zinc-500">Reparte quien saque el número más alto: la app lo sortea.</p>
      </div>
    );
  }

  if (!game) return null;
  const turn = currentPlayer(game);
  const top = game.discard[game.discard.length - 1];
  const chooser = game.choose && !seatOf(game.choose.pid)?.isCpu ? game.choose.pid : null;
  const actor = chooser ?? (game.phase === 'play' && !game.choose && !seatOf(turn)?.isCpu ? turn : null);
  const viewer = humans.length === 1 ? humans[0].id : actor;
  const handVisible = Boolean(viewer && (humans.length === 1 || revealedFor === viewer));
  const myTurn = Boolean(viewer && viewer === turn && !game.choose && game.phase === 'play' && handVisible);
  const act = (fn: (g: UState) => UState) => {
    haptic(12);
    playSoftDiceOrCardSound(soundOn, 'card');
    setGame((g) => (g ? fn(g) : g));
  };
  const others = seats.filter((s) => s.id !== viewer);

  return (
    <div className="space-y-4">
      <ArcadeTopBar
        gameId={GAME}
        eyebrow={`UNO Attack! · mano ${game.hand} · a ${game.target} puntos`}
        title={phase === 'finished' ? `🏆 Gana ${names[game.handWinner!]}` : game.phase === 'handEnd' ? `Mano para ${names[game.handWinner!]}` : `Turno de ${names[turn]}`}
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((s) => !s)}
        onBackToLobby={onBackToLobby}
        onRestartSetup={() => {
          setHasSaved(Boolean(loadArcadeSession<Session>(GAME)?.state?.game));
          setPhase('setup');
        }}
      />

      {phase === 'finished' && <ArcadeVictoryBanner ranking={ranking} savedToStats={savedDone} onRematch={() => startNew({ seats, recordInStats, soundOn })} onChangeSetup={() => setPhase('setup')} onBackToLobby={onBackToLobby} />}

      {game.phase === 'handEnd' && (
        <div className="card space-y-2 p-4">
          <p className="text-sm font-bold text-emerald-300">
            {names[game.handWinner!]} se queda sin cartas y suma {game.handPoints} puntos.
          </p>
          <p className="text-xs text-zinc-300">{seats.map((s) => `${s.name}: ${game.scores[s.id]}`).join(' · ')}</p>
          <Button onClick={() => setGame((g) => (g ? nextHand(g, Math.random, names) : g))}>Siguiente mano</Button>
        </div>
      )}

      {phase === 'playing' && game.phase === 'play' && (
        <div className={cn('card sticky top-2 z-20 space-y-3 p-4', actor && 'ring-2 ring-amber-400')} aria-live="polite">
          <div className="flex flex-wrap items-center gap-4">
            <Card c={top} scale={1.4} />
            <div className="space-y-1 text-sm text-zinc-200">
              <p>
                Color: <b style={{ color: UNO_HEX[game.color] }}>{COLOR_LABEL[game.color]}</b> · sentido {game.dir === 1 ? <RotateCw className="inline size-4" /> : <RotateCcw className="inline size-4" />}
              </p>
              <p className="text-xs text-zinc-400">Cartas en el lanzador: {game.launcher.length}</p>
              {game.lastHit && (
                <p className={cn('text-sm font-bold', game.lastHit.cards ? 'text-rose-300' : 'text-zinc-300')}>
                  🎯 {names[game.lastHit.pid]}: {game.lastHit.presses > 1 ? `${game.lastHit.presses} manotazos` : 'manotazo'} → {game.lastHit.cards ? `¡salen ${game.lastHit.cards}!` : 'no sale nada'}
                </p>
              )}
              <p>
                {game.choose ? (
                  seatOf(game.choose.pid)?.isCpu ? (
                    <span className="inline-flex items-center gap-1.5 text-cyan-200">
                      <Bot className="size-4 animate-bounce" /> {names[game.choose.pid]} elige color…
                    </span>
                  ) : (
                    `${names[game.choose.pid]}: elige el color${game.choose.attack ? ' y a quién atacas' : ''}.`
                  )
                ) : seatOf(turn)?.isCpu ? (
                  <span className="inline-flex items-center gap-1.5 text-cyan-200">
                    <Bot className="size-4 animate-bounce" /> {names[turn]} juega…
                  </span>
                ) : (
                  `${names[turn]}: juega una carta o dale un manotazo al lanzador.`
                )}
              </p>
            </div>
          </div>
          {chooser && handVisible && (
            game.choose!.attack ? (
              !attackColor ? (
                <ColorPicker title="Color con el que se sigue:" onPick={(c) => setAttackColor(c)} />
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-zinc-300">¿A quién atacas? (pulsa 2 veces el lanzador)</span>
                  {seats
                    .filter((s) => s.id !== chooser)
                    .map((s) => (
                      <Button
                        key={s.id}
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          act((g) => chooseColor(g, chooser, attackColor, s.id, Math.random, names));
                          setAttackColor(null);
                        }}
                      >
                        {s.avatar} {s.name}
                      </Button>
                    ))}
                </div>
              )
            ) : (
              <ColorPicker title="Elige el color:" onPick={(c) => act((g) => chooseColor(g, chooser, c, undefined, Math.random, names))} />
            )
          )}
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
                {game.hands[s.id].length} {game.hands[s.id].length === 1 ? 'carta' : 'cartas'} · {game.scores[s.id]} pts{game.hands[s.id].length === 1 && game.saidUno[s.id] ? ' · ¡UNO!' : ''}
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
              <div className="flex flex-wrap gap-1.5">
                {game.hands[viewer].map((c) => (
                  <Card key={c.uid} c={c} onClick={myTurn ? () => act((g) => play(g, viewer, c.uid, Math.random, names)) : undefined} disabled={myTurn && !canPlay(game, c)} />
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {myTurn && (
                  <Button variant="secondary" onClick={() => act((g) => slap(g, viewer, Math.random, names))}>
                    🎯 Manotazo al lanzador{game.hands[viewer].some((c) => canPlay(game, c)) ? ' (pasar)' : ''}
                  </Button>
                )}
                {(game.hands[viewer].length === 2 || game.unoPending === viewer) && !game.saidUno[viewer] && (
                  <Button onClick={() => setGame((g) => (g ? sayUno(g, viewer) : g))}>¡UNO!</Button>
                )}
                {game.saidUno[viewer] && game.hands[viewer].length <= 2 && <span className="text-xs font-bold text-amber-300">Has dicho «UNO».</span>}
              </div>
              {others.length > 0 && game.unoPending && game.unoPending !== viewer && (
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
