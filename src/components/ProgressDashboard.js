import React, { useState, useEffect, useContext, useCallback } from 'react';
import Link from 'next/link';
import { useAuth } from '../contexts/AuthContext';
import { DarkModeContext } from '../../context/ThemeContext';
import * as authService from '../../lib/authService';
import ProtectedFeature from './ProtectedFeature';
import ProfileAvatarModal from './dashboard/ProfileAvatarModal';
import PasswordResetModal from './dashboard/PasswordResetModal';
import AchievementBadgesSection from './dashboard/AchievementBadgesSection';

const ALGO_CATEGORY_ROUTES = {
  sorting: '/sorting',
  'data-structures': '/data-structures',
  trees: '/trees',
  graphs: '/graphs',
};

const QUICK_LAUNCH_ITEMS = [
  { label: 'Sorting Studio', href: '/sorting', badge: '9 Algos', tone: 'orange' },
  { label: 'Kafka Lab', href: '/labs/kafka', badge: '10 Labs', tone: 'forest' },
  { label: 'Message Broker', href: '/labs/message-broker', badge: '12 Labs', tone: 'forest' },
  { label: 'Graph Visualizer', href: '/graphs', badge: 'BFS / Dijkstra', tone: 'neutral' },
  { label: 'System Design Notes', href: '/system-design-notes', badge: 'Playbook', tone: 'orange' },
  { label: '9-Algo Workspace', href: '/app', badge: 'Pro Studio', tone: 'neutral' },
];

