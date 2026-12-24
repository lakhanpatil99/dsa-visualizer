import { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Navbar from '../src/components/Navbar';
import Footer from '../src/components/Footer';
import { useAuth } from '../src/contexts/AuthContext';
import ProtectedRoute from '../src/components/ProtectedRoute';
import * as authService from '../lib/authService';

export default function AccountSettings() {
  const { user, firebaseUser, token, getIdToken, logout } = useAuth();
  const [displayName, setDisplayName] = useState(user?.displayName || user?.name || '');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [needsReauth, setNeedsReauth] = useState(false);
  const [reauthPassword, setReauthPassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const router = useRouter();

  const isGoogleAccount = Boolean(
    firebaseUser?.providerData?.some((p) => p?.providerId === 'google.com')
  );

  const openDeleteModal = () => {
    setDeleteError('');
    setReauthPassword('');
    setNeedsReauth(false);
    setShowDeleteModal(true);
  };

  const closeDeleteModal = () => {
    if (isDeletingAccount) return;
    setShowDeleteModal(false);
    setNeedsReauth(false);
    setReauthPassword('');
    setDeleteError('');
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    if (!displayName.trim()) return;

    setIsUpdatingProfile(true);
    setFeedback({ type: '', text: '' });

    try {
      await authService.updateCurrentUserProfile({ displayName: displayName.trim() });
      setFeedback({ type: 'success', text: 'Profile display name updated successfully!' });
    } catch (err) {
      setFeedback({ type: 'error', text: authService.getFriendlyAuthErrorMessage(err) });
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const handleDeleteAccount = async (e) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    setIsDeletingAccount(true);
    setDeleteError('');
    setFeedback({ type: '', text: '' });

    try {
      let activeToken = token;

      if (needsReauth) {
        if (isGoogleAccount) {
          activeToken = await authService.reauthenticateWithGoogle();
        } else {
          if (!reauthPassword) {
            setDeleteError('Please enter your current password to confirm deletion.');
            setIsDeletingAccount(false);
            return;
          }
          activeToken = await authService.reauthenticateWithPassword(reauthPassword);
        }
        setNeedsReauth(false);
        setReauthPassword('');
      } else if (typeof getIdToken === 'function') {
        activeToken = (await getIdToken(true)) || token;
      }

      await authService.deleteUserAccount(activeToken);
      await logout();
      router.push('/');
    } catch (err) {
      const code = err?.code || '';
      if (code === 'REAUTH_REQUIRED' || code === 'auth/requires-recent-login') {
        setNeedsReauth(true);
        setDeleteError(
          isGoogleAccount
            ? 'For your security, verify your Google sign-in below before any data is removed.'
            : 'For your security, enter your password below to confirm your recent login before any data is removed.'
        );
        setIsDeletingAccount(false);
        return;
      }

      if (
        code === 'auth/wrong-password' ||
        code === 'auth/invalid-credential' ||
        code === 'auth/invalid-login-credentials'
      ) {
        setDeleteError('Incorrect password. Please try again.');
        setIsDeletingAccount(false);
        return;
      }

      setDeleteError(err?.message || 'Account deletion could not complete. Please click Retry.');
      setIsDeletingAccount(false);
    }
  };

  return (
    <ProtectedRoute>
      <Head>
        <title>Account Settings - AlgoMania</title>
        <meta name="description" content="Manage your AlgoMania profile, security and preferences." />
      </Head>

      <div className="min-h-screen flex flex-col bg-[#F8F5ED] dark:bg-[#1A1916] text-[#24231F] dark:text-[#FFFDF8] transition-colors selection:bg-[#EF592A]/20 selection:text-[#EF592A]">
        <Navbar />

        <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
          <div className="space-y-2">
            <span className="text-[11px] font-mono tracking-widest text-[#EF592A] uppercase font-bold">
              USER PROFILE & CREDENTIALS
            </span>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
              Account Settings.
            </h1>
            <p className="text-xs sm:text-sm text-[#69665F] dark:text-[#A09D95]">
              Manage your display identity, password credentials, and cloud learning synchronization.
            </p>
          </div>

          {feedback.text && (
            <div
              role="alert"
              className={`p-4 rounded-xl text-xs font-mono font-bold border ${
                feedback.type === 'success'
                  ? 'bg-[#E4E9DD] text-[#28533D] border-[#28533D]/30'
                  : 'bg-[#FDEDEA] text-[#C93B14] border-[#EF592A]/30'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Profile Overview Card */}
          <div className="bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] rounded-2xl p-6 sm:p-8 shadow-2xs space-y-6">
            <h2 className="text-lg font-black tracking-tight">Profile Identity</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
              <div className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE] dark:border-[#383630]">
                <span className="text-[#69665F] dark:text-[#A09D95] block mb-1">Email Address</span>
                <span className="font-bold text-[#24231F] dark:text-[#FFFDF8]">{user?.email}</span>
                <span className="ml-2 inline-block px-2 py-0.5 rounded text-[10px] bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#E4E9DD] font-bold">
                  Verified
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE] dark:border-[#383630]">
                <span className="text-[#69665F] dark:text-[#A09D95] block mb-1">Account ID</span>
                <span className="font-mono text-[11px] truncate block text-[#69665F] dark:text-[#A09D95]">{user?.uid}</span>
              </div>
            </div>

            <form onSubmit={handleUpdateProfile} className="space-y-4 pt-4 border-t border-[#DED9CE]/60 dark:border-[#383630]/60">
              <div>
                <label className="block text-xs font-mono font-bold text-[#69665F] dark:text-[#A09D95] mb-1">
                  Display Name
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs font-mono font-bold outline-none focus:border-[#EF592A]"
                  />
                  <button
                    type="submit"
                    disabled={isUpdatingProfile}
                    className="px-6 py-2.5 rounded-xl font-mono text-xs font-bold bg-[#EF592A] hover:bg-[#D9481B] text-[#FFFDF8] shadow-xs disabled:opacity-50"
                  >
                    {isUpdatingProfile ? 'Saving...' : 'Update Name'}
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Danger Zone */}
          <div className="bg-[#FFFDF8] dark:bg-[#24231F] border border-[#FDEDEA] dark:border-[#3D251D] rounded-2xl p-6 sm:p-8 space-y-4">
            <h2 className="text-base font-black tracking-tight text-[#EF592A]">Danger Zone</h2>
            <p className="text-xs text-[#69665F] dark:text-[#A09D95] leading-relaxed">
              Permanently delete your AlgoMania account, profile, saved progress, and coding submissions. Earned certificates stay publicly verifiable unless you ask{' '}
              <a href="mailto:teamalgomania@gmail.com" className="underline text-[#EF592A]">
                teamalgomania@gmail.com
              </a>{' '}
              to remove them.{' '}
              <Link href="/account-deletion" className="underline font-semibold text-[#0B3018] dark:text-[#88C49F]">
                Read full Account &amp; Data Deletion policy
              </Link>
              .
            </p>
            <button
              type="button"
              onClick={openDeleteModal}
              className="px-4 py-2 min-h-[44px] rounded-xl font-mono text-xs font-bold bg-[#FDEDEA] text-[#C93B14] border border-[#EF592A]/30 hover:bg-[#EF592A] hover:text-[#FFFDF8] transition-all cursor-pointer"
            >
              Delete Account
            </button>
          </div>

          {showDeleteModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
              <form
                onSubmit={handleDeleteAccount}
                className="bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] rounded-2xl p-6 max-w-md w-full space-y-4 shadow-xl"
              >
                <h3 className="text-lg font-black text-[#EF592A]">Confirm Account Deletion</h3>
                <div className="text-xs text-[#4A4740] dark:text-[#C4C0B6] leading-relaxed space-y-2">
                  <p>
                    This permanently deletes your sign-in access, profile, learning progress, coding submissions, onboarding email logs, and unpaid internship applications.
                  </p>
                  <p>
                    <strong>Important:</strong> Earned certificates remain publicly verifiable after deletion (removal is available by emailing{' '}
                    <span className="font-semibold">teamalgomania@gmail.com</span>). Payment records are retained for 8 years as required by tax and accounting laws, while digital/webinar access is revoked.
                  </p>
                </div>

                {deleteError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl text-xs bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200"
                  >
                    {deleteError}
                  </div>
                )}

                {needsReauth && !isGoogleAccount && (
                  <div>
                    <label
                      htmlFor="reauth-password-input"
                      className="block text-xs font-mono font-bold text-[#69665F] dark:text-[#A09D95] mb-1"
                    >
                      Current Password
                    </label>
                    <input
                      id="reauth-password-input"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={reauthPassword}
                      onChange={(e) => setReauthPassword(e.target.value)}
                      placeholder="Enter your password to confirm"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs outline-none focus:border-[#EF592A]"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={closeDeleteModal}
                    disabled={isDeletingAccount}
                    className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-mono font-bold border border-[#DED9CE] dark:border-[#383630] cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isDeletingAccount}
                    className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-mono font-bold bg-[#EF592A] hover:bg-[#d94d20] text-white cursor-pointer disabled:opacity-60"
                  >
                    {isDeletingAccount
                      ? 'Deleting...'
                      : needsReauth
                      ? isGoogleAccount
                        ? 'Verify with Google & Delete'
                        : 'Verify Password & Delete'
                      : deleteError
                      ? 'Retry Deletion'
                      : 'Yes, Delete My Account'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </main>

        <Footer />
      </div>
    </ProtectedRoute>
  );
}
