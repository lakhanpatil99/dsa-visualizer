/**
 * Shared configuration and pure display rules for AlgoMania Android app promotion.
 * SSR-safe: never accesses window/document unless passed explicitly or guarded.
 */

export const ANDROID_APP_PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=in.algomania.app';
export const ANDROID_APP_ICON_SRC = '/Playstorelogo.png';
export const ANDROID_APP_ICON_DIMENSIONS = Object.freeze({ width: 114, height: 128 });
export const ANDROID_APP_BANNER_DISMISS_KEY = 'algomania_android_promo_dismissed_v1';
export const ANDROID_APP_BANNER_DISMISS_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function isIosUserAgent(userAgent = '') {
  if (typeof userAgent !== 'string' || !userAgent) return false;
  return /iPhone|iPad|iPod/i.test(userAgent);
}

export function isAndroidBrowserUserAgent(userAgent = '') {
  if (typeof userAgent !== 'string' || !userAgent) return false;
  if (isIosUserAgent(userAgent)) return false;
  return /Android/i.test(userAgent);
}

export function isAndroidPromoBannerDismissed({
  storage = null,
  now = Date.now(),
} = {}) {
  try {
    const raw = storage?.getItem?.(ANDROID_APP_BANNER_DISMISS_KEY);
    if (!raw) return false;
    const dismissedAt = Number(raw);
    if (!Number.isFinite(dismissedAt) || dismissedAt <= 0) return false;
    return now - dismissedAt < ANDROID_APP_BANNER_DISMISS_TTL_MS;
  } catch {
    return false;
  }
}

export function dismissAndroidPromoBanner({
  storage = typeof window !== 'undefined' ? window.localStorage : null,
  now = Date.now(),
} = {}) {
  try {
    storage?.setItem?.(ANDROID_APP_BANNER_DISMISS_KEY, String(now));
    return true;
  } catch {
    return false;
  }
}

export function shouldShowAndroidPromoBanner({
  isAppShell = false,
  userAgent = '',
  pathname = '/',
  storage = null,
  now = Date.now(),
} = {}) {
  if (isAppShell) return false;
  if (!isAndroidBrowserUserAgent(userAgent)) return false;

  const cleanPath = typeof pathname === 'string' ? pathname : '/';
  if (
    cleanPath.startsWith('/labs/system-design') ||
    cleanPath.startsWith('/admin') ||
    cleanPath === '/login' ||
    cleanPath === '/register' ||
    cleanPath === '/forgot-password' ||
    cleanPath === '/verify-email' ||
    cleanPath.startsWith('/auth/')
  ) {
    return false;
  }

  return !isAndroidPromoBannerDismissed({ storage, now });
}