const ProgressDashboard = () => {
  const [progressSummary, setProgressSummary] = useState(null);
  const [allProgress, setAllProgress] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Profile identity state synchronized from /api/auth/user + PATCH /api/auth/profile
  const [profileRecord, setProfileRecord] = useState(null);
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [profileBanner, setProfileBanner] = useState({ type: '', text: '' });

  // Modals
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  // Live Competition, Certificates, Internships & Webinars snapshots
  const [competitionStats, setCompetitionStats] = useState(null);
  const [competitionError, setCompetitionError] = useState('');
  const [competitionSyncAt, setCompetitionSyncAt] = useState(null);
  const [competitionRefreshing, setCompetitionRefreshing] = useState(false);

  const [certificates, setCertificates] = useState([]);
  const [applications, setApplications] = useState([]);
  const [webinarPurchases, setWebinarPurchases] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');

  const { progressService, isAuthenticated, user, getIdToken, forgotPassword } = useAuth();
  const { isDarkMode } = useContext(DarkModeContext);

  const getFreshBearerToken = useCallback(async () => {
    if (typeof user?.getIdToken === 'function') {
      return user.getIdToken();
    }
    if (typeof getIdToken === 'function') {
      return getIdToken();
    }
    return null;
  }, [user, getIdToken]);

  const loadProgressData = useCallback(async () => {
    if (!progressService) return;
    try {
      setLoading(true);
      setError('');
      const [summary, progress] = await Promise.all([
        progressService.getProgressSummary(),
        progressService.fetchProgress(),
      ]);
      setProgressSummary(summary);
      setAllProgress(progress.progress || []);
    } catch (err) {
      setError('Failed to load learning progress data.');
      console.error('Error loading progress:', err);
    } finally {
      setLoading(false);
    }
  }, [progressService]);

  const loadUserProfile = useCallback(async () => {
    if (!user) return;
    try {
      const token = await getFreshBearerToken();
      if (!token) return;
      const res = await fetch('/api/auth/user', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok && data?.success && data.user) {
        setProfileRecord(data.user);
      }
    } catch {
      // Keep Firebase Auth fallback if transient offline failure occurs
    }
  }, [user, getFreshBearerToken]);

  const loadEcosystemActivity = useCallback(async () => {
    if (!user) return;
    try {
      const token = await getFreshBearerToken();
      if (!token) return;
      const headers = { Authorization: `Bearer ${token}` };

      const [certRes, appRes, webRes] = await Promise.allSettled([
        fetch('/api/certificates/my-certificates', { headers, cache: 'no-store' }),
        fetch('/api/internships/my-applications', { headers, cache: 'no-store' }),
        fetch('/api/webinars/my-webinars', { headers, cache: 'no-store' }),
      ]);

      if (certRes.status === 'fulfilled' && certRes.value.ok) {
        const certData = await certRes.value.json().catch(() => null);
        if (certData?.success && Array.isArray(certData.issuedCertificates)) {
          setCertificates(certData.issuedCertificates);
        }
      }
      if (appRes.status === 'fulfilled' && appRes.value.ok) {
        const appData = await appRes.value.json().catch(() => null);
        if (appData?.success && Array.isArray(appData.applications)) {
          setApplications(appData.applications);
        }
      }
      if (webRes.status === 'fulfilled' && webRes.value.ok) {
        const webData = await webRes.value.json().catch(() => null);
        if (webData?.success && Array.isArray(webData.purchases)) {
          setWebinarPurchases(webData.purchases);
        }
      }
    } catch {
      // Ecosystem panels fail silently without interrupting core progress view
    }
  }, [user, getFreshBearerToken]);

  const loadCompetitionProgress = useCallback(
    async ({ silent = false } = {}) => {
      if (!user) return;
      if (!silent) setCompetitionRefreshing(true);

      try {
        const token = await getFreshBearerToken();
        const response = await fetch('/api/competitions/stats', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          cache: 'no-store',
        });
        const data = await response.json();
        if (!response.ok || !data.success) {
          throw new Error(data.message || 'Competition progress is temporarily unavailable.');
        }
        setCompetitionStats(data.stats);
        setCompetitionError('');
        setCompetitionSyncAt(new Date().toISOString());
      } catch (err) {
        setCompetitionError(err.message || 'Competition progress could not be synchronized.');
      } finally {
        setCompetitionRefreshing(false);
      }
    },
    [user, getFreshBearerToken]
  );

  useEffect(() => {
    if (isAuthenticated && progressService) {
      loadProgressData();
    }
  }, [isAuthenticated, progressService, loadProgressData]);

  useEffect(() => {
    if (!isAuthenticated || !user) return undefined;

    loadUserProfile();
    loadEcosystemActivity();
    loadCompetitionProgress();

    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') {
        loadCompetitionProgress({ silent: true });
      }
    };
    const interval = setInterval(refreshIfVisible, 15000);
    window.addEventListener('focus', refreshIfVisible);
    document.addEventListener('visibilitychange', refreshIfVisible);
    window.addEventListener('online', refreshIfVisible);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', refreshIfVisible);
      document.removeEventListener('visibilitychange', refreshIfVisible);
      window.removeEventListener('online', refreshIfVisible);
    };
  }, [isAuthenticated, user, loadUserProfile, loadEcosystemActivity, loadCompetitionProgress]);

  const resolvedDisplayName =
    profileRecord?.displayName || user?.displayName || user?.name || user?.email?.split('@')[0] || 'AlgoMania Learner';
  const resolvedEmail = profileRecord?.email || user?.email || '';
  const resolvedUsername = profileRecord?.username || user?.username || '';
  const resolvedPhotoUrl =
    profileRecord?.photoURL !== undefined && profileRecord?.photoURL !== null
      ? profileRecord.photoURL || user?.photoURL || ''
      : user?.photoURL || '';
  const resolvedVerified = Boolean(user?.emailVerified ?? profileRecord?.emailVerified);
  const resolvedMemberSince = profileRecord?.createdAt || user?.createdAt;
  const resolvedProviderId = profileRecord?.providerId || 'password';

  const initials = resolvedDisplayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'AL';

  const patchUserProfile = async (payload) => {
    const token = await getFreshBearerToken();
    if (!token) {
      throw new Error('Authentication session expired. Please sign in again.');
    }

    const res = await fetch('/api/auth/profile', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success || !data.user) {
      throw new Error(data?.message || 'Unable to save profile update right now.');
    }

    setProfileRecord(data.user);
    return data.user;
  };

  const handleSaveAvatar = async (photoDataUrl) => {
    const updatedUser = await patchUserProfile({ photoDataUrl });
    setProfileBanner({ type: 'success', text: 'Profile picture updated and synced across your account!' });
    return updatedUser;
  };

  const handleRemoveAvatar = async () => {
    const updatedUser = await patchUserProfile({ removePhoto: true });
    // Clear local record photo cleanly so initials render if no Google photo fallback is wanted
    setProfileRecord({ ...updatedUser, photoURL: '' });
    setProfileBanner({ type: 'success', text: 'Profile picture removed.' });
  };

  const handleSaveDisplayName = async (e) => {
    e.preventDefault();
    const cleaned = nameDraft.trim();
    if (cleaned.length < 2) {
      setProfileBanner({ type: 'error', text: 'Please enter at least 2 characters for your display name.' });
      return;
    }

    setSavingName(true);
    setProfileBanner({ type: '', text: '' });

    try {
      await patchUserProfile({ displayName: cleaned });
      try {
        await authService.updateCurrentUserProfile({ displayName: cleaned });
      } catch {
        // DB profile already succeeded; ignore transient Firebase profile sync warning
      }
      setIsEditingName(false);
      setProfileBanner({ type: 'success', text: 'Display name updated in real time!' });
    } catch (err) {
      setProfileBanner({ type: 'error', text: err?.message || 'Failed to update display name.' });
    } finally {
      setSavingName(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'completed':
        return 'bg-[#E4E9DD] text-[#28533D] dark:bg-[#28382F] dark:text-[#A9D1B9]';
      case 'in_progress':
        return 'bg-[#FDEDEA] text-[#EF592A] dark:bg-[#3D251D] dark:text-[#FFBDA8]';
      case 'mastered':
        return 'bg-[#ECEAE4] text-[#24231F] dark:bg-[#2D2A24] dark:text-[#FFFDF8]';
      default:
        return 'bg-[#FAF8F3] text-[#69665F] dark:bg-[#1D1C19] dark:text-[#A09D95]';
    }
  };

  const formatTime = (seconds) => {
    if (!seconds || seconds < 60) return `${seconds || 0}s`;
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${remainingSeconds}s`;
  };

  const filteredProgress =
    statusFilter === 'all'
      ? allProgress
      : allProgress.filter((item) => item.completionStatus === statusFilter);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="p-6 sm:p-8 rounded-2xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] flex items-center justify-center py-14 text-xs font-mono text-[#69665F] dark:text-[#A09D95]">
          <svg className="animate-spin h-5 w-5 mr-3 text-[#EF592A]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          Synchronizing learner identity, achievements &amp; cloud progress…
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-5 rounded-2xl border font-mono text-xs bg-[#FDEDEA] dark:bg-[#3D251D] text-[#C93B14] dark:text-[#FFBDA8] border-[#EF592A]/30 flex flex-wrap items-center justify-between gap-3">
        <span>{error}</span>
        <button
          type="button"
          onClick={loadProgressData}
          className="px-4 py-2 rounded-xl bg-[#EF592A] text-white font-bold hover:bg-[#D9481B] transition-colors"
        >
          Retry Sync
        </button>
      </div>
    );
  }

  const cardSurface = isDarkMode
    ? 'bg-[#24231F] border-[#383630]'
    : 'bg-[#FFFDF8] border-[#DED9CE]';

  const uniqueSolvedCount = competitionStats?.uniqueSolvedCount || 0;
  const totalTracked = progressSummary?.totalAlgorithms || allProgress.length || 0;
  const completedCount = progressSummary?.completed || 0;
  const inProgressCount = progressSummary?.inProgress || 0;
  const masteredCount = progressSummary?.mastered || 0;

  return (
    <ProtectedFeature>
      <div className="space-y-6 sm:space-y-8">
        {/* 1. PROFILE IDENTITY & QUICK SECURITY HERO CARD */}
        <section className={`relative overflow-hidden p-5 sm:p-7 rounded-2xl border shadow-2xs transition-all ${cardSurface}`}>
          {/* Subtle Top Accent Bar */}
          <div aria-hidden="true" className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#28533D] via-[#457E5F] to-[#EF592A]" />

          {profileBanner.text && (
            <div
              role="status"
              className={`mb-5 px-3.5 py-2.5 rounded-xl text-xs font-mono font-semibold flex items-center justify-between gap-2 border ${
                profileBanner.type === 'success'
                  ? 'bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#A9D1B9] border-[#28533D]/30'
                  : 'bg-[#FDEDEA] dark:bg-[#3D251D] text-[#C93B14] dark:text-[#FFBDA8] border-[#EF592A]/30'
              }`}
            >
              <span>{profileBanner.text}</span>
              <button
                type="button"
                onClick={() => setProfileBanner({ type: '', text: '' })}
                aria-label="Dismiss notification"
                className="font-bold opacity-75 hover:opacity-100 px-1"
              >
                ×
              </button>
            </div>
          )}

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            {/* Avatar + Name + Email */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 min-w-0">
              {/* Interactive Round Profile Picture */}
              <div className="relative self-start sm:self-center shrink-0">
                <button
                  type="button"
                  onClick={() => setAvatarModalOpen(true)}
                  aria-label="Upload or crop profile photo"
                  className="group relative w-24 h-24 sm:w-28 sm:h-28 rounded-full p-1 bg-gradient-to-tr from-[#28533D] via-[#407B5B] to-[#EF592A] shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
                >
                  <div className="w-full h-full rounded-full overflow-hidden bg-[#FAF8F3] dark:bg-[#1A1916] flex items-center justify-center relative">
                    {resolvedPhotoUrl ? (
                      <img
                        src={resolvedPhotoUrl}
                        alt={resolvedDisplayName}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <span className="text-2xl sm:text-3xl font-black tracking-tight text-[#28533D] dark:text-[#A9D1B9]">
                        {initials}
                      </span>
                    )}
                    <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-[10px] font-mono font-bold text-white uppercase tracking-wider">
                      Edit Photo
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setAvatarModalOpen(true)}
                  title="Change profile picture"
                  aria-label="Change profile picture"
                  className="absolute -bottom-0.5 -right-0.5 w-8 h-8 rounded-full bg-[#EF592A] hover:bg-[#D9481B] text-white border-2 border-[#FFFDF8] dark:border-[#24231F] flex items-center justify-center shadow-md transition-transform hover:scale-105"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <circle cx="12" cy="13" r="3" />
                  </svg>
                </button>
              </div>

              {/* Identity Details */}
              <div className="min-w-0 space-y-2">
                {isEditingName ? (
                  <form onSubmit={handleSaveDisplayName} className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      maxLength={60}
                      placeholder="Your full name"
                      className="px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-sm font-bold outline-none focus:border-[#28533D]"
                      autoFocus
                    />
                    <button
                      type="submit"
                      disabled={savingName}
                      className="px-3.5 py-1.5 rounded-xl bg-[#28533D] text-white text-xs font-bold hover:bg-[#1F4230] disabled:opacity-50"
                    >
                      {savingName ? 'Saving…' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingName(false)}
                      className="px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] text-xs font-semibold"
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#24231F] dark:text-[#FFFDF8] truncate">
                      {resolvedDisplayName}
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setNameDraft(resolvedDisplayName);
                        setIsEditingName(true);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] text-[10px] font-mono font-bold text-[#69665F] dark:text-[#A09D95] hover:text-[#24231F] dark:hover:text-white transition-colors"
                    >
                      ✎ Edit Name
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span className="inline-flex items-center gap-1.5 text-[#24231F] dark:text-[#E5E0D4] font-semibold break-all">
                    <svg className="w-3.5 h-3.5 text-[#EF592A] shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                    {resolvedEmail || 'No email synced'}
                  </span>
                  {resolvedVerified && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#6EE7B7]">
                      ✓ Verified Email
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] font-mono text-[#69665F] dark:text-[#A09D95]">
                  {resolvedUsername && (
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE]/80 dark:border-[#383630]">
                      @{resolvedUsername}
                    </span>
                  )}
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE]/80 dark:border-[#383630]">
                    {String(resolvedProviderId).includes('google') ? 'Google Auth' : 'Email Auth'}
                  </span>
                  {resolvedMemberSince && (
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE]/80 dark:border-[#383630]">
                      Joined {new Date(resolvedMemberSince).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Right Quick Security & Navigation Actions */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setAvatarModalOpen(true)}
                className="px-3.5 py-2.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] hover:border-[#EF592A] text-xs font-bold transition-colors text-center"
              >
                📷 Upload Photo
              </button>
              <button
                type="button"
                onClick={() => setPasswordModalOpen(true)}
                className="px-3.5 py-2.5 rounded-xl border border-[#28533D]/35 dark:border-[#6EE7B7]/35 bg-[#F2F6EE] dark:bg-[#223026] text-[#28533D] dark:text-[#6EE7B7] hover:bg-[#E4E9DD] dark:hover:bg-[#28382F] text-xs font-bold transition-colors text-center"
              >
                🔒 Reset Password
              </button>
              <Link
                href="/account"
                className="px-3.5 py-2.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] hover:border-[#24231F] dark:hover:border-[#FFFDF8] text-xs font-bold transition-colors text-center"
              >
                Account Settings
              </Link>
              <Link
                href="/certificates"
                className="px-3.5 py-2.5 rounded-xl bg-[#28533D] hover:bg-[#1F4230] text-white text-xs font-bold shadow-xs transition-colors text-center"
              >
                My Certificates →
              </Link>
            </div>
          </div>
        </section>

        {/* 2. REAL-TIME ACHIEVEMENT & MILESTONE BADGES */}
        <AchievementBadgesSection
          emailVerified={resolvedVerified}
          totalTracked={totalTracked}
          completedCount={completedCount}
          masteredCount={masteredCount}
          uniqueSolvedCount={uniqueSolvedCount}
          certificatesCount={certificates.length}
        />

        {/* 3. CORE METRICS KPI STRIP */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${cardSurface}`}>
            <span className="block text-[10px] font-mono tracking-widest text-[#69665F] dark:text-[#A09D95] uppercase font-bold">
              TOTAL TRACKED
            </span>
            <div className="text-2xl sm:text-3xl font-black font-mono text-[#24231F] dark:text-[#FFFDF8] mt-1">
              {totalTracked}
            </div>
            <p className="text-[11px] font-mono text-[#8E8B83] mt-1">Algorithm sessions</p>
          </div>

          <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${cardSurface}`}>
            <span className="block text-[10px] font-mono tracking-widest text-[#28533D] dark:text-[#6EE7B7] uppercase font-bold">
              COMPLETED
            </span>
            <div className="text-2xl sm:text-3xl font-black font-mono text-[#28533D] dark:text-[#6EE7B7] mt-1">
              {completedCount}
            </div>
            <p className="text-[11px] font-mono text-[#8E8B83] mt-1">
              {masteredCount} mastered runs
            </p>
          </div>

          <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${cardSurface}`}>
            <span className="block text-[10px] font-mono tracking-widest text-[#EF592A] uppercase font-bold">
              IN PROGRESS
            </span>
            <div className="text-2xl sm:text-3xl font-black font-mono text-[#EF592A] mt-1">
              {inProgressCount}
            </div>
            <p className="text-[11px] font-mono text-[#8E8B83] mt-1">Active study tracks</p>
          </div>

          <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${cardSurface}`}>
            <span className="block text-[10px] font-mono tracking-widest text-[#976E1A] dark:text-[#FCD34D] uppercase font-bold">
              ARENA ACCEPTED
            </span>
            <div className="text-2xl sm:text-3xl font-black font-mono text-[#24231F] dark:text-[#FFFDF8] mt-1">
              {uniqueSolvedCount}
            </div>
            <p className="text-[11px] font-mono text-[#8E8B83] mt-1">Verified coding solves</p>
          </div>
        </div>

        {/* 4. COMPETITION ARENA MILESTONE TRACKER (PRESERVING REAL-TIME SYNC) */}
        <section className={`p-5 sm:p-7 rounded-2xl border transition-all ${cardSurface}`}>
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div>
              <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#28533D] dark:text-[#A8C8AE]">
                Competition Arena · Verified Submission Progress
              </p>
              <h3 className="mt-1.5 text-lg font-black text-[#24231F] dark:text-[#FFFDF8]">
                Unique Accepted Challenges
              </h3>
              <p className="mt-1 max-w-xl text-xs leading-relaxed text-[#69665F] dark:text-[#A09D95]">
                Only unique challenges with an ACCEPTED server-verified submission count toward Bronze, Silver, and Gold milestones.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/competitions"
                className="rounded-xl bg-[#28533D] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1F4230] transition-colors"
              >
                Open Competition Arena →
              </Link>
              <button
                type="button"
                onClick={() => loadCompetitionProgress()}
                disabled={competitionRefreshing}
                aria-label="Refresh competition stats"
                className="rounded-xl border border-[#DED9CE] dark:border-[#383630] px-3 py-2.5 text-xs font-semibold text-[#28533D] dark:text-[#A9D1B9] hover:border-[#28533D] disabled:opacity-50"
              >
                {competitionRefreshing ? 'Syncing…' : '↻'}
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { tier: 'Bronze', target: 20, color: 'text-[#8C5028] dark:text-[#FDBA74]', bar: 'bg-[#28533D]' },
              { tier: 'Silver', target: 100, color: 'text-[#64748B] dark:text-[#CBD5E1]', bar: 'bg-[#28533D]' },
              { tier: 'Gold', target: 200, color: 'text-[#976E1A] dark:text-[#FCD34D]', bar: 'bg-[#EF592A]' },
            ].map((milestone) => {
              const current = uniqueSolvedCount;
              const percentage = Math.min(100, Math.round((current / milestone.target) * 100));
              const unlocked = current >= milestone.target;
              return (
                <div
                  key={milestone.tier}
                  className="rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-bold uppercase tracking-wider ${milestone.color}`}>
                      {milestone.tier}
                    </span>
                    <span
                      className={`text-[10px] font-mono font-bold ${
                        unlocked ? 'text-[#28533D] dark:text-[#6EE7B7]' : 'text-[#8E8B83]'
                      }`}
                    >
                      {unlocked ? 'MILESTONE REACHED' : `${milestone.target - current} TO GO`}
                    </span>
                  </div>
                  <div className="mt-2 text-2xl font-black font-mono text-[#24231F] dark:text-[#FFFDF8]">
                    {current}
                    <span className="ml-1 text-xs font-normal text-[#8E8B83]">/ {milestone.target}</span>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#E4E9DD] dark:bg-[#383630]">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${milestone.bar}`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-[#8E8B83]">
            <span>
              {competitionSyncAt
                ? `Competition progress synced · ${new Date(competitionSyncAt).toLocaleTimeString()}`
                : 'Waiting for competition progress sync'}
            </span>
            <span>Source: unique ACCEPTED submissions</span>
          </div>
          {competitionError && (
            <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              {competitionError} The last verified count is preserved and will be retried automatically.
            </p>
          )}
        </section>

        {/* 5. REAL-TIME CREDENTIALS, INTERNSHIPS, WEBINARS & LAUNCHPAD */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Certificates & Internships Snapshot */}
          <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardSurface}`}>
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#28533D] dark:text-[#6EE7B7]">
                  Verified Credentials & Internships
                </p>
                <h3 className="text-base font-black tracking-tight">Certificates & Applications</h3>
              </div>
              <Link href="/certificates" className="text-xs font-mono font-bold text-[#EF592A] hover:underline">
                Open Vault →
              </Link>
            </div>

            {certificates.length === 0 && applications.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE]/80 dark:border-[#383630] space-y-2">
                <p className="text-xs font-semibold">No issued certificates or internship applications yet.</p>
                <p className="text-[11px] text-[#69665F] dark:text-[#A09D95]">
                  Solve 20 challenges in the Competition Arena or apply to an AlgoMania Internship Track to unlock official verifiable credentials.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link href="/internships" className="px-3 py-1.5 rounded-lg bg-[#28533D] text-white text-[11px] font-bold">
                    Explore Internships
                  </Link>
                  <Link href="/competitions" className="px-3 py-1.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] text-[11px] font-bold">
                    Solve Challenges
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {certificates.slice(0, 3).map((cert) => (
                  <div
                    key={cert.certificateId || cert._id}
                    className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE]/80 dark:border-[#383630] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{cert.title}</p>
                      <p className="text-[10px] font-mono text-[#69665F] dark:text-[#A09D95]">
                        ID: {cert.certificateId}
                      </p>
                    </div>
                    <Link
                      href={`/certificates/verify/${cert.certificateId}`}
                      className="px-2.5 py-1 rounded-lg bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#A9D1B9] text-[10px] font-mono font-bold hover:opacity-90"
                    >
                      Verify Credential →
                    </Link>
                  </div>
                ))}

                {applications.slice(0, 2).map((app) => (
                  <div
                    key={app.applicationId || app._id}
                    className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE]/80 dark:border-[#383630] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{app.trackName || app.programTitle || 'Internship Application'}</p>
                      <p className="text-[10px] font-mono text-[#69665F] dark:text-[#A09D95]">
                        Status: {String(app.status || 'submitted').replace(/_/g, ' ').toUpperCase()}
                      </p>
                    </div>
                    <Link
                      href="/internships/my-applications"
                      className="px-2.5 py-1 rounded-lg border border-[#DED9CE] dark:border-[#383630] text-[10px] font-mono font-bold hover:border-[#24231F]"
                    >
                      Track →
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Enrolled Webinars & Interactive Lab Launchpad */}
          <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardSurface}`}>
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
                  Interactive Labs & Live Webinars
                </p>
                <h3 className="text-base font-black tracking-tight">Quick Lab Launchpad</h3>
              </div>
              <Link href="/my-webinars" className="text-xs font-mono font-bold text-[#28533D] dark:text-[#6EE7B7] hover:underline">
                My Webinars ({webinarPurchases.length}) →
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {QUICK_LAUNCH_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE]/80 dark:border-[#383630] hover:border-[#EF592A] transition-all flex flex-col justify-between gap-1.5"
                >
                  <span className="text-[10px] font-mono font-bold uppercase text-[#EF592A]">
                    {item.badge}
                  </span>
                  <span className="text-xs font-bold leading-snug text-[#24231F] dark:text-[#FFFDF8]">
                    {item.label} →
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </div>

        {/* 6. FILTERABLE ALGORITHM MASTERY RECORDS */}
        <div className={`p-5 sm:p-6 rounded-2xl border transition-all ${cardSurface}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="text-base sm:text-lg font-black tracking-tight text-[#24231F] dark:text-[#FFFDF8]">
                Algorithm Mastery Records
              </h3>
              <span className="text-xs font-mono text-[#69665F] dark:text-[#A09D95]">
                {allProgress.length} recorded sessions · Showing {filteredProgress.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: 'All' },
                { id: 'completed', label: 'Completed' },
                { id: 'in_progress', label: 'In Progress' },
                { id: 'mastered', label: 'Mastered' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-mono font-bold transition-colors ${
                    statusFilter === tab.id
                      ? 'bg-[#24231F] dark:bg-[#FFFDF8] text-[#FFFDF8] dark:text-[#24231F]'
                      : 'bg-[#FAF8F3] dark:bg-[#1C1B18] text-[#69665F] dark:text-[#A09D95] border border-[#DED9CE] dark:border-[#383630]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredProgress.length === 0 ? (
            <div className="text-center py-10 text-[#69665F] dark:text-[#A09D95] space-y-2.5">
              <p className="text-sm font-semibold">
                {allProgress.length === 0
                  ? 'No algorithm progress recorded yet.'
                  : 'No records match this status filter.'}
              </p>
              <p className="text-xs max-w-md mx-auto">
                Launch any visualizer, run an algorithm simulation, and click &ldquo;Save Cloud Progress&rdquo; to track your walkthroughs here.
              </p>
              <div className="pt-1">
                <Link
                  href="/sorting"
                  className="inline-flex items-center px-4 py-2 rounded-xl bg-[#EF592A] text-white text-xs font-bold hover:bg-[#D9481B] transition-colors"
                >
                  Open Sorting Visualizer →
                </Link>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[#DED9CE]/50 dark:divide-[#383630]/60">
              {filteredProgress.map((prog) => {
                const stepsDone = Number(prog.stepsCompleted) || 0;
                const stepsTotal = Number(prog.totalSteps) || 0;
                const ratioPct =
                  prog.completionStatus === 'completed' || prog.completionStatus === 'mastered'
                    ? 100
                    : stepsTotal > 0
                      ? Math.min(100, Math.round((stepsDone / stepsTotal) * 100))
                      : 0;
                const categoryHref = ALGO_CATEGORY_ROUTES[prog.algorithmType] || '/algorithms';

                return (
                  <div
                    key={prog._id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-bold text-sm text-[#24231F] dark:text-[#FFFDF8]">
                          {prog.algorithmName}
                        </h4>
                        <span
                          className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${getStatusBadge(
                            prog.completionStatus
                          )}`}
                        >
                          {prog.completionStatus?.replace('_', ' ')?.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-xs text-[#69665F] dark:text-[#A09D95] font-mono">
                        Category: {prog.algorithmType} · Steps: {stepsDone}/{stepsTotal} · Time:{' '}
                        {formatTime(prog.timeSpent || 0)}
                      </p>
                      <div className="h-1.5 w-full max-w-xs rounded-full overflow-hidden bg-[#ECEAE4] dark:bg-[#383630]">
                        <div
                          className="h-full rounded-full bg-[#28533D] dark:bg-[#6EE7B7] transition-all"
                          style={{ width: `${ratioPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="text-[11px] font-mono text-[#A09D95]">
                        {new Date(prog.updatedAt).toLocaleDateString()}
                      </span>
                      <Link
                        href={categoryHref}
                        className="px-3 py-1.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] hover:border-[#28533D] text-[11px] font-mono font-bold transition-colors"
                      >
                        Practice →
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modals */}
        <ProfileAvatarModal
          isOpen={avatarModalOpen}
          currentPhotoUrl={resolvedPhotoUrl}
          userName={resolvedDisplayName}
          onClose={() => setAvatarModalOpen(false)}
          onSaveAvatar={handleSaveAvatar}
          onRemoveAvatar={handleRemoveAvatar}
        />

        <PasswordResetModal
          isOpen={passwordModalOpen}
          userEmail={resolvedEmail}
          providerId={resolvedProviderId}
          onForgotPassword={forgotPassword}
          onClose={() => setPasswordModalOpen(false)}
        />
      </div>
    </ProtectedFeature>
  );
};

export default ProgressDashboard;
