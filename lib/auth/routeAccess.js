/**
 * Site-wide route authentication policy and safe returnUrl helpers.
 * Deny-by-default: any page route not explicitly listed in PUBLIC_PAGE_PATHNAMES
 * requires an authenticated, email-verified user session.
 */

export const PUBLIC_PAGE_PATHNAMES = Object.freeze([
  '/',
  '/login',
  '/register',
  '/forgot-password',
  '/verify-email',
  '/auth/action',
  '/certificates/verify',
  '/certificates/verify/[certificateId]',
  '/terms',
  '/privacy',
  '/account-deletion',
  '/refund-policy',
  '/contact',
  '/404',
  '/_error',
  '/sitemap.xml',
]);

const PUBLIC_PAGE_SET = new Set(PUBLIC_PAGE_PATHNAMES);

const AUTH_ENTRY_PATHNAMES = new Set([
  '/login',
  '/register',
  '/forgot-password',
  '/verify-email',
  '/auth/action',
]);

function stripQueryAndHash(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return '';
  return rawPath.trim().split('?')[0].split('#')[0];
}

function normalizeRoutePathname(rawPath) {
  const clean = stripQueryAndHash(rawPath);
  if (!clean) return '';
  if (clean.length > 1 && clean.endsWith('/')) {
    return clean.slice(0, -1);
  }
  return clean;
}

/**
 * Returns true ONLY for the explicit public allowlist routes.
 * Unknown, missing, or newly added page routes default to protected (false).
 */
export function isPublicPageRoute(pathname) {
  const normalized = normalizeRoutePathname(pathname);
  if (!normalized) return false;

  if (PUBLIC_PAGE_SET.has(normalized)) {
    return true;
  }

  // Support resolved dynamic verification paths (e.g. /certificates/verify/AM-12345 from QR codes)
  if (normalized.startsWith('/certificates/verify/')) {
    return true;
  }

  return false;
}

/**
 * Accepts only safe same-site relative paths for post-auth redirects.
 * Rejects protocol-relative URLs, external origins, backslashes, control chars,
 * script/data schemes, and auth-entry paths to prevent open redirects and loops.
 */
export function sanitizeReturnUrl(rawReturnUrl, fallback = '/') {
  if (typeof rawReturnUrl !== 'string') return fallback;

  const trimmed = rawReturnUrl.trim();
  if (!trimmed) return fallback;

  // Reject ASCII control characters (newlines, tabs, NUL, etc.)
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return fallback;

  // Reject backslashes or protocol-relative prefixes (//evil.com, /\evil.com, etc.)
  if (trimmed.includes('\\') || !trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return fallback;
  }

  // Guard against percent-encoded slashes/backslashes in authority position (/%2f/evil.com, /%5cevil.com)
  try {
    const decodedPrefix = decodeURIComponent(trimmed.slice(0, 16));
    if (
      decodedPrefix.startsWith('//') ||
      decodedPrefix.includes('\\') ||
      /^\/+\s*https?:/i.test(decodedPrefix)
    ) {
      return fallback;
    }
  } catch {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, 'https://algomania.internal');
    if (parsed.origin !== 'https://algomania.internal') {
      return fallback;
    }
    const normalizedPath = normalizeRoutePathname(parsed.pathname);
    if (!normalizedPath || normalizedPath.startsWith('//')) {
      return fallback;
    }
    if (AUTH_ENTRY_PATHNAMES.has(normalizedPath)) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function buildLoginRedirectUrl(currentAsPath) {
  const safeTarget = sanitizeReturnUrl(currentAsPath, '/');
  if (!safeTarget || safeTarget === '/') {
    return '/login';
  }
  return `/login?returnUrl=${encodeURIComponent(safeTarget)}`;
}

export function buildVerifyEmailRedirectUrl(currentAsPath) {
  const safeTarget = sanitizeReturnUrl(currentAsPath, '/');
  if (!safeTarget || safeTarget === '/') {
    return '/verify-email';
  }
  return `/verify-email?returnUrl=${encodeURIComponent(safeTarget)}`;
}

export function buildAuthHrefWithReturnUrl(authPath, rawReturnUrl) {
  const safeTarget = sanitizeReturnUrl(rawReturnUrl, '');
  if (!safeTarget || safeTarget === '/') {
    return authPath;
  }
  return `${authPath}?returnUrl=${encodeURIComponent(safeTarget)}`;
}

/**
 * Pure decision function for the site-wide _app.js auth guard.
 * Uses only client AuthContext state — performs zero network or DB calls.
 */
export function resolveAuthGuardAction({
  pathname,
  asPath,
  loading,
  authState,
  isAuthenticated,
  isEmailVerified,
}) {
  if (isPublicPageRoute(pathname)) {
    return {
      allow: true,
      showLoader: false,
      redirectTo: null,
    };
  }

  if (loading) {
    return {
      allow: false,
      showLoader: true,
      redirectTo: null,
    };
  }

  if (authState === 'EMAIL_VERIFICATION_REQUIRED') {
    return {
      allow: false,
      showLoader: true,
      redirectTo: buildVerifyEmailRedirectUrl(asPath || pathname),
    };
  }

  if (isAuthenticated && isEmailVerified === false) {
    return {
      allow: false,
      showLoader: true,
      redirectTo: buildVerifyEmailRedirectUrl(asPath || pathname),
    };
  }

  if (!isAuthenticated) {
    return {
      allow: false,
      showLoader: true,
      redirectTo: buildLoginRedirectUrl(asPath || pathname),
    };
  }

  return {
    allow: true,
    showLoader: false,
    redirectTo: null,
  };
}
