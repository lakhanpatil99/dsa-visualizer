import React from 'react';

export function AssistantRobotIcon({ className = 'w-6 h-6' }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Subtle antenna */}
      <path
        d="M14 3.5V6.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="14" cy="3" r="1.5" fill="currentColor" />
      {/* Rounded visor head */}
      <rect
        x="4.5"
        y="7"
        width="19"
        height="14.5"
        rx="6"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="2"
      />
      {/* Friendly visor eyes */}
      <circle cx="10.75" cy="13.75" r="1.65" fill="currentColor" />
      <circle cx="17.25" cy="13.75" r="1.65" fill="currentColor" />
      {/* Gentle smile */}
      <path
        d="M10.5 17.5C11.4 18.6 12.6 19.1 14 19.1C15.4 19.1 16.6 18.6 17.5 17.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Chat tail */}
      <path
        d="M9 21.5L7.5 24.5L12 22.2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function ChatLauncher({
  isOpen,
  hasUnreadHint,
  onClick,
  buttonRef,
}) {
  return (
    <div
      className="fixed bottom-[max(1.1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] sm:bottom-6 sm:right-6 z-40 flex items-center gap-2.5"
    >
      {/* Subtle hover pill on larger screens */}
      {!isOpen && (
        <span
          className="hidden md:inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-[#FFFDF8] dark:bg-[#24231F] text-[#24231F] dark:text-[#FFFDF8] border border-[#DED9CE] dark:border-[#383630] shadow-md opacity-0 translate-x-1 pointer-events-none transition-all duration-200 peer-hover:opacity-100 peer-hover:translate-x-0"
          aria-hidden="true"
        >
          AlgoMania Guide
        </span>
      )}

      <button
        ref={buttonRef}
        type="button"
        onClick={onClick}
        aria-label={isOpen ? 'Minimize AlgoMania Assistant' : 'Open AlgoMania Assistant'}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        className="peer group relative inline-flex items-center justify-center w-[56px] h-[56px] sm:w-[60px] sm:h-[60px] rounded-full bg-gradient-to-br from-[#EF592A] to-[#D9471A] text-[#FFFDF8] border border-white/25 shadow-[0_10px_28px_-6px_rgba(239,89,42,0.52)] hover:shadow-[0_14px_32px_-6px_rgba(239,89,42,0.65)] hover:scale-[1.05] active:scale-[0.96] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8F5ED] dark:focus-visible:ring-offset-[#1C1B18] motion-reduce:transform-none motion-reduce:transition-none"
      >
        {/* Subtle breathing glow */}
        {!isOpen && (
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-[#EF592A]/35 animate-ping motion-reduce:animate-none opacity-45 pointer-events-none"
            style={{ animationDuration: '3.2s' }}
          />
        )}

        <AssistantRobotIcon className="relative z-10 w-7 h-7 transition-transform duration-200 group-hover:rotate-[-4deg] motion-reduce:transform-none" />

        {/* Subtle status / unread indicator */}
        {hasUnreadHint && !isOpen && (
          <span
            aria-hidden="true"
            className="absolute top-0.5 right-0.5 z-20 flex h-3.5 w-3.5 items-center justify-center"
          >
            <span className="h-3 w-3 rounded-full bg-[#28533D] ring-2 ring-[#FFFDF8] dark:ring-[#1C1B18]" />
          </span>
        )}
      </button>
    </div>
  );
}
