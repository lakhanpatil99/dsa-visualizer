import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import {
  PROMO_CAMPAIGNS,
  getNextPromoDelayMs,
  isPromoRouteExcluded,
  readPromoDismissed,
  readPromoState,
  recordPromoCampaignClick,
  scheduleNextPromoImpression,
  selectNextPromoCampaign,
  shouldShowAcademyPromo,
} from '../../../lib/webinars/promoPopupPolicy';
import { useHidePurchasesInApp } from '../../../lib/platform/appShell';

export default function AutomationAcademyPromoModal() {
  const hidePurchasesInApp = useHidePurchasesInApp();
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;

  const [open, setOpen] = useState(false);
  const [activeCampaign, setActiveCampaign] = useState(PROMO_CAMPAIGNS[0]);
  const [imgFailed, setImgFailed] = useState(false);
  const [scheduleEpoch, setScheduleEpoch] = useState(0);
  const closeBtnRef = useRef(null);
  const previousFocusRef = useRef(null);

  // Closing ("Maybe Later", "✕", Escape, outside click) waits 40s / 55s / 90s before next campaign
  const handleDismiss = useCallback(() => {
    if (typeof window !== 'undefined') {
      scheduleNextPromoImpression(window.sessionStorage, Date.now());
    }
    setOpen(false);
    setScheduleEpoch((n) => n + 1);
    if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
      try {
        previousFocusRef.current.focus();
      } catch {}
    }
  }, []);

  // Clicking anywhere on the active ad redirects immediately to that feature's page
  const handleInstantNavigate = useCallback(() => {
    const campaign = activeCampaign || PROMO_CAMPAIGNS[0];
    if (typeof window !== 'undefined') {
      recordPromoCampaignClick(window.sessionStorage, campaign.id, Date.now());
    }
    setOpen(false);
    setScheduleEpoch((n) => n + 1);
    routerRef.current.push(campaign.href);
  }, [activeCampaign]);

  const isReady = router?.isReady;
  const pathname = router?.pathname;

  // Close any already-open promo modal immediately when entering an excluded route (e.g. /labs/system-design)
  useEffect(() => {
    if (pathname && isPromoRouteExcluded(pathname) && open) {
      setOpen(false);
    }
  }, [pathname, open]);

  useEffect(() => {
    if (hidePurchasesInApp && open) {
      setOpen(false);
    }
  }, [hidePurchasesInApp, open]);

  useEffect(() => {
    if (typeof window === 'undefined' || !isReady || !pathname || open || hidePurchasesInApp) return undefined;

    if (isPromoRouteExcluded(pathname)) {
      return undefined;
    }

    const delayMs = getNextPromoDelayMs(window.sessionStorage, Date.now(), pathname);
    if (delayMs === null) {
      return undefined;
    }

    const currentState = readPromoState(window.sessionStorage);
    const nextCampaign = selectNextPromoCampaign(currentState, pathname);
    if (!nextCampaign) {
      return undefined;
    }

    // Warm the next campaign's target page bundle & optimized image during wait window for instant navigation
    if (typeof routerRef.current?.prefetch === 'function') {
      routerRef.current.prefetch(nextCampaign.href).catch(() => {});
    }

    let cancelled = false;
    setImgFailed(false);
    const preloader = new window.Image();
    preloader.onload = () => {
      if (!cancelled) setImgFailed(false);
    };
    preloader.onerror = () => {
      if (!cancelled) setImgFailed(true);
    };
    preloader.src = nextCampaign.imageSrc;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const permanentlyDismissed = readPromoDismissed(window.sessionStorage);
      const modalOpenNow = Boolean(
        document.querySelector('[role="dialog"][aria-modal="true"]')
      );
      if (
        shouldShowAcademyPromo({
          pathname,
          sessionDismissed: permanentlyDismissed,
          hasBlockingModal: modalOpenNow,
        })
      ) {
        setActiveCampaign(nextCampaign);
        previousFocusRef.current = document.activeElement;
        setOpen(true);
      }
    }, delayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isReady, pathname, scheduleEpoch, open, hidePurchasesInApp]);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return undefined;

    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 50);

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, handleDismiss]);

  if (hidePurchasesInApp || !open || !activeCampaign) return null;

  const isSquarePoster = activeCampaign.imageLayout === 'square';
  const accentIsGreen = activeCampaign.accentTheme === 'dark_emerald';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-xs transition-opacity duration-200 motion-reduce:transition-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="algomania-promo-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleDismiss();
      }}
    >
      {/* Clickable Ad Card -> instant zero-delay navigation to campaign.href */}
      <div
        onClick={handleInstantNavigate}
        className={`group relative w-full max-w-[94vw] sm:max-w-lg ${
          isSquarePoster ? 'md:max-w-4xl' : 'md:max-w-3xl'
        } overflow-hidden rounded-3xl bg-[#12110E] text-[#FFFDF8] border ${
          accentIsGreen
            ? 'border-[#3B7A57]/60 hover:border-[#5CA87E] shadow-[0_24px_70px_-12px_rgba(40,83,61,0.45)]'
            : 'border-[#F15A29]/45 hover:border-[#F15A29]/85 shadow-[0_24px_70px_-12px_rgba(241,90,41,0.38)]'
        } transition-all duration-200 motion-reduce:transition-none cursor-pointer text-left animate-[fadeIn_0.22s_ease-out] motion-reduce:animate-none`}
      >
        {/* Ambient Lighting */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full blur-3xl ${
            accentIsGreen ? 'bg-[#28533D]/30' : 'bg-[#F15A29]/20'
          }`}
        />

        {/* Accessible Close Button (stops propagation so closing never navigates) */}
        <button
          ref={closeBtnRef}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleDismiss();
          }}
          aria-label="Close promotional popup"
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

        {/* Scrollable inner wrapper keeps mobile view crisp with zero horizontal scroll */}
        <div className="relative max-h-[88vh] overflow-y-auto overflow-x-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12">
            {/* Left / Top Visual Column (Unclipped aspect-square for 2160x2160 posters, 4:3 cover for webinars) */}
            <div
              className={`${
                isSquarePoster ? 'md:col-span-6' : 'md:col-span-5'
              } relative overflow-hidden border-b md:border-b-0 md:border-r border-[#2E271E] flex items-center justify-center`}
              style={{ backgroundColor: activeCampaign.posterBg || '#1A130D' }}
            >
              <div
                className={`w-full relative ${
                  isSquarePoster
                    ? 'aspect-square max-h-[260px] sm:max-h-[300px] md:max-h-none md:h-full'
                    : 'h-44 sm:h-52 md:h-full md:min-h-[340px]'
                }`}
              >
                {!imgFailed ? (
                  <img
                    src={activeCampaign.imageSrc}
                    alt={activeCampaign.imageAlt}
                    width={isSquarePoster ? 800 : 696}
                    height={isSquarePoster ? 800 : 522}
                    loading="eager"
                    decoding="sync"
                    onError={() => setImgFailed(true)}
                    className={`w-full h-full transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transform-none select-none pointer-events-none ${
                      isSquarePoster ? 'object-contain object-center' : 'object-cover object-center'
                    }`}
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#23140A] via-[#17120E] to-[#0B3018]/60">
                    <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#FF8A5C]">
                      {activeCampaign.badge}
                    </p>
                    <p className="mt-1 text-sm font-serif font-bold text-[#FFFDF8]">
                      {activeCampaign.headline}
                    </p>
                  </div>
                )}

                {!isSquarePoster && (
                  <>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12110E] via-[#12110E]/25 to-transparent"
                    />
                    <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
                      {activeCampaign.footerBadges.map((b) => (
                        <span
                          key={b.text}
                          className={
                            b.tone === 'orange'
                              ? 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#12110E]/90 border border-[#F15A29]/50 text-[#FF8A5C] text-[10px] font-mono font-bold uppercase tracking-wider'
                              : 'px-2.5 py-1 rounded-lg bg-[#0B3018]/90 border border-[#28533D] text-[#A8DFBC] text-[10px] font-mono font-bold'
                          }
                        >
                          {b.tone === 'orange' && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#F15A29] animate-pulse motion-reduce:animate-none" />
                          )}
                          {b.text}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Right / Bottom Copy & CTA Column */}
            <div
              className={`${
                isSquarePoster ? 'md:col-span-6' : 'md:col-span-7'
              } p-4 sm:p-6 md:p-7 flex flex-col justify-between space-y-4 sm:space-y-5`}
            >
              <div className="space-y-2.5 pr-8">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F15A29]/15 border border-[#F15A29]/40 text-[#FF8A5C] text-[10px] font-mono font-bold uppercase tracking-widest">
                  {activeCampaign.badge}
                </div>

                <h2
                  id="algomania-promo-title"
                  className="text-lg sm:text-2xl font-serif font-bold leading-snug text-[#FFFDF8]"
                >
                  {activeCampaign.headline}
                </h2>

                <p className="text-xs sm:text-sm text-[#D6D0C4] leading-relaxed">
                  {activeCampaign.description}
                </p>
              </div>

              <ul className="space-y-1.5 sm:space-y-2 text-xs text-[#EAE4D7]">
                {activeCampaign.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="text-[#F15A29] font-bold shrink-0">✓</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleInstantNavigate();
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#F15A29] hover:bg-[#d94d20] text-white text-xs sm:text-sm font-bold shadow-lg shadow-[#F15A29]/25 transition-colors text-center cursor-pointer"
                >
                  <span>{activeCampaign.ctaLabel}</span>
                  <span aria-hidden="true">→</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDismiss();
                  }}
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
