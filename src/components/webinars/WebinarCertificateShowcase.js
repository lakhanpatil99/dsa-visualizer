import React, { useState } from 'react';
import CertificatePreviewModal from '../certificates/CertificatePreviewModal';
import { getCertificateTheme } from '../../../lib/certificates/certificateThemes';
import { useAuth } from '../../contexts/AuthContext';
import { APP_UNAVAILABLE_NOTICE, useHidePurchasesInApp } from '../../../lib/platform/appShell';

export default function WebinarCertificateShowcase({
  webinar = null,
  ctaHref = '#webinars-catalog',
  ctaLabel = 'Unlock via Live Webinar (from ₹39)',
  onCtaClick = null,
}) {
  const { user } = useAuth();
  const hidePurchasesInApp = useHidePurchasesInApp();
  const [modalOpen, setModalOpen] = useState(false);

  const theme = getCertificateTheme('webinar');
  const displayTitle =
    webinar?.title || 'n8n Automation Masterclass — From Zero to Your First Workflow';

  const previewPayload = {
    type: 'webinar',
    recipientName: user?.displayName || 'Prospective Automation Builder',
    title: displayTitle,
    startDate: webinar?.scheduledAt || null,
    issueDate: new Date().toISOString(),
    certificateId: null,
    metadata: {
      webinarTitle: displayTitle,
      webinarDate: webinar?.scheduledAt || null,
    },
  };

  return (
    <section
      id="webinar-certificate-preview"
      aria-label="Official AlgoMania Webinar Certificate Preview"
      className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16"
    >
      <div className="rounded-3xl bg-[#FFFDF8] dark:bg-[#22201C] border border-[#DED9CE] dark:border-[#383630] shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Visual Miniature Official Locked Certificate Card (Click opens full zoomable modal) */}
        <div className="lg:col-span-6 p-5 sm:p-8 bg-[#F2ECE0] dark:bg-[#191815] border-b lg:border-b-0 lg:border-r border-[#DED9CE] dark:border-[#32302B] flex flex-col justify-center">
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            aria-label="Open full locked webinar certificate preview"
            className="group relative w-full text-left rounded-2xl p-3 border-2 shadow-lg transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:transform-none cursor-pointer overflow-hidden"
            style={{
              backgroundColor: theme.colors.background,
              borderColor: theme.colors.primary,
            }}
          >
            {/* Inner Official Parchment Frame */}
            <div
              className="relative rounded-xl border p-4 sm:p-5 space-y-3"
              style={{
                backgroundColor: theme.colors.innerBg,
                borderColor: theme.colors.secondary,
              }}
            >
              {/* Header Triad: AICTE - AlgoMania - MSME */}
              <div className="flex items-center justify-between gap-2">
                <img
                  src="/All_India_Council_for_Technical_Education_logo.png"
                  alt="AICTE Logo"
                  width={36}
                  height={36}
                  className="h-8 w-8 object-contain"
                />
                <div className="text-center">
                  <span
                    className="text-sm sm:text-base font-serif font-extrabold tracking-tight"
                    style={{ color: theme.colors.primary }}
                  >
                    Algo<span style={{ color: '#F15A29' }}>Mania</span>
                  </span>
                </div>
                <img
                  src="/msme.png"
                  alt="MSME Logo"
                  width={56}
                  height={36}
                  className="h-8 w-auto object-contain"
                />
              </div>

              {/* Ribbon */}
              <div className="flex justify-center">
                <span
                  className="px-4 py-1 rounded text-[9px] sm:text-[10px] font-mono font-bold tracking-widest uppercase border"
                  style={{
                    backgroundColor: theme.colors.ribbonBg,
                    borderColor: theme.colors.ribbonBorder,
                    color: theme.colors.ribbonText,
                  }}
                >
                  {theme.categoryLabel}
                </span>
              </div>

              {/* Recipient + Webinar Narrative */}
              <div className="text-center space-y-1 py-1">
                <p className="text-[8px] font-mono uppercase tracking-[0.2em] text-[#6E564F]">
                  PROUDLY PRESENTED TO
                </p>
                <p
                  className="text-lg sm:text-xl font-serif font-bold truncate"
                  style={{ color: theme.colors.primary }}
                >
                  {previewPayload.recipientName}
                </p>
                <p className="text-[10px] italic text-[#57544D] leading-snug">
                  for successfully attending the live AlgoMania Automation Academy webinar on
                </p>
                <p
                  className="text-[11px] font-serif font-bold line-clamp-1"
                  style={{ color: theme.colors.textDark }}
                >
                  {displayTitle}
                </p>
              </div>

              {/* Credential Plaque */}
              <div
                className="rounded-lg border px-3 py-1.5 text-center text-[9px] font-mono text-[#402B27]"
                style={{
                  backgroundColor: theme.colors.plaqueBg,
                  borderColor: theme.colors.plaqueBorder,
                }}
              >
                Sample Preview • Verifiable QR Credential ID Unlocked After Attendance
              </div>

              {/* Bottom Signature & Seal Bar */}
              <div className="pt-2 border-t border-[#DED9CE] flex items-center justify-between gap-2 text-[9px] font-mono text-[#57544D]">
                <span className="px-2 py-0.5 rounded bg-[#0B3018]/10 text-[#0B3018] font-bold">
                  QR Verified
                </span>
                <span
                  className="px-2.5 py-0.5 rounded-full text-[8px] font-bold text-white"
                  style={{ backgroundColor: theme.colors.primary }}
                >
                  ALGOMANIA OFFICIAL SEAL
                </span>
                <span className="truncate font-semibold text-[#24231F]">
                  CTO &amp; Founder Signed
                </span>
              </div>

              {/* Frosted Locked Stamp Overlay */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-[#FFFDF8]/30 backdrop-blur-[1.5px] flex items-center justify-center p-3"
              >
                <div className="px-4 py-2 rounded-xl bg-[#12110E]/90 border border-[#F15A29]/70 text-[#FFFDF8] shadow-xl flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-wider group-hover:bg-[#F15A29] transition-colors">
                  <span>🔒</span>
                  <span>Locked Sample Preview • Click to Inspect</span>
                </div>
              </div>
            </div>
          </button>
        </div>

        {/* Right: Clear Unlock Instructions & Actions */}
        <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F15A29]/15 text-[#F15A29] text-[11px] font-mono font-bold uppercase tracking-wider">
              <span>🔒</span>
              <span>Verified Participation Credential</span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8] leading-snug">
              Earn Your Official AlgoMania Webinar Certificate
            </h2>

            <p className="text-xs sm:text-sm text-[#57544D] dark:text-[#B8B3A8] leading-relaxed">
              Every verified live attendee receives an official AlgoMania Certificate of Participation featuring our AICTE/MSME institutional header, authorized signatures, and a public QR verification URL.
            </p>
          </div>

          {/* 3-Step Honest Unlock Checklist */}
          <ol className="space-y-3 text-xs sm:text-sm text-[#3C3933] dark:text-[#D5D0C5]">
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-lg bg-[#F15A29] text-white font-mono font-bold text-xs flex items-center justify-center shrink-0">
                1
              </span>
              <div>
                <strong className="text-[#0B3018] dark:text-[#FFFDF8]">
                  {hidePurchasesInApp ? 'Enrolled Live Seat:' : 'Pay Webinar Seat Fee (from ₹39):'}
                </strong>{' '}
                {hidePurchasesInApp
                  ? 'Enrolled attendees join live sessions from My Webinars.'
                  : 'Unlock your live session spot securely via Razorpay.'}
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-lg bg-[#0B3018] text-white font-mono font-bold text-xs flex items-center justify-center shrink-0">
                2
              </span>
              <div>
                <strong className="text-[#0B3018] dark:text-[#FFFDF8]">Attend Live on Google Meet / Zoom:</strong>{' '}
                Join the session using your private room link inside My Webinars.
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-lg bg-[#0B3018] text-white font-mono font-bold text-xs flex items-center justify-center shrink-0">
                3
              </span>
              <div>
                <strong className="text-[#0B3018] dark:text-[#FFFDF8]">Attendance Confirmed → Download &amp; Verify:</strong>{' '}
                Download your high-resolution A4 PDF &amp; verify it via QR code anytime.
              </div>
            </li>
          </ol>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="px-5 py-3 rounded-xl bg-[#0B3018] hover:bg-[#144D28] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              Preview Full Locked Certificate
            </button>
            {hidePurchasesInApp ? (
              <span className="px-4 py-3 rounded-xl bg-[#F7F3EB] dark:bg-[#191815] border border-[#DED9CE] dark:border-[#32302B] text-xs font-mono text-[#57544D] dark:text-[#B8B3A8] text-center">
                {APP_UNAVAILABLE_NOTICE}
              </span>
            ) : onCtaClick ? (
              <button
                type="button"
                onClick={onCtaClick}
                className="px-5 py-3 rounded-xl bg-[#F15A29] hover:bg-[#d94d20] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
              >
                {ctaLabel} →
              </button>
            ) : (
              <a
                href={ctaHref}
                className="inline-flex items-center justify-center px-5 py-3 rounded-xl bg-[#F15A29] hover:bg-[#d94d20] text-white text-xs sm:text-sm font-bold transition-colors text-center"
              >
                {ctaLabel} →
              </a>
            )}
          </div>
        </div>
      </div>

      <CertificatePreviewModal
        certificate={previewPayload}
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        mode="LOCKED"
      />
    </section>
  );
}
