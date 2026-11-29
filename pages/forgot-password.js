import { useState, useId, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useAuth } from '../src/contexts/AuthContext';
import { useBubbleSound } from '../src/audio/useBubbleSound';
import PublicOnlyRoute from '../src/components/PublicOnlyRoute';
import Logo from '../src/components/Logo';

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

  return (
    <PublicOnlyRoute>
      <Head>
        <title>{isSuccess ? 'Check Your Inbox — AlgoMania' : 'Reset Password — AlgoMania'}</title>
        <meta name="description" content="Reset your AlgoMania account password." />
      </Head>

      <div className="min-h-screen bg-[#F8F5ED] text-[#24231F] flex flex-col justify-between selection:bg-[#EF592A]/20 selection:text-[#EF592A]">
        {/* Header Bar */}
        <header className="w-full bg-[#F8F5ED] border-b border-[#DED9CE] px-4 sm:px-8 py-3.5 sm:py-4 flex items-center justify-between">
          <Logo variant="auth" href="/" />

          <Link
            href="/login"
            onClick={bubbleDrop}
            className="flex items-center space-x-1.5 text-xs sm:text-sm font-semibold text-[#69665F] hover:text-[#24231F] px-3.5 py-1.5 rounded-lg border border-[#DED9CE] hover:border-[#24231F] bg-[#FFFDF8] transition-all hover:scale-[1.01] active:scale-[0.99]"
          >
            <span>←</span>
            <span>Back to Sign In</span>
          </Link>
        </header>

        {/* Content */}
        <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          {isSuccess ? (
            /* ==========================================================
               SUCCESS SCREEN: Displayed upon successful Firebase dispatch
               ========================================================== */
            <div className="w-full max-w-md p-8 sm:p-10 rounded-2xl bg-[#FFFDF8] border border-[#DED9CE] shadow-sm hover:shadow-md transition-all space-y-6 animate-fadeIn">
              {/* Success Badge */}
              <div className="flex justify-center">
                <div className="relative">
                  <div className="w-16 h-16 rounded-full bg-[#E4E9DD] border border-[#28533D]/25 flex items-center justify-center text-[#28533D] shadow-sm">
                    <svg className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <div className="absolute inset-0 rounded-full border-2 border-[#28533D]/20 animate-ping pointer-events-none" style={{ animationDuration: '3s' }} />
                </div>
              </div>

              {/* Heading & Subtitle */}
              <div className="text-center space-y-1.5">
                <span className="text-[11px] font-mono font-bold tracking-widest text-[#28533D] uppercase">
                  Password Reset Dispatched
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#24231F] tracking-tight">
                  Check Your Inbox!
                </h1>
                <p className="text-xs sm:text-sm text-[#69665F] leading-relaxed">
                  We&apos;ve sent a password reset link to your email address.
                </p>
              </div>

              {/* Dynamic Recipient Address Callout */}
              <div className="p-3.5 sm:p-4 rounded-xl bg-[#FAF8F3] border border-[#DED9CE] flex items-center space-x-3">
                <div className="w-9 h-9 rounded-lg bg-[#E4E9DD] text-[#28533D] flex items-center justify-center shrink-0">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </div>
                <div className="min-w-0 flex-1">
                  <span className="block text-[10px] font-mono uppercase tracking-wider text-[#69665F]">
                    Recipient Address
                  </span>
                  <p className="text-xs sm:text-sm font-mono font-semibold text-[#24231F] truncate" title={submittedEmail}>
                    {submittedEmail}
                  </p>
                </div>
              </div>

              {/* Spam / Junk Instruction */}
              <div className="p-3.5 rounded-xl bg-[#FAF8F3]/60 border border-[#DED9CE] text-xs text-[#69665F] leading-relaxed flex items-start space-x-2.5">
                <span className="text-base shrink-0 mt-0.5">📩</span>
                <span>
                  Click the link in the email to choose a new password. If you don&apos;t see it within a couple of minutes, please check your <strong className="text-[#24231F] font-semibold">Spam or Junk folder</strong>.
                </span>
              </div>

              {/* Resend notification toast */}
              {resendFeedback.message && (
                <div
                  role="alert"
                  className={`p-3 rounded-xl text-xs flex items-start space-x-2 animate-fadeIn ${
                    resendFeedback.type === 'success'
                      ? 'bg-[#E4E9DD] text-[#28533D] border border-[#28533D]/25'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  <span className="shrink-0 font-bold">{resendFeedback.type === 'success' ? '✓' : '⚠️'}</span>
                  <span>{resendFeedback.message}</span>
                </div>
              )}

              {/* Actions */}
              <div className="space-y-3 pt-2">
                <Link
                  href="/login"
                  onClick={bubbleDrop}
                  className="w-full py-3.5 px-4 rounded-xl text-sm font-semibold bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] shadow-sm transition-all duration-200 hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center space-x-2 text-center"
                >
                  <span>Back to Sign In</span>
                  <span className="font-bold">→</span>
                </Link>

                <div className="flex flex-col sm:flex-row items-center justify-between text-xs text-[#69665F] pt-2 border-t border-[#DED9CE] gap-2">
                  <div className="flex items-center space-x-1">
                    <span>Didn&apos;t receive it?</span>
                    <button
                      type="button"
                      onClick={handleResendEmail}
                      disabled={isResending || resendCooldown > 0}
                      className="font-bold text-[#28533D] hover:text-[#1F4230] disabled:text-[#69665F]/50 disabled:cursor-not-allowed transition-colors"
                    >
                      {isResending ? 'Sending...' : resendCooldown > 0 ? `Resend (${resendCooldown}s)` : 'Resend email'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetAnother}
                    className="font-medium text-[#69665F] hover:text-[#24231F] underline transition-colors"
                  >
                    Use different email
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* ==========================================================
               INPUT FORM: Initial Email Entry
               ========================================================== */
            <div className="w-full max-w-md p-8 sm:p-10 rounded-2xl bg-[#FFFDF8] border border-[#DED9CE] shadow-sm hover:shadow-md transition-shadow space-y-6">
              <div className="space-y-1.5">
                <span className="text-[11px] font-mono font-bold tracking-widest text-[#EF592A] uppercase">
                  Account Recovery
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#24231F] tracking-tight">
                  Reset password
                </h1>
                <p className="text-xs sm:text-sm text-[#69665F]">
                  Enter your email address and we&apos;ll send you instructions to reset your password.
                </p>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl text-xs sm:text-sm flex items-start space-x-2 bg-red-50 text-red-700 border border-red-200 animate-fadeIn"
                >
                  <svg className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  <span>{errorMessage}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor={emailId} className="block text-xs font-mono font-bold uppercase tracking-wider text-[#24231F] mb-1.5">
                    Email Address
                  </label>
                  <input
                    id={emailId}
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errorMessage) setErrorMessage('');
                    }}
                    className="w-full px-4 py-3 rounded-xl bg-[#FFFDF8] border border-[#DED9CE] text-[#24231F] placeholder-[#69665F]/50 text-sm focus:outline-none focus:border-[#EF592A] focus:ring-2 focus:ring-[#EF592A]/20 transition-all"
                    placeholder="you@example.com"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3.5 px-4 rounded-xl text-sm font-semibold bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] shadow-sm transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center space-x-2"
                >
                  {isSubmitting ? (
                    <div className="flex items-center space-x-2">
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-[#FFFDF8]" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <span>Sending reset email...</span>
                    </div>
                  ) : (
                    <span>Send Password Reset Email</span>
                  )}
                </button>

                <div className="pt-2 text-center text-sm text-[#69665F] border-t border-[#DED9CE]">
                  Remember your password?{' '}
                  <Link
                    href="/login"
                    onClick={bubbleDrop}
                    className="font-bold text-[#EF592A] hover:text-[#d64b20] transition-colors ml-1"
                  >
                    Return to sign in
                  </Link>
                </div>
              </form>
            </div>
          )}
        </main>

        <footer className="w-full py-5 text-center text-xs text-[#69665F] border-t border-[#DED9CE] bg-[#F8F5ED]">
          AlgoMania • A Visual Lab for Computer Science
        </footer>
      </div>
    </PublicOnlyRoute>
  );
}
