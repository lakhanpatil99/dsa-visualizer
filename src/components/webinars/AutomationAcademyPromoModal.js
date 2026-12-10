import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  PROMO_POPUP_DELAY_MS,
  markPromoDismissed,
  readPromoDismissed,
  shouldShowAcademyPromo,
} from '../../../lib/webinars/promoPopupPolicy';

const PROMO_VISUAL_SRC = '/images/automation-academy-visual.jpg';

const HIGHLIGHTS = [
  'Live interactive sessions via Meet or Zoom',
  'Practical automation workflows & real projects',
  'Upcoming webinar schedule managed transparently',
  'Official participation certificates for eligible attendees',
  'Starting at ₹39 (subject to published webinar price)',
];

export default function AutomationAcademyPromoModal() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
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

    // Preload lightweight 67KB visual during the 11.5s browse delay so opening is instant
    let cancelled = false;
    const preloader = new window.Image();
    preloader.onload = () => {
      if (!cancelled) setImgFailed(false);
    };
    preloader.onerror = () => {
      if (!cancelled) setImgFailed(true);
    };
    preloader.src = PROMO_VISUAL_SRC;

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
        markPromoDismissed(window.sessionStorage);
        setOpen(true);
      }
    }, PROMO_POPUP_DELAY_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [router?.isReady, router?.pathname]);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return undefined;

    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 60);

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
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="academy-promo-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      {/* Outer wrapper clips decorative glow cleanly so zero horizontal scrollbars appear */}
      <div className="relative w-full max-w-[94vw] sm:max-w-lg md:max-w-3xl overflow-hidden rounded-3xl bg-[#12110E] text-[#FFFDF8] border border-[#F15A29]/45 shadow-[0_24px_70px_-12px_rgba(241,90,41,0.38)]">
        {/* Ambient Orange Rim Glow (safely clipped inside outer overflow-hidden container) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full bg-[#F15A29]/20 blur-3xl"
        />

        {/* Accessible Close Button */}
        <button
          ref={closeBtnRef}
          type="button"
          onClick={dismiss}
          aria-label="Close Automation Academy popup"
          className="absolute top-3 right-3 sm:top-4 sm:right-4 z-30 inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#1F1C16]/95 hover:bg-[#F15A29] text-[#FFFDF8] border border-[#3E382F] shadow-md transition-colors cursor-pointer"
        >
          <svg
            className="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            aria-hidden="true"
          >
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>

        {/* Scrollable inner surface handles compact phones with zero X overflow */}
        <div className="relative max-h-[88vh] overflow-y-auto overflow-x-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12">
            {/* Left / Top Visual Panel */}
            <div className="md:col-span-5 relative bg-[#1A130D] overflow-hidden border-b md:border-b-0 md:border-r border-[#2E271E]">
              <div className="h-44 sm:h-52 md:h-full md:min-h-[340px] w-full relative">
                {!imgFailed ? (
                  <img
                    src={PROMO_VISUAL_SRC}
                    alt="AlgoMania Automation Academy workflow preview"
                    width={696}
                    height={522}
                    loading="eager"
                    decoding="async"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover object-center select-none pointer-events-none"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#23140A] via-[#17120E] to-[#0B3018]/60">
                    <div className="w-12 h-12 rounded-2xl bg-[#F15A29]/20 border border-[#F15A29]/50 flex items-center justify-center text-[#FF8A5C] mb-3">
                      <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="6" cy="6" r="3" />
                        <circle cx="18" cy="18" r="3" />
                        <circle cx="18" cy="6" r="3" />
                        <path d="M8.6 7.5 15.4 16.5M8.8 6H15" />
                      </svg>
                    </div>
                    <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#FF8A5C]">
                      Live Automation Studio
                    </p>
                    <p className="mt-1 text-sm font-serif font-bold text-[#FFFDF8]">
                      n8n • AI Agents • Gmail • Sheets
                    </p>
                  </div>
                )}

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12110E] via-[#12110E]/25 to-transparent"
                />
                <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#12110E]/90 border border-[#F15A29]/50 text-[#FF8A5C] text-[10px] font-mono font-bold uppercase tracking-wider">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#F15A29] animate-pulse motion-reduce:animate-none" />
                    Live Webinars
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-[#0B3018]/90 border border-[#28533D] text-[#A8DFBC] text-[10px] font-mono font-bold">
                    n8n • AI • Gmail • Sheets
                  </span>
                </div>
              </div>
            </div>

            {/* Right / Bottom Content Column */}
            <div className="md:col-span-7 p-4 sm:p-6 md:p-7 flex flex-col justify-between space-y-4 sm:space-y-5">
              <div className="space-y-2.5 pr-8">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F15A29]/15 border border-[#F15A29]/40 text-[#FF8A5C] text-[10px] font-mono font-bold uppercase tracking-widest">
                  AlgoMania Automation Academy
                </div>

                <h2
                  id="academy-promo-title"
                  className="text-lg sm:text-2xl font-serif font-bold leading-snug text-[#FFFDF8]"
                >
                  Build Real-World Automation Skills with AlgoMania
                </h2>

                <p className="text-xs sm:text-sm text-[#D6D0C4] leading-relaxed">
                  Join live, practical automation masterclasses. Learn by building real workflows, understand industry tools, and earn official certificates when you complete eligible sessions.
                </p>
              </div>

              <ul className="space-y-1.5 sm:space-y-2 text-xs text-[#EAE4D7]">
                {HIGHLIGHTS.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="text-[#F15A29] font-bold shrink-0">✓</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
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
      </div>
    </div>
  );
}
