import React, { useState, useEffect, useContext, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useAuth } from '../contexts/AuthContext';
import { DarkModeContext } from '../../context/ThemeContext';
import * as authService from '../../lib/authService';
import ProtectedFeature from './ProtectedFeature';
import ProfileAvatarModal from './dashboard/ProfileAvatarModal';
import PasswordResetModal from './dashboard/PasswordResetModal';
import AchievementBadgesSection from './dashboard/AchievementBadgesSection';
import styles from './dashboard/ProfileHeaderChips.module.css';

const DASHBOARD_CACHE_PREFIX = 'algomania_dash_cache_v1:';
const DASHBOARD_CACHE_MAX_AGE_MS = 10 * 60 * 1000;

const ALGO_CATEGORY_ROUTES = {
  sorting: '/sorting',
  'data-structures': '/data-structures',
  trees: '/trees',
  graphs: '/graphs',
};

const QUICK_LAUNCH_ITEMS = [
  { label: 'Sorting Studio', href: '/sorting', badge: '9 Algos' },
  { label: 'Kafka Lab', href: '/labs/kafka', badge: '10 Labs' },
  { label: 'Message Broker', href: '/labs/message-broker', badge: '12 Labs' },
  { label: 'Graph Visualizer', href: '/graphs', badge: 'BFS / Dijkstra' },
  { label: 'System Design Notes', href: '/system-design-notes', badge: 'Playbook' },
  { label: '9-Algo Workspace', href: '/app', badge: 'Pro Studio' },
];

