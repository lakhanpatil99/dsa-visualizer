import { useState, useId, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useAuth } from '../src/contexts/AuthContext';
import { useBubbleSound } from '../src/audio/useBubbleSound';
import PublicOnlyRoute from '../src/components/PublicOnlyRoute';
import PasswordFlowLayout, { PasswordStepIndicator } from '../src/components/auth/PasswordFlowLayout';
import styles from '../src/components/auth/AuthAction.module.css';

const CONFETTI_PARTICLES = Array.from({ length: 16 }, (_, idx) => {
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

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const [resendFeedback, setResendFeedback] = useState({ type: '', message: '' });

  const { forgotPassword } = useAuth();
  const { bubbleDrop, authSuccess } = useBubbleSound();
  const emailId = useId();

  // Cooldown countdown for resending password reset email
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || isSubmitting) return;

    bubbleDrop();
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const res = await forgotPassword(cleanEmail);
      if (res.success) {
        if (typeof authSuccess === 'function') {
          authSuccess();
        }
        setSubmittedEmail(cleanEmail);
        setIsSuccess(true);
        setResendCooldown(60);
        setResendFeedback({ type: '', message: '' });
      } else {
        setErrorMessage(res.message || 'Failed to send password reset email. Please try again.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'An unexpected error occurred. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendEmail = async () => {
    if (!submittedEmail || isResending || resendCooldown > 0) return;

    bubbleDrop();
    setIsResending(true);
    setResendFeedback({ type: '', message: '' });

    try {
      const res = await forgotPassword(submittedEmail);
      if (res.success) {
        if (typeof authSuccess === 'function') {
          authSuccess();
        }
        setResendCooldown(60);
        setResendFeedback({
          type: 'success',
          message: 'A fresh reset link has been dispatched to your email.'
        });
      } else {
        setResendFeedback({
          type: 'error',
          message: res.message || 'Unable to resend reset email. Please wait a moment.'
        });
      }
    } catch (err) {
      setResendFeedback({
        type: 'error',
        message: err.message || 'Failed to resend. Please try again later.'
      });
    } finally {
      setIsResending(false);
    }
  };

  const handleResetAnother = () => {
    bubbleDrop();
    setIsSuccess(false);
    setSubmittedEmail('');
    setEmail('');
    setErrorMessage('');
    setResendFeedback({ type: '', message: '' });
  };

  const steps = isSuccess
    ? [
        { label: 'Email', status: 'done' },
        { label: 'Check inbox', status: 'current' },
        { label: 'New password', status: 'pending' },
      ]
    : [
        { label: 'Email', status: 'current' },
        { label: 'Check inbox', status: 'pending' },
        { label: 'New password', status: 'pending' },
      ];

  return (
    <PublicOnlyRoute>
      <Head>
        <title>{isSuccess ? 'Check Your Inbox — AlgoMania' : 'Reset Password — AlgoMania'}</title>
        <meta name="description" content="Reset your AlgoMania account password." />
      </Head>

      <PasswordFlowLayout
        isSuccess={isSuccess}
        onBackClick={bubbleDrop}
        headlineLine1="Recover access"
        headlineLine2="to your workspace."
      >
        <PasswordStepIndicator steps={steps} />

        {isSuccess ? (
          <div className="text-center">
            <div className={styles['am-pf-burst-wrap']} aria-hidden="true">
              <svg className={styles['am-pf-ring']} viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="46" transform="rotate(-90 50 50)" />
                <path d="M30 52 L45 66 L72 36" />
              </svg>
              {CONFETTI_PARTICLES.map((p, idx) => (
                <span
                  key={idx}
                  className={styles['am-pf-confetti']}
                  style={{ '--c': p.color, '--x': p.x, '--y': p.y, animationDelay: p.delay }}
                />
              ))}
            </div>

            <div className={styles['am-pf-eyebrow']} style={{ color: 'var(--pf-ok)' }}>
              Password Reset Dispatched
            </div>
            <h1 className={styles['am-pf-title']}>Check Your Inbox!</h1>
            <p className={styles['am-pf-lead']}>
              We&apos;ve sent a password reset link to your email address.
            </p>

            {/* Dynamic Recipient Address Callout */}
            <div className={`${styles['am-pf-acct']} text-left`}>
              <div className={styles['am-pf-acct-badge']} aria-hidden="true">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <small className="block text-[10px] font-mono uppercase tracking-wider text-[#5c544b] dark:text-[#a4b3aa]">
                  Recipient Address
                </small>
                <p
                  className="text-sm font-mono font-bold text-[#1c1712] dark:text-[#f6efe3] truncate"
                  title={submittedEmail}
                >
                  {submittedEmail}
                </p>
              </div>
            </div>

            {/* Spam / Junk Instruction */}
            <div className={styles['am-pf-note']}>
              <strong>Didn&apos;t spot it right away?</strong> Click the link in the email to choose a new password. If it doesn&apos;t arrive within a couple of minutes, check your <strong>Spam or Junk folder</strong>.
            </div>

            {/* Resend notification toast */}
            {resendFeedback.message && (
              <div
                role="alert"
                aria-live="polite"
                className={`mt-4 p-3.5 rounded-2xl text-xs font-semibold flex items-start gap-2 text-left border ${
                  resendFeedback.type === 'success'
                    ? 'bg-[#E4E9DD] dark:bg-[#1e3529] text-[#28533D] dark:text-[#6fe0a8] border-[#28533D]/25 dark:border-[#6fe0a8]/30'
                    : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-200 border-red-200 dark:border-red-900/60'
                }`}
              >
                <span className="shrink-0 font-bold" aria-hidden="true">
                  {resendFeedback.type === 'success' ? '✓' : '!'}
                </span>
                <span>{resendFeedback.message}</span>
              </div>
            )}

            <Link
              href="/login"
              onClick={bubbleDrop}
              className={`${styles['am-pf-cta']} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]`}
            >
              <span>Back to Sign In</span>
              <span aria-hidden="true">→</span>
            </Link>

            <div className="mt-5 pt-4 border-t border-[#e6dccb] dark:border-[#2a4333] flex flex-col sm:flex-row items-center justify-between text-xs text-[#5c544b] dark:text-[#a4b3aa] gap-3">
              <div className="flex items-center gap-1.5">
                <span>Didn&apos;t receive it?</span>
                <button
                  type="button"
                  onClick={handleResendEmail}
                  disabled={isResending || resendCooldown > 0}
                  className="min-h-[36px] px-1 font-bold text-[#1f4d3a] dark:text-[#6fe0a8] hover:text-[#EF592A] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  {isResending ? 'Sending...' : resendCooldown > 0 ? `Resend (${resendCooldown}s)` : 'Resend email'}
                </button>
              </div>
              <button
                type="button"
                onClick={handleResetAnother}
                className="min-h-[36px] px-1 font-semibold underline hover:text-[#1c1712] dark:hover:text-[#f6efe3] transition-colors cursor-pointer"
              >
                Use different email
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className={styles['am-pf-eyebrow']}>Account Recovery</div>
            <h1 className={styles['am-pf-title']}>Reset password</h1>
            <p className={styles['am-pf-lead']}>
              Enter your email address and we&apos;ll send you instructions to reset your password.
            </p>

            {errorMessage && (
              <div
                role="alert"
                aria-live="polite"
                className="mb-4 p-3.5 rounded-2xl text-xs sm:text-sm flex items-start gap-2 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-200 border border-red-200 dark:border-red-900/60"
              >
                <svg className="w-4 h-4 text-red-600 dark:text-red-300 mt-0.5 shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <label htmlFor={emailId} className={styles['am-pf-label']}>
                Email Address
              </label>
              <div className={styles['am-pf-fld']}>
                <span className={styles['am-pf-fld-icon']} aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="5" width="18" height="14" rx="3" />
                    <path d="M3 7l9 6 9-6" />
                  </svg>
                </span>
                <input
                  id={emailId}
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  className={styles['am-pf-input']}
                  placeholder="you@example.com"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className={`${styles['am-pf-cta']} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D]`}
              >
                {isSubmitting ? (
                  <>
                    <svg className="animate-spin motion-reduce:animate-none h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Sending reset email...</span>
                  </>
                ) : (
                  <span>Send Password Reset Email</span>
                )}
              </button>

              <div className="mt-5 pt-4 text-center text-sm text-[#5c544b] dark:text-[#a4b3aa] border-t border-[#e6dccb] dark:border-[#2a4333]">
                Remember your password?{' '}
                <Link
                  href="/login"
                  onClick={bubbleDrop}
                  className="font-bold text-[#EF592A] hover:underline ml-1"
                >
                  Return to sign in
                </Link>
              </div>
            </form>
          </div>
        )}
      </PasswordFlowLayout>
    </PublicOnlyRoute>
  );
}
