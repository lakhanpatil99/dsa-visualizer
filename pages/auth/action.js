import React, { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Link from 'next/link';
import PasswordFlowLayout, { PasswordStepIndicator } from '../../src/components/auth/PasswordFlowLayout';
import styles from '../../src/components/auth/AuthAction.module.css';
import AuthContext from '../../src/contexts/AuthContext';
import {
  classifyActionError,
  evaluatePasswordRequirements,
  FIREBASE_ACTION_MODES,
  maskEmailAddress,
  parseFirebaseActionParams,
  sanitizeContinueUrl,
} from '../../src/components/auth/actionHelpers';
import {
  applyEmailActionCode,
  confirmPasswordResetAction,
  getFriendlyAuthErrorMessage,
  inspectEmailActionCode,
  verifyPasswordResetActionCode,
} from '../../lib/authService';
import { auth } from '../../lib/firebase';
import { useBubbleSound } from '../../src/audio/useBubbleSound';

// Module-scoped deduplication for React StrictMode double-mount in development
// (in-memory only; never persisted to localStorage or sessionStorage).
const inFlightVerifications = new Map();
const settledOneTimeActions = new Map();

function runDedupedVerification(key, fn) {
  if (inFlightVerifications.has(key)) {
    return inFlightVerifications.get(key);
  }
  const promise = Promise.resolve()
    .then(fn)
    .finally(() => {
      inFlightVerifications.delete(key);
    });
  inFlightVerifications.set(key, promise);
  return promise;
}

function runDedupedOneTimeAction(key, fn) {
  if (settledOneTimeActions.has(key)) {
    return settledOneTimeActions.get(key);
  }
  const promise = Promise.resolve().then(fn);
  settledOneTimeActions.set(key, promise);
  promise.catch(() => {
    // Allow explicit retry if the call failed due to transient network issues
    settledOneTimeActions.delete(key);
  });
  return promise;
}

export default function FirebaseEmailActionPage() {
  const router = useRouter();
  const authCtx = useContext(AuthContext);
  const { bubbleDrop, authSuccess } = useBubbleSound();

  const refreshUserRef = useRef(authCtx?.refreshUser);
  refreshUserRef.current = authCtx?.refreshUser;

  const newPasswordId = useId();
  const confirmPasswordId = useId();

  const [viewState, setViewState] = useState('verifying');
  const [targetEmail, setTargetEmail] = useState('');
  const [restoredEmail, setRestoredEmail] = useState('');
  const [actionErrorMessage, setActionErrorMessage] = useState('');
  const [hasSignedInUserInTab, setHasSignedInUserInTab] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [touchedConfirm, setTouchedConfirm] = useState(false);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [retryCounter, setRetryCounter] = useState(0);

  const isSubmittingRef = useRef(false);

  const parsedParams = useMemo(
    () => parseFirebaseActionParams(router.isReady ? router.query : {}),
    [router.isReady, router.query]
  );

  const safeContinuePath = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.algomania.in';
    const defaultTarget =
      parsedParams.mode === FIREBASE_ACTION_MODES.VERIFY_EMAIL ? '/' : '/login';
    return sanitizeContinueUrl(parsedParams.continueUrl, {
      currentOrigin: origin,
      defaultPath: defaultTarget,
    });
  }, [parsedParams.continueUrl, parsedParams.mode]);

  const strength = useMemo(
    () => evaluatePasswordRequirements(newPassword, confirmPassword),
    [newPassword, confirmPassword]
  );

  const triggerOnboardingIfSignedIn = useCallback(async () => {
    try {
      if (auth?.currentUser && auth.currentUser.emailVerified) {
        const token = await auth.currentUser.getIdToken(true);
        fetch('/api/auth/onboarding/complete', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ isNewUser: true }),
        }).catch(() => {});
      }
    } catch {
      // Brevo onboarding errors must never interrupt verification
    }
  }, []);

  useEffect(() => {
    if (!router.isReady) return undefined;

    let cancelled = false;
    const { mode, oobCode, hasAnyActionParam, isSupportedMode } = parsedParams;

    // Reset sensitive form state whenever parameters change (e.g., Back/Forward or refresh)
    setNewPassword('');
    setConfirmPassword('');
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setTouchedConfirm(false);
    setFormError('');
    setActionErrorMessage('');
    setTargetEmail('');
    setRestoredEmail('');
    isSubmittingRef.current = false;
    setIsSubmitting(false);

    if (!hasAnyActionParam) {
      setViewState('direct_access');
      return undefined;
    }

    if (!isSupportedMode) {
      setViewState('unsupported_mode');
      return undefined;
    }

    if (!oobCode) {
      setViewState('invalid_link');
      return undefined;
    }

    setViewState('verifying');

    const runAction = async () => {
      try {
        if (mode === FIREBASE_ACTION_MODES.RESET_PASSWORD) {
          const res = await runDedupedVerification(`${mode}:${oobCode}:${retryCounter}`, () =>
            verifyPasswordResetActionCode(oobCode)
          );
          if (cancelled) return;
          setTargetEmail(res?.email || '');
          setViewState('reset_form');
          return;
        }

        if (mode === FIREBASE_ACTION_MODES.VERIFY_EMAIL) {
          const result = await runDedupedOneTimeAction(`${mode}:${oobCode}`, () =>
            applyEmailActionCode(oobCode)
          );
          if (cancelled) return;
          const signedInNow = Boolean(auth?.currentUser);
          setHasSignedInUserInTab(signedInNow);
          if (result?.emailVerified && signedInNow) {
            if (typeof refreshUserRef.current === 'function') {
              await refreshUserRef.current().catch(() => {});
            }
            if (cancelled) return;
            triggerOnboardingIfSignedIn();
          }
          if (typeof authSuccess === 'function') authSuccess();
          setViewState('verify_email_success');
          return;
        }

        if (mode === FIREBASE_ACTION_MODES.VERIFY_AND_CHANGE_EMAIL) {
          const info = await runDedupedOneTimeAction(`check:${mode}:${oobCode}`, () =>
            inspectEmailActionCode(oobCode)
          );
          await runDedupedOneTimeAction(`apply:${mode}:${oobCode}`, () =>
            applyEmailActionCode(oobCode)
          );
          if (cancelled) return;
          if (auth?.currentUser && typeof refreshUserRef.current === 'function') {
            await refreshUserRef.current().catch(() => {});
          }
          if (cancelled) return;
          setTargetEmail(info?.data?.email || '');
          if (typeof authSuccess === 'function') authSuccess();
          setViewState('email_change_success');
          return;
        }

        if (mode === FIREBASE_ACTION_MODES.RECOVER_EMAIL) {
          const info = await runDedupedOneTimeAction(`check:${mode}:${oobCode}`, () =>
            inspectEmailActionCode(oobCode)
          );
          await runDedupedOneTimeAction(`apply:${mode}:${oobCode}`, () =>
            applyEmailActionCode(oobCode)
          );
          if (cancelled) return;
          if (auth?.currentUser && typeof refreshUserRef.current === 'function') {
            await refreshUserRef.current().catch(() => {});
          }
          if (cancelled) return;
          setRestoredEmail(info?.data?.email || '');
          if (typeof authSuccess === 'function') authSuccess();
          setViewState('recover_email_success');
        }
      } catch (err) {
        if (cancelled) return;
        const kind = classifyActionError(err);
        setActionErrorMessage(getFriendlyAuthErrorMessage(err));
        if (kind === 'expired') {
          setViewState('expired_link');
        } else if (kind === 'network') {
          setViewState('network_error');
        } else {
          setViewState('invalid_link');
        }
      }
    };

    runAction();

    return () => {
      cancelled = true;
    };
  }, [router.isReady, parsedParams, retryCounter, triggerOnboardingIfSignedIn, authSuccess]);

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingRef.current || viewState !== 'reset_form') return;

    setTouchedConfirm(true);

    if (!newPassword) {
      setFormError('Please enter a new password.');
      return;
    }
    if (!strength.criteria.minLength) {
      setFormError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setFormError('Passwords do not match. Please re-enter both fields identically.');
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setFormError('');
    bubbleDrop();

    try {
      await confirmPasswordResetAction(parsedParams.oobCode, newPassword);
      // Clear sensitive password state immediately upon success
      setNewPassword('');
      setConfirmPassword('');
      setShowNewPassword(false);
      setShowConfirmPassword(false);
      if (typeof authSuccess === 'function') authSuccess();
      setViewState('reset_success');
    } catch (err) {
      const kind = classifyActionError(err);
      const friendly = getFriendlyAuthErrorMessage(err);

      if (kind === 'expired') {
        setNewPassword('');
        setConfirmPassword('');
        setActionErrorMessage(friendly);
        setViewState('expired_link');
      } else if (kind === 'invalid' || kind === 'user-disabled') {
        setNewPassword('');
        setConfirmPassword('');
        setActionErrorMessage(friendly);
        setViewState('invalid_link');
      } else {
        // Keep typed values on weak-password or transient network error so user can adjust & retry
        setFormError(friendly);
      }
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleRetryVerification = () => {
    bubbleDrop();
    setRetryCounter((n) => n + 1);
  };

  const pageTitle = (() => {
    switch (viewState) {
      case 'reset_form':
        return 'Choose New Password — AlgoMania';
      case 'reset_success':
        return 'Password Updated — AlgoMania';
      case 'verify_email_success':
        return 'Email Verified — AlgoMania';
      case 'email_change_success':
        return 'Email Updated — AlgoMania';
      case 'recover_email_success':
        return 'Account Email Restored — AlgoMania';
      case 'expired_link':
        return 'Link Expired — AlgoMania';
      case 'invalid_link':
      case 'unsupported_mode':
        return 'Invalid Security Link — AlgoMania';
      default:
        return 'Account Security Action — AlgoMania';
    }
  })();

  const maskedTarget = maskEmailAddress(targetEmail);
  const maskedRestored = maskEmailAddress(restoredEmail);

  const isSuccessView =
    viewState === 'reset_success' ||
    viewState === 'verify_email_success' ||
    viewState === 'email_change_success' ||
    viewState === 'recover_email_success';

  const brandHeadline =
    parsedParams.mode === FIREBASE_ACTION_MODES.VERIFY_EMAIL
      ? ['Verify your', 'learning identity.']
      : parsedParams.mode === FIREBASE_ACTION_MODES.RECOVER_EMAIL ||
        parsedParams.mode === FIREBASE_ACTION_MODES.VERIFY_AND_CHANGE_EMAIL
      ? ['Protect your', 'account email.']
      : ['Secure your', 'algorithm workspace.'];

  const strengthColors = ['#e5484d', '#f2a33a', '#7bc96f', '#1fae6e'];
  const missingRuleHints = [
    !strength.criteria.minLength && '6+ characters',
    !strength.criteria.hasUpper && 'an uppercase letter',
    !strength.criteria.hasLower && 'a lowercase letter',
    !strength.criteria.hasNumber && 'a number',
  ].filter(Boolean);

  const passwordTipText = !newPassword
    ? 'Tip: a longer password with mixed letters and numbers is harder to guess.'
    : missingRuleHints.length > 0
    ? `Add ${missingRuleHints.join(', ')} to reach Strong.`
    : !confirmPassword
    ? 'Great. Now confirm your new password.'
    : !strength.matches
    ? 'Almost there: both passwords must match.'
    : 'All set. You are ready to update.';

  const tipAllReady = Boolean(strength.score === 4 && strength.matches);

  const confettiParticles = Array.from({ length: 16 }, (_, idx) => {
    const angle = (idx / 16) * Math.PI * 2;
    const dist = 68 + (idx % 3) * 14;
    const palette = ['#f15a29', '#1fae6e', '#ffb347', '#6fe0a8', '#ffffff'];
    return {
      color: palette[idx % palette.length],
      x: `${Math.round(Math.cos(angle) * dist)}px`,
      y: `${Math.round(Math.sin(angle) * dist)}px`,
      delay: `${(0.85 + (idx % 4) * 0.05).toFixed(2)}s`,
    };
  });

  const actionSteps =
    viewState === 'verifying'
      ? [
          { label: 'Verifying', status: 'current' },
          { label: parsedParams.mode === FIREBASE_ACTION_MODES.RESET_PASSWORD ? 'New password' : 'Confirm', status: 'pending' },
          { label: 'Done', status: 'pending' },
        ]
      : viewState === 'reset_form'
      ? [
          { label: 'Verified', status: 'done' },
          { label: 'New password', status: 'current' },
          { label: 'Done', status: 'pending' },
        ]
      : isSuccessView
      ? [
          { label: 'Verified', status: 'done' },
          { label: parsedParams.mode === FIREBASE_ACTION_MODES.RESET_PASSWORD ? 'New password' : 'Verified', status: 'done' },
          { label: 'Done', status: 'current' },
        ]
      : [
          { label: 'Verify link', status: 'current' },
          { label: 'Update', status: 'pending' },
          { label: 'Done', status: 'pending' },
        ];

  return (
    <>
      <Head>
        <title>{pageTitle}</title>
        <meta
          name="description"
          content="Complete your secure AlgoMania account verification or password reset."
        />
        <meta name="referrer" content="no-referrer" />
        <meta name="robots" content="noindex,nofollow" />
      </Head>

      <PasswordFlowLayout
        isSuccess={isSuccessView}
        headlineLine1={brandHeadline[0]}
        headlineLine2={brandHeadline[1]}
        onBackClick={bubbleDrop}
      >
        <PasswordStepIndicator steps={actionSteps} />

        {/* STATE: VERIFYING */}
        {viewState === 'verifying' && (
          <div className="py-6 text-center space-y-4" role="status" aria-live="polite">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F6DDD0]/65 dark:bg-[#EF592A]/20 border border-[#EF592A]/30 flex items-center justify-center text-[#EF592A]">
              <svg
                className="w-7 h-7 animate-spin motion-reduce:animate-none"
                fill="none"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
            </div>
            <div>
              <span className={styles['am-pf-eyebrow']}>Validating Action Code</span>
              <h1 className={styles['am-pf-title']}>Verifying your secure link</h1>
              <p className={styles['am-pf-lead']}>
                Please wait a moment while we confirm your link with Firebase Authentication.
              </p>
            </div>
          </div>
        )}

        {/* STATE: RESET PASSWORD FORM (Shown ONLY after verifyPasswordResetCode succeeds) */}
        {viewState === 'reset_form' && (
          <div>
            <div className={styles['am-pf-eyebrow']}>Set New Password</div>
            <h1 className={styles['am-pf-title']}>Create a new password</h1>
            <p className={styles['am-pf-lead']}>
              Choose a strong password to protect your AlgoMania account.
            </p>

            {maskedTarget && (
              <div className={styles['am-pf-acct']}>
                <div className={styles['am-pf-acct-badge']} aria-hidden="true">@</div>
                <div className="min-w-0 flex-1">
                  <small className="block text-[10px] font-mono uppercase tracking-wider text-[#5c544b] dark:text-[#a4b3aa]">
                    Verified Account
                  </small>
                  <code className="block text-sm font-mono font-bold text-[#1c1712] dark:text-[#f6efe3] truncate">
                    {maskedTarget}
                  </code>
                </div>
              </div>
            )}

            {formError && (
              <div
                role="alert"
                aria-live="polite"
                className="mb-4 p-3.5 rounded-2xl text-xs sm:text-sm bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-200 flex items-start gap-2"
              >
                <svg
                  className="w-4 h-4 text-red-600 dark:text-red-300 mt-0.5 shrink-0"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                  aria-hidden="true"
                >
                  <path
                    fillRule="evenodd"
                    d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                    clipRule="evenodd"
                  />
                </svg>
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleResetSubmit} noValidate>
              {/* New Password Field */}
              <label htmlFor={newPasswordId} className={styles['am-pf-label']}>
                New Password
              </label>
              <div className={styles['am-pf-fld']}>
                <span className={styles['am-pf-fld-icon']} aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="4" y="11" width="16" height="10" rx="3" />
                    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                  </svg>
                </span>
                <input
                  id={newPasswordId}
                  name="newPassword"
                  type={showNewPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="Enter new password"
                  className={styles['am-pf-input']}
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((v) => !v)}
                  aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                  className={`min-h-[44px] ${styles['am-pf-toggle']} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]`}
                >
                  {showNewPassword ? 'Hide' : 'Show'}
                </button>
              </div>

              {/* 4-Segment Strength Meter */}
              <div className={styles['am-pf-strength-row']}>
                <span>Password strength</span>
                <strong
                  style={{
                    color: newPassword
                      ? strengthColors[Math.max(0, Math.min(3, strength.score - 1))]
                      : undefined,
                  }}
                >
                  {newPassword ? strength.label : '—'}
                </strong>
              </div>
              <div className={styles['am-pf-bars']} aria-hidden="true">
                {[1, 2, 3, 4].map((level) => {
                  const active = Boolean(newPassword && level <= strength.score);
                  const activeColor = strengthColors[Math.max(0, Math.min(3, strength.score - 1))];
                  return (
                    <i
                      key={level}
                      className={`${styles['am-pf-bar']} ${active ? styles['am-pf-bar-on'] : ''}`}
                      style={{ backgroundColor: active ? activeColor : undefined }}
                    />
                  );
                })}
              </div>

              {/* Confirm New Password Field */}
              <label htmlFor={confirmPasswordId} className={styles['am-pf-label']}>
                Confirm New Password
              </label>
              <div
                className={`${styles['am-pf-fld']} ${
                  confirmPassword
                    ? strength.matches
                      ? styles['am-pf-fld-good']
                      : touchedConfirm
                      ? styles['am-pf-fld-bad']
                      : ''
                    : ''
                }`}
              >
                <span className={styles['am-pf-fld-icon']} aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="4" y="11" width="16" height="10" rx="3" />
                    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                    <path d="M9.5 16l1.7 1.7 3.3-3.4" />
                  </svg>
                </span>
                <input
                  id={confirmPasswordId}
                  name="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (!touchedConfirm && e.target.value.length > 0) {
                      setTouchedConfirm(true);
                    }
                    if (formError) setFormError('');
                  }}
                  onBlur={() => {
                    if (confirmPassword.length > 0) setTouchedConfirm(true);
                  }}
                  placeholder="Re-enter new password"
                  className={styles['am-pf-input']}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((v) => !v)}
                  aria-label={
                    showConfirmPassword
                      ? 'Hide confirm password'
                      : 'Show confirm password'
                  }
                  className={`min-h-[44px] ${styles['am-pf-toggle']} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]`}
                >
                  {showConfirmPassword ? 'Hide' : 'Show'}
                </button>
              </div>

              {/* Live Match Status */}
              <div className="min-h-[20px] mt-1.5 text-xs font-bold" aria-live="polite">
                {confirmPassword ? (
                  strength.matches ? (
                    <span className="text-[#138551] dark:text-[#5be09d]">✓ Passwords match</span>
                  ) : touchedConfirm ? (
                    <span className="text-[#c92b30] dark:text-[#ff7a7e]">Passwords do not match yet.</span>
                  ) : null
                ) : null}
              </div>

              {/* Dynamic Tip Box (strictly derived from existing rule checks) */}
              <div className={`${styles['am-pf-hint']} ${tipAllReady ? styles['am-pf-hint-ok'] : ''}`}>
                {passwordTipText}
              </div>

              {/* Password Requirements Checklist */}
              <div className={styles['am-pf-ck']}>
                <small className="block text-[10.5px] font-mono font-bold uppercase tracking-wider text-[#5c544b] dark:text-[#a4b3aa] mb-1.5">
                  Password Checklist
                </small>
                <ul>
                  {[
                    { met: strength.criteria.minLength, text: 'At least 6 characters' },
                    { met: strength.criteria.hasUpper, text: 'One uppercase letter' },
                    { met: strength.criteria.hasLower, text: 'One lowercase letter' },
                    { met: strength.criteria.hasNumber, text: 'One number' },
                  ].map((item) => (
                    <li
                      key={item.text}
                      className={`${styles['am-pf-ck-item']} ${item.met ? styles['am-pf-ck-ok'] : ''}`}
                    >
                      <span aria-hidden="true" className={styles['am-pf-ck-badge']}>
                        ✓
                      </span>
                      <span>{item.text}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className={`${styles['am-pf-cta']} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D]`}
              >
                {isSubmitting ? (
                  <>
                    <svg
                      className="animate-spin motion-reduce:animate-none h-4 w-4 text-[#FFFDF8]"
                      fill="none"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Updating Password...</span>
                  </>
                ) : (
                  <span>Update Password</span>
                )}
              </button>
            </form>
          </div>
        )}

        {/* STATE: PASSWORD RESET SUCCESS */}
        {viewState === 'reset_success' && (
          <div className="text-center">
            <div className={styles['am-pf-burst-wrap']} aria-hidden="true">
              <svg className={styles['am-pf-ring']} viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="46" transform="rotate(-90 50 50)" />
                <path d="M30 52 L45 66 L72 36" />
              </svg>
              {confettiParticles.map((p, idx) => (
                <span
                  key={idx}
                  className={styles['am-pf-confetti']}
                  style={{ '--c': p.color, '--x': p.x, '--y': p.y, animationDelay: p.delay }}
                />
              ))}
            </div>

            <div className={styles['am-pf-eyebrow']} style={{ color: 'var(--pf-ok)' }}>
              Credentials Updated
            </div>
            <h1 className={styles['am-pf-title']}>Password Reset Complete</h1>
            <p className={styles['am-pf-lead']}>
              Your AlgoMania password has been changed securely. Sign in with your new password to access your workspace.
            </p>

            <div className={styles['am-pf-note']}>
              <strong>Security note:</strong> For your safety, previous reset links are now invalid. Use your new password next time you sign in.
            </div>

            <Link
              href={safeContinuePath}
              onClick={bubbleDrop}
              className={`${styles['am-pf-cta']} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D]`}
            >
              <span>Continue to Sign In</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        )}

        {/* STATE: EMAIL VERIFICATION SUCCESS (mode=verifyEmail) */}
        {viewState === 'verify_email_success' && (
          <div className="text-center">
            <div className={styles['am-pf-burst-wrap']} aria-hidden="true">
              <svg className={styles['am-pf-ring']} viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="46" transform="rotate(-90 50 50)" />
                <path d="M30 52 L45 66 L72 36" />
              </svg>
            </div>
            <div className={styles['am-pf-eyebrow']} style={{ color: 'var(--pf-ok)' }}>
              Identity Confirmed
            </div>
            <h1 className={styles['am-pf-title']}>Email Verified!</h1>
            <p className={styles['am-pf-lead']}>
              {hasSignedInUserInTab
                ? 'Your email address is verified and your AlgoMania workspace is ready.'
                : 'Your email address is verified. You can return to your open AlgoMania tab or sign in now.'}
            </p>
            <Link
              href={hasSignedInUserInTab ? safeContinuePath : '/login'}
              onClick={bubbleDrop}
              className={`${styles['am-pf-cta']} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D]`}
            >
              <span>{hasSignedInUserInTab ? 'Continue to AlgoMania' : 'Sign In to Workspace'}</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        )}

        {/* STATE: EMAIL CHANGE CONFIRMATION (mode=verifyAndChangeEmail) */}
        {viewState === 'email_change_success' && (
          <div className="text-center">
            <div className={styles['am-pf-burst-wrap']} aria-hidden="true">
              <svg className={styles['am-pf-ring']} viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="46" transform="rotate(-90 50 50)" />
                <path d="M30 52 L45 66 L72 36" />
              </svg>
            </div>
            <div className={styles['am-pf-eyebrow']} style={{ color: 'var(--pf-ok)' }}>
              Email Updated
            </div>
            <h1 className={styles['am-pf-title']}>New Email Confirmed</h1>
            <p className={styles['am-pf-lead']}>
              {maskedTarget
                ? `Your sign-in email has been updated to ${maskedTarget}.`
                : 'Your updated account email address has been confirmed.'}
            </p>
            <Link
              href="/login"
              onClick={bubbleDrop}
              className={`${styles['am-pf-cta']} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D]`}
            >
              <span>Continue to Sign In</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        )}

        {/* STATE: RECOVER EMAIL CONFIRMATION (mode=recoverEmail) */}
        {viewState === 'recover_email_success' && (
          <div className="text-center">
            <div className={styles['am-pf-burst-wrap']} aria-hidden="true">
              <svg className={styles['am-pf-ring']} viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="46" transform="rotate(-90 50 50)" />
                <path d="M30 52 L45 66 L72 36" />
              </svg>
            </div>
            <div className={styles['am-pf-eyebrow']} style={{ color: 'var(--pf-ok)' }}>
              Account Restored
            </div>
            <h1 className={styles['am-pf-title']}>Previous Email Restored</h1>
            <p className={styles['am-pf-lead']}>
              {maskedRestored
                ? `Your account email has been restored to ${maskedRestored}. If you didn’t authorize the change, reset your password right away.`
                : 'Your previous account email has been restored. We recommend updating your password if you suspect unauthorized access.'}
            </p>
            <div className="space-y-3">
              <Link
                href="/forgot-password"
                onClick={bubbleDrop}
                className={`${styles['am-pf-cta']} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D]`}
              >
                <span>Reset Your Password</span>
                <span aria-hidden="true">→</span>
              </Link>
              <Link
                href="/login"
                onClick={bubbleDrop}
                className={styles['am-pf-secondary-btn']}
              >
                Return to Sign In
              </Link>
            </div>
          </div>
        )}

        {/* FALLBACK STATES: DIRECT ACCESS / INVALID / EXPIRED / NETWORK / UNSUPPORTED */}
        {(viewState === 'direct_access' ||
          viewState === 'invalid_link' ||
          viewState === 'expired_link' ||
          viewState === 'network_error' ||
          viewState === 'unsupported_mode') && (
          <div className="text-center">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#F6DDD0] dark:bg-[#EF592A]/20 border border-[#EF592A]/35 flex items-center justify-center text-[#EF592A]">
              <svg
                className="w-7 h-7"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v2m0 4h.01M10.29 3.86l-7.2 12.48A2 2 0 004.82 19h14.36a2 2 0 001.73-2.66l-7.2-12.48a2 2 0 00-3.42 0z"
                />
              </svg>
            </div>

            <div className={styles['am-pf-eyebrow']}>
              {viewState === 'direct_access'
                ? 'Secure Link Required'
                : viewState === 'expired_link'
                ? 'Link Expired'
                : viewState === 'network_error'
                ? 'Connection Issue'
                : viewState === 'unsupported_mode'
                ? 'Unsupported Action'
                : 'Invalid Link'}
            </div>
            <h1 className={styles['am-pf-title']}>
              {viewState === 'direct_access'
                ? 'Open from your email'
                : viewState === 'expired_link'
                ? 'This link has expired'
                : viewState === 'network_error'
                ? 'Couldn’t reach Firebase'
                : viewState === 'unsupported_mode'
                ? 'Unsupported security link'
                : 'Link cannot be verified'}
            </h1>
            <p className={styles['am-pf-lead']}>
              {viewState === 'direct_access'
                ? 'This page only activates when opened directly from an AlgoMania password-reset or email verification link.'
                : viewState === 'expired_link'
                ? 'For your security, email action links expire after a short time. Request a fresh link to continue.'
                : viewState === 'network_error'
                ? actionErrorMessage ||
                  'A temporary network error prevented verifying your link. Check your connection and try again.'
                : viewState === 'unsupported_mode'
                ? 'The requested account action is not recognized. Please request a fresh email link from sign in.'
                : 'This security link is invalid or has already been used. Request a fresh link if you still need to update your credentials.'}
            </p>

            <div className="space-y-3">
              {viewState === 'network_error' ? (
                <button
                  type="button"
                  onClick={handleRetryVerification}
                  className={`${styles['am-pf-cta']} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D]`}
                >
                  <span>Retry Verification</span>
                </button>
              ) : (
                <Link
                  href="/forgot-password"
                  onClick={bubbleDrop}
                  className={`${styles['am-pf-cta']} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D]`}
                >
                  <span>Request a New Reset Link</span>
                  <span aria-hidden="true">→</span>
                </Link>
              )}

              <Link
                href="/login"
                onClick={bubbleDrop}
                className={`min-h-[44px] ${styles['am-pf-secondary-btn']} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]`}
              >
                Return to Sign In
              </Link>
            </div>
          </div>
        )}
      </PasswordFlowLayout>
    </>
  );
}
