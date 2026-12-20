import type { PokiSDKInterface } from './types.ts';

const noopSDK: PokiSDKInterface = {
  init: () => Promise.resolve(),
  gameLoadingFinished: () => {},
  gameplayStart: () => {},
  gameplayStop: () => {},
  commercialBreak: () => Promise.resolve(),
  rewardedBreak: () => Promise.resolve(false),
  movePill: () => {}
};

let gameplayActive = false;

function isPokiHost(): boolean {
  const host = window.location.hostname;
  const params = new URLSearchParams(window.location.search);
  return (
    params.get('sdk') === 'poki' ||
    host.endsWith('poki.com') ||
    host.endsWith('poki-gdn.com') ||
    host.endsWith('poki.dev')
  );
}

function loadPokiScript(): Promise<void> {
  return new Promise((resolve) => {
    if (window.PokiSDK) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js';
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

export function getSDK(): PokiSDKInterface {
  if (!window.PokiSDK) {
    window.PokiSDK = noopSDK;
  }
  return window.PokiSDK;
}

export async function initSDK(): Promise<void> {
  if (!isPokiHost()) {
    window.PokiSDK = noopSDK;
    return;
  }
  await withTimeout(loadPokiScript(), 2000, undefined);
  const sdk = getSDK();
  try {
    await withTimeout(sdk.init(), 2000, undefined);
  } catch {
    window.PokiSDK = noopSDK;
  }
}

export function sdkLoadingFinished(): void {
  getSDK().gameLoadingFinished();
}

export function sdkGameplayStart(): void {
  if (!gameplayActive) {
    gameplayActive = true;
    getSDK().gameplayStart();
  }
}

export function sdkGameplayStop(): void {
  if (gameplayActive) {
    gameplayActive = false;
    getSDK().gameplayStop();
  }
}

export function sdkCommercialBreak(): Promise<void> {
  return withTimeout(getSDK().commercialBreak().catch(() => {}), 3000, undefined);
}

export function sdkRewardedBreak(): Promise<boolean> {
  return withTimeout(getSDK().rewardedBreak().catch(() => false), 3000, false);
}

export function sdkMovePill(topPercent: number, topPx: number): void {
  try {
    getSDK().movePill(topPercent, topPx);
  } catch {
    // ignore outside Poki frame
  }
}
