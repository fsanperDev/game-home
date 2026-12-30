import { Flip7VengeanceGame } from '../components/arcade/Flip7VengeanceGame';
import { JungoGame } from '../components/arcade/JungoGame';
import { VirusGame } from '../components/arcade/VirusGame';
import { GalaxyGame } from '../components/arcade/GalaxyGame';
import { BookOpen, Gamepad2, Layers, Pencil, Play, Search, SlidersHorizontal, Sparkles, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { PageHeader } from '../components/AppShell';
import { ArcadeCoverEditorModal, ArcadeGameHeroArt } from '../components/ArcadeVisuals3D';
import { SieteMediaArcadeGame, SkyjoArcadeGame } from '../components/arcade/ArcadeCardGames';
import { Flip7Game } from '../components/arcade/Flip7Game';
import { ArcadeGameSettingsDialog, ArcadeRulesSheet } from '../components/arcade/ArcadeRulesAndSettingsModal';
import { FarkleGame, MartinettiGame, YahtzeeGame } from '../components/arcade/ClassicDiceGames';
import { PokerDiceGame } from '../components/arcade/PokerDiceGame';
import { KitEditor } from '../components/kit/KitEditor';
import { KitTable } from '../components/kit/Pieces';
import { BOARD_TABLE_GAMES } from '../lib/kit/model';
import {
  ARCADE_GAMES,
  ARCADE_STORE_EVENT,
  clearArcadeSession,
  selectArcadeSlot,
  hydrateArcadeCoversFromDb,
  listAllActiveArcadeSessions,
  loadArcadeCustomCovers,
  type ArcadeGameId,
  type SavedArcadeSessionSummary,
} from '../lib/arcadeStore';
import { useViewOnlyMode } from '../lib/editLock';
import { alpha, cn } from '../lib/utils';

type GameCategory = 'all' | 'dice' | 'cards' | 'board';
const CATEGORY_KEY = 'gamehome.salon.category';
const CATEGORY_LABELS: Record<GameCategory, string> = { all: 'Todos', dice: '🎲 Dados', cards: '🃏 Cartas', board: '🗺️ Tablero' };
const BOARD_GAMES: ArcadeGameId[] = ['galaxy'];
function categoryOf(id: ArcadeGameId): Exclude<GameCategory, 'all'> {
  if (BOARD_GAMES.includes(id)) return 'board';
  return ARCADE_GAMES.find((g) => g.id === id)?.isCardGame ? 'cards' : 'dice';
}
const fold = (t: string) => t.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
function matchesQuery(g: (typeof ARCADE_GAMES)[number], q: string) {
  const words = fold(q).split(/\s+/).filter(Boolean);
  const hay = fold(`${g.title} ${g.subtitle} ${g.badge}`);
  return words.every((w) => hay.includes(w));
}

export default function PlayDicePage() {
  const [params, setParams] = useSearchParams();
  const urlGame = params.get('juego') as ArcadeGameId | null;
  const activeGameId: ArcadeGameId | null =
    urlGame && ARCADE_GAMES.some((g) => g.id === urlGame) ? urlGame : null;
  const urlEdit = params.get('piezas') as ArcadeGameId | null;
  const editingGameId: ArcadeGameId | null = urlEdit && ARCADE_GAMES.some((g) => g.id === urlEdit) ? urlEdit : null;

  const [customCovers, setCustomCovers] = useState<Partial<Record<ArcadeGameId, string>>>(() =>
    loadArcadeCustomCovers(),
  );
  const [savedSessions, setSavedSessions] = useState<SavedArcadeSessionSummary[]>(() =>
    listAllActiveArcadeSessions(),
  );
  const [viewOnly] = useViewOnlyMode();
  const [editingCoverFor, setEditingCoverFor] = useState<ArcadeGameId | null>(null);
  const [viewingRulesFor, setViewingRulesFor] = useState<ArcadeGameId | null>(null);
  const [settingsFor, setSettingsFor] = useState<{ id: ArcadeGameId; tab: 'options' | 'rules' | 'cards' } | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<GameCategory>(() => {
    try {
      const v = localStorage.getItem(CATEGORY_KEY) as GameCategory | null;
      return v && v in CATEGORY_LABELS ? v : 'all';
    } catch {
      return 'all';
    }
  });
  const pickCategory = (c: GameCategory) => {
    setCategory(c);
    try {
      localStorage.setItem(CATEGORY_KEY, c);
    } catch {
      // ignore
    }
  };
  const visibleGames = ARCADE_GAMES.filter((g) => (category === 'all' || categoryOf(g.id) === category) && matchesQuery(g, query));

  useEffect(() => {
    void hydrateArcadeCoversFromDb();
    const refresh = () => {
      setCustomCovers(loadArcadeCustomCovers());
      setSavedSessions(listAllActiveArcadeSessions());
    };
    refresh();
    window.addEventListener(ARCADE_STORE_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(ARCADE_STORE_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [activeGameId]);

  /** Abre un juego: con `slot`, para seguir esa partida; sin él, para elegir entre seguir una o empezar otra. */
  function openGame(id: ArcadeGameId, slot: string | null = null) {
    selectArcadeSlot(id, slot, { resume: Boolean(slot) });
    setParams({ juego: id });
  }

  function backToLobby() {
    setParams({});
    setSavedSessions(listAllActiveArcadeSessions());
  }

  if (editingGameId) {
    return <KitEditor gameId={editingGameId} onClose={backToLobby} />;
  }
  const game = renderGame();
  // En los juegos de tablero el tapete es el propio tablero (lo dibuja el juego).
  if (game && activeGameId) return BOARD_TABLE_GAMES.includes(activeGameId) ? game : <KitTable gameId={activeGameId}>{game}</KitTable>;

  function renderGame() {
  if (activeGameId === 'poker_dice') {
    return <PokerDiceGame customCover={customCovers.poker_dice} onBackToLobby={backToLobby} />;
  }
  if (activeGameId === 'yahtzee') {
    return <YahtzeeGame customCover={customCovers.yahtzee} onBackToLobby={backToLobby} />;
  }
  if (activeGameId === 'farkle') {
    return <FarkleGame customCover={customCovers.farkle} onBackToLobby={backToLobby} />;
  }
  if (activeGameId === 'martinetti') {
    return <MartinettiGame customCover={customCovers.martinetti} onBackToLobby={backToLobby} />;
  }
  if (activeGameId === 'flip7') {
    return <Flip7Game customCover={customCovers.flip7} onBackToLobby={backToLobby} />;
  }
  if (activeGameId === 'skyjo') {
    return <SkyjoArcadeGame customCover={customCovers.skyjo} onBackToLobby={backToLobby} />;
  }
  if (activeGameId === 'flip7v') {
    return <Flip7VengeanceGame customCover={customCovers.flip7v} onBackToLobby={backToLobby} />;
  }
  if (activeGameId === 'galaxy') {
    return <GalaxyGame customCover={customCovers.galaxy} onBackToLobby={backToLobby} />;
  }
  if (activeGameId === 'virus') {
    return <VirusGame customCover={customCovers.virus} onBackToLobby={backToLobby} />;
  }
  if (activeGameId === 'jungo') {
    return <JungoGame customCover={customCovers.jungo} onBackToLobby={backToLobby} />;
  }
  if (activeGameId === 'siete_media') {
    return <SieteMediaArcadeGame customCover={customCovers.siete_media} onBackToLobby={backToLobby} />;
  }
  return null;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Game Home · Salón de juegos"
        title="Salón"
        subtitle="Juega con amigos o contra la CPU, sin conexión. Cambia las cartas, los dados, las fichas y el tapete de cada juego con tus propias imágenes."
      />

      {savedSessions.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-emerald-400" />
            <h2 className="text-sm font-extrabold tracking-wide text-zinc-100 uppercase">
              Continuar partida empezada ({savedSessions.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {savedSessions.map((sess) => {
              const meta = ARCADE_GAMES.find((g) => g.id === sess.gameId);
              if (!meta) return null;
              return (
                <div
                  key={`${sess.gameId}.${sess.slot}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border-2 border-emerald-500/45 bg-emerald-500/10 p-3 shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => openGame(sess.gameId, sess.slot)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-xl">
                      {meta.emoji}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-black text-zinc-50">{meta.title}</p>
                      <p className="truncate text-xs font-semibold text-emerald-300">{sess.label}</p>
                      <p className="truncate text-[11px] text-zinc-400">{sess.playersText}</p>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      title="Continuar partida"
                      onClick={() => openGame(sess.gameId, sess.slot)}
                      className="inline-flex h-9 items-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-extrabold text-white shadow hover:bg-emerald-500"
                    >
                      <Play className="size-3.5 fill-current" /> Seguir
                    </button>
                    <button
                      type="button"
                      title="Descartar partida guardada"
                      onClick={() => {
                        clearArcadeSession(sess.gameId, sess.slot);
                        setSavedSessions(listAllActiveArcadeSessions());
                        toast(`Partida en curso de ${meta.title} descartada`);
                      }}
                      className="flex size-9 items-center justify-center rounded-xl border border-line bg-surface/80 text-zinc-400 hover:text-rose-300"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gamepad2 className="size-4 text-violet-400" />
            <h2 className="text-base font-extrabold text-zinc-50">Juegos del Salón</h2>
          </div>
          <span className="text-[11px] text-zinc-400">
            {viewOnly ? '🔒 Modo Visualización activo (solo lectura y juego)' : '📖 Reglas · ⚙️ Ajustes · 🧩 Piezas · ✏️ Icono'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-52 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar juego…"
              aria-label="Buscar juego"
              className="field h-10 w-full pr-9 pl-9 text-sm"
            />
            {query && (
              <button type="button" aria-label="Borrar búsqueda" onClick={() => setQuery('')} className="absolute top-1/2 right-2.5 -translate-y-1/2 text-zinc-400 hover:text-zinc-100">
                <X className="size-4" />
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tipo de juego">
            {(Object.keys(CATEGORY_LABELS) as GameCategory[]).map((c) => {
              const count = c === 'all' ? ARCADE_GAMES.length : ARCADE_GAMES.filter((g) => categoryOf(g.id) === c).length;
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={category === c}
                  onClick={() => pickCategory(c)}
                  className={cn(
                    'h-10 rounded-xl border px-3 text-xs font-bold transition-colors',
                    category === c ? 'border-violet-500 bg-violet-600 text-white' : 'border-line bg-surface-2 text-zinc-300 hover:text-zinc-100',
                  )}
                >
                  {CATEGORY_LABELS[c]} <span className="font-mono opacity-70">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {!visibleGames.length && (
          <p className="card p-4 text-sm text-zinc-400">
            No hay juegos que coincidan.{' '}
            <button type="button" className="font-bold text-violet-300 underline" onClick={() => (setQuery(''), pickCategory('all'))}>
              Ver todos
            </button>
          </p>
        )}

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
          {visibleGames.map((g) => {
            const savedHere = savedSessions.filter((s) => s.gameId === g.id);
            const activeSaved = savedHere[0];
            const customImg = customCovers[g.id] ?? null;

            return (
              <div
                key={g.id}
                className="group card relative flex flex-col justify-between overflow-hidden p-4 transition-all hover:border-line-strong"
                style={{
                  background: `linear-gradient(145deg, ${alpha(g.color, 0.14)} 0%, var(--color-surface) 58%, ${alpha(g.secondaryColor, 0.08)} 100%)`,
                }}
              >
                <div className="flex items-start gap-3.5">
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => openGame(g.id)}
                      className="block transition-transform active:scale-95"
                      aria-label={`Abrir ${g.title}`}
                    >
                      <ArcadeGameHeroArt gameId={g.id} customSrc={customImg} />
                    </button>
                    {!viewOnly && (
                      <button
                        type="button"
                        title={`Cambiar imagen o icono de ${g.title}`}
                        aria-label={`Editar icono de ${g.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingCoverFor(g.id);
                        }}
                        className="absolute -right-1.5 -bottom-1.5 z-20 flex size-7 items-center justify-center rounded-full border border-white/25 bg-zinc-900/90 text-zinc-200 shadow-md transition-transform hover:scale-110 hover:bg-violet-600 hover:text-white"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="rounded-md px-2 py-0.5 text-[10px] font-extrabold text-white"
                        style={{ background: alpha(g.color, 0.85) }}
                      >
                        {g.badge}
                      </span>
                      <span className="text-[10px] font-semibold text-zinc-400">{g.playersLabel}</span>
                    </div>

                    <h3 className="mt-1.5 text-lg leading-tight font-black text-zinc-50">{g.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-300">{g.subtitle}</p>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  <div className={viewOnly ? 'grid grid-cols-2 gap-1.5' : 'grid grid-cols-3 gap-1.5'}>
                    <button
                      type="button"
                      onClick={() => setViewingRulesFor(g.id)}
                      className="inline-flex h-8 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface-2/75 text-xs font-bold text-zinc-200 hover:bg-surface-3"
                    >
                      <BookOpen className="size-3.5 text-violet-400" /> Reglas
                    </button>
                    {!viewOnly && (
                      <button
                        type="button"
                        onClick={() => setSettingsFor({ id: g.id, tab: 'options' })}
                        className="inline-flex h-8 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface-2/75 text-xs font-bold text-zinc-200 hover:bg-surface-3"
                      >
                        <SlidersHorizontal className="size-3.5 text-amber-400" /> Ajustes
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setParams({ piezas: g.id })}
                      aria-label={`Piezas de ${g.title}`}
                      className="inline-flex h-8 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface-2/75 text-xs font-bold text-zinc-200 hover:bg-surface-3"
                    >
                      <Layers className="size-3.5 text-cyan-400" /> Piezas
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => openGame(g.id, savedHere.length === 1 ? activeSaved.slot : null)}
                    style={{
                      background: activeSaved
                        ? '#059669'
                        : `linear-gradient(135deg, ${g.color}, color-mix(in srgb, ${g.color} 68%, ${g.secondaryColor}))`,
                    }}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-xl text-xs font-extrabold text-white shadow-md transition-transform active:scale-[0.99]"
                  >
                    <Play className="size-4 fill-current" />
                    {savedHere.length > 1 ? `Jugar (${savedHere.length} empezadas)` : activeSaved ? `Continuar (${activeSaved.label.split('·')[0].trim()})` : 'Jugar ahora'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {editingCoverFor && (
        <ArcadeCoverEditorModal
          open
          gameId={editingCoverFor}
          currentCustomSrc={customCovers[editingCoverFor] ?? null}
          onClose={() => setEditingCoverFor(null)}
        />
      )}

      <ArcadeRulesSheet
        gameId={viewingRulesFor}
        open={viewingRulesFor !== null}
        onClose={() => setViewingRulesFor(null)}
        onOpenSettings={viewOnly ? undefined : (id) => setSettingsFor({ id, tab: 'options' })}
      />

      <ArcadeGameSettingsDialog
        gameId={settingsFor?.id ?? null}
        open={settingsFor !== null}
        initialTab={settingsFor?.tab ?? 'options'}
        onClose={() => setSettingsFor(null)}
      />
    </div>
  );
}
