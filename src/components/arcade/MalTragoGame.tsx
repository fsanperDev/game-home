import { Bot, FlaskConical, Skull, Wand2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { clearArcadeSession, loadArcadeSession, saveArcadeSession } from '../../lib/arcadeStore';
import { clearCpuTimeout, cpuTimeout } from '../../lib/cpuSpeed';
import { haptic, playVictorySound } from '../../lib/sound';
import { cn } from '../../lib/utils';
import {
  actionByKey,
  breakable,
  breakConjuro,
  canBreak,
  choose,
  cpuStep,
  cpuVotes,
  draw,
  goblinById,
  living,
  newGame,
  pickPotion,
  prompt,
  useAntidote,
  vote,
  type MTState,
  type Purpose,
} from '../../games/maltrago/engine';
import { useKit } from '../../lib/kit/store';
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

const GAME = 'maltrago' as const;

interface Session {
  seats: ArcadeSeat[];
  game: MTState | null;
  recordInStats: boolean;
  soundOn: boolean;
}

const ATTR_ICON: Record<string, string> = { gorro: '🎩', cuernos: '🦬', venda: '🩹', tirantes: '🎽', pendientes: '💍' };

const PURPOSE_TEXT: Record<Purpose, string> = {
  elijas: '¿Quién bebe?',
  ghostSend: 'Eres un fantasma: ¿a qué goblin vivo le envías la carta?',
  regalar: '¿A qué goblin vivo le regalas la poción mortal?',
  robar: '¿A quién le robas un antídoto?',
  elige2: 'Elige 2 goblins: cada uno bebe una poción del otro',
  tie: 'Empate en la votación: decides tú quién bebe',
  beztia: '¿A qué goblin vivo le regalas la BeZtia?',
  precaucion: 'Precaución extrema: ¿a quién le robas un antídoto?',
};

/** Carta de acción: la foto del kit si está; si no, su texto. */
function ActionCard({ k, scale = 1 }: { k: string; scale?: number }) {
  const a = actionByKey(k);
  return (
    <KitCard gameId={GAME} slot={k} scale={scale} label={a.title} className="bg-[#efe3c4]">
      <div className="flex h-full flex-col items-center justify-center gap-0.5 overflow-hidden border-[3px] border-[#6b3a2a] p-1 text-center text-[#3b2a20]" style={{ fontSize: 5 * scale }}>
        <b className="leading-tight uppercase" style={{ fontSize: 6.5 * scale }}>
          {a.title}
        </b>
        <span className="leading-tight">{a.text}</span>
        {a.ghost && <span title="Icono de fantasma">👻</span>}
      </div>
    </KitCard>
  );
}

/** Carta de goblin (lado vivo o fantasma). */
function GoblinCard({ id, ghost, scale = 1 }: { id: string; ghost: boolean; scale?: number }) {
  const g = goblinById(id);
  return (
    <KitCard gameId={GAME} slot={ghost ? `ghost-${id}` : `gob-${id}`} scale={scale} label={g.name} className={ghost ? 'bg-gradient-to-b from-violet-900 to-cyan-900' : 'bg-gradient-to-b from-zinc-600 to-zinc-800'}>
      <div className="flex h-full flex-col items-center justify-between p-1 text-white" style={{ fontSize: 8 * scale }}>
        <span style={{ fontSize: 20 * scale }}>{ghost ? '👻' : '👺'}</span>
        <b className="leading-none">{g.name}</b>
        <span>{g.attrs.map((a) => ATTR_ICON[a]).join('')}</span>
      </div>
    </KitCard>
  );
}

function PotionBack({ scale = 1, onClick, label }: { scale?: number; onClick?: () => void; label?: string }) {
  return (
    <KitCard gameId={GAME} slot="potionback" scale={scale} as={onClick ? 'button' : 'div'} onClick={onClick} aria-label={label ?? 'Poción boca abajo'} className={cn('bg-gradient-to-b from-amber-900 to-zinc-900', onClick && 'cursor-pointer transition hover:-translate-y-1 hover:ring-2 hover:ring-amber-300')}>
      <div className="flex h-full items-center justify-center" style={{ fontSize: 18 * scale }}>
        🧴
      </div>
    </KitCard>
  );
}

/** Ficha de antídoto: la foto del kit si está; si no, un frasquito azul. */
function AntidoteToken({ size = 22 }: { size?: number }) {
  const kit = useKit(GAME);
  const img = kit.cards.faces.antidote?.image;
  return img ? (
    <img src={img} alt="Antídoto" title="Antídoto" draggable={false} className="pointer-events-none object-contain drop-shadow select-none" style={{ width: size, height: size * 1.3 }} />
  ) : (
    <span title="Antídoto" className="inline-flex items-center justify-center rounded-md border border-cyan-200/60 bg-cyan-400/80 leading-none shadow" style={{ width: size, height: size * 1.3, fontSize: size * 0.6 }}>
      💧
    </span>
  );
}

function AntidoteRow({ n, size = 18, max = 10 }: { n: number; size?: number; max?: number }) {
  if (n <= 0) return <span className="text-[10px] text-zinc-500">Sin antídotos</span>;
  return (
    <span className="inline-flex items-end gap-0.5" aria-label={`${n} ${n === 1 ? 'antídoto' : 'antídotos'}`}>
      {Array.from({ length: Math.min(n, max) }, (_, i) => (
        <AntidoteToken key={i} size={size} />
      ))}
      {n > max && <span className="ml-0.5 text-[10px] text-zinc-300">+{n - max}</span>}
    </span>
  );
}

function PotionFace({ p, scale = 1 }: { p: 's' | 'm'; scale?: number }) {
  return (
    <KitCard gameId={GAME} slot={p === 'm' ? 'mortal' : 'safe'} scale={scale} label={p === 'm' ? 'Poción mortal' : 'Poción segura'} className={p === 'm' ? 'bg-gradient-to-b from-fuchsia-700 to-violet-950' : 'bg-gradient-to-b from-lime-500 to-green-800'}>
      <div className="flex h-full flex-col items-center justify-center text-white" style={{ fontSize: 9 * scale }}>
        <span style={{ fontSize: 20 * scale }}>{p === 'm' ? '☠️' : '🧪'}</span>
        <b>{p === 'm' ? 'MORTAL' : 'SEGURA'}</b>
      </div>
    </KitCard>
  );
}

export function MalTragoGame({ customCover, onBackToLobby }: { customCover?: string | null; onBackToLobby: () => void }) {
  const savedInit = useMemo(() => loadArcadeSession<Session>(GAME), []);
  const [phase, setPhase] = useState<'setup' | 'options' | 'playing' | 'finished'>('setup');
  const [hasSaved, setHasSaved] = useState(Boolean(savedInit?.state?.game));
  const [seats, setSeats] = useState<ArcadeSeat[]>([]);
  const [game, setGame] = useState<MTState | null>(null);
  const [recordInStats, setRecordInStats] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [savedDone, setSavedDone] = useState(false);
  const [beztia, setBeztia] = useState<'off' | 'deck' | 'side'>('off');
  const [sel, setSel] = useState<string[]>([]);
  const [votes, setVotes] = useState<Record<string, string>>({});
  const [breaking, setBreaking] = useState<{ caster: string; uid: number } | null>(null);

  const names = useMemo(() => Object.fromEntries(seats.map((s) => [s.id, s.name])), [seats]);
  const seatOf = (pid: string) => seats.find((s) => s.id === pid)!;
  const seatIdx = (pid: string) => seats.findIndex((s) => s.id === pid);
  const isCpu = (pid: string) => Boolean(seatOf(pid)?.isCpu);

  useEffect(() => {
    if (phase !== 'playing' || !game) return;
    saveArcadeSession<Session>(GAME, `${living(game).length} goblins vivos`, seats.map((s) => s.name).join(', '), { seats, game, recordInStats, soundOn });
  }, [phase, game, seats, recordInStats, soundOn]);

  const ranking = useMemo(() => (game ? seats.map((s) => ({ seat: s, total: game.winner === s.id ? 1 : 0 })).sort((a, b) => b.total - a.total) : []), [seats, game]);

  useEffect(() => {
    if (phase !== 'playing' || game?.phase !== 'over') return;
    clearArcadeSession(GAME);
    setHasSaved(false);
    setPhase('finished');
    if (soundOn) playVictorySound();
    if (recordInStats && game.winner)
      void recordArcadeResultInStats({ catalogGameId: 'mal-trago', winCondition: 'high', seats, finalTotals: Object.fromEntries(seats.map((s) => [s.id, game.winner === s.id ? 1 : 0])) }).then((id) => id && setSavedDone(true));
  }, [phase, game, seats, soundOn, recordInStats]);

  const pr = game ? prompt(game) : null;

  // Votación: los votos de la CPU se proponen solos; las personas votan en la pantalla.
  useEffect(() => {
    if (!game || pr?.kind !== 'vote') return;
    setVotes(cpuVotes(game, game.order.filter((p) => isCpu(p))));
  }, [pr?.kind, game?.log.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setSel([]);
  }, [pr?.kind, game?.queue.length, game?.log.length]);

  // CPU
  useEffect(() => {
    if (phase !== 'playing' || !game || !pr || pr.kind === 'over' || breaking) return;
    if (pr.kind === 'vote') {
      if (game.order.some((p) => !isCpu(p))) return;
    } else if (!isCpu(pr.pid)) return;
    const t = cpuTimeout(() => {
      if (pr.kind === 'draw' || pr.kind === 'pick') playSoftDiceOrCardSound(soundOn, 'card');
      setGame((g) => (g ? cpuStep(g, names) : g));
    }, pr.kind === 'draw' ? 1000 : 800);
    return () => clearCpuTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, game, names, soundOn, breaking]);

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
        maxPlayers={10}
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
            <b>Sé el único goblin superviviente.</b> Roba una carta de acción en tu turno: te dirá quién bebe. Beber es dar la vuelta a una de tus pociones al
            azar; si es mortal y no usas un antídoto, te conviertes en fantasma.
          </p>
        }
      />
    );
  }

  if (phase === 'options')
    return (
      <div className="card mx-auto max-w-xl space-y-5 p-5">
        <div>
          <p className="text-sm font-extrabold text-zinc-50">La BeZtia (opcional)</p>
          <p className="text-xs text-zinc-400">Recomendada con muchos goblins. Quien la tenga bebe una poción extra cada vez que le toque beber.</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {(
              [
                ['off', 'Sin BeZtia', 'Se juega sin ella.'],
                ['deck', 'En el mazo', 'Se baraja con las cartas de acción: se la queda el goblin vivo que la saque.'],
                ['side', 'Junto al mazo', 'El primer goblin que se convierta en fantasma se la regala a un goblin vivo.'],
              ] as const
            ).map(([id, t, d]) => (
              <button key={id} type="button" aria-pressed={beztia === id} onClick={() => setBeztia(id)} className={cn('rounded-xl border p-3 text-left text-xs', beztia === id ? 'border-violet-400 bg-violet-500/15' : 'border-line bg-surface-2/40')}>
                <b className="text-zinc-50">{t}</b>
                <span className="mt-0.5 block text-zinc-300">{d}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="text-sm font-extrabold text-zinc-50">¿Quién empieza?</p>
          <p className="text-xs text-zinc-400">Según el manual, el jugador con la piel más verde (en caso de empate, el que mejor imite a un goblin).</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {seats.map((s, i) => (
              <Button
                key={s.id}
                variant="secondary"
                onClick={() => {
                  setGame(newGame(seats.map((x) => x.id), { beztia, starter: i }));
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

  if (!game || !pr) return null;
  const cur = game.current;
  const apply = (fn: (g: MTState) => MTState) => setGame((g) => (g ? fn(g) : g));
  const human = pr.kind !== 'over' && pr.kind !== 'vote' && !isCpu(pr.pid);
  const broken = breakable(game);

  return (
    <div className="space-y-4">
      <ArcadeTopBar
        gameId={GAME}
        eyebrow={`Mal Trago · ${living(game).length} goblins vivos`}
        title={
          phase === 'finished'
            ? game.winner
              ? `🏆 Gana ${names[game.winner]}`
              : '💀 Todos fantasmas: no hay ganador'
            : pr.kind === 'draw'
              ? `Turno de ${names[pr.pid]}${game.g[pr.pid].alive ? '' : ' (fantasma)'}`
              : 'Mal Trago'
        }
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((s) => !s)}
        onBackToLobby={onBackToLobby}
        onRestartSetup={() => {
          setHasSaved(Boolean(loadArcadeSession<Session>(GAME)?.state?.game));
          setPhase('setup');
        }}
      />

      {phase === 'finished' && <ArcadeVictoryBanner ranking={ranking} unitLabel="victoria" savedToStats={savedDone} onRematch={() => startNew({ seats, recordInStats, soundOn })} onChangeSetup={() => setPhase('setup')} onBackToLobby={onBackToLobby} />}

      {phase === 'playing' && (
        <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
          <div className="card flex flex-col items-center gap-3 p-4">
            <div className="flex items-end gap-3 text-center text-[11px] text-zinc-400">
              <div className="flex flex-col items-center gap-1">
                <KitCard gameId={GAME} slot="actionback" scale={1} className="bg-gradient-to-b from-violet-800 to-zinc-900">
                  <div className="flex h-full items-center justify-center text-2xl">📜</div>
                </KitCard>
                <span>Mazo: {game.deck.length}</span>
              </div>
              {game.beztia.mode === 'side' && !game.beztia.placed && (
                <div className="flex flex-col items-center gap-1">
                  <KitCard gameId={GAME} slot="beztiaback" scale={0.8} label="La BeZtia" className="bg-gradient-to-b from-zinc-600 to-zinc-900">
                    <div className="flex h-full items-center justify-center text-xl">📦</div>
                  </KitCard>
                  <span>BeZtia</span>
                </div>
              )}
              <div className="flex flex-col items-center gap-1">{cur ? <ActionCard k={cur.card.key} scale={1.9} /> : <div className="flex h-[140px] w-[100px] items-center justify-center rounded-xl border border-dashed border-line">—</div>}</div>
            </div>
            <p className="text-[11px] text-zinc-400">
              En el centro: {game.safe} seguras · {game.mortal} mortales
            </p>
            <div className="flex items-center gap-2 text-[11px] text-zinc-400">
              Antídotos en el centro: <AntidoteRow n={game.antidotes} size={16} />
            </div>
            {game.last && (
              <div className="flex items-center gap-2 rounded-xl bg-black/30 p-2 text-xs text-zinc-200">
                <PotionFace p={game.last.potion} scale={0.8} />
                <span>
                  {names[game.last.pid]} ha bebido una poción {game.last.potion === 'm' ? 'mortal' : 'segura'}
                  {game.last.saved ? ' y se ha salvado con un antídoto' : ''}.
                </span>
              </div>
            )}
          </div>

          <div className="card space-y-3 p-4">
            {pr.kind === 'draw' && (
              <div className="space-y-2">
                <p className="text-sm text-zinc-200">
                  <b>{names[pr.pid]}</b>
                  {game.g[pr.pid].alive ? '' : ' (fantasma)'} roba la carta de arriba del mazo de acciones.
                </p>
                {human && (
                  <Button
                    className="h-12 w-full"
                    onClick={() => {
                      playSoftDiceOrCardSound(soundOn, 'card');
                      apply((g) => draw(g, names));
                    }}
                  >
                    Robar carta de acción
                  </Button>
                )}
                {!human && <p className="flex items-center gap-1 text-xs text-zinc-400"><Bot className="size-4" /> Juega la CPU…</p>}
              </div>
            )}

            {pr.kind === 'pick' && (
              <div className="space-y-2">
                <p className="text-sm text-zinc-200">
                  🍶 <b>{names[pr.pid]}</b> bebe{pr.owner !== pr.pid ? <> una poción de <b>{names[pr.owner]}</b></> : ''}
                  {pr.left > 1 ? ` (${pr.left} veces)` : ''}
                  {pr.cause === 'conjuro' ? ' por romper un conjuro' : ''}. {human ? 'Elige una al azar y dale la vuelta:' : ''}
                </p>
                <div className="flex flex-wrap gap-2">
                  {Array.from({ length: pr.count }, (_, i) => (
                    <PotionBack
                      key={i}
                      scale={1.1}
                      label={`Poción ${i + 1}`}
                      onClick={
                        human
                          ? () => {
                              haptic(15);
                              playSoftDiceOrCardSound(soundOn, 'card');
                              apply((g) => pickPotion(g, i, names));
                            }
                          : undefined
                      }
                    />
                  ))}
                </div>
              </div>
            )}

            {pr.kind === 'antidote' && (
              <div className="space-y-2 rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/10 p-3">
                <p className="text-sm text-fuchsia-100">
                  ☠️ <b>{names[pr.pid]}</b> ha bebido una poción mortal. Tiene {game.g[pr.pid].antidotes} {game.g[pr.pid].antidotes === 1 ? 'antídoto' : 'antídotos'}. Usarlo no es obligatorio.
                </p>
                <AntidoteRow n={game.g[pr.pid].antidotes} size={26} />
                {human && (
                  <div className="flex gap-2">
                    <Button onClick={() => apply((g) => useAntidote(g, true, names))}>
                      <FlaskConical className="size-4" /> Usar el antídoto
                    </Button>
                    <Button variant="secondary" onClick={() => apply((g) => useAntidote(g, false, names))}>
                      <Skull className="size-4" /> No usarlo (fantasma)
                    </Button>
                  </div>
                )}
              </div>
            )}

            {pr.kind === 'choose' && (
              <div className="space-y-2">
                <p className="text-sm text-zinc-200">
                  <b>{names[pr.pid]}</b>: {PURPOSE_TEXT[pr.purpose]}
                </p>
                {human && (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {pr.options
                        .filter((p) => (pr.purpose === 'robar' || pr.purpose === 'precaucion' ? game.g[p].antidotes > 0 : game.g[p].alive))
                        .map((p) => (
                          <Button
                            key={p}
                            variant={sel.includes(p) ? 'primary' : 'secondary'}
                            onClick={() => {
                              if (pr.n === 1) apply((g) => choose(g, [p], names));
                              else setSel((x) => (x.includes(p) ? x.filter((y) => y !== p) : x.length < 2 ? [...x, p] : x));
                            }}
                          >
                            {seatOf(p).avatar} {names[p]}
                            {p === pr.pid ? ' (tú)' : ''}
                          </Button>
                        ))}
                    </div>
                    {pr.n === 2 && (
                      <Button disabled={sel.length !== 2} onClick={() => apply((g) => choose(g, sel, names))}>
                        Elegir a estos dos
                      </Button>
                    )}
                  </>
                )}
              </div>
            )}

            {pr.kind === 'vote' && (
              <div className="space-y-2">
                <p className="text-sm text-zinc-200">🗳️ ¿Quién bebe? Votan todos los goblins, vivos y fantasmas. En caso de empate decide {names[pr.pid]}.</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {pr.voters.map((v) => (
                    <label key={v} className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-2 py-1.5 text-xs text-zinc-200">
                      <span>
                        {seatOf(v).avatar} {names[v]}
                        {game.g[v].alive ? '' : ' 👻'}
                      </span>
                      <select value={votes[v] ?? ''} onChange={(e) => setVotes((x) => ({ ...x, [v]: e.target.value }))} disabled={isCpu(v)} aria-label={`Voto de ${names[v]}`} className="rounded-md border border-line bg-surface-2 px-1.5 py-1 text-zinc-100">
                        <option value="">—</option>
                        {pr.options.map((o) => (
                          <option key={o} value={o}>
                            {names[o]}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
                <Button disabled={pr.voters.some((v) => !votes[v])} onClick={() => apply((g) => vote(g, votes, names))}>
                  Contar los votos
                </Button>
              </div>
            )}

            {broken.length > 0 && phase === 'playing' && (
              <div className="space-y-2 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3">
                <p className="flex items-center gap-1 text-xs font-bold text-amber-100">
                  <Wand2 className="size-4" /> Conjuros en juego: el primer goblin vivo que rompa la condición bebe en el acto.
                </p>
                {broken.map(({ caster, card }) => (
                  <div key={card.uid} className="flex flex-wrap items-center gap-2 text-xs text-amber-50">
                    <span>
                      <b>{actionByKey(card.key).title}</b> de {names[caster]}: {actionByKey(card.key).text}
                    </span>
                    {breaking?.uid === card.uid ? (
                      <span className="flex flex-wrap gap-1">
                        {living(game).map((p) => (
                          <Button
                            key={p}
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setBreaking(null);
                              apply((g) => breakConjuro(g, caster, card.uid, p, names));
                            }}
                          >
                            {names[p]}
                          </Button>
                        ))}
                        <Button size="sm" variant="ghost" onClick={() => setBreaking(null)}>
                          Cancelar
                        </Button>
                      </span>
                    ) : (
                      <Button size="sm" variant="secondary" disabled={!canBreak(game)} onClick={() => setBreaking({ caster, uid: card.uid })}>
                        ¡Lo ha roto alguien!
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {phase === 'playing' && <LastMoves log={game.log} count={5} />}

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {seats.map((s) => {
          const gs = game.g[s.id];
          const turn = game.order[game.turn] === s.id;
          return (
            <div key={s.id} className={cn('card space-y-2 p-3', turn && phase === 'playing' && 'ring-2 ring-lime-400/70', !gs.alive && 'opacity-80')}>
              <div className="flex items-center gap-2">
                <SeatToken gameId={GAME} seatIndex={seatIdx(s.id)} avatar={s.avatar} color={s.color} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-zinc-100">
                    {s.name} {game.winner === s.id && '🏆'}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    {gs.alive ? `Vivo · ${gs.potions.length} pociones` : 'Fantasma'}{game.beztia.holder === s.id ? ' · 🐈‍⬛ BeZtia' : ''}
                  </p>
                </div>
              </div>
              <AntidoteRow n={gs.antidotes} />
              <div className="flex flex-wrap items-end gap-1.5">
                <GoblinCard id={gs.goblin} ghost={!gs.alive} scale={0.8} />
                {gs.potions.map((_, i) => (
                  <PotionBack key={i} scale={0.55} />
                ))}
              </div>
              {game.beztia.holder === s.id && (
                <div className="flex items-center gap-2 text-[11px] text-zinc-300">
                  <ActionCard k="beztia" scale={0.7} /> Bebe una poción extra cada vez que le toque beber.
                </div>
              )}
              {gs.conjuros.length > 0 && (
                <p className="text-[11px] text-amber-200">🪄 {gs.conjuros.map((c) => actionByKey(c.key).title).join(' · ')}</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
