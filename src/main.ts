import './styles.css';
import type {
  Biome,
  Enemy,
  EnemyKind,
  Firefly,
  GameSettings,
  GameState,
  Laser,
  Particle,
  Player,
  PropItem,
  QualityLevel,
  RivalEntry,
  Shockwave,
  TypingMode,
  WaveState
} from './types.ts';
import { storage } from './storage.ts';
import {
  initSDK,
  sdkCommercialBreak,
  sdkConfigureAudio,
  sdkGameplayStart,
  sdkGameplayStop,
  sdkLoadingFinished,
  sdkMovePill,
  sdkRewardedBreak
} from './sdk.ts';
import {
  AI_RIVALS,
  ARENA_R,
  BIOMES,
  BOSS_WORDS,
  FULL_ALPHA,
  HOME_ROW,
  ISO,
  LETTER_COLORS,
  POWERUPS,
  PROPS,
  SHORT_WORDS
} from './config.ts';
import {
  ensureAudio,
  isMuted,
  playBossWarning,
  playComboChime,
  playDamage,
  playEnemyPop,
  playLaser,
  playLevelUp,
  playLightning,
  playMiss,
  playNova,
  playShieldBreak,
  playUIClick,
  playWaveClear,
  setMuted,
  startMusicLoop,
  stopMusicLoop,
  updateAudioGains
} from './audio.ts';

// ═══════════════════════════════════════════════════════════
// GAME STATE & SETTINGS
// ═══════════════════════════════════════════════════════════
let state: GameState = 'loading';

const settings: GameSettings = {
  showLetters: storage.get('showLetters', true),
  autoReload: storage.get('autoReload', true),
  difficulty: storage.get('difficulty', 1),
  particles: storage.get('particles', true),
  shake: storage.get('shake', true),
  masterVol: storage.get('masterVol', 70),
  sfxVol: storage.get('sfxVol', 80),
  musicVol: storage.get('musicVol', 40),
  quality: storage.get<QualityLevel>('quality', 'medium'),
  touchControls: storage.get('touchControls', true),
  typingMode: storage.get<TypingMode>('typingMode', 'homerow')
};

function saveSettings(): void {
  (Object.keys(settings) as Array<keyof GameSettings>).forEach((k) => {
    storage.set(k, settings[k]);
  });
}

// ═══════════════════════════════════════════════════════════
// CANVAS SETUP & ISOMETRIC PROJECTION
// ═══════════════════════════════════════════════════════════
const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;

function resizeCanvas(): void {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

const HERO_POS = { x: 11.8, y: 11.8 };

function worldToScreen(wx: number, wy: number, wz = 0): { x: number; y: number } {
  const originY = Math.max(40, canvas.height * 0.44 - 8 * ISO.tileH);
  return {
    x: ((wx - wy) * ISO.tileW) / 2 + canvas.width / 2,
    y: ((wx + wy) * ISO.tileH) / 2 - wz * 28 + originY
  };
}

function getCurrentBiome(): Biome {
  const idx = Math.floor((Math.max(1, wave.current) - 1) / 2) % BIOMES.length;
  return BIOMES[idx];
}

// ═══════════════════════════════════════════════════════════
// PLAYER
// ═══════════════════════════════════════════════════════════
const player: Player = {
  x: HERO_POS.x, y: HERO_POS.y, z: 0,
  hp: 100, maxHp: 100,
  level: 1, xp: 0, xpToNext: 90,
  score: 0, combo: 0, maxCombo: 0,
  speed: 4.2, name: storage.get('playerName', 'JD'),
  powerups: [],
  shieldActive: false,
  novaCharge: 0,
  facing: 0,
  bounceT: 0,
  invincible: 0,
  totalKills: 0,
  keysPressed: 0,
  keysCorrect: 0,
  muzzleT: 0
};

function resetPlayer(): void {
  player.x = HERO_POS.x; player.y = HERO_POS.y; player.z = 0;
  player.hp = 100; player.maxHp = 100;
  player.level = 1; player.xp = 0; player.xpToNext = 90;
  player.score = 0; player.combo = 0; player.maxCombo = 0;
  player.powerups = [];
  player.shieldActive = false;
  player.novaCharge = 0;
  player.speed = 4.2;
  player.bounceT = 0;
  player.invincible = 0;
  player.totalKills = 0;
  player.keysPressed = 0;
  player.keysCorrect = 0;
  player.muzzleT = 0;
}

// ═══════════════════════════════════════════════════════════
// ENEMIES & WAVES
// ═══════════════════════════════════════════════════════════
let enemies: Enemy[] = [];
let nextEnemyId = 1;
let hitstopT = 0;

const wave: WaveState = {
  current: 1,
  total: 14,
  killed: 0,
  spawned: 0,
  bossSpawned: false,
  nextSpawn: 0,
  interval: 2100,
  maxActive: 8,
  bannerT: 0
};

function getWaveTarget(waveNum: number): number {
  return 10 + waveNum * 4;
}

function showWaveBanner(title: string, sub: string): void {
  const el = document.getElementById('wave-banner');
  const titleEl = document.getElementById('wave-banner-title');
  const subEl = document.getElementById('wave-banner-sub');
  if (!el || !titleEl || !subEl) return;
  titleEl.textContent = title;
  subEl.textContent = sub;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2100);
}

function resetWave(): void {
  wave.current = 1;
  wave.total = getWaveTarget(1);
  wave.killed = 0;
  wave.spawned = 0;
  wave.bossSpawned = false;
  wave.nextSpawn = 0;
  wave.interval = 2100;
  wave.maxActive = 8;
  enemies = [];
  showWaveBanner('WAVE 1', getCurrentBiome().name);
}

