import type { CrazyGamesSDKInterface, PokiSDKInterface } from './types.ts';

type Platform = 'poki' | 'crazygames' | 'none';

const noopPoki: PokiSDKInterface = {
  init: () => Promise.resolve(),
  gameLoadingFinished: () => {},
  gameplayStart: () => {},
  gameplayStop: () => {},
  commercialBreak: () => Promise.resolve(),
  rewardedBreak: () => Promise.resolve(false),
  movePill: () => {}
};

let activePlatform: Platform = 'none';
let gameplayActive = false;
let muteCallback: ((muted: boolean) => void) | null = null;
let isUserMutedGetter: (() => boolean) | null = null;

export function sdkConfigureAudio(
  getMuted: () => boolean,
  setMuted: (muted: boolean) => void
): void {
  isUserMutedGetter = getMuted;
  muteCallback = setMuted;
}

function beginAdMute(): () => void {
  const wasMuted = isUserMutedGetter ? isUserMutedGetter() : false;
  if (!wasMuted && muteCallback) {
    muteCallback(true);
  }
  return () => {
    if (!wasMuted && muteCallback) {
      muteCallback(false);
    }
  };
}

function detectPlatform(): Platform {
  const host = window.location.hostname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const forced = params.get('sdk')?.toLowerCase();

  if (forced === 'poki') return 'poki';
  if (forced === 'crazygames' || forced === 'cg') return 'crazygames';

  if (
    host.endsWith('poki.com') ||
    host.endsWith('poki-gdn.com') ||
    host.endsWith('poki.dev')
  ) {
    return 'poki';
  }

  if (
    host.endsWith('crazygames.com') ||
    host.endsWith('crazygames.io') ||
    host.endsWith('crazygames.dev') ||
    host.endsWith('1001juegos.com')
  ) {
    return 'crazygames';
  }

  return 'none';
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => resolve();
    document.head.appendChild(script);
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))
  ]);
}

function getPoki(): PokiSDKInterface {
  return window.PokiSDK ?? noopPoki;
}

function getCG(): CrazyGamesSDKInterface | null {
  return window.CrazyGames?.SDK ?? null;
}

export async function initSDK(): Promise<void> {
  activePlatform = detectPlatform();

  if (activePlatform === 'poki') {
    await withTimeout(loadScript('https://game-cdn.poki.com/scripts/v2/poki-sdk.js'), 2000, undefined);
    try {
      await withTimeout(getPoki().init(), 2000, undefined);
    } catch {
      window.PokiSDK = noopPoki;
    }
    return;
  }

  if (activePlatform === 'crazygames') {
    await withTimeout(loadScript('https://sdk.crazygames.com/crazygames-sdk-v3.js'), 2500, undefined);
    const cg = getCG();
    if (cg) {
      try {
        await withTimeout(cg.init(), 2500, undefined);
        cg.game.loadingStart?.();
      } catch {
        activePlatform = 'none';
      }
    } else {
      activePlatform = 'none';
    }
    return;
  }

  window.PokiSDK = noopPoki;
}

export function sdkLoadingFinished(): void {
  if (activePlatform === 'poki') {
    getPoki().gameLoadingFinished();
  } else if (activePlatform === 'crazygames') {
    getCG()?.game.loadingStop?.();
  }
}

export function sdkGameplayStart(): void {
  if (gameplayActive) return;
  gameplayActive = true;
  if (activePlatform === 'poki') {
    getPoki().gameplayStart();
  } else if (activePlatform === 'crazygames') {
    getCG()?.game.gameplayStart();
  }
}

export function sdkGameplayStop(): void {
  if (!gameplayActive) return;
  gameplayActive = false;
  if (activePlatform === 'poki') {
    getPoki().gameplayStop();
  } else if (activePlatform === 'crazygames') {
    getCG()?.game.gameplayStop();
  }
}

export function sdkCommercialBreak(): Promise<void> {
  const restoreMute = beginAdMute();

  if (activePlatform === 'poki') {
    return withTimeout(getPoki().commercialBreak().catch(() => {}), 8000, undefined).finally(restoreMute);
  }

  if (activePlatform === 'crazygames') {
    const cg = getCG();
    if (!cg) {
      restoreMute();
      return Promise.resolve();
    }
    return withTimeout(
      new Promise<void>((resolve) => {
        cg.ad.requestAd('midgame', {
          adStarted: () => {
            if (muteCallback) muteCallback(true);
          },
          adFinished: () => resolve(),
          adError: () => resolve()
        });
      }),
      15000,
      undefined
    ).finally(restoreMute);
  }

  restoreMute();
  return Promise.resolve();
}

export function sdkRewardedBreak(): Promise<boolean> {
  const restoreMute = beginAdMute();

  if (activePlatform === 'poki') {
    return withTimeout(getPoki().rewardedBreak().catch(() => false), 30000, false).finally(restoreMute);
  }

  if (activePlatform === 'crazygames') {
    const cg = getCG();
    if (!cg) {
      restoreMute();
      return Promise.resolve(false);
    }
    return withTimeout(
      new Promise<boolean>((resolve) => {
        cg.ad.requestAd('rewarded', {
          adStarted: () => {
            if (muteCallback) muteCallback(true);
          },
          adFinished: () => resolve(true),
          adError: () => resolve(false)
        });
      }),
      45000,
      false
    ).finally(restoreMute);
  }

  restoreMute();
  return Promise.resolve(false);
}

export function sdkMovePill(topPercent: number, topPx: number): void {
  if (activePlatform !== 'poki') return;
  try {
    getPoki().movePill(topPercent, topPx);
  } catch {
    // ignore outside Poki frame
  }
}
