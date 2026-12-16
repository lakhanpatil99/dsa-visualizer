/**
 * Pure helper utilities for AlgoMania's unified Firebase Email Action handler (/auth/action).
 * Handles query parsing, safe continueUrl validation (open-redirect defense),
 * password requirement evaluation, email masking, and error categorization.
 */

export const FIREBASE_ACTION_MODES = Object.freeze({
  RESET_PASSWORD: 'resetPassword',
  VERIFY_EMAIL: 'verifyEmail',
  VERIFY_AND_CHANGE_EMAIL: 'verifyAndChangeEmail',
  RECOVER_EMAIL: 'recoverEmail',
});

export const SUPPORTED_FIREBASE_ACTION_MODES = Object.freeze([
  FIREBASE_ACTION_MODES.RESET_PASSWORD,
  FIREBASE_ACTION_MODES.VERIFY_EMAIL,
  FIREBASE_ACTION_MODES.VERIFY_AND_CHANGE_EMAIL,
  FIREBASE_ACTION_MODES.RECOVER_EMAIL,
]);

const DEFAULT_ALLOWED_ORIGINS = [
  'https://www.algomania.in',
  'https://algomania.in',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

function firstQueryValue(value) {
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0].trim() : '';
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Safely parses Firebase email action query parameters.
 * Deliberately ignores `apiKey` for authorization decisions (uses initialized Firebase app).
 */
export function parseFirebaseActionParams(query = {}) {
  const safeQuery = query && typeof query === 'object' ? query : {};
  const mode = firstQueryValue(safeQuery.mode);
  const oobCode = firstQueryValue(safeQuery.oobCode);
  const continueUrl = firstQueryValue(safeQuery.continueUrl);
  const lang = firstQueryValue(safeQuery.lang) || 'en';

  return {
    mode,
    oobCode,
    continueUrl,
    lang,
    hasAnyActionParam: Boolean(mode || oobCode),
    isSupportedMode: SUPPORTED_FIREBASE_ACTION_MODES.includes(mode),
  };
}

/**
 * Strictly validates `continueUrl` to block open redirects, javascript:/data: URIs,
 * protocol-relative URLs (//evil.com), and unapproved external hosts.
 */
export function sanitizeContinueUrl(
  rawUrl,
  { currentOrigin = '', defaultPath = '/login' } = {}
) {
  const safeDefault =
    typeof defaultPath === 'string' && defaultPath.startsWith('/') && !defaultPath.startsWith('//')
      ? defaultPath
      : '/login';

  if (typeof rawUrl !== 'string') return safeDefault;
  const trimmed = rawUrl.trim();
  if (!trimmed) return safeDefault;

  // Reject control chars, backslashes, or protocol-relative tricks upfront
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return safeDefault;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return safeDefault;

  // Reject explicit dangerous schemes even before URL parsing
  if (/^(?:javascript|data|vbscript|file):/i.test(trimmed)) {
    return safeDefault;
  }

  // Allow safe internal paths directly
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  const allowedOrigins = new Set(DEFAULT_ALLOWED_ORIGINS);
  if (typeof currentOrigin === 'string' && /^https?:\/\/[^/]+$/i.test(currentOrigin.trim())) {
    allowedOrigins.add(currentOrigin.trim().toLowerCase());
  }

  const baseOrigin =
    typeof currentOrigin === 'string' && /^https?:\/\/[^/]+$/i.test(currentOrigin.trim())
      ? currentOrigin.trim()
      : 'https://www.algomania.in';

  try {
    const parsed = new URL(trimmed, baseOrigin);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return safeDefault;
    }

    const parsedOrigin = parsed.origin.toLowerCase();
    if (!allowedOrigins.has(parsedOrigin)) {
      return safeDefault;
    }

    const relativeTarget = `${parsed.pathname}${parsed.search}${parsed.hash}` || safeDefault;
    if (!relativeTarget.startsWith('/') || relativeTarget.startsWith('//')) {
      return safeDefault;
    }
    return relativeTarget;
  } catch {
    return safeDefault;
  }
}

/**
 * Masks an email address while preserving user recognition (e.g., "la***l@gmail.com").
 */
export function maskEmailAddress(email) {
  if (typeof email !== 'string') return '';
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0 || atIdx === trimmed.length - 1) return trimmed;

  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);

  if (local.length <= 2) {
    return `${local[0]}***@${domain}`;
  }
  return `${local.slice(0, 2)}***${local.slice(-1)}@${domain}`;
}

/**
 * Evaluates password requirements aligned with existing AlgoMania registration UX
 * (`register.js` >= 6 chars baseline) without inventing conflicting server policies.
 */
export function evaluatePasswordRequirements(password = '', confirmPassword = '') {
  const pwd = typeof password === 'string' ? password : '';
  const confirm = typeof confirmPassword === 'string' ? confirmPassword : '';

  const criteria = {
    minLength: pwd.length >= 6,
    hasUpper: /[A-Z]/.test(pwd),
    hasLower: /[a-z]/.test(pwd),
    hasNumber: /[0-9]/.test(pwd),
  };

  const score = Object.values(criteria).filter(Boolean).length;
  const label = !pwd ? '' : score <= 1 ? 'Weak' : score <= 3 ? 'Medium' : 'Strong';
  const matches = Boolean(pwd && confirm && pwd === confirm);

  return {
    criteria,
    score,
    label,
    matches,
    canSubmit: criteria.minLength && matches,
  };
}

/**
 * Classifies Firebase email action error codes into deterministic UI fallback categories.
 */
export function classifyActionError(err) {
  const code = String(err?.code || '');
  switch (code) {
    case 'auth/expired-action-code':
      return 'expired';
    case 'auth/invalid-action-code':
    case 'MISSING_OOB_CODE':
      return 'invalid';
    case 'auth/network-request-failed':
      return 'network';
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return 'weak-password';
    case 'auth/user-disabled':
      return 'user-disabled';
    default:
      return 'generic';
  }
}
