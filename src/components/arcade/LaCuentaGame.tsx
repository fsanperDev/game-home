import { Bot, Eye, EyeOff, Receipt, RotateCcw, RotateCw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { clearArcadeSession, LACUENTA_PRICES, loadArcadeSession, saveArcadeSession } from '../../lib/arcadeStore';
import { clearCpuTimeout, cpuTimeout } from '../../lib/cpuSpeed';
import { lacuentaTapas } from '../../lib/kit/model';
import { saveKit, useKit } from '../../lib/kit/store';
import { haptic, playVictorySound } from '../../lib/sound';
import { cn } from '../../lib/utils';
import {
  afterBillOptions,
  askBill,
  billDecider,
  billPass,
  billPlay,
  billTotal,
  canAskBill,
  canPass,
  canPlayCard,
  cardLabel,
  cpuBill,
  cpuMove,
  cpuRefreshDiscards,
  currentPlayer,
  finishRefresh,
  halfTargets,
  handLimit,
  increaseTokens,
  newGame,
  pass,
  play,
  SAVINGS,
  TAPA_TOTAL,
  tapaTotal,
  TYPE_LABEL,
  TYPES,
  winners,
  type CCard,
  type CState,
  type TapaType,
} from '../../games/lacuenta/engine';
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

const GAME = 'lacuenta' as const;

interface Session {
  seats: ArcadeSeat[];
  game: CState | null;
  recordInStats: boolean;
  soundOn: boolean;
}

const TYPE_COLOR: Record<TapaType, string> = { veg: '#65a30d', meat: '#ea580c', fish: '#4f46e5' };
const TYPE_ICON: Record<TapaType, string> = { veg: '🥗', meat: '🍖', fish: '🐟' };
const SP_ICON: Record<string, string> = { wine: '🍷', burnt: '🔥', reverse: '⇄', premium: '⭐', toilet: '🚽', coffee: '☕', cake: '🎂', half: '½', split: '÷', tip: '🪙' };
const slotOf = (c: CCard) => (c.k === 'tapa' ? `${c.t}-${c.price}` : c.k);
const euros = (n: number) => `${Math.round(n * 100) / 100} €`.replace('.', ',');

function Face({ c }: { c: CCard }) {
  if (c.k === 'tapa')
    return (
      <div className="flex h-full w-full flex-col justify-between p-1 text-white" style={{ background: `linear-gradient(160deg, ${TYPE_COLOR[c.t!]}, color-mix(in srgb, ${TYPE_COLOR[c.t!]} 55%, #05060a))` }}>
        <span className="font-mono text-[10px] leading-none font-black">{c.price}€</span>
        <span className="text-center text-lg leading-none">{TYPE_ICON[c.t!]}</span>
        <span className="text-center text-[7px] font-black uppercase">{TYPE_LABEL[c.t!]}</span>
      </div>
    );
  return (
    <div className={cn('flex h-full w-full flex-col items-center justify-center gap-0.5 p-1 text-white', c.k === 'wine' ? 'bg-teal-700' : ['half', 'split', 'tip'].includes(c.k) ? 'bg-zinc-800' : 'bg-amber-800')}>
      {c.k === 'burnt' && <span className="self-start font-mono text-[9px] font-black">−20€</span>}
      {c.k === 'cake' && <span className="self-start font-mono text-[9px] font-black">40€</span>}
      <span className="text-lg leading-none">{SP_ICON[c.k]}</span>
      <span className="text-center text-[7px] leading-tight font-black uppercase">{cardLabel(c)}</span>
    </div>
  );
}

function Card({ c, scale = 1, onClick, disabled, selected }: { c: CCard; scale?: number; onClick?: () => void; disabled?: boolean; selected?: boolean }) {
  return (
    <KitCard
      gameId={GAME}
      slot={slotOf(c)}
      scale={scale}
      as={onClick ? 'button' : 'div'}
      onClick={disabled ? undefined : onClick}
      aria-label={cardLabel(c)}
      aria-disabled={disabled || undefined}
      aria-pressed={onClick ? Boolean(selected) : undefined}
      className={cn('shadow-md', onClick && !disabled && 'cursor-pointer transition-transform hover:-translate-y-1', disabled && 'opacity-40', selected && '-translate-y-2 ring-4 ring-amber-300')}
    >
      <Face c={c} />
    </KitCard>
  );
}

/** Precios de las 48 tapas de tu caja (el reglamento no los da): se guardan en Piezas. */
/** Ficha de aumento de mano: dos caras, +1 y +2 (la foto de cada cara se sube en Piezas). */
function IncreaseToken({ value, size = 30 }: { value: 1 | 2; size?: number }) {
  const kit = useKit(GAME);
  const img = kit.cards.faces[`inc-${value}`]?.image;
  return img ? (
    <img src={img} alt={`Ficha +${value}`} title={`Ficha de aumento de mano: +${value}`} draggable={false} className="rounded-full object-cover shadow ring-1 ring-white/30 select-none" style={{ width: size, height: size }} />
  ) : (
    <span
      title={`Ficha de aumento de mano: +${value}`}
      className="flex items-center justify-center rounded-full font-mono font-black text-white shadow ring-2 ring-white/40"
      style={{ width: size, height: size, fontSize: size * 0.42, background: value === 2 ? '#b45309' : '#f59e0b' }}
    >
      +{value}
    </span>
  );
}

function TapaEditor() {
  const kit = useKit(GAME);
  const comp = lacuentaTapas(kit);
  const total = tapaTotal(comp);
  const set = (key: string, v: number) => {
    const next = structuredClone(kit);
    next.cards.counts[key] = Math.max(0, Math.min(48, Math.round(v || 0)));
    void saveKit(GAME, next);
  };
  return (
    <div className="space-y-2">
      <p className="text-sm font-extrabold text-zinc-50">Las 48 tapas de tu caja</p>
      <p className="text-xs text-zinc-400">
        Tu caja trae 48 tapas: vegetales, carnes y pescados de 10, 20, 30, 40, 50, 60, 70 y 100 €, dos cartas de cada precio. Si alguna vez cambian,
        apúntalo aquí (se guarda en Piezas).
      </p>
      <div className="overflow-x-auto">
        <table className="text-xs text-zinc-300">
          <thead>
            <tr>
              <th />
              {LACUENTA_PRICES.map((p) => (
                <th key={p} className="px-0.5 font-mono font-bold text-zinc-400">
                  {p}€
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {TYPES.map((t) => (
              <tr key={t}>
                <td className="pr-2 font-bold whitespace-nowrap" style={{ color: TYPE_COLOR[t] }}>
                  {TYPE_ICON[t]} {TYPE_LABEL[t]}
                </td>
                {LACUENTA_PRICES.map((p) => (
                  <td key={p} className="p-0.5">
                    <input type="number" min={0} max={48} inputMode="numeric" value={comp[`${t}-${p}`] ?? 0} onChange={(e) => set(`${t}-${p}`, Number(e.target.value))} aria-label={`Tapas de ${TYPE_LABEL[t]} de ${p} €`} className="w-10 rounded border border-line bg-surface-2 px-0.5 py-0.5 text-center font-mono text-zinc-100" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={cn('text-xs font-bold', total === TAPA_TOTAL ? 'text-emerald-300' : 'text-amber-300')}>
        Total: {total} de {TAPA_TOTAL}
        {total !== TAPA_TOTAL && ' — tienen que sumar 48 para empezar.'}
      </p>
    </div>
  );
}

export function LaCuentaGame({ customCover, onBackToLobby }: { customCover?: string | null; onBackToLobby: () => void }) {
  const savedInit = useMemo(() => loadArcadeSession<Session>(GAME), []);
  const kit = useKit(GAME);
  const [phase, setPhase] = useState<'setup' | 'options' | 'playing' | 'finished'>('setup');
  const [hasSaved, setHasSaved] = useState(Boolean(savedInit?.state?.game));
  const [seats, setSeats] = useState<ArcadeSeat[]>([]);
  const [game, setGame] = useState<CState | null>(null);
  const [recordInStats, setRecordInStats] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [savedDone, setSavedDone] = useState(false);
  const [revealedFor, setRevealedFor] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [withPremium, setWithPremium] = useState<string | null>(null);
  const [drop, setDrop] = useState<string[]>([]);
  const [halfCard, setHalfCard] = useState<string | null>(null);

  const names = useMemo(() => Object.fromEntries(seats.map((s) => [s.id, s.name])), [seats]);
  const seatOf = (pid: string) => seats.find((s) => s.id === pid)!;
  const seatIdx = (pid: string) => seats.findIndex((s) => s.id === pid);
  const humans = seats.filter((s) => !s.isCpu);
  const isCpu = (pid: string) => Boolean(seatOf(pid)?.isCpu);

  useEffect(() => {
    if (phase !== 'playing' || !game) return;
    saveArcadeSession<Session>(GAME, `Bar ${game.round}`, seats.map((s) => s.name).join(', '), { seats, game, recordInStats, soundOn });
  }, [phase, game, seats, recordInStats, soundOn]);

  const ranking = useMemo(() => (game ? seats.map((s) => ({ seat: s, total: Math.round(game.savings[s.id] ?? 0) })).sort((a, b) => b.total - a.total) : []), [seats, game]);

  useEffect(() => {
    if (phase !== 'playing' || game?.phase !== 'over') return;
    clearArcadeSession(GAME);
    setHasSaved(false);
    setPhase('finished');
    if (soundOn) playVictorySound();
    if (recordInStats) void recordArcadeResultInStats({ catalogGameId: 'la-cuenta', winCondition: 'high', seats, finalTotals: Object.fromEntries(seats.map((s) => [s.id, Math.round(game.savings[s.id])])) }).then((id) => id && setSavedDone(true));
  }, [phase, game, seats, soundOn, recordInStats]);

  // CPU
  useEffect(() => {
    if (phase !== 'playing' || !game) return;
    let who: string | null = null;
    if (game.phase === 'refresh') who = game.refresh!.pid;
    else if (game.phase === 'bill') who = billDecider(game);
    else if (game.phase === 'play') who = currentPlayer(game);
    if (!who || !isCpu(who)) {
      // En la cuenta, quien no tiene cartas de después de la cuenta (o está en el baño) pasa solo.
      if (game.phase === 'bill' && who && !afterBillOptions(game, who).length) {
        const w = who;
        const t = cpuTimeout(() => setGame((g) => (g ? billPass(g, w) : g)), 300);
        return () => clearCpuTimeout(t);
      }
      return;
    }
    const p = who;
    const t = cpuTimeout(() => {
      playSoftDiceOrCardSound(soundOn, 'card');
      setGame((g) => {
        if (!g) return g;
        if (g.phase === 'refresh') return finishRefresh(g, cpuRefreshDiscards(g, p), Math.random, names);
        if (g.phase === 'bill') {
          const m = cpuBill(g, p);
          return m ? billPlay(g, p, m.uid, m.target, names) : billPass(g, p);
        }
        const m = cpuMove(g, p);
        return m.t === 'play' ? play(g, p, m.uid, { pile: m.pile, premium: m.premium }, names) : m.t === 'bill' ? askBill(g, p, names) : pass(g, p, names);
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
        minPlayers={3}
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
            <b>3 a 8 participantes.</b> De bar en bar pidiendo tapas, vinos y cafés; quien pide la cuenta la paga.
          </p>
        }
      />
    );
  }

  if (phase === 'options') {
    const tapas = lacuentaTapas(kit);
    const ok = tapaTotal(tapas) === TAPA_TOTAL;
    return (
      <div className="card mx-auto max-w-3xl space-y-5 p-5">
        <TapaEditor />
        <p className="text-xs text-zinc-400">Ahorros de cada participante: {SAVINGS[seats.length]} €. Se reparten 5 cartas.</p>
        <div>
          <p className="text-sm font-extrabold text-zinc-50">¿Quién ha pagado una cuenta más recientemente?</p>
          <p className="text-xs text-zinc-400">Según el reglamento, empieza esa persona.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {seats.map((s, i) => (
              <Button
                key={s.id}
                variant="secondary"
                disabled={!ok}
                onClick={() => {
                  setGame(newGame(seats.map((x) => x.id), { tapas, starter: i }));
                  setRevealedFor(null);
                  setPhase('playing');
                }}
              >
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
  const decider = billDecider(game);
  const actor =
    game.phase === 'refresh' ? (isCpu(game.refresh!.pid) ? null : game.refresh!.pid) : game.phase === 'bill' ? (decider && !isCpu(decider) && afterBillOptions(game, decider).length ? decider : null) : game.phase === 'play' && !isCpu(turn) ? turn : null;
  const viewer = humans.length === 1 ? humans[0].id : actor;
  const handVisible = Boolean(viewer && (humans.length === 1 || revealedFor === viewer));
  const myTurn = Boolean(viewer && viewer === turn && game.phase === 'play' && handVisible);
  const { total: current, detail } = billTotal(game, game.bill?.tips ?? 0);
  const selCard = sel && viewer ? game.hands[viewer].find((c) => c.uid === sel) : null;
  const act = (fn: (g: CState) => CState) => {
    haptic(12);
    playSoftDiceOrCardSound(soundOn, 'card');
    setSel(null);
    setWithPremium(null);
    setHalfCard(null);
    setGame((g) => (g ? fn(g) : g));
  };
  const clickCard = (c: CCard) => {
    if (!myTurn || !viewer) return;
    if (c.k === 'premium') {
      setWithPremium(withPremium === c.uid ? null : c.uid);
      return;
    }
    if (c.k === 'burnt') {
      setSel(sel === c.uid ? null : c.uid);
      return;
    }
    act((g) => play(g, viewer, c.uid, { premium: withPremium ?? undefined }, names));
  };
  const lastBill = game.lastBill;

  return (
    <div className="space-y-4">
      <ArcadeTopBar
        gameId={GAME}
        eyebrow={`La Cuenta · bar ${game.round}`}
        title={phase === 'finished' ? `🏆 ${winners(game).length > 1 ? 'Ganan' : 'Gana'} ${winners(game).map((p) => names[p]).join(' y ')}` : game.phase === 'bill' ? `${names[game.bill!.asker]} pide la cuenta` : game.phase === 'refresh' ? 'Cuenta pagada' : `Turno de ${names[turn]}`}
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((s) => !s)}
        onBackToLobby={onBackToLobby}
        onRestartSetup={() => {
          setHasSaved(Boolean(loadArcadeSession<Session>(GAME)?.state?.game));
          setPhase('setup');
        }}
      />

      {phase === 'finished' && <ArcadeVictoryBanner ranking={ranking} unitLabel="€" savedToStats={savedDone} onRematch={() => startNew({ seats, recordInStats, soundOn })} onChangeSetup={() => setPhase('setup')} onBackToLobby={onBackToLobby} />}

      {lastBill && (game.phase === 'refresh' || game.phase === 'over') && (
        <div className="card space-y-1 p-4 text-sm text-zinc-200">
          <p className="font-bold text-amber-200">
            <Receipt className="mr-1 inline size-4" />
            La cuenta: {euros(lastBill.total)} {lastBill.detail.length ? `(${lastBill.detail.join(', ')})` : ''}
          </p>
          <p className="text-xs">
            Pagan: {Object.entries(lastBill.shares)
              .map(([p, v]) => `${names[p]} ${euros(v)}`)
              .join(' · ')}
          </p>
        </div>
      )}

      {phase === 'playing' && game.phase !== 'over' && (
        <div className={cn('card sticky top-2 z-20 space-y-3 p-4', actor && 'ring-2 ring-amber-400')} aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-zinc-200">
            <span>
              {game.phase === 'bill' ? (
                decider && isCpu(decider) ? (
                  <span className="inline-flex items-center gap-1.5 text-cyan-200">
                    <Bot className="size-4 animate-bounce" /> {names[decider]} mira si juega una carta…
                  </span>
                ) : decider && afterBillOptions(game, decider).length ? (
                  `${names[decider]}: ¿juegas una carta de después de la cuenta?`
                ) : (
                  'Comprobando cartas de después de la cuenta…'
                )
              ) : game.phase === 'refresh' ? (
                isCpu(game.refresh!.pid) ? (
                  <span className="inline-flex items-center gap-1.5 text-cyan-200">
                    <Bot className="size-4 animate-bounce" /> {names[game.refresh!.pid]} renueva su mano…
                  </span>
                ) : game.refresh!.mayIncrease ? (
                  `${names[game.refresh!.pid]}: elige qué cartas descartas y aumentas tu mano en 1.`
                ) : (
                  `${names[game.refresh!.pid]}: se jugaron menos cartas que participantes, descartas toda tu mano.`
                )
              ) : isCpu(turn) ? (
                <span className="inline-flex items-center gap-1.5 text-cyan-200">
                  <Bot className="size-4 animate-bounce" /> {names[turn]} pide a la cocina…
                </span>
              ) : (
                `${names[turn]}: juega una carta${canAskBill(game, turn) ? ' o pide la cuenta' : ''}.`
              )}
            </span>
            <span className="inline-flex items-center gap-2 text-xs text-zinc-400">
              Sentido {game.dir === 1 ? <RotateCw className="size-3.5" /> : <RotateCcw className="size-3.5" />} · Cartas jugadas: {game.played.length} / {game.order.length}
              {game.closed && <b className="text-amber-300">· ☕ Café: cocina cerrada</b>}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-4">
            {TYPES.map((t) => {
              const pile = game.piles[t];
              const top = pile[pile.length - 1];
              const canBurn = Boolean(selCard?.k === 'burnt' && viewer && canPlayCard(game, viewer, selCard, t));
              return (
                <button
                  key={t}
                  type="button"
                  disabled={!canBurn}
                  onClick={() => viewer && sel && act((g) => play(g, viewer, sel, { pile: t, premium: withPremium ?? undefined }, names))}
                  className={cn('flex items-center gap-2 rounded-xl border p-2 text-left', canBurn ? 'border-amber-300 bg-amber-300/10' : 'border-line bg-white/5', game.blocked[t] && 'opacity-60')}
                >
                  {top ? <Card c={top.card} scale={0.8} /> : <span className="flex h-14 w-10 items-center justify-center rounded-md border border-dashed border-white/20 text-lg">{TYPE_ICON[t]}</span>}
                  <span className="text-xs text-zinc-300">
                    <b style={{ color: TYPE_COLOR[t] }}>{TYPE_LABEL[t]}</b>
                    <br />
                    {game.blocked[t] ? '🔥 bloqueada' : top?.card.k === 'tapa' ? `mín. ${top.card.price} €` : 'cualquier precio'}
                    {canBurn && <b className="block text-amber-200">Quemar aquí</b>}
                  </span>
                </button>
              );
            })}
            <div className="flex items-center gap-2 rounded-xl border border-line bg-white/5 p-2 text-xs text-zinc-300">
              <span className="text-2xl">🍷</span>
              <span>
                Vinos: <b>{game.played.filter((p) => p.card.k === 'wine').length}</b>
                <br />
                Cuenta ahora: <b className="text-amber-200">{euros(Math.max(0, current))}</b>
              </span>
            </div>
          </div>
          {detail.length > 0 && <p className="text-[11px] text-zinc-500">{detail.join(' · ')}</p>}
          {game.phase === 'bill' && actor && handVisible && (
            <div className="flex flex-wrap items-center gap-2">
              {halfCard ? (
                <>
                  <span className="text-xs text-zinc-300">¿Con quién vas a medias?</span>
                  {halfTargets(game, actor).map((p) => (
                    <Button key={p} size="sm" variant="secondary" onClick={() => act((g) => billPlay(g, actor, halfCard, p, names))}>
                      {seatOf(p).avatar} {names[p]}
                    </Button>
                  ))}
                </>
              ) : (
                <>
                  {afterBillOptions(game, actor).map((c) => (
                    <Button key={c.uid} size="sm" variant="secondary" onClick={() => (c.k === 'half' ? setHalfCard(c.uid) : act((g) => billPlay(g, actor, c.uid, undefined, names)))}>
                      {SP_ICON[c.k]} {cardLabel(c)}
                    </Button>
                  ))}
                  <Button size="sm" onClick={() => act((g) => billPass(g, actor))}>
                    No juego nada
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {phase === 'playing' && <LastMoves log={game.log} />}

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {seats.map((s) => (
          <div key={s.id} className={cn('card flex items-center gap-2 p-3', turn === s.id && game.phase === 'play' && 'ring-2 ring-amber-300/70')}>
            <SeatToken gameId={GAME} seatIndex={seatIdx(s.id)} avatar={s.avatar} color={s.color} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-zinc-100">
                {s.name} {game.toilet.includes(s.id) && '🚽'} {game.birthday === s.id && '🎂'}
              </p>
              <p className="text-[11px] text-zinc-400">
                💶 {euros(game.savings[s.id])} · {game.hands[s.id].length} cartas (máx. {handLimit(game, s.id)})
              </p>
            </div>
            {increaseTokens(game.increases[s.id] ?? 0).length > 0 && (
              <div className="ml-auto flex gap-1" aria-label="Fichas de aumento de mano">
                {increaseTokens(game.increases[s.id] ?? 0).map((v, i) => (
                  <IncreaseToken key={i} value={v} />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {phase === 'playing' && game.phase !== 'over' && viewer && (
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
          ) : game.phase === 'refresh' && game.refresh!.pid === viewer ? (
            <>
              <div className="flex flex-wrap gap-1.5">
                {game.hands[viewer].map((c) => (
                  <Card key={c.uid} c={c} selected={!game.refresh!.mayIncrease || drop.includes(c.uid)} onClick={game.refresh!.mayIncrease ? () => setDrop((d) => (d.includes(c.uid) ? d.filter((x) => x !== c.uid) : [...d, c.uid])) : undefined} />
                ))}
              </div>
              <Button
                onClick={() => {
                  act((g) => finishRefresh(g, drop, Math.random, names));
                  setDrop([]);
                }}
              >
                {game.refresh!.mayIncrease ? `Descartar ${drop.length} y robar` : 'Descartar todo y robar'}
              </Button>
            </>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                {game.hands[viewer].map((c) => {
                  const playable = c.k === 'premium' ? canPlayCard(game, viewer, c) : canPlayCard(game, viewer, c);
                  return <Card key={c.uid} c={c} onClick={myTurn ? () => clickCard(c) : undefined} disabled={myTurn && !playable} selected={sel === c.uid || withPremium === c.uid} />;
                })}
              </div>
              {myTurn && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                  {withPremium && <span className="font-bold text-amber-200">⭐ Premium elegida: ahora toca la tapa o el plato quemado que dobla.</span>}
                  {selCard?.k === 'burnt' && <span className="font-bold text-amber-200">🔥 Elige arriba la pila que quemas.</span>}
                  {canAskBill(game, viewer) && (
                    <Button size="sm" variant={game.hands[viewer].some((c) => canPlayCard(game, viewer, c)) ? 'secondary' : 'primary'} onClick={() => act((g) => askBill(g, viewer, names))}>
                      <Receipt className="size-4" /> Pedir la cuenta ({euros(Math.max(0, current))})
                    </Button>
                  )}
                  {canPass(game, viewer) && (
                    <Button size="sm" variant="ghost" onClick={() => act((g) => pass(g, viewer, names))}>
                      🎂 Pasar (es mi cumpleaños)
                    </Button>
                  )}
                </div>
              )}
              {!myTurn && game.phase === 'play' && canAskBill(game, viewer) && (
                <Button size="sm" variant="secondary" onClick={() => act((g) => askBill(g, viewer, names))}>
                  <Receipt className="size-4" /> Pedir la cuenta ahora ({euros(Math.max(0, current))})
                </Button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
