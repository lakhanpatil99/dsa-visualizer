import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Navbar from '../../../src/components/Navbar';
import Footer from '../../../src/components/Footer';
import { useBubbleSound } from '../../../src/audio/useBubbleSound';
import { getPublicCertificateById, normalizeCertificateId } from '../../../lib/certificates/publicVerification.js';
import VerifiedTick from '../../../src/components/certificates/VerifiedTick';
import {
  parseDifficultyCounts,
  parseSplitItems,
  parseLanguageAcceptance,
} from '../../../src/components/certificates/heroPresentation';
import styles from '../../../src/components/certificates/CertificateVerification.module.css';

export async function getServerSideProps(context) {
  const rawId = context.params?.certificateId;
  const certificateId = typeof rawId === 'string' ? rawId.trim().slice(0, 96) : '';
  context.res.setHeader('Cache-Control', 'no-store, max-age=0, must-revalidate');

  const normalizedId = normalizeCertificateId(certificateId);
  if (!normalizedId) {
    return { props: { certificateId, verificationStatus: 'INVALID_ID', certificate: null } };
  }

  try {
    const result = await getPublicCertificateById(normalizedId);
    return {
      props: {
        certificateId: normalizedId,
        verificationStatus: result.status,
        certificate: result.certificate
      }
    };
  } catch (error) {
    console.error('[CertificateVerificationPage] Registry lookup unavailable:', error?.message || 'Unknown error');
    return {
      props: {
        certificateId: normalizedId,
        verificationStatus: 'UNAVAILABLE',
        certificate: null
      }
    };
  }
}

function formatDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function Detail({ label, value, isMono = false, wide = false, highlightNumber = false }) {
  if (!value) return null;
  return (
    <div className={`${styles.tile} ${wide ? 'sm:col-span-2' : ''}`}>
      <dt className={styles.tileLabel}>{label}</dt>
      <dd
        className={`mt-1 break-words ${
          highlightNumber
            ? styles.bigStat
            : isMono
            ? 'font-mono text-xs font-bold break-all tracking-tight text-[#1f4d3a] dark:text-[#6fe0a8]'
            : 'text-[15px] font-bold text-[#1c1712] dark:text-[#f6efe3] leading-snug'
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

export default function CertificateVerificationPage({ certificateId, verificationStatus, certificate }) {
  const router = useRouter();
  const [isRetrying, setIsRetrying] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [enteredId, setEnteredId] = useState(certificateId || '');
  const [copiedId, setCopiedId] = useState(false);
  const resultAnchorRef = React.useRef(null);
  const { bubbleDrop } = useBubbleSound();

  const isValid = verificationStatus === 'VALID' && certificate;
  const isRevoked = verificationStatus === 'REVOKED' && certificate;
  const isUnavailable = verificationStatus === 'UNAVAILABLE';
  const isNotFound = verificationStatus === 'NOT_FOUND' || verificationStatus === 'INVALID_ID';

  useEffect(() => {
    setEnteredId(certificateId || '');
    setIsRetrying(false);
    setCopiedId(false);
    if (typeof window !== 'undefined' && resultAnchorRef.current) {
      try {
        const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        resultAnchorRef.current.scrollIntoView({
          behavior: reduced ? 'auto' : 'smooth',
          block: 'start',
        });
      } catch {}
    }
  }, [certificateId, verificationStatus]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const syncOnline = () => setIsOffline(window.navigator.onLine === false);
    syncOnline();
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  useEffect(() => {
    if (!router?.events) return undefined;
    const onStart = (url) => {
      if (typeof url === 'string' && url.includes('/certificates/verify')) {
        setIsNavigating(true);
      }
    };
    const onDone = () => setIsNavigating(false);
    router.events.on('routeChangeStart', onStart);
    router.events.on('routeChangeComplete', onDone);
    router.events.on('routeChangeError', onDone);
    return () => {
      router.events.off('routeChangeStart', onStart);
      router.events.off('routeChangeComplete', onDone);
      router.events.off('routeChangeError', onDone);
    };
  }, [router]);

  const handleCopyId = async () => {
    if (!certificate?.certificateId) return;
    bubbleDrop();
    let copied = false;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(certificate.certificateId);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const el = document.createElement('textarea');
        el.value = certificate.certificateId;
        el.setAttribute('readonly', '');
        el.style.position = 'absolute';
        el.style.left = '-9999px';
        document.body.appendChild(el);
        el.select();
        copied = document.execCommand('copy');
        document.body.removeChild(el);
      } catch {
        copied = false;
      }
    }
    setCopiedId(copied);
    if (copied) {
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  const handleRetryVerification = (e) => {
    if (e) e.preventDefault();
    bubbleDrop();
    if (typeof window !== 'undefined' && window.navigator.onLine === false) {
      setIsOffline(true);
      return;
    }
    setIsRetrying(true);
    const targetId = (enteredId || certificateId || '').trim();
    if (targetId) {
      window.location.href = `/certificates/verify/${encodeURIComponent(targetId)}?retry=${Date.now()}`;
    } else {
      window.location.reload();
    }
  };

  const diffCounts = parseDifficultyCounts(certificate?.competitionDetails?.difficultyLine);
  const topicItems = parseSplitItems(certificate?.competitionDetails?.topicsLine);
  const hardestItems = parseSplitItems(certificate?.competitionDetails?.hardestLine);
  const langAcc = parseLanguageAcceptance(certificate?.competitionDetails?.languageAcceptanceLine);
  const hasTechStack =
    Array.isArray(certificate?.projectDetails?.techStack) && certificate.projectDetails.techStack.length > 0;
  const isOfferLetter = certificate?.type === 'offer_letter';
  const issuedByText = [certificate?.founderTitle || 'Founder & CEO', 'AlgoMania'].filter(Boolean).join(', ');

  return (
    <div className={`min-h-screen flex flex-col overflow-x-clip ${styles.pageRoot}`}>
      <Head>
        <title>Verify Credential {certificateId ? `· ${certificateId}` : ''} — AlgoMania</title>
        <meta name="description" content="Public verification record for an AlgoMania internship or algorithmic achievement credential." />
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <Navbar />

      <main ref={resultAnchorRef} className="flex-1 w-full max-w-[640px] mx-auto px-4 sm:px-6 py-7 sm:py-12">
        <header className="mb-4 sm:mb-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#e8dfd0] dark:border-[#27402f] bg-white/90 dark:bg-[#16251e] px-3 py-1 text-[10px] font-mono font-bold uppercase tracking-widest text-[#1f4d3a] dark:text-[#6fe0a8]">
            <span className="h-2 w-2 rounded-full bg-[#f15a29]" aria-hidden="true" />
            AlgoMania · Credential Registry
          </div>
          <h1 className="mt-3 text-3xl sm:text-[42px] font-serif font-bold leading-[1.1] text-[#1c1712] dark:text-[#f6efe3]">
            {isOfferLetter ? 'Offer letter verification' : 'Certificate verification'}
          </h1>
          <p className="mt-1.5 text-sm sm:text-[15px] text-[#5c544b] dark:text-[#a4b3aa]">
            An independently accessible record of an AlgoMania credential.
          </p>
        </header>

        {isOffline && (
          <div
            role="status"
            aria-live="polite"
            className="mb-5 rounded-2xl border border-amber-400/60 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs font-medium text-amber-900 dark:text-amber-200"
          >
            You appear to be offline. Reconnect to refresh this verification record live from the registry.
          </div>
        )}

        {(isRetrying || isNavigating) && (
          <section
            role="status"
            aria-live="polite"
            className={`mb-6 p-6 text-center ${styles.surfaceCard}`}
          >
            <div className="mx-auto mb-3 h-10 w-10 rounded-full border-[3px] border-[#e8dfd0] dark:border-[#27402f] border-t-[#f15a29] animate-spin motion-reduce:animate-none" />
            <p className="text-sm font-bold text-[#1c1712] dark:text-[#f6efe3]">
              Checking official registry…
            </p>
            <p className="mt-1 text-xs text-[#5c544b] dark:text-[#a4b3aa]">
              Looking up live credential record {enteredId || certificateId ? `for ${enteredId || certificateId}` : ''}.
            </p>
          </section>
        )}

        {isValid && (
          <article aria-label="Verified AlgoMania credential record">
            <VerifiedTick type={certificate.type} />

            {/* Accessible Registry Status Banner */}
            <div className={styles.statusBanner}>
              <div className={styles.statusTick} aria-hidden="true">✓</div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-wider sm:tracking-widest opacity-90 truncate">
                  Registry status: authentic
                </p>
                <h2 className="text-[15px] sm:text-xl font-bold leading-snug text-white">
                  Verified AlgoMania credential
                </h2>
              </div>
              <span className={styles.statusValidBadge}>VALID</span>
            </div>

            {/* Recipient Identity */}
            <div className="mt-6 mb-4">
              <p className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#5c544b] dark:text-[#a4b3aa]">
                This credential is issued to
              </p>
              <h3 className="mt-1 text-3xl sm:text-4xl font-serif font-bold leading-tight text-[#1c1712] dark:text-[#f6efe3] break-words">
                {certificate.recipientName}
              </h3>
              <p className="mt-1.5 text-base sm:text-lg font-extrabold text-[#d94414] dark:text-[#ff8359]">
                {certificate.title}
              </p>
              {certificate.description && (
                <p className="mt-2 text-sm leading-relaxed text-[#5c544b] dark:text-[#a4b3aa]">
                  {certificate.description}
                </p>
              )}
            </div>

            {/* Dashed Credential ID Box + Copy */}
            <div className={`${styles.idBox} mb-4`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <span className={styles.tileLabel}>Credential ID</span>
                  <code className={styles.idCode}>{certificate.certificateId}</code>
                </div>
                <button
                  type="button"
                  onClick={handleCopyId}
                  aria-label={copiedId ? 'Credential ID copied' : 'Copy Credential ID'}
                  className="shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#e8dfd0] dark:border-[#27402f] bg-[#fbf8f1] dark:bg-[#0f1a15] text-xs font-mono font-bold text-[#1f4d3a] dark:text-[#6fe0a8] hover:border-[#f15a29] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f15a29] transition-colors cursor-pointer"
                >
                  {copiedId ? 'Copied ✓' : 'Copy'}
                </button>
              </div>
              <span className="sr-only" aria-live="polite">
                {copiedId ? 'Credential ID copied to clipboard.' : ''}
              </span>
            </div>

            {/* Detail Tiles Grid */}
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {certificate.milestoneCount ? (
                <div className={styles.tile}>
                  <dt className={styles.tileLabel}>Verified milestone</dt>
                  <dd className="mt-1">
                    <div className={styles.bigStat}>{certificate.milestoneCount}</div>
                    <div className="mt-1 text-sm font-bold text-[#1c1712] dark:text-[#f6efe3]">
                      unique accepted problems
                    </div>
                  </dd>
                </div>
              ) : null}

              <Detail
                label="Credential type"
                value={isOfferLetter ? 'Offer letter' : certificate.type?.replace(/_/g, ' ').toUpperCase()}
                isMono={!isOfferLetter}
              />

              {(formatDate(certificate.issueDate) || issuedByText) && (
                <div className={styles.tile}>
                  {formatDate(certificate.issueDate) && (
                    <>
                      <dt className={styles.tileLabel}>Issue date</dt>
                      <dd className="text-[15px] font-bold text-[#1c1712] dark:text-[#f6efe3]">
                        {formatDate(certificate.issueDate)}
                      </dd>
                    </>
                  )}
                  <dt className={`${styles.tileLabel} ${formatDate(certificate.issueDate) ? 'mt-3' : ''}`}>
                    Issued by
                  </dt>
                  <dd className="text-[15px] font-bold text-[#1c1712] dark:text-[#f6efe3]">
                    {issuedByText}
                  </dd>
                </div>
              )}

              <Detail
                label={isOfferLetter ? 'Internship role' : 'Program / domain'}
                value={certificate.domain || (certificate.tier ? `${certificate.tier} competition tier` : null)}
              />
              <Detail label="Duration" value={certificate.duration} />
              <Detail label={isOfferLetter ? 'Offer period start' : 'Program start'} value={formatDate(certificate.startDate)} />
              <Detail label={isOfferLetter ? 'Offer period end' : 'Completion date'} value={formatDate(certificate.endDate)} />

              {/* Competition Analytics Tiles */}
              {diffCounts ? (
                <div className={`${styles.tile} sm:col-span-2`}>
                  <dt className={styles.tileLabel}>Difficulty breakdown</dt>
                  <dd>
                    <div className={styles.bars} aria-hidden="true">
                      {diffCounts.easy > 0 && (
                        <i className={styles.barSegment} style={{ flex: diffCounts.easy, background: '#1fae6e' }} />
                      )}
                      {diffCounts.medium > 0 && (
                        <i className={styles.barSegment} style={{ flex: diffCounts.medium, background: '#f2a33a' }} />
                      )}
                      {diffCounts.hard > 0 && (
                        <i className={styles.barSegment} style={{ flex: diffCounts.hard, background: '#e5484d' }} />
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs font-semibold text-[#5c544b] dark:text-[#a4b3aa]">
                      <span>Easy {diffCounts.easy}</span>
                      <span>Medium {diffCounts.medium}</span>
                      <span>Hard {diffCounts.hard}</span>
                    </div>
                  </dd>
                </div>
              ) : (
                <Detail label="Difficulty Breakdown" value={certificate.competitionDetails?.difficultyLine} wide />
              )}

              <Detail label="Active solve window" value={certificate.competitionDetails?.periodLine} />

              {langAcc ? (
                <div className={styles.tile}>
                  <dt className={styles.tileLabel}>Acceptance</dt>
                  <dd className="mt-1">
                    {langAcc.acceptance && <div className={styles.bigStat}>{langAcc.acceptance}</div>}
                    {langAcc.languages && (
                      <div className="mt-1 text-sm font-bold text-[#1c1712] dark:text-[#f6efe3]">
                        {langAcc.languages}
                      </div>
                    )}
                  </dd>
                </div>
              ) : (
                <Detail
                  label="Languages & Acceptance"
                  value={certificate.competitionDetails?.languageAcceptanceLine}
                />
              )}

              {topicItems.length > 0 ? (
                <div className={`${styles.tile} sm:col-span-2`}>
                  <dt className={styles.tileLabel}>Top topics covered</dt>
                  <dd className="mt-1">
                    {topicItems.map((topic) => (
                      <span key={topic} className={`${styles.chip} ${styles.chipGreen}`}>
                        {topic}
                      </span>
                    ))}
                  </dd>
                </div>
              ) : (
                <Detail label="Top Topics Covered" value={certificate.competitionDetails?.topicsLine} wide />
              )}

              {hardestItems.length > 0 ? (
                <div className={`${styles.tile} sm:col-span-2`}>
                  <dt className={styles.tileLabel}>Hardest problems solved</dt>
                  <dd className="mt-1">
                    {hardestItems.map((problem) => {
                      const isHard = /\(H\)$/i.test(problem);
                      const isMed = /\(M\)$/i.test(problem);
                      const chipTone = isHard ? styles.chipHard : isMed ? styles.chipMed : styles.chipGreen;
                      return (
                        <span key={problem} className={`${styles.chip} ${chipTone}`}>
                          {problem}
                        </span>
                      );
                    })}
                  </dd>
                </div>
              ) : (
                <Detail label="Hardest Problems Solved" value={certificate.competitionDetails?.hardestLine} wide />
              )}

              {/* Internship Project Tiles */}
              <Detail label="College / Branch" value={certificate.projectDetails?.collegeBranch} wide />
              <Detail
                label="Commitment Hours"
                value={certificate.projectDetails?.totalHours ? `${certificate.projectDetails.totalHours} Hours` : null}
              />
              <Detail label="Internship Project" value={certificate.projectDetails?.projectTitle} />
              {hasTechStack && (
                <div className={`${styles.tile} sm:col-span-2`}>
                  <dt className={styles.tileLabel}>Tech Stack</dt>
                  <dd className="mt-1">
                    {certificate.projectDetails.techStack.map((tech) => (
                      <span key={tech} className={`${styles.chip} ${styles.chipGreen}`}>
                        {tech}
                      </span>
                    ))}
                  </dd>
                </div>
              )}
              <Detail label="Project Summary" value={certificate.projectDetails?.projectSummary} wide />
              <Detail
                label="Project Repository"
                value={certificate.projectDetails?.githubUrl}
                isMono={true}
                wide
              />
            </dl>

            <div className="mt-7 text-center">
              <p className="text-xs leading-relaxed text-[#5c544b] dark:text-[#a4b3aa]">
                Public verification record. Candidate contact and payment details are not displayed.
              </p>
              <Link
                href="/certificates/verify"
                onClick={bubbleDrop}
                className={`mt-4 inline-flex min-h-[44px] items-center justify-center rounded-[14px] px-6 py-3 text-sm font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f4d3a] focus-visible:ring-offset-2 ${styles.ctaButton}`}
              >
                Verify another credential →
              </Link>
            </div>
          </article>
        )}

        {isRevoked && (
          <section className={`overflow-hidden ${styles.surfaceCard}`}>
            <div className="flex items-center gap-3.5 bg-red-50 dark:bg-red-950/50 px-5 sm:px-7 py-5 border-b border-red-200 dark:border-red-900/60">
              <div className="h-12 w-12 shrink-0 flex items-center justify-center rounded-full bg-red-700 text-2xl font-bold text-white">
                !
              </div>
              <div>
                <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-red-700 dark:text-red-300">
                  Registry status
                </p>
                <h2 className="text-xl sm:text-2xl font-bold text-red-900 dark:text-red-100">
                  {isOfferLetter ? 'Offer letter revoked' : 'Certificate revoked'}
                </h2>
              </div>
            </div>
            <div className="p-5 sm:p-7 space-y-3">
              <p className="text-sm text-[#5c544b] dark:text-[#a4b3aa]">
                Credential <strong className="font-mono text-[#1c1712] dark:text-[#f6efe3] break-all">{certificate.certificateId}</strong> is no longer valid.
              </p>
              {certificate.revokedReason && (
                <p className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-900 dark:text-red-200">
                  Public reason: {certificate.revokedReason}
                </p>
              )}
              {formatDate(certificate.revokedAt) && (
                <p className="text-xs text-[#5c544b] dark:text-[#a4b3aa]">
                  Revoked on {formatDate(certificate.revokedAt)}.
                </p>
              )}
              <div className="pt-2">
                <Link
                  href="/certificates/verify"
                  onClick={bubbleDrop}
                  className={`inline-flex min-h-[44px] items-center justify-center rounded-[14px] px-5 py-2.5 text-sm font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f4d3a] ${styles.ctaButton}`}
                >
                  Verify another credential →
                </Link>
              </div>
            </div>
          </section>
        )}

        {(isNotFound || isUnavailable) && (
          <section className={`p-6 sm:p-8 text-center ${styles.surfaceCard}`}>
            <div
              className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full text-2xl font-bold ${
                isUnavailable
                  ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
                  : 'bg-[#efe8da] text-[#5c544b] dark:bg-[#20372b] dark:text-[#a4b3aa]'
              }`}
            >
              {isUnavailable ? '…' : '?'}
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#1c1712] dark:text-[#f6efe3]">
              {isUnavailable ? 'Verification temporarily unavailable' : 'Credential not found'}
            </h2>
            <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-[#5c544b] dark:text-[#a4b3aa]">
              {isUnavailable
                ? 'The official registry could not be reached. This does not mean the credential is invalid. Please retry in a moment.'
                : verificationStatus === 'INVALID_ID'
                  ? 'Check the credential reference and try again.'
                  : 'No matching issued credential was found in the AlgoMania registry. Check the ID printed on the certificate.'}
            </p>

            {/* Inline Quick ID Correction Input */}
            <form onSubmit={handleRetryVerification} className="mt-6 mb-2 max-w-md mx-auto text-left">
              <label
                htmlFor="verify-id-input"
                className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#5c544b] dark:text-[#a4b3aa] mb-1.5 text-center"
              >
                Check or correct Credential ID
              </label>
              <div className="flex rounded-xl border-2 border-[#e8dfd0] dark:border-[#27402f] bg-[#fbf8f1] dark:bg-[#0f1a15] p-1 focus-within:border-[#f15a29] focus-within:ring-2 focus-within:ring-[#f15a29]/20">
                <input
                  id="verify-id-input"
                  type="text"
                  value={enteredId}
                  onChange={(e) => setEnteredId(e.target.value)}
                  placeholder="e.g. ALG-CMP-BR-2026-..."
                  spellCheck="false"
                  autoComplete="off"
                  className="w-full min-w-0 px-3 py-2 text-xs font-mono uppercase tracking-wide text-[#1c1712] dark:text-[#f6efe3] placeholder:text-[#777268] dark:placeholder:text-[#86978d] outline-none bg-transparent"
                />
                <button
                  type="submit"
                  disabled={isRetrying}
                  className="shrink-0 min-h-[38px] rounded-lg bg-[#1f4d3a] px-4 py-2 text-xs font-bold text-white hover:bg-[#173a2b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f15a29] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isRetrying ? 'Checking...' : 'Check ID'}
                </button>
              </div>
            </form>

            <div className="mt-5 flex flex-col sm:flex-row justify-center gap-3">
              <Link
                href="/certificates/verify"
                onClick={bubbleDrop}
                className={`min-h-[44px] inline-flex items-center justify-center rounded-[14px] px-5 py-3 text-sm font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f4d3a] ${styles.ctaButton}`}
              >
                Scan again
              </Link>
              <button
                type="button"
                onClick={handleRetryVerification}
                disabled={isRetrying}
                className="min-h-[44px] rounded-[14px] border-2 border-[#e8dfd0] dark:border-[#27402f] bg-[#ffffff] dark:bg-[#16251e] px-5 py-3 text-sm font-bold text-[#1f4d3a] dark:text-[#6fe0a8] hover:border-[#f15a29] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f15a29] transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {isRetrying ? (
                  <>
                    <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Checking registry live...</span>
                  </>
                ) : (
                  <>
                    <span>⟳</span>
                    <span>Retry verification</span>
                  </>
                )}
              </button>
            </div>
          </section>
        )}

        <div className="mt-8 text-center">
          <p className="text-xs text-[#5c544b] dark:text-[#a4b3aa]">
            Need help? Visit the{' '}
            <Link href="/internships" className="font-bold text-[#1f4d3a] dark:text-[#6fe0a8] hover:text-[#f15a29] underline-offset-2 hover:underline">
              AlgoMania program centre
            </Link>
            .
          </p>
        </div>
      </main>

      <Footer />
    </div>
  );
}
