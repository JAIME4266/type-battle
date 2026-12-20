import type { Biome, PowerUpDef, PropItem, RivalEntry } from './types.ts';

export const ISO = { tileW: 72, tileH: 36 };
export const ARENA_R = 7.8;

export const HOME_ROW = 'ASDFGHJKL';
export const FULL_ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export const SHORT_WORDS = [
  'FIRE', 'BOLT', 'STAR', 'WIND', 'ZERO', 'CODE', 'WAVE', 'APEX', 'DASH', 'GLOW',
  'HERO', 'JAVA', 'NOVA', 'PING', 'RUSH', 'SYNC', 'TYPE', 'VOID', 'ZAP', 'FAST',
  'KEY', 'BYTE', 'RUN', 'HIT', 'WIN', 'ACE', 'PRO', 'MAX', 'FOX', 'ICE', 'OAK', 'SKY', 'SUN'
];

export const BOSS_WORDS = [
  'PHANTOM', 'THUNDER', 'SHADOWS', 'CITADEL', 'CYBORG', 'BLASTER',
  'STRIKER', 'TYPING', 'VICTORY', 'OVERLORD', 'QUANTUM', 'NEBULA'
];

export const LETTER_COLORS: Record<string, string> = {
  A: '#E74C3C', S: '#3498DB', D: '#E67E22', F: '#2ECC71', G: '#9B59B6',
  H: '#E74C3C', J: '#3498DB', K: '#2ECC71', L: '#F39C12', Q: '#1ABC9C',
  W: '#E74C3C', E: '#3498DB', R: '#2ECC71', T: '#E67E22', Y: '#9B59B6',
  U: '#3498DB', I: '#2ECC71', O: '#F39C12', P: '#E74C3C', Z: '#9B59B6',
  X: '#E74C3C', C: '#1ABC9C', V: '#3498DB', B: '#E67E22', N: '#2ECC71', M: '#F39C12'
};

export const BIOMES: Biome[] = [
  {
    name: 'EMERALD MEADOW',
    sky: ['#1a3a6b', '#0e2244', '#0B1D3A'],
    grass: ['#3D8B37', '#3D8B37', '#4CAF50', '#357a30', '#45a040'],
    rim: '#2d5a27',
    outer: '#22441e',
    banner: '#1E3A8A',
    glow: '#7ee3ff',
    firefly: '#a8ff78'
  },
  {
    name: 'SUNSET RUINS',
    sky: ['#5e2a4c', '#8c3b36', '#1f1629'],
    grass: ['#8c6d32', '#9c7c3b', '#7b5f2a', '#a58540', '#85662e'],
    rim: '#63491d',
    outer: '#473314',
    banner: '#B71C1C',
    glow: '#FFD54F',
    firefly: '#ffcc80'
  },
  {
    name: 'NEON NIGHT',
    sky: ['#1a1040', '#2b1055', '#09091f'],
    grass: ['#1f3a5c', '#234269', '#1b314f', '#284a75', '#1d3759'],
    rim: '#182b47',
    outer: '#111e33',
    banner: '#6A1B9A',
    glow: '#29B6F6',
    firefly: '#80deea'
  },
  {
    name: 'VOLCANIC CITADEL',
    sky: ['#3b1212', '#5c1a0e', '#170a0a'],
    grass: ['#3d3535', '#473d3d', '#332c2c', '#52403a', '#3b3230'],
    rim: '#5e2414',
    outer: '#3b150c',
    banner: '#E65100',
    glow: '#ff6e40',
    firefly: '#ff9e80'
  }
];

export const POWERUPS: PowerUpDef[] = [
  { id: 'faster_typing', icon: '⚡', name: 'FASTER TYPING', desc: '+20% speed & bonus score' },
  { id: 'more_health', icon: '❤️', name: 'MORE HEALTH', desc: '+25% max HP & heal' },
  { id: 'double_score', icon: '⭐', name: 'DOUBLE SCORE', desc: 'x2 points on every kill' },
  { id: 'chain_lightning', icon: '🌩️', name: 'CHAIN LIGHTNING', desc: 'Kills zap a nearby foe' },
  { id: 'frost_field', icon: '❄️', name: 'FROST FIELD', desc: 'Slows enemies by 35%' },
  { id: 'energy_shield', icon: '🛡️', name: 'ENERGY SHIELD', desc: 'Blocks 1 hit every wave' }
];

export const PROPS: PropItem[] = [
  { tx: 4, ty: 4, type: 'crate' }, { tx: 12, ty: 4, type: 'crate' },
  { tx: 4, ty: 12, type: 'crate' }, { tx: 12, ty: 12, type: 'crate' },
  { tx: 5, ty: 6, type: 'barrel' }, { tx: 11, ty: 6, type: 'barrel' },
  { tx: 5, ty: 10, type: 'barrel' }, { tx: 11, ty: 10, type: 'barrel' },
  { tx: 2, ty: 8, type: 'bush' }, { tx: 14, ty: 8, type: 'bush' },
  { tx: 8, ty: 2, type: 'bush' }, { tx: 8, ty: 14, type: 'bush' },
  { tx: 3, ty: 5, type: 'bush' }, { tx: 13, ty: 11, type: 'bush' },
  { tx: 1, ty: 8, type: 'banner' }, { tx: 15, ty: 8, type: 'banner' }
];

export const AI_RIVALS: RivalEntry[] = [
  { name: 'TypeMaster', score: 48200 },
  { name: 'KeyBlaster', score: 41500 },
  { name: 'WordWizard', score: 35800 },
  { name: 'LetterNinja', score: 28900 },
  { name: 'QuickFingers', score: 21000 },
  { name: 'TypeBot', score: 15300 },
  { name: 'KeySmasher', score: 9800 },
  { name: 'AlphaKing', score: 6200 }
];
