import React, { useEffect, useRef } from 'react';

function ConfettiCanvas({ active }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!active || typeof window === 'undefined') return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }

    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const dpr = window.devicePixelRatio || 1;
    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const colors = ['#F15A29', '#0B3018', '#F59E0B', '#10B981', '#F7F3EB'];
    const particles = Array.from({ length: 75 }, () => ({
      x: window.innerWidth * (0.2 + Math.random() * 0.6),
      y: window.innerHeight * (0.25 + Math.random() * 0.15),
      vx: (Math.random() - 0.5) * 11,
      vy: -(Math.random() * 9 + 4),
      size: 6 + Math.random() * 6,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.25,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 1,
    }));

    let frameId = null;
    let frame = 0;

    const tick = () => {
      frame += 1;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      let alive = false;
      for (const p of particles) {
        p.vy += 0.26;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        if (frame > 45) {
          p.alpha = Math.max(0, p.alpha - 0.018);
        }
        if (p.alpha > 0.02 && p.y < window.innerHeight + 40) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
          ctx.restore();
        }
      }

      if (alive && frame < 160) {
        frameId = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    window.addEventListener('resize', resize);

    return () => {
      if (frameId) window.cancelAnimationFrame(frameId);
      window.removeEventListener('resize', resize);
    };
  }, [active]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 w-full h-full motion-reduce:hidden"
    />
  );
}

export default function UnlockSuccessCelebration({
  isOpen,
  onClose,
  onDownloadNow,
  onGoToDownloads,
  downloading = false,
  product,
  purchase,
  paymentOrder,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape' && typeof onClose === 'function') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const orderId =
    purchase?.razorpayOrderId ||
    paymentOrder?.razorpayOrderId ||
    purchase?.orderId ||
    paymentOrder?.orderId ||
    'Verified';
  const paymentId =
    purchase?.razorpayPaymentId ||
    paymentOrder?.razorpayPaymentId ||
    'Confirmed';
  const amountInr =
    typeof purchase?.amountPaise === 'number'
      ? Math.round(purchase.amountPaise / 100)
      : product?.amountInr || 30;
  const formattedDate = new Date(
    purchase?.unlockedAt || paymentOrder?.capturedAt || Date.now()
  ).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#0B3018]/75 dark:bg-black/80 backdrop-blur-sm animate-fadeIn motion-reduce:animate-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unlock-celebration-heading"
    >
      <ConfettiCanvas active={isOpen} />

      <div className="relative z-20 w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl bg-[#F7F3EB] dark:bg-[#1E1D19] border border-[#DED9CE] dark:border-[#383630] shadow-2xl p-6 sm:p-8 text-center">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close celebration modal"
          className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-[#69665F] dark:text-[#A09D95] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
        >
          ✕
        </button>

        {/* Animated Checkmark */}
        <div className="mx-auto mb-5 w-20 h-20 rounded-full bg-[#0B3018]/10 dark:bg-[#28382F] border-2 border-[#0B3018]/30 dark:border-[#88C49F]/40 flex items-center justify-center">
          <svg
            className="w-11 h-11 text-[#0B3018] dark:text-[#88C49F]"
            viewBox="0 0 36 36"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="18" cy="18" r="16" stroke="currentColor" strokeWidth="2" strokeOpacity="0.25" />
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

        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0B3018]/10 dark:bg-[#28382F] text-[#0B3018] dark:text-[#88C49F] text-[11px] font-mono font-bold uppercase tracking-wider mb-3">
          <span className="w-2 h-2 rounded-full bg-[#F15A29]" />
          Instant Access Unlocked
        </span>

        <h2
          id="unlock-celebration-heading"
          className="text-2xl sm:text-3xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]"
        >
          Congratulations! Unlocked
        </h2>
        <p className="mt-2 text-xs sm:text-sm text-[#57544D] dark:text-[#B8B3A8]">
          Your payment succeeded cleanly. Your private download is ready now and saved in your account.
        </p>

        {/* Receipt Card */}
        <div className="mt-6 rounded-2xl bg-white dark:bg-[#26241F] border border-[#DED9CE] dark:border-[#3A3730] p-4 sm:p-5 text-left space-y-2.5 text-xs">
          <div className="flex items-center justify-between border-b border-[#EFECE4] dark:border-[#34312B] pb-2">
            <span className="font-mono uppercase tracking-wider text-[10px] text-[#69665F] dark:text-[#A09D95]">
              Payment Receipt
            </span>
            <span className="font-mono font-bold text-[#0B3018] dark:text-[#88C49F]">
              PAID • Rs. {amountInr}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-[#69665F] dark:text-[#A09D95]">Product</span>
            <span className="font-semibold text-[#24231F] dark:text-[#FFFDF8] text-right">
              {product?.name || purchase?.productName}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-[#69665F] dark:text-[#A09D95]">Order ID</span>
            <span className="font-mono text-[11px] text-[#24231F] dark:text-[#EAE7DF] break-all text-right">
              {orderId}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-[#69665F] dark:text-[#A09D95]">Payment ID</span>
            <span className="font-mono text-[11px] text-[#24231F] dark:text-[#EAE7DF] break-all text-right">
              {paymentId}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-[#69665F] dark:text-[#A09D95]">Date</span>
            <span className="font-mono text-[11px] text-[#24231F] dark:text-[#EAE7DF]">
              {formattedDate}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onDownloadNow}
            disabled={downloading}
            className="flex-1 py-3.5 px-5 rounded-xl bg-[#F15A29] hover:bg-[#dc4c1e] text-white font-bold text-sm shadow-lg shadow-[#F15A29]/25 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60"
          >
            {downloading ? 'Preparing download...' : 'Download now'}
          </button>
          <button
            type="button"
            onClick={onGoToDownloads}
            className="sm:w-auto py-3.5 px-5 rounded-xl bg-[#0B3018] hover:bg-[#144727] text-white font-semibold text-sm transition-colors"
          >
            Go to my downloads
          </button>
        </div>
      </div>
    </div>
  );
}
