import React, { useEffect } from 'react';

const CONFETTI_PIECES = [
  { left: '8%', delay: '0ms', color: '#EF592A', size: 'w-2 h-3', rotate: '18deg' },
  { left: '16%', delay: '120ms', color: '#28533D', size: 'w-2.5 h-2.5', rotate: '-25deg' },
  { left: '25%', delay: '60ms', color: '#F59E0B', size: 'w-2 h-3', rotate: '40deg' },
  { left: '34%', delay: '180ms', color: '#10B981', size: 'w-2 h-2', rotate: '-15deg' },
  { left: '45%', delay: '90ms', color: '#EF592A', size: 'w-2.5 h-2.5', rotate: '30deg' },
  { left: '55%', delay: '150ms', color: '#3B82F6', size: 'w-2 h-3', rotate: '-35deg' },
  { left: '66%', delay: '40ms', color: '#28533D', size: 'w-2 h-2', rotate: '22deg' },
  { left: '75%', delay: '140ms', color: '#F59E0B', size: 'w-2.5 h-2.5', rotate: '-20deg' },
  { left: '84%', delay: '80ms', color: '#EF592A', size: 'w-2 h-3', rotate: '35deg' },
  { left: '92%', delay: '160ms', color: '#10B981', size: 'w-2 h-2', rotate: '-28deg' },
];

