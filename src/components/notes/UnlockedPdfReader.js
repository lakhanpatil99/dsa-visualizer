import React, { useState, useEffect, useRef, useCallback } from 'react';
import DynamicWatermarkLayer from './DynamicWatermarkLayer';
import ReaderProtectionModal from './ReaderProtectionModal';
import ReaderScrollControls from './ReaderScrollControls';

const PDFJS_VERSION = '3.11.174';
const PDFJS_CDN = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.min.js`;
const PDFJS_WORKER_CDN = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.worker.min.js`;

const CHAPTER_JUMPS = [
  { label: 'Cover', page: 1 },
  { label: 'TOC', page: 2 },
  { label: 'Ch 01', page: 3 },
  { label: 'Ch 02', page: 10 },
  { label: 'Ch 03', page: 13 },
  { label: 'Ch 04', page: 16 },
  { label: 'Ch 05', page: 22 },
  { label: 'Ch 06', page: 26 },
  { label: 'Ch 07', page: 31 },
  { label: 'Ch 08', page: 33 },
  { label: 'Ch 09', page: 36 },
  { label: 'Ch 10', page: 39 },
];

let pdfJsLoadPromise = null;
function loadPdfJs() {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN;
    return Promise.resolve(window.pdfjsLib);
  }
  if (pdfJsLoadPromise) return pdfJsLoadPromise;

  pdfJsLoadPromise = new Promise((resolve) => {
    const existing = document.querySelector(`script[src="${PDFJS_CDN}"]`);
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.pdfjsLib) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN;
          resolve(window.pdfjsLib);
        } else {
          resolve(null);
        }
      });
      existing.addEventListener('error', () => resolve(null));
      return;
    }

    const script = document.createElement('script');
    script.src = PDFJS_CDN;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => {
      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN;
        resolve(window.pdfjsLib);
      } else {
        resolve(null);
      }
    };
    script.onerror = () => resolve(null);
    document.body.appendChild(script);
  });

  return pdfJsLoadPromise;
}

