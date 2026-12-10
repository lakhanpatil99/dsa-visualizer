import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  PROMO_POPUP_DELAY_MS,
  markPromoDismissed,
  readPromoDismissed,
  shouldShowAcademyPromo,
} from '../../../lib/webinars/promoPopupPolicy';

const HIGHLIGHTS = [
  'Live interactive sessions',
  'Practical automation projects',
  'Upcoming webinar schedule',
  'Official participation certificates for eligible attendees',
  'Affordable entry starting at ₹39 (subject to published webinar price)',
];

export default function AutomationAcademyPromoModal() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const closeBtnRef = useRef(null);
  const previousFocusRef = useRef(null);

  const dismiss = useCallback(() => {
    if (typeof window !== 'undefined') {
      markPromoDismissed(window.sessionStorage);
    }
    setOpen(false);
    if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
      try {
        previousFocusRef.current.focus();
      } catch {}
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !router?.isReady) return undefined;

    const alreadyDismissed = readPromoDismissed(window.sessionStorage);
    const hasBlockingModal = Boolean(
      document.querySelector('[role="dialog"][aria-modal="true"]')
    );

    if (
      !shouldShowAcademyPromo({
        pathname: router.pathname,
        sessionDismissed: alreadyDismissed,
        hasBlockingModal,
      })
    ) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      const stillDismissed = readPromoDismissed(window.sessionStorage);
      const modalOpenNow = Boolean(
        document.querySelector('[role="dialog"][aria-modal="true"]')
      );
      if (
        shouldShowAcademyPromo({
          pathname: router.pathname,
          sessionDismissed: stillDismissed,
          hasBlockingModal: modalOpenNow,
        })
      ) {
        previousFocusRef.current = document.activeElement;
        // Mark session seen upon display so route transitions do not reopen it
        markPromoDismissed(window.sessionStorage);
        setOpen(true);
      }
    }, PROMO_POPUP_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [router?.isReady, router?.pathname]);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return undefined;

    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 50);

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        dismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, dismiss]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="academy-promo-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="relative w-full max-w-xl rounded-3xl overflow-hidden bg-[#12110E] text-[#FFFDF8] border border-[#F15A29]/45 shadow-[0_24px_64px_-12px_rgba(241,90,41,0.35)]">
        {/* Top Ambient Lighting */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full bg-[#F15A29]/25 blur-3xl"
        />

        {/* Close Button */}
        <button
          ref={closeBtnRef}
          type="button"
          onClick={dismiss}
          aria-label="Close Automation Academy popup"
          className="absolute top-3.5 right-3.5 z-20 inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#1E1C17]/90 hover:bg-[#F15A29] text-[#FFFDF8] border border-[#3E382F] transition-colors cursor-pointer"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>

        {/* Cropped Visual Header Banner */}
        <div className="relative h-36 sm:h-40 w-full overflow-hidden bg-[#1B1510] border-b border-[#2D2922]">
          <img
            src="/images/automation-academy-banner.png"
            alt="AlgoMania Automation Academy workflow illustration"
            width={1672}
            height={941}
            className="w-full h-full object-cover select-none pointer-events-none"
            style={{
              objectPosition: '94% 44%',
              transform: 'scale(1.6)',
              transformOrigin: '88% 45%',
            }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#12110E] via-[#12110E]/55 to-transparent"
          />
          <div className="absolute bottom-3 left-5 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F15A29]/20 border border-[#F15A29]/50 text-[#FF8A5C] text-[10px] font-mono font-bold uppercase tracking-widest">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F15A29] animate-pulse motion-reduce:animate-none" />
            AlgoMania Automation Academy
          </div>
        </div>

        {/* Modal Body */}
        <div className="relative p-6 sm:p-7 space-y-5">
          <div className="space-y-2">
            <h2
              id="academy-promo-title"
              className="text-xl sm:text-2xl font-serif font-bold leading-snug text-[#FFFDF8]"
            >
              Build Real-World Automation Skills with AlgoMania
            </h2>
            <p className="text-xs sm:text-sm text-[#D6D0C4] leading-relaxed">
              Join live, practical automation masterclasses. Learn by building real workflows, understand industry tools, and earn official certificates when you complete eligible sessions.
            </p>
          </div>

          <ul className="space-y-2 text-xs text-[#EAE4D7]">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span className="text-[#F15A29] font-bold shrink-0">✓</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>

          {/* CTAs */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
            <Link
              href="/webinars"
              onClick={dismiss}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#F15A29] hover:bg-[#d94d20] text-white text-xs sm:text-sm font-bold shadow-lg shadow-[#F15A29]/25 transition-colors text-center"
            >
              <span>Explore Upcoming Webinars</span>
              <span aria-hidden="true">→</span>
            </Link>
            <button
              type="button"
              onClick={dismiss}
              className="px-4 py-3 rounded-xl bg-[#1E1C17] hover:bg-[#29261F] border border-[#38332A] text-[#D6D0C4] text-xs font-mono font-semibold cursor-pointer transition-colors"
            >
              Maybe Later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
