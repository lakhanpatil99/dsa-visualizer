/**
 * Pure session & route policy for the Automation Academy promotional popup
 * and Back-to-Top scroll threshold helpers.
 */

export const PROMO_POPUP_SESSION_KEY = 'algomania_academy_promo_state_v2';
export const PROMO_POPUP_DELAY_MS = 10000; // Initial reveal: 10s after opening site
export const PROMO_CADENCE_DELAYS_MS = [10000, 60000, 120000]; // 10s -> 60s -> 120s
export const MAX_PROMO_IMPRESSIONS = PROMO_CADENCE_DELAYS_MS.length;
export const BACK_TO_TOP_SCROLL_THRESHOLD = 380;

export const EXCLUDED_PROMO_PREFIXES = [
  '/webinars',
  '/my-webinars',
  '/admin',
  '/login',
  '/register',
  '/verify-email',
  '/forgot-password',
  '/internships/apply',
  '/internships/payment-status',
  '/certificates/verify',
  '/system-design-notes',
  '/cold-emails',
  '/cold-email-playbook',
  '/my-downloads',
  '/test-auth',
];

export function isPromoRouteExcluded(pathname) {
  if (!pathname || typeof pathname !== 'string') return true;
  const normalized = pathname.trim().toLowerCase();
  return EXCLUDED_PROMO_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

export function shouldShowAcademyPromo({
  pathname,
  sessionDismissed = false,
  hasBlockingModal = false,
}) {
  if (sessionDismissed) return false;
  if (hasBlockingModal) return false;
  if (isPromoRouteExcluded(pathname)) return false;
  return true;
}

export function readPromoState(storage) {
  const defaultState = { impressions: 0, nextEligibleAt: null, completed: false };
  try {
    if (!storage || typeof storage.getItem !== 'function') return defaultState;
    const raw = storage.getItem(PROMO_POPUP_SESSION_KEY);
    if (!raw) return defaultState;
    if (raw === '1') return { impressions: MAX_PROMO_IMPRESSIONS, nextEligibleAt: null, completed: true };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaultState;
    return {
      impressions: Number.isFinite(parsed.impressions) ? parsed.impressions : 0,
      nextEligibleAt: Number.isFinite(parsed.nextEligibleAt) ? parsed.nextEligibleAt : null,
      completed: Boolean(parsed.completed),
    };
  } catch {
    return defaultState;
  }
}

export function writePromoState(storage, state) {
  try {
    if (!storage || typeof storage.setItem !== 'function') return false;
    storage.setItem(PROMO_POPUP_SESSION_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/**
 * Computes milliseconds until next eligible promo display:
 * - Fresh session (0 impressions): 10,000ms (10s)
 * - After 1st close: +60,000ms (60s)
 * - After 2nd close: +120,000ms (120s)
 * - After 3rd close or click-through: null (never repeats)
 */
export function getNextPromoDelayMs(storage, now = Date.now()) {
  const state = readPromoState(storage);
  if (state.completed || state.impressions >= MAX_PROMO_IMPRESSIONS) {
    return null;
  }
  if (state.impressions === 0 && !state.nextEligibleAt) {
    return PROMO_CADENCE_DELAYS_MS[0];
  }
  if (state.nextEligibleAt) {
    return Math.max(0, state.nextEligibleAt - now);
  }
  return PROMO_CADENCE_DELAYS_MS[state.impressions] ?? null;
}

/**
 * Records a user dismissal (Close / Maybe Later) and schedules the next reminder (60s -> 120s),
 * stopping permanently once MAX_PROMO_IMPRESSIONS is reached.
 */
export function scheduleNextPromoImpression(storage, now = Date.now()) {
  const prev = readPromoState(storage);
  if (prev.completed) return prev;
  const nextCount = prev.impressions + 1;
  if (nextCount >= MAX_PROMO_IMPRESSIONS) {
    const doneState = { impressions: nextCount, nextEligibleAt: null, completed: true };
    writePromoState(storage, doneState);
    return doneState;
  }
  const delayMs = PROMO_CADENCE_DELAYS_MS[nextCount];
  const nextState = {
    impressions: nextCount,
    nextEligibleAt: now + delayMs,
    completed: false,
  };
  writePromoState(storage, nextState);
  return nextState;
}

export function readPromoDismissed(storage) {
  const state = readPromoState(storage);
  return Boolean(state.completed || state.impressions >= MAX_PROMO_IMPRESSIONS);
}

export function markPromoDismissed(storage) {
  return writePromoState(storage, {
    impressions: MAX_PROMO_IMPRESSIONS,
    nextEligibleAt: null,
    completed: true,
  });
}

export function shouldShowBackToTop(scrollY, threshold = BACK_TO_TOP_SCROLL_THRESHOLD) {
  return Number.isFinite(Number(scrollY)) && Number(scrollY) >= threshold;
}