function pickEnemyText(isBoss = false): string {
  if (isBoss) {
    return BOSS_WORDS[Math.floor(Math.random() * BOSS_WORDS.length)];
  }
  const used = enemies.filter((e) => !e.dying).map((e) => e.letter[0]);
  if (settings.typingMode === 'words') {
    const availWords = SHORT_WORDS.filter((w) => !used.includes(w[0]));
    const pool = availWords.length ? availWords : SHORT_WORDS;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  const set = settings.typingMode === 'alpha' ? FULL_ALPHA : HOME_ROW;
  const avail = set.split('').filter((l) => !used.includes(l));
  if (avail.length === 0) return set[Math.floor(Math.random() * set.length)];
  return avail[Math.floor(Math.random() * avail.length)];
}

function spawnEnemy(now: number, forceBoss = false): void {
  if (!forceBoss && enemies.filter((e) => !e.dying).length >= wave.maxActive) return;

  // Front-row theater arc: spawn across Left → Back/Top → Right edges so no enemy hides behind the keyboard bar
  const arcCenter = -Math.PI * 0.75;
  const arcSpread = forceBoss ? Math.PI * 0.4 : Math.PI * 1.05;
  const angle = arcCenter + (Math.random() - 0.5) * arcSpread;
  const r = forceBoss ? 6.6 : 6.2 + Math.random() * 0.8;
  const diff = settings.difficulty;

  let kind: EnemyKind = 'blob';
  if (forceBoss) {
    kind = 'boss';
  } else {
    const roll = Math.random();
    if (wave.current >= 2 && roll < 0.22) kind = 'sprinter';
    else if (wave.current >= 1 && roll > 0.8) kind = 'tank';
  }

  const word = pickEnemyText(kind === 'boss');
  const isWord = word.length > 1;
  let hp = isWord ? word.length : Math.max(1, Math.ceil(diff * 0.8 + wave.current * 0.35));
  let speed = 0.75 + diff * 0.38 + wave.current * 0.08;
  let scale = 1.08;
  let eyeColor = Math.random() > 0.5 ? '#ff4444' : '#44ff44';

  if (kind === 'sprinter') {
    hp = isWord ? Math.max(2, word.length - 1) : 1;
    speed *= 1.55;
    scale = 0.88;
    eyeColor = '#00e5ff';
  } else if (kind === 'tank') {
    hp = isWord ? word.length + 1 : hp + 2;
    speed *= 0.68;
    scale = 1.32;
    eyeColor = '#ffab00';
  } else if (kind === 'boss') {
    hp = word.length;
    speed = 0.52 + diff * 0.16;
    scale = 1.85;
    eyeColor = '#ff1744';
  }

  enemies.push({
    id: nextEnemyId++,
    kind,
    isBoss: kind === 'boss',
    word,
    progress: 0,
    letter: word[0],
    x: 8 + Math.cos(angle) * r,
    y: 8 + Math.sin(angle) * r,
    hp,
    maxHp: hp,
    speed,
    scale,
    eyeColor,
    wobble: Math.random() * Math.PI * 2,
    hitFlash: 0,
    dying: false,
    deathT: 0,
    deathDur: kind === 'boss' ? 0.9 : 0.45
  });

  if (forceBoss) {
    wave.bossSpawned = true;
    playBossWarning(settings);
    showWaveBanner('⚠ BOSS INCOMING!', 'TYPE "' + word + '" TO DEFEAT!');
  } else {
    wave.spawned++;
    wave.nextSpawn = now + wave.interval * (0.72 + Math.random() * 0.5);
  }
}

// ═══════════════════════════════════════════════════════════
// VISUAL EFFECTS
// ═══════════════════════════════════════════════════════════
let lasers: Laser[] = [];
let particles: Particle[] = [];
let shockwaves: Shockwave[] = [];
const screenShake = { x: 0, y: 0, t: 0, intensity: 5 };
let fireflies: Firefly[] = [];
let menuTime = 0;

function initFireflies(): void {
  fireflies = [];
  for (let i = 0; i < 28; i++) {
    fireflies.push({
      x: Math.random(),
      y: Math.random(),
      r: 1.5 + Math.random() * 2.5,
      vx: (Math.random() - 0.5) * 0.025,
      vy: -0.01 - Math.random() * 0.02,
      phase: Math.random() * Math.PI * 2
    });
  }
}
initFireflies();

function fireLaserVisual(px: number, py: number, ex: number, ey: number, color = '#29B6F6', width = 4): void {
  lasers.push({ x1: px, y1: py, x2: ex, y2: ey, life: 1, color, width });
}

function spawnParticles(x: number, y: number, color: string, count: number): void {
  if (!settings.particles) return;
  const qMult = settings.quality === 'low' ? 0.45 : settings.quality === 'high' ? 1.3 : 1;
  const total = Math.max(2, Math.floor(count * qMult));
  for (let i = 0; i < total; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 1.4 + Math.random() * 4.8;
    particles.push({
      x, y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 1.2,
      life: 1,
      color,
      size: 2.2 + Math.random() * 5
    });
  }
}

function spawnShockwave(x: number, y: number, color: string, maxR = 140): void {
  shockwaves.push({ x, y, r: 8, maxR, life: 1, color });
}

function doScreenShake(intensity: number): void {
  if (!settings.shake) return;
  screenShake.t = 0.25;
  screenShake.intensity = Math.max(screenShake.intensity * (screenShake.t > 0 ? 0.5 : 0), intensity);
}

function showFloatingPopup(sx: number, sy: number, text: string, cls = ''): void {
  const el = document.createElement('div');
  el.className = 'combo-popup ' + cls;
  el.textContent = text;
  el.style.left = sx - 40 + 'px';
  el.style.top = sy - 26 + 'px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 850);
}

function flashKey(letter: string, success: boolean): void {
  const el = document.querySelector<HTMLElement>('.key-cap[data-key="' + letter + '"]');
  if (!el) return;
  el.classList.add('active');
  if (!success) el.style.background = '#E74C3C';
  setTimeout(() => {
    el.classList.remove('active');
    el.style.background = '';
  }, 200);
}

function flashScreen(color: string, dur: number): void {
  const el = document.getElementById('screen-flash');
  if (!el) return;
  el.style.background = color;
  el.style.opacity = '1';
  setTimeout(() => { el.style.opacity = '0'; }, dur);
}

// ═══════════════════════════════════════════════════════════
// INPUT & DYNAMIC KEY BAR
// ═══════════════════════════════════════════════════════════
function renderKeyBar(): void {
  const bar = document.getElementById('key-bar');
  if (!bar) return;
  bar.innerHTML = '';

  const hint = document.getElementById('key-hint');
  if (settings.typingMode === 'homerow') {
    if (hint) hint.textContent = '⌨ Type A–L • Space = Cyber Nova at 90%+!';
  } else if (settings.typingMode === 'alpha') {
    if (hint) hint.textContent = '⌨ Full Alphabet (A–Z) • Space = Cyber Nova at 90%+!';
  } else {
    if (hint) hint.textContent = '⌨ Type the full word • Space = Cyber Nova at 90%+!';
  }

  let keysToShow = HOME_ROW.split('');
  if (settings.typingMode !== 'homerow' && state === 'playing') {
    const needed = [...new Set(enemies.filter((e) => !e.dying).map((e) => e.letter))].slice(0, 9);
    keysToShow = needed.length ? needed : ['T', 'Y', 'P', 'E'];
  }

  keysToShow.forEach((ch) => {
    const div = document.createElement('div');
    div.className = 'key-cap';
    div.dataset.key = ch;
    div.textContent = ch;
    const fn = (e: Event) => {
      e.preventDefault();
      if (state === 'playing') {
        ensureAudio(settings);
        handleTyping(ch);
      }
    };
    div.addEventListener('click', fn);
    div.addEventListener('touchstart', fn, { passive: false });
    bar.appendChild(div);
  });
}

function updateKeyBarTargets(): void {
  const needed = new Set(enemies.filter((e) => !e.dying).map((e) => e.letter));
  document.querySelectorAll<HTMLElement>('.key-cap').forEach((el) => {
    el.classList.toggle('target', needed.has(el.dataset.key ?? ''));
  });
}

document.addEventListener('keydown', (e: KeyboardEvent) => {
  if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
  if (state === 'playing') {
    const k = e.key;
    if (k === 'Escape') {
      pauseGame();
      return;
    }
    if (k === ' ') {
      e.preventDefault();
      if (player.novaCharge >= 90) triggerNova();
      return;
    }
    const letter = k.toUpperCase();
    const valid = settings.typingMode === 'homerow' ? HOME_ROW.includes(letter) : /^[A-Z]$/.test(letter);
    if (valid && letter.length === 1) {
      ensureAudio(settings);
      handleTyping(letter);
      e.preventDefault();
    }
  } else if (state === 'paused' && e.key === 'Escape') {
    resumeGame();
  }
});

// ═══════════════════════════════════════════════════════════
// TYPING COMBAT, CHAIN LIGHTNING & CYBER NOVA (90%+)
// ═══════════════════════════════════════════════════════════
function handleTyping(letter: string): void {
  player.keysPressed++;
  const matching = enemies.filter((e) => !e.dying && e.letter === letter);

  if (matching.length === 0) {
    flashKey(letter, false);
    flashScreen('rgba(231,76,60,0.22)', 170);
    player.combo = 0;
    playMiss(settings);
    updateHUD();
    return;
  }

  player.keysCorrect++;
  const target = matching.reduce((a, b) => {
    if (a.isBoss && !b.isBoss) return a;
    if (b.isBoss && !a.isBoss) return b;
    const da = Math.hypot(a.x - player.x, a.y - player.y);
    const db = Math.hypot(b.x - player.x, b.y - player.y);
    return db < da ? b : a;
  });

  flashKey(letter, true);
  player.facing = Math.atan2(target.y - player.y, target.x - player.x);
  player.muzzleT = 0.08;

  const pPos = worldToScreen(player.x, player.y, 0.55);
  const ePos = worldToScreen(target.x, target.y, 0.55);
  const isWordEnemy = target.word.length > 1;
  const laserColor = target.isBoss ? '#ff6e40' : target.kind === 'sprinter' ? '#00e5ff' : '#29B6F6';
  fireLaserVisual(pPos.x, pPos.y, ePos.x, ePos.y, laserColor, target.isBoss ? 6 : 4);
  playLaser(settings);

  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const d = Math.max(0.1, Math.hypot(dx, dy));
  const kb = target.isBoss ? 0.14 : target.kind === 'tank' ? 0.2 : 0.35;
  target.x += (dx / d) * kb;
  target.y += (dy / d) * kb;
  target.hitFlash = 0.12;

  if (isWordEnemy) {
    target.progress++;
    target.hp = Math.max(0, target.word.length - target.progress);
    target.letter = target.word[target.progress] || target.word[target.word.length - 1];
    spawnParticles(ePos.x, ePos.y, laserColor, 5);
  } else {
    target.hp--;
    if (target.hp > 0 && target.kind === 'tank') {
      playShieldBreak(settings);
      showFloatingPopup(ePos.x, ePos.y, 'CRACK!', 'info');
    }
  }

  if (target.hp <= 0) {
    killEnemy(target);
  } else {
    updateHUD();
  }
}

function killEnemy(enemy: Enemy, fromChain = false): void {
  if (enemy.dying) return;
  enemy.dying = true;
  enemy.deathT = 0;

  player.combo++;
  if (player.combo > player.maxCombo) player.maxCombo = player.combo;
  player.totalKills++;
  if (!enemy.isBoss) wave.killed++;

  const mult = player.powerups.includes('double_score') ? 2 : 1;
  const speedBonus = player.powerups.includes('faster_typing') ? 1.2 : 1;
  const kindBonus = enemy.isBoss ? 5 : enemy.kind === 'tank' ? 2 : enemy.kind === 'sprinter' ? 1.5 : 1;
  const combo = Math.max(1, player.combo);
  const gained = Math.floor(100 * wave.current * kindBonus * Math.min(combo, 12) * 0.45 * mult * speedBonus);
  player.score += gained;

  player.xp += enemy.isBoss ? 65 : Math.round(12 + Math.min(combo, 10));
  player.novaCharge = Math.min(100, player.novaCharge + (enemy.isBoss ? 35 : fromChain ? 4 : 10));

  hitstopT = enemy.isBoss ? 0.055 : 0.022;
  doScreenShake(enemy.isBoss ? 12 : 4);

  const ePos = worldToScreen(enemy.x, enemy.y);
  spawnParticles(ePos.x, ePos.y, enemy.eyeColor, enemy.isBoss ? 32 : 14);
  spawnParticles(ePos.x, ePos.y, '#fff', enemy.isBoss ? 14 : 5);
  spawnShockwave(ePos.x, ePos.y, enemy.eyeColor, enemy.isBoss ? 160 : 52);

  if (enemy.isBoss) {
    showFloatingPopup(ePos.x, ePos.y, 'BOSS DOWN! +' + gained, 'crit');
  } else if (player.combo >= 3) {
    showFloatingPopup(ePos.x, ePos.y, player.combo + 'x  +' + gained);
  } else {
    showFloatingPopup(ePos.x, ePos.y, '+' + gained, 'info');
  }

  if (player.combo >= 2) playComboChime(settings, player.combo);
  playEnemyPop(settings, enemy.isBoss || player.combo >= 5);

  if (!fromChain && player.powerups.includes('chain_lightning')) {
    const others = enemies.filter((e) => !e.dying && e.id !== enemy.id);
    if (others.length) {
      const nearest = others.reduce((a, b) =>
        Math.hypot(a.x - enemy.x, a.y - enemy.y) < Math.hypot(b.x - enemy.x, b.y - enemy.y) ? a : b
      );
      if (Math.hypot(nearest.x - enemy.x, nearest.y - enemy.y) < 5.5) {
        const nPos = worldToScreen(nearest.x, nearest.y, 0.5);
        fireLaserVisual(ePos.x, ePos.y, nPos.x, nPos.y, '#ffd54f', 3.5);
        playLightning(settings);
        nearest.hp -= 1;
        if (nearest.word.length > 1) {
          nearest.progress = Math.min(nearest.word.length, nearest.progress + 1);
          nearest.letter = nearest.word[nearest.progress] || nearest.word[nearest.word.length - 1];
        }
        nearest.hitFlash = 0.14;
        if (nearest.hp <= 0) killEnemy(nearest, true);
      }
    }
  }

  checkLevelUp();
  updateHUD();

  if (wave.current >= 2 && !wave.bossSpawned && wave.killed >= wave.total - 1 && !enemies.some((e) => e.isBoss && !e.dying)) {
    setTimeout(() => {
      if (state === 'playing') spawnEnemy(performance.now(), true);
    }, 600);
    return;
  }

  const bossCleared = wave.current < 2 || wave.bossSpawned;
  if (wave.killed >= wave.total && bossCleared && enemies.every((e) => e.dying)) {
    setTimeout(() => {
      if (state === 'playing') nextWave();
    }, 1600);
  }
}

function triggerNova(): void {
  if (player.novaCharge < 90 || state !== 'playing') return;
  player.novaCharge = 0;
  const pPos = worldToScreen(player.x, player.y);
  spawnShockwave(pPos.x, pPos.y, '#FFC107', 260);
  spawnShockwave(pPos.x, pPos.y, '#29B6F6', 180);
  spawnParticles(pPos.x, pPos.y, '#FFC107', 28);
  flashScreen('rgba(255,193,7,0.32)', 240);
  doScreenShake(12);
  playNova(settings);
  showFloatingPopup(pPos.x, pPos.y, 'CYBER NOVA!', 'crit');

  enemies.forEach((e) => {
    if (e.dying) return;
    if (e.isBoss) {
      e.progress = Math.min(e.word.length, e.progress + 2);
      e.hp = Math.max(0, e.word.length - e.progress);
      e.letter = e.word[e.progress] || e.word[e.word.length - 1];
      e.hitFlash = 0.25;
      if (e.hp <= 0) killEnemy(e, true);
    } else {
      killEnemy(e, true);
    }
  });
  updateHUD();
}

function checkLevelUp(): void {
  if (player.xp >= player.xpToNext) {
    player.xp -= player.xpToNext;
    player.level++;
    player.xpToNext = Math.floor(player.xpToNext * 1.35);
    openLevelUp();
    playLevelUp(settings);
  }
}

function nextWave(): void {
  wave.current++;
  wave.total = getWaveTarget(wave.current);
  wave.killed = 0;
  wave.spawned = 0;
  wave.bossSpawned = false;
  wave.interval = Math.max(950, 2100 - wave.current * 140);
  wave.maxActive = Math.min(10, 8 + Math.floor(wave.current / 3));
  if (player.powerups.includes('energy_shield')) player.shieldActive = true;
  playWaveClear(settings);
  showWaveBanner('WAVE ' + wave.current, getCurrentBiome().name);
  updateHUD();
}

document.getElementById('btn-crosshair')?.addEventListener('click', () => {
  if (state !== 'playing') return;
  ensureAudio(settings);
  if (player.novaCharge >= 90) {
    triggerNova();
    return;
  }
  const pPos = worldToScreen(player.x, player.y);
  playMiss(settings);
  showFloatingPopup(pPos.x, pPos.y, 'NEED 90% NOVA! (' + Math.floor(player.novaCharge) + '%)', 'info');
});

// ═══════════════════════════════════════════════════════════
// UPDATE LOOP
// ═══════════════════════════════════════════════════════════
let gameTime = 0;

function updatePlayer(dt: number): void {
  player.x = HERO_POS.x;
  player.y = HERO_POS.y;
  player.bounceT += dt * 4.5;
  if (player.invincible > 0) player.invincible -= dt;
  if (player.muzzleT > 0) player.muzzleT -= dt;
}

function updateEnemies(dt: number, now: number): void {
  if (wave.spawned < wave.total && now > wave.nextSpawn) {
    spawnEnemy(now, false);
  }
  const frostMult = player.powerups.includes('frost_field') ? 0.65 : 1;

  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    e.wobble += dt * (e.kind === 'sprinter' ? 6 : 3.2);
    if (e.hitFlash > 0) e.hitFlash -= dt;

    if (e.dying) {
      e.deathT += dt;
      if (e.deathT >= e.deathDur) enemies.splice(i, 1);
      continue;
    }

    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.55) {
      e.x += (dx / dist) * e.speed * frostMult * dt;
      e.y += (dy / dist) * e.speed * frostMult * dt;
    }

    if (dist < (e.isBoss ? 1.15 : 0.85) && player.invincible <= 0) {
      if (player.shieldActive) {
        player.shieldActive = false;
        player.invincible = 1.4;
        const pPos = worldToScreen(player.x, player.y);
        spawnShockwave(pPos.x, pPos.y, '#29B6F6', 90);
        showFloatingPopup(pPos.x, pPos.y, 'SHIELD BLOCKED!', 'info');
        playShieldBreak(settings);
        updateHUD();
        continue;
      }
      const dmg = (e.isBoss ? 22 : 10) + settings.difficulty * 5;
      player.hp = Math.max(0, player.hp - dmg);
      player.combo = 0;
      player.invincible = 1.5;
      doScreenShake(9);
      flashScreen('rgba(231,76,60,0.42)', 280);
      playDamage(settings);
      updateHUD();
      if (player.hp <= 0) {
        openGameOver();
        return;
      }
    }
  }
}

