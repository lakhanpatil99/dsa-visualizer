/**
 * Pure route matching and visibility helpers for the app-only bottom tab bar.
 */

export const BOTTOM_NAV_TABS = Object.freeze([
  {
    id: 'home',
    label: 'Home',
    href: '/',
    ariaLabel: 'Home',
    useAnchor: false,
  },
  {
    id: 'labs',
    label: 'Labs',
    href: '/labs/system-design',
    ariaLabel: 'Labs',
    useAnchor: true,
  },
  {
    id: 'account',
    label: 'Account',
    href: '/dashboard',
    ariaLabel: 'Account',
    useAnchor: false,
  },
  {
    id: 'verify',
    label: 'Verify',
    href: '/certificates/verify',
    ariaLabel: 'Verify',
    useAnchor: false,
  },
]);

export const TABS = BOTTOM_NAV_TABS;

const HIDDEN_EXACT_ROUTES = new Set([
  '/login',
  '/register',
  '/forgot-password',
  '/verify-email',
  '/auth/action',
  '/404',
  '/_error',
  '/admin',
  '/test-auth',
  '/labs/system-design',
]);

const ACCOUNT_EXACT_ROUTES = new Set([
  '/dashboard',
  '/my-downloads',
  '/my-webinars',
  '/internships/my-applications',
]);

export function normalizePath(pathname) {
  if (!pathname || typeof pathname !== 'string') return '/';
  const withoutQueryOrHash = pathname.trim().split('?')[0].split('#')[0];
  return withoutQueryOrHash.replace(/\/+$/, '') || '/';
}

export function getActiveTab(pathname) {
  const path = normalizePath(pathname);

  // Check Verify first so /certificates/verify/* never matches /certificates*
  if (path === '/certificates/verify' || path.startsWith('/certificates/verify/')) {
    return 'verify';
  }

  if (path === '/') {
    return 'home';
  }

  if (path.startsWith('/labs/')) {
    return 'labs';
  }

  if (
    ACCOUNT_EXACT_ROUTES.has(path) ||
    path.startsWith('/account') ||
    path === '/certificates' ||
    path.startsWith('/certificates/')
  ) {
    return 'account';
  }

  return null;
}

export function shouldHideBottomNav(pathname) {
  const path = normalizePath(pathname);

  if (HIDDEN_EXACT_ROUTES.has(path)) {
    return true;
  }

  if (path.startsWith('/admin/') || path.startsWith('/labs/system-design/')) {
    return true;
  }

  return false;
}
