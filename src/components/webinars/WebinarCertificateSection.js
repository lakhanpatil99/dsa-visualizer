import React, { useState } from 'react';
import Link from 'next/link';
import CertificatePreviewModal from '../certificates/CertificatePreviewModal';
import WebinarCertificateShowcase from './WebinarCertificateShowcase';
import { useAuth } from '../../contexts/AuthContext';
import { APP_UNAVAILABLE_NOTICE, useHidePurchasesInApp } from '../../../lib/platform/appShell';

export default function WebinarCertificateSection({
  webinar,
  purchase,
  certificate,
  onCertificateIssued,
  onUnlockClick,
}) {
  const { user, getIdToken } = useAuth();
  const hidePurchasesInApp = useHidePurchasesInApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const isPaid = purchase?.paymentStatus === 'paid' && purchase?.accessStatus === 'active';
  const attendanceConfirmed =
    isPaid &&
    (purchase?.attendanceStatus === 'attended' || purchase?.attendanceStatus === 'completed');

  const getToken = async () => {
    if (!user) return null;
    if (typeof user.getIdToken === 'function') return user.getIdToken();
    return getIdToken?.() || null;
  };

  const handleDownloadPdf = async (cert) => {
    const targetId = cert?.certificateId || certificate?.certificateId;
    if (!targetId) return;
    const token = await getToken();
    if (!token) throw new Error('Please sign in to download your certificate.');
    const res = await fetch(`/api/certificates/download/${encodeURIComponent(targetId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || 'Unable to download PDF right now.');
    }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AlgoMania_${targetId}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  const handleClaim = async () => {
    if (claiming || !webinar?.slug) return;
    setClaiming(true);
    setErrorMsg('');
    try {
      const token = await getToken();
      const res = await fetch('/api/webinars/certificate/claim', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ slug: webinar.slug }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.message || 'Certificate cannot be generated yet.');
      } else {
        onCertificateIssued?.(data.certificate);
      }
    } catch {
      setErrorMsg('Unable to generate certificate right now. Please retry.');
    } finally {
      setClaiming(false);
    }
  };

  const previewCertPayload = certificate || {
    type: 'webinar',
    recipientName: user?.displayName || purchase?.studentName || 'AlgoMania Learner',
    title: webinar?.title || 'Live Automation Webinar',
    startDate: webinar?.scheduledAt || null,
    issueDate: new Date().toISOString(),
    certificateId: null,
    metadata: {
      webinarTitle: webinar?.title || '',
      webinarDate: webinar?.scheduledAt || null,
    },
  };

  const previewMode = certificate && attendanceConfirmed
    ? 'ISSUED'
    : isPaid
      ? 'PENDING_ISSUANCE'
      : 'LOCKED';

  if (!isPaid) {
    return (
      <WebinarCertificateShowcase
        webinar={webinar}
        ctaLabel={
          hidePurchasesInApp
            ? APP_UNAVAILABLE_NOTICE
            : `Unlock Webinar — ₹${webinar?.price ?? 39}`
        }
        onCtaClick={onUnlockClick || undefined}
      />
    );
  }

  return (
    <section
      aria-label="AlgoMania Webinar Certificate"
      className="rounded-3xl bg-[#FFFDF8] dark:bg-[#22201C] border border-[#DED9CE] dark:border-[#383630] p-6 sm:p-8 space-y-5 shadow-xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F7F3EB] dark:bg-[#191815] border border-[#DED9CE] dark:border-[#383630] text-[10px] font-mono font-bold uppercase tracking-wider text-[#0B3018] dark:text-[#88C49F]">
            <span>{attendanceConfirmed && certificate ? '✓' : '🔒'}</span>
            <span>Official AlgoMania Credential</span>
          </div>

          {!isPaid ? (
            <>
              <h2 className="text-xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
                Earn Your AlgoMania Certificate
              </h2>
              <p className="text-xs sm:text-sm text-[#57544D] dark:text-[#B8B3A8] max-w-2xl">
                {hidePurchasesInApp
                  ? APP_UNAVAILABLE_NOTICE
                  : 'Purchase this webinar, attend the live session and complete the participation requirements to receive your certificate.'}
              </p>
            </>
          ) : !attendanceConfirmed ? (
            <>
              <h2 className="text-xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
                Your certificate eligibility is pending.
              </h2>
              <p className="text-xs sm:text-sm text-[#57544D] dark:text-[#B8B3A8] max-w-2xl">
                Attend the live webinar to qualify for your certificate. Once our team confirms your live attendance, your official certificate becomes available for preview and PDF download.
              </p>
            </>
          ) : (
            <>
              <h2 className="text-xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
                Congratulations! Your AlgoMania webinar certificate is ready.
              </h2>
              <p className="text-xs sm:text-sm text-[#57544D] dark:text-[#B8B3A8] max-w-2xl">
                Issued using the official AlgoMania institutional credential format with QR verification.
              </p>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-[#F7F3EB] hover:bg-[#EDE6D8] dark:bg-[#2C2A24] dark:hover:bg-[#38352E] border border-[#DED9CE] dark:border-[#454138] text-xs font-mono font-bold text-[#0B3018] dark:text-[#FFFDF8] shrink-0 cursor-pointer"
        >
          {attendanceConfirmed && certificate ? 'Preview Certificate' : '🔒 Preview Locked Template'}
        </button>
      </div>

      {/* Action Strip */}
      {!isPaid && onUnlockClick && (
        <div className="pt-1">
          {hidePurchasesInApp ? (
            <p className="text-xs font-mono text-[#57544D] dark:text-[#B8B3A8]">
              {APP_UNAVAILABLE_NOTICE}
            </p>
          ) : (
            <button
              type="button"
              onClick={onUnlockClick}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F15A29] hover:bg-[#d94d20] text-white text-xs font-bold cursor-pointer"
            >
              <span>🔒 Unlock Webinar — ₹{webinar?.price}</span>
            </button>
          )}
        </div>
      )}

      {attendanceConfirmed && !certificate && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={handleClaim}
            disabled={claiming}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B3018] hover:bg-[#144D28] text-white text-xs font-bold cursor-pointer"
          >
            {claiming ? 'Generating Official Certificate...' : 'Generate Official Certificate'}
          </button>
          {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}
        </div>
      )}

      {attendanceConfirmed && certificate && (
        <div className="rounded-2xl bg-[#EAF1E9] dark:bg-[#19281E] border border-[#B9CDBD] dark:border-[#2E543A] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 text-xs">
            <p className="font-mono text-[#0B3018] dark:text-[#88C49F]">
              Certificate ID: <strong>{certificate.certificateId}</strong>
            </p>
            <p className="text-[#4E6151] dark:text-[#B4CEB8]">
              Recipient: <strong>{certificate.recipientName}</strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-white dark:bg-[#24231F] border border-[#B9CDBD] text-xs font-bold text-[#0B3018] dark:text-[#FFFDF8] cursor-pointer"
            >
              Preview Certificate
            </button>
            <button
              type="button"
              onClick={() => handleDownloadPdf(certificate)}
              className="px-4 py-2 rounded-xl bg-[#0B3018] hover:bg-[#124926] text-white text-xs font-bold cursor-pointer"
            >
              Download Certificate PDF
            </button>
            <Link
              href={`/certificates/verify/${certificate.certificateId}`}
              className="px-4 py-2 rounded-xl bg-[#F15A29] hover:bg-[#d94d20] text-white text-xs font-bold"
            >
              Verify Record
            </Link>
          </div>
        </div>
      )}

      <CertificatePreviewModal
        certificate={previewCertPayload}
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onDownload={attendanceConfirmed && certificate ? handleDownloadPdf : undefined}
        mode={previewMode}
      />
    </section>
  );
}
