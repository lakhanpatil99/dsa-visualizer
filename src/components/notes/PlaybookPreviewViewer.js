import React, { useState, useEffect, useRef } from 'react';
import UnlockedPdfReader from './UnlockedPdfReader';
import ReaderScrollControls from './ReaderScrollControls';
import { APP_UNAVAILABLE_NOTICE, useHidePurchasesInApp } from '../../../lib/platform/appShell';

const FREE_PREVIEW_PAGES = [
  {
    page: 1,
    src: '/previews/system-design-notes/page-1.png',
    label: 'Cover — High-Load System Design Playbook Vol. 2',
  },
  {
    page: 2,
    src: '/previews/system-design-notes/page-2.png',
    label: 'How to Read This Book & Complete Table of Contents',
  },
  {
    page: 3,
    src: '/previews/system-design-notes/page-3.png',
    label: 'Chapter 01 — The Kohli Problem, Explained From Zero',
  },
];

// Decorative-only placeholder cards representing locked pages 4–40.
// Contains ZERO actual text or content from the protected PDF.
const DECORATIVE_LOCKED_PAGES = [
  { label: 'Page 04', chapter: 'Ch 01 · Five-Step Evolution', lines: [85, 68, 92, 74] },
  { label: 'Page 10', chapter: 'Ch 02 · DNS, CDN & Kafka', lines: [78, 90, 62, 84] },
  { label: 'Page 13', chapter: 'Ch 03 · Redis Sharded Keys', lines: [92, 70, 86, 65] },
  { label: 'Page 16', chapter: 'Ch 04 · Kafka Durable Logs', lines: [74, 88, 80, 69] },
  { label: 'Page 22', chapter: 'Ch 05 · DynamoDB Hot Keys', lines: [88, 64, 90, 76] },
  { label: 'Page 39', chapter: 'Ch 10 · 45-Min Mock Interview', lines: [82, 94, 72, 86] },
];

