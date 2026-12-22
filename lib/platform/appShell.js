import { useEffect, useState } from 'react';

export const APP_SHELL_ATTR = 'data-am-app';
export const APP_SHELL_STORAGE_KEY = 'am_app_shell';
export const APP_UNAVAILABLE_NOTICE =
  "Already unlocked on your account? Sign in to access your library. New purchases aren't available in the Android app.";

export const PAID_SEARCH_ITEM_IDS = Object.freeze([
  'system_design_notes',
  'outreach_tracker_xlsx',
  'automation_academy_webinars',
]);

/**
 * Compile-time kill switches (NEXT_PUBLIC_* read statically for Next.js client inlining).
 */
export function isAppShellFeatureDisabled() {
  return process.env.NEXT_PUBLIC_DISABLE_APP_MODE === 'true';
}

export function isAppModeAdGateDisabled() {
  return process.env.NEXT_PUBLIC_DISABLE_APP_AD_GATE === 'true';
}

export function isAppModePaymentGateDisabled() {
  return process.env.NEXT_PUBLIC_DISABLE_APP_PAYMENT_GATE === 'true';
}

/**
 * Synchronous head script embedded in pages/_document.js before first paint.
 * Uses URL (?source=twa), document.referrer (android-app://), sessionStorage,
 * or Android standalone display-mode. Never touches cookies or localStorage.
 */
export const APP_SHELL_BOOT_SCRIPT = `(function(){try{var d=document.documentElement;var s='';try{s=window.location.search||'';}catch(e){}var hasTwaParam=/(?:^|[?&])source=twa(?:&|$)/i.test(s);var ref='';try{ref=document.referrer||'';}catch(e){}var fromAndroidApp=ref.indexOf('android-app://')===0;var stored=false;try{stored=window.sessionStorage.getItem('am_app_shell')==='1';}catch(e){}var ua='';try{ua=navigator.userAgent||'';}catch(e){}var isAndroid=/Android/i.test(ua);var isStandalone=false;try{isStandalone=Boolean(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches);}catch(e){}if(hasTwaParam||fromAndroidApp||stored||(isAndroid&&isStandalone)){d.setAttribute('data-am-app','1');try{window.sessionStorage.setItem('am_app_shell','1');}catch(e){}}}catch(e){}})();`;

/**
 * Pure detector for unit tests and client fallback checks.
 */
export function detectAppShellFromEnvironment(env = {}) {
  if (isAppShellFeatureDisabled()) return false;

  const attrValue =
    typeof env.htmlAttr === 'string'
      ? env.htmlAttr
      : typeof env.documentElement?.getAttribute === 'function'
      ? env.documentElement.getAttribute(APP_SHELL_ATTR)
      : '';
  if (attrValue === '1') return true;

  const search = typeof env.search === 'string' ? env.search : '';
  const hasTwaParam = /(?:^|[?&])source=twa(?:&|$)/i.test(search);

  const referrer = typeof env.referrer === 'string' ? env.referrer : '';
  const fromAndroidApp = referrer.startsWith('android-app://');

  let stored = false;
  try {
    stored = env.sessionStorage?.getItem?.(APP_SHELL_STORAGE_KEY) === '1';
  } catch {
    stored = false;
  }

  const ua = typeof env.userAgent === 'string' ? env.userAgent : '';
  const isAndroid = /Android/i.test(ua);
  let isStandalone = false;
  try {
    isStandalone = Boolean(env.matchMedia?.('(display-mode: standalone)')?.matches);
  } catch {
    isStandalone = false;
  }

  const detected = Boolean(
    hasTwaParam || fromAndroidApp || stored || (isAndroid && isStandalone)
  );

  if (detected) {
    try {
      env.sessionStorage?.setItem?.(APP_SHELL_STORAGE_KEY, '1');
    } catch {
      // Ignore restricted sessionStorage contexts
    }
    try {
      env.documentElement?.setAttribute?.(APP_SHELL_ATTR, '1');
    } catch {
      // Ignore read-only DOM mocks
    }
  }

  return detected;
}

/**
 * Client-only runtime detector. Always returns false during SSR.
 */
export function isAppShellClient() {
  if (isAppShellFeatureDisabled()) return false;
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;

  return detectAppShellFromEnvironment({
    documentElement: document.documentElement,
    search: window.location?.search || '',
    referrer: document.referrer || '',
    sessionStorage: window.sessionStorage,
    userAgent: window.navigator?.userAgent || '',
    matchMedia: typeof window.matchMedia === 'function' ? window.matchMedia.bind(window) : null,
  });
}

export function shouldHidePurchasesInApp() {
  if (isAppModePaymentGateDisabled()) return false;
  return isAppShellClient();
}

/**
 * React hook returning false on initial render (preventing hydration mismatch
 * and preserving byte-for-byte identical SSR/browser DOM) and syncing to true
 * inside useEffect only when app mode is active.
 */
export function useIsAppShell() {
  const [isAppShell, setIsAppShell] = useState(false);

  useEffect(() => {
    setIsAppShell(isAppShellClient());
  }, []);

  return isAppShell;
}

export function useHidePurchasesInApp() {
  const isAppShell = useIsAppShell();
  if (isAppModePaymentGateDisabled()) return false;
  return isAppShell;
}
