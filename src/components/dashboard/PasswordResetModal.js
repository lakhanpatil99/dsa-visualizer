import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import * as authService from '../../../lib/authService';

export default function PasswordResetModal({
  isOpen,
  userEmail,
  providerId,
  onForgotPassword,
  onClose,
}) {
  const [mode, setMode] = useState('email'); // 'email' | 'direct'
  const [isSending, setIsSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [emailSent, setEmailSent] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    if (!isOpen) {
      setFeedback({ type: '', text: '' });
      setEmailSent(false);
      setNewPassword('');
      setConfirmPassword('');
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
          text: `Password reset link sent cleanly to ${userEmail}. Check your inbox and spam folder.`,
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

  const handleDirectPasswordUpdate = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });

    if (newPassword.length < 6) {
      setFeedback({ type: 'error', text: 'New password must be at least 6 characters long.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ type: 'error', text: 'Passwords do not match. Please verify both fields.' });
      return;
    }

    setIsSending(true);
    try {
      await authService.updateCurrentUserPassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setFeedback({
        type: 'success',
        text: 'Your AlgoMania account password has been updated successfully.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: authService.getFriendlyAuthErrorMessage(err),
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
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE] dark:border-[#383630]">
            <button
              type="button"
              onClick={() => {
                setMode('email');
                setFeedback({ type: '', text: '' });
              }}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors ${
                mode === 'email'
                  ? 'bg-[#28533D] text-white shadow-xs'
                  : 'text-[#69665F] dark:text-[#A09D95] hover:text-[#24231F] dark:hover:text-white'
              }`}
            >
              Send Reset Link
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('direct');
                setFeedback({ type: '', text: '' });
              }}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors ${
                mode === 'direct'
                  ? 'bg-[#EF592A] text-white shadow-xs'
                  : 'text-[#69665F] dark:text-[#A09D95] hover:text-[#24231F] dark:hover:text-white'
              }`}
            >
              Change Now
            </button>
          </div>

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

          {mode === 'email' ? (
            <div className="space-y-4">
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
                  ? 'Signed in with Google? Sending a reset link lets you create or reset an email/password login credential on this account safely via Firebase Auth.'
                  : 'We will dispatch an official Firebase password reset email to your verified address immediately.'}
              </p>

              <button
                type="button"
                onClick={handleSendResetEmail}
                disabled={!userEmail || isSending || cooldown > 0}
                className="w-full py-2.5 px-4 rounded-xl bg-[#28533D] hover:bg-[#1F4230] text-white text-xs font-bold shadow-xs disabled:opacity-55 transition-colors"
              >
                {isSending
                  ? 'Dispatching reset email…'
                  : cooldown > 0
                    ? `Resend available in ${cooldown}s`
                    : emailSent
                      ? 'Resend Password Reset Link →'
                      : 'Send Password Reset Email →'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleDirectPasswordUpdate} className="space-y-3.5">
              <div>
                <label className="block text-xs font-mono font-bold text-[#69665F] dark:text-[#A09D95] mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  minLength={6}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs font-mono outline-none focus:border-[#EF592A]"
                />
              </div>
              <div>
                <label className="block text-xs font-mono font-bold text-[#69665F] dark:text-[#A09D95] mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  minLength={6}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs font-mono outline-none focus:border-[#EF592A]"
                />
              </div>
              <button
                type="submit"
                disabled={isSending}
                className="w-full py-2.5 px-4 rounded-xl bg-[#EF592A] hover:bg-[#D9481B] text-white text-xs font-bold shadow-xs disabled:opacity-55 transition-colors"
              >
                {isSending ? 'Updating password…' : 'Update Password Immediately'}
              </button>
            </form>
          )}

          <div className="pt-2 border-t border-[#DED9CE]/60 dark:border-[#383630] flex items-center justify-between text-[11px] font-mono text-[#69665F] dark:text-[#A09D95]">
            <span>Need full account deletion?</span>
            <Link href="/account" onClick={onClose} className="font-bold text-[#28533D] dark:text-[#6EE7B7] hover:underline">
              Open Account Settings →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
