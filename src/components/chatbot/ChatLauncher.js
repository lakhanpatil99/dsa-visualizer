import React from 'react';

export function AssistantRobotIcon({ className = 'w-7 h-7', size = 28 }) {
  return (
    <img
      src="/algomania-assistant-logo-crisp.png"
      alt="AlgoMania Assistant"
      width={size}
      height={size}
      decoding="async"
      className={`${className} object-contain select-none pointer-events-none`}
    />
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
      className="am-chat-launcher fixed bottom-[max(1.1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] sm:bottom-[max(1.5rem,env(safe-area-inset-bottom))] sm:right-[max(1.5rem,env(safe-area-inset-right))] z-40 flex items-center gap-2.5"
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
        className="peer group relative inline-flex items-center justify-center w-[56px] h-[56px] sm:w-[60px] sm:h-[60px] rounded-full bg-transparent chatbot-launcher-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8F5ED] dark:focus-visible:ring-offset-[#1C1B18]"
      >
        <AssistantRobotIcon
          size={60}
          className="relative z-10 w-full h-full transition-transform duration-200 group-hover:rotate-[-3deg] motion-reduce:transform-none"
        />
      </button>
    </div>
  );
}
