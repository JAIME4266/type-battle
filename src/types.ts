export type GameState = 'loading' | 'menu' | 'playing' | 'paused' | 'levelup' | 'gameover';
export type TypingMode = 'homerow' | 'alpha' | 'words';
export type QualityLevel = 'low' | 'medium' | 'high';
export type EnemyKind = 'blob' | 'sprinter' | 'tank' | 'boss';

export interface GameSettings {
  showLetters: boolean;
  autoReload: boolean;
  difficulty: number; // 0 = Easy, 1 = Med, 2 = Hard
  particles: boolean;
  shake: boolean;
  masterVol: number;
  sfxVol: number;
  musicVol: number;
  quality: QualityLevel;
  touchControls: boolean;
  typingMode: TypingMode;
}

export interface Biome {
  name: string;
  sky: [string, string, string];
  grass: string[];
  rim: string;
  outer: string;
  banner: string;
  glow: string;
  firefly: string;
}

export interface PowerUpDef {
  id: string;
  icon: string;
  name: string;
  desc: string;
}

export interface Player {
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  xpToNext: number;
  score: number;
  combo: number;
  maxCombo: number;
  speed: number;
  name: string;
  powerups: string[];
  shieldActive: boolean;
  novaCharge: number; // 0..100
  facing: number;
  bounceT: number;
  invincible: number;
  totalKills: number;
  keysPressed: number;
  keysCorrect: number;
  muzzleT: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  isBoss: boolean;
  word: string;
  progress: number;
  letter: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  scale: number;
  eyeColor: string;
  wobble: number;
  hitFlash: number;
  dying: boolean;
  deathT: number;
  deathDur: number;
}

export interface WaveState {
  current: number;
  total: number;
  killed: number;
  spawned: number;
  bossSpawned: boolean;
  nextSpawn: number;
  interval: number;
  maxActive: number;
  bannerT: number;
}

export interface Laser {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  color: string;
  width: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

export interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  color: string;
}

export interface Firefly {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
}

export interface PropItem {
  tx: number;
  ty: number;
  type: 'crate' | 'barrel' | 'bush' | 'banner';
}

export interface RivalEntry {
  name: string;
  score: number;
  isPlayer?: boolean;
}

export interface PokiSDKInterface {
  init: () => Promise<void>;
  gameLoadingFinished: () => void;
  gameplayStart: () => void;
  gameplayStop: () => void;
  commercialBreak: () => Promise<void>;
  rewardedBreak: () => Promise<boolean>;
  movePill: (topPercent: number, topPx: number) => void;
}

export interface CrazyGamesAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error?: unknown) => void;
}

export interface CrazyGamesSDKInterface {
  init: () => Promise<void>;
  game: {
    loadingStart?: () => void;
    loadingStop?: () => void;
    gameplayStart: () => void;
    gameplayStop: () => void;
    happytime?: () => void;
  };
  ad: {
    requestAd: (type: 'midgame' | 'rewarded', callbacks?: CrazyGamesAdCallbacks) => void;
  };
}

declare global {
  interface Window {
    PokiSDK?: PokiSDKInterface;
    CrazyGames?: {
      SDK?: CrazyGamesSDKInterface;
    };
  }
}
