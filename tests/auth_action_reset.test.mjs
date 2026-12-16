import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  classifyActionError,
  evaluatePasswordRequirements,
  FIREBASE_ACTION_MODES,
  maskEmailAddress,
  parseFirebaseActionParams,
  sanitizeContinueUrl,
} from '../src/components/auth/actionHelpers.js';
import * as authService from '../lib/authService.js';
import {
  isPromoRouteExcluded,
  shouldShowAcademyPromo,
} from '../lib/webinars/promoPopupPolicy.js';
import { ALGOMANIA_INTRO_SCRIPT } from '../src/components/intro/algoManiaIntroSource.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

test('1 & 2. parseFirebaseActionParams detects direct access, unsupported mode, and missing oobCode', () => {
  const empty = parseFirebaseActionParams({});
  assert.equal(empty.hasAnyActionParam, false);
  assert.equal(empty.isSupportedMode, false);
  assert.equal(empty.mode, '');
  assert.equal(empty.oobCode, '');

  const unsupported = parseFirebaseActionParams({ mode: 'unknownMode', oobCode: 'abc' });
  assert.equal(unsupported.hasAnyActionParam, true);
  assert.equal(unsupported.isSupportedMode, false);

  const missingCode = parseFirebaseActionParams({ mode: 'resetPassword' });
  assert.equal(missingCode.hasAnyActionParam, true);
  assert.equal(missingCode.isSupportedMode, true);
  assert.equal(missingCode.oobCode, '');
});

test('3 & 4. classifyActionError distinguishes expired, invalid/already-used, network, and weak-password codes', () => {
  assert.equal(classifyActionError({ code: 'auth/expired-action-code' }), 'expired');
  assert.equal(classifyActionError({ code: 'auth/invalid-action-code' }), 'invalid');
  assert.equal(classifyActionError({ code: 'MISSING_OOB_CODE' }), 'invalid');
  assert.equal(classifyActionError({ code: 'auth/network-request-failed' }), 'network');
  assert.equal(classifyActionError({ code: 'auth/weak-password' }), 'weak-password');
  assert.equal(
    classifyActionError({ code: 'auth/password-does-not-meet-requirements' }),
    'weak-password'
  );
  assert.equal(classifyActionError({ code: 'auth/user-disabled' }), 'user-disabled');
});

test('5 & 6. verifyPasswordResetActionCode and confirmPasswordResetAction execute Firebase calls cleanly', async () => {
  const mockAuth = { app: 'mock', currentUser: null };
  let verifiedWith = null;
  const verifyResult = await authService.verifyPasswordResetActionCode('valid-oob-123', {
    authInstance: mockAuth,
    verifyFn: async (a, code) => {
      verifiedWith = { a, code };
      return 'learner@algomania.in';
    },
  });

  assert.equal(verifiedWith.a, mockAuth);
  assert.equal(verifiedWith.code, 'valid-oob-123');
  assert.equal(verifyResult.email, 'learner@algomania.in');
  assert.equal(maskEmailAddress(verifyResult.email), 'le***r@algomania.in');
  assert.equal(maskEmailAddress('ab@example.com'), 'a***@example.com');

  let confirmedWith = null;
  const confirmResult = await authService.confirmPasswordResetAction(
    'valid-oob-123',
    'StrongPass123',
    {
      authInstance: mockAuth,
      confirmFn: async (a, code, pwd) => {
        confirmedWith = { a, code, pwd };
      },
    }
  );
  assert.deepEqual(confirmResult, { success: true });
  assert.equal(confirmedWith.code, 'valid-oob-123');
  assert.equal(confirmedWith.pwd, 'StrongPass123');

  await assert.rejects(
    () => authService.verifyPasswordResetActionCode('', { authInstance: mockAuth }),
    (err) => err.code === 'MISSING_OOB_CODE'
  );
});

test('7 & 8. evaluatePasswordRequirements validates weak, strong, and mismatched passwords', () => {
  const tooShort = evaluatePasswordRequirements('12345', '12345');
  assert.equal(tooShort.criteria.minLength, false);
  assert.equal(tooShort.canSubmit, false);

  const mismatch = evaluatePasswordRequirements('StrongPass1', 'StrongPass2');
  assert.equal(mismatch.criteria.minLength, true);
  assert.equal(mismatch.matches, false);
  assert.equal(mismatch.canSubmit, false);

  const strong = evaluatePasswordRequirements('AlgoMania2026', 'AlgoMania2026');
  assert.equal(strong.score, 4);
  assert.equal(strong.label, 'Strong');
  assert.equal(strong.matches, true);
  assert.equal(strong.canSubmit, true);

  assert.match(
    authService.getFriendlyAuthErrorMessage({ code: 'auth/weak-password' }),
    /too weak/i
  );
  assert.match(
    authService.getFriendlyAuthErrorMessage({ code: 'auth/password-does-not-meet-requirements' }),
    /security requirements/i
  );
});

test('10 & 11. sanitizeContinueUrl blocks open redirects while permitting safe AlgoMania targets', () => {
  const ctx = { currentOrigin: 'https://www.algomania.in', defaultPath: '/login' };

  // Unsafe external / XSS targets must fall back to /login
  for (const unsafe of [
    'https://evil.com/phish',
    'http://evil.com',
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    '//evil.com/steal',
    '/\\evil.com',
    'https://algomania.in.evil.com/login',
  ]) {
    assert.equal(
      sanitizeContinueUrl(unsafe, ctx),
      '/login',
      `Expected unsafe continueUrl "${unsafe}" to fall back cleanly`
    );
  }

  // Safe internal & approved AlgoMania origins
  assert.equal(sanitizeContinueUrl('/dashboard', ctx), '/dashboard');
  assert.equal(sanitizeContinueUrl('/login?reset=1', ctx), '/login?reset=1');
  assert.equal(
    sanitizeContinueUrl('https://www.algomania.in/dashboard?tab=stats', ctx),
    '/dashboard?tab=stats'
  );
  assert.equal(
    sanitizeContinueUrl('https://algomania.in/login', ctx),
    '/login'
  );
  assert.equal(
    sanitizeContinueUrl('http://localhost:3000/app', {
      currentOrigin: 'http://localhost:3000',
      defaultPath: '/login',
    }),
    '/app'
  );
});

