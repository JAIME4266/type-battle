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

export function getSDK(): PokiSDKInterface {
  if (!window.PokiSDK) {
    window.PokiSDK = noopSDK;
  }
  return window.PokiSDK;
}

export async function initSDK(): Promise<void> {
  const sdk = getSDK();
  try {
    await sdk.init();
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
  return getSDK().commercialBreak().catch(() => {});
}

export function sdkRewardedBreak(): Promise<boolean> {
  return getSDK().rewardedBreak().catch(() => false);
}

export function sdkMovePill(topPercent: number, topPx: number): void {
  try {
    getSDK().movePill(topPercent, topPx);
  } catch {
    // ignore outside Poki frame
  }
}
