import React, { useCallback, useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import Navbar from '../src/components/Navbar';
import Footer from '../src/components/Footer';
import CertificatePreviewModal from '../src/components/certificates/CertificatePreviewModal';
import { useAuth } from '../src/contexts/AuthContext';
import { APP_UNAVAILABLE_NOTICE, useHidePurchasesInApp } from '../lib/platform/appShell';

function formatSchedule(iso) {
  if (!iso) return 'Schedule to be announced';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Schedule to be announced';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  });
}

export default function MyWebinarsPage() {
  const { user, isAuthenticated, loading: authLoading, getIdToken } = useAuth();
  const hidePurchasesInApp = useHidePurchasesInApp();
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [joiningSlug, setJoiningSlug] = useState('');
  const [activeCert, setActiveCert] = useState(null);

  const getToken = useCallback(async () => {
    if (!user) return null;
    if (typeof user.getIdToken === 'function') return user.getIdToken();
    return getIdToken?.() || null;
  }, [user, getIdToken]);

  const loadWebinars = useCallback(async () => {
    if (!isAuthenticated || !user) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const token = await getToken();
      const res = await fetch('/api/webinars/my-webinars', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPurchases(data.purchases || []);
      } else {
        setErrorMsg(data.message || 'Unable to load your webinars.');
      }
    } catch {
      setErrorMsg('Failed to load your webinars.');
    } finally {
      setLoading(false);
    }
  }, [getToken, isAuthenticated, user]);

  useEffect(() => {
    if (isAuthenticated) {
      loadWebinars();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, isAuthenticated, loadWebinars]);

  const handleJoinWebinar = async (slug) => {
    setJoiningSlug(slug);
    setErrorMsg('');
    try {
      const token = await getToken();
      const res = await fetch(`/api/webinars/${encodeURIComponent(slug)}/meeting-link`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok && data.eligible && data.meetingUrl) {
        window.open(data.meetingUrl, '_blank', 'noopener,noreferrer');
      } else {
        setErrorMsg(data.message || 'Your meeting link will be available before the live session.');
      }
    } catch {
      setErrorMsg('Unable to check live meeting link right now.');
    } finally {
      setJoiningSlug('');
    }
  };

  const handleOpenCertPreview = async (purchase) => {
    try {
      const token = await getToken();
      const res = await fetch(`/api/webinars/${encodeURIComponent(purchase.webinarSlug)}/access`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok && data.certificate) {
        setActiveCert(data.certificate);
      } else {
        setErrorMsg('Certificate record is loading. Please try again.');
      }
    } catch {
      setErrorMsg('Unable to load certificate preview.');
    }
  };

  const handleDownloadCert = async (cert) => {
    const token = await getToken();
    const res = await fetch(`/api/certificates/download/${encodeURIComponent(cert.certificateId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error('Unable to download PDF.');
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AlgoMania_${cert.certificateId}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F3EB] dark:bg-[#181714] text-[#24231F] dark:text-[#EAE7DF] transition-colors duration-200">
      <Head>
        <title>My Webinars — AlgoMania Automation Academy</title>
        <meta name="robots" content="noindex" />
      </Head>

      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#DED9CE] dark:border-[#32302B] pb-6">
          <div>
            <p className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#F15A29]">
              Student Dashboard
            </p>
            <h1 className="mt-1 text-2xl sm:text-4xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
              My Live Webinars
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#57544D] dark:text-[#B8B3A8]">
              Lifetime purchase entitlements, private meeting room access, attendance status, and official certificates.
            </p>
          </div>
          <Link
            href="/webinars"
            className="px-4 py-2.5 rounded-xl bg-[#0B3018] hover:bg-[#144D28] text-white text-xs font-bold shrink-0 w-fit"
          >
            Browse Webinars →
          </Link>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
            {errorMsg}
          </div>
        )}

        {!authLoading && !isAuthenticated ? (
          <div className="rounded-3xl bg-[#FFFDF8] dark:bg-[#22201C] border border-[#DED9CE] dark:border-[#383630] p-8 text-center space-y-4">
            <h2 className="text-xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
              Sign in to view your unlocked webinars
            </h2>
            <p className="text-xs sm:text-sm text-[#57544D] dark:text-[#B8B3A8]">
              Please sign in to enroll in this webinar and access your purchased sessions.
            </p>
            <Link
              href="/login?returnUrl=%2Fmy-webinars"
              className="inline-flex px-5 py-2.5 rounded-xl bg-[#F15A29] hover:bg-[#d94d20] text-white text-xs font-bold transition-colors"
            >
              Sign In to Continue
            </Link>
          </div>
        ) : loading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-44 rounded-2xl bg-white/70 dark:bg-[#22201C]/70 border border-[#DED9CE] dark:border-[#383630] animate-pulse motion-reduce:animate-none"
              />
            ))}
          </div>
        ) : purchases.length === 0 ? (
          <div className="rounded-3xl bg-[#FFFDF8] dark:bg-[#22201C] border border-[#DED9CE] dark:border-[#383630] p-8 sm:p-12 text-center space-y-4">
            <h2 className="text-xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
              No webinars unlocked yet
            </h2>
            <p className="text-xs sm:text-sm text-[#57544D] dark:text-[#B8B3A8] max-w-md mx-auto">
              {hidePurchasesInApp
                ? APP_UNAVAILABLE_NOTICE
                : 'Explore AlgoMania Automation Academy live sessions starting at ₹39 to enroll and start building practical workflows.'}
            </p>
            {!hidePurchasesInApp && (
              <Link
                href="/webinars"
                className="inline-flex px-5 py-2.5 rounded-xl bg-[#F15A29] text-white text-xs font-bold"
              >
                Explore Webinars →
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {purchases.map((item) => {
              const webinar = item.webinar || {};
              const eligibleToJoin = item.meetingAvailability?.eligible;
              const isRevoked = item.paymentStatus === 'refunded' || item.accessStatus === 'revoked';

              return (
                <article
                  key={item.purchaseId}
                  className="rounded-3xl bg-[#FFFDF8] dark:bg-[#22201C] border border-[#DED9CE] dark:border-[#383630] overflow-hidden shadow-xs grid grid-cols-1 md:grid-cols-12"
                >
                  <div className="md:col-span-4 bg-[#141310] aspect-[4/3] md:aspect-auto">
                    <img
                      src={
                        !webinar.thumbnail || webinar.thumbnail === '/images/automation-academy-banner.png'
                          ? '/images/automation-academy-visual.jpg'
                          : webinar.thumbnail
                      }
                      alt={item.webinarTitle}
                      className="w-full h-full object-cover object-center"
                    />
                  </div>

                  <div className="md:col-span-8 p-5 sm:p-6 space-y-4 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono font-bold uppercase">
                        <span
                          className={`px-2.5 py-0.5 rounded-full ${
                            isRevoked
                              ? 'bg-red-100 text-red-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          Payment: {item.paymentStatus}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#F7F3EB] dark:bg-[#191815] border border-[#DED9CE] dark:border-[#383630]">
                          Access: {item.accessStatus}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#F7F3EB] dark:bg-[#191815] border border-[#DED9CE] dark:border-[#383630]">
                          Attendance: {item.attendanceStatus}
                        </span>
                      </div>

                      <h2 className="text-lg sm:text-xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
                        {item.webinarTitle}
                      </h2>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-[#57544D] dark:text-[#B8B3A8] font-mono">
                        <div>Session: {formatSchedule(webinar.scheduledAt)}</div>
                        <div>Duration: {webinar.duration || 'TBA'}</div>
                        <div>Platform: {webinar.platformLabel || 'Live Session'}</div>
                      </div>

                      {webinar.status === 'cancelled' && (
                        <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/30 p-2.5 rounded-xl">
                          Cancelled: {webinar.cancellationReason || 'This webinar has been cancelled.'}
                        </p>
                      )}
                      {webinar.scheduleNote && webinar.status !== 'cancelled' && (
                        <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 p-2.5 rounded-xl">
                          Note: {webinar.scheduleNote}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#EDE7DA] dark:border-[#32302B] flex flex-wrap items-center justify-between gap-3">
                      {eligibleToJoin ? (
                        <button
                          type="button"
                          onClick={() => handleJoinWebinar(item.webinarSlug)}
                          disabled={joiningSlug === item.webinarSlug}
                          className="px-4 py-2 rounded-xl bg-[#F15A29] hover:bg-[#d94d20] text-white text-xs font-bold cursor-pointer"
                        >
                          {joiningSlug === item.webinarSlug ? 'Opening Room...' : 'Join Webinar ↗'}
                        </button>
                      ) : (
                        <p className="text-xs font-mono text-[#57544D] dark:text-[#B8B3A8]">
                          {item.meetingAvailability?.message ||
                            'Your meeting link will be available before the live session.'}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        {item.certificateId && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenCertPreview(item)}
                              className="px-3.5 py-2 rounded-xl bg-[#0B3018] text-white text-xs font-bold cursor-pointer"
                            >
                              Certificate ({item.certificateId})
                            </button>
                            <Link
                              href={`/certificates/verify/${item.certificateId}`}
                              className="px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] text-xs font-mono font-bold"
                            >
                              Verify
                            </Link>
                          </>
                        )}
                        <Link
                          href={`/webinars/${item.webinarSlug}`}
                          className="px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] text-xs font-semibold"
                        >
                          Details
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <Footer />

      {activeCert && (
        <CertificatePreviewModal
          certificate={activeCert}
          isOpen={Boolean(activeCert)}
          onClose={() => setActiveCert(null)}
          onDownload={handleDownloadCert}
          mode={activeCert.status === 'REVOKED' ? 'REVOKED' : 'ISSUED'}
        />
      )}
    </div>
  );
}
