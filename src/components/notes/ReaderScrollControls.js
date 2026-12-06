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
      const step = Math.max(220, Math.round(el.clientHeight * 0.65));

      if (direction === 'top') {
        el.scrollTo({ top: 0, behavior });
      } else if (direction === 'bottom') {
        el.scrollTo({ top: el.scrollHeight, behavior });
      } else if (direction === 'up') {
        el.scrollBy({ top: -step, behavior });
      } else if (direction === 'down') {
        el.scrollBy({ top: step, behavior });
      }
    },
    [scrollContainerRef]
  );

  return (
    <div
      role="group"
      aria-label="Page vertical scroll controls"
      className="pointer-events-none absolute right-2.5 sm:right-4 bottom-3 sm:bottom-5 z-20 flex flex-col gap-1.5"
    >
      <button
        type="button"
        data-testid="reader-scroll-top"
        onClick={() => scrollPage('top')}
        title="Scroll to Top"
        aria-label="Scroll to top of page"
        className="pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#FFFDF8]/95 dark:bg-[#24231F]/95 border border-[#DED9CE] dark:border-[#383630] hover:border-[#28533D] hover:bg-[#E4E9DD] dark:hover:bg-[#28382F] text-[#24231F] dark:text-[#FFFDF8] shadow-md flex items-center justify-center text-xs font-mono font-bold transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
      >
        <span aria-hidden="true">⤒</span>
      </button>

      <button
        type="button"
        data-testid="reader-scroll-up"
        onClick={() => scrollPage('up')}
        title="Scroll Up"
        aria-label="Scroll up"
        className="pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#FFFDF8]/95 dark:bg-[#24231F]/95 border border-[#DED9CE] dark:border-[#383630] hover:border-[#28533D] hover:bg-[#E4E9DD] dark:hover:bg-[#28382F] text-[#24231F] dark:text-[#FFFDF8] shadow-md flex items-center justify-center text-sm font-bold transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
      >
        <span aria-hidden="true">↑</span>
      </button>

      <button
        type="button"
        data-testid="reader-scroll-down"
        onClick={() => scrollPage('down')}
        title="Scroll Down"
        aria-label="Scroll down"
        className="pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#28533D]/95 hover:bg-[#1f4230] border border-[#28533D] text-[#FFFDF8] shadow-md flex items-center justify-center text-sm font-bold transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
      >
        <span aria-hidden="true">↓</span>
      </button>

      <button
        type="button"
        data-testid="reader-scroll-bottom"
        onClick={() => scrollPage('bottom')}
        title="Scroll to Bottom"
        aria-label="Scroll to bottom of page"
        className="pointer-events-auto w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#EF592A]/95 hover:bg-[#d64b20] border border-[#EF592A] text-[#FFFDF8] shadow-md flex items-center justify-center text-xs font-mono font-bold transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D]"
      >
        <span aria-hidden="true">⤓</span>
      </button>
    </div>
  );
}
