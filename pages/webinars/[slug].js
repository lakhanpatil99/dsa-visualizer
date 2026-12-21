import React, { useCallback, useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import Navbar from '../../src/components/Navbar';
import Footer from '../../src/components/Footer';
import WebinarCheckoutButton from '../../src/components/webinars/WebinarCheckoutButton';
import WebinarCertificateSection from '../../src/components/webinars/WebinarCertificateSection';
import { useAuth } from '../../src/contexts/AuthContext';
import { useHidePurchasesInApp } from '../../lib/platform/appShell';

function formatDateTime(iso) {
  if (!iso) return 'Schedule to be announced';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Schedule to be announced';
  return d.toLocaleString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  });
}

export default function WebinarDetailPage({ initialWebinar, notFoundReason }) {
  const { user, isAuthenticated, getIdToken } = useAuth();
  const hidePurchasesInApp = useHidePurchasesInApp();
  const [webinar, setWebinar] = useState(initialWebinar);
  const [purchase, setPurchase] = useState(null);
  const [certificate, setCertificate] = useState(null);
  const [meetingInfo, setMeetingInfo] = useState(null);

  const loadStudentAccess = useCallback(async () => {
    if (!isAuthenticated || !user || !initialWebinar?.slug) return;
    try {
      const token =
        typeof user.getIdToken === 'function' ? await user.getIdToken() : await getIdToken?.();
      if (!token) return;

      const accessRes = await fetch(`/api/webinars/${encodeURIComponent(initialWebinar.slug)}/access`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const accessData = await accessRes.json();
      if (accessRes.ok && accessData.success) {
        if (accessData.webinar) setWebinar(accessData.webinar);
        setPurchase(accessData.purchase || null);
        setCertificate(accessData.certificate || null);

        if (accessData.purchase?.paymentStatus === 'paid' && accessData.purchase?.accessStatus === 'active') {
          const linkRes = await fetch(`/api/webinars/${encodeURIComponent(initialWebinar.slug)}/meeting-link`, {
            headers: { Authorization: `Bearer ${token}` },
            cache: 'no-store',
          });
          const linkData = await linkRes.json();
          setMeetingInfo(linkData);
        }
      }
    } catch {
      // Non-fatal hydration
    }
  }, [getIdToken, initialWebinar?.slug, isAuthenticated, user]);

  useEffect(() => {
    loadStudentAccess();
  }, [loadStudentAccess]);

  if (!webinar) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F7F3EB] dark:bg-[#181714] text-[#24231F] dark:text-[#EAE7DF]">
        <Head>
          <title>Webinar Not Available — AlgoMania Automation Academy</title>
        </Head>
        <Navbar />
        <main className="flex-1 max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
          <h1 className="text-3xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
            Webinar Not Found
          </h1>
          <p className="text-sm text-[#57544D] dark:text-[#B8B3A8]">
            {notFoundReason || 'This webinar is either unpublished or no longer listed.'}
          </p>
          <Link
            href="/webinars"
            className="inline-flex items-center px-5 py-2.5 rounded-xl bg-[#0B3018] text-white text-xs font-bold"
          >
            ← Back to Automation Academy
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const isPaid = purchase?.paymentStatus === 'paid' && purchase?.accessStatus === 'active';
  const scrollToCheckout = () => {
    const el = document.getElementById('webinar-checkout-card');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const resolvedThumb =
    !webinar.thumbnail || webinar.thumbnail === '/images/automation-academy-banner.png'
      ? '/images/automation-academy-visual.jpg'
      : webinar.thumbnail;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F3EB] dark:bg-[#181714] text-[#24231F] dark:text-[#EAE7DF] transition-colors duration-200">
      <Head>
        <title>{webinar.title} — AlgoMania Automation Academy</title>
        <meta name="description" content={webinar.description} />
        <link rel="preload" as="image" href={resolvedThumb} fetchPriority="high" />
      </Head>

      <Navbar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
        <div className="flex items-center justify-between gap-4 text-xs font-mono">
          <Link href="/webinars" className="text-[#0B3018] dark:text-[#88C49F] hover:underline font-bold">
            ← All Automation Webinars
          </Link>
          <Link href="/my-webinars" className="text-[#F15A29] hover:underline font-bold">
            My Webinars →
          </Link>
        </div>

        {/* Status / Schedule / Cancellation Notice Banners */}
        {webinar.status === 'cancelled' && (
          <div className="rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-900 p-4 text-xs sm:text-sm text-red-800 dark:text-red-300">
            <strong>Session Cancelled:</strong>{' '}
            {webinar.cancellationReason || 'This live session has been cancelled by the administrator.'}
          </div>
        )}
        {webinar.scheduleNote && webinar.status !== 'cancelled' && (
          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 p-4 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
            <strong>Schedule Update:</strong> {webinar.scheduleNote}
          </div>
        )}

        {/* Top Details + Checkout Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 7 Cols: Title, Description, Curriculum */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl overflow-hidden border border-[#DED9CE] dark:border-[#383630] bg-[#141310] aspect-[4/3]">
              <img
                src={resolvedThumb}
                alt={webinar.title}
                width={696}
                height={522}
                loading="eager"
                decoding="sync"
                fetchPriority="high"
                className="w-full h-full object-cover object-center"
              />
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                <span className="px-3 py-1 rounded-full bg-[#F15A29]/15 text-[#F15A29] font-bold uppercase">
                  Live Webinar
                </span>
                <span className="px-3 py-1 rounded-full bg-[#0B3018]/10 dark:bg-[#28382F] text-[#0B3018] dark:text-[#88C49F] font-bold">
                  {webinar.categoryLabel}
                </span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8] leading-tight">
                {webinar.title}
              </h1>
              <p className="text-sm sm:text-base text-[#57544D] dark:text-[#B8B3A8] leading-relaxed">
                {webinar.description}
              </p>
            </div>

            {/* Learning Curriculum */}
            {Array.isArray(webinar.learningOutcomes) && webinar.learningOutcomes.length > 0 && (
              <section className="rounded-3xl bg-[#FFFDF8] dark:bg-[#22201C] border border-[#DED9CE] dark:border-[#383630] p-6 space-y-4">
                <h2 className="text-lg font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
                  Live Webinar Curriculum
                </h2>
                <ol className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {webinar.learningOutcomes.map((item, idx) => (
                    <li
                      key={`${idx}-${item}`}
                      className="flex items-start gap-2.5 text-xs sm:text-sm text-[#3C3933] dark:text-[#D5D0C5]"
                    >
                      <span className="w-6 h-6 rounded-lg bg-[#0B3018]/10 dark:bg-[#28382F] text-[#0B3018] dark:text-[#88C49F] font-mono font-bold text-[11px] flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="pt-0.5">{item}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </div>

          {/* Right 5 Cols: Pricing, Schedule & Live Room Access */}
          <aside className="lg:col-span-5 space-y-6">
            <div
              id="webinar-checkout-card"
              className="rounded-3xl bg-[#FFFDF8] dark:bg-[#22201C] border border-[#DED9CE] dark:border-[#383630] p-6 space-y-5 shadow-sm"
            >
              <div className="flex items-baseline justify-between border-b border-[#EDE7DA] dark:border-[#35322C] pb-4">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#777268]">
                    {hidePurchasesInApp ? 'Live Webinar Session' : 'Live Webinar Seat'}
                  </p>
                  {!hidePurchasesInApp && (
                    <p className="text-3xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
                      ₹{webinar.price}
                    </p>
                  )}
                </div>
                <span className="px-3 py-1 rounded-full bg-[#EAF1E9] text-[#0B3018] text-[11px] font-mono font-bold">
                  Live Only (No Recording)
                </span>
              </div>

              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-[#777268] font-mono">Scheduled</dt>
                  <dd className="font-semibold text-right">{formatDateTime(webinar.scheduledAt)}</dd>
                </div>
                {webinar.duration && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#777268] font-mono">Duration</dt>
                    <dd className="font-semibold text-right">{webinar.duration}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <dt className="text-[#777268] font-mono">Platform</dt>
                  <dd className="font-semibold text-right">{webinar.platformLabel || 'Live Session'}</dd>
                </div>
                {webinar.instructor && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-[#777268] font-mono">Host</dt>
                    <dd className="font-semibold text-right">{webinar.instructor}</dd>
                  </div>
                )}
              </dl>

              <WebinarCheckoutButton
                webinar={webinar}
                purchase={purchase}
                onUnlocked={(newPurchase) => {
                  setPurchase(newPurchase);
                  loadStudentAccess();
                }}
              />

              {/* Private Meeting Room Box for Verified Purchasers */}
              {isPaid && (
                <div className="rounded-2xl bg-[#F7F3EB] dark:bg-[#191815] border border-[#DED9CE] dark:border-[#32302B] p-4 space-y-2">
                  <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#0B3018] dark:text-[#88C49F]">
                    Live Meeting Access
                  </p>
                  {meetingInfo?.eligible && meetingInfo?.meetingUrl ? (
                    <a
                      href={meetingInfo.meetingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F15A29] hover:bg-[#d94d20] text-white text-xs font-bold"
                    >
                      Join Live Session ({meetingInfo.platformLabel}) ↗
                    </a>
                  ) : (
                    <p className="text-xs text-[#57544D] dark:text-[#B8B3A8]">
                      {meetingInfo?.message || 'Your meeting link will be available before the live session.'}
                    </p>
                  )}
                </div>
              )}

              <div className="pt-2 border-t border-[#EDE7DA] dark:border-[#35322C] flex flex-wrap gap-3 text-[11px] font-mono text-[#777268]">
                <Link href="/terms" className="hover:underline">Terms</Link>
                <Link href="/privacy" className="hover:underline">Privacy</Link>
                <Link href="/refund-policy" className="hover:underline">Refund Policy</Link>
                <Link href="/contact" className="hover:underline">Contact</Link>
              </div>
            </div>
          </aside>
        </div>

        {/* Certificate Section (Locked Preview -> Pending Attendance -> Issued Preview/PDF/Verify) */}
        <WebinarCertificateSection
          webinar={webinar}
          purchase={purchase}
          certificate={certificate}
          onCertificateIssued={(cert) => setCertificate(cert)}
          onUnlockClick={!isPaid ? scrollToCheckout : undefined}
        />
      </main>

      <Footer />
    </div>
  );
}

export async function getServerSideProps({ params, res }) {
  const slug = typeof params?.slug === 'string' ? params.slug : '';
  res?.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
  try {
    const { ensureWebinarDb, getPublishedWebinarBySlug } = await import('../../lib/webinars/webinarService');
    const { isConnected } = await ensureWebinarDb('[ssr/webinar-detail]');
    if (!isConnected) {
      return {
        props: {
          initialWebinar: null,
          notFoundReason: 'Webinar catalog is temporarily offline.',
        },
      };
    }
    const webinar = await getPublishedWebinarBySlug(slug);
    return {
      props: {
        initialWebinar: webinar,
        notFoundReason: webinar ? null : 'This webinar is currently unpublished or unavailable.',
      },
    };
  } catch {
    return { props: { initialWebinar: null, notFoundReason: 'Unable to load webinar.' } };
  }
}
