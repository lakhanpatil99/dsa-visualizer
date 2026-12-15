import React, { useEffect, useState } from 'react';

export default function PasswordResetModal({
  isOpen,
  userEmail,
  providerId,
  onForgotPassword,
  onClose,
}) {
  const [isSending, setIsSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [emailSent, setEmailSent] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    if (!isOpen) {
      setFeedback({ type: '', text: '' });
      setEmailSent(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleSendResetEmail = async () => {
    if (!userEmail || isSending || cooldown > 0 || typeof onForgotPassword !== 'function') return;
    setIsSending(true);
    setFeedback({ type: '', text: '' });

    try {
      const result = await onForgotPassword(userEmail);
      if (result?.success) {
        setEmailSent(true);
        setCooldown(60);
        setFeedback({
          type: 'success',
          text: `Password reset link sent to ${userEmail}. Check your inbox and spam folder to set a new password.`,
        });
      } else {
        setFeedback({
          type: 'error',
          text: result?.message || 'Unable to send reset link right now. Please try again.',
        });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Could not dispatch password reset email.',
      });
    } finally {
      setIsSending(false);
    }
  };

  if (!isOpen) return null;

  const isGoogleProvider = String(providerId || '').toLowerCase().includes('google');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Reset account password"
      className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-[#1A1916]/65 backdrop-blur-xs animate-fadeIn"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] shadow-2xl overflow-hidden text-[#24231F] dark:text-[#FFFDF8]">
        <div className="px-5 py-4 border-b border-[#DED9CE]/70 dark:border-[#383630] flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#28533D] dark:text-[#6EE7B7]">
              Account Security
            </p>
            <h3 className="text-base sm:text-lg font-black tracking-tight">
              Reset Password
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close password reset dialog"
            className="w-9 h-9 rounded-xl border border-[#DED9CE] dark:border-[#383630] flex items-center justify-center text-sm font-bold hover:border-[#24231F] dark:hover:border-[#FFFDF8] transition-colors"
          >
            ×
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {feedback.text && (
            <div
              role="alert"
              className={`p-3 rounded-xl text-xs font-mono font-semibold border ${
                feedback.type === 'success'
                  ? 'bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#A9D1B9] border-[#28533D]/30'
                  : 'bg-[#FDEDEA] dark:bg-[#3D251D] text-[#C93B14] dark:text-[#FFBDA8] border-[#EF592A]/30'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE] dark:border-[#383630] space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#69665F] dark:text-[#A09D95]">
              Registered Account Email
            </span>
            <p className="text-xs sm:text-sm font-mono font-bold break-all">
              {userEmail || 'Not available'}
            </p>
          </div>

          <p className="text-xs leading-relaxed text-[#69665F] dark:text-[#A09D95]">
            {isGoogleProvider
              ? 'Signed in with Google? Sending a reset link lets you create or reset an email/password login credential safely via Firebase.'
              : 'Click below to receive an official Firebase password reset link at your verified email address.'}
          </p>

          <button
            type="button"
            onClick={handleSendResetEmail}
            disabled={!userEmail || isSending || cooldown > 0}
            className="w-full min-h-[42px] py-2.5 px-4 rounded-xl bg-[#28533D] hover:bg-[#1F4230] text-white text-xs font-bold shadow-xs disabled:opacity-55 transition-colors"
          >
            {isSending
              ? 'Sending Reset Link…'
              : cooldown > 0
                ? `Resend available in ${cooldown}s`
                : emailSent
                  ? 'Resend Reset Link'
                  : 'Send Reset Link'}
          </button>
        </div>
      </div>
    </div>
  );
}