function readDashboardCache(uid) {
  if (typeof window === 'undefined' || !uid) return null;
  try {
    const raw = window.sessionStorage.getItem(`${DASHBOARD_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.cachedAt && Date.now() - parsed.cachedAt > DASHBOARD_CACHE_MAX_AGE_MS) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeDashboardCache(uid, snapshot) {
  if (typeof window === 'undefined' || !uid || !snapshot) return;
  try {
    window.sessionStorage.setItem(
      `${DASHBOARD_CACHE_PREFIX}${uid}`,
      JSON.stringify({
        ...snapshot,
        cachedAt: Date.now(),
      })
    );
  } catch {
    // Ignore storage quota / private-browsing errors
  }
}

const ProgressDashboard = () => {
  const { progressService, isAuthenticated, user, getIdToken, forgotPassword } = useAuth();
  const { isDarkMode } = useContext(DarkModeContext);
  const uid = user?.uid || user?.firebaseUid || '';

  const [progressSummary, setProgressSummary] = useState(null);
  const [allProgress, setAllProgress] = useState([]);
  const [hasProgressLoaded, setHasProgressLoaded] = useState(false);
  const [isBackgroundSyncing, setIsBackgroundSyncing] = useState(false);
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

  const initialUidFetchedRef = useRef('');
  const progressServiceRef = useRef(progressService);
  useEffect(() => {
    progressServiceRef.current = progressService;
  }, [progressService]);

  const getFreshBearerToken = useCallback(async () => {
    if (typeof user?.getIdToken === 'function') {
      return user.getIdToken();
    }
    if (typeof getIdToken === 'function') {
      return getIdToken();
    }
    return null;
  }, [user, getIdToken]);

  // Instant 0ms cache hydration whenever authenticated user mounts / navigates back to /dashboard
  useEffect(() => {
    if (!uid) return;
    const cached = readDashboardCache(uid);
    if (!cached) return;

    if (cached.profileRecord) setProfileRecord(cached.profileRecord);
    if (cached.progressSummary) setProgressSummary(cached.progressSummary);
    if (Array.isArray(cached.allProgress)) {
      setAllProgress(cached.allProgress);
      setHasProgressLoaded(true);
    }
    if (cached.competitionStats) setCompetitionStats(cached.competitionStats);
    if (cached.competitionSyncAt) setCompetitionSyncAt(cached.competitionSyncAt);
    if (Array.isArray(cached.certificates)) setCertificates(cached.certificates);
    if (Array.isArray(cached.applications)) setApplications(cached.applications);
    if (Array.isArray(cached.webinarPurchases)) setWebinarPurchases(cached.webinarPurchases);
  }, [uid]);

  // Persist latest dashboard snapshot to UID-scoped sessionStorage cache
  useEffect(() => {
    if (!uid || !hasProgressLoaded) return;
    writeDashboardCache(uid, {
      profileRecord,
      progressSummary,
      allProgress,
      competitionStats,
      competitionSyncAt,
      certificates,
      applications,
      webinarPurchases,
    });
  }, [
    uid,
    hasProgressLoaded,
    profileRecord,
    progressSummary,
    allProgress,
    competitionStats,
    competitionSyncAt,
    certificates,
    applications,
    webinarPurchases,
  ]);

  const loadProgressData = useCallback(async ({ forceRefresh = false } = {}) => {
    const activeService = progressService || progressServiceRef.current;
    if (!activeService) return;
    try {
      setError('');
      setIsBackgroundSyncing(true);
      // ProgressService deduplicates unfiltered concurrent fetchProgress() calls so this triggers 1 HTTP request
      const [summary, progress] = await Promise.all([
        progressService ? progressService.getProgressSummary() : activeService.getProgressSummary(),
        activeService.fetchProgress(null, null, { forceRefresh }),
      ]);
      setProgressSummary(summary);
      setAllProgress(progress.progress || []);
      setHasProgressLoaded(true);
    } catch (err) {
      if (!hasProgressLoaded) {
        setError('Failed to load learning progress data.');
      }
      console.error('Error loading progress:', err);
    } finally {
      setIsBackgroundSyncing(false);
    }
  }, [hasProgressLoaded, progressService]);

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
      // Preserve Firebase fallback cleanly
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
        // Also seed competitionStats right away if not yet populated
        if (certData?.competitionProgress && typeof certData.competitionProgress.uniqueSolvedCount === 'number') {
          setCompetitionStats((prev) => prev || certData.competitionProgress);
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
      // Ecosystem cards remain resilient on partial unavailability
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

  // Trigger initial background hydration once per UID session (never blanks UI on token refresh!)
  useEffect(() => {
    if (!isAuthenticated || !user || !progressServiceRef.current) return undefined;
    if (initialUidFetchedRef.current === uid) return undefined;
    initialUidFetchedRef.current = uid;

    loadProgressData();
    loadUserProfile();
    loadEcosystemActivity();
    loadCompetitionProgress({ silent: true });
  }, [
    isAuthenticated,
    user,
    uid,
    progressService,
    loadProgressData,
    loadUserProfile,
    loadEcosystemActivity,
    loadCompetitionProgress,
  ]);

  // Background visibility polling for live competition submissions
  useEffect(() => {
    if (!isAuthenticated || !user) return undefined;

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
  }, [isAuthenticated, user, loadCompetitionProgress]);

  const handleManualSyncAll = () => {
    progressServiceRef.current?.invalidateCache?.();
    loadProgressData({ forceRefresh: true });
    loadUserProfile();
    loadEcosystemActivity();
    loadCompetitionProgress();
  };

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

  const initials =
    resolvedDisplayName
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
        // DB update succeeded; ignore transient Firebase profile sync error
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

  const cardSurface = isDarkMode
    ? 'bg-[#24231F] border-[#383630]'
    : 'bg-[#FFFDF8] border-[#DED9CE]';

  const uniqueSolvedCount = competitionStats?.uniqueSolvedCount || 0;
  const totalTracked = progressSummary?.totalAlgorithms || allProgress.length || 0;
  const completedCount = progressSummary?.completed || 0;
  const inProgressCount = progressSummary?.inProgress || 0;
  const masteredCount = progressSummary?.mastered || 0;
  const completedOrMastered = completedCount + masteredCount;
  const overallCompletionPct =
    totalTracked > 0 ? Math.min(100, Math.round((completedOrMastered / totalTracked) * 100)) : 0;

  return (
    <ProtectedFeature>
      <div className="space-y-6 sm:space-y-7">
        {/* Live Background Sync Strip + Instant Error Recovery */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] text-[#69665F] dark:text-[#A09D95]">
            <span
              className={`w-2 h-2 rounded-full ${
                isBackgroundSyncing || competitionRefreshing
                  ? 'bg-[#EF592A] animate-pulse'
                  : 'bg-[#28533D] dark:bg-[#6EE7B7]'
              }`}
              aria-hidden="true"
            />
            <span>
              {isBackgroundSyncing || competitionRefreshing
                ? 'Refreshing workspace telemetry…'
                : competitionSyncAt
                  ? `Workspace synced · ${new Date(competitionSyncAt).toLocaleTimeString()}`
                  : 'Workspace ready'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleManualSyncAll}
            disabled={isBackgroundSyncing}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] hover:border-[#28533D] text-[#24231F] dark:text-[#FFFDF8] font-bold transition-colors disabled:opacity-50"
          >
            <span>↻</span>
            <span>Refresh Sync</span>
          </button>
        </div>

        {error && !hasProgressLoaded && (
          <div className="p-4 rounded-2xl border font-mono text-xs bg-[#FDEDEA] dark:bg-[#3D251D] text-[#C93B14] dark:text-[#FFBDA8] border-[#EF592A]/30 flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => loadProgressData({ forceRefresh: true })}
              className="px-4 py-1.5 rounded-xl bg-[#EF592A] text-white font-bold hover:bg-[#D9481B] transition-colors"
            >
              Retry Sync
            </button>
          </div>
        )}

        {/* 1. PROFILE IDENTITY & QUICK SECURITY HERO CARD */}
        <section className={`relative overflow-hidden p-5 sm:p-7 rounded-2xl border shadow-2xs transition-all ${cardSurface}`}>
          <div aria-hidden="true" className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#28533D] via-[#457E5F] to-[#EF592A]" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full bg-gradient-to-br from-[#28533D]/10 to-[#EF592A]/10 blur-2xl"
          />

          {profileBanner.text && (
            <div
              role="status"
              className={`relative mb-5 px-3.5 py-2.5 rounded-xl text-xs font-mono font-semibold flex items-center justify-between gap-2 border ${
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

          <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            {/* Avatar + Name + Email */}
            <div className="flex flex-col xs:flex-row xs:items-center gap-4 sm:gap-6 min-w-0 flex-1">
              {/* Interactive Round Profile Picture */}
              <div className="relative self-start xs:self-center shrink-0">
                <button
                  type="button"
                  onClick={() => setAvatarModalOpen(true)}
                  aria-label="Upload or crop profile photo"
                  className="group relative w-20 h-20 xs:w-24 xs:h-24 sm:w-[104px] sm:h-[104px] rounded-full p-1 bg-gradient-to-tr from-[#28533D] via-[#407B5B] to-[#EF592A] shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
                >
                  <div className="w-full h-full rounded-full overflow-hidden bg-[#FAF8F3] dark:bg-[#1A1916] flex items-center justify-center relative">
                    {resolvedPhotoUrl ? (
                      <img
                        src={resolvedPhotoUrl}
                        alt={resolvedDisplayName}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
                      />
                    ) : (
                      <span className="text-xl sm:text-3xl font-black tracking-tight text-[#28533D] dark:text-[#A9D1B9]">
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
                  className="absolute -bottom-0.5 -right-0.5 w-8 h-8 rounded-full bg-[#EF592A] hover:bg-[#D9481B] text-white border-2 border-[#FFFDF8] dark:border-[#24231F] flex items-center justify-center shadow-md transition-transform hover:scale-105 motion-reduce:transform-none"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <circle cx="12" cy="13" r="3" />
                  </svg>
                </button>
              </div>

              {/* Identity Details */}
              <div className="min-w-0 flex-1 space-y-2">
                {isEditingName ? (
                  <form onSubmit={handleSaveDisplayName} className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      maxLength={60}
                      placeholder="Your full name"
                      className="min-w-0 flex-1 sm:flex-none sm:w-56 px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-sm font-bold outline-none focus:border-[#28533D]"
                      autoFocus
                    />
                    <button
                      type="submit"
                      disabled={savingName}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#28533D] text-white text-xs font-bold hover:bg-[#1F4230] disabled:opacity-50"
                    >
                      {savingName ? 'Saving…' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingName(false)}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] text-xs font-semibold"
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-xl sm:text-2xl lg:text-[26px] font-black tracking-tight text-[#24231F] dark:text-[#FFFDF8] truncate max-w-full">
                      {resolvedDisplayName}
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setNameDraft(resolvedDisplayName);
                        setIsEditingName(true);
                      }}
                      className={styles['pf-edit-btn']}
                    >
                      <svg
                        className={styles['pf-edit-icon']}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M12 20h9" />
                        <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
                      </svg>
                      <span>Edit Name</span>
                    </button>
                  </div>
                )}

                <div className={`${styles['pf-email-row']} text-xs font-mono`}>
                  <span className={`${styles['pf-email-main']} text-[#24231F] dark:text-[#E5E0D4] font-semibold`}>
                    <svg className="w-3.5 h-3.5 text-[#EF592A] shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                    <span className={styles['pf-email-text']} title={resolvedEmail || undefined}>
                      {resolvedEmail || 'No email synced'}
                    </span>
                  </span>
                  {resolvedVerified && (
                    <span
                      className={styles['pf-verified-tick']}
                      title="Verified email"
                      aria-label="Verified email"
                    >
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M5 13l4 4L19 7" />
                      </svg>
                    </span>
                  )}
                </div>

                <div className={styles['pf-chips-row']}>
                  {resolvedUsername && (
                    <span className={`${styles['pf-chip']} ${styles['pf-chip-username']}`}>
                      <span className={styles['pf-badge-orange']} aria-hidden="true">
                        @
                      </span>
                      <span className={styles['pf-chip-text']}>
                        {resolvedUsername}
                      </span>
                    </span>
                  )}
                  {resolvedMemberSince && (
                    <span className={`${styles['pf-chip']} ${styles['pf-chip-joined']}`}>
                      <span className={styles['pf-badge-green']} aria-hidden="true">
                        <svg
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                          <line x1="16" y1="2" x2="16" y2="6" />
                          <line x1="8" y1="2" x2="8" y2="6" />
                          <line x1="3" y1="10" x2="21" y2="10" />
                        </svg>
                      </span>
                      <span className={styles['pf-joined-meta']}>
                        <span className={styles['pf-joined-label']}>JOINED</span>
                        <span className={styles['pf-joined-date']}>
                          {new Date(resolvedMemberSince).toLocaleDateString()}
                        </span>
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Right Quick Security & Navigation Actions */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5 w-full lg:w-[344px] shrink-0">
              <button
                type="button"
                onClick={() => setAvatarModalOpen(true)}
                className="min-h-[42px] px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] hover:border-[#EF592A] text-xs font-bold transition-all active:scale-[0.98] motion-reduce:transform-none flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <span>📷</span>
                <span>Upload Photo</span>
              </button>
              <button
                type="button"
                onClick={() => setPasswordModalOpen(true)}
                className="min-h-[42px] px-3 py-2 rounded-xl border border-[#28533D]/35 dark:border-[#6EE7B7]/35 bg-[#F2F6EE] dark:bg-[#223026] text-[#28533D] dark:text-[#6EE7B7] hover:bg-[#E4E9DD] dark:hover:bg-[#28382F] text-xs font-bold transition-all active:scale-[0.98] motion-reduce:transform-none flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <span>🔒</span>
                <span>Reset Password</span>
              </button>
              <Link
                href="/account"
                className="min-h-[42px] px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] hover:border-[#24231F] dark:hover:border-[#FFFDF8] text-xs font-bold transition-all active:scale-[0.98] motion-reduce:transform-none flex items-center justify-center whitespace-nowrap"
              >
                Account Settings
              </Link>
              <Link
                href="/certificates"
                className="min-h-[42px] px-3 py-2 rounded-xl bg-[#28533D] hover:bg-[#1F4230] text-white text-xs font-bold shadow-xs transition-all active:scale-[0.98] motion-reduce:transform-none flex items-center justify-center whitespace-nowrap"
              >
                My Certificates →
              </Link>
            </div>
          </div>

          {/* Overall Walkthrough Completion Meter */}
          <div className="relative mt-5 pt-4 border-t border-[#DED9CE]/60 dark:border-[#383630]/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4">
            <div className="flex items-center justify-between sm:justify-start gap-3 text-xs font-mono">
              <span className="text-[#69665F] dark:text-[#A09D95]">Study Completion Ratio</span>
              <span className="font-black tabular-nums text-[#28533D] dark:text-[#6EE7B7]">
                {hasProgressLoaded ? `${overallCompletionPct}% (${completedOrMastered}/${totalTracked})` : 'Syncing…'}
              </span>
            </div>
            <div className="flex-1 max-w-md h-2 rounded-full overflow-hidden bg-[#ECEAE4] dark:bg-[#383630]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#28533D] to-[#EF592A] transition-all duration-500"
                style={{ width: `${hasProgressLoaded ? overallCompletionPct : 12}%` }}
              />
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
          <div className={`p-4 sm:p-5 rounded-2xl border flex flex-col justify-between gap-2 transition-all hover:shadow-sm ${cardSurface}`}>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono tracking-widest text-[#69665F] dark:text-[#A09D95] uppercase font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-[#69665F] dark:bg-[#A09D95]" aria-hidden="true" />
              TOTAL TRACKED
            </span>
            <div className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-[#24231F] dark:text-[#FFFDF8]">
              {hasProgressLoaded ? totalTracked : '—'}
            </div>
            <p className="text-[11px] font-mono text-[#8E8B83]">Algorithm sessions</p>
          </div>

          <div className={`p-4 sm:p-5 rounded-2xl border flex flex-col justify-between gap-2 transition-all hover:shadow-sm ${cardSurface}`}>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono tracking-widest text-[#28533D] dark:text-[#6EE7B7] uppercase font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-[#28533D] dark:bg-[#6EE7B7]" aria-hidden="true" />
              COMPLETED
            </span>
            <div className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-[#28533D] dark:text-[#6EE7B7]">
              {hasProgressLoaded ? completedCount : '—'}
            </div>
            <p className="text-[11px] font-mono text-[#8E8B83]">
              {hasProgressLoaded ? `${masteredCount} mastered runs` : 'Loading breakdown'}
            </p>
          </div>

          <div className={`p-4 sm:p-5 rounded-2xl border flex flex-col justify-between gap-2 transition-all hover:shadow-sm ${cardSurface}`}>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono tracking-widest text-[#EF592A] uppercase font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-[#EF592A]" aria-hidden="true" />
              IN PROGRESS
            </span>
            <div className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-[#EF592A]">
              {hasProgressLoaded ? inProgressCount : '—'}
            </div>
            <p className="text-[11px] font-mono text-[#8E8B83]">Active study tracks</p>
          </div>

          <div className={`p-4 sm:p-5 rounded-2xl border flex flex-col justify-between gap-2 transition-all hover:shadow-sm ${cardSurface}`}>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono tracking-widest text-[#976E1A] dark:text-[#FCD34D] uppercase font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" aria-hidden="true" />
              ARENA ACCEPTED
            </span>
            <div className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-[#24231F] dark:text-[#FFFDF8]">
              {competitionStats !== null ? uniqueSolvedCount : '—'}
            </div>
            <p className="text-[11px] font-mono text-[#8E8B83]">Verified coding solves</p>
          </div>
        </div>

        {/* 4. COMPETITION ARENA MILESTONE TRACKER (PRESERVING REAL-TIME SYNC) */}
        <section className={`p-4 sm:p-6 lg:p-7 rounded-2xl border shadow-2xs transition-all ${cardSurface}`}>
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="space-y-1">
              <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#28533D] dark:text-[#A8C8AE]">
                Competition Arena · Verified Submission Progress
              </p>
              <h3 className="text-base sm:text-lg font-black text-[#24231F] dark:text-[#FFFDF8]">
                Unique Accepted Challenges
              </h3>
              <p className="max-w-xl text-xs leading-relaxed text-[#69665F] dark:text-[#A09D95]">
                Only unique challenges with an ACCEPTED server-verified submission count toward Bronze, Silver, and Gold milestones.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/competitions"
                className="min-h-[40px] inline-flex items-center rounded-xl bg-[#28533D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1F4230] transition-colors"
              >
                Open Competition Arena →
              </Link>
              <button
                type="button"
                onClick={() => loadCompetitionProgress()}
                disabled={competitionRefreshing}
                aria-label="Refresh competition stats"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-[#DED9CE] dark:border-[#383630] px-3 py-2 text-xs font-semibold text-[#28533D] dark:text-[#A9D1B9] hover:border-[#28533D] disabled:opacity-50"
              >
                {competitionRefreshing ? 'Syncing…' : '↻'}
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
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
                  className="rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] p-4 flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-bold uppercase tracking-wider ${milestone.color}`}>
                      {milestone.tier}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold whitespace-nowrap ${
                        unlocked
                          ? 'bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#6EE7B7]'
                          : 'bg-[#ECEAE4] dark:bg-[#2A2823] text-[#8E8B83]'
                      }`}
                    >
                      {unlocked ? 'MILESTONE REACHED' : `${Math.max(0, milestone.target - current)} TO GO`}
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-baseline justify-between gap-2">
                    <div className="text-2xl font-black font-mono tabular-nums text-[#24231F] dark:text-[#FFFDF8]">
                      {current}
                      <span className="ml-1 text-xs font-normal text-[#8E8B83]">/ {milestone.target}</span>
                    </div>
                    <span className="text-[10px] font-mono font-bold tabular-nums text-[#8E8B83]">
                      {percentage}%
                    </span>
                  </div>
                  <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#E4E9DD] dark:bg-[#383630]">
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
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6 items-stretch">
          {/* Certificates & Internships Snapshot */}
          <section className={`p-4 sm:p-6 rounded-2xl border shadow-2xs flex flex-col justify-between gap-4 ${cardSurface}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#28533D] dark:text-[#6EE7B7]">
                  Verified Credentials &amp; Internships
                </p>
                <h3 className="text-base font-black tracking-tight truncate">Certificates &amp; Applications</h3>
              </div>
              <Link href="/certificates" className="shrink-0 px-2.5 py-1 rounded-lg bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] text-xs font-mono font-bold text-[#EF592A] hover:border-[#EF592A] transition-colors">
                Open Vault →
              </Link>
            </div>

            {certificates.length === 0 && applications.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE]/80 dark:border-[#383630] space-y-2.5 flex-1 flex flex-col justify-center">
                <p className="text-xs font-semibold">No issued certificates or internship applications yet.</p>
                <p className="text-[11px] text-[#69665F] dark:text-[#A09D95] leading-relaxed">
                  Solve 20 challenges in the Competition Arena or apply to an AlgoMania Internship Track to unlock official verifiable credentials.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link href="/internships" className="px-3 py-1.5 rounded-lg bg-[#28533D] text-white text-[11px] font-bold hover:bg-[#1F4230] transition-colors">
                    Explore Internships
                  </Link>
                  <Link href="/competitions" className="px-3 py-1.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] text-[11px] font-bold hover:border-[#24231F] transition-colors">
                    Solve Challenges
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 flex-1">
                {certificates.slice(0, 3).map((cert) => (
                  <div
                    key={cert.certificateId || cert._id}
                    className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE]/80 dark:border-[#383630] flex flex-col xs:flex-row xs:items-center justify-between gap-2.5 min-w-0"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold truncate">{cert.title}</p>
                      <p className="text-[10px] font-mono text-[#69665F] dark:text-[#A09D95] truncate">
                        ID: {cert.certificateId}
                      </p>
                    </div>
                    <Link
                      href={`/certificates/verify/${cert.certificateId}`}
                      className="shrink-0 self-start xs:self-center px-3 py-1.5 rounded-lg bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#A9D1B9] text-[10px] font-mono font-bold hover:opacity-90 whitespace-nowrap"
                    >
                      Verify Credential →
                    </Link>
                  </div>
                ))}

                {applications.slice(0, 2).map((app) => (
                  <div
                    key={app.applicationId || app._id}
                    className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE]/80 dark:border-[#383630] flex flex-col xs:flex-row xs:items-center justify-between gap-2.5 min-w-0"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold truncate">{app.trackName || app.programTitle || 'Internship Application'}</p>
                      <p className="text-[10px] font-mono text-[#69665F] dark:text-[#A09D95] truncate">
                        Status: {String(app.status || 'submitted').replace(/_/g, ' ').toUpperCase()}
                      </p>
                    </div>
                    <Link
                      href="/internships/my-applications"
                      className="shrink-0 self-start xs:self-center px-3 py-1.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] text-[10px] font-mono font-bold hover:border-[#24231F] dark:hover:border-[#FFFDF8] whitespace-nowrap"
                    >
                      Track →
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Enrolled Webinars & Interactive Lab Launchpad */}
          <section className={`p-4 sm:p-6 rounded-2xl border shadow-2xs flex flex-col justify-between gap-4 ${cardSurface}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
                  Interactive Labs &amp; Live Webinars
                </p>
                <h3 className="text-base font-black tracking-tight truncate">Quick Lab Launchpad</h3>
              </div>
              <Link href="/my-webinars" className="shrink-0 px-2.5 py-1 rounded-lg bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] text-xs font-mono font-bold text-[#28533D] dark:text-[#6EE7B7] hover:border-[#28533D] transition-colors whitespace-nowrap">
                My Webinars ({webinarPurchases.length}) →
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 flex-1">
              {QUICK_LAUNCH_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="min-h-[74px] p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE]/80 dark:border-[#383630] hover:border-[#EF592A] hover:shadow-xs hover:-translate-y-0.5 motion-reduce:transform-none transition-all flex flex-col justify-between gap-1.5"
                >
                  <span className="text-[10px] font-mono font-bold uppercase text-[#EF592A] truncate">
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
        <div className={`p-4 sm:p-6 rounded-2xl border shadow-2xs transition-all ${cardSurface}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base sm:text-lg font-black tracking-tight text-[#24231F] dark:text-[#FFFDF8]">
                Algorithm Mastery Records
              </h3>
              <span className="text-xs font-mono text-[#69665F] dark:text-[#A09D95]">
                {hasProgressLoaded
                  ? `${allProgress.length} recorded sessions · Showing ${filteredProgress.length}`
                  : 'Loading recorded algorithm sessions…'}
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
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] font-mono font-bold transition-colors ${
                    statusFilter === tab.id
                      ? 'bg-[#24231F] dark:bg-[#FFFDF8] text-[#FFFDF8] dark:text-[#24231F] shadow-2xs'
                      : 'bg-[#FAF8F3] dark:bg-[#1C1B18] text-[#69665F] dark:text-[#A09D95] border border-[#DED9CE] dark:border-[#383630] hover:border-[#24231F]/40'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {!hasProgressLoaded ? (
            <div className="space-y-3 py-2" aria-busy="true" aria-label="Loading algorithm records">
              {[0, 1, 2].map((row) => (
                <div
                  key={row}
                  className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE]/60 dark:border-[#383630] animate-pulse flex items-center justify-between gap-4"
                >
                  <div className="space-y-2 flex-1">
                    <div className="h-3.5 w-40 rounded bg-[#DED9CE] dark:bg-[#383630]" />
                    <div className="h-2.5 w-60 rounded bg-[#ECEAE4] dark:bg-[#2A2823]" />
                  </div>
                  <div className="h-7 w-20 rounded-lg bg-[#ECEAE4] dark:bg-[#2A2823]" />
                </div>
              ))}
            </div>
          ) : filteredProgress.length === 0 ? (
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
                    className="py-4 px-2.5 -mx-2.5 rounded-xl hover:bg-[#FAF8F3]/85 dark:hover:bg-[#1C1B18]/65 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-bold text-sm text-[#24231F] dark:text-[#FFFDF8]">
                          {prog.algorithmName}
                        </h4>
                        <span
                          className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md ${getStatusBadge(
                            prog.completionStatus
                          )}`}
                        >
                          {prog.completionStatus?.replace('_', ' ')?.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-xs text-[#69665F] dark:text-[#A09D95] font-mono tabular-nums">
                        Category: {prog.algorithmType} · Steps: {stepsDone}/{stepsTotal} · Time:{' '}
                        {formatTime(prog.timeSpent || 0)}
                      </p>
                      <div className="flex items-center gap-2.5 max-w-xs">
                        <div className="flex-1 h-1.5 rounded-full overflow-hidden bg-[#ECEAE4] dark:bg-[#383630]">
                          <div
                            className="h-full rounded-full bg-[#28533D] dark:bg-[#6EE7B7] transition-all"
                            style={{ width: `${ratioPct}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono font-bold tabular-nums text-[#8E8B83]">
                          {ratioPct}%
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="text-[11px] font-mono tabular-nums text-[#A09D95]">
                        {new Date(prog.updatedAt).toLocaleDateString()}
                      </span>
                      <Link
                        href={categoryHref}
                        className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] hover:border-[#28533D] text-[11px] font-mono font-bold transition-colors"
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
