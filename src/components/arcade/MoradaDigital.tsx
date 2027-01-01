import { Check, Eye, Gem as GemIcon, Timer, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useKit } from '../../lib/kit/store';
import { haptic, playCardDraw, playDiceShake } from '../../lib/sound';
import { cn } from '../../lib/utils';
import { checkOrder, curseById, currentEvent, type MState } from '../../games/morada/engine';
import {
  bestCards,
  cardById,
  chooseRepeat,
  COLOR_HEX,
  endTurn,
  gemAvailable,
  gemById,
  gemName,
  GEMS,
  KIND_NAME,
  nextSlot,
  pick,
  slotResults,
  type DState,
  type MGem,
} from '../../games/morada/digital';
import { KitCard } from '../kit/Pieces';
import { Button } from '../ui/Button';

const GAME = 'morada' as const;

const reg = (n: number, r = 46, rot = -90) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((rot + (360 / n) * i) * Math.PI) / 180;
    return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');

const POLY: Record<string, string> = {
  hex: reg(6, 46, 0),
  hept: reg(7),
  oct: reg(8, 46, 22.5),
  eoct: '22,22 78,22 95,37 95,63 78,78 22,78 5,63 5,37',
  ehex: '22,24 78,24 97,50 78,76 22,76 3,50',
  crystal: '50,3 78,22 78,78 50,97 22,78 22,22',
  pent: reg(5),
  shield: '20,8 80,8 95,30 88,64 50,95 12,64 5,30',
  diamond: '25,12 75,12 95,38 50,95 5,38',
  rhombus: '50,3 90,50 50,97 10,50',
  kite: '50,3 88,38 50,97 12,38',
  kiteb: '50,3 88,38 50,97 12,38',
};

/** Una gema: la foto del kit si está importada; si no, su forma y sus colores. */
export function GemView({ gem, size = 44, faceDown, image }: { gem: MGem; size?: number; faceDown?: boolean; image?: string | null }) {
  const gid = `g${gem.id}`;
  if (faceDown)
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" aria-label="Gema boca abajo">
        <circle cx="50" cy="50" r="44" fill="#3f3f46" stroke="#18181b" strokeWidth="5" />
        <text x="50" y="62" textAnchor="middle" fontSize="34" fill="#a1a1aa">?</text>
      </svg>
    );
  if (image) return <img src={image} alt={gemName(gem)} width={size} height={size} draggable={false} className="pointer-events-none object-contain select-none" style={{ width: size, height: size }} />;
  const [c1, c2] = gem.colors.map((c) => COLOR_HEX[c]);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-label={gemName(gem)}>
      <defs>
        {gem.shape === 'round' ? (
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            {['#e11d48', '#f59e0b', '#65a30d', '#5eead4', '#8b5cf6', '#f472b6'].map((c, i) => (
              <stop key={c} offset={i / 5} stopColor={c} />
            ))}
          </linearGradient>
        ) : (
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={c1} />
            <stop offset="0.5" stopColor={c1} />
            <stop offset="0.5" stopColor={c2 ?? c1} />
            <stop offset="1" stopColor={c2 ?? c1} />
          </linearGradient>
        )}
      </defs>
      {gem.shape === 'round' ? (
        <>
          <circle cx="50" cy="50" r="45" fill={`url(#${gid})`} stroke="#1f1235" strokeWidth="5" />
          <circle cx="50" cy="50" r="24" fill="none" stroke="#1f1235" strokeWidth="3" opacity="0.6" />
        </>
      ) : (
        <>
          <polygon points={POLY[gem.shape]} fill={`url(#${gid})`} stroke="#1f1235" strokeWidth="5" strokeLinejoin="round" />
          {gem.shape === 'kiteb' && <polygon points="50,18 76,40 50,82 24,40" fill="none" stroke="#1f1235" strokeWidth="3" opacity="0.7" />}
          {gem.shape === 'kite' && <polyline points="12,38 50,50 88,38" fill="none" stroke="#1f1235" strokeWidth="3" opacity="0.7" />}
          {gem.shape === 'diamond' && <polyline points="5,38 95,38" fill="none" stroke="#1f1235" strokeWidth="3" opacity="0.7" />}
          <circle cx="36" cy="32" r="5" fill="#fff" opacity="0.7" />
        </>
      )}
    </svg>
  );
}

