/**
 * Pure session & route policy for the Automation Academy promotional popup
 * and Back-to-Top scroll threshold helpers.
 */

export const PROMO_POPUP_SESSION_KEY = 'algomania_academy_promo_dismissed_v1';
export const PROMO_POPUP_DELAY_MS = 11500;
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

export function readPromoDismissed(storage) {
  try {
    if (!storage || typeof storage.getItem !== 'function') return false;
    return storage.getItem(PROMO_POPUP_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function markPromoDismissed(storage) {
  try {
    if (!storage || typeof storage.setItem !== 'function') return false;
    storage.setItem(PROMO_POPUP_SESSION_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

export function shouldShowBackToTop(scrollY, threshold = BACK_TO_TOP_SCROLL_THRESHOLD) {
  return Number.isFinite(Number(scrollY)) && Number(scrollY) >= threshold;
}
