import type { GameSettings } from './types.ts';

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let sfxGain: GainNode | null = null;
let musicGain: GainNode | null = null;
let audioMuted = false;
let musicTimer: ReturnType<typeof setTimeout> | null = null;
let musicStep = 0;

export function isMuted(): boolean {
  return audioMuted;
}

export function setMuted(muted: boolean, settings: GameSettings): void {
  audioMuted = muted;
  updateAudioGains(settings);
}

export function updateAudioGains(settings: GameSettings): void {
  if (!audioCtx || !masterGain || !sfxGain || !musicGain) return;
  masterGain.gain.value = audioMuted ? 0 : settings.masterVol / 100;
  sfxGain.gain.value = settings.sfxVol / 100;
  musicGain.gain.value = (settings.musicVol / 100) * 0.22;
}

export function ensureAudio(settings: GameSettings): void {
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AudioCtx();
    masterGain = audioCtx.createGain();
    sfxGain = audioCtx.createGain();
    musicGain = audioCtx.createGain();
    sfxGain.connect(masterGain);
    musicGain.connect(masterGain);
    masterGain.connect(audioCtx.destination);
    updateAudioGains(settings);
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
}

export function playTone(
  freq: number,
  endFreq: number,
  dur: number,
  vol = 0.3,
  type: OscillatorType = 'sine',
  startDelay = 0,
  targetBus: GainNode | null = null
): void {
  if (audioMuted || !audioCtx || !sfxGain) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(targetBus ?? sfxGain);
    osc.type = type;
    const t = audioCtx.currentTime + startDelay;
    osc.frequency.setValueAtTime(Math.max(40, freq), t);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch {
    // ignore transient WebAudio scheduling errors
  }
}

export function playLaser(s: GameSettings): void {
  ensureAudio(s);
  playTone(820, 180, 0.16, 0.22, 'sawtooth');
  playTone(1240, 420, 0.09, 0.1, 'triangle');
}

export function playEnemyPop(s: GameSettings, isCrit = false): void {
  ensureAudio(s);
  playTone(isCrit ? 420 : 300, 90, 0.14, 0.3, 'square');
  playTone(isCrit ? 760 : 520, 220, 0.12, 0.22, 'sine', 0.02);
}

export function playShieldBreak(s: GameSettings): void {
  ensureAudio(s);
  playTone(900, 220, 0.22, 0.28, 'triangle');
  playTone(1300, 600, 0.16, 0.16, 'sine', 0.03);
}

export function playLightning(s: GameSettings): void {
  ensureAudio(s);
  playTone(1100, 300, 0.18, 0.22, 'sawtooth');
  playTone(680, 180, 0.15, 0.18, 'square', 0.04);
}

export function playNova(s: GameSettings): void {
  ensureAudio(s);
  playTone(220, 65, 0.5, 0.45, 'sawtooth');
  playTone(440, 880, 0.32, 0.25, 'triangle');
  playTone(660, 1320, 0.28, 0.18, 'sine', 0.08);
}

export function playMiss(s: GameSettings): void {
  ensureAudio(s);
  playTone(185, 135, 0.14, 0.18, 'square');
}

export function playDamage(s: GameSettings): void {
  ensureAudio(s);
  playTone(150, 75, 0.28, 0.4, 'sawtooth');
}

export function playBossWarning(s: GameSettings): void {
  ensureAudio(s);
  [180, 220, 180, 140].forEach((f, i) => playTone(f, f * 0.92, 0.24, 0.28, 'sawtooth', i * 0.2));
}

export function playComboChime(s: GameSettings, combo: number): void {
  ensureAudio(s);
  const freqs = [523, 587, 659, 784, 880, 1047, 1175];
  const f = freqs[Math.min(Math.max(0, combo - 2), freqs.length - 1)];
  playTone(f, f * 1.25, 0.18, 0.2, 'sine');
}

export function playLevelUp(s: GameSettings): void {
  ensureAudio(s);
  [523, 659, 784, 1047, 1319].forEach((f, i) => playTone(f, f, 0.16, 0.28, 'triangle', i * 0.09));
}

export function playUIClick(s: GameSettings): void {
  ensureAudio(s);
  playTone(460, 520, 0.07, 0.12, 'sine');
}

export function playWaveClear(s: GameSettings): void {
  ensureAudio(s);
  [392, 523, 659, 784].forEach((f, i) => playTone(f, f * 1.15, 0.22, 0.26, 'triangle', i * 0.12));
}

export function startMusicLoop(
  getContext: () => { isPlaying: boolean; hasBoss: boolean; combo: number; wave: number; settings: GameSettings }
): void {
  stopMusicLoop();
  const bassNotes = [110, 110, 130.8, 110, 146.8, 130.8, 98, 123.5];
  const leadNotes = [440, 523.3, 659.3, 587.3, 523.3, 440, 392, 493.9];
  const bossBass = [98, 98, 103.8, 98, 116.5, 98, 87.3, 98];

  const tick = () => {
    const info = getContext();
    if (info.isPlaying && audioCtx && musicGain && !audioMuted && info.settings.musicVol > 0) {
      const bFreq = (info.hasBoss ? bossBass : bassNotes)[musicStep % 8];
      playTone(bFreq, bFreq * 0.98, 0.19, 0.28, 'triangle', 0, musicGain);
      if (musicStep % 2 === 0 || info.hasBoss || info.combo >= 6) {
        const lFreq = leadNotes[(musicStep * 2 + info.wave) % leadNotes.length];
        playTone(lFreq, lFreq, 0.11, info.hasBoss ? 0.16 : 0.1, 'sine', 0.03, musicGain);
      }
      musicStep++;
    }
    const tempo = info.hasBoss ? 175 : Math.max(185, 250 - Math.min(info.combo, 12) * 4);
    musicTimer = setTimeout(tick, tempo);
  };
  musicTimer = setTimeout(tick, 200);
}

export function stopMusicLoop(): void {
  if (musicTimer) {
    clearTimeout(musicTimer);
    musicTimer = null;
  }
}
