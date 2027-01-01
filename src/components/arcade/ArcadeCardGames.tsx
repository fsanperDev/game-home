import { Bot, Check, Hand, Layers, Shield, Sparkles } from 'lucide-react';
import { clearCpuTimeout, cpuTimeout } from '../../lib/cpuSpeed';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  ARCADE_STORE_EVENT,
  clearArcadeSession,
  loadArcadeGameConfig,
  loadArcadeSession,
  saveArcadeSession,
} from '../../lib/arcadeStore';
import { haptic, playVictorySound } from '../../lib/sound';
import { cn } from '../../lib/utils';
import { KitCard, SeatToken } from '../kit/Pieces';
import { deckPlan } from '../../lib/kit/model';
import { getKit } from '../../lib/kit/store';
import { Button } from '../ui/Button';
import {
  ArcadeMatchSetupCard,
  ArcadeTopBar,
  ArcadeVictoryBanner,
  playSoftDiceOrCardSound,
  recordArcadeResultInStats,
  type ArcadeSeat,
} from './ArcadeSetupAndFinish';

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ============================================================================
// 2. SKYJO INTERACTIVO · MATRIZ 3×4 (Con imágenes personalizadas por valor -2..12 y reverso)
// ============================================================================
interface SkyjoCell {
  val: number;
  faceUp: boolean;
  removed: boolean;
}

function buildSkyjoDeck(): number[] {
  const d: number[] = [];
  for (const p of deckPlan('skyjo', getKit('skyjo'))) {
    const v = Number(p.key.replace('val-', ''));
    for (let i = 0; i < p.count; i++) d.push(v);
  }
  return shuffle(d);
}

function skyjoCardBg(val: number): string {
  if (val < 0) return 'from-indigo-500 to-violet-700';
  if (val === 0) return 'from-sky-400 to-cyan-600';
  if (val <= 4) return 'from-emerald-400 to-emerald-700';
  if (val <= 8) return 'from-amber-400 to-amber-600';
  return 'from-rose-500 to-red-700';
}

function checkSkyjoColumns(grid: SkyjoCell[], enabled = true): { cleaned: SkyjoCell[]; eliminatedCol: boolean } {
  const next = grid.map((c) => ({ ...c }));
  if (!enabled) return { cleaned: next, eliminatedCol: false };
  let eliminatedCol = false;
  for (let col = 0; col < 4; col++) {
    const a = next[col];
    const b = next[col + 4];
    const c = next[col + 8];
    if (!a.removed && a.faceUp && b.faceUp && c.faceUp && a.val === b.val && b.val === c.val) {
      a.removed = true;
      b.removed = true;
      c.removed = true;
      eliminatedCol = true;
    }
  }
  return { cleaned: next, eliminatedCol };
}

interface SkyjoSession {
  seats: ArcadeSeat[];
  grids: Record<string, SkyjoCell[]>;
  deck: number[];
  discardTop: number;
  drawnCard: number | null;
  mustFlipAfterDiscard: boolean;
  turnIdx: number;
  closingSeatId: string | null;
  recordInStats: boolean;
  soundOn: boolean;
}