export default function UnlockedPdfReader({
  getFreshToken,
  onExploreChapters,
  viewerUid,
  purchaseRef,
}) {
  const [readerOpen, setReaderOpen] = useState(true);
  const [loadingPdf, setLoadingPdf] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [pdfDoc, setPdfDoc] = useState(null);
  const [totalPages, setTotalPages] = useState(40);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [warningType, setWarningType] = useState(null);

  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const renderTaskRef = useRef(null);
  const touchStartRef = useRef(null);

  const fetchAndOpenPdf = useCallback(async () => {
    setLoadingPdf(true);
    setLoadError('');
    try {
      let token = await getFreshToken(false);
      let linkRes = await fetch('/api/system-design-notes/download', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (linkRes.status === 401) {
        token = await getFreshToken(true);
        linkRes = await fetch('/api/system-design-notes/download', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      }

      const linkData = await linkRes.json();
      if (!linkRes.ok || !linkData.success || !linkData.downloadUrl) {
        throw new Error(linkData.message || 'Unable to authorize protected PDF reader.');
      }

      const inlineUrl = `${linkData.downloadUrl}&inline=1`;
      const fileRes = await fetch(inlineUrl);
      if (!fileRes.ok) {
        throw new Error('Failed to load the protected playbook into the online reader.');
      }

      const arrayBuffer = await fileRes.arrayBuffer();
      const pdfjsLib = await loadPdfJs();
      if (!pdfjsLib) {
        throw new Error('Document renderer is initializing. Please click Retry Protected Reader.');
      }

      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const doc = await loadingTask.promise;
      setPdfDoc(doc);
      setTotalPages(doc.numPages || 40);
    } catch (err) {
      setPdfDoc(null);
      setLoadError(err.message || 'Could not load the protected online reader.');
    } finally {
      setLoadingPdf(false);
    }
  }, [getFreshToken]);

  useEffect(() => {
    fetchAndOpenPdf();
  }, [fetchAndOpenPdf]);

  // Render current PDF page onto responsive high-DPI canvas
  const renderPage = useCallback(async () => {
    if (!pdfDoc || !canvasRef.current || !stageRef.current) return;

    try {
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
      }
    } catch {
      // Ignore cancelled task error
    }

    try {
      const page = await pdfDoc.getPage(currentPage);
      const baseViewport = page.getViewport({ scale: 1 });
      const isNarrow = typeof window !== 'undefined' && window.innerWidth < 640;
      const horizontalPadding = isNarrow ? 16 : 36;
      const maxStageWidth = isFullscreen ? 980 : 880;
      const availableWidth = Math.min(
        maxStageWidth,
        Math.max(260, stageRef.current.clientWidth - horizontalPadding)
      );
      const fitScale = Math.min(1.75, availableWidth / baseViewport.width);
      const effectiveScale = fitScale * (zoom / 100);
      const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);

      const viewport = page.getViewport({ scale: effectiveScale });
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');

      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      const task = page.render({ canvasContext: context, viewport });
      renderTaskRef.current = task;
      await task.promise;
    } catch (err) {
      if (err?.name !== 'RenderingCancelledException') {
        console.warn('[UnlockedPdfReader] Render warning:', err?.message);
      }
    }
  }, [pdfDoc, currentPage, zoom, isFullscreen]);

  useEffect(() => {
    if (!readerOpen || !pdfDoc) return undefined;
    const frame = window.requestAnimationFrame(() => renderPage());
    return () => window.cancelAnimationFrame(frame);
  }, [readerOpen, pdfDoc, renderPage]);

  useEffect(() => {
    if (!readerOpen || !pdfDoc) return undefined;
    const onResize = () => renderPage();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [readerOpen, pdfDoc, renderPage]);

  // Lock underlying page scroll while reader fullscreen is open
  useEffect(() => {
    if (!isFullscreen || typeof document === 'undefined') return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen]);

  // Reset vertical scroll to top when switching pages
  useEffect(() => {
    if (stageRef.current) {
      stageRef.current.scrollTo({ top: 0 });
    }
  }, [currentPage]);

  // Keyboard navigation in fullscreen + protected shortcut interception when reader is expanded
  useEffect(() => {
    if (!readerOpen) return undefined;
    const onKeyDown = (e) => {
      const key = (e.key || '').toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === 'p') {
        e.preventDefault();
        setWarningType('print');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && key === 's') {
        e.preventDefault();
        setWarningType('download');
        return;
      }

      if (!isFullscreen) return;
      if (e.key === 'Escape') {
        if (warningType) setWarningType(null);
        else setIsFullscreen(false);
      } else if (e.key === 'ArrowRight') {
        setCurrentPage((p) => Math.min(totalPages, p + 1));
      } else if (e.key === 'ArrowLeft') {
        setCurrentPage((p) => Math.max(1, p - 1));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [readerOpen, isFullscreen, totalPages, warningType]);

  const handleTouchStart = (e) => {
    if (zoom > 105 || e.touches.length !== 1) return;
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = (e) => {
    if (!touchStartRef.current || zoom > 105) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      if (dx < 0) setCurrentPage((p) => Math.min(totalPages, p + 1));
      else setCurrentPage((p) => Math.max(1, p - 1));
    }
  };

  const progressPercent = Math.min(100, Math.max(1, Math.round((currentPage / totalPages) * 100)));

  const wrapperClass = isFullscreen
    ? 'fixed inset-0 z-70 bg-[#1C1B18]/95 backdrop-blur-sm flex flex-col p-2 sm:p-5 overflow-hidden select-none'
    : 'rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border-2 border-[#28533D]/35 dark:border-[#88C49F]/35 shadow-lg overflow-hidden select-none';

  return (
    <section
      aria-label="Protected System Design Playbook Reader"
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      className={wrapperClass}
    >
      {/* Premium Protected Reader Header */}
      <div className="shrink-0 px-4 sm:px-6 py-4 bg-[#E4E9DD]/75 dark:bg-[#28382F]/85 border-b border-[#28533D]/20 dark:border-[#383630] space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-wider">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#28533D] text-[#FFFDF8]">
                <span aria-hidden="true">🛡️</span>
                <span>Protected Document</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFFDF8] dark:bg-[#1C1B18] text-[#28533D] dark:text-[#88C49F] border border-[#28533D]/25">
                <span aria-hidden="true">✓</span>
                <span>Payment Verified</span>
              </span>
              <span className="text-[#4B4943] dark:text-[#C5C2B8]">
                Full Edition — {totalPages} Pages
              </span>
            </div>

            <h2 className="text-lg sm:text-2xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8] leading-snug">
              AlgoMania System Design Playbook
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isFullscreen && onExploreChapters && (
              <button
                type="button"
                onClick={onExploreChapters}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#FFFDF8] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] hover:border-[#EF592A] text-xs font-semibold text-[#24231F] dark:text-[#EAE7DF] transition-colors"
              >
                Explore All Chapters
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsFullscreen((f) => !f)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#28533D] hover:bg-[#1f4230] text-[#FFFDF8] text-xs font-mono font-bold transition-colors"
            >
              {isFullscreen ? 'Exit Full Screen ✕' : 'Full Screen ⛶'}
            </button>

            {!isFullscreen && (
              <button
                type="button"
                onClick={() => setReaderOpen((o) => !o)}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#1C1B18] text-xs font-mono font-bold text-[#4B4943] dark:text-[#C5C2B8] hover:border-[#EF592A] hover:text-[#24231F] dark:hover:text-[#FFFDF8] transition-colors"
              >
                {readerOpen ? 'Collapse ▲' : 'Expand Reader ▼'}
              </button>
            )}
          </div>
        </div>

        {/* Reading Progress Indicator */}
        <div className="flex items-center gap-3 text-[11px] font-mono text-[#4B4943] dark:text-[#C5C2B8]">
          <span className="shrink-0 font-bold text-[#28533D] dark:text-[#88C49F]">
            Progress {progressPercent}%
          </span>
          <div className="flex-1 h-1.5 rounded-full bg-[#FFFDF8]/80 dark:bg-[#1C1B18]/80 overflow-hidden border border-[#28533D]/15">
            <div
              className="h-full bg-[#EF592A] transition-all duration-200"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <span className="shrink-0">
            Pg {currentPage} of {totalPages}
          </span>
        </div>
      </div>

      {readerOpen && (
        <div
          className={
            isFullscreen
              ? 'flex-1 min-h-0 flex flex-col overflow-hidden bg-[#F8F5ED] dark:bg-[#1C1B18] rounded-b-xl'
              : 'flex flex-col'
          }
        >
          {/* Reader Toolbar */}
          <div className="shrink-0 px-3 sm:px-6 py-2.5 bg-[#FAF8F3] dark:bg-[#1E1D1A] border-b border-[#DED9CE] dark:border-[#383630] flex flex-wrap items-center justify-between gap-2.5">
            {/* Prev / Page Indicator / Next */}
            <div className="flex items-center space-x-1.5 sm:space-x-2">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1 || !pdfDoc}
                aria-label="Previous page"
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] disabled:opacity-40 text-xs font-mono font-bold text-[#24231F] dark:text-[#FFFDF8] hover:border-[#EF592A] transition-colors"
              >
                ← Prev
              </button>
              <span className="text-xs font-mono font-bold text-[#24231F] dark:text-[#FFFDF8] px-1.5 whitespace-nowrap">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages || !pdfDoc}
                aria-label="Next page"
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] disabled:opacity-40 text-xs font-mono font-bold text-[#24231F] dark:text-[#FFFDF8] hover:border-[#EF592A] transition-colors"
              >
                Next →
              </button>
            </div>

            {/* Chapter Quick Jumps */}
            <div
              className="flex items-center gap-1.5 overflow-x-auto max-w-full py-1 px-0.5 order-3 lg:order-2 w-full lg:w-auto lg:flex-1 lg:justify-center"
              aria-label="Chapter quick navigation"
            >
              {CHAPTER_JUMPS.map((ch) => (
                <button
                  key={ch.label}
                  type="button"
                  onClick={() => setCurrentPage(ch.page)}
                  disabled={!pdfDoc}
                  className={`shrink-0 min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold whitespace-nowrap transition-colors ${
                    currentPage === ch.page
                      ? 'bg-[#28533D] text-[#FFFDF8]'
                      : 'bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] text-[#69665F] dark:text-[#A09D95] hover:border-[#EF592A]'
                  }`}
                >
                  {ch.label}
                </button>
              ))}
            </div>

            {/* Zoom Controls */}
            <div className="flex items-center space-x-1.5 order-2 lg:order-3">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(75, z - 25))}
                disabled={zoom <= 75 || !pdfDoc}
                aria-label="Zoom out"
                className="w-9 h-9 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] disabled:opacity-40 text-sm font-bold text-[#24231F] dark:text-[#FFFDF8] hover:border-[#EF592A]"
              >
                −
              </button>
              <button
                type="button"
                onClick={() => setZoom(100)}
                title="Reset zoom to Fit"
                className="min-h-[36px] px-2.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] text-xs font-mono font-bold text-[#24231F] dark:text-[#FFFDF8]"
              >
                {zoom}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(200, z + 25))}
                disabled={zoom >= 200 || !pdfDoc}
                aria-label="Zoom in"
                className="w-9 h-9 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] disabled:opacity-40 text-sm font-bold text-[#24231F] dark:text-[#FFFDF8] hover:border-[#EF592A]"
              >
                +
              </button>
            </div>
          </div>

          {/* Protected Reading Mode Canvas Stage with Vertical Scroll Controls */}
          <div
            className={`relative flex flex-col ${
              isFullscreen ? 'flex-1 min-h-0' : ''
            }`}
          >
            <div
              ref={stageRef}
              data-protected-reader-stage
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              style={{ scrollbarGutter: 'stable' }}
              className={`w-full overflow-y-auto overflow-x-auto bg-[#EAE5D8]/70 dark:bg-[#151412] p-2 sm:p-6 pb-20 sm:pb-12 flex flex-col items-center justify-start ${
                isFullscreen ? 'flex-1 min-h-0' : 'max-h-[78vh] min-h-[380px] sm:min-h-[480px]'
              }`}
            >
              {loadingPdf ? (
                <div className="py-20 flex flex-col items-center space-y-3 text-xs font-mono text-[#69665F] dark:text-[#A09D95]">
                  <div className="w-8 h-8 border-2 border-[#28533D] border-t-transparent rounded-full animate-spin" />
                  <span>Preparing your protected 40-page edition...</span>
                </div>
              ) : loadError ? (
                <div className="py-16 px-4 text-center space-y-3 max-w-md">
                  <p className="text-sm font-semibold text-red-700 dark:text-red-300">{loadError}</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={fetchAndOpenPdf}
                      className="min-h-[42px] px-5 py-2.5 rounded-xl bg-[#28533D] hover:bg-[#1f4230] text-[#FFFDF8] text-xs font-bold transition-colors"
                    >
                      Retry Protected Reader
                    </button>
                  </div>
                </div>
              ) : pdfDoc ? (
                <div
                  data-protected-reader-canvas
                  className="relative shrink-0 shadow-2xl rounded-lg overflow-hidden bg-[#FFFDF8] border border-[#DED9CE]"
                >
                  <canvas
                    ref={canvasRef}
                    draggable={false}
                    onDragStart={(e) => e.preventDefault()}
                    onContextMenu={(e) => e.preventDefault()}
                    className="block max-w-none pointer-events-auto"
                  />
                  <DynamicWatermarkLayer
                    viewerUid={viewerUid}
                    purchaseRef={purchaseRef}
                    pageNumber={currentPage}
                  />
                </div>
              ) : null}
            </div>

            {pdfDoc && !loadingPdf && !loadError && (
              <ReaderScrollControls scrollContainerRef={stageRef} />
            )}
          </div>

          {/* Tasteful Protection Notice Footer */}
          <div className="shrink-0 px-4 py-2.5 bg-[#FAF8F3] dark:bg-[#1E1D1A] border-t border-[#DED9CE] dark:border-[#383630] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#69665F] dark:text-[#8E8B83]">
            <span>Protected digital edition • Personal reading access</span>
            <span className="text-[#28533D] dark:text-[#88C49F]">
              Online Reader Mode • Verified Copy
            </span>
          </div>
        </div>
      )}

      <ReaderProtectionModal
        warningType={warningType}
        onClose={() => setWarningType(null)}
      />

      <style jsx>{`
        [data-protected-reader-stage]::-webkit-scrollbar {
          width: 10px;
          height: 10px;
        }
        [data-protected-reader-stage]::-webkit-scrollbar-track {
          background: rgba(222, 217, 206, 0.45);
        }
        [data-protected-reader-stage]::-webkit-scrollbar-thumb {
          background: rgba(40, 83, 61, 0.45);
          border-radius: 9999px;
          border: 2px solid transparent;
          background-clip: content-box;
        }
        [data-protected-reader-stage]::-webkit-scrollbar-thumb:hover {
          background: rgba(239, 89, 42, 0.75);
          border: 2px solid transparent;
          background-clip: content-box;
        }
        @media print {
          [data-protected-reader-stage] {
            display: none !important;
          }
        }
      `}</style>
    </section>
  );
}
