import { ArrowLeft, Check, Download, ImagePlus, Layers, Loader2, Lock, RotateCcw, RotateCcwSquare, RotateCwSquare, Trash2, Upload, Wand2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { ARCADE_GAMES, type ArcadeGameId } from '../../lib/arcadeStore';
import { useViewOnlyMode } from '../../lib/editLock';
import { dataUrlKb, imageRatio, prepareImage, rotateImage } from '../../lib/kit/image';
import {
  CARD_PRESETS,
  cardSlots,
  deckProblems,
  deckSize,
  FIXED_DECKS,
  defaultKit,
  diceSlots,
  isCardGame,
  isDiceGame,
  tokenSlots,
  seatSlots,
  boardPieceSlots,
  BOARD_TABLE_GAMES,
  type ArtFit,
  type GameKit,
  type PieceArt,
  type PieceSlot,
  type TokenShape,
} from '../../lib/kit/model';
import { kitFromFile, kitToFile, resetKit, saveKit, useKit } from '../../lib/kit/store';
import { alpha, cn } from '../../lib/utils';
import { Button } from '../ui/Button';
import { useConfirm } from '../ui/Confirm';
import { Segmented } from '../ui/Segmented';
import { ArtImage, KitCard, TokenView, tokenPx } from './Pieces';
import { filesFromDrop, useImageDrag } from './useImageDrag';

type Tab = 'cartas' | 'dados' | 'fichas' | 'tapete';

/** Clave de cada pieza en el editor: «back», «card:num-3», «die:pip-1», «token:0», «table». */
type DropKey = string;

const FIT_OPTIONS: { value: ArtFit; label: string }[] = [
  { value: 'cover', label: 'Recortar' },
  { value: 'contain', label: 'Encajar' },
  { value: 'fill', label: 'Estirar' },
];

function readArt(kit: GameKit, key: DropKey): PieceArt {
  if (key === 'back') return kit.cards.back;
  if (key === 'table') return kit.table.art;
  const [kind, k] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
  if (kind === 'card') return kit.cards.faces[k] ?? {};
  if (kind === 'die') return kit.dice.faces[k] ?? {};
  if (kind === 'token') return kit.tokens.seats[k] ?? {};
  return {};
}

function writeArt(kit: GameKit, key: DropKey, art: PieceArt | null) {
  const clean = art && Object.keys(art).length ? art : null;
  if (key === 'back') kit.cards.back = clean ?? {};
  else if (key === 'table') kit.table.art = clean ?? {};
  else {
    const i = key.indexOf(':');
    const kind = key.slice(0, i);
    const k = key.slice(i + 1);
    const map = kind === 'card' ? kit.cards.faces : kind === 'die' ? kit.dice.faces : kit.tokens.seats;
    if (clean) map[k] = clean;
    else delete map[k];
  }
}

/** Editor de piezas de un juego del Salón: cartas, dados, fichas y tapete. */
export function KitEditor({ gameId, onClose }: { gameId: ArcadeGameId; onClose: () => void }) {
  const meta = ARCADE_GAMES.find((g) => g.id === gameId)!;
  const saved = useKit(gameId);
  const [kit, setKit] = useState<GameKit>(() => structuredClone(saved));
  const [viewOnly] = useViewOnlyMode();
  const [tab, setTab] = useState<Tab>(isCardGame(gameId) ? 'cartas' : isDiceGame(gameId) ? 'dados' : 'fichas');
  const [sel, setSel] = useState<DropKey | null>(null);
  const [saving, setSaving] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const importRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const confirm = useConfirm();

  // Guardado automático (medio segundo después del último cambio).
  function commit(next: GameKit) {
    setKit(next);
    if (viewOnly) return;
    setSaving('saving');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      saveKit(gameId, next).then(
        () => setSaving('saved'),
        (e) => {
          setSaving('idle');
          toast.error((e as Error).message);
        },
      );
    }, 450);
  }
  const update = (fn: (k: GameKit) => void) => {
    if (viewOnly) {
      toast.error('Modo Visualización activo: desactívalo en Ajustes para editar.');
      return;
    }
    const next = structuredClone(kit);
    fn(next);
    commit(next);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const assign = (key: DropKey, src: string) =>
    update((k) => {
      const prev = readArt(k, key);
      writeArt(k, key, { ...prev, image: src, x: 50, y: 50, zoom: 1, fit: prev.fit ?? defaultFit(key) });
      if (!k.library.includes(src)) k.library = [src, ...k.library].slice(0, 120);
    });
  const drag = useImageDrag((key, src) => {
    assign(key, src);
    setSel(key);
  });

  async function addFiles(files: File[], target?: DropKey) {
    if (!files.length) return;
    if (viewOnly) return void toast.error('Modo Visualización activo: desactívalo en Ajustes para editar.');
    setBusy(true);
    try {
      const imgs: string[] = [];
      for (const f of files.slice(0, 60)) imgs.push(await prepareImage(f));
      update((k) => {
        k.library = [...imgs.filter((i) => !k.library.includes(i)), ...k.library].slice(0, 120);
        if (target) {
          const prev = readArt(k, target);
          writeArt(k, target, { ...prev, image: imgs[0], x: 50, y: 50, zoom: 1, fit: prev.fit ?? defaultFit(target) });
        }
      });
      if (target) setSel(target);
      toast.success(target ? 'Imagen puesta en la pieza' : `${imgs.length} imagen${imgs.length === 1 ? '' : 'es'} en tu biblioteca`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function clickSlot(key: DropKey) {
    if (drag.picked) {
      assign(key, drag.picked);
      drag.setPicked(null);
    }
    setSel(key);
  }

  const slotProps = (key: DropKey) => ({
    'data-drop-key': key,
    onClick: () => clickSlot(key),
    onDragOver: (e: React.DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
    },
    onDrop: (e: React.DragEvent) => {
      const f = filesFromDrop(e);
      if (!f.length) return;
      e.preventDefault();
      void addFiles(f, key);
    },
  });

  const slotClass = (key: DropKey) =>
    cn(
      'relative flex flex-col items-center gap-1 rounded-2xl p-1.5 transition-colors outline-none',
      sel === key ? 'bg-violet-500/20 ring-2 ring-violet-400' : 'hover:bg-white/5',
      drag.over === key && 'bg-emerald-500/20 ring-2 ring-emerald-400',
      drag.picked && 'cursor-copy',
    );

  // Rellenar un grupo con las imágenes de la biblioteca, en orden.
  function fillGroup(keys: DropKey[]) {
    if (!kit.library.length) return;
    update((k) => {
      keys.forEach((key, i) => {
        const src = k.library[i % k.library.length];
        writeArt(k, key, { ...readArt(k, key), image: src, x: 50, y: 50, zoom: 1, fit: readArt(k, key).fit ?? defaultFit(key) });
      });
    });
    toast.success(`${keys.length} piezas rellenadas con tu biblioteca`);
  }

  async function onImport(file?: File) {
    if (!file) return;
    try {
      const next = kitFromFile(await file.text(), gameId);
      commit(next);
      toast.success('Kit importado');
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      if (importRef.current) importRef.current.value = '';
    }
  }

  function onExport() {
    const blob = new Blob([kitToFile(gameId, kit)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `game-home-kit-${gameId}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  async function onReset() {
    const ok = await confirm({
      title: `¿Restablecer las piezas de ${meta.title}?`,
      description: 'Vuelven las cartas, dados, fichas y tapete originales. Tu biblioteca de imágenes también se vacía.',
      confirmLabel: 'Restablecer',
      danger: true,
    });
    if (!ok) return;
    try {
      const d = await resetKit(gameId);
      setKit(structuredClone(d));
      setSel(null);
      toast('Piezas restablecidas');
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const tabs = useMemo(
    () =>
      [
        isCardGame(gameId) && { value: 'cartas' as Tab, label: 'Cartas' },
        isDiceGame(gameId) && { value: 'dados' as Tab, label: 'Dados' },
        { value: 'fichas' as Tab, label: 'Fichas' },
        { value: 'tapete' as Tab, label: 'Tapete' },
      ].filter(Boolean) as { value: Tab; label: string }[],
    [gameId],
  );

  const totalKb = useMemo(() => kit.library.reduce((n, s) => n + dataUrlKb(s), 0), [kit.library]);

  return (
    <div className="space-y-4 pb-24" aria-label={`Editor de piezas de ${meta.title}`}>
      {drag.ghostEl}
      {/* Cabecera: en el móvil, acciones arriba y el título entero debajo; en tablet y web, todo en una fila. */}
      <header className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-1 sm:flex sm:flex-wrap">
        <Button variant="ghost" size="sm" onClick={onClose} aria-label="Volver al Salón" className="col-start-1 row-start-1">
          <ArrowLeft className="size-4" /> <span className="max-sm:sr-only">Salón</span>
        </Button>
        <div className="col-span-3 row-start-2 min-w-0 sm:order-none sm:flex-1">
          <p className="text-[10px] font-bold tracking-[0.2em] uppercase sm:text-[11px]" style={{ color: meta.color }}>
            Piezas del juego
          </p>
          <h1 className="text-xl leading-tight font-black break-words sm:truncate sm:text-2xl">{meta.title}</h1>
        </div>
        <span className="col-start-2 row-start-1 flex items-center justify-end gap-1 text-xs text-zinc-400 sm:justify-start" aria-live="polite">
          {viewOnly ? (
            <>
              <Lock className="size-3.5" /> Solo lectura
            </>
          ) : saving === 'saving' ? (
            <>
              <Loader2 className="size-3.5 animate-spin" /> <span className="max-sm:sr-only">Guardando…</span>
            </>
          ) : saving === 'saved' ? (
            <>
              <Check className="size-3.5 text-emerald-400" /> <span className="max-sm:sr-only">Guardado</span>
            </>
          ) : null}
        </span>
        <div className="col-start-3 row-start-1 flex items-center gap-1.5 sm:gap-2">
          <Button variant="secondary" size="sm" onClick={onExport} aria-label="Exportar kit" title="Exportar">
            <Download className="size-4" /> <span className="max-sm:sr-only">Exportar</span>
          </Button>
          {!viewOnly && (
            <>
              <Button variant="secondary" size="sm" onClick={() => importRef.current?.click()} aria-label="Importar kit" title="Importar">
                <Upload className="size-4" /> <span className="max-sm:sr-only">Importar</span>
              </Button>
              <Button variant="danger" size="sm" onClick={onReset} aria-label="Restablecer piezas" title="Restablecer">
                <RotateCcw className="size-4" />
              </Button>
            </>
          )}
        </div>
        <input ref={importRef} type="file" accept="application/json,.json" className="hidden" aria-label="Archivo de kit" onChange={(e) => void onImport(e.target.files?.[0])} />
      </header>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_280px] lg:grid-cols-[260px_minmax(0,1fr)_320px]">
        {/* Biblioteca */}
        <section
          aria-label="Biblioteca de imágenes"
          className="card space-y-2 p-3 md:col-span-2 lg:sticky lg:top-4 lg:col-span-1 lg:max-h-[calc(100dvh-2rem)] lg:self-start lg:overflow-y-auto"
          onDragOver={(e) => e.dataTransfer?.types.includes('Files') && e.preventDefault()}
          onDrop={(e) => {
            const f = filesFromDrop(e);
            if (!f.length) return;
            e.preventDefault();
            void addFiles(f);
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold">Tus imágenes</h2>
            <span className="font-mono text-[10px] text-zinc-500">
              {kit.library.length} · {totalKb > 1024 ? `${(totalKb / 1024).toFixed(1)} MB` : `${totalKb} KB`}
            </span>
          </div>
          {!viewOnly && (
            <button
              type="button"
              onClick={() => uploadRef.current?.click()}
              disabled={busy}
              className="flex w-full flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-line-strong px-3 py-3 text-xs text-zinc-300 hover:border-violet-400 hover:bg-violet-500/10"
            >
              {busy ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
              Subir imágenes
              <span className="text-[10px] text-zinc-500">o suéltalas aquí desde el ordenador</span>
            </button>
          )}
          <input ref={uploadRef} type="file" accept="image/*" multiple className="hidden" aria-label="Subir imágenes" onChange={(e) => {
            void addFiles(Array.from(e.target.files ?? []));
            e.target.value = '';
          }} />
          <p className="text-[11px] leading-snug text-zinc-500">
            Arrastra una imagen a una pieza. O tócala y luego toca la pieza.
          </p>
          <div className="flex gap-2 overflow-x-auto pb-1 lg:grid lg:grid-cols-3 lg:overflow-visible">
            {kit.library.map((src, i) => (
              <div key={i} className="relative shrink-0">
                <img
                  src={src}
                  alt={`Imagen ${i + 1} de la biblioteca`}
                  draggable={false}
                  {...drag.sourceProps(src)}
                  className={cn(
                    'size-16 cursor-grab rounded-xl bg-black/40 object-contain ring-1 ring-white/10 select-none active:cursor-grabbing lg:size-full lg:aspect-square',
                    drag.picked === src && 'ring-3 ring-violet-400',
                  )}
                />
                {!viewOnly && (
                  <button
                    type="button"
                    aria-label={`Quitar imagen ${i + 1} de la biblioteca`}
                    onClick={() => update((k) => (k.library = k.library.filter((s) => s !== src)))}
                    className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-black/80 text-white"
                  >
                    <X className="size-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
          {drag.picked && (
            <p className="rounded-xl bg-violet-500/15 px-2 py-1.5 text-[11px] text-violet-200">
              Imagen elegida: toca una pieza para ponérsela.{' '}
              <button type="button" className="underline" onClick={() => drag.setPicked(null)}>
                Cancelar
              </button>
            </p>
          )}
        </section>

        {/* Piezas */}
        <section className="min-w-0 space-y-4">
          {tabs.length > 1 && <Segmented value={tab} onChange={(t) => setTab(t)} options={tabs} />}

          {tab === 'cartas' && isCardGame(gameId) && (
            <CardsTab
              gameId={gameId}
              kit={kit}
              update={update}
              slotProps={slotProps}
              slotClass={slotClass}
              onFillGroup={fillGroup}
              readOnly={viewOnly}
            />
          )}
          {tab === 'dados' && isDiceGame(gameId) && (
            <DiceTab gameId={gameId} kit={kit} update={update} slotProps={slotProps} slotClass={slotClass} onFillGroup={fillGroup} readOnly={viewOnly} />
          )}
          {tab === 'fichas' && <TokensTab gameId={gameId} kit={kit} update={update} slotProps={slotProps} slotClass={slotClass} onFillGroup={fillGroup} readOnly={viewOnly} />}
          {tab === 'tapete' && <TableTab gameId={gameId} kit={kit} update={update} slotProps={slotProps} slotClass={slotClass} readOnly={viewOnly} />}
        </section>

        {/* Inspector */}
        <section
          aria-label="Pieza seleccionada"
          className={cn(
            'card space-y-3 p-3 md:sticky md:top-4 md:block md:max-h-[calc(100dvh-2rem)] md:self-start md:overflow-y-auto',
            sel
              ? 'max-md:fixed max-md:inset-x-2 max-md:bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] max-md:z-40 max-md:max-h-[62dvh] max-md:overflow-y-auto max-md:shadow-2xl max-md:ring-1 max-md:ring-violet-400/40'
              : 'max-md:hidden',
          )}
        >
          {sel && (
            <div className="flex justify-end md:hidden">
              <Button variant="ghost" size="sm" onClick={() => setSel(null)} aria-label="Cerrar el panel de la pieza">
                <X className="size-4" /> Cerrar
              </Button>
            </div>
          )}
          {sel ? (
            <Inspector
              gameId={gameId}
              kit={kit}
              selKey={sel}
              update={update}
              onUpload={(f) => void addFiles([f], sel)}
              readOnly={viewOnly}
            />
          ) : (
            <p className="py-6 text-center text-sm text-zinc-500">Toca una pieza para ajustar su imagen, su encuadre y su color.</p>
          )}
        </section>
      </div>
    </div>
  );
}

/** Encuadre inicial: la imagen se ve entera (salvo el tapete, que cubre la mesa). */
const defaultFit = (key: DropKey): ArtFit => (key === 'table' ? 'cover' : 'contain');

type SlotProps = (key: DropKey) => Record<string, unknown>;
type SlotClass = (key: DropKey) => string;
type Update = (fn: (k: GameKit) => void) => void;

function Group({ title, children, onFill, fillable }: { title: string; children: ReactNode; onFill?: () => void; fillable?: boolean }) {
  return (
    <section className="card p-3" aria-label={title}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold">{title}</h3>
        {onFill && fillable && (
          <button type="button" onClick={onFill} className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-violet-300 hover:bg-violet-500/10">
            <Wand2 className="size-3.5" /> Rellenar con mis imágenes
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function Num({ label, value, onChange, min, max, step = 1, suffix }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; suffix?: string }) {
  return (
    <label className="flex items-center gap-2 text-xs text-zinc-300">
      <span className="w-20 shrink-0 sm:w-24">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="min-w-0 flex-1 accent-violet-500" aria-label={label} />
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => e.target.value !== '' && onChange(Math.min(max, Math.max(min, Number(e.target.value))))}
        className="field h-8 w-16 shrink-0 px-2 text-right font-mono text-xs"
        aria-label={`${label} (número)`}
      />
      {suffix && <span className="w-5 shrink-0 text-zinc-500">{suffix}</span>}
    </label>
  );
}

function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center gap-2 text-xs text-zinc-300">
      <span className="w-24 shrink-0">{label}</span>
      <input type="color" value={value.slice(0, 7)} onChange={(e) => onChange(e.target.value)} className="h-8 w-12 cursor-pointer rounded-lg border border-line bg-transparent" aria-label={label} />
      <span className="font-mono text-[11px] text-zinc-500">{value.slice(0, 7)}</span>
    </label>
  );
}

/** Diseño original de una carta (sin imagen). */
function DefaultFace({ slot }: { slot: Pick<PieceSlot, 'badge' | 'defaultColor'> }) {
  return (
    <span
      className="flex h-full w-full items-center justify-center font-mono font-black text-white"
      style={{ background: `linear-gradient(155deg, ${slot.defaultColor}, color-mix(in srgb, ${slot.defaultColor} 55%, #090a10))`, fontSize: 18 }}
    >
      {slot.badge}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Cartas
// ---------------------------------------------------------------------------

function CardsTab({
  gameId,
  kit,
  update,
  slotProps,
  slotClass,
  onFillGroup,
  readOnly,
}: {
  gameId: ArcadeGameId;
  kit: GameKit;
  update: Update;
  slotProps: SlotProps;
  slotClass: SlotClass;
  onFillGroup: (keys: DropKey[]) => void;
  readOnly: boolean;
}) {
  const slots = cardSlots(gameId);
  const groups = useMemo(() => {
    const m = new Map<string, PieceSlot[]>();
    for (const s of slots) m.set(s.group, [...(m.get(s.group) ?? []), s]);
    return [...m.entries()];
  }, [slots]);
  const shape = kit.cards.shape;
  const thumbScale = 96 / shape.height;
  const problem = deckProblems(gameId, kit);

  return (
    <div className="space-y-4">
      <CardShapePanel kit={kit} update={update} readOnly={readOnly} />

      <p className={cn('rounded-xl px-3 py-2 text-xs', problem ? 'bg-amber-500/15 text-amber-200' : 'bg-surface text-zinc-400')}>
        <Layers className="mr-1 inline size-3.5" /> Mazo: <b className="font-mono">{deckSize(gameId, kit)}</b> cartas. {FIXED_DECKS[gameId] ? 'Composición del reglamento: aquí solo cambias el aspecto de cada carta.' : problem ?? 'Cambia cuántas copias hay de cada carta en la pieza seleccionada.'}
      </p>

      <Group title="Reverso">
        <button type="button" {...slotProps('back')} className={slotClass('back')} aria-label="Reverso de las cartas">
          <KitCard gameId={gameId} kitOverride={kit} slot="back" scale={thumbScale} label="Reverso">
            <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-violet-600 to-indigo-900 text-lg font-black text-white">?</span>
          </KitCard>
          <span className="text-[10px] text-zinc-400">Reverso</span>
        </button>
      </Group>

      {groups.map(([group, list]) => (
        <Group key={group} title={group} fillable={kit.library.length > 0 && !readOnly} onFill={() => onFillGroup(list.map((s) => `card:${s.key}`))}>
          <div className="flex flex-wrap gap-1.5">
            {list.map((s) => {
              const key = `card:${s.key}`;
              const count = FIXED_DECKS[gameId]?.[s.key] ?? kit.cards.counts[s.key];
              return (
                <button type="button" key={s.key} {...slotProps(key)} className={slotClass(key)} aria-label={s.label}>
                  <KitCard gameId={gameId} kitOverride={kit} slot={s.key} scale={thumbScale} label={s.badge}>
                    <DefaultFace slot={s} />
                  </KitCard>
                  <span className="max-w-20 truncate text-[10px] text-zinc-400">
                    {s.badge}
                    {count !== undefined && <span className="ml-1 font-mono text-zinc-500">×{count}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </Group>
      ))}
    </div>
  );
}

/** Tamaño y forma de las cartas: arrastrar la esquina, números o formatos típicos. */
function CardShapePanel({ kit, update, readOnly }: { kit: GameKit; update: Update; readOnly: boolean }) {
  const shape = kit.cards.shape;
  const [lock, setLock] = useState(true);
  const drag = useRef<{ x: number; y: number; w: number; h: number; s: number } | null>(null);
  /** Ajusta a los límites sin deformar la carta (para «mantener proporción» y los formatos). */
  const setSizeKeep = (w: number, h: number) => {
    const f = Math.min(1, 240 / w, 320 / h);
    const g = Math.max(1, 30 / (w * f), 30 / (h * f));
    setSize(Math.min(240, w * f * g), Math.min(320, h * f * g));
  };
  const setSize = (w: number, h: number) =>
    update((k) => {
      k.cards.shape.width = Math.round(Math.min(240, Math.max(30, w)));
      k.cards.shape.height = Math.round(Math.min(320, Math.max(30, h)));
    });
  const ratio = shape.width / shape.height;
  const firstImage = kit.cards.back.image ?? Object.values(kit.cards.faces).find((a) => a?.image)?.image ?? null;
  /** Toma la proporción de la primera imagen de carta y deja todas las caras y el reverso enteros. */
  async function fitToImages() {
    if (!firstImage) return;
    try {
      const r = await imageRatio(firstImage);
      update((k) => {
        const w = k.cards.shape.width;
        const f = Math.min(1, 240 / w, 320 / (w / r));
        k.cards.shape.width = Math.round(Math.max(30, w * f));
        k.cards.shape.height = Math.round(Math.max(30, Math.min(320, (w / r) * f)));
        for (const a of Object.values(k.cards.faces)) if (a?.image) Object.assign(a, { fit: 'cover', x: 50, y: 50, zoom: 1 });
        if (k.cards.back.image) Object.assign(k.cards.back, { fit: 'cover', x: 50, y: 50, zoom: 1 });
      });
      toast.success('Las cartas ya tienen la forma de tus imágenes.');
    } catch {
      toast.error('No se pudo leer la imagen.');
    }
  }
  // La vista previa cabe siempre en su caja: si la carta es grande se dibuja a escala.
  const BOX = 200;
  const scale = Math.min(1, BOX / shape.height, BOX / shape.width);

  return (
    <section className="card @container p-3" aria-label="Tamaño de las cartas">
      <div className="grid gap-4 @xl:grid-cols-[220px_minmax(0,1fr)]">
      <div className="relative flex h-[232px] min-w-0 items-center justify-center rounded-2xl bg-black/30 p-4">
        {scale < 1 && <span className="absolute top-2 left-2 text-[10px] text-zinc-500">Vista al {Math.round(scale * 100)} %</span>}
        <div className="relative" style={{ width: shape.width * scale, height: shape.height * scale }}>
          <div
            className="absolute inset-0 overflow-hidden border-solid bg-gradient-to-br from-violet-500 to-indigo-800"
            style={{ borderRadius: shape.radius * scale, borderWidth: Math.max(shape.border ? 1 : 0, shape.border * scale), borderColor: shape.borderColor }}
          >
            {kit.cards.back.image && <ArtImage art={kit.cards.back} />}
          </div>
          {!readOnly && (
            <span
              role="slider"
              aria-label="Arrastra para cambiar el tamaño de la carta"
              aria-valuetext={`${shape.width} × ${shape.height}`}
              tabIndex={0}
              className="absolute -right-2.5 -bottom-2.5 size-6 cursor-nwse-resize rounded-full border-2 border-white bg-violet-500 shadow-lg"
              style={{ touchAction: 'none' }}
              onPointerDown={(e) => {
                (e.target as HTMLElement).setPointerCapture(e.pointerId);
                drag.current = { x: e.clientX, y: e.clientY, w: shape.width, h: shape.height, s: scale };
              }}
              onPointerMove={(e) => {
                const d = drag.current;
                if (!d) return;
                // El movimiento se mide en la vista (a escala) y se pasa a píxeles reales.
                const w = d.w + (e.clientX - d.x) / d.s;
                if (lock) setSizeKeep(w, w / ratio);
                else setSize(w, d.h + (e.clientY - d.y) / d.s);
              }}
              onPointerUp={() => (drag.current = null)}
              onKeyDown={(e) => {
                const step = e.shiftKey ? 10 : 2;
                const move = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? step : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -step : 0;
                if (!move) return;
                e.preventDefault();
                if (lock) setSizeKeep(shape.width + move, (shape.width + move) / ratio);
                else setSize(shape.width + move, shape.height);
              }}
            />
          )}
        </div>
      </div>
      <div className="min-w-0 space-y-2">
        <h3 className="text-sm font-bold">Tamaño y forma de las cartas</h3>
        <p className="text-[11px] text-zinc-500">Las imágenes se adaptan solas al tamaño. Arrastra la esquina de la carta o usa los números.</p>
        <Num label="Ancho" value={shape.width} min={30} max={240} suffix="px" onChange={(w) => (lock ? setSizeKeep(w, w / ratio) : setSize(w, shape.height))} />
        <Num label="Alto" value={shape.height} min={30} max={320} suffix="px" onChange={(h) => (lock ? setSizeKeep(h * ratio, h) : setSize(shape.width, h))} />
        <label className="flex items-center gap-2 text-xs text-zinc-300">
          <input type="checkbox" checked={lock} onChange={(e) => setLock(e.target.checked)} className="accent-violet-500" /> Mantener proporción
        </label>
        {!readOnly && firstImage && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-violet-500/10 p-2">
            <span className="flex-1 text-[11px] text-violet-100">¿Tus imágenes se ven cortadas? Pon las cartas con la forma de tus imágenes y que se vean enteras.</span>
            <Button size="sm" variant="secondary" onClick={() => void fitToImages()}>
              Ajustar a mis imágenes
            </Button>
          </div>
        )}
        <div className="flex flex-wrap gap-1.5">
          {CARD_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={readOnly}
              onClick={() => setSizeKeep(shape.width, (shape.width * p.ratio[1]) / p.ratio[0])}
              className="rounded-lg border border-line px-2 py-1 text-[11px] text-zinc-300 hover:bg-surface-2"
            >
              {p.label}
            </button>
          ))}
        </div>
        <Num label="Esquinas" value={shape.radius} min={0} max={60} suffix="px" onChange={(v) => update((k) => (k.cards.shape.radius = v))} />
        <Num label="Borde" value={shape.border} min={0} max={8} suffix="px" onChange={(v) => update((k) => (k.cards.shape.border = v))} />
        <ColorInput label="Color del borde" value={shape.borderColor} onChange={(v) => update((k) => (k.cards.shape.borderColor = v))} />
      </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Dados
// ---------------------------------------------------------------------------

function DiceTab({
  gameId,
  kit,
  update,
  slotProps,
  slotClass,
  onFillGroup,
  readOnly,
}: {
  gameId: ArcadeGameId;
  kit: GameKit;
  update: Update;
  slotProps: SlotProps;
  slotClass: SlotClass;
  onFillGroup: (keys: DropKey[]) => void;
  readOnly: boolean;
}) {
  const faces = diceSlots(gameId);
  return (
    <div className="space-y-4">
      <section className="card space-y-2 p-3" aria-label="Dados">
        <h3 className="text-sm font-bold">Dados</h3>
        <Num label="Tamaño" value={kit.dice.size} min={28} max={120} suffix="px" onChange={(v) => update((k) => (k.dice.size = v))} />
        <ColorInput label="Color del dado" value={kit.dice.body} onChange={(v) => update((k) => (k.dice.body = v))} />
        <ColorInput label="Color de puntos" value={kit.dice.pip} onChange={(v) => update((k) => (k.dice.pip = v))} />
      </section>
      <Group title={faces[0]?.group ?? 'Caras'} fillable={kit.library.length > 0 && !readOnly} onFill={() => onFillGroup(faces.map((f) => `die:${f.key}`))}>
        <div className="flex flex-wrap gap-2">
          {faces.map((f) => {
            const key = `die:${f.key}`;
            return (
              <button type="button" key={f.key} {...slotProps(key)} className={slotClass(key)} aria-label={f.label}>
                <DieFacePreview kit={kit} slot={f} px={64} />
                <span className="text-[10px] text-zinc-400">{f.label}</span>
              </button>
            );
          })}
        </div>
      </Group>
    </div>
  );
}

export function DieFacePreview({ kit, slot, px }: { kit: GameKit; slot: PieceSlot; px: number }) {
  const art = kit.dice.faces[slot.key] ?? {};
  return (
    <span
      className="relative flex items-center justify-center overflow-hidden rounded-xl border border-black/20 font-black shadow-md"
      style={{ width: px, height: px, background: art.color ?? kit.dice.body, color: kit.dice.pip, fontSize: px * 0.4 }}
    >
      {art.image ? <ArtImage art={art} /> : slot.badge}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Fichas
// ---------------------------------------------------------------------------

function TokensTab({
  gameId,
  kit,
  update,
  slotProps,
  slotClass,
  onFillGroup,
  readOnly,
}: {
  gameId: ArcadeGameId;
  kit: GameKit;
  update: Update;
  slotProps: SlotProps;
  slotClass: SlotClass;
  onFillGroup: (keys: DropKey[]) => void;
  readOnly: boolean;
}) {
  const seats = seatSlots();
  const pieces = boardPieceSlots(gameId);
  return (
    <div className="space-y-4">
      <section className="card space-y-2 p-3" aria-label="Fichas">
        <h3 className="text-sm font-bold">Fichas de jugador</h3>
        <p className="text-[11px] text-zinc-500">Cada asiento de la partida usa su ficha en lugar del avatar. Sin imagen ni color, se ve el avatar del jugador.</p>
        <Num label="Tamaño" value={kit.tokens.size} min={20} max={96} suffix="px" onChange={(v) => update((k) => (k.tokens.size = v))} />
        <Segmented
          size="sm"
          value={kit.tokens.shape}
          onChange={(v: TokenShape) => update((k) => (k.tokens.shape = v))}
          options={[
            { value: 'circle', label: 'Redonda' },
            { value: 'rounded', label: 'Suave' },
            { value: 'square', label: 'Cuadrada' },
            { value: 'hexagon', label: 'Hexágono' },
          ]}
        />
      </section>
      <Group title="Asientos" fillable={kit.library.length > 0 && !readOnly} onFill={() => onFillGroup(seats.map((s) => `token:${s.key}`))}>
        <div className="flex flex-wrap gap-2">
          {seats.map((s) => {
            const key = `token:${s.key}`;
            const art = kit.tokens.seats[s.key] ?? {};
            return (
              <button type="button" key={s.key} {...slotProps(key)} className={slotClass(key)} aria-label={s.label}>
                <TokenView art={{ color: s.defaultColor, ...art }} shape={kit.tokens.shape} px={tokenPx(kit.tokens.size, 'md')} fallback={s.badge} />
                <span className="text-[10px] text-zinc-400">{s.label}</span>
              </button>
            );
          })}
        </div>
      </Group>
      {pieces.length > 0 && (
        <Group title="Piezas del tablero" fillable={kit.library.length > 0 && !readOnly} onFill={() => onFillGroup(pieces.map((s) => `token:${s.key}`))}>
          <p className="mb-2 text-[11px] text-zinc-500">Se ven en el tablero y en los marcadores. Mejor imágenes recortadas (PNG con fondo transparente).</p>
          <div className="flex flex-wrap gap-2">
            {pieces.map((s) => {
              const key = `token:${s.key}`;
              const art = kit.tokens.seats[s.key] ?? {};
              return (
                <button type="button" key={s.key} {...slotProps(key)} className={slotClass(key)} aria-label={s.label}>
                  <TokenView art={{ fit: 'contain', ...art, color: art.image ? 'transparent' : (art.color ?? s.defaultColor) }} shape="rounded" px={tokenPx(kit.tokens.size, 'lg')} fallback={s.badge} />
                  <span className="text-[10px] text-zinc-400">{s.label}</span>
                </button>
              );
            })}
          </div>
        </Group>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tapete
// ---------------------------------------------------------------------------

function TableTab({ gameId, kit, update, slotProps, slotClass, readOnly }: { gameId: ArcadeGameId; kit: GameKit; update: Update; slotProps: SlotProps; slotClass: SlotClass; readOnly: boolean }) {
  const art = kit.table.art;
  const isBoard = BOARD_TABLE_GAMES.includes(gameId);
  return (
    <section className="card space-y-3 p-3" aria-label="Tapete">
      <h3 className="text-sm font-bold">Tapete</h3>
      <p className="text-[11px] text-zinc-500">
        {isBoard
          ? 'En este juego el tapete es el propio tablero: usa una foto cenital, recta y recortada justo por el borde del tablero (cuadrada). Las fichas, los dueños y Bowsy se dibujan encima.'
          : 'El fondo de la mesa durante la partida. Arrastra aquí una imagen (madera, fieltro, tu salón…) o elige un color.'}
      </p>
      <button type="button" {...slotProps('table')} className={cn(slotClass('table'), 'w-full')} aria-label="Imagen del tapete">
        <span className={cn('relative block w-full overflow-hidden rounded-xl', isBoard ? 'aspect-square' : 'aspect-video')} style={{ background: art.color ?? 'radial-gradient(circle at 50% 40%, #065f46, #022c22)' }}>
          <ArtImage art={art} />
          <span className="absolute inset-0" style={{ background: `rgba(0,0,0,${kit.table.dim / 100})` }} />
          {!art.image && <span className="absolute inset-0 flex items-center justify-center text-xs text-white/70">Suelta aquí la imagen del tapete</span>}
        </span>
      </button>
      <Num label="Oscurecer" value={kit.table.dim} min={0} max={80} suffix="%" onChange={(v) => update((k) => (k.table.dim = v))} />
      {!readOnly && art.color && (
        <button type="button" className="text-xs text-zinc-400 underline" onClick={() => update((k) => (k.table.art = { ...k.table.art, color: null }))}>
          Quitar color
        </button>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Inspector de la pieza seleccionada
// ---------------------------------------------------------------------------

function slotInfo(gameId: ArcadeGameId, key: DropKey): { label: string; slot?: PieceSlot; kind: 'card' | 'back' | 'die' | 'token' | 'table' } {
  if (key === 'back') return { label: 'Reverso de las cartas', kind: 'back' };
  if (key === 'table') return { label: 'Tapete', kind: 'table' };
  const i = key.indexOf(':');
  const kind = key.slice(0, i) as 'card' | 'die' | 'token';
  const k = key.slice(i + 1);
  const list = kind === 'card' ? cardSlots(gameId) : kind === 'die' ? diceSlots(gameId) : tokenSlots(gameId);
  const slot = list.find((s) => s.key === k);
  return { label: slot?.label ?? k, slot, kind };
}

function Inspector({
  gameId,
  kit,
  selKey,
  update,
  onUpload,
  readOnly,
}: {
  gameId: ArcadeGameId;
  kit: GameKit;
  selKey: DropKey;
  update: Update;
  onUpload: (f: File) => void;
  readOnly: boolean;
}) {
  const info = slotInfo(gameId, selKey);
  const art = readArt(kit, selKey);
  const fileRef = useRef<HTMLInputElement>(null);
  const pan = useRef<{ x: number; y: number; ax: number; ay: number; w: number; h: number } | null>(null);
  const set = (patch: Partial<PieceArt> | null) => update((k) => writeArt(k, selKey, patch === null ? null : { ...readArt(k, selKey), ...patch }));
  const [rotating, setRotating] = useState(false);
  /** Gira la imagen de la pieza 90° y la guarda ya girada (así se ve igual en todas partes). */
  async function rotate(dir: 1 | -1) {
    if (!art.image) return;
    setRotating(true);
    try {
      const out = await rotateImage(art.image, dir);
      // Al girar, el encuadre se intercambia (x ↔ y) para que siga mirando a la misma zona.
      const x = art.x ?? 50;
      const y = art.y ?? 50;
      set({ image: out, x: dir === 1 ? 100 - y : y, y: dir === 1 ? x : 100 - x });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo girar la imagen.');
    } finally {
      setRotating(false);
    }
  }

  // Vista previa grande: misma forma que en la mesa.
  const shape = kit.cards.shape;
  const big =
    info.kind === 'card' || info.kind === 'back'
      ? { w: Math.round((220 * shape.width) / shape.height), h: 220, radius: (shape.radius * 220) / shape.height }
      : info.kind === 'table'
        ? { w: 280, h: 158, radius: 12 }
        : info.kind === 'token'
          ? { w: 140, h: 140, radius: kit.tokens.shape === 'circle' ? 999 : 24 }
          : { w: 160, h: 160, radius: 22 };
  const fallbackBg =
    info.kind === 'die' ? kit.dice.body : info.kind === 'table' ? '#064e3b' : info.slot?.defaultColor ?? '#4c1d95';
  const count = info.kind === 'card' && info.slot ? kit.cards.counts[info.slot.key] : undefined;
  const value = info.kind === 'card' && info.slot ? kit.cards.values[info.slot.key] : undefined;

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-bold">{info.label}</h3>
      <div className="flex justify-center rounded-2xl bg-black/30 p-3">
        <div
          role={art.image ? 'slider' : undefined}
          aria-label={art.image ? 'Arrastra la imagen para encuadrarla' : undefined}
          aria-valuetext={art.image ? `${Math.round(art.x ?? 50)} % · ${Math.round(art.y ?? 50)} %` : undefined}
          className={cn('relative overflow-hidden shadow-xl', art.image && !readOnly && 'cursor-move')}
          style={{ width: big.w, height: big.h, borderRadius: big.radius, background: art.color ?? fallbackBg, touchAction: 'none' }}
          onPointerDown={(e) => {
            if (!art.image || readOnly) return;
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            pan.current = { x: e.clientX, y: e.clientY, ax: art.x ?? 50, ay: art.y ?? 50, w: big.w, h: big.h };
          }}
          onPointerMove={(e) => {
            const p = pan.current;
            if (!p) return;
            const z = art.zoom ?? 1;
            set({
              x: Math.min(100, Math.max(0, p.ax - ((e.clientX - p.x) / p.w) * 100 / z)),
              y: Math.min(100, Math.max(0, p.ay - ((e.clientY - p.y) / p.h) * 100 / z)),
            });
          }}
          onPointerUp={() => (pan.current = null)}
          onWheel={(e) => art.image && !readOnly && set({ zoom: Math.min(4, Math.max(1, (art.zoom ?? 1) - e.deltaY / 600)) })}
        >
          {art.image ? (
            <ArtImage art={art} />
          ) : (
            <span className="flex h-full w-full items-center justify-center font-mono text-4xl font-black text-white/80" style={info.kind === 'die' ? { color: kit.dice.pip } : undefined}>
              {info.slot?.badge ?? ''}
            </span>
          )}
        </div>
      </div>

      {art.image && (
        <>
          <Segmented size="sm" value={art.fit ?? 'cover'} onChange={(v: ArtFit) => set({ fit: v })} options={FIT_OPTIONS} />
          <Num label="Zoom" value={Math.round((art.zoom ?? 1) * 100)} min={100} max={400} step={5} suffix="%" onChange={(v) => set({ zoom: v / 100 })} />
          <p className="text-[11px] text-zinc-500">Arrastra la imagen de arriba para encuadrarla.</p>
        </>
      )}

      {info.kind !== 'table' && (
        <ColorInput label="Color de fondo" value={art.color ?? fallbackBg} onChange={(v) => set({ color: v })} />
      )}
      {(info.kind === 'card') && art.image && (
        <label className="flex items-center gap-2 text-xs text-zinc-300">
          <input type="checkbox" checked={Boolean(art.showLabel)} onChange={(e) => set({ showLabel: e.target.checked })} className="accent-violet-500" /> Mostrar el valor encima
        </label>
      )}

      {count !== undefined && info.slot && (
        <Num
          label="Copias en el mazo"
          value={count}
          min={0}
          max={info.slot.countMax ?? 20}
          onChange={(v) => update((k) => (k.cards.counts[info.slot!.key] = v))}
        />
      )}
      {value !== undefined && info.slot && (
        <Num label="Puntos" value={value} min={0} max={10} step={0.5} onChange={(v) => update((k) => (k.cards.values[info.slot!.key] = v))} />
      )}

      {!readOnly && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
            <ImagePlus className="size-4" /> {art.image ? 'Cambiar imagen' : 'Subir imagen'}
          </Button>
          {art.image && (
            <>
              <Button size="sm" variant="secondary" disabled={rotating} onClick={() => void rotate(-1)} aria-label="Girar a la izquierda" title="Girar 90° a la izquierda">
                <RotateCcwSquare className="size-4" /> Girar a la izquierda
              </Button>
              <Button size="sm" variant="secondary" disabled={rotating} onClick={() => void rotate(1)} aria-label="Girar a la derecha" title="Girar 90° a la derecha">
                <RotateCwSquare className="size-4" /> Girar a la derecha
              </Button>
            </>
          )}
          {art.image && (
            <Button size="sm" variant="danger" onClick={() => set({ image: null })}>
              <Trash2 className="size-4" /> Quitar imagen
            </Button>
          )}
          {(art.image || art.color) && (
            <Button size="sm" variant="ghost" onClick={() => set(null)}>
              <RotateCcw className="size-4" /> Original
            </Button>
          )}
        </div>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label={`Imagen para ${info.label}`}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUpload(f);
          e.target.value = '';
        }}
      />
      {info.kind === 'card' && info.slot && (
        <p className="text-[11px]" style={{ color: alpha('#a1a1aa', 1) }}>
          {defaultKit(gameId).cards.counts[info.slot.key] !== undefined && `Original: ${defaultKit(gameId).cards.counts[info.slot.key]} copias.`}
        </p>
      )}
    </div>
  );
}