function updateEffects(dt: number): void {
  for (let i = lasers.length - 1; i >= 0; i--) {
    lasers[i].life -= dt * 6.5;
    if (lasers[i].life <= 0) lasers.splice(i, 1);
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.14;
    p.life -= dt * 2.2;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.r += (sw.maxR - sw.r) * Math.min(1, dt * 8);
    sw.life -= dt * 2.4;
    if (sw.life <= 0) shockwaves.splice(i, 1);
  }
  if (screenShake.t > 0) {
    screenShake.t -= dt;
    const intensity = screenShake.intensity * Math.max(0, screenShake.t / 0.25);
    screenShake.x = (Math.random() - 0.5) * intensity * 2;
    screenShake.y = (Math.random() - 0.5) * intensity * 2;
  } else {
    screenShake.x = 0;
    screenShake.y = 0;
  }
  fireflies.forEach((f) => {
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.phase += dt * 3;
    if (f.y < -0.05) { f.y = 1.05; f.x = Math.random(); }
    if (f.x < -0.05) f.x = 1.05;
    if (f.x > 1.05) f.x = -0.05;
  });
}

function updateTimer(dt: number): void {
  gameTime += dt;
  const m = Math.floor(gameTime / 60).toString().padStart(2, '0');
  const s = Math.floor(gameTime % 60).toString().padStart(2, '0');
  const el = document.getElementById('timer-display');
  if (el) el.textContent = m + ':' + s;
}