/** Una carta de reto: la foto del kit si está; si no, lo que pide. */
export function RetoCard({ id, scale = 1, faceDown, className }: { id: number; scale?: number; faceDown?: boolean; className?: string }) {
  const c = cardById(id);
  if (faceDown)
    return (
      <KitCard gameId={GAME} slot="back" scale={scale} className={cn('bg-gradient-to-br from-violet-900 to-fuchsia-900', className)}>
        <div className="flex h-full items-center justify-center text-2xl">💎</div>
      </KitCard>
    );
  return (
    <KitCard gameId={GAME} slot={`reto-${id}`} label={`Reto ${id}`} scale={scale} className={cn('bg-[#2b2452]', className)}>
      <div className="flex h-full flex-col p-1 text-white" style={{ fontSize: Math.max(8, 9 * scale) }}>
        <span className="font-mono font-black">{c.points}</span>
        <span className="mt-auto text-center font-bold leading-tight">{c.text}</span>
        <span className="mt-auto text-center opacity-60">{KIND_NAME[c.kind]}</span>
      </div>
    </KitCard>
  );
}

const fmt = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Reparto de las gemas en la mesa (el mismo para todos en la ronda). */
function tableLayout(round: number) {
  let x = round * 7919 + 17;
  const rnd = () => ((x = (x * 9301 + 49297) % 233280), x / 233280);
  const ids = GEMS.map((g) => g.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

/** Turno de un jugador en la mesa digital. */
export function DigitalTurn({
  game,
  d,
  pid,
  name,
  soundOn,
  onChange,
  onDone,
}: {
  game: MState;
  d: DState;
  pid: string;
  name: string;
  soundOn: boolean;
  onChange: (d: DState) => void;
  onDone: (d: DState) => void;
}) {
  const kit = useKit(GAME);
  const ev = currentEvent(game);
  const curse = curseById(game.curses[pid]);
  const doubleCurse = curse?.id === 'doble';
  const [stage, setStage] = useState<'intro' | 'memo' | 'count' | 'play' | 'done'>('intro');
  const [count, setCount] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [revealed, setRevealed] = useState<number | null>(null);
  const [endMsg, setEndMsg] = useState<string | null>(null);
  const startRef = useRef(0);
  const dRef = useRef(d);
  dRef.current = d;
  const run = d.runs[pid];
  const layout = useMemo(() => tableLayout(game.round), [game.round]);
  // La ronda acaba cuando alguien ya ha cogido la joya (en su turno): a partir de ese segundo no se sigue.
  const joyaAt = useMemo(() => {
    const times = d.played.filter((p) => p !== pid).map((p) => d.runs[p]?.doneAt).filter((t): t is number => typeof t === 'number');
    return times.length ? Math.min(...times) : null;
  }, [d.played, d.runs, pid]);

  // Si se recarga a mitad de turno, el turno vuelve a empezar (el tiempo no se puede recuperar).
  useEffect(() => {
    if (run && run.picks.length && !d.played.includes(pid)) onChange({ ...d, runs: { ...d.runs, [pid]: { ...run, picks: [], doneAt: null, repeat: null } } });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (stage !== 'play') return;
    const t = window.setInterval(() => {
      const el = performance.now() - startRef.current;
      setNow(el);
      if (joyaAt !== null && el >= joyaAt) {
        window.clearInterval(t);
        setEndMsg('¡Ya han cogido la joya morada! La ronda acaba en este segundo.');
        setStage('done');
      }
    }, 150);
    return () => window.clearInterval(t);
  }, [stage, joyaAt]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!run) return null;
  const slot = nextSlot(run, doubleCurse);
  const hideCards = ev?.id === 'eran';
  const faceDownGems = ev?.id === 'luz';

  function go() {
    ['3', '2', '1', '¡A por las gemas!'].forEach((t, i) =>
      window.setTimeout(() => {
        setCount(t);
        haptic(20);
        if (soundOn) playDiceShake(i === 3 ? 500 : 120);
        if (i === 3) {
          startRef.current = performance.now();
          setNow(0);
          setStage('play');
          window.setTimeout(() => setCount(null), 700);
        }
      }, i * 800),
    );
    setStage('count');
  }

  function take(gem: number) {
    if (stage !== 'play') return;
    const t = Math.round(performance.now() - startRef.current);
    if (faceDownGems && revealed !== gem) {
      setRevealed(gem);
      return;
    }
    setRevealed(null);
    const next = pick(d, pid, gem, t, doubleCurse);
    if (next === d) return;
    haptic(10);
    if (soundOn) playCardDraw();
    if (next.runs[pid].doneAt !== null) {
      onChange(next);
      setEndMsg(`¡Has completado todos tus retos en ${fmt(next.runs[pid].doneAt!)}!`);
      setStage('done');
    } else onChange(next);
  }

  const rules = (
    <div className="space-y-2">
      {ev && (
        <p className="rounded-xl border border-cyan-400/30 bg-cyan-500/10 p-2 text-xs text-cyan-100">
          <b>Evento · {ev.name}:</b> {ev.text}
        </p>
      )}
      {curse && (
        <p className="rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/10 p-2 text-xs text-fuchsia-100">
          <b>Estás maldito · {curse.name}:</b> {curse.text}
        </p>
      )}
    </div>
  );

  if (stage === 'intro' || stage === 'memo' || stage === 'count')
    return (
      <div className="card space-y-4 p-4 text-center">
        <p className="text-xl font-extrabold text-zinc-50">Turno de {name}</p>
        <p className="text-sm text-zinc-300">
          Pásale el móvil. Tienes <b>{run.cards.length} retos</b> boca abajo: al empezar se descubre el primero; cada gema que pongas descubre el siguiente.
          {d.played.length > 0 && ' Las gemas que otros cogieron antes irán desapareciendo de la mesa en el segundo en que las cogieron.'}
        </p>
        {rules}
        {hideCards && stage !== 'count' && (
          <div className="space-y-2">
            {stage === 'memo' ? (
              <>
                <div className="flex flex-wrap justify-center gap-2">
                  {run.cards.map((c) => (
                    <RetoCard key={c} id={c} scale={1.6} />
                  ))}
                </div>
                <Button variant="secondary" onClick={() => setStage('intro')}>
                  Ya las he memorizado (se vuelven a poner boca abajo)
                </Button>
              </>
            ) : (
              <Button variant="secondary" onClick={() => setStage('memo')}>
                <Eye className="size-4" /> Mirar mis cartas para memorizarlas
              </Button>
            )}
          </div>
        )}
        {stage !== 'memo' && (
          <Button className="h-14 w-full text-lg" onClick={go} disabled={stage === 'count'}>
            <GemIcon className="size-5" /> 3, 2, 1… ¡a por las gemas!
          </Button>
        )}
        {count && (
          <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/70">
            <span className="animate-pulse text-center text-6xl font-black text-violet-200 drop-shadow-lg sm:text-8xl">{count}</span>
          </div>
        )}
      </div>
    );

  if (stage === 'done')
    return (
      <div className="card space-y-4 p-4 text-center">
        <p className="text-lg font-extrabold text-zinc-50">{endMsg}</p>
        <div className="flex flex-wrap justify-center gap-2">
          {run.cards.map((c, i) => {
            const p = run.picks.find((x) => x.slot === i);
            return (
              <div key={c} className="flex flex-col items-center gap-1">
                <RetoCard id={c} scale={1.1} />
                {p ? <GemView gem={gemById(p.gem)} size={34} image={kit.cards.faces[`gem-${p.gem}`]?.image} /> : <span className="text-[11px] text-zinc-500">sin gema</span>}
              </div>
            );
          })}
        </div>
        <Button className="w-full" onClick={() => onDone(endTurn(dRef.current, pid))}>
          Siguiente
        </Button>
      </div>
    );

  const curCard = slot === null ? null : slot === -1 ? run.repeat ?? null : run.cards[slot];
  const t = now;
  return (
    <div className="space-y-3">
      <div className="card flex flex-wrap items-center gap-3 p-3">
        <Timer className="size-6 text-violet-300" />
        <span className="font-mono text-3xl font-black text-violet-200 tabular-nums">{fmt(t)}</span>
        <span className="text-sm text-zinc-300">{name} · solo una mano</span>
        <div className="ml-auto flex flex-wrap gap-1">
          {run.cards.map((c, i) => {
            const p = run.picks.find((x) => x.slot === i);
            return (
              <div key={c} className="relative">
                <RetoCard id={c} scale={0.7} faceDown={hideCards || (!p && i !== slot)} />
                {p && (
                  <span className="absolute inset-x-0 bottom-0 flex justify-center">
                    <GemView gem={gemById(p.gem)} size={22} image={kit.cards.faces[`gem-${p.gem}`]?.image} />
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {(ev || curse) && rules}
      <div className="grid gap-3 lg:grid-cols-[auto_1fr]">
        <div className="card flex flex-col items-center gap-2 p-3">
          {slot === -1 && !run.repeat ? (
            <>
              <p className="text-sm font-bold text-fuchsia-100">Vista doble: elige el reto que más puntos da para completarlo otra vez</p>
              <div className="flex flex-wrap justify-center gap-2">
                {bestCards(run).map((c) => (
                  <button key={c} type="button" onClick={() => onChange(chooseRepeat(d, pid, c))} className="rounded-lg ring-fuchsia-400 hover:ring-2">
                    <RetoCard id={c} scale={1.3} />
                  </button>
                ))}
              </div>
            </>
          ) : curCard ? (
            <>
              <p className="text-xs font-bold tracking-wider text-violet-300 uppercase">{slot === -1 ? 'Vista doble · repite' : `Reto ${slot! + 1} de ${run.cards.length}`}</p>
              <RetoCard id={curCard} scale={2.6} faceDown={hideCards} />
              {hideCards && <p className="max-w-[12rem] text-center text-[11px] text-cyan-200">¿Qué gemas eran? Recuerda la carta que va en este lugar.</p>}
            </>
          ) : null}
        </div>
        <div className="card p-2">
          <div className="grid grid-cols-7 gap-1 sm:grid-cols-10 lg:grid-cols-11">
            {layout.map((id) => {
              const gem = gemById(id);
              const here = gemAvailable(d, pid, id, t);
              return (
                <button
                  key={id}
                  type="button"
                  disabled={!here || (slot === -1 && !run.repeat)}
                  onClick={() => take(id)}
                  aria-label={here ? (faceDownGems && revealed !== id ? 'Gema boca abajo' : gemName(gem)) : 'Hueco vacío'}
                  className={cn('flex aspect-square items-center justify-center rounded-lg transition', here ? 'hover:bg-white/10 active:scale-95' : 'opacity-0', revealed === id && 'ring-2 ring-amber-300')}
                >
                  {here && <GemView gem={gem} size={40} faceDown={faceDownGems && revealed !== id} image={kit.cards.faces[`gem-${id}`]?.image} />}
                </button>
              );
            })}
          </div>
          {faceDownGems && <p className="mt-1 text-center text-[11px] text-cyan-200">Toca una gema para darle la vuelta; vuelve a tocarla para cogerla. Si no es, se queda boca abajo.</p>}
        </div>
      </div>
    </div>
  );
}

/** Comprobación de la mesa digital: desde quien cogió la joya, en el sentido de las agujas del reloj. */
export function DigitalCheck({
  game,
  d,
  names,
  onFinish,
}: {
  game: MState;
  d: DState;
  names: Record<string, string>;
  onFinish: (verdicts: Record<string, Record<number, boolean>>) => void;
}) {
  const kit = useKit(GAME);
  const g = game.grabber!;
  const endAt = d.runs[g]?.doneAt ?? null;
  const [verdicts, setVerdicts] = useState<Record<string, Record<number, boolean>>>({});
  const order = checkOrder(game);
  const pending = order.flatMap((p) => slotResults(d, p, endAt).filter((r) => r.status === 'done' && r.auto === null && verdicts[p]?.[r.slot] === undefined));
  const set = (p: string, slot: number, v: boolean) => setVerdicts((x) => ({ ...x, [p]: { ...(x[p] ?? {}), [slot]: v } }));
  return (
    <div className="card space-y-4 p-4">
      <p className="text-sm text-zinc-200">
        <b>{names[g]}</b> ha cogido la joya morada en {fmt(endAt ?? 0)}. Comprobad los retos empezando por {names[g]} y en el sentido de las agujas del reloj. Las
        cartas de número de lados las comprueba la app (también la regla de la gema redonda); el resto, decididlo entre todos mirando la carta y la gema.
      </p>
      {order.map((p) => (
        <div key={p} className={cn('space-y-2 rounded-xl border p-3', p === g ? 'border-violet-400/60 bg-violet-500/10' : 'border-line bg-white/5')}>
          <p className="text-sm font-bold text-zinc-100">
            {names[p]} {p === g && '💜'}
          </p>
          <div className="flex flex-wrap gap-3">
            {slotResults(d, p, endAt).map((r) => {
              const v = r.auto ?? verdicts[p]?.[r.slot];
              return (
                <div key={r.slot} className="flex w-32 flex-col items-center gap-1 rounded-lg bg-black/20 p-2 text-center">
                  <RetoCard id={r.card} scale={1.3} />
                  {r.gem !== null && <GemView gem={gemById(r.gem)} size={44} image={kit.cards.faces[`gem-${r.gem}`]?.image} />}
                  {r.gem !== null && <span className="text-[10px] text-zinc-400">{gemName(gemById(r.gem))}</span>}
                  {r.status === 'empty' && <span className="text-[11px] text-amber-200">Sin completar · al botín</span>}
                  {r.status === 'late' && <span className="text-[11px] text-amber-200">La completó después de la joya · al botín</span>}
                  {r.status === 'stolen' && <span className="text-[11px] text-amber-200">Otro cogió esa gema antes · al botín</span>}
                  {r.status === 'done' && r.auto !== null && (
                    <span className={cn('text-[11px] font-bold', r.auto ? 'text-emerald-300' : 'text-rose-300')}>
                      {r.auto ? '✓ Correcto' : '✗ Fallido'} · {r.reason}
                    </span>
                  )}
                  {r.status === 'done' && r.auto === null && (
                    <div className="flex gap-1">
                      <button type="button" onClick={() => set(p, r.slot, true)} className={cn('rounded-md border px-2 py-1 text-xs', v === true ? 'border-emerald-400 bg-emerald-500/30 text-emerald-100' : 'border-line text-zinc-300')} aria-label="Correcto">
                        <Check className="size-3.5" />
                      </button>
                      <button type="button" onClick={() => set(p, r.slot, false)} className={cn('rounded-md border px-2 py-1 text-xs', v === false ? 'border-rose-400 bg-rose-500/30 text-rose-100' : 'border-line text-zinc-300')} aria-label="Fallido">
                        <X className="size-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <p className="text-xs text-zinc-400">
        Botín bajo la joya: {d.botin.length} {d.botin.length === 1 ? 'carta' : 'cartas'}. Si {names[g]} no ha fallado ninguno, se lo lleva; si no había botín, roba 2
        cartas de reto de premio.
      </p>
      <Button className="w-full" disabled={pending.length > 0} onClick={() => onFinish(verdicts)}>
        {pending.length ? `Faltan ${pending.length} retos por comprobar` : game.round >= game.rounds ? 'Terminar la partida' : 'Cerrar la ronda'}
      </Button>
    </div>
  );
}
