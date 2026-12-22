import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import {
  BACK_TO_TOP_SCROLL_THRESHOLD,
  shouldShowBackToTop,
} from '../../../lib/webinars/promoPopupPolicy';

export default function BackToTopButton() {
  const router = useRouter();
  const pathname = router?.pathname || '';
  const isHiddenRoute = pathname.startsWith('/labs/system-design');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleScroll = () => {
      setVisible(shouldShowBackToTop(window.scrollY, BACK_TO_TOP_SCROLL_THRESHOLD));
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  if (isHiddenRoute) return null;

  const scrollToTop = () => {
    if (typeof window === 'undefined') return;
    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Back to top"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      style={{
        marginBottom: 'env(safe-area-inset-bottom, 0px)',
        marginRight: 'env(safe-area-inset-right, 0px)',
      }}
      className={`am-back-to-top fixed bottom-[5.75rem] right-4 sm:bottom-[6rem] sm:right-6 z-30 inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#12110E] text-[#FFFDF8] border border-[#F15A29]/60 shadow-lg hover:bg-[#F15A29] hover:border-[#F15A29] hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F15A29] transition-all duration-200 motion-reduce:transition-none motion-reduce:transform-none cursor-pointer ${
        visible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-3 pointer-events-none'
      }`}
    >
      <svg
        className="w-5 h-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="m18 15-6-6-6 6" />
      </svg>
    </button>
  );
}