function updateHUD(): void {
  const hpPct = (player.hp / player.maxHp) * 100;
  const hpBar = document.getElementById('hp-bar');
  if (hpBar) {
    hpBar.style.width = hpPct + '%';
    hpBar.style.background =
      hpPct > 50
        ? 'linear-gradient(90deg,#27AE60,#2ECC71)'
        : hpPct > 25
          ? 'linear-gradient(90deg,#F39C12,#FFC107)'
          : 'linear-gradient(90deg,#C0392B,#E74C3C)';
  }
  const hpLabel = document.getElementById('hp-label');
  if (hpLabel) hpLabel.textContent = 'HP ' + player.hp + '/' + player.maxHp;
  const lvBadge = document.getElementById('lv-badge');
  if (lvBadge) lvBadge.textContent = 'Lv. ' + player.level;
  const nameHud = document.getElementById('player-name-hud');
  if (nameHud) nameHud.textContent = player.name || 'JD';
  const waveDisp = document.getElementById('wave-display');
  if (waveDisp) waveDisp.textContent = wave.killed + ' / ' + wave.total;
  const scoreDisp = document.getElementById('score-display');
  if (scoreDisp) scoreDisp.textContent = player.score.toLocaleString();
  const xpBar = document.getElementById('xp-bar');
  if (xpBar) xpBar.style.width = Math.min(100, (player.xp / player.xpToNext) * 100) + '%';
  const shieldBadge = document.getElementById('shield-badge');
  if (shieldBadge) shieldBadge.classList.toggle('active', player.shieldActive);

  const btnX = document.getElementById('btn-crosshair') as HTMLElement | null;
  const novaLbl = document.getElementById('nova-label');
  const ready = player.novaCharge >= 90;
  if (btnX) {
    btnX.classList.toggle('nova-ready', ready);
    btnX.textContent = ready ? '💥' : '⊕';
    btnX.style.opacity = ready ? '1' : '0.55';
  }
  if (novaLbl) {
    novaLbl.textContent = ready ? 'NOVA READY! (' + Math.floor(player.novaCharge) + '%)' : 'NOVA ' + Math.floor(player.novaCharge) + '%';
    novaLbl.classList.toggle('ready', ready);
  }

  const boss = enemies.find((e) => e.isBoss && !e.dying);
  const bossWrap = document.getElementById('boss-bar-wrap');
  if (bossWrap) {
    bossWrap.classList.toggle('active', Boolean(boss));
    if (boss) {
      const bName = document.getElementById('boss-name');
      const bProg = document.getElementById('boss-word-progress');
      const bFill = document.getElementById('boss-bar-fill');
      if (bName) bName.textContent = '⚠ BOSS: ' + boss.word;
      if (bProg) bProg.textContent = boss.progress + '/' + boss.word.length;
      if (bFill) bFill.style.width = (boss.hp / boss.maxHp) * 100 + '%';
    }
  }

  if (settings.typingMode !== 'homerow') renderKeyBar();
  updateKeyBarTargets();
}