export function SkyjoArcadeGame({
  customCover,
  onBackToLobby,
}: {
  customCover?: string | null;
  onBackToLobby: () => void;
}) {
  const savedInit = useMemo(() => loadArcadeSession<SkyjoSession>('skyjo'), []);
  const [phase, setPhase] = useState<'setup' | 'playing' | 'finished'>('setup');
  const [hasSaved, setHasSaved] = useState(Boolean(savedInit));

  const [cfg, setCfg] = useState(() => loadArcadeGameConfig('skyjo'));

  useEffect(() => {
    const sync = () => {
      setCfg(loadArcadeGameConfig('skyjo'));
    };
    window.addEventListener(ARCADE_STORE_EVENT, sync);
    return () => window.removeEventListener(ARCADE_STORE_EVENT, sync);
  }, []);

  const elimCols = cfg.eliminateColumnsOf3 !== false;
  const doubleOnFail = cfg.doublePenaltyOnFailClose !== false;

  const [seats, setSeats] = useState<ArcadeSeat[]>([]);
  const [grids, setGrids] = useState<Record<string, SkyjoCell[]>>({});
  const [deck, setDeck] = useState<number[]>([]);
  const [discardTop, setDiscardTop] = useState<number>(0);
  const [drawnCard, setDrawnCard] = useState<number | null>(null);
  const [mustFlipAfterDiscard, setMustFlipAfterDiscard] = useState(false);
  const [turnIdx, setTurnIdx] = useState(0);
  const [closingSeatId, setClosingSeatId] = useState<string | null>(null);
  const [finalScores, setFinalScores] = useState<Record<string, number>>({});
  const [recordInStats, setRecordInStats] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [savedDone, setSavedDone] = useState(false);

  const curSeat = seats[turnIdx] ?? null;

  useEffect(() => {
    if (phase !== 'playing' || !seats.length) return;
    saveArcadeSession<SkyjoSession>(
      'skyjo',
      `Matriz 3×4 · Turno de ${seats[turnIdx]?.name ?? ''}`,
      seats.map((s) => s.name).join(', '),
      {
        seats,
        grids,
        deck,
        discardTop,
        drawnCard,
        mustFlipAfterDiscard,
        turnIdx,
        closingSeatId,
        recordInStats,
        soundOn,
      },
    );
  }, [
    phase,
    seats,
    grids,
    deck,
    discardTop,
    drawnCard,
    mustFlipAfterDiscard,
    turnIdx,
    closingSeatId,
    recordInStats,
    soundOn,
  ]);

  function startNew(c: { seats: ArcadeSeat[]; recordInStats: boolean; soundOn: boolean }) {
    const d = buildSkyjoDeck();
    const gMap: Record<string, SkyjoCell[]> = {};
    for (const s of c.seats) {
      const cells: SkyjoCell[] = [];
      for (let i = 0; i < 12; i++) {
        cells.push({
          val: d.pop()!,
          faceUp: i === 0 || i === 5,
          removed: false,
        });
      }
      gMap[s.id] = cells;
    }
    setSeats(c.seats);
    setGrids(gMap);
    setDiscardTop(d.pop()!);
    setDeck(d);
    setDrawnCard(null);
    setMustFlipAfterDiscard(false);
    setClosingSeatId(null);
    setTurnIdx(0);
    setRecordInStats(c.recordInStats);
    setSoundOn(c.soundOn);
    setSavedDone(false);
    setPhase('playing');
  }

  async function finishTurnWithGrid(seatId: string, updatedGrid: SkyjoCell[], newDiscard: number, nextDeck: number[]) {
    const { cleaned, eliminatedCol } = checkSkyjoColumns(updatedGrid, elimCols);
    if (eliminatedCol) toast.success('✨ ¡Columna de 3 iguales eliminada (0 pts)!');

    const nextGrids = { ...grids, [seatId]: cleaned };
    setGrids(nextGrids);
    setDiscardTop(newDiscard);
    setDeck(nextDeck);
    setDrawnCard(null);
    setMustFlipAfterDiscard(false);

    const allRevealed = cleaned.every((c) => c.removed || c.faceUp);
    let nextClosing = closingSeatId;
    if (allRevealed && !nextClosing) {
      nextClosing = seatId;
      setClosingSeatId(seatId);
      toast.message(
        `🔔 ¡${seats.find((s) => s.id === seatId)?.name} destapó toda su matriz! Último turno para los demás.`,
      );
    }

    const nextIdx = (turnIdx + 1) % seats.length;
    if (nextClosing && seats[nextIdx].id === nextClosing) {
      const revealedAll: Record<string, SkyjoCell[]> = {};
      const rawSums: Record<string, number> = {};
      for (const s of seats) {
        const full = nextGrids[s.id].map((c) => ({ ...c, faceUp: true }));
        const afterCols = checkSkyjoColumns(full, elimCols).cleaned;
        revealedAll[s.id] = afterCols;
        rawSums[s.id] = afterCols.filter((c) => !c.removed).reduce((a, c) => a + c.val, 0);
      }
      if (doubleOnFail) {
        const closerSum = rawSums[nextClosing];
        const someoneLowerOrTied = seats.some((s) => s.id !== nextClosing && rawSums[s.id] <= closerSum);
        if (someoneLowerOrTied && closerSum > 0) {
          rawSums[nextClosing] = closerSum * 2;
          toast.message(`⚠️ Penalización ×2 a quien cerró por no tener la menor puntuación estricta.`);
        }
      }

      setGrids(revealedAll);
      setFinalScores(rawSums);
      clearArcadeSession('skyjo');
      setHasSaved(false);
      setPhase('finished');
      if (soundOn) playVictorySound();

      if (recordInStats) {
        const id = await recordArcadeResultInStats({
          catalogGameId: 'skyjo',
          winCondition: 'low',
          seats,
          finalTotals: rawSums,
        });
        if (id) setSavedDone(true);
      }
      return;
    }

    setTurnIdx(nextIdx);
  }

  function drawFromDeck() {
    if (drawnCard !== null || mustFlipAfterDiscard) return;
    haptic(12);
    playSoftDiceOrCardSound(soundOn, 'card');
    const d = deck.length > 0 ? [...deck] : buildSkyjoDeck();
    const card = d.pop()!;
    setDeck(d);
    setDrawnCard(card);
  }

  function takeDiscardToSwap() {
    if (drawnCard !== null || mustFlipAfterDiscard) return;
    haptic(12);
    playSoftDiceOrCardSound(soundOn, 'card');
    setDrawnCard(discardTop);
  }

  function discardDrawnAndFlipOne() {
    if (drawnCard === null || !curSeat) return;
    const g = grids[curSeat.id];
    if (!g.some((c) => !c.removed && !c.faceUp)) {
      return toast.message('Ya no te quedan cartas boca abajo; intercámbiala por una de tu matriz.');
    }
    haptic(10);
    setDiscardTop(drawnCard);
    setDrawnCard(null);
    setMustFlipAfterDiscard(true);
  }

  function clickCell(cellIdx: number) {
    if (!curSeat || curSeat.isCpu) return;
    const g = grids[curSeat.id];
    const cell = g[cellIdx];
    if (!cell || cell.removed) return;

    if (drawnCard !== null) {
      haptic(14);
      const nextG = g.map((c, idx) => (idx === cellIdx ? { val: drawnCard, faceUp: true, removed: false } : c));
      void finishTurnWithGrid(curSeat.id, nextG, cell.val, deck);
      return;
    }

    if (mustFlipAfterDiscard && !cell.faceUp) {
      haptic(14);
      const nextG = g.map((c, idx) => (idx === cellIdx ? { ...c, faceUp: true } : c));
      void finishTurnWithGrid(curSeat.id, nextG, discardTop, deck);
    }
  }

  useEffect(() => {
    if (phase !== 'playing' || !curSeat?.isCpu) return;
    const t = cpuTimeout(() => {
      const g = grids[curSeat.id];
      if (!g) return;

      let cardToPlay = discardTop;
      let nextD = [...deck];
      let tookDiscard = true;
      if (discardTop > 3) {
        tookDiscard = false;
        if (!nextD.length) nextD = buildSkyjoDeck();
        cardToPlay = nextD.pop()!;
      }
      playSoftDiceOrCardSound(soundOn, 'card');

      let highestUpIdx = -1;
      let highestVal = -99;
      g.forEach((c, idx) => {
        if (!c.removed && c.faceUp && c.val > highestVal) {
          highestVal = c.val;
          highestUpIdx = idx;
        }
      });
      const hiddenIndices = g.map((c, i) => (!c.removed && !c.faceUp ? i : -1)).filter((i) => i >= 0);

      if (cardToPlay <= 4 || (highestUpIdx >= 0 && cardToPlay < highestVal - 2)) {
        const targetIdx =
          highestUpIdx >= 0 && highestVal > Math.max(4, cardToPlay) ? highestUpIdx : (hiddenIndices[0] ?? highestUpIdx);
        const replacedVal = g[targetIdx].val;
        const nextG = g.map((c, i) => (i === targetIdx ? { val: cardToPlay, faceUp: true, removed: false } : c));
        void finishTurnWithGrid(curSeat.id, nextG, replacedVal, nextD);
      } else if (!tookDiscard && hiddenIndices.length > 0) {
        const flipIdx = hiddenIndices[0];
        const nextG = g.map((c, i) => (i === flipIdx ? { ...c, faceUp: true } : c));
        void finishTurnWithGrid(curSeat.id, nextG, cardToPlay, nextD);
      } else {
        const targetIdx = highestUpIdx >= 0 ? highestUpIdx : hiddenIndices[0];
        const nextG = g.map((c, i) => (i === targetIdx ? { val: cardToPlay, faceUp: true, removed: false } : c));
        void finishTurnWithGrid(curSeat.id, nextG, g[targetIdx].val, nextD);
      }
    }, 850);
    return () => clearCpuTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, curSeat?.id, turnIdx]);

  const rankingLow = useMemo(
    () => [...seats].map((s) => ({ seat: s, total: finalScores[s.id] ?? 0 })).sort((a, b) => a.total - b.total),
    [seats, finalScores],
  );

  if (phase === 'setup') {
    const saved = hasSaved ? (loadArcadeSession<SkyjoSession>('skyjo')?.summary ?? null) : null;
    return (
      <ArcadeMatchSetupCard
        gameId="skyjo"
        customCover={customCover}
        savedSummary={saved}
        maxPlayers={4}
        onBackToLobby={onBackToLobby}
        onResumeSaved={() => {
          const env = loadArcadeSession<SkyjoSession>('skyjo');
          if (!env) return;
          setSeats(env.state.seats);
          setGrids(env.state.grids);
          setDeck(env.state.deck);
          setDiscardTop(env.state.discardTop);
          setDrawnCard(env.state.drawnCard);
          setMustFlipAfterDiscard(env.state.mustFlipAfterDiscard);
          setTurnIdx(env.state.turnIdx);
          setClosingSeatId(env.state.closingSeatId);
          setRecordInStats(env.state.recordInStats);
          setSoundOn(env.state.soundOn);
          setPhase('playing');
        }}
        onDiscardSaved={() => {
          clearArcadeSession('skyjo');
          setHasSaved(false);
        }}
        onStartNew={startNew}
        rulesHighlight={
          <p>
            Puedes subir imágenes reales para cada carta única (reverso y números del <b>−2 al 12</b>) en{' '}
            <b>Piezas</b>.
          </p>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <ArcadeTopBar
        gameId="skyjo"
        eyebrow="Skyjo · Matriz 3×4 · Gana quien tenga MENOS"
        title={
          phase === 'finished'
            ? `🏆 Ganador: ${rankingLow[0]?.seat.name} (${rankingLow[0]?.total} pts)`
            : `Turno de ${curSeat?.name ?? ''}`
        }
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((s) => !s)}
        onBackToLobby={onBackToLobby}
        onRestartSetup={() => {
          setHasSaved(Boolean(loadArcadeSession('skyjo')));
          setPhase('setup');
        }}
      />

      {phase === 'finished' && (
        <ArcadeVictoryBanner
          ranking={rankingLow}
          savedToStats={savedDone}
          onRematch={() => startNew({ seats, recordInStats, soundOn })}
          onChangeSetup={() => setPhase('setup')}
          onBackToLobby={onBackToLobby}
        />
      )}

      {phase === 'playing' && curSeat && (
        <div className="space-y-4">
          <div className="card flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-3">
              <KitCard
                as="button"
                type="button"
                gameId="skyjo"
                slot="back"
                label="Mazo"
                aria-label={`Mazo (${deck.length})`}
                disabled={curSeat.isCpu || drawnCard !== null || mustFlipAfterDiscard}
                onClick={drawFromDeck}
                className="flex flex-col items-center justify-center bg-gradient-to-br from-violet-600 to-indigo-900 text-white shadow-lg transition-transform hover:scale-105 disabled:opacity-45"
              >
                <span className="text-[10px] font-black uppercase">Mazo</span>
                <span className="font-mono text-xs opacity-75">({deck.length})</span>
              </KitCard>

              <KitCard
                as="button"
                type="button"
                gameId="skyjo"
                slot={`val-${discardTop}`}
                label={String(discardTop)}
                aria-label={`Descarte: ${discardTop}`}
                disabled={curSeat.isCpu || drawnCard !== null || mustFlipAfterDiscard}
                onClick={takeDiscardToSwap}
                className={cn(
                  'flex flex-col items-center justify-center bg-gradient-to-br font-mono text-xl font-black text-white shadow-lg transition-transform hover:scale-105 disabled:opacity-55',
                  skyjoCardBg(discardTop),
                )}
              >
                <span className="text-[8px] font-bold uppercase opacity-80">Descarte</span>
                <span>{discardTop}</span>
              </KitCard>

              {drawnCard !== null && (
                <div className="flex items-center gap-2.5 rounded-2xl border border-amber-400/50 bg-amber-500/15 px-3 py-2">
                  <KitCard
                    gameId="skyjo"
                    slot={`val-${drawnCard}`}
                    label={String(drawnCard)}
                    scale={0.8}
                    className={cn(
                      'flex items-center justify-center bg-gradient-to-br font-mono text-lg font-black text-white shadow',
                      skyjoCardBg(drawnCard),
                    )}
                  >
                    {drawnCard}
                  </KitCard>
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-amber-100">Toca una carta de tu matriz para cambiarla</p>
                    <Button size="sm" variant="outline" onClick={discardDrawnAndFlipOne}>
                      O descartarla y voltear 1 oculta
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <div className="text-xs text-zinc-300">
              {curSeat.isCpu ? (
                <span className="inline-flex items-center gap-1.5 font-bold text-cyan-300">
                  <Bot className="size-4 animate-bounce" /> {curSeat.name} está jugando su turno…
                </span>
              ) : mustFlipAfterDiscard ? (
                <span className="font-extrabold text-amber-300">
                  👉 Toca una carta oculta (?) de tu matriz para voltearla
                </span>
              ) : drawnCard === null ? (
                <span>
                  👉 Toca el <b>Mazo</b> o el <b>Descarte</b> para robar
                </span>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {seats.map((s, idx) => {
              const g = grids[s.id] ?? [];
              const isTurn = idx === turnIdx;
              const visibleSum = g.filter((c) => !c.removed && c.faceUp).reduce((a, c) => a + c.val, 0);

              return (
                <div key={s.id} className={cn('card space-y-2.5 p-3.5', isTurn && 'ring-2 ring-cyan-400')}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <SeatToken gameId="skyjo" seatIndex={idx} avatar={s.avatar} color={s.color} size="sm" />
                      <span className="text-sm font-extrabold text-zinc-100">{s.name}</span>
                    </div>
                    <span className="rounded-lg bg-surface-2 px-2.5 py-0.5 font-mono text-xs font-bold text-cyan-300">
                      Visible: {visibleSum} pts
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {g.map((cell, cIdx) => {
                      if (cell.removed) {
                        return (
                          <div
                            key={cIdx}
                            className="flex h-16 items-center justify-center rounded-xl border border-dashed border-line text-[10px] text-zinc-600"
                          >
                            0 ✓
                          </div>
                        );
                      }
                      const clickable =
                        isTurn && !s.isCpu && (drawnCard !== null || (mustFlipAfterDiscard && !cell.faceUp));
                      return (
                        <KitCard
                          as="button"
                          key={cIdx}
                          type="button"
                          gameId="skyjo"
                          slot={cell.faceUp ? `val-${cell.val}` : 'back'}
                          label={cell.faceUp ? String(cell.val) : 'Oculta'}
                          aria-label={cell.faceUp ? `Carta ${cell.val}` : 'Carta oculta'}
                          fluid
                          disabled={!clickable}
                          onClick={() => clickCell(cIdx)}
                          className={cn(
                            'flex items-center justify-center bg-gradient-to-br font-mono text-lg font-black text-white shadow transition-transform',
                            cell.faceUp ? skyjoCardBg(cell.val) : 'from-slate-700 to-slate-900 text-slate-300',
                            clickable && 'cursor-pointer ring-2 ring-amber-300 hover:scale-105',
                          )}
                        >
                          {cell.faceUp ? cell.val : '?'}
                        </KitCard>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 3. SIETE Y MEDIA PARTY (Con soporte para imágenes personalizadas de las 40 cartas españolas)
// ============================================================================
interface SpanishCard {
  uid: string;
  /** Carta del kit (varias copias comparten la misma). */
  slotKey: string;
  suit: '🪙' | '🏆' | '⚔️' | '🪵';
  suitName: string;
  rank: number;
  label: string;
  pts: number;
}

function buildSpanishDeck(): SpanishCard[] {
  const suits: [SpanishCard['suit'], string][] = [
    ['🪙', 'Oros'],
    ['🏆', 'Copas'],
    ['⚔️', 'Espadas'],
    ['🪵', 'Bastos'],
  ];
  const ranks: [number, string, number][] = [
    [1, '1', 1],
    [2, '2', 2],
    [3, '3', 3],
    [4, '4', 4],
    [5, '5', 5],
    [6, '6', 6],
    [7, '7', 7],
    [10, 'Sota', 0.5],
    [11, 'Caballo', 0.5],
    [12, 'Rey', 0.5],
  ];
  const deck: SpanishCard[] = [];
  const plan = new Map(deckPlan('siete_media', getKit('siete_media')).map((p) => [p.key, p]));
  for (const [suit, suitName] of suits) {
    for (const [rank, label, pts] of ranks) {
      const key = `${suitName}-${rank}`;
      const p = plan.get(key);
      const n = p?.count ?? 1;
      for (let k = 0; k < n; k++) {
        deck.push({
          uid: k === 0 ? key : `${key}#${k + 1}`,
          slotKey: key,
          suit,
          suitName,
          rank,
          label,
          pts: p?.value ?? pts,
        });
      }
    }
  }
  return shuffle(deck);
}

interface SieteHand {
  cards: SpanishCard[];
  status: 'playing' | 'stood' | 'busted';
}

interface SieteSession {
  seats: ArcadeSeat[];
  totals: Record<string, number>;
  roundNum: number;
  deck: SpanishCard[];
  hands: Record<string, SieteHand>;
  turnIdx: number;
  recordInStats: boolean;
  soundOn: boolean;
}

export function SieteMediaArcadeGame({
  customCover,
  onBackToLobby,
}: {
  customCover?: string | null;
  onBackToLobby: () => void;
}) {
  const savedInit = useMemo(() => loadArcadeSession<SieteSession>('siete_media'), []);
  const [phase, setPhase] = useState<'setup' | 'playing' | 'finished'>('setup');
  const [hasSaved, setHasSaved] = useState(Boolean(savedInit));

  const [cfg, setCfg] = useState(() => loadArcadeGameConfig('siete_media'));

  useEffect(() => {
    const sync = () => {
      setCfg(loadArcadeGameConfig('siete_media'));
    };
    window.addEventListener(ARCADE_STORE_EVENT, sync);
    return () => window.removeEventListener(ARCADE_STORE_EVENT, sync);
  }, []);

  const totalHands = cfg.totalHands ?? 5;
  const exactBonus = cfg.exactBonusPoints ?? 20;
  const winHandPts = cfg.winHandPoints ?? 12;

  const [seats, setSeats] = useState<ArcadeSeat[]>([]);
  const [totals, setTotals] = useState<Record<string, number>>({});
  const [roundNum, setRoundNum] = useState(1);
  const [deck, setDeck] = useState<SpanishCard[]>([]);
  const [hands, setHands] = useState<Record<string, SieteHand>>({});
  const [turnIdx, setTurnIdx] = useState(0);
  const [recordInStats, setRecordInStats] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [savedDone, setSavedDone] = useState(false);

  const curSeat = seats[turnIdx] ?? null;

  useEffect(() => {
    if (phase !== 'playing' || !seats.length) return;
    saveArcadeSession<SieteSession>(
      'siete_media',
      `Mano ${roundNum} de ${totalHands} · Turno de ${seats[turnIdx]?.name ?? ''}`,
      seats.map((s) => s.name).join(', '),
      { seats, totals, roundNum, deck, hands, turnIdx, recordInStats, soundOn },
    );
  }, [phase, seats, totals, roundNum, deck, hands, turnIdx, recordInStats, soundOn, totalHands]);

  const ranking = useMemo(
    () => [...seats].map((s) => ({ seat: s, total: totals[s.id] ?? 0 })).sort((a, b) => b.total - a.total),
    [seats, totals],
  );

  function sumHand(h?: SieteHand): number {
    return (h?.cards ?? []).reduce((a, c) => a + c.pts, 0);
  }

  function dealRound(seatList: ArcadeSeat[]) {
    const d = buildSpanishDeck();
    const hMap: Record<string, SieteHand> = {};
    for (const s of seatList) {
      hMap[s.id] = { cards: [d.pop()!], status: 'playing' };
    }
    setDeck(d);
    setHands(hMap);
    setTurnIdx(0);
  }

  function startNew(c: { seats: ArcadeSeat[]; recordInStats: boolean; soundOn: boolean }) {
    const init: Record<string, number> = {};
    for (const s of c.seats) init[s.id] = 0;
    setSeats(c.seats);
    setTotals(init);
    setRoundNum(1);
    setRecordInStats(c.recordInStats);
    setSoundOn(c.soundOn);
    setSavedDone(false);
    dealRound(c.seats);
    setPhase('playing');
  }

  async function nextOrSettleRound(nextHands: Record<string, SieteHand>) {
    if (turnIdx + 1 < seats.length) {
      setTurnIdx(turnIdx + 1);
      return;
    }

    let bestValid = 0;
    for (const s of seats) {
      const sum = sumHand(nextHands[s.id]);
      if (sum <= 7.5 && sum > bestValid) bestValid = sum;
    }

    const nextTots = { ...totals };
    for (const s of seats) {
      const sum = sumHand(nextHands[s.id]);
      if (sum <= 7.5 && bestValid > 0) {
        const isBest = sum === bestValid;
        const gain = sum === 7.5 ? exactBonus : isBest ? winHandPts : Math.round(sum);
        nextTots[s.id] = (nextTots[s.id] ?? 0) + gain;
      }
    }
    setTotals(nextTots);

    if (roundNum >= totalHands) {
      clearArcadeSession('siete_media');
      setHasSaved(false);
      setPhase('finished');
      if (soundOn) playVictorySound();
      if (recordInStats) {
        const id = await recordArcadeResultInStats({
          catalogGameId: 'chinchon',
          winCondition: 'high',
          seats,
          finalTotals: nextTots,
        });
        if (id) setSavedDone(true);
      }
      return;
    }

    toast.success(`Mano ${roundNum} cerrada · Repartiendo mano ${roundNum + 1} de ${totalHands}…`);
    setTimeout(() => {
      setRoundNum((r) => r + 1);
      dealRound(seats);
    }, 900);
  }

  function hitCard() {
    if (!curSeat) return;
    const h = hands[curSeat.id];
    if (!h || h.status !== 'playing') return;
    haptic(12);
    playSoftDiceOrCardSound(soundOn, 'card');

    const d = deck.length ? [...deck] : buildSpanishDeck();
    const card = d.pop()!;
    setDeck(d);

    const nextCards = [...h.cards, card];
    const sum = nextCards.reduce((a, c) => a + c.pts, 0);
    const nextStatus: SieteHand['status'] = sum > 7.5 ? 'busted' : sum === 7.5 ? 'stood' : 'playing';
    const nextHands = {
      ...hands,
      [curSeat.id]: { cards: nextCards, status: nextStatus },
    };
    setHands(nextHands);

    if (sum === 7.5) {
      toast.success(`👑 ¡SIETE Y MEDIA CLAVADAS de ${curSeat.name}! (+${exactBonus} pts)`);
      void nextOrSettleRound(nextHands);
    } else if (sum > 7.5) {
      if (!curSeat.isCpu) toast.error(`💥 Te has pasado con ${sum} puntos`);
      void nextOrSettleRound(nextHands);
    }
  }

  function standHand() {
    if (!curSeat) return;
    haptic(10);
    const nextHands = {
      ...hands,
      [curSeat.id]: { ...hands[curSeat.id], status: 'stood' as const },
    };
    setHands(nextHands);
    void nextOrSettleRound(nextHands);
  }

  useEffect(() => {
    if (phase !== 'playing' || !curSeat?.isCpu) return;
    const h = hands[curSeat.id];
    if (!h || h.status !== 'playing') return;
    const t = cpuTimeout(() => {
      const sum = sumHand(h);
      if (sum < 5.5 || (sum === 5.5 && Math.random() < 0.45)) hitCard();
      else standHand();
    }, 750);
    return () => clearCpuTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, curSeat?.id, turnIdx, hands]);

  if (phase === 'setup') {
    const saved = hasSaved ? (loadArcadeSession<SieteSession>('siete_media')?.summary ?? null) : null;
    return (
      <ArcadeMatchSetupCard
        gameId="siete_media"
        customCover={customCover}
        savedSummary={saved}
        maxPlayers={6}
        onBackToLobby={onBackToLobby}
        onResumeSaved={() => {
          const env = loadArcadeSession<SieteSession>('siete_media');
          if (!env) return;
          setSeats(env.state.seats);
          setTotals(env.state.totals);
          setRoundNum(env.state.roundNum);
          setDeck(env.state.deck);
          setHands(env.state.hands);
          setTurnIdx(env.state.turnIdx);
          setRecordInStats(env.state.recordInStats);
          setSoundOn(env.state.soundOn);
          setPhase('playing');
        }}
        onDiscardSaved={() => {
          clearArcadeSession('siete_media');
          setHasSaved(false);
        }}
        onStartNew={startNew}
        rulesHighlight={
          <p>
            <b>
              {totalHands} manos · Mejor mano +{winHandPts} pts · 7½ exactas +{exactBonus} pts.
            </b>{' '}
            Puedes subir tus propias imágenes de baraja española en <b>Piezas</b>.
          </p>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <ArcadeTopBar
        gameId="siete_media"
        eyebrow={`Siete y Media Party · Mano ${roundNum} de ${totalHands}`}
        title={phase === 'finished' ? `🏆 Ganador: ${ranking[0]?.seat.name}` : `Turno de ${curSeat?.name ?? ''}`}
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((s) => !s)}
        onBackToLobby={onBackToLobby}
        onRestartSetup={() => {
          setHasSaved(Boolean(loadArcadeSession('siete_media')));
          setPhase('setup');
        }}
      />

      {phase === 'finished' && (
        <ArcadeVictoryBanner
          ranking={ranking}
          savedToStats={savedDone}
          onRematch={() => startNew({ seats, recordInStats, soundOn })}
          onChangeSetup={() => setPhase('setup')}
          onBackToLobby={onBackToLobby}
        />
      )}

      {phase === 'playing' && curSeat && (
        <div className="space-y-4">
          <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-2.5">
              <SeatToken
                gameId="siete_media"
                seatIndex={turnIdx}
                avatar={curSeat.avatar}
                color={curSeat.color}
                size="md"
              />
              <div>
                <p className="font-extrabold text-zinc-50">{curSeat.name}</p>
                <p className="text-xs text-zinc-400">
                  Suma actual: <b className="font-mono text-amber-300">{sumHand(hands[curSeat.id])} / 7.5</b>
                </p>
              </div>
            </div>

            {curSeat.isCpu ? (
              <span className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-bold text-cyan-200">
                <Bot className="size-4 animate-bounce" /> {curSeat.name} jugando…
              </span>
            ) : (
              <div className="flex gap-2">
                <Button className="h-11 bg-amber-600 px-5 hover:bg-amber-500" onClick={hitCard}>
                  <Sparkles className="size-4" /> Pedir carta
                </Button>
                <Button variant="secondary" className="h-11 px-5" onClick={standHand}>
                  <Check className="size-4 text-emerald-400" /> Plantarse
                </Button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {seats.map((s, idx) => {
              const h = hands[s.id] ?? { cards: [], status: 'playing' };
              const sum = sumHand(h);
              const isTurn = idx === turnIdx && h.status === 'playing';

              return (
                <div key={s.id} className={cn('card space-y-2.5 p-3.5', isTurn && 'ring-2 ring-amber-400')}>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-extrabold text-zinc-100">
                      {s.avatar} {s.name}{' '}
                      <span className="font-mono text-xs text-zinc-400">({totals[s.id] ?? 0} pts)</span>
                    </span>
                    <span
                      className={cn(
                        'rounded-lg px-2 py-0.5 font-mono text-xs font-black',
                        h.status === 'busted'
                          ? 'bg-rose-500/20 text-rose-300'
                          : sum === 7.5
                            ? 'bg-amber-500/25 text-amber-200'
                            : 'bg-surface-3 text-zinc-200',
                      )}
                    >
                      {h.status === 'busted' ? `💥 ${sum} (Pasado)` : sum === 7.5 ? '👑 ¡7 y Media!' : `${sum} pts`}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {h.cards.map((c) => {
                      return (
                        <motion.div
                          key={c.uid}
                          initial={{ rotateY: 90, scale: 0.9 }}
                          animate={{ rotateY: 0, scale: 1 }}
                          className="shrink-0"
                        >
                          <KitCard
                            gameId="siete_media"
                            slot={c.slotKey}
                            label={c.pts === 0.5 ? '½' : String(c.pts)}
                            className="bg-[#fffbeb] text-amber-950 shadow-md select-none"
                          >
                            <div className="flex h-full w-full flex-col items-center justify-between p-1.5">
                              <span className="self-start font-mono text-[9px] leading-none font-black">{c.label}</span>
                              <span className="text-xl leading-none">{c.suit}</span>
                              <span className="self-end font-mono text-[9px] leading-none font-bold text-rose-700">
                                {c.pts === 0.5 ? '½' : c.pts}
                              </span>
                            </div>
                          </KitCard>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