export default function NotesPurchaseSuccessModal({
  isOpen,
  onClose,
  onDownload,
  onExploreChapters,
  downloading,
  downloadProgress,
  purchase,
  paymentOrder,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const paymentRef =
    purchase?.razorpayPaymentId ||
    paymentOrder?.razorpayPaymentId ||
    paymentOrder?.orderId ||
    purchase?.orderId ||
    'Verified';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#1C1B18]/70 dark:bg-black/80 backdrop-blur-sm animate-fadeIn motion-reduce:animate-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notes-success-title"
    >
      <div className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] shadow-2xl p-6 sm:p-8 text-center sdn-modal-scale">
        {/* Subtle decorative ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#28533D]/10 via-[#EF592A]/5 to-transparent dark:from-[#28533D]/25"
        />

        {/* Subtle reduced-motion-safe confetti burst */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-36 overflow-hidden motion-reduce:hidden"
        >
          {CONFETTI_PIECES.map((piece, idx) => (
            <span
              key={idx}
              className={`absolute top-0 rounded-sm opacity-0 sdn-confetti ${piece.size}`}
              style={{
                left: piece.left,
                backgroundColor: piece.color,
                animationDelay: piece.delay,
                transform: `rotate(${piece.rotate})`,
              }}
            />
          ))}
        </div>

        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close confirmation dialog"
          className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-[#69665F] dark:text-[#A09D95] hover:bg-[#F8F5ED] dark:hover:bg-[#1C1B18] transition-colors"
        >
          ✕
        </button>

        {/* Animated Checkmark Emblem */}
        <div className="relative mx-auto mb-5 w-20 h-20 rounded-full bg-[#E4E9DD] dark:bg-[#28382F] border-2 border-[#28533D]/30 dark:border-[#88C49F]/40 flex items-center justify-center shadow-inner">
          <svg
            className="w-10 h-10 text-[#28533D] dark:text-[#88C49F]"
            viewBox="0 0 36 36"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="18"
              cy="18"
              r="16"
              stroke="currentColor"
              strokeWidth="2"
              strokeOpacity="0.25"
            />
            <path
              d="M10.5 18.5L15.5 23.5L26 12.5"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="sdn-check-path motion-reduce:animate-none"
            />
          </svg>
        </div>

        {/* Brand Badge */}
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#88C49F] text-[11px] font-mono font-bold uppercase tracking-wider mb-3">
          <span className="w-2 h-2 rounded-full bg-[#28533D] dark:bg-[#88C49F]" />
          <span>AlgoMania Official Purchase</span>
        </div>

        {/* Required Celebration Copy */}
        <h2
          id="notes-success-title"
          className="text-2xl sm:text-3xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8] tracking-tight"
        >
          Congratulations!
        </h2>
        <p className="mt-1.5 text-base sm:text-lg font-semibold text-[#28533D] dark:text-[#88C49F]">
          Your Complete System Design Playbook Is Unlocked!
        </p>
        <p className="mt-2 text-xs sm:text-sm text-[#69665F] dark:text-[#A09D95]">
          Thank you for choosing AlgoMania. Your purchase was successfully verified.
        </p>

        {/* Verified Receipt Details */}
        <div className="mt-5 p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] text-left space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[#69665F] dark:text-[#8E8B83]">Product</span>
            <span className="font-semibold text-[#24231F] dark:text-[#FFFDF8] text-right">
              AlgoMania Premium System Design Playbook
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[#69665F] dark:text-[#8E8B83]">Amount Paid</span>
            <span className="font-mono font-bold text-[#28533D] dark:text-[#88C49F]">
              ₹15
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[#69665F] dark:text-[#8E8B83]">Payment Reference</span>
            <span className="font-mono font-semibold text-[#24231F] dark:text-[#EAE7DF] break-all text-right">
              {paymentRef}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[#69665F] dark:text-[#8E8B83]">Status</span>
            <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#88C49F] font-mono font-bold text-[11px]">
              Verified &amp; Unlocked
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-6 space-y-2.5">
          <button
            type="button"
            onClick={onDownload}
            disabled={downloading}
            className="w-full min-h-[46px] px-5 py-3 rounded-xl bg-[#28533D] hover:bg-[#1f4230] disabled:opacity-60 text-[#FFFDF8] text-sm font-bold shadow-sm transition-all hover:scale-[1.01] active:scale-[0.99] motion-reduce:transform-none flex items-center justify-center space-x-2"
          >
            {downloading ? (
              <>
                <span className="w-4 h-4 border-2 border-[#FFFDF8]/40 border-t-[#FFFDF8] rounded-full animate-spin" />
                <span>
                  {downloadProgress !== null
                    ? `Downloading (${downloadProgress}%)`
                    : 'Preparing PDF...'}
                </span>
              </>
            ) : (
              <>
                <span>Download Complete PDF</span>
                <span>↓</span>
              </>
            )}
          </button>

          <div className="flex flex-col sm:flex-row gap-2.5">
            {onExploreChapters && (
              <button
                type="button"
                onClick={onExploreChapters}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] hover:border-[#28533D] text-[#24231F] dark:text-[#EAE7DF] text-xs font-semibold transition-colors"
              >
                Explore All Chapters
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FFFDF8] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] hover:border-[#EF592A] text-[#24231F] dark:text-[#EAE7DF] text-xs font-semibold transition-colors"
            >
              Continue Learning
            </button>
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes sdnScaleIn {
          from {
            opacity: 0;
            transform: scale(0.94) translateY(8px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }
        @keyframes sdnCheckDraw {
          from {
            stroke-dasharray: 40;
            stroke-dashoffset: 40;
          }
          to {
            stroke-dasharray: 40;
            stroke-dashoffset: 0;
          }
        }
        @keyframes sdnConfettiFall {
          0% {
            opacity: 0;
            transform: translateY(-10px) rotate(0deg);
          }
          18% {
            opacity: 0.95;
          }
          100% {
            opacity: 0;
            transform: translateY(130px) rotate(220deg);
          }
        }
        .sdn-modal-scale {
          animation: sdnScaleIn 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .sdn-check-path {
          stroke-dasharray: 40;
          stroke-dashoffset: 0;
          animation: sdnCheckDraw 0.45s ease-out 0.1s backwards;
        }
        .sdn-confetti {
          animation: sdnConfettiFall 1.35s cubic-bezier(0.2, 0.7, 0.3, 1) forwards;
        }
        @media (prefers-reduced-motion: reduce) {
          .sdn-modal-scale,
          .sdn-check-path,
          .sdn-confetti {
            animation: none !important;
          }
        }
      `}</style>
    </div>
  );
}
