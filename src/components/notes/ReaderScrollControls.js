import React, { useCallback } from 'react';

function getScrollBehavior() {
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return 'auto';
  }
  return 'smooth';
}

export default function ReaderScrollControls({ scrollContainerRef }) {
  const scrollPage = useCallback(
    (direction) => {
      const el = scrollContainerRef?.current;
      if (!el) return;
      const behavior = getScrollBehavior();
      const step = Math.max(240, Math.round(el.clientHeight * 0.72));

      el.scrollBy({
        top: direction === 'up' ? -step : step,
        behavior,
      });
    },
    [scrollContainerRef]
  );

  return (
    <div
      role="group"
      aria-label="Page vertical scroll controls"
      className="pointer-events-none absolute right-2.5 sm:right-4 bottom-3 sm:bottom-5 z-20 flex flex-col gap-2"
    >
      <button
        type="button"
        data-testid="reader-scroll-up"
        onClick={() => scrollPage('up')}
        title="Scroll Up"
        aria-label="Scroll up"
        className="pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#FFFDF8]/95 dark:bg-[#24231F]/95 border border-[#DED9CE] dark:border-[#383630] hover:border-[#28533D] hover:bg-[#E4E9DD] dark:hover:bg-[#28382F] text-[#24231F] dark:text-[#FFFDF8] shadow-md flex items-center justify-center transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
      >
        <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4" aria-hidden="true">
          <path
            d="M10 15.5V4.5M10 4.5L5.5 9M10 4.5L14.5 9"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      <button
        type="button"
        data-testid="reader-scroll-down"
        onClick={() => scrollPage('down')}
        title="Scroll Down"
        aria-label="Scroll down"
        className="pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#28533D]/95 hover:bg-[#EF592A] border border-[#28533D] hover:border-[#EF592A] text-[#FFFDF8] shadow-md flex items-center justify-center transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
      >
        <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4" aria-hidden="true">
          <path
            d="M10 4.5V15.5M10 15.5L5.5 11M10 15.5L14.5 11"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  );
}
