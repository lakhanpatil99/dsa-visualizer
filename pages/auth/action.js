import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Link from 'next/link';
import Logo from '../../src/components/Logo';
import ActionBackground from '../../src/components/auth/ActionBackground';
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

  const leftEyebrow =
    parsedParams.mode === FIREBASE_ACTION_MODES.VERIFY_EMAIL
      ? '01 // IDENTITY VERIFICATION'
      : parsedParams.mode === FIREBASE_ACTION_MODES.RECOVER_EMAIL ||
        parsedParams.mode === FIREBASE_ACTION_MODES.VERIFY_AND_CHANGE_EMAIL
      ? '01 // ACCOUNT RECOVERY'
      : '01 // PASSWORD SECURITY';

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

      <div className={`${styles['am-auth-shell']} selection:bg-[#EF592A]/20 selection:text-[#EF592A]`}>
        <ActionBackground />

        {/* Compact Brand Header */}
        <header className="relative z-10 w-full bg-[#F8F5ED]/90 backdrop-blur-sm border-b border-[#DED9CE] px-4 sm:px-8 py-3 sm:py-4 flex items-center justify-between gap-3">
          <Logo variant="auth" href="/" />

          <Link
            href="/login"
            onClick={bubbleDrop}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DED9CE] hover:border-[#24231F] bg-[#FFFDF8] text-xs sm:text-sm font-semibold text-[#69665F] hover:text-[#24231F] transition-all hover:scale-[1.01] active:scale-[0.99] motion-reduce:transform-none shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
          >
            <span aria-hidden="true">←</span>
            <span>Back to Sign In</span>
          </Link>
        </header>

        {/* Responsive Editorial Composition */}
        <main className="relative z-10 flex-1 flex items-center justify-center px-3.5 xs:px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Desktop Left Storytelling Panel */}
            <aside className="hidden lg:flex lg:col-span-5 flex-col space-y-6 pr-2">
              <div className="space-y-3">
                <span className="inline-block text-[11px] font-mono font-bold tracking-widest text-[#EF592A] uppercase">
                  {leftEyebrow}
                </span>
                <h2 className="text-4xl font-extrabold text-[#24231F] tracking-tight leading-[1.08]">
                  Secure your <br />
                  <span className="text-[#EF592A]">learning workspace.</span>
                </h2>
                <p className="text-sm text-[#69665F] leading-relaxed">
                  Every recovery and verification link is validated directly through Firebase single-use cryptographic action tokens.
                </p>
              </div>

              <div
                className={`p-6 rounded-2xl border shadow-md space-y-4 transition-colors duration-300 ${
                  viewState === 'reset_success' ||
                  viewState === 'verify_email_success' ||
                  viewState === 'email_change_success' ||
                  viewState === 'recover_email_success'
                    ? 'bg-[#28533D] text-[#FFFDF8] border-[#1F4230]'
                    : 'bg-[#EF592A] text-[#FFFDF8] border-[#d64b20]'
                }`}
              >
                <div className="flex items-center justify-between text-xs border-b border-[#FFFDF8]/20 pb-3">
                  <span className="font-mono font-bold text-[#FFFDF8] flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#FFFDF8] animate-pulse motion-reduce:animate-none" />
                    <span>SECURITY HANDSHAKE</span>
                  </span>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#24231F] text-[#FFFDF8] font-bold">
                    {viewState === 'verifying'
                      ? 'VERIFYING'
                      : viewState.endsWith('_success')
                      ? 'COMPLETE'
                      : viewState === 'reset_form'
                      ? 'AUTHORIZED'
                      : 'GUARDED'}
                  </span>
                </div>

                <div className="space-y-2.5 text-xs font-mono text-[#FFFDF8]/95">
                  <div className="flex items-center justify-between py-1.5 border-b border-[#FFFDF8]/15">
                    <span>1. Token signature check</span>
                    <span className="font-bold">
                      {viewState === 'reset_form' || viewState.endsWith('_success')
                        ? 'PASS'
                        : viewState === 'verifying'
                        ? '...'
                        : 'CHECK'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-[#FFFDF8]/15">
                    <span>2. One-time consumption</span>
                    <span className="font-bold">
                      {viewState.endsWith('_success') ? 'COMMITTED' : 'READY'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span>3. Open-redirect guard</span>
                    <span className="font-bold">STRICT</span>
                  </div>
                </div>
              </div>
            </aside>

            {/* Primary Authentication Action Card */}
            <div className="lg:col-span-7 flex justify-center w-full">
              <div
                className={`${styles['am-auth-card']} w-full max-w-md p-5 xs:p-7 sm:p-10 rounded-2xl bg-[#FFFDF8] border border-[#DED9CE] shadow-sm hover:shadow-md transition-shadow space-y-6`}
              >
                {/* STATE: VERIFYING */}
                {viewState === 'verifying' && (
                  <div className="py-6 text-center space-y-4" role="status" aria-live="polite">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F6DDD0]/65 border border-[#EF592A]/30 flex items-center justify-center text-[#EF592A]">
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
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-mono font-bold tracking-widest text-[#EF592A] uppercase block">
                        Validating Action Code
                      </span>
                      <h1 className="text-xl sm:text-2xl font-extrabold text-[#24231F] tracking-tight">
                        Verifying your secure link
                      </h1>
                      <p className="text-xs sm:text-sm text-[#69665F] leading-relaxed">
                        Please wait a moment while we confirm your link with Firebase Authentication.
                      </p>
                    </div>
                  </div>
                )}

                {/* STATE: RESET PASSWORD FORM (Shown ONLY after verifyPasswordResetCode succeeds) */}
                {viewState === 'reset_form' && (
                  <div className="space-y-5">
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-mono font-bold tracking-widest text-[#EF592A] uppercase block">
                        Set New Password
                      </span>
                      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#24231F] tracking-tight">
                        Create a new password
                      </h1>
                      <p className="text-xs sm:text-sm text-[#69665F] leading-relaxed">
                        Choose a strong password to protect your AlgoMania account.
                      </p>
                    </div>

                    {maskedTarget && (
                      <div className="p-3.5 rounded-xl bg-[#FAF8F3] border border-[#DED9CE] flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-[#E4E9DD] text-[#28533D] flex items-center justify-center shrink-0">
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2}
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207"
                            />
                          </svg>
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="block text-[10px] font-mono uppercase tracking-wider text-[#69665F]">
                            Verified Account
                          </span>
                          <p className="text-xs sm:text-sm font-mono font-semibold text-[#24231F] truncate">
                            {maskedTarget}
                          </p>
                        </div>
                      </div>
                    )}

                    {formError && (
                      <div
                        role="alert"
                        className="p-3.5 rounded-xl text-xs sm:text-sm bg-red-50 border border-red-200 text-red-700 flex items-start gap-2 animate-fadeIn motion-reduce:animate-none"
                      >
                        <svg
                          className="w-4 h-4 text-red-600 mt-0.5 shrink-0"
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

                    <form onSubmit={handleResetSubmit} className="space-y-4" noValidate>
                      {/* New Password Field */}
                      <div>
                        <label
                          htmlFor={newPasswordId}
                          className="block text-xs font-mono font-bold uppercase tracking-wider text-[#24231F] mb-1.5"
                        >
                          New Password
                        </label>
                        <div className="relative">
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
                            className="w-full min-h-[46px] px-4 py-3 pr-16 rounded-xl bg-[#FFFDF8] border border-[#DED9CE] text-[#24231F] placeholder-[#69665F]/50 text-sm focus:outline-none focus:border-[#EF592A] focus:ring-2 focus:ring-[#EF592A]/20 transition-all"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword((v) => !v)}
                            aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[40px] px-2 flex items-center justify-center rounded-lg text-[#69665F] hover:text-[#24231F] text-xs font-mono font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
                          >
                            {showNewPassword ? 'Hide' : 'Show'}
                          </button>
                        </div>

                        {/* Live Password Strength Meter */}
                        {newPassword && (
                          <div className="mt-2.5 space-y-2">
                            <div className="flex items-center justify-between text-[11px] font-mono text-[#69665F]">
                              <span>Password Strength</span>
                              <span
                                className={
                                  strength.score <= 1
                                    ? 'text-red-600 font-bold'
                                    : strength.score <= 3
                                    ? 'text-[#EF592A] font-bold'
                                    : 'text-[#28533D] font-bold'
                                }
                              >
                                {strength.label}
                              </span>
                            </div>
                            <div className="grid grid-cols-4 gap-1.5 h-1.5" aria-hidden="true">
                              {[1, 2, 3, 4].map((level) => (
                                <div
                                  key={level}
                                  className={`rounded-full transition-all duration-300 ${
                                    level <= strength.score
                                      ? strength.score <= 1
                                        ? 'bg-red-500'
                                        : strength.score <= 3
                                        ? 'bg-[#EF592A]'
                                        : 'bg-[#28533D]'
                                      : 'bg-[#DED9CE]'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Confirm New Password Field */}
                      <div>
                        <label
                          htmlFor={confirmPasswordId}
                          className="block text-xs font-mono font-bold uppercase tracking-wider text-[#24231F] mb-1.5"
                        >
                          Confirm New Password
                        </label>
                        <div className="relative">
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
                            className={`w-full min-h-[46px] px-4 py-3 pr-16 rounded-xl bg-[#FFFDF8] border text-[#24231F] placeholder-[#69665F]/50 text-sm focus:outline-none transition-all ${
                              touchedConfirm && confirmPassword && !strength.matches
                                ? 'border-red-500 focus:ring-2 focus:ring-red-500/20'
                                : 'border-[#DED9CE] focus:border-[#EF592A] focus:ring-2 focus:ring-[#EF592A]/20'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword((v) => !v)}
                            aria-label={
                              showConfirmPassword
                                ? 'Hide confirm password'
                                : 'Show confirm password'
                            }
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[40px] px-2 flex items-center justify-center rounded-lg text-[#69665F] hover:text-[#24231F] text-xs font-mono font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
                          >
                            {showConfirmPassword ? 'Hide' : 'Show'}
                          </button>
                        </div>

                        {touchedConfirm && confirmPassword && !strength.matches && (
                          <p className="mt-1.5 text-xs text-red-600 font-medium" role="status">
                            Passwords do not match yet.
                          </p>
                        )}
                      </div>

                      {/* Compact Password Requirements Checklist */}
                      <div className="p-3.5 rounded-xl bg-[#FAF8F3] border border-[#DED9CE] space-y-2">
                        <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#69665F]">
                          Password Checklist
                        </p>
                        <ul className="grid grid-cols-1 xs:grid-cols-2 gap-1.5 text-xs">
                          {[
                            { met: strength.criteria.minLength, text: 'At least 6 characters' },
                            { met: strength.criteria.hasUpper, text: 'One uppercase letter' },
                            { met: strength.criteria.hasLower, text: 'One lowercase letter' },
                            { met: strength.criteria.hasNumber, text: 'One number' },
                          ].map((item) => (
                            <li
                              key={item.text}
                              className={`flex items-center gap-2 ${
                                item.met ? 'text-[#28533D] font-semibold' : 'text-[#69665F]'
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                                  item.met
                                    ? 'bg-[#E4E9DD] text-[#28533D] border border-[#28533D]/30'
                                    : 'bg-[#F0ECE1] text-[#69665F] border border-[#DED9CE]'
                                }`}
                              >
                                {item.met ? '✓' : '·'}
                              </span>
                              <span>{item.text}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full min-h-[48px] py-3.5 px-4 rounded-xl text-sm font-semibold bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] shadow-sm transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed hover:scale-[1.01] active:scale-[0.99] motion-reduce:transform-none flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D]"
                      >
                        {isSubmitting ? (
                          <>
                            <svg
                              className="animate-spin motion-reduce:animate-none h-4 w-4 text-[#FFFDF8]"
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
                  <div className="space-y-6 text-center">
                    <div className="flex justify-center">
                      <div className="relative">
                        <div className="w-16 h-16 rounded-full bg-[#E4E9DD] border border-[#28533D]/25 flex items-center justify-center text-[#28533D] shadow-sm">
                          <svg
                            className="w-8 h-8"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2.5}
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                        <div
                          className={`${styles['am-auth-pulse-ring']} absolute inset-0 rounded-full border-2 border-[#28533D]/25 pointer-events-none`}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[11px] font-mono font-bold tracking-widest text-[#28533D] uppercase block">
                        Credentials Updated
                      </span>
                      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#24231F] tracking-tight">
                        Password Reset Complete
                      </h1>
                      <p className="text-xs sm:text-sm text-[#69665F] leading-relaxed">
                        Your AlgoMania password has been changed securely. Sign in with your new password to access your workspace.
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#FAF8F3] border border-[#DED9CE] text-xs text-[#69665F] text-left leading-relaxed">
                      <strong className="text-[#24231F] font-semibold">Security note:</strong> For your safety, previous reset links are now invalid. Use your new password next time you sign in.
                    </div>

                    <Link
                      href={safeContinuePath}
                      onClick={bubbleDrop}
                      className="w-full min-h-[48px] py-3.5 px-4 rounded-xl text-sm font-semibold bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] shadow-sm transition-all duration-200 hover:scale-[1.01] active:scale-[0.99] motion-reduce:transform-none flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D]"
                    >
                      <span>Continue to Sign In</span>
                      <span aria-hidden="true" className="font-bold">→</span>
                    </Link>
                  </div>
                )}

                {/* STATE: EMAIL VERIFICATION SUCCESS (mode=verifyEmail) */}
                {viewState === 'verify_email_success' && (
                  <div className="space-y-6 text-center">
                    <div className="flex justify-center">
                      <div className="relative">
                        <div className="w-16 h-16 rounded-full bg-[#E4E9DD] border border-[#28533D]/25 flex items-center justify-center text-[#28533D] shadow-sm">
                          <svg
                            className="w-8 h-8"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2.5}
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                        <div
                          className={`${styles['am-auth-pulse-ring']} absolute inset-0 rounded-full border-2 border-[#28533D]/25 pointer-events-none`}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[11px] font-mono font-bold tracking-widest text-[#28533D] uppercase block">
                        Identity Confirmed
                      </span>
                      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#24231F] tracking-tight">
                        Email Verified!
                      </h1>
                      <p className="text-xs sm:text-sm text-[#69665F] leading-relaxed">
                        {hasSignedInUserInTab
                          ? 'Your email address is verified and your AlgoMania workspace is ready.'
                          : 'Your email address is verified. You can return to your open AlgoMania tab or sign in now.'}
                      </p>
                    </div>

                    <div className="space-y-3">
                      <Link
                        href={hasSignedInUserInTab ? safeContinuePath : '/login'}
                        onClick={bubbleDrop}
                        className="w-full min-h-[48px] py-3.5 px-4 rounded-xl text-sm font-semibold bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] shadow-sm transition-all duration-200 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D]"
                      >
                        <span>{hasSignedInUserInTab ? 'Continue to AlgoMania' : 'Sign In to Workspace'}</span>
                        <span aria-hidden="true">→</span>
                      </Link>
                    </div>
                  </div>
                )}

                {/* STATE: EMAIL CHANGE CONFIRMATION (mode=verifyAndChangeEmail) */}
                {viewState === 'email_change_success' && (
                  <div className="space-y-6 text-center">
                    <div className="w-16 h-16 mx-auto rounded-full bg-[#E4E9DD] border border-[#28533D]/25 flex items-center justify-center text-[#28533D]">
                      <svg className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-mono font-bold tracking-widest text-[#28533D] uppercase block">
                        Email Updated
                      </span>
                      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#24231F] tracking-tight">
                        New Email Confirmed
                      </h1>
                      <p className="text-xs sm:text-sm text-[#69665F] leading-relaxed">
                        {maskedTarget
                          ? `Your sign-in email has been updated to ${maskedTarget}.`
                          : 'Your updated account email address has been confirmed.'}
                      </p>
                    </div>
                    <Link
                      href="/login"
                      onClick={bubbleDrop}
                      className="w-full min-h-[48px] py-3.5 px-4 rounded-xl text-sm font-semibold bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] shadow-sm transition-all flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D]"
                    >
                      <span>Continue to Sign In</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                )}

                {/* STATE: RECOVER EMAIL CONFIRMATION (mode=recoverEmail) */}
                {viewState === 'recover_email_success' && (
                  <div className="space-y-5 text-center">
                    <div className="w-16 h-16 mx-auto rounded-full bg-[#E4E9DD] border border-[#28533D]/25 flex items-center justify-center text-[#28533D]">
                      <svg className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-mono font-bold tracking-widest text-[#28533D] uppercase block">
                        Account Restored
                      </span>
                      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#24231F] tracking-tight">
                        Previous Email Restored
                      </h1>
                      <p className="text-xs sm:text-sm text-[#69665F] leading-relaxed">
                        {maskedRestored
                          ? `Your account email has been restored to ${maskedRestored}. If you didn’t authorize the change, reset your password right away.`
                          : 'Your previous account email has been restored. We recommend updating your password if you suspect unauthorized access.'}
                      </p>
                    </div>
                    <div className="space-y-2.5">
                      <Link
                        href="/forgot-password"
                        onClick={bubbleDrop}
                        className="w-full min-h-[48px] py-3.5 px-4 rounded-xl text-sm font-semibold bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] shadow-sm transition-all flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D]"
                      >
                        <span>Reset Your Password</span>
                        <span aria-hidden="true">→</span>
                      </Link>
                      <Link
                        href="/login"
                        onClick={bubbleDrop}
                        className="w-full min-h-[44px] py-3 px-4 rounded-xl text-xs sm:text-sm font-semibold text-[#24231F] bg-[#FFFDF8] hover:bg-[#F8F5ED] border border-[#DED9CE] hover:border-[#24231F] transition-all flex items-center justify-center"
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
                  <div className="space-y-5 text-center">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F6DDD0] border border-[#EF592A]/30 flex items-center justify-center text-[#EF592A]">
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

                    <div className="space-y-1.5">
                      <span className="text-[11px] font-mono font-bold tracking-widest text-[#EF592A] uppercase block">
                        {viewState === 'direct_access'
                          ? 'Secure Link Required'
                          : viewState === 'expired_link'
                          ? 'Link Expired'
                          : viewState === 'network_error'
                          ? 'Connection Issue'
                          : viewState === 'unsupported_mode'
                          ? 'Unsupported Action'
                          : 'Invalid Link'}
                      </span>
                      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#24231F] tracking-tight">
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
                      <p className="text-xs sm:text-sm text-[#69665F] leading-relaxed">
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
                    </div>

                    <div className="space-y-2.5 pt-1">
                      {viewState === 'network_error' ? (
                        <button
                          type="button"
                          onClick={handleRetryVerification}
                          className="w-full min-h-[48px] py-3.5 px-4 rounded-xl text-sm font-semibold bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] shadow-sm transition-all flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D]"
                        >
                          <span>Retry Verification</span>
                        </button>
                      ) : (
                        <Link
                          href="/forgot-password"
                          onClick={bubbleDrop}
                          className="w-full min-h-[48px] py-3.5 px-4 rounded-xl text-sm font-semibold bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] shadow-sm transition-all flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D]"
                        >
                          <span>Request a New Reset Link</span>
                          <span aria-hidden="true">→</span>
                        </Link>
                      )}

                      <Link
                        href="/login"
                        onClick={bubbleDrop}
                        className="w-full min-h-[44px] py-3 px-4 rounded-xl text-xs sm:text-sm font-semibold text-[#24231F] bg-[#FFFDF8] hover:bg-[#F8F5ED] border border-[#DED9CE] hover:border-[#24231F] transition-all flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
                      >
                        Return to Sign In
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>

        <footer className="relative z-10 w-full py-5 text-center text-xs text-[#69665F] border-t border-[#DED9CE] bg-[#F8F5ED]/90">
          AlgoMania • A Visual Lab for Computer Science
        </footer>
      </div>
    </>
  );
}
