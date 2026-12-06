import React, { useState, useEffect, useRef, useCallback } from 'react';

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
  onDownload,
  downloading,
  downloadProgress,
  onExploreChapters,
}) {
  const [readerOpen, setReaderOpen] = useState(true);
  const [loadingPdf, setLoadingPdf] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [pdfDoc, setPdfDoc] = useState(null);
  const [fallbackBlobUrl, setFallbackBlobUrl] = useState('');
  const [totalPages, setTotalPages] = useState(40);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const renderTaskRef = useRef(null);
  const touchStartRef = useRef(null);

  const fetchAndOpenPdf = useCallback(async () => {
    setLoadingPdf(true);
    setLoadError('');
    try {
      const token = await getFreshToken(false);
      const linkRes = await fetch('/api/system-design-notes/download', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const linkData = await linkRes.json();
      if (!linkRes.ok || !linkData.success || !linkData.downloadUrl) {
        throw new Error(linkData.message || 'Unable to authorize PDF reader.');
      }

      const inlineUrl = `${linkData.downloadUrl}&inline=1`;
      const fileRes = await fetch(inlineUrl);
      if (!fileRes.ok) {
        throw new Error('Failed to retrieve unlocked playbook.');
      }

      const arrayBuffer = await fileRes.arrayBuffer();
      const blobUrl = window.URL.createObjectURL(
        new Blob([arrayBuffer], { type: 'application/pdf' })
      );
      setFallbackBlobUrl(blobUrl);

      const pdfjsLib = await loadPdfJs();
      if (pdfjsLib) {
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
        const doc = await loadingTask.promise;
        setPdfDoc(doc);
        setTotalPages(doc.numPages || 40);
      } else {
        setPdfDoc(null);
      }
    } catch (err) {
      setLoadError(err.message || 'Could not load inline reader.');
    } finally {
      setLoadingPdf(false);
    }
  }, [getFreshToken]);

  useEffect(() => {
    fetchAndOpenPdf();
  }, [fetchAndOpenPdf]);

  useEffect(() => {
    return () => {
      if (fallbackBlobUrl) {
        window.URL.revokeObjectURL(fallbackBlobUrl);
      }
    };
  }, [fallbackBlobUrl]);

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
      const availableWidth = Math.max(260, stageRef.current.clientWidth - 24);
      const fitScale = Math.min(1.6, availableWidth / baseViewport.width);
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
    if (readerOpen && pdfDoc) {
      renderPage();
    }
  }, [readerOpen, pdfDoc, renderPage]);

  useEffect(() => {
    if (!readerOpen || !pdfDoc) return;
    const onResize = () => renderPage();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [readerOpen, pdfDoc, renderPage]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setIsFullscreen(false);
      else if (e.key === 'ArrowRight') setCurrentPage((p) => Math.min(totalPages, p + 1));
      else if (e.key === 'ArrowLeft') setCurrentPage((p) => Math.max(1, p - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen, totalPages]);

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

  const wrapperClass = isFullscreen
    ? 'fixed inset-0 z-70 bg-[#1C1B18]/95 backdrop-blur-sm flex flex-col p-3 sm:p-6 overflow-hidden'
    : 'rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border-2 border-[#28533D]/40 dark:border-[#88C49F]/40 shadow-lg overflow-hidden';

  return (
    <section aria-label="Unlocked System Design Playbook Reader" className={wrapperClass}>
      {/* Reader Header */}
      <div className="px-4 sm:px-6 py-4 bg-[#E4E9DD]/70 dark:bg-[#28382F]/80 border-b border-[#28533D]/20 dark:border-[#383630] flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center space-x-2 text-[11px] font-mono font-bold uppercase tracking-wider text-[#28533D] dark:text-[#88C49F]">
            <span className="w-2 h-2 rounded-full bg-[#28533D] dark:bg-[#88C49F]" />
            <span>Unlocked • Complete {totalPages}-Page Playbook</span>
          </div>
          <h2 className="text-lg sm:text-2xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
            AlgoMania High-Load System Design Playbook (Full Edition)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onDownload}
            disabled={downloading}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#28533D] hover:bg-[#1f4230] disabled:opacity-60 text-[#FFFDF8] text-xs font-bold transition-all flex items-center space-x-1.5"
          >
            <span>
              {downloading
                ? downloadProgress !== null
                  ? `Downloading (${downloadProgress}%)`
                  : 'Preparing...'
                : 'Download Complete PDF ↓'}
            </span>
          </button>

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
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#FFFDF8] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] hover:border-[#EF592A] text-xs font-mono font-bold text-[#24231F] dark:text-[#EAE7DF] transition-colors"
          >
            {isFullscreen ? 'Exit Full Screen ✕' : 'Full Screen ⛶'}
          </button>

          {!isFullscreen && (
            <button
              type="button"
              onClick={() => setReaderOpen((o) => !o)}
              className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-mono font-bold text-[#69665F] dark:text-[#A09D95] hover:text-[#24231F] dark:hover:text-[#FFFDF8]"
            >
              {readerOpen ? 'Collapse ▲' : 'Open Reader ▼'}
            </button>
          )}
        </div>
      </div>

      {readerOpen && (
        <div className={isFullscreen ? 'flex-1 flex flex-col overflow-hidden bg-[#F8F5ED] dark:bg-[#1C1B18] rounded-b-xl' : ''}>
          {/* Navigation & Zoom Controls */}
          <div className="px-4 sm:px-6 py-3 bg-[#FAF8F3] dark:bg-[#1E1D1A] border-b border-[#DED9CE] dark:border-[#383630] flex flex-wrap items-center justify-between gap-2">
            {/* Page Controls */}
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1 || !pdfDoc}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] disabled:opacity-40 text-xs font-mono font-bold text-[#24231F] dark:text-[#FFFDF8] hover:border-[#EF592A] transition-colors"
              >
                ← Prev
              </button>
              <span className="text-xs font-mono font-bold text-[#24231F] dark:text-[#FFFDF8] px-1">
                Page {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages || !pdfDoc}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] disabled:opacity-40 text-xs font-mono font-bold text-[#24231F] dark:text-[#FFFDF8] hover:border-[#EF592A] transition-colors"
              >
                Next →
              </button>
            </div>

            {/* Chapter Quick Jumps */}
            <div className="flex items-center gap-1 overflow-x-auto max-w-full py-1">
              {CHAPTER_JUMPS.map((ch) => (
                <button
                  key={ch.label}
                  type="button"
                  onClick={() => setCurrentPage(ch.page)}
                  disabled={!pdfDoc}
                  className={`px-2 py-1 rounded text-[11px] font-mono font-bold whitespace-nowrap transition-colors ${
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
            <div className="flex items-center space-x-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(75, z - 25))}
                disabled={zoom <= 75 || !pdfDoc}
                aria-label="Zoom out"
                className="w-9 h-9 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] disabled:opacity-40 text-sm font-bold"
              >
                −
              </button>
              <button
                type="button"
                onClick={() => setZoom(100)}
                className="min-h-[36px] px-2.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] text-xs font-mono font-bold"
              >
                {zoom}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(200, z + 25))}
                disabled={zoom >= 200 || !pdfDoc}
                aria-label="Zoom in"
                className="w-9 h-9 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] disabled:opacity-40 text-sm font-bold"
              >
                +
              </button>
            </div>
          </div>

          {/* Reader Canvas / Fallback Stage */}
          <div
            ref={stageRef}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className={`w-full overflow-auto bg-[#EAE5D8]/60 dark:bg-[#151412] p-3 sm:p-6 flex flex-col items-center justify-start ${
              isFullscreen ? 'flex-1' : 'max-h-[78vh] min-h-[420px]'
            }`}
          >
            {loadingPdf ? (
              <div className="py-20 flex flex-col items-center space-y-3 text-xs font-mono text-[#69665F] dark:text-[#A09D95]">
                <div className="w-8 h-8 border-2 border-[#28533D] border-t-transparent rounded-full animate-spin" />
                <span>Decrypting &amp; loading all 40 pages securely...</span>
              </div>
            ) : loadError ? (
              <div className="py-16 text-center space-y-3 max-w-md">
                <p className="text-sm font-semibold text-red-700 dark:text-red-300">{loadError}</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={fetchAndOpenPdf}
                    className="px-4 py-2 rounded-xl bg-[#28533D] text-[#FFFDF8] text-xs font-bold"
                  >
                    Retry Reader
                  </button>
                  <button
                    type="button"
                    onClick={onDownload}
                    className="px-4 py-2 rounded-xl border border-[#DED9CE] text-xs font-bold"
                  >
                    Download PDF Instead
                  </button>
                </div>
              </div>
            ) : pdfDoc ? (
              <div className="shadow-2xl rounded-lg overflow-hidden bg-[#FFFDF8] border border-[#DED9CE]">
                <canvas ref={canvasRef} className="block max-w-none" />
              </div>
            ) : fallbackBlobUrl ? (
              <div className="w-full space-y-3">
                <iframe
                  src={fallbackBlobUrl}
                  title="AlgoMania System Design Playbook PDF"
                  className="w-full h-[65vh] rounded-xl border border-[#DED9CE] bg-white"
                />
                <p className="text-center text-xs text-[#69665F] dark:text-[#A09D95]">
                  On mobile browsers that do not scroll multi-page embedded PDFs, tap{' '}
                  <button type="button" onClick={onDownload} className="font-bold underline text-[#28533D]">
                    Download Complete PDF
                  </button>{' '}
                  for full offline reading.
                </p>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