// ═══════════════════════════════════════════════════════════
// RENDERING
// ═══════════════════════════════════════════════════════════
function renderBackground(biome: Biome): void {
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, biome.sky[0]);
  grad.addColorStop(0.55, biome.sky[1]);
  grad.addColorStop(1, biome.sky[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  const drift = (menuTime * 8) % canvas.width;
  ([
    [0.15, 0.12, 90, 22],
    [0.55, 0.08, 110, 26],
    [0.82, 0.16, 75, 20]
  ] as const).forEach(([rx, ry, rw, rh], i) => {
    const x = (canvas.width * rx + drift * (i % 2 ? 0.35 : -0.25) + canvas.width) % canvas.width;
    ctx.beginPath();
    ctx.ellipse(x, canvas.height * ry, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

function renderGround(biome: Biome): void {
  const cx = 8;
  const cy = 8;
  const hw = ISO.tileW / 2;
  const hh = ISO.tileH / 2;
  for (let tx = 0; tx <= 16; tx++) {
    for (let ty = 0; ty <= 16; ty++) {
      const dist = Math.hypot(tx - cx, ty - cy);
      if (dist > ARENA_R + 1) continue;
      const p = worldToScreen(tx, ty);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - hh);
      ctx.lineTo(p.x + hw, p.y);
      ctx.lineTo(p.x, p.y + hh);
      ctx.lineTo(p.x - hw, p.y);
      ctx.closePath();

      if (dist > ARENA_R) ctx.fillStyle = biome.outer;
      else if (dist > ARENA_R - 0.8) ctx.fillStyle = biome.rim;
      else {
        const vi = (((tx * 7 + ty * 13) % biome.grass.length) + biome.grass.length) % biome.grass.length;
        ctx.fillStyle = biome.grass[vi];
      }
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.08)';
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
  }
}

function drawIsoBox(sx: number, sy: number, w: number, h: number, d: number, topC: string, sideC: string, frontC: string): void {
  ctx.fillStyle = topC;
  ctx.beginPath();
  ctx.moveTo(sx, sy - d); ctx.lineTo(sx + w, sy - d + h);
  ctx.lineTo(sx, sy - d + h * 2); ctx.lineTo(sx - w, sy - d + h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = sideC;
  ctx.beginPath();
  ctx.moveTo(sx - w, sy - d + h); ctx.lineTo(sx, sy - d + h * 2);
  ctx.lineTo(sx, sy); ctx.lineTo(sx - w, sy - h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = frontC;
  ctx.beginPath();
  ctx.moveTo(sx + w, sy - d + h); ctx.lineTo(sx, sy - d + h * 2);
  ctx.lineTo(sx, sy); ctx.lineTo(sx + w, sy - h);
  ctx.closePath(); ctx.fill();
}

function renderSingleProp(p: PropItem, biome: Biome): void {
  const pos = worldToScreen(p.tx, p.ty);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(pos.x + 2, pos.y + 4, p.type === 'bush' ? 16 : 13, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (p.type === 'crate') {
    drawIsoBox(pos.x, pos.y, 14, 7, 14, '#A0522D', '#6B3410', '#8B4513');
    ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(pos.x - 14, pos.y); ctx.lineTo(pos.x, pos.y + 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(pos.x, pos.y); ctx.lineTo(pos.x + 14, pos.y - 7); ctx.stroke();
  } else if (p.type === 'barrel') {
    ctx.fillStyle = '#4a2c0a';
    ctx.beginPath(); ctx.ellipse(pos.x, pos.y - 4, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5D3A1A';
    ctx.beginPath(); ctx.ellipse(pos.x, pos.y - 8, 8, 16, 0, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = '#8B6914'; ctx.lineWidth = 1.5;
    [-12, -6, 0].forEach((oy) => {
      ctx.beginPath(); ctx.ellipse(pos.x, pos.y + oy, 8, 4, 0, 0, Math.PI * 2); ctx.stroke();
    });
  } else if (p.type === 'bush') {
    const sway = Math.sin(menuTime * 2 + p.tx) * 1.2;
    [
      { dx: 0, dy: 0, r: 11, c: '#2d6a27' },
      { dx: -9, dy: 4, r: 8, c: '#27802a' },
      { dx: 9, dy: 4, r: 8, c: '#256124' },
      { dx: sway, dy: -6, r: 7, c: '#35a030' }
    ].forEach((b) => {
      ctx.fillStyle = b.c;
      ctx.beginPath(); ctx.arc(pos.x + b.dx, pos.y + b.dy, b.r, 0, Math.PI * 2); ctx.fill();
    });
  } else if (p.type === 'banner') {
    const waveOffset = Math.sin(menuTime * 3.5 + p.tx) * 3;
    ctx.strokeStyle = '#8B4513'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(pos.x, pos.y + 4); ctx.lineTo(pos.x, pos.y - 52); ctx.stroke();
    ctx.fillStyle = biome.banner;
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y - 52);
    ctx.lineTo(pos.x + 24, pos.y - 42 + waveOffset);
    ctx.lineTo(pos.x, pos.y - 30);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FFC107';
    ctx.font = 'bold 11px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('♛', pos.x + 9, pos.y - 41 + waveOffset * 0.4);
  }
}

function renderFence(): void {
  const cx = 8, cy = 8, angles = 16, fR = ARENA_R - 0.2;
  const posts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < angles; i++) {
    const a = (i / angles) * Math.PI * 2;
    posts.push({ x: cx + Math.cos(a) * fR, y: cy + Math.sin(a) * fR });
  }
  posts.sort((a, b) => (a.x + a.y) - (b.x + b.y));
  posts.forEach((p) => {
    const pos = worldToScreen(p.x, p.y);
    drawIsoBox(pos.x, pos.y, 5, 2.5, 20, '#A0522D', '#6B3410', '#8B4513');
  });
}

function renderFireflies(biome: Biome): void {
  if (settings.quality === 'low') return;
  fireflies.forEach((f) => {
    const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(f.phase));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = biome.firefly;
    if (settings.quality === 'high') { ctx.shadowColor = biome.firefly; ctx.shadowBlur = 10; }
    ctx.beginPath();
    ctx.arc(f.x * canvas.width, f.y * canvas.height, f.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

function drawHero(ctx2d: CanvasRenderingContext2D, cx: number, cy: number, scale: number, bounce: number): void {
  const s = scale;
  const by = Math.sin(bounce) * 2.2;
  ctx2d.save();
  ctx2d.translate(cx, cy + by);

  if (ctx2d === ctx) {
    const ringR = 20 * s + Math.sin(menuTime * 4) * 1.6;
    const ringGrad = ctx2d.createRadialGradient(0, 10 * s, ringR * 0.3, 0, 10 * s, ringR);
    ringGrad.addColorStop(0, player.shieldActive ? 'rgba(41,182,246,0.35)' : 'rgba(41,182,246,0.2)');
    ringGrad.addColorStop(1, 'rgba(41,182,246,0)');
    ctx2d.fillStyle = ringGrad;
    ctx2d.beginPath(); ctx2d.ellipse(0, 10 * s, ringR, ringR * 0.45, 0, 0, Math.PI * 2); ctx2d.fill();
    ctx2d.strokeStyle = player.shieldActive ? '#7ee3ff' : 'rgba(41,182,246,0.85)';
    ctx2d.lineWidth = (player.shieldActive ? 3 : 2) * s;
    ctx2d.beginPath(); ctx2d.ellipse(0, 10 * s, ringR, ringR * 0.4, 0, 0, Math.PI * 2); ctx2d.stroke();

    if (player.muzzleT > 0) {
      ctx2d.fillStyle = '#fff59d';
      ctx2d.beginPath(); ctx2d.arc(0, -6 * s, 10 * s * (player.muzzleT / 0.08), 0, Math.PI * 2); ctx2d.fill();
    }
  }

  ctx2d.fillStyle = 'rgba(0,0,0,0.25)';
  ctx2d.beginPath(); ctx2d.ellipse(0, 8 * s, 12 * s, 4 * s, 0, 0, Math.PI * 2); ctx2d.fill();
  ctx2d.fillStyle = '#0a0a0a';
  ctx2d.beginPath(); ctx2d.roundRect(5 * s, -10 * s, 7 * s, 13 * s, 2 * s); ctx2d.fill();
  ctx2d.fillStyle = '#333'; ctx2d.fillRect(6 * s, -6 * s, 5 * s, 2 * s);
  ctx2d.fillStyle = '#222';
  ctx2d.fillRect(-8 * s, 4 * s, 7 * s, 9 * s); ctx2d.fillRect(1 * s, 4 * s, 7 * s, 9 * s);
  ctx2d.fillStyle = '#fff';
  ctx2d.beginPath(); ctx2d.roundRect(-9 * s, 11 * s, 9 * s, 5 * s, 2 * s); ctx2d.fill();
  ctx2d.beginPath(); ctx2d.roundRect(0 * s, 11 * s, 9 * s, 5 * s, 2 * s); ctx2d.fill();
  ctx2d.fillStyle = '#E74C3C';
  ctx2d.fillRect(-9 * s, 11 * s, 9 * s, 2 * s); ctx2d.fillRect(0, 11 * s, 9 * s, 2 * s);
  ctx2d.fillStyle = '#CC2222';
  ctx2d.beginPath(); ctx2d.roundRect(-8 * s, -10 * s, 16 * s, 16 * s, 3 * s); ctx2d.fill();
  ctx2d.fillStyle = '#aa1111'; ctx2d.fillRect(-2 * s, -10 * s, 4 * s, 4 * s);
  ctx2d.fillStyle = '#F4C39A';
  ctx2d.beginPath(); ctx2d.arc(0, -14 * s, 9 * s, 0, Math.PI * 2); ctx2d.fill();
  ctx2d.fillStyle = '#111';
  ctx2d.beginPath(); ctx2d.arc(0, -19 * s, 11 * s, Math.PI, 0); ctx2d.fill();
  ctx2d.beginPath(); ctx2d.arc(-9 * s, -14 * s, 6 * s, 0, Math.PI * 2); ctx2d.fill();
  ctx2d.beginPath(); ctx2d.arc(9 * s, -14 * s, 6 * s, 0, Math.PI * 2); ctx2d.fill();
  ctx2d.beginPath(); ctx2d.arc(-5 * s, -23 * s, 5 * s, 0, Math.PI * 2); ctx2d.fill();
  ctx2d.beginPath(); ctx2d.arc(5 * s, -23 * s, 5 * s, 0, Math.PI * 2); ctx2d.fill();
  ctx2d.fillStyle = '#fff';
  ctx2d.beginPath(); ctx2d.arc(-3 * s, -15 * s, 2.5 * s, 0, Math.PI * 2); ctx2d.fill();
  ctx2d.beginPath(); ctx2d.arc(3 * s, -15 * s, 2.5 * s, 0, Math.PI * 2); ctx2d.fill();
  ctx2d.fillStyle = '#222';
  ctx2d.beginPath(); ctx2d.arc(-3 * s, -15 * s, 1.5 * s, 0, Math.PI * 2); ctx2d.fill();
  ctx2d.beginPath(); ctx2d.arc(3 * s, -15 * s, 1.5 * s, 0, Math.PI * 2); ctx2d.fill();
  ctx2d.strokeStyle = '#444'; ctx2d.lineWidth = 3.5 * s;
  ctx2d.beginPath(); ctx2d.arc(0, -19 * s, 13 * s, Math.PI * 1.1, Math.PI * 1.9); ctx2d.stroke();
  ctx2d.fillStyle = '#555';
  ctx2d.beginPath(); ctx2d.arc(-12 * s, -16 * s, 4 * s, 0, Math.PI * 2); ctx2d.fill();
  ctx2d.beginPath(); ctx2d.arc(12 * s, -16 * s, 4 * s, 0, Math.PI * 2); ctx2d.fill();

  if (ctx2d === ctx && player.shieldActive) {
    ctx2d.strokeStyle = 'rgba(126,227,255,0.75)'; ctx2d.lineWidth = 2.5 * s;
    ctx2d.beginPath(); ctx2d.arc(0, -6 * s, 24 * s, 0, Math.PI * 2); ctx2d.stroke();
  }
  ctx2d.restore();
}

function drawEnemy(
  ctx2d: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  enemy: Pick<Enemy, 'eyeColor' | 'hp' | 'maxHp' | 'kind' | 'hitFlash' | 'isBoss'>,
  s: number,
  wobble: number,
  alpha: number
): void {
  ctx2d.save();
  ctx2d.globalAlpha = alpha;
  ctx2d.translate(cx, cy + Math.sin(wobble) * (enemy.kind === 'sprinter' ? 4 : 2.8));

  ctx2d.fillStyle = 'rgba(0,0,0,0.24)';
  ctx2d.beginPath(); ctx2d.ellipse(0, 12 * s, 12 * s, 4.5 * s, 0, 0, Math.PI * 2); ctx2d.fill();

  const flash = enemy.hitFlash > 0;
  if (settings.quality !== 'low') { ctx2d.shadowColor = enemy.eyeColor; ctx2d.shadowBlur = enemy.isBoss ? 22 : 12; }
  ctx2d.fillStyle = flash ? '#ffffff' : enemy.kind === 'tank' ? '#241438' : enemy.isBoss ? '#2c071b' : '#1a0a2e';
  ctx2d.beginPath(); ctx2d.ellipse(0, 4 * s, 12 * s, 10 * s, 0, 0, Math.PI * 2); ctx2d.fill();
  ctx2d.shadowBlur = 0;

  if (enemy.kind === 'tank' && enemy.hp > 1) {
    ctx2d.strokeStyle = '#ffab00'; ctx2d.lineWidth = 2 * s;
    ctx2d.beginPath(); ctx2d.ellipse(0, 2 * s, 15 * s, 13 * s, 0, 0, Math.PI * 2); ctx2d.stroke();
  }

  ctx2d.fillStyle = flash ? '#e0f4ff' : enemy.isBoss ? '#4a0014' : '#0d0520';
  ctx2d.beginPath(); ctx2d.ellipse(0, -6 * s, 12 * s, 5 * s, 0, 0, Math.PI * 2); ctx2d.fill();
  ctx2d.fillRect(-7 * s, -22 * s, 14 * s, 18 * s);
  ctx2d.beginPath(); ctx2d.ellipse(0, -22 * s, 7 * s, 3 * s, 0, 0, Math.PI * 2); ctx2d.fill();

  if (enemy.isBoss) {
    ctx2d.fillStyle = '#FFC107';
    ctx2d.font = 'bold ' + Math.round(14 * s) + 'px Arial';
    ctx2d.textAlign = 'center';
    ctx2d.fillText('♛', 0, -26 * s);
  }

  ctx2d.fillStyle = enemy.eyeColor;
  if (settings.quality !== 'low') { ctx2d.shadowColor = enemy.eyeColor; ctx2d.shadowBlur = 8; }
  ctx2d.beginPath(); ctx2d.arc(-4 * s, 2 * s, 3 * s, 0, Math.PI * 2); ctx2d.fill();
  ctx2d.beginPath(); ctx2d.arc(4 * s, 2 * s, 3 * s, 0, Math.PI * 2); ctx2d.fill();
  ctx2d.shadowBlur = 0;

  ctx2d.restore();
}

function renderEnemy(enemy: Enemy): void {
  const pos = worldToScreen(enemy.x, enemy.y);
  const s = enemy.scale || 1.1;

  let alpha = 1;
  if (enemy.dying) {
    const t = enemy.deathT / enemy.deathDur;
    alpha = Math.max(0, 1 - t);
    ctx.save();
    ctx.globalAlpha = alpha * 0.7;
    ctx.strokeStyle = enemy.eyeColor;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(pos.x, pos.y, t * (enemy.isBoss ? 68 : 38), 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  if (alpha <= 0) return;

  drawEnemy(ctx, pos.x, pos.y, enemy, s, enemy.wobble, alpha);

  const bw = enemy.isBoss ? 76 : 42;
  const bh = 5;
  const bx = pos.x - bw / 2;
  const by = pos.y - 36 * s - 14;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 3); ctx.fill();
  const hpFrac = Math.max(0, enemy.hp / enemy.maxHp);
  ctx.fillStyle = enemy.isBoss ? '#ff5252' : hpFrac > 0.5 ? '#2ECC71' : '#E74C3C';
  ctx.beginPath(); ctx.roundRect(bx, by, bw * hpFrac, bh, 3); ctx.fill();

  if (settings.showLetters && !enemy.dying) {
    if (enemy.word.length > 1) {
      const text = enemy.word;
      const done = text.slice(0, enemy.progress);
      const curr = text[enemy.progress] || '';
      const rest = text.slice(enemy.progress + 1);
      ctx.font = '800 14px "JetBrains Mono", monospace';
      const w = Math.max(44, ctx.measureText(text).width + 20);
      ctx.fillStyle = enemy.isBoss ? 'rgba(40,6,20,0.94)' : 'rgba(11,29,58,0.92)';
      ctx.strokeStyle = enemy.isBoss ? '#FFC107' : '#29B6F6';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(pos.x - w / 2, by - 28, w, 24, 6); ctx.fill(); ctx.stroke();

      let cursorX = pos.x - ctx.measureText(text).width / 2;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#2ECC71';
      ctx.fillText(done, cursorX, by - 16);
      cursorX += ctx.measureText(done).width;
      ctx.fillStyle = '#FFC107';
      ctx.fillText(curr, cursorX, by - 16);
      cursorX += ctx.measureText(curr).width;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(rest, cursorX, by - 16);
    } else {
      const lc = LETTER_COLORS[enemy.letter] || '#3498DB';
      ctx.fillStyle = lc;
      ctx.beginPath(); ctx.roundRect(pos.x - 14, by - 28, 28, 24, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '800 14px "JetBrains Mono", monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(enemy.letter, pos.x, by - 16);
    }
  }
  ctx.globalAlpha = 1;
}

function renderLasers(): void {
  lasers.forEach((l) => {
    ctx.save();
    ctx.globalAlpha = l.life;
    ctx.strokeStyle = l.color;
    ctx.lineWidth = l.width + 2;
    if (settings.quality !== 'low') { ctx.shadowColor = l.color; ctx.shadowBlur = 16; }
    ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke();
    ctx.restore();
  });
}

function renderShockwaves(): void {
  shockwaves.forEach((sw) => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, sw.life * 0.75);
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 4 * sw.life;
    ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  });
}

function renderParticles(): void {
  particles.forEach((p) => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.size * p.life), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  });
}

type Renderable =
  | { depth: number; rType: 'prop'; prop: PropItem }
  | { depth: number; rType: 'enemy'; enemy: Enemy }
  | { depth: number; rType: 'player' };

function renderFrame(isMenuPreview = false): void {
  const biome = getCurrentBiome();
  ctx.save();
  if (!isMenuPreview && screenShake.t > 0) ctx.translate(screenShake.x, screenShake.y);

  renderBackground(biome);
  renderFireflies(biome);
  renderGround(biome);
  renderFence();

  const renderables: Renderable[] = [
    ...PROPS.map((prop): Renderable => ({ prop, depth: prop.tx + prop.ty, rType: 'prop' })),
    ...(isMenuPreview ? [] : enemies.map((enemy): Renderable => ({ enemy, depth: enemy.x + enemy.y, rType: 'enemy' }))),
    ...(isMenuPreview ? [] : [{ depth: player.x + player.y, rType: 'player' as const }])
  ].sort((a, b) => a.depth - b.depth);

  for (const r of renderables) {
    if (r.rType === 'prop') {
      renderSingleProp(r.prop, biome);
    } else if (r.rType === 'enemy') {
      renderEnemy(r.enemy);
    } else {
      const pos = worldToScreen(player.x, player.y);
      if (player.invincible > 0 && Math.floor(player.invincible * 10) % 2 === 0) ctx.globalAlpha = 0.4;
      drawHero(ctx, pos.x, pos.y - 10, 1.2, player.bounceT);
      ctx.globalAlpha = 1;
    }
  }

  if (!isMenuPreview) {
    renderShockwaves();
    renderLasers();
    renderParticles();
  }
  ctx.restore();
}

// ═══════════════════════════════════════════════════════════
// GAME LOOP
// ═══════════════════════════════════════════════════════════
let lastTime = 0;
function gameLoop(ts: number): void {
  requestAnimationFrame(gameLoop);
  const dt = Math.min((ts - lastTime) / 1000 || 0.016, 0.05);
  lastTime = ts;
  menuTime += dt;

  if (state === 'playing') {
    if (hitstopT > 0) {
      hitstopT -= dt;
    } else {
      updatePlayer(dt);
      updateEnemies(dt, ts);
      updateTimer(dt);
    }
    updateEffects(dt);
    renderFrame(false);
  } else if (state === 'menu') {
    updateEffects(dt);
    renderFrame(true);
  } else if (state === 'paused' || state === 'levelup' || state === 'gameover') {
    updateEffects(dt);
    renderFrame(false);
  }
}

// ═══════════════════════════════════════════════════════════
// STATE TRANSITIONS
// ═══════════════════════════════════════════════════════════
function showScreen(id: string): void {
  document.querySelectorAll('.screen').forEach((s) => s.classList.add('hidden'));
  document.querySelectorAll('.overlay-modal').forEach((s) => s.classList.add('hidden'));
  const hud = document.getElementById('hud');
  if (hud) hud.style.display = 'none';
  const el = document.getElementById(id);
  if (el) { el.classList.remove('hidden'); el.style.display = ''; }
}
function showModal(id: string): void { document.getElementById(id)?.classList.remove('hidden'); }
function hideModal(id: string): void { document.getElementById(id)?.classList.add('hidden'); }

function startGameMusic(): void {
  startMusicLoop(() => ({
    isPlaying: state === 'playing',
    hasBoss: enemies.some((e) => e.isBoss && !e.dying),
    combo: player.combo,
    wave: wave.current,
    settings
  }));
}

function goToMenu(): void {
  sdkGameplayStop();
  stopMusicLoop();
  state = 'menu';
  const hud = document.getElementById('hud');
  if (hud) hud.style.display = 'none';
  document.querySelectorAll('.overlay-modal').forEach((s) => s.classList.add('hidden'));
  showScreen('screen-menu');
  drawMenuHero();
  syncNameInputs();
  syncModePills();
}

function startGame(): void {
  resetPlayer();
  resetWave();
  lasers = []; particles = []; shockwaves = []; gameTime = 0; hitstopT = 0;
  state = 'playing';
  document.querySelectorAll('.screen').forEach((s) => s.classList.add('hidden'));
  document.querySelectorAll('.overlay-modal').forEach((s) => s.classList.add('hidden'));
  const hud = document.getElementById('hud');
  if (hud) { hud.style.display = 'block'; hud.style.pointerEvents = 'all'; }
  applyTouchVisibility();
  renderKeyBar();
  updateHUD();
  startGameMusic();
  sdkGameplayStart();
}

function pauseGame(): void {
  if (state !== 'playing') return;
  state = 'paused';
  sdkGameplayStop();
  showModal('modal-pause');
}

function resumeGame(): void {
  if (state !== 'paused') return;
  hideModal('modal-pause');
  void sdkCommercialBreak().then(() => {
    state = 'playing';
    sdkGameplayStart();
  });
}

let selectedPowerUp: string | null = null;
function renderPowerUpChoices(): void {
  const container = document.getElementById('powerup-cards');
  if (!container) return;
  container.innerHTML = '';
  const pool = [...POWERUPS].sort(() => Math.random() - 0.5).slice(0, 3);
  pool.forEach((pu) => {
    const card = document.createElement('div');
    card.className = 'powerup-card';
    card.dataset.pu = pu.id;
    card.innerHTML =
      '<span class="powerup-icon">' + pu.icon + '</span>' +
      '<div class="powerup-name">' + pu.name + '</div>' +
      '<div class="powerup-desc">' + pu.desc + '</div>';
    card.addEventListener('click', () => {
      document.querySelectorAll('.powerup-card').forEach((c) => c.classList.remove('selected'));
      card.classList.add('selected');
      selectedPowerUp = pu.id;
      playUIClick(settings);
    });
    container.appendChild(card);
  });
  selectedPowerUp = null;
}

function openLevelUp(): void {
  if (state !== 'playing') return;
  state = 'levelup';
  sdkGameplayStop();
  const num = document.getElementById('levelup-num');
  const xpD = document.getElementById('xp-display');
  const xpM = document.getElementById('xp-max-display');
  const xpB = document.getElementById('xp-bar');
  if (num) num.textContent = String(player.level);
  if (xpD) xpD.textContent = String(player.xp);
  if (xpM) xpM.textContent = String(player.xpToNext);
  if (xpB) xpB.style.width = (player.xp / player.xpToNext) * 100 + '%';
  renderPowerUpChoices();
  showModal('modal-levelup');
  startConfetti();
}

function closeLevelUp(): void {
  if (!selectedPowerUp) return;
  applyPowerUp(selectedPowerUp);
  hideModal('modal-levelup');
  stopConfetti();
  state = 'playing';
  sdkGameplayStart();
}

function applyPowerUp(id: string): void {
  player.powerups.push(id);
  if (id === 'more_health') {
    player.maxHp = Math.floor(player.maxHp * 1.25);
    player.hp = Math.min(player.hp + 30, player.maxHp);
  } else if (id === 'energy_shield') {
    player.shieldActive = true;
  }
  updateHUD();
}

function openGameOver(): void {
  state = 'gameover';
  sdkGameplayStop();
  stopMusicLoop();
  const minutes = Math.max(0.08, gameTime / 60);
  const wpm = Math.round((player.keysCorrect / 5) / minutes);
  const acc = player.keysPressed > 0 ? Math.round((player.keysCorrect / player.keysPressed) * 100) : 100;

  const set = (id: string, val: string) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  set('go-enemies', String(player.totalKills));
  set('go-combo', String(player.maxCombo));
  set('go-wpm', wpm + ' WPM • ' + acc + '%');
  set('go-wave', String(wave.current));
  set('go-score', player.score.toLocaleString());

  if (player.score > storage.get('highScore', 0)) storage.set('highScore', player.score);
  if (wpm > storage.get('bestWpm', 0)) storage.set('bestWpm', wpm);
  showModal('modal-gameover');
}

// ═══════════════════════════════════════════════════════════
// SETTINGS, NAME & MODE SYNC
// ═══════════════════════════════════════════════════════════
function syncNameInputs(): void {
  const m = document.getElementById('menu-name-input') as HTMLInputElement | null;
  const s = document.getElementById('settings-name-input') as HTMLInputElement | null;
  if (m) m.value = player.name;
  if (s) s.value = player.name;
}

function setPlayerName(val: string): void {
  const cleaned = (val || 'JD').trim().slice(0, 12) || 'JD';
  player.name = cleaned;
  storage.set('playerName', cleaned);
  syncNameInputs();
  updateHUD();
}

function syncModePills(): void {
  document.querySelectorAll<HTMLElement>('#mode-pills .mode-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === settings.typingMode);
  });
  const sel = document.getElementById('select-mode') as HTMLSelectElement | null;
  if (sel) sel.value = settings.typingMode;
}

function applyTouchVisibility(): void {
  const keyWrap = document.getElementById('key-bar-wrap');
  if (keyWrap) keyWrap.style.opacity = settings.touchControls ? '1' : '0.65';
}

document.getElementById('menu-name-input')?.addEventListener('change', (e) => setPlayerName((e.target as HTMLInputElement).value));
document.getElementById('settings-name-input')?.addEventListener('change', (e) => setPlayerName((e.target as HTMLInputElement).value));

document.querySelectorAll<HTMLElement>('#mode-pills .mode-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    settings.typingMode = (btn.dataset.mode as TypingMode) || 'homerow';
    saveSettings();
    syncModePills();
    playUIClick(settings);
  });
});

document.querySelectorAll<HTMLElement>('.sidebar-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.sidebar-tab').forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    document.querySelectorAll<HTMLElement>('.settings-tab-content').forEach((c) => { c.style.display = 'none'; });
    const content = document.querySelector<HTMLElement>('.settings-tab-content[data-tab="' + tab.dataset.tab + '"]');
    if (content) content.style.display = '';
  });
});

function syncSettingsUI(): void {
  const chk = (id: string, val: boolean) => { const el = document.getElementById(id) as HTMLInputElement | null; if (el) el.checked = val; };
  const val = (id: string, v: string | number) => { const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null; if (el) el.value = String(v); };
  chk('toggle-letters', settings.showLetters);
  chk('toggle-autoreload', settings.autoReload);
  val('slider-difficulty', settings.difficulty);
  val('slider-master', settings.masterVol);
  val('slider-sfx', settings.sfxVol);
  val('slider-music', settings.musicVol);
  chk('toggle-particles', settings.particles);
  chk('toggle-shake', settings.shake);
  val('select-quality', settings.quality);
  chk('toggle-touch', settings.touchControls);
  syncNameInputs();
  syncModePills();
}

function openSettings(): void {
  sdkGameplayStop();
  syncSettingsUI();
  showModal('modal-settings');
}

document.getElementById('select-mode')?.addEventListener('change', (e) => {
  settings.typingMode = (e.target as HTMLSelectElement).value as TypingMode;
  saveSettings(); syncModePills(); renderKeyBar();
});
document.getElementById('toggle-letters')?.addEventListener('change', (e) => { settings.showLetters = (e.target as HTMLInputElement).checked; saveSettings(); });
document.getElementById('toggle-autoreload')?.addEventListener('change', (e) => { settings.autoReload = (e.target as HTMLInputElement).checked; saveSettings(); });
document.getElementById('slider-difficulty')?.addEventListener('input', (e) => { settings.difficulty = +(e.target as HTMLInputElement).value; saveSettings(); });
document.getElementById('slider-master')?.addEventListener('input', (e) => { settings.masterVol = +(e.target as HTMLInputElement).value; updateAudioGains(settings); saveSettings(); });
document.getElementById('slider-sfx')?.addEventListener('input', (e) => { settings.sfxVol = +(e.target as HTMLInputElement).value; updateAudioGains(settings); saveSettings(); });
document.getElementById('slider-music')?.addEventListener('input', (e) => { settings.musicVol = +(e.target as HTMLInputElement).value; updateAudioGains(settings); saveSettings(); });
document.getElementById('toggle-particles')?.addEventListener('change', (e) => { settings.particles = (e.target as HTMLInputElement).checked; saveSettings(); });
document.getElementById('toggle-shake')?.addEventListener('change', (e) => { settings.shake = (e.target as HTMLInputElement).checked; saveSettings(); });
document.getElementById('select-quality')?.addEventListener('change', (e) => { settings.quality = (e.target as HTMLSelectElement).value as QualityLevel; saveSettings(); });
document.getElementById('toggle-touch')?.addEventListener('change', (e) => { settings.touchControls = (e.target as HTMLInputElement).checked; saveSettings(); applyTouchVisibility(); });

document.getElementById('btn-settings-close')?.addEventListener('click', () => {
  hideModal('modal-settings');
  playUIClick(settings);
  if (state === 'playing') sdkGameplayStart();
});

document.getElementById('btn-settings-reset')?.addEventListener('click', () => {
  settings.showLetters = true; settings.autoReload = true; settings.difficulty = 1;
  settings.particles = true; settings.shake = true; settings.masterVol = 70;
  settings.sfxVol = 80; settings.musicVol = 40; settings.quality = 'medium';
  settings.touchControls = true; settings.typingMode = 'homerow';
  saveSettings(); updateAudioGains(settings); applyTouchVisibility(); syncSettingsUI(); playUIClick(settings);
});

// ═══════════════════════════════════════════════════════════
// BUTTON WIRING
// ═══════════════════════════════════════════════════════════
document.getElementById('btn-play')?.addEventListener('click', () => {
  ensureAudio(settings); playUIClick(settings);
  const input = document.getElementById('menu-name-input') as HTMLInputElement | null;
  if (input?.value.trim()) setPlayerName(input.value);
  void sdkCommercialBreak().then(() => startGame());
});
document.getElementById('btn-settings-menu')?.addEventListener('click', () => { ensureAudio(settings); playUIClick(settings); openSettings(); });
document.getElementById('btn-howtoplay')?.addEventListener('click', () => { ensureAudio(settings); playUIClick(settings); showModal('modal-howtoplay'); drawHTPEnemy(); });
document.getElementById('btn-leaderboard')?.addEventListener('click', () => { ensureAudio(settings); playUIClick(settings); openLeaderboard(); });
document.getElementById('btn-pause')?.addEventListener('click', () => { ensureAudio(settings); pauseGame(); });
document.getElementById('btn-resume')?.addEventListener('click', () => { playUIClick(settings); resumeGame(); });
document.getElementById('btn-settings-pause')?.addEventListener('click', () => { playUIClick(settings); openSettings(); });
document.getElementById('btn-pause-mainmenu')?.addEventListener('click', () => { playUIClick(settings); hideModal('modal-pause'); goToMenu(); });
document.getElementById('btn-retry')?.addEventListener('click', () => {
  playUIClick(settings); hideModal('modal-gameover');
  void sdkCommercialBreak().then(() => startGame());
});
document.getElementById('btn-mainmenu')?.addEventListener('click', () => { playUIClick(settings); hideModal('modal-gameover'); goToMenu(); });
document.getElementById('btn-revive')?.addEventListener('click', () => {
  void sdkRewardedBreak().then((rewarded) => {
    if (rewarded) {
      hideModal('modal-gameover');
      player.hp = Math.floor(player.maxHp * 0.5);
      player.invincible = 2.0;
      state = 'playing';
      const hud = document.getElementById('hud');
      if (hud) hud.style.display = 'block';
      startGameMusic();
      updateHUD();
      sdkGameplayStart();
    }
  });
});
document.getElementById('btn-select-power')?.addEventListener('click', () => { playUIClick(settings); closeLevelUp(); });
document.getElementById('btn-reroll')?.addEventListener('click', () => {
  void sdkRewardedBreak().then((rewarded) => { if (rewarded) renderPowerUpChoices(); });
});
document.getElementById('btn-htp-close')?.addEventListener('click', () => { hideModal('modal-howtoplay'); playUIClick(settings); });
document.getElementById('btn-lb-close')?.addEventListener('click', () => { hideModal('modal-leaderboard'); playUIClick(settings); });
document.getElementById('btn-mute')?.addEventListener('click', () => {
  const nextMuted = !isMuted();
  setMuted(nextMuted, settings);
  const btn = document.getElementById('btn-mute');
  if (btn) btn.textContent = nextMuted ? '🔇' : '🔊';
});

// ═══════════════════════════════════════════════════════════
// LEADERBOARD
// ═══════════════════════════════════════════════════════════
function openLeaderboard(): void {
  const personalBest = storage.get('highScore', 0);
  const bestWpm = storage.get('bestWpm', 0);
  const rows: RivalEntry[] = [...AI_RIVALS];
  if (personalBest > 0) {
    rows.push({ name: player.name + ' (You' + (bestWpm ? ' • ' + bestWpm + ' WPM' : '') + ')', score: personalBest, isPlayer: true });
  }
  rows.sort((a, b) => b.score - a.score);

  const tbody = document.getElementById('lb-body');
  if (!tbody) return;
  tbody.innerHTML = '';
  const rankColors = ['gold', 'silver', 'bronze'];
  rows.forEach((r, i) => {
    const tr = document.createElement('tr');
    if (r.isPlayer) tr.classList.add('lb-player-row');
    const rankClass = i < 3 ? rankColors[i] : '';
    const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '#' + (i + 1);
    tr.innerHTML =
      '<td><span class="lb-rank ' + rankClass + '">' + medal + '</span></td>' +
      '<td>' + r.name + '</td>' +
      '<td class="lb-score">' + r.score.toLocaleString() + '</td>';
    tbody.appendChild(tr);
  });
  showModal('modal-leaderboard');
}

// ═══════════════════════════════════════════════════════════
// CONFETTI
// ═══════════════════════════════════════════════════════════
interface ConfettiPiece {
  x: number; y: number; vx: number; vy: number;
  rot: number; rotV: number; w: number; h: number; color: string;
}
let confettiCtx: CanvasRenderingContext2D | null = null;
let confettiPieces: ConfettiPiece[] = [];
let confettiAnim: number | null = null;

function startConfetti(): void {
  const cnv = document.getElementById('confetti-canvas') as HTMLCanvasElement | null;
  if (!cnv) return;
  cnv.width = window.innerWidth;
  cnv.height = window.innerHeight;
  confettiCtx = cnv.getContext('2d');
  confettiPieces = [];
  const cols = ['#FFC107', '#29B6F6', '#2ECC71', '#E74C3C', '#fff', '#FF69B4'];
  for (let i = 0; i < 85; i++) {
    confettiPieces.push({
      x: Math.random() * cnv.width, y: -20,
      vy: 2 + Math.random() * 4, vx: (Math.random() - 0.5) * 3,
      rot: Math.random() * Math.PI * 2, rotV: (Math.random() - 0.5) * 0.2,
      w: 6 + Math.random() * 8, h: 3 + Math.random() * 5,
      color: cols[Math.floor(Math.random() * cols.length)]
    });
  }
  const loop = () => {
    if (!confettiCtx) return;
    confettiCtx.clearRect(0, 0, cnv.width, cnv.height);
    confettiPieces.forEach((p) => {
      p.x += p.vx; p.y += p.vy; p.rot += p.rotV;
      confettiCtx!.save();
      confettiCtx!.translate(p.x, p.y); confettiCtx!.rotate(p.rot);
      confettiCtx!.fillStyle = p.color;
      confettiCtx!.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      confettiCtx!.restore();
    });
    confettiPieces = confettiPieces.filter((p) => p.y < cnv.height + 30);
    confettiAnim = requestAnimationFrame(loop);
  };
  loop();
}

function stopConfetti(): void {
  if (confettiAnim !== null) { cancelAnimationFrame(confettiAnim); confettiAnim = null; }
  if (confettiCtx) confettiCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
}

// ═══════════════════════════════════════════════════════════
// MENU HERO / HTP / AVATAR CANVASES
// ═══════════════════════════════════════════════════════════
function drawMenuHero(): void {
  const cnv = document.getElementById('menuHeroCanvas') as HTMLCanvasElement | null;
  const c = cnv?.getContext('2d');
  if (!cnv || !c) return;
  cnv.width = 210; cnv.height = 270;
  c.clearRect(0, 0, 210, 270);
  drawHero(c, 105, 195, 1.9, 0);
}

function drawHTPEnemy(): void {
  const cnv = document.getElementById('htpEnemyCanvas') as HTMLCanvasElement | null;
  const c = cnv?.getContext('2d');
  if (!cnv || !c) return;
  cnv.width = 80; cnv.height = 80;
  c.clearRect(0, 0, 80, 80);
  drawEnemy(c, 40, 50, { eyeColor: '#ff4444', hp: 1, maxHp: 1, kind: 'blob', hitFlash: 0, isBoss: false }, 0.72, 0, 1);
  c.fillStyle = '#3498DB';
  c.beginPath(); c.roundRect(27, 4, 26, 22, 4); c.fill();
  c.fillStyle = '#fff'; c.font = 'bold 14px Arial';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('S', 40, 15);
}

function drawAvatarCanvas(): void {
  const cnv = document.getElementById('avatarCanvas') as HTMLCanvasElement | null;
  const c = cnv?.getContext('2d');
  if (!cnv || !c) return;
  cnv.width = 104; cnv.height = 104;
  c.clearRect(0, 0, 104, 104);
  c.save(); c.beginPath(); c.arc(52, 52, 50, 0, Math.PI * 2); c.clip();
  c.fillStyle = '#1a3a6b'; c.fillRect(0, 0, 104, 104);
  drawHero(c, 52, 80, 1.0, 0);
  c.restore();
}

// ═══════════════════════════════════════════════════════════
// POKI PILL SAFE ZONE & INIT
// ═══════════════════════════════════════════════════════════
function adjustPokiPill(): void {
  const offset = window.innerWidth < 1211 ? 54 : 100;
  const hudTl = document.querySelector<HTMLElement>('.hud-tl');
  if (hudTl) hudTl.style.top = offset + 'px';
  sdkMovePill(12, 0);
}
window.addEventListener('resize', adjustPokiPill);

async function init(): Promise<void> {
  sdkConfigureAudio(isMuted, (muted) => {
    setMuted(muted, settings);
    const btn = document.getElementById('btn-mute');
    if (btn) btn.textContent = muted ? '🔇' : '🔊';
  });
  await initSDK();
  await new Promise((r) => setTimeout(r, 1100));

  adjustPokiPill();
  drawAvatarCanvas();
  syncNameInputs();
  syncModePills();
  syncSettingsUI();

  state = 'menu';
  showScreen('screen-menu');
  drawMenuHero();

  sdkLoadingFinished();
  requestAnimationFrame(gameLoop);
}

void init();
