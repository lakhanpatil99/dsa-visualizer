import React, { useEffect, useRef, useState } from 'react';
import {
  buildOfferLetterClauses,
  SAMPLE_SPECIMEN_OFFER,
} from '../../../lib/internships/offerLetterConfig';

export default function OfferLetterPreviewModal({
  isOpen,
  onClose,
  mode = 'sample', // 'sample' | 'unlocked'
  applicationId = null,
  offerId = null,
  getAuthToken = null,
}) {
  const [zoom, setZoom] = useState(1);
  const [pdfBlobUrl, setPdfBlobUrl] = useState(null);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const pushedHistoryRef = useRef(false);
  const closingFromPopstateRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onCloseRef.current?.();
    };
    window.addEventListener('keydown', onKeyDown);

    // Support browser/Android Back button closing the modal cleanly without leaving the page
    if (typeof window !== 'undefined' && window.history?.pushState) {
      window.history.pushState({ amOfferPreviewOpen: true }, '');
      pushedHistoryRef.current = true;
    }
    const onPopState = () => {
      if (!pushedHistoryRef.current) return;
      pushedHistoryRef.current = false;
      closingFromPopstateRef.current = true;
      onCloseRef.current?.();
    };
    window.addEventListener('popstate', onPopState);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('popstate', onPopState);
      if (pushedHistoryRef.current && !closingFromPopstateRef.current) {
        pushedHistoryRef.current = false;
        try {
          window.history.back();
        } catch {}
      }
      closingFromPopstateRef.current = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || mode !== 'unlocked' || !applicationId) {
      return undefined;
    }

    let cancelled = false;
    let localUrl = null;

    async function loadPdf() {
      setLoadingPdf(true);
      setPdfError('');
      try {
        const token = typeof getAuthToken === 'function' ? await getAuthToken() : null;
        if (!token) {
          throw new Error('Please sign in again to view your Internship Offer Letter.');
        }
        const res = await fetch(
          `/api/internships/offer/download/${encodeURIComponent(applicationId)}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            cache: 'no-store',
          }
        );
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.message || 'Unable to load Internship Offer Letter PDF.');
        }
        const blob = await res.blob();
        localUrl = URL.createObjectURL(blob);
        if (!cancelled) {
          setPdfBlobUrl(localUrl);
        } else {
          URL.revokeObjectURL(localUrl);
        }
      } catch (err) {
        if (!cancelled) {
          setPdfError(err.message || 'Unable to load PDF.');
        }
      } finally {
        if (!cancelled) setLoadingPdf(false);
      }
    }

    loadPdf();

    return () => {
      cancelled = true;
      if (localUrl) {
        URL.revokeObjectURL(localUrl);
      }
      setPdfBlobUrl(null);
    };
  }, [isOpen, mode, applicationId, getAuthToken]);

  if (!isOpen) return null;

  const clauses = buildOfferLetterClauses({
    domain: SAMPLE_SPECIMEN_OFFER.domain,
    weeklyHoursText: SAMPLE_SPECIMEN_OFFER.weeklyHoursText,
  });

  const handleDownloadPdf = async () => {
    if (mode !== 'unlocked' || !applicationId) return;
    try {
      const token = typeof getAuthToken === 'function' ? await getAuthToken() : null;
      if (!token) return;
      const res = await fetch(
        `/api/internships/offer/download/${encodeURIComponent(applicationId)}?download=1`,
        {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        }
      );
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `AlgoMania-Offer-Letter-${offerId || applicationId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setPdfError(err.message || 'Download failed.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'unlocked' ? 'Internship Offer Letter' : 'Sample Internship Offer Letter Preview'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="w-full max-w-4xl max-h-[92dvh] flex flex-col rounded-2xl bg-[#FFFDF8] dark:bg-[#161E1A] border border-[#DED9CE] dark:border-[#2B3D32] shadow-2xl overflow-hidden">
        {/* Toolbar */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 sm:py-3 border-b border-[#DED9CE] dark:border-[#2B3D32] bg-[#FAF8F3] dark:bg-[#111915]">
          <div className="min-w-0 flex-1">
            <h3 className="text-xs sm:text-base font-bold text-[#24231F] dark:text-[#FFFDF8] truncate">
              {mode === 'unlocked'
                ? `Internship Offer Letter · ${offerId || ''}`
                : 'Sample Preview · Internship Offer Letter (2 Pages)'}
            </h3>
            <p className="text-[10px] sm:text-[11px] font-mono text-[#69665F] dark:text-[#A09D95] truncate">
              {mode === 'unlocked'
                ? 'Official A4 Portrait PDF (2 pages)'
                : 'Watermarked specimen preview with sample data only'}
            </p>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {mode === 'sample' && (
              <div className="flex items-center rounded-lg border border-[#DED9CE] dark:border-[#2B3D32] bg-white dark:bg-[#1A2420] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
                  className="min-h-[36px] min-w-[32px] px-2 text-xs font-mono font-bold text-[#24231F] dark:text-[#EAE7DF] hover:bg-[#FAF8F3] dark:hover:bg-[#24322B] cursor-pointer"
                  aria-label="Zoom out"
                >
                  −
                </button>
                <span className="px-1.5 text-[11px] font-mono text-[#69665F] dark:text-[#A09D95]">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.45, Number((z + 0.15).toFixed(2))))}
                  className="min-h-[36px] min-w-[32px] px-2 text-xs font-mono font-bold text-[#24231F] dark:text-[#EAE7DF] hover:bg-[#FAF8F3] dark:hover:bg-[#24322B] cursor-pointer"
                  aria-label="Zoom in"
                >
                  +
                </button>
              </div>
            )}

            {mode === 'unlocked' && (
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#EF592A] hover:bg-[#d64b20] text-white text-xs font-bold cursor-pointer"
              >
                Download PDF ↓
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#DED9CE] dark:border-[#2B3D32] text-xs font-bold text-[#24231F] dark:text-[#EAE7DF] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
            >
              Close ✕
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto p-3 sm:p-6 bg-[#EDE9DF] dark:bg-[#0D1310]">
          {mode === 'unlocked' ? (
            <div className="space-y-3">
              {loadingPdf && (
                <div className="py-16 text-center text-sm font-mono text-[#69665F] dark:text-[#A09D95]">
                  Generating official 2-page PDF…
                </div>
              )}
              {pdfError && (
                <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-800 dark:text-red-200">
                  {pdfError}
                </div>
              )}
              {pdfBlobUrl && (
                <div className="space-y-3">
                  <div className="w-full h-[70vh] rounded-xl overflow-hidden border border-[#DED9CE] dark:border-[#2B3D32] bg-white">
                    <iframe
                      src={`${pdfBlobUrl}#view=FitH`}
                      title="Internship Offer Letter PDF"
                      className="w-full h-full"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#69665F] dark:text-[#A09D95]">
                    <span>If your mobile browser does not display embedded PDFs cleanly, open or download the PDF file directly:</span>
                    <div className="flex items-center gap-2">
                      <a
                        href={pdfBlobUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg border border-[#28533D]/40 text-[#28533D] dark:text-[#6fe0a8] font-semibold"
                      >
                        Open PDF ↗
                      </a>
                      <button
                        type="button"
                        onClick={handleDownloadPdf}
                        className="px-3 py-1.5 rounded-lg bg-[#28533D] text-white font-semibold cursor-pointer"
                      >
                        Download PDF ↓
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Sample Locked Preview: 2 portrait sheets using specimen data + public/offer-seal-sample-v2.png + SPECIMEN watermark + NO real signatures or QR */
            <div
              className="mx-auto space-y-6 transition-transform"
              style={{
                width: 'min(100%, 720px)',
                transform: `scale(${zoom})`,
                transformOrigin: zoom > 1 ? 'top left' : 'top center',
                marginBottom: zoom > 1 ? `${(zoom - 1) * 900}px` : undefined,
              }}
            >
              {/* PAGE 1 */}
              <div className="relative bg-white text-[#1C1A17] shadow-lg rounded-sm p-4 sm:p-10 font-serif text-[11px] sm:text-[13px] leading-relaxed overflow-hidden select-none">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  <span className="-rotate-35 text-5xl sm:text-7xl font-sans font-black tracking-[0.25em] text-[#7A1E24]/10">
                    SPECIMEN
                  </span>
                </div>

                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#CCC6BC]">
                  <img
                    src="/brand/algomania-logo.png"
                    alt="AlgoMania"
                    className="h-[50px] sm:h-[58px] w-auto object-contain"
                  />
                  <div className="text-right text-[9.5px] sm:text-[10.5px] leading-snug text-[#5A554E] ml-auto">
                    <p className="font-bold text-[#1C1A17]">
                      Udyam (MSME) registered: UDYAM-MH-23-0455092
                    </p>
                    <p>House No. 62/2 A, Datt Nagar, Mauli Chowk, Ambad, Nashik 422010</p>
                    <p>teamalgomania@gmail.com | www.algomania.in</p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10.5px] text-[#5A554E] mt-4">
                  <span>Date: {SAMPLE_SPECIMEN_OFFER.issueDateText}</span>
                  <span>Application ID: {SAMPLE_SPECIMEN_OFFER.applicationId}</span>
                </div>

                <h4 className="mt-4 mb-4 text-center text-base sm:text-lg font-bold tracking-wide text-[#7A1E24]">
                  OFFER OF INTERNSHIP
                </h4>

                <div className="space-y-1">
                  <p>To,</p>
                  <p className="font-bold text-sm">{SAMPLE_SPECIMEN_OFFER.fullName}</p>
                  <p className="text-[#5A554E] text-[11px]">
                    {SAMPLE_SPECIMEN_OFFER.academicYear}, {SAMPLE_SPECIMEN_OFFER.branch}, {SAMPLE_SPECIMEN_OFFER.college}
                  </p>
                </div>

                <p className="mt-3 font-bold">
                  Subject: Offer of a remote internship as {SAMPLE_SPECIMEN_OFFER.roleTitle}
                </p>

                <p className="mt-2.5">Dear {SAMPLE_SPECIMEN_OFFER.firstName},</p>

                <p className="mt-2">
                  Following the review of your application, we are pleased to offer you the position of{' '}
                  <strong>{SAMPLE_SPECIMEN_OFFER.roleTitle}</strong> in the AlgoMania mentored internship programme.
                  The internship is for <strong>{SAMPLE_SPECIMEN_OFFER.durationLabel}</strong>, from{' '}
                  <strong>{SAMPLE_SPECIMEN_OFFER.startDateText}</strong> to{' '}
                  <strong>{SAMPLE_SPECIMEN_OFFER.endDateText}</strong>, and will be conducted remotely.
                  The terms of this offer are set out below. Please read both pages before accepting.
                </p>

                <div className="mt-3 space-y-2.5">
                  {clauses.page1.map((c) => (
                    <p key={c.title}>
                      <strong>{c.title}</strong> {c.body}
                    </p>
                  ))}
                </div>

                <div className="mt-8 pt-2 border-t border-[#E0DCD4] flex items-center justify-between text-[10px] text-[#5A554E]">
                  <span>Ref: {SAMPLE_SPECIMEN_OFFER.offerId}</span>
                  <span>Page 1 of 2</span>
                </div>
              </div>

              {/* PAGE 2 */}
              <div className="relative bg-white text-[#1C1A17] shadow-lg rounded-sm p-4 sm:p-10 font-serif text-[11px] sm:text-[13px] leading-relaxed overflow-hidden select-none">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  <span className="-rotate-35 text-5xl sm:text-7xl font-sans font-black tracking-[0.25em] text-[#7A1E24]/10">
                    SPECIMEN
                  </span>
                </div>

                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#CCC6BC]">
                  <img
                    src="/brand/algomania-logo.png"
                    alt="AlgoMania"
                    className="h-[50px] sm:h-[58px] w-auto object-contain"
                  />
                  <div className="text-right text-[9.5px] sm:text-[10.5px] leading-snug text-[#5A554E] ml-auto">
                    <p className="font-bold text-[#1C1A17]">
                      Udyam (MSME) registered: UDYAM-MH-23-0455092
                    </p>
                    <p>House No. 62/2 A, Datt Nagar, Mauli Chowk, Ambad, Nashik 422010</p>
                    <p>teamalgomania@gmail.com | www.algomania.in</p>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5">
                  {clauses.page2.map((c) => (
                    <p key={c.title}>
                      <strong>{c.title}</strong> {c.body}
                    </p>
                  ))}
                </div>

                <p className="mt-4">We look forward to working with you.</p>
                <p className="mt-2">
                  For <strong>AlgoMania,</strong>
                </p>

                {/* Signatures omitted on locked preview; sample seal shown in center */}
                <div className="mt-8 grid grid-cols-3 items-end gap-3 text-[11px]">
                  <div>
                    <div className="h-8 text-[10px] italic text-[#7A756D]">[Signature on issued letter]</div>
                    <p className="font-bold">Om Dandagvhal</p>
                    <p className="text-[#5A554E] text-[10px]">Chief Technology Officer</p>
                  </div>
                  <div className="flex justify-center">
                    <img
                      src="/offer-seal-sample-v2.png"
                      alt="Sample Offer Seal"
                      className="h-16 w-16 sm:h-20 sm:w-20 object-contain"
                    />
                  </div>
                  <div className="text-right sm:text-left">
                    <div className="h-8 text-[10px] italic text-[#7A756D]">[Signature on issued letter]</div>
                    <p className="font-bold">Lakhansing Patil</p>
                    <p className="text-[#5A554E] text-[10px]">Founder and CEO</p>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-[#E0DCD4] flex items-start justify-between gap-4">
                  <div className="space-y-2">
                    <p>
                      <strong>Acceptance.</strong> I confirm that I am 18 or older, that my details are correct, and
                      that I have read and accept the terms of this offer.
                    </p>
                    <p>Signature: ____________________________</p>
                    <p>Date: _________________________________</p>
                  </div>
                  <div className="shrink-0 w-20 h-20 border border-dashed border-[#B5AFA5] flex items-center justify-center text-center text-[10px] font-sans text-[#69665F] p-1">
                    Specimen QR
                  </div>
                </div>

                <div className="mt-6 pt-2 border-t border-[#E0DCD4] flex items-center justify-between text-[10px] text-[#5A554E]">
                  <span>Ref: {SAMPLE_SPECIMEN_OFFER.offerId}</span>
                  <span>Page 2 of 2</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
