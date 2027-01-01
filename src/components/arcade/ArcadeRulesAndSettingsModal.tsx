import { BookOpen, RotateCcw, Save, SlidersHorizontal, Sparkles, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import {
  ARCADE_GAMES,
  getEffectiveArcadeRules,
  loadArcadeGameConfig,
  resetArcadeGameConfig,
  saveArcadeGameConfig,
  type ArcadeGameConfig,
  type ArcadeGameId,
  loadArcadeCustomCovers,
} from '../../lib/arcadeStore';
import { ArcadeCoverEditorModal } from '../ArcadeVisuals3D';
import { alpha } from '../../lib/utils';
import { Button } from '../ui/Button';
import { Dialog, Sheet } from '../ui/Dialog';
import { Segmented, Tabs } from '../ui/Segmented';

export function ArcadeRulesSheet({
  gameId,
  open,
  onClose,
  onOpenSettings,
}: {
  gameId: ArcadeGameId | null;
  open: boolean;
  onClose: () => void;
  onOpenSettings?: (id: ArcadeGameId) => void;
}) {
  if (!gameId) return null;
  const meta = ARCADE_GAMES.find((g) => g.id === gameId)!;
  const rules = getEffectiveArcadeRules(gameId);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Reglas · ${meta.title}`}
      description={`${meta.badge} · ${meta.playersLabel}`}
    >
      <div className="space-y-5 pb-4">
        <div
          className="rounded-2xl border px-4 py-3"
          style={{
            borderColor: alpha(meta.color, 0.45),
            background: alpha(meta.color, 0.1),
          }}
        >
          <p className="text-[11px] font-extrabold tracking-[0.18em] uppercase" style={{ color: meta.color }}>
            Objetivo del juego
          </p>
          <p className="mt-1 text-sm leading-relaxed text-zinc-100">{rules.objective}</p>
        </div>

        {rules.setup.length > 0 && (
          <section>
            <h3 className="mb-2.5 text-base font-extrabold text-zinc-50">Preparación</h3>
            <ol className="space-y-2.5">
              {rules.setup.map((step, i) => (
                <li key={i} className="flex gap-2.5 text-xs leading-relaxed text-zinc-300 sm:text-sm">
                  <span
                    className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-bold"
                    style={{
                      background: alpha(meta.color, 0.2),
                      color: meta.color,
                    }}
                  >
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {rules.howToPlay.length > 0 && (
          <section>
            <h3 className="mb-2.5 text-base font-extrabold text-zinc-50">Cómo se juega, paso a paso</h3>
            <ol className="space-y-2.5">
              {rules.howToPlay.map((step, i) => (
                <li key={i} className="flex gap-2.5 text-xs leading-relaxed text-zinc-300 sm:text-sm">
                  <span
                    className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-bold"
                    style={{
                      background: alpha(meta.color, 0.2),
                      color: meta.color,
                    }}
                  >
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {rules.scoring.length > 0 && (
          <section>
            <h3 className="mb-2.5 text-base font-extrabold text-zinc-50">Puntuación</h3>
            <ul className="space-y-2">
              {rules.scoring.map((note, i) => (
                <li key={i} className="flex gap-2 text-xs leading-relaxed text-zinc-300 sm:text-sm">
                  <Star className="mt-0.5 size-4 shrink-0" style={{ color: meta.color }} />
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {onOpenSettings && (
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              onClose();
              onOpenSettings(gameId);
            }}
          >
            <SlidersHorizontal className="size-4" /> Configurar opciones, reglas
            {meta.isCardGame ? ' e imágenes de cartas' : ''}
          </Button>
        )}
      </div>
    </Sheet>
  );
}

const toLines = (arr: string[]) => arr.join('\n');
const fromLines = (txt: string) =>
  txt
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

interface SettingsDialogProps {
  gameId: ArcadeGameId | null;
  open: boolean;
  initialTab?: 'options' | 'rules' | 'cards';
  onClose: () => void;
}

/** Sin juego elegido no se dibuja nada; con juego, el diálogo (los hooks van siempre en el mismo orden). */
export function ArcadeGameSettingsDialog(props: SettingsDialogProps) {
  if (!props.gameId) return null;
  return <SettingsDialogBody key={props.gameId} {...props} gameId={props.gameId} />;
}

function SettingsDialogBody({
  gameId,
  open,
  initialTab = 'options',
  onClose,
}: SettingsDialogProps & { gameId: ArcadeGameId }) {
  const navigate = useNavigate();
  const meta = ARCADE_GAMES.find((g) => g.id === gameId)!;
  const isCardGame = Boolean(meta.isCardGame) && (gameId === 'flip7' || gameId === 'skyjo' || gameId === 'siete_media' || gameId === 'flip7v' || gameId === 'jungo' || gameId === 'virus' || gameId === 'trio' || gameId === 'sushigo' || gameId === 'skullking' || gameId === 'friegas' || gameId === 'unoattack' || gameId === 'nomercy' || gameId === 'lacuenta' || gameId === 'morada' || gameId === 'maltrago');

  const [tab, setTab] = useState<'options' | 'rules' | 'cards'>(initialTab);
  const [coverOpen, setCoverOpen] = useState(false);
  const [cfg, setCfg] = useState<ArcadeGameConfig>(() => loadArcadeGameConfig(gameId));

  const effRules = getEffectiveArcadeRules(gameId);
  const [objText, setObjText] = useState(effRules.objective);
  const [setupText, setSetupText] = useState(toLines(effRules.setup));
  const [howText, setHowText] = useState(toLines(effRules.howToPlay));
  const [scoreText, setScoreText] = useState(toLines(effRules.scoring));

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    const loaded = loadArcadeGameConfig(gameId);
    setCfg(loaded);
    const r = getEffectiveArcadeRules(gameId);
    setObjText(r.objective);
    setSetupText(toLines(r.setup));
    setHowText(toLines(r.howToPlay));
    setScoreText(toLines(r.scoring));
  }, [open, gameId, initialTab, isCardGame]);

  async function handleSaveAll() {
    await saveArcadeGameConfig(gameId!, {
      ...cfg,
      customRules: {
        objective: objText.trim() || meta.defaultRules.objective,
        setup: fromLines(setupText),
        howToPlay: fromLines(howText),
        scoring: fromLines(scoreText),
      },
    });
    toast.success(`Ajustes y reglas guardados en «${meta.title}»`);
    onClose();
  }

  async function handleResetDefaults() {
    const fresh = await resetArcadeGameConfig(gameId!);
    setCfg(fresh);
    setObjText(meta.defaultRules.objective);
    setSetupText(toLines(meta.defaultRules.setup));
    setHowText(toLines(meta.defaultRules.howToPlay));
    setScoreText(toLines(meta.defaultRules.scoring));
    toast.success('Opciones y reglas oficiales restablecidas');
  }

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        title={`Ajustes · ${meta.title}`}
        description="Personaliza las opciones de partida, edita sus reglas o cambia el aspecto de sus piezas."
        className="max-w-2xl"
      >
        <div className="space-y-4 pt-2">
          <Tabs
            value={tab}
            onChange={setTab}
            options={[
              { value: 'options', label: 'Opciones de juego' },
              { value: 'rules', label: 'Editar reglas' },
              { value: 'cards' as const, label: 'Piezas' },
            ]}
          />

          {/* PESTAÑA 1: OPCIONES DE PARTIDA */}
          {tab === 'options' && (
            <div className="space-y-3.5">
              {(gameId === 'poker_dice' || gameId === 'yahtzee') && (
                <div>
                  <label className="label text-xs">Máximo de tiradas por turno</label>
                  <Segmented
                    value={String(cfg.rollsPerTurn ?? 3)}
                    onChange={(v) => setCfg((c) => ({ ...c, rollsPerTurn: Number(v) }))}
                    options={[
                      { value: '2', label: '2 tiradas (Rápido)' },
                      { value: '3', label: '3 tiradas (Oficial)' },
                    ]}
                  />
                </div>
              )}

              {gameId === 'poker_dice' && (
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-surface-2/40 px-3.5 py-2.5 text-xs">
                  <span className="pr-2 text-zinc-200">
                    Permitir <b>Plenos acumulables (Dados calientes)</b> al sacar los 5 dados iguales antes de la última
                    tirada
                  </span>
                  <input
                    type="checkbox"
                    checked={cfg.allowHotDicePleno !== false}
                    onChange={(e) =>
                      setCfg((c) => ({
                        ...c,
                        allowHotDicePleno: e.target.checked,
                      }))
                    }
                    className="size-4 accent-violet-500"
                  />
                </label>
              )}

              {gameId === 'yahtzee' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="label text-xs">Meta Bono Superior (Unos..Seises)</label>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      className="field h-10 font-mono text-sm"
                      value={cfg.upperBonusThreshold ?? 63}
                      onChange={(e) =>
                        setCfg((c) => ({
                          ...c,
                          upperBonusThreshold: Number(e.target.value) || 63,
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className="label text-xs">Puntos del Bono Superior</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      className="field h-10 font-mono text-sm"
                      value={cfg.upperBonusPoints ?? 35}
                      onChange={(e) =>
                        setCfg((c) => ({
                          ...c,
                          upperBonusPoints: Number(e.target.value) || 0,
                        }))
                      }
                    />
                  </div>
                </div>
              )}

              {gameId === 'farkle' && (
                <div>
                  <label className="label text-xs">Puntuación objetivo para ganar</label>
                  <Segmented
                    value={String(cfg.targetScore ?? 5000)}
                    onChange={(v) => setCfg((c) => ({ ...c, targetScore: Number(v) }))}
                    options={[
                      { value: '2500', label: '2.500 (Corta)' },
                      { value: '5000', label: '5.000 (Estándar)' },
                      { value: '10000', label: '10.000 (Clásica)' },
                    ]}
                  />
                </div>
              )}

              {gameId === 'martinetti' && (
                <div>
                  <label className="label text-xs">Recorrido de la escalera</label>
                  <Segmented
                    value={cfg.roundTrip !== false ? 'round' : 'oneway'}
                    onChange={(v) => setCfg((c) => ({ ...c, roundTrip: v === 'round' }))}
                    options={[
                      { value: 'round', label: 'Ida y vuelta (1 → 12 → 1)' },
                      { value: 'oneway', label: 'Solo ida rápida (1 → 12)' },
                    ]}
                  />
                </div>
              )}

              {gameId === 'flip7' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="label text-xs">Puntuación objetivo</label>
                      <input
                        type="number"
                        min={50}
                        max={1000}
                        step={25}
                        className="field h-10 font-mono text-sm"
                        value={cfg.targetScore ?? 200}
                        onChange={(e) =>
                          setCfg((c) => ({
                            ...c,
                            targetScore: Math.max(50, Number(e.target.value) || 200),
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className="label text-xs">Bono por lograr 7 cartas</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        className="field h-10 font-mono text-sm"
                        value={cfg.flip7Bonus ?? 15}
                        onChange={(e) =>
                          setCfg((c) => ({
                            ...c,
                            flip7Bonus: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                      />
                    </div>
                  </div>
                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-surface-2/40 px-3.5 py-2.5 text-xs">
                    <span className="pr-2 text-zinc-200">
                      Incluir cartas especiales y modificadores (Escudo 🛡️, Freeze ❄️, Levanta 3, ×2 y bonos +2..+10)
                    </span>
                    <input
                      type="checkbox"
                      checked={cfg.includeActionCards !== false}
                      onChange={(e) =>
                        setCfg((c) => ({
                          ...c,
                          includeActionCards: e.target.checked,
                        }))
                      }
                      className="size-4 accent-violet-500"
                    />
                  </label>
                </div>
              )}

              {gameId === 'flip7v' && (
                <div className="space-y-3">
                  <div>
                    <label className="label text-xs">Puntuación objetivo (reglamento: 200)</label>
                    <input
                      type="number"
                      min={50}
                      max={1000}
                      step={25}
                      className="field h-10 font-mono text-sm"
                      value={cfg.targetScore ?? 200}
                      onChange={(e) => setCfg((c) => ({ ...c, targetScore: Math.max(50, Number(e.target.value) || 200) }))}
                    />
                  </div>
                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-surface-2/40 px-3.5 py-2.5 text-xs">
                    <span className="pr-2 text-zinc-200">
                      Modo brutal: la ronda puede quedar en negativo, los modificadores se pueden dar a quien se ha pasado y con Flip 7 eliges
                      +15 o −15 a otro jugador
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(cfg.brutalMode)}
                      onChange={(e) => setCfg((c) => ({ ...c, brutalMode: e.target.checked }))}
                      className="size-4 accent-violet-500"
                    />
                  </label>
                </div>
              )}

              {gameId === 'jungo' && (
                <div>
                  <label className="label text-xs">Rondas ganadas para ganar la partida (reglamento: 2)</label>
                  <input
                    type="number"
                    min={1}
                    max={9}
                    className="field h-10 font-mono text-sm"
                    value={cfg.roundsToWin ?? 2}
                    onChange={(e) => setCfg((c) => ({ ...c, roundsToWin: Math.min(9, Math.max(1, Number(e.target.value) || 2)) }))}
                  />
                </div>
              )}

              {gameId === 'skyjo' && (
                <div className="space-y-2.5">
                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-surface-2/40 px-3.5 py-2.5 text-xs">
                    <span className="pr-2 text-zinc-200">
                      Eliminar automáticamente columnas verticales de <b>3 números iguales</b> (0 puntos)
                    </span>
                    <input
                      type="checkbox"
                      checked={cfg.eliminateColumnsOf3 !== false}
                      onChange={(e) =>
                        setCfg((c) => ({
                          ...c,
                          eliminateColumnsOf3: e.target.checked,
                        }))
                      }
                      className="size-4 accent-violet-500"
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-surface-2/40 px-3.5 py-2.5 text-xs">
                    <span className="pr-2 text-zinc-200">
                      Aplicar <b>penalización ×2</b> a quien cierra la matriz si otro jugador empata o tiene menos
                      puntos
                    </span>
                    <input
                      type="checkbox"
                      checked={cfg.doublePenaltyOnFailClose !== false}
                      onChange={(e) =>
                        setCfg((c) => ({
                          ...c,
                          doublePenaltyOnFailClose: e.target.checked,
                        }))
                      }
                      className="size-4 accent-violet-500"
                    />
                  </label>
                </div>
              )}

              {gameId === 'siete_media' && (
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="label text-xs">Manos por partida</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      className="field h-10 font-mono text-sm"
                      value={cfg.totalHands ?? 5}
                      onChange={(e) =>
                        setCfg((c) => ({
                          ...c,
                          totalHands: Math.max(1, Number(e.target.value) || 5),
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className="label text-xs">Puntos clavar 7½</label>
                    <input
                      type="number"
                      min={5}
                      max={50}
                      className="field h-10 font-mono text-sm"
                      value={cfg.exactBonusPoints ?? 20}
                      onChange={(e) =>
                        setCfg((c) => ({
                          ...c,
                          exactBonusPoints: Math.max(1, Number(e.target.value) || 20),
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className="label text-xs">Mejor mano ronda</label>
                    <input
                      type="number"
                      min={1}
                      max={40}
                      className="field h-10 font-mono text-sm"
                      value={cfg.winHandPoints ?? 12}
                      onChange={(e) =>
                        setCfg((c) => ({
                          ...c,
                          winHandPoints: Math.max(1, Number(e.target.value) || 12),
                        }))
                      }
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => void handleResetDefaults()}>
                  <RotateCcw className="size-3.5" /> Restablecer valores oficiales
                </Button>
                <Button type="button" onClick={() => void handleSaveAll()}>
                  <Save className="size-4" /> Guardar ajustes
                </Button>
              </div>
            </div>
          )}

          {/* PESTAÑA 2: EDITAR REGLAS DEL JUEGO */}
          {tab === 'rules' && (
            <div className="max-h-[60dvh] space-y-3 overflow-y-auto pr-1">
              <div>
                <label className="label text-xs">Objetivo (1 frase clara)</label>
                <textarea
                  rows={2}
                  className="textarea text-xs"
                  value={objText}
                  onChange={(e) => setObjText(e.target.value)}
                />
              </div>
              <div>
                <label className="label text-xs">Preparación (un paso por línea)</label>
                <textarea
                  rows={3}
                  className="textarea text-xs"
                  value={setupText}
                  onChange={(e) => setSetupText(e.target.value)}
                />
              </div>
              <div>
                <label className="label text-xs">Cómo se juega, paso a paso (un paso por línea)</label>
                <textarea
                  rows={5}
                  className="textarea text-xs"
                  value={howText}
                  onChange={(e) => setHowText(e.target.value)}
                />
              </div>
              <div>
                <label className="label text-xs">Puntuación (una nota por línea)</label>
                <textarea
                  rows={3}
                  className="textarea text-xs"
                  value={scoreText}
                  onChange={(e) => setScoreText(e.target.value)}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Button type="button" variant="outline" size="sm" onClick={() => void handleResetDefaults()}>
                  <RotateCcw className="size-3.5" /> Reglas oficiales
                </Button>
                <Button type="button" onClick={() => void handleSaveAll()}>
                  <Save className="size-4" /> Guardar reglas
                </Button>
              </div>
            </div>
          )}

          {/* PESTAÑA 3: PIEZAS (cartas, dados, fichas y tapete) → editor de piezas */}
          {tab === 'cards' && (
            <div className="space-y-3 rounded-2xl border border-violet-500/35 bg-violet-500/10 p-4 text-sm text-violet-100">
              <p className="flex items-start gap-2">
                <Sparkles className="mt-0.5 size-4 shrink-0 text-violet-300" />
                <span>
                  El aspecto de {isCardGame ? 'las cartas, el reverso' : 'los dados'}, las fichas y el tapete se cambia
                  en el <b>editor de piezas</b>: arrastra tus imágenes, elige el tamaño
                  {isCardGame ? ' y la forma de las cartas' : ' de los dados'} y todo se ajusta solo.
                </span>
              </p>
              <Button
                type="button"
                onClick={() => {
                  onClose();
                  navigate(`/?piezas=${gameId}`);
                }}
              >
                Abrir el editor de piezas
              </Button>
              <p className="pt-2 text-xs text-violet-200/80">La portada (o icono) del juego en el Salón y su duración:</p>
              <Button type="button" variant="secondary" onClick={() => setCoverOpen(true)}>
                Cambiar la portada
              </Button>
            </div>
          )}
          {coverOpen && <ArcadeCoverEditorModal open gameId={gameId} currentCustomSrc={loadArcadeCustomCovers()[gameId] ?? null} onClose={() => setCoverOpen(false)} />}
        </div>
      </Dialog>
    </>
  );
}

export function QuickRulesButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="Consultar reglas de cómo se juega"
      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line-strong bg-surface-2 px-2.5 text-xs font-bold text-zinc-200 hover:bg-surface-3"
    >
      <BookOpen className="size-3.5 text-violet-400" /> <span className="hidden sm:inline">Reglas</span>
    </button>
  );
}