test('12. All four Firebase action modes are supported cleanly by action helpers and authService', async () => {
  assert.deepEqual(Object.values(FIREBASE_ACTION_MODES), [
    'resetPassword',
    'verifyEmail',
    'verifyAndChangeEmail',
    'recoverEmail',
  ]);

  let reloaded = false;
  const mockAuthWithUser = {
    currentUser: {
      emailVerified: true,
      reload: async () => {
        reloaded = true;
      },
    },
  };

  let inspectedCode = '';
  const info = await authService.inspectEmailActionCode('change-code-77', {
    authInstance: mockAuthWithUser,
    checkFn: async (_a, code) => {
      inspectedCode = code;
      return { operation: 'VERIFY_AND_CHANGE_EMAIL', data: { email: 'new@algomania.in' } };
    },
  });
  assert.equal(inspectedCode, 'change-code-77');
  assert.equal(info.data.email, 'new@algomania.in');

  let appliedCode = '';
  const applyRes = await authService.applyEmailActionCode('verify-code-88', {
    authInstance: mockAuthWithUser,
    applyFn: async (_a, code) => {
      appliedCode = code;
    },
  });
  assert.equal(appliedCode, 'verify-code-88');
  assert.equal(reloaded, true);
  assert.equal(applyRes.applied, true);
  assert.equal(applyRes.emailVerified, true);
});

test('13. Promo popup and intro gatekeeper exclude /auth/action safely', () => {
  assert.equal(isPromoRouteExcluded('/auth'), true);
  assert.equal(isPromoRouteExcluded('/auth/action'), true);
  assert.equal(
    shouldShowAcademyPromo({
      pathname: '/auth/action',
      sessionDismissed: false,
      hasBlockingModal: false,
    }),
    false
  );
  assert.match(ALGOMANIA_INTRO_SCRIPT, /\/auth\//);
});

test('9, 14 & 15. pages/auth/action.js satisfies security, navigation, accessibility, and responsive invariants', () => {
  const actionPageCode = fs.readFileSync(path.join(ROOT, 'pages', 'auth', 'action.js'), 'utf8');
  const bgCssCode = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'auth', 'AuthAction.module.css'),
    'utf8'
  );

  // Must NOT use restrictive wrappers that break signed-in/out or multi-tab email flows
  assert.doesNotMatch(actionPageCode, /PublicOnlyRoute|ProtectedRoute|EmailVerificationGuard/);

  // Must render password reset form ONLY after verifyPasswordResetActionCode succeeds
  assert.match(actionPageCode, /verifyPasswordResetActionCode/);
  assert.match(actionPageCode, /confirmPasswordResetAction/);
  assert.match(actionPageCode, /inspectEmailActionCode/);
  assert.match(actionPageCode, /applyEmailActionCode/);
  assert.match(actionPageCode, /refreshUserRef\.current/);
  assert.match(actionPageCode, /\/api\/auth\/onboarding\/complete/);

  // Security & privacy invariants
  assert.match(actionPageCode, /<meta name="referrer" content="no-referrer" \/>/);
  assert.doesNotMatch(actionPageCode, /localStorage\.setItem|sessionStorage\.setItem/);
  assert.doesNotMatch(actionPageCode, /history\.back\(\)/);

  // Duplicate submission guard
  assert.match(actionPageCode, /isSubmittingRef\.current/);
  assert.match(actionPageCode, /disabled=\{isSubmitting\}/);

  // Required fallback & completion states present
  for (const stateName of [
    'verifying',
    'direct_access',
    'unsupported_mode',
    'invalid_link',
    'expired_link',
    'network_error',
    'reset_form',
    'reset_success',
    'verify_email_success',
    'email_change_success',
    'recover_email_success',
  ]) {
    assert.match(actionPageCode, new RegExp(stateName), `Missing expected state: ${stateName}`);
  }

  // Design tokens, 44px touch targets & prefers-reduced-motion compliance
  assert.match(actionPageCode, /#EF592A/);
  assert.match(actionPageCode, /#28533D/);
  assert.match(actionPageCode, /min-h-\[44px\]/);
  assert.match(actionPageCode, /motion-reduce:/);
  assert.match(bgCssCode, /prefers-reduced-motion:\s*reduce/);
  assert.match(bgCssCode, /overflow-x:\s*clip/);
});

test('16. authService preserves all existing exported authentication and backend sync functions', () => {
  const expectedExports = [
    'getFriendlyAuthErrorMessage',
    'registerWithEmailPassword',
    'loginWithEmailPassword',
    'loginWithGoogle',
    'resendVerificationEmail',
    'confirmEmailVerification',
    'reloadCurrentUser',
    'requestPasswordReset',
    'updateCurrentUserPassword',
    'updateCurrentUserProfile',
    'changeCurrentUserEmail',
    'logoutUser',
    'syncUserWithBackend',
    'deleteUserAccount',
    'verifyPasswordResetActionCode',
    'confirmPasswordResetAction',
    'inspectEmailActionCode',
    'applyEmailActionCode',
  ];

  for (const fnName of expectedExports) {
    assert.equal(typeof authService[fnName], 'function', `Expected export authService.${fnName}`);
  }
});
