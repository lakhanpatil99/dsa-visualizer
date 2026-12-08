import React, { useEffect } from 'react';

const WARNING_CONFIG = {
  print: {
    badge: 'Protected Reading Mode',
    title: 'Protected Document',
    message:
      'This AlgoMania publication is provided for personal online reading. Printing and unauthorized redistribution are not permitted.',
    buttonLabel: 'Continue Reading',
  },
  download: {
    badge: 'Protected Reading Mode',
    title: 'Premium Content Protection',
    message:
      'Your premium access allows you to read the complete publication online. Direct downloading is not available in this reading experience.',
    buttonLabel: 'Return to Reader',
  },
};

export default function ReaderProtectionModal({ warningType, onClose }) {
  const config = warningType ? WARNING_CONFIG[warningType] : null;

  useEffect(() => {
    if (!config) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [config, onClose]);

  if (!config) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reader-protection-title"
      className="fixed inset-0 z-80 flex items-center justify-center p-4 bg-[#1C1B18]/75 dark:bg-black/80 backdrop-blur-sm animate-fadeIn motion-reduce:animate-none"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border-2 border-[#DED9CE] dark:border-[#383630] shadow-2xl p-6 sm:p-7 text-center space-y-4">
        <div className="mx-auto w-12 h-12 rounded-full bg-[#E4E9DD] dark:bg-[#28382F] border border-[#28533D]/25 flex items-center justify-center text-xl">
          🛡️
        </div>

        <div className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#EF592A]/15 text-[#EF592A] text-[10px] font-mono font-bold uppercase tracking-widest">
          {config.badge}
        </div>

        <h3
          id="reader-protection-title"
          className="text-xl sm:text-2xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]"
        >
          {config.title}
        </h3>

        <p className="text-xs sm:text-sm leading-relaxed text-[#4B4943] dark:text-[#C5C2B8]">
          {config.message}
        </p>

        <div className="pt-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[#28533D] hover:bg-[#1f4230] text-[#FFFDF8] text-sm font-bold shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
          >
            {config.buttonLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
