import { loadDisplayPrefs } from './displayPrefs';

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') {
    void ctx.resume();
  }
  return ctx;
}

export function haptic(pattern: number | number[] = 14) {
  try {
    const prefs = loadDisplayPrefs();
    if (!prefs.hapticsEnabled) return;
    navigator.vibrate?.(pattern);
  } catch {
    // ignore
  }
}

function playTone(
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'triangle',
  gainPeak = 0.18,
) {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime + startOffset;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playVictorySound() {
  const prefs = loadDisplayPrefs();
  haptic([35, 45, 70]);
  if (!prefs.soundEffectsEnabled) return;
  try {
    playTone(523.25, 0.0, 0.18, 'triangle', 0.2);
    playTone(659.25, 0.11, 0.18, 'triangle', 0.2);
    playTone(783.99, 0.22, 0.22, 'triangle', 0.22);
    playTone(1046.5, 0.34, 0.65, 'triangle', 0.25);
    playTone(659.25, 0.34, 0.6, 'sine', 0.12);
    playTone(783.99, 0.34, 0.6, 'sine', 0.12);
  } catch {
    // ignore
  }
}

export function playRouletteTick(high = false) {
  const prefs = loadDisplayPrefs();
  haptic(high ? [25, 30, 40] : 10);
  if (!prefs.soundEffectsEnabled) return;
  try {
    if (high) {
      playTone(880, 0, 0.28, 'triangle', 0.22);
      playTone(1174.66, 0.08, 0.35, 'triangle', 0.22);
    } else {
      playTone(540, 0, 0.055, 'sine', 0.12);
    }
  } catch {
    // ignore
  }
}

export function playTimerBeep(kind: 'tic' | 'warn' | 'urgent' | 'end') {
  try {
    if (kind === 'tic') {
      // Sonido nítido de "tic" de cronómetro para cada segundo de los últimos 10 (10s, 9s, 8s... 1s)
      haptic(22);
      playTone(1150, 0, 0.065, 'triangle', 0.24);
      playTone(760, 0.025, 0.05, 'sine', 0.14);
    } else if (kind === 'warn') {
      haptic(16);
      playTone(660, 0, 0.11, 'sine', 0.2);
    } else if (kind === 'urgent') {
      haptic(28);
      playTone(920, 0, 0.12, 'square', 0.18);
    } else {
      haptic([80, 60, 80, 60, 150]);
      playTone(987.77, 0.0, 0.18, 'sawtooth', 0.22);
      playTone(987.77, 0.22, 0.18, 'sawtooth', 0.22);
      playTone(1318.5, 0.44, 0.5, 'sawtooth', 0.26);
    }
  } catch {
    // ignore
  }
}

export const playWinnerFanfare = playVictorySound;

// ---------------------------------------------------------------------------
// Sonidos de mesa: dados agitándose en la mano y cartas al sacarlas del mazo.
// Se sintetizan con ruido filtrado (sin ficheros de audio).
// ---------------------------------------------------------------------------

let noiseBuf: AudioBuffer | null = null;
function noise(c: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
  const len = Math.floor(c.sampleRate * 0.5);
  noiseBuf = c.createBuffer(1, len, c.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

/** Golpe corto de un dado contra otro o contra la mesa. */
function clack(c: AudioContext, at: number, gainPeak: number, freq: number, dur = 0.035) {
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  bp.Q.value = 6;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gainPeak, at + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(bp);
  bp.connect(g);
  g.connect(c.destination);
  src.start(at, Math.random() * 0.4);
  src.stop(at + dur + 0.02);
  // Un poco de cuerpo de madera/plástico.
  const o = c.createOscillator();
  const og = c.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(freq / 3.2, at);
  og.gain.setValueAtTime(0.0001, at);
  og.gain.exponentialRampToValueAtTime(gainPeak * 0.35, at + 0.002);
  og.gain.exponentialRampToValueAtTime(0.0001, at + dur * 0.8);
  o.connect(og);
  og.connect(c.destination);
  o.start(at);
  o.stop(at + dur + 0.02);
}

/** Dados agitándose en la mano durante `ms` y cayendo sobre la mesa al final. */
export function playDiceShake(ms = 420) {
  const c = getCtx();
  if (!c) return;
  const t0 = c.currentTime + 0.01;
  const shake = Math.max(0.18, ms / 1000 - 0.08);
  // Traqueteo: golpes irregulares, más densos en el centro de la agitación.
  let t = 0;
  while (t < shake) {
    const phase = t / shake;
    clack(c, t0 + t, 0.05 + 0.06 * Math.sin(Math.PI * phase), 2400 + Math.random() * 1800, 0.025);
    t += 0.022 + Math.random() * 0.03;
  }
  // Caída: unos golpes secos más fuertes y unos rebotes.
  const land = t0 + shake;
  const hits = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < hits; i++) {
    clack(c, land + i * (0.035 + Math.random() * 0.03), 0.16 / (1 + i * 0.55), 1500 + Math.random() * 900, 0.05);
  }
}

/** Carta deslizándose del mazo y posándose boca arriba. */
export function playCardDraw() {
  const c = getCtx();
  if (!c) return;
  const at = c.currentTime + 0.01;
  // Deslizamiento: ruido con filtro que sube de tono.
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.4;
  bp.frequency.setValueAtTime(1200, at);
  bp.frequency.exponentialRampToValueAtTime(5200, at + 0.13);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(0.14, at + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
  src.connect(bp);
  bp.connect(g);
  g.connect(c.destination);
  src.start(at, Math.random() * 0.3);
  src.stop(at + 0.18);
  // Golpe suave al dejarla sobre la mesa.
  clack(c, at + 0.15, 0.07, 900 + Math.random() * 300, 0.045);
}