export default function PlaybookPreviewViewer({
  isUnlocked,
  onUnlockClick,
  isBusy,
  getFreshToken,
  onExploreChapters,
  viewerUid,
  purchaseRef,
}) {
  const hidePurchasesInApp = useHidePurchasesInApp();
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [fullscreenPreview, setFullscreenPreview] = useState(false);

  const touchStartRef = useRef(null);
  const inlineStageRef = useRef(null);
  const fullscreenStageRef = useRef(null);

  useEffect(() => {
    if (!fullscreenPreview) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e) => {
      if (e.key === 'Escape') setFullscreenPreview(false);
      else if (e.key === 'ArrowRight') setCurrentPage((p) => Math.min(3, p + 1));
      else if (e.key === 'ArrowLeft') setCurrentPage((p) => Math.max(1, p - 1));
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [fullscreenPreview]);

  useEffect(() => {
    inlineStageRef.current?.scrollTo({ top: 0 });
    fullscreenStageRef.current?.scrollTo({ top: 0 });
  }, [currentPage]);

  if (isUnlocked) {
    return (
      <UnlockedPdfReader
        getFreshToken={getFreshToken}
        onExploreChapters={onExploreChapters}
        viewerUid={viewerUid}
        purchaseRef={purchaseRef}
      />
    );
  }

  const activePreview = FREE_PREVIEW_PAGES[currentPage - 1] || FREE_PREVIEW_PAGES[0];

  const handleTouchStart = (e) => {
    if (zoom > 105 || e.touches.length !== 1) return;
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = (e) => {
    if (!touchStartRef.current || zoom > 105) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      if (dx < 0) setCurrentPage((p) => Math.min(3, p + 1));
      else setCurrentPage((p) => Math.max(1, p - 1));
    }
  };

  const renderViewerToolbar = (inModal = false) => (
    <div className="shrink-0 px-3.5 sm:px-6 py-3 bg-[#FAF8F3] dark:bg-[#1E1D1A] border-b border-[#DED9CE] dark:border-[#383630] flex flex-wrap items-center justify-between gap-2.5">
      {/* Prev / Page Indicator / Next */}
      <div className="flex items-center space-x-1.5 sm:space-x-2">
        <button
          type="button"
          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
          disabled={currentPage <= 1}
          aria-label="Previous preview page"
          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] hover:border-[#EF592A] disabled:opacity-40 text-xs font-mono font-bold text-[#24231F] dark:text-[#FFFDF8] transition-colors"
        >
          Previous
        </button>

        <span className="px-2.5 py-1.5 rounded-lg bg-[#E4E9DD]/70 dark:bg-[#28382F] text-[#28533D] dark:text-[#88C49F] text-xs font-mono font-bold whitespace-nowrap">
          Page {currentPage} / 3
        </span>

        <button
          type="button"
          onClick={() => setCurrentPage((p) => Math.min(3, p + 1))}
          disabled={currentPage >= 3}
          aria-label="Next preview page"
          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] hover:border-[#EF592A] disabled:opacity-40 text-xs font-mono font-bold text-[#24231F] dark:text-[#FFFDF8] transition-colors"
        >
          Next
        </button>
      </div>

      {/* Page Switch Pills */}
      <div className="hidden sm:flex items-center space-x-1.5" role="tablist" aria-label="Preview pages">
        {FREE_PREVIEW_PAGES.map((item) => (
          <button
            key={item.page}
            type="button"
            role="tab"
            aria-selected={currentPage === item.page}
            onClick={() => setCurrentPage(item.page)}
            className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-colors ${
              currentPage === item.page
                ? 'bg-[#28533D] text-[#FFFDF8]'
                : 'bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] text-[#69665F] dark:text-[#A09D95] hover:border-[#EF592A]'
            }`}
          >
            Pg {item.page}
          </button>
        ))}
        <span className="px-2.5 py-1 rounded-lg border border-dashed border-[#DED9CE] dark:border-[#383630] text-[11px] font-mono text-[#69665F] dark:text-[#8E8B83]">
          🔒 4–40 Locked
        </span>
      </div>

      {/* Zoom & Fullscreen */}
      <div className="flex items-center space-x-1.5">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(75, z - 25))}
          disabled={zoom <= 75}
          aria-label="Zoom out preview"
          className="w-9 h-9 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] disabled:opacity-40 text-sm font-bold"
        >
          −
        </button>
        <button
          type="button"
          onClick={() => setZoom(100)}
          title="Reset zoom to Fit"
          className="min-h-[36px] px-2.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] text-xs font-mono font-bold"
        >
          {zoom === 100 ? 'Fit' : `${zoom}%`}
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(175, z + 25))}
          disabled={zoom >= 175}
          aria-label="Zoom in preview"
          className="w-9 h-9 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] disabled:opacity-40 text-sm font-bold"
        >
          +
        </button>

        <button
          type="button"
          onClick={() => setFullscreenPreview(!inModal)}
          aria-label={inModal ? 'Close full-screen preview' : 'Open full-screen preview'}
          className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] hover:border-[#EF592A] text-xs font-mono font-bold transition-colors"
        >
          {inModal ? 'Close ✕' : '⛶'}
        </button>
      </div>
    </div>
  );

  const renderPageViewport = (inModal = false) => {
    const activeStageRef = inModal ? fullscreenStageRef : inlineStageRef;
    return (
      <div className={`relative flex flex-col ${inModal ? 'flex-1 min-h-0' : ''}`}>
        <div
          ref={activeStageRef}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          style={{ scrollbarGutter: 'stable' }}
          className={`w-full overflow-x-auto overflow-y-auto bg-[#EAE5D8]/65 dark:bg-[#161513] p-3 sm:p-6 pb-20 sm:pb-12 flex flex-col items-center ${
            inModal ? 'flex-1 min-h-0' : 'max-h-[76vh]'
          }`}
        >
          <div
            key={activePreview.page}
            className="shrink-0 transition-all duration-200 motion-reduce:transition-none animate-fadeIn motion-reduce:animate-none"
            style={{
              width: zoom === 100 ? 'min(100%, 740px)' : `${Math.round(740 * (zoom / 100))}px`,
              maxWidth: zoom <= 100 ? '100%' : 'none',
            }}
          >
            <div className="rounded-xl overflow-hidden shadow-2xl border border-[#DED9CE] dark:border-[#383630] bg-[#F8F5ED]">
              <img
                src={activePreview.src}
                alt={`AlgoMania High-Load System Design Playbook — ${activePreview.label}`}
                width={1190}
                height={1684}
                loading={currentPage === 1 ? 'eager' : 'lazy'}
                className="w-full h-auto block select-none"
                draggable={false}
              />
            </div>
          </div>

          {/* Swipe / End-of-Preview Guidance */}
          <div className="mt-4 shrink-0 flex flex-wrap items-center justify-center gap-3 text-center">
            <span className="text-[11px] font-mono text-[#69665F] dark:text-[#A09D95]">
              {activePreview.label}
            </span>
            {currentPage === 3 && (
              hidePurchasesInApp ? (
                <span className="px-3.5 py-1.5 rounded-lg bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] text-xs font-mono text-[#69665F] dark:text-[#A09D95]">
                  End of Free Preview · {APP_UNAVAILABLE_NOTICE}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={onUnlockClick}
                  disabled={isBusy}
                  className="px-3.5 py-1.5 rounded-lg bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] text-xs font-bold shadow-xs transition-colors"
                >
                  End of Free Preview · Unlock Pages 4–40 (₹15) →
                </button>
              )
            )}
          </div>
        </div>

        <ReaderScrollControls scrollContainerRef={activeStageRef} />
      </div>
    );
  };

  return (
    <div className="space-y-10">
      {/* ── FREE 3-PAGE INTERACTIVE PREVIEW READER ──────────────────────── */}
      <section
        aria-label="Free Playbook Preview"
        className="rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] shadow-md overflow-hidden"
      >
        {/* Preview Section Header */}
        <div className="px-4 sm:px-8 py-5 sm:py-6 border-b border-[#DED9CE] dark:border-[#383630] flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center space-x-2 text-[11px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
              <span className="w-2 h-2 rounded-full bg-[#EF592A]" />
              <span>PREVIEW THE PLAYBOOK</span>
            </div>
            <h2 className="text-xl sm:text-3xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
              AlgoMania High-Load System Design Playbook
            </h2>
            <p className="text-xs sm:text-sm text-[#69665F] dark:text-[#A09D95]">
              Explore the first three pages before unlocking the complete System Design Playbook.
            </p>
          </div>

          <div className="shrink-0 flex flex-wrap items-center gap-2">
            <span className="px-3 py-1.5 rounded-full bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#88C49F] text-[11px] font-mono font-bold uppercase tracking-wider">
              PAGE {currentPage} OF 3 – FREE PREVIEW
            </span>
          </div>
        </div>

        {renderViewerToolbar(false)}
        {renderPageViewport(false)}

        {/* Mobile Quick Page Dots */}
        <div className="sm:hidden px-4 py-2.5 bg-[#FAF8F3] dark:bg-[#1E1D1A] border-t border-[#DED9CE] dark:border-[#383630] flex items-center justify-between text-xs font-mono">
          <div className="flex items-center space-x-1.5">
            {FREE_PREVIEW_PAGES.map((item) => (
              <button
                key={item.page}
                type="button"
                onClick={() => setCurrentPage(item.page)}
                className={`min-h-[34px] px-3 py-1 rounded-lg font-bold ${
                  currentPage === item.page
                    ? 'bg-[#28533D] text-[#FFFDF8]'
                    : 'bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] text-[#69665F]'
                }`}
              >
                {item.page}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-[#69665F] dark:text-[#8E8B83]">Swipe to turn page</span>
        </div>
      </section>

      {/* ── LOCKED PAGES EXPERIENCE (DECORATIVE PLACEHOLDERS ONLY) ──────── */}
      <section
        aria-label="Locked Playbook Pages"
        className="relative rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] shadow-md overflow-hidden p-4 sm:p-8"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-6">
          <div>
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
              PAGES 4 TO 40 • LOCKED
            </span>
            <h3 className="text-lg sm:text-2xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
              Remaining 37 Pages &amp; 9 Chapters Inside Complete Playbook
            </h3>
          </div>
          <span className="text-xs font-mono text-[#69665F] dark:text-[#A09D95]">
            Server-side verification required
          </span>
        </div>

        {/* Decorative Blurred Placeholder Cards (Zero actual PDF content) */}
        <div className="relative">
          <div
            aria-hidden="true"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 select-none pointer-events-none"
          >
            {DECORATIVE_LOCKED_PAGES.map((card, idx) => (
              <div
                key={card.label}
                className={`relative rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] p-4 sm:p-5 space-y-3 shadow-sm overflow-hidden ${
                  idx >= 3 ? 'hidden sm:block' : ''
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono text-[#69665F] dark:text-[#8E8B83]">
                  <span>{card.label}</span>
                  <span>🔒 Locked</span>
                </div>
                <div className="text-xs font-serif font-bold text-[#24231F] dark:text-[#EAE7DF] opacity-75">
                  {card.chapter}
                </div>
                {/* Synthetic blurred document lines — purely decorative */}
                <div className="space-y-2.5 pt-2 blur-[4px] opacity-60">
                  <div className="h-3 rounded bg-[#DED9CE] dark:bg-[#383630] w-3/4" />
                  {card.lines.map((w, i) => (
                    <div
                      key={i}
                      className="h-2 rounded bg-[#DED9CE]/90 dark:bg-[#383630]"
                      style={{ width: `${w}%` }}
                    />
                  ))}
                  <div className="h-14 rounded-lg bg-gradient-to-br from-[#E4E9DD] to-[#DED9CE]/60 dark:from-[#28382F] dark:to-[#383630] mt-2" />
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-[#F8F5ED]/85 via-transparent to-transparent dark:from-[#1C1B18]/85" />
              </div>
            ))}
          </div>

          {/* Central Unlock Overlay Card */}
          <div className="mt-5 sm:mt-0 sm:absolute sm:inset-0 flex items-center justify-center sm:p-6">
            <div className="w-full max-w-md rounded-2xl bg-[#FFFDF8]/95 dark:bg-[#24231F]/95 backdrop-blur-md border-2 border-[#28533D]/30 dark:border-[#88C49F]/30 shadow-2xl p-5 sm:p-7 text-center space-y-4">
              <div className="mx-auto w-12 h-12 rounded-full bg-[#E4E9DD] dark:bg-[#28382F] flex items-center justify-center text-xl">
                🔒
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
                  {hidePurchasesInApp ? 'PREVIEW LIMIT' : 'LOCKED PREMIUM CONTENT'}
                </div>
                <p className="text-xs font-semibold text-[#28533D] dark:text-[#88C49F]">
                  Enjoying the preview?
                </p>
                <h4 className="text-xl sm:text-2xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
                  {hidePurchasesInApp
                    ? 'Complete System Design Playbook'
                    : 'Unlock the complete System Design Playbook.'}
                </h4>
                {!hidePurchasesInApp && (
                  <p className="text-xs text-[#69665F] dark:text-[#A09D95]">
                    Unlock all 40 pages with a one-time payment of ₹15.
                  </p>
                )}
                <p className="text-xs font-mono font-semibold text-[#28533D] dark:text-[#88C49F]">
                  40 Pages | 10 Chapters | 35+ Q&amp;As
                </p>
              </div>

              {hidePurchasesInApp ? (
                <div className="w-full px-4 py-3 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] text-xs font-mono text-[#69665F] dark:text-[#A09D95]">
                  {APP_UNAVAILABLE_NOTICE}
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onUnlockClick}
                    disabled={isBusy}
                    className="w-full min-h-[46px] px-5 py-3 rounded-xl bg-[#EF592A] hover:bg-[#d64b20] disabled:opacity-60 text-[#FFFDF8] text-sm font-bold shadow-md transition-all hover:scale-[1.01] active:scale-[0.99] motion-reduce:transform-none"
                  >
                    Unlock All Pages – ₹15
                  </button>

                  <p className="text-[11px] text-[#69665F] dark:text-[#8E8B83]">
                    One-time payment. Instant protected online reading access immediately after verification.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── FULLSCREEN FREE PREVIEW MODAL ───────────────────────────────── */}
      {fullscreenPreview && (
        <div
          className="fixed inset-0 z-70 bg-[#1C1B18]/90 backdrop-blur-sm flex flex-col p-2 sm:p-5 overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Full-screen playbook preview"
        >
          <div className="flex-1 min-h-0 flex flex-col rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] overflow-hidden shadow-2xl">
            {renderViewerToolbar(true)}
            {renderPageViewport(true)}
          </div>
        </div>
      )}
    </div>
  );
}
