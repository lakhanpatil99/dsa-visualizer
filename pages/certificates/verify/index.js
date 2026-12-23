import React, { useCallback, useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/router';
import Navbar from '../../../src/components/Navbar';
import Footer from '../../../src/components/Footer';
import { useBubbleSound } from '../../../src/audio/useBubbleSound';
import { normalizeCertificateId } from '../../../lib/certificates/qrVerification';
import styles from '../../../src/components/certificates/CertificateVerification.module.css';

const QrCertificateScannerModal = dynamic(
  () => import('../../../src/components/certificates/QrCertificateScannerModal'),
  { ssr: false }
);

const VERIFY_NAV_TIMEOUT_MS = 12000;

export async function getServerSideProps({ query }) {
  const value = typeof query.id === 'string' ? query.id.trim() : '';
  if (value) {
    return {
      redirect: {
        destination: `/certificates/verify/${encodeURIComponent(value.slice(0, 96))}`,
        permanent: false,
      },
    };
  }
  return { props: {} };
}

export default function PublicCertificateSearch() {
  const { bubbleDrop } = useBubbleSound();
  const router = useRouter();
  const [certificateInput, setCertificateInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [verifyingId, setVerifyingId] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const pendingIdRef = useRef('');
  const verifyLockRef = useRef(false);
  const mountedRef = useRef(true);
  const navTimeoutRef = useRef(null);
  const statusBannerRef = useRef(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!router?.events) return undefined;
    const clearPendingTimer = () => {
      if (navTimeoutRef.current) {
        window.clearTimeout(navTimeoutRef.current);
        navTimeoutRef.current = null;
      }
    };
    const onDone = () => {
      clearPendingTimer();
      verifyLockRef.current = false;
      if (!mountedRef.current) return;
      setIsSubmitting(false);
      setVerifyingId('');
    };
    const onError = () => {
      clearPendingTimer();
      verifyLockRef.current = false;
      if (!mountedRef.current) return;
      setIsSubmitting(false);
      setVerifyingId('');
      setVerifyError(
        typeof window !== 'undefined' && window.navigator?.onLine === false
          ? 'You appear to be offline. Reconnect and tap Retry or Scan again.'
          : 'Could not reach the verification registry. Check your connection and try again.'
      );
    };
    router.events.on('routeChangeComplete', onDone);
    router.events.on('routeChangeError', onError);
    return () => {
      clearPendingTimer();
      router.events.off('routeChangeComplete', onDone);
      router.events.off('routeChangeError', onError);
    };
  }, [router]);

  const scrollToVerifyStatus = useCallback(() => {
    if (typeof window === 'undefined' || !statusBannerRef.current) return;
    try {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      statusBannerRef.current.scrollIntoView({
        behavior: reduced ? 'auto' : 'smooth',
        block: 'center',
      });
    } catch {}
  }, []);

  const verifyCredential = useCallback(
    (rawId) => {
      if (verifyLockRef.current) {
        return;
      }

      const trimmed = typeof rawId === 'string' ? rawId.trim().slice(0, 96) : '';
      if (!trimmed) {
        setVerifyError('Enter a Certificate ID or scan its QR code.');
        return;
      }

      const normalizedId = normalizeCertificateId(trimmed);
      if (!normalizedId) {
        verifyLockRef.current = false;
        setIsSubmitting(false);
        setVerifyingId('');
        setCertificateInput(trimmed);
        setVerifyError('The certificate ID format is not valid. Check the code and try again.');
        return;
      }

      setCertificateInput(normalizedId);
      setVerifyError('');
      pendingIdRef.current = normalizedId;

      if (typeof window !== 'undefined' && window.navigator?.onLine === false) {
        verifyLockRef.current = false;
        setIsSubmitting(false);
        setVerifyingId('');
        setVerifyError('You appear to be offline. Reconnect and try again.');
        return;
      }

      verifyLockRef.current = true;
      setVerifyingId(normalizedId);
      setIsSubmitting(true);

      if (navTimeoutRef.current) {
        window.clearTimeout(navTimeoutRef.current);
      }
      navTimeoutRef.current = window.setTimeout(() => {
        verifyLockRef.current = false;
        if (!mountedRef.current) return;
        setIsSubmitting(false);
        setVerifyingId('');
        setVerifyError('Verification timed out. Check your connection and try again.');
      }, VERIFY_NAV_TIMEOUT_MS);

      Promise.resolve()
        .then(() => scrollToVerifyStatus())
        .catch(() => {});

      router.push(`/certificates/verify/${encodeURIComponent(normalizedId)}`).catch(() => {
        if (navTimeoutRef.current) {
          window.clearTimeout(navTimeoutRef.current);
          navTimeoutRef.current = null;
        }
        verifyLockRef.current = false;
        if (!mountedRef.current) return;
        setIsSubmitting(false);
        setVerifyingId('');
        setVerifyError('Could not open verification record. Tap Retry or Scan again.');
      });
    },
    [router, scrollToVerifyStatus]
  );

  const handleOpenScanner = () => {
    bubbleDrop();
    verifyLockRef.current = false;
    setVerifyError('');
    setScannerOpen(true);
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    bubbleDrop();
    verifyLockRef.current = false;
    verifyCredential(certificateInput);
  };

  const handleScannedCertificate = (scannedId) => {
    bubbleDrop();
    setScannerOpen(false);
    verifyCredential(scannedId);
  };

  return (
    <div className={`min-h-screen flex flex-col overflow-x-clip ${styles.pageRoot}`}>
      <Head>
        <title>Verify a Certificate — AlgoMania</title>
        <meta
          name="description"
          content="Verify the authenticity of an AlgoMania internship or algorithmic achievement certificate. No account required."
        />
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <Navbar />
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <div className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#e8dfd0] dark:border-[#27402f] bg-white/90 dark:bg-[#16251e] px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-widest text-[#1f4d3a] dark:text-[#6fe0a8]">
            <span className="h-2 w-2 rounded-full bg-[#f15a29]" aria-hidden="true" />
            Public registry · no sign-in required
          </div>
          <h1 className="mt-5 text-4xl sm:text-5xl font-serif font-bold leading-tight text-[#1c1712] dark:text-[#f6efe3]">
            Verify an AlgoMania credential
          </h1>
          <p className="mx-auto mt-3.5 max-w-xl text-sm sm:text-base leading-relaxed text-[#5c544b] dark:text-[#a4b3aa]">
            Confirm the authenticity of an internship, competition, or webinar achievement certificate using its unique credential reference.
          </p>
        </div>

        <section className={`mx-auto mt-8 max-w-2xl p-5 sm:p-8 ${styles.surfaceCard}`}>
          <div className="space-y-4">
            <button
              type="button"
              onClick={handleOpenScanner}
              className={`w-full min-h-[48px] rounded-[14px] px-6 py-3 text-sm font-extrabold flex items-center justify-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f4d3a] focus-visible:ring-offset-2 cursor-pointer ${styles.ctaButton}`}
            >
              <svg
                className="h-5 w-5 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 7V5a2 2 0 0 1 2-2h2" />
                <path d="M17 3h2a2 2 0 0 1 2 2v2" />
                <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
                <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
                <rect x="7" y="7" width="4" height="4" rx="0.5" />
                <rect x="13" y="7" width="4" height="4" rx="0.5" />
                <rect x="7" y="13" width="4" height="4" rx="0.5" />
                <path d="M13 13h4v4h-4z" />
              </svg>
              <span>Scan certificate QR</span>
            </button>

            <div className="relative flex items-center py-1" aria-hidden="true">
              <div className="flex-grow border-t border-[#e8dfd0] dark:border-[#27402f]" />
              <span className="mx-3 shrink text-xs font-mono font-bold uppercase tracking-widest text-[#5c544b] dark:text-[#a4b3aa]">
                or enter ID
              </span>
              <div className="flex-grow border-t border-[#e8dfd0] dark:border-[#27402f]" />
            </div>

            <form
              action="/certificates/verify"
              method="GET"
              onSubmit={handleFormSubmit}
              className="space-y-4"
            >
              <label
                htmlFor="certificate-id"
                className="block text-xs font-mono font-bold uppercase tracking-widest text-[#5c544b] dark:text-[#a4b3aa]"
              >
                Certificate ID
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  id="certificate-id"
                  name="id"
                  type="text"
                  required
                  minLength={3}
                  maxLength={96}
                  autoComplete="off"
                  spellCheck="false"
                  value={certificateInput}
                  onChange={(e) => {
                    setCertificateInput(e.target.value);
                    if (verifyError) setVerifyError('');
                  }}
                  placeholder="e.g. ALG-INT-2026-..."
                  className="min-w-0 min-h-[46px] flex-1 rounded-xl border-2 border-[#e8dfd0] dark:border-[#27402f] bg-[#fbf8f1] dark:bg-[#0f1a15] px-4 py-3 text-sm font-mono uppercase text-[#1c1712] dark:text-[#f6efe3] placeholder:text-[#777268] dark:placeholder:text-[#86978d] outline-none transition focus:border-[#f15a29] focus:ring-2 focus:ring-[#f15a29]/20"
                />
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="min-h-[46px] rounded-[14px] border-2 border-[#1f4d3a] bg-[#1f4d3a] px-6 py-3 text-sm font-extrabold text-white hover:bg-[#173a2b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f15a29] focus-visible:ring-offset-2 disabled:opacity-60 cursor-pointer transition-colors"
                >
                  {isSubmitting ? 'Verifying…' : 'Verify credential →'}
                </button>
              </div>
              <div ref={statusBannerRef}>
                {isSubmitting && verifyingId && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-center gap-3 rounded-xl border border-[#1f4d3a]/30 bg-[#eef5f0] dark:bg-[#16251e] px-3.5 py-2.5 text-xs font-semibold text-[#1f4d3a] dark:text-[#6fe0a8]"
                  >
                    <span className="h-4 w-4 shrink-0 rounded-full border-2 border-[#1f4d3a]/30 dark:border-[#6fe0a8]/30 border-t-[#f15a29] animate-spin motion-reduce:animate-none" />
                    <span>Verifying {verifyingId}…</span>
                  </div>
                )}
                {verifyError && (
                  <div
                    role="alert"
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-amber-400/50 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200"
                  >
                    <span>{verifyError}</span>
                    <div className="flex shrink-0 items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          verifyLockRef.current = false;
                          verifyCredential(pendingIdRef.current || certificateInput);
                        }}
                        className="font-bold underline underline-offset-2 hover:text-[#f15a29] cursor-pointer"
                      >
                        Retry
                      </button>
                      <button
                        type="button"
                        onClick={handleOpenScanner}
                        className="font-bold underline underline-offset-2 hover:text-[#f15a29] cursor-pointer"
                      >
                        Scan again
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <p className="text-xs leading-relaxed text-[#5c544b] dark:text-[#a4b3aa]">
                Enter the unique Credential ID printed on the certificate, or scan its QR code with your phone camera.
              </p>
            </form>
          </div>
        </section>

        <div className="mx-auto mt-7 grid max-w-2xl grid-cols-1 sm:grid-cols-3 gap-3">
          <div className={styles.tile}>
            <p className="text-sm font-bold text-[#1f4d3a] dark:text-[#6fe0a8]">Internship credentials</p>
            <p className="mt-1 text-xs leading-relaxed text-[#5c544b] dark:text-[#a4b3aa]">
              Java, Python and C++ engineering internship completion records.
            </p>
          </div>
          <div className={styles.tile}>
            <p className="text-sm font-bold text-[#1f4d3a] dark:text-[#6fe0a8]">Competition credentials</p>
            <p className="mt-1 text-xs leading-relaxed text-[#5c544b] dark:text-[#a4b3aa]">
              Official Bronze, Silver and Gold algorithmic achievement records.
            </p>
          </div>
          <div className={styles.tile}>
            <p className="text-sm font-bold text-[#1f4d3a] dark:text-[#6fe0a8]">Webinar credentials</p>
            <p className="mt-1 text-xs leading-relaxed text-[#5c544b] dark:text-[#a4b3aa]">
              Verified Automation Academy live webinar participation records.
            </p>
          </div>
        </div>

        <p className="mx-auto mt-6 max-w-2xl text-center text-[11px] leading-relaxed text-[#5c544b] dark:text-[#a4b3aa]">
          Public verification displays only credential details required to confirm authenticity. Contact information, account identifiers and payment records remain private.
        </p>
        <div className="mt-7 text-center">
          <Link href="/" className="text-xs font-bold text-[#1f4d3a] dark:text-[#6fe0a8] hover:text-[#f15a29]">
            ← Return to AlgoMania
          </Link>
        </div>
      </main>
      <Footer />

      {scannerOpen && (
        <QrCertificateScannerModal
          isOpen={scannerOpen}
          onClose={() => setScannerOpen(false)}
          onVerifiedScan={handleScannedCertificate}
        />
      )}
    </div>
  );
}
