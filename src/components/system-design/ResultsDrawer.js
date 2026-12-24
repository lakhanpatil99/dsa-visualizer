import React from 'react';

export default function ResultsDrawer({
  isOpen,
  onClose,
  validationResult,
  revealedHintsCount,
  problemHints = [],
  onStartWalkthrough,
}) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 lg:absolute lg:inset-y-0 lg:left-auto lg:right-0 lg:w-[370px] flex flex-col justify-end lg:justify-start bg-[#1A1916]/55 lg:bg-transparent backdrop-blur-xs lg:backdrop-blur-none"
      role="dialog"
      aria-modal="true"
      aria-label="Architecture review results"
    >
      <button
        type="button"
        aria-label="Close results drawer"
        onClick={onClose}
        className="flex-1 w-full lg:hidden cursor-default"
      />

      <aside className="w-full max-h-[82dvh] lg:max-h-full lg:h-full rounded-t-3xl lg:rounded-none bg-[#FFFDF8] dark:bg-[#24231F] border-t lg:border-t-0 lg:border-l border-[#DED9CE] dark:border-[#383630] shadow-2xl flex flex-col min-h-0 overflow-hidden transition-transform duration-200 motion-reduce:transition-none">
        <div className="px-4 py-3 border-b border-[#DED9CE] dark:border-[#383630] flex items-center justify-between gap-2 shrink-0 bg-[#FAF8F3] dark:bg-[#1D1C19]">
          <div>
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#28533D] dark:text-[#84E1B0]">
              Architecture Review
            </div>
            <h3 className="text-sm font-bold text-[#24231F] dark:text-[#FFFDF8]">
              {validationResult
                ? validationResult.passed
                  ? `Passed · Score ${validationResult.score}%`
                  : `Needs Fixes · Score ${validationResult.score}%`
                : 'Hints & Review'}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close results drawer"
            data-testid="close-results-drawer"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] text-xs font-bold text-[#24231F] dark:text-[#FFFDF8] hover:border-[#EF592A]"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] space-y-3">
          {validationResult ? (
            <>
              <div
                className={`rounded-xl p-3.5 border ${
                  validationResult.passed
                    ? 'bg-[#E4E9DD]/75 dark:bg-[#28382F]/70 border-[#28533D]/40'
                    : 'bg-[#F6DDD0]/60 dark:bg-[#EF592A]/15 border-[#EF592A]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[11px] font-mono font-bold uppercase tracking-wider ${
                      validationResult.passed
                        ? 'text-[#28533D] dark:text-[#84E1B0]'
                        : 'text-[#EF592A]'
                    }`}
                  >
                    {validationResult.passed ? 'Passed' : 'Needs Fixes'} • Score {validationResult.score}%
                  </span>
                </div>
                <p className="mt-1.5 text-xs font-medium text-[#24231F] dark:text-[#FFFDF8] leading-relaxed">
                  {validationResult.summary}
                </p>

                {validationResult.walkthroughSteps?.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onStartWalkthrough?.();
                      onClose();
                    }}
                    className="mt-3 w-full min-h-[44px] px-3 rounded-xl bg-[#28533D] text-[#FFFDF8] text-xs font-bold hover:bg-[#1f4230] transition-colors"
                  >
                    ▶ Start Guided Walkthrough ({validationResult.walkthroughSteps.length} steps)
                  </button>
                )}
              </div>

              {validationResult.feedback.map((item, index) => {
                const badgeTone =
                  item.severity === 'error'
                    ? 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'
                    : item.severity === 'warning'
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                    : 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300';

                return (
                  <div
                    key={`${item.ruleType}-${index}`}
                    className="rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] p-3 space-y-1.5 text-xs"
                  >
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase ${badgeTone}`}
                    >
                      {item.severity}
                    </span>
                    <div>
                      <span className="font-bold text-[#24231F] dark:text-[#FFFDF8]">What you did: </span>
                      <span className="text-[#69665F] dark:text-[#A09D95]">{item.whatYouDid}</span>
                    </div>
                    <div>
                      <span className="font-bold text-[#24231F] dark:text-[#FFFDF8]">Why it is a problem: </span>
                      <span className="text-[#69665F] dark:text-[#A09D95]">{item.whyItIsAProblem}</span>
                    </div>
                    <div>
                      <span className="font-bold text-[#28533D] dark:text-[#84E1B0]">Do this instead: </span>
                      <span className="text-[#24231F] dark:text-[#EAE7DF]">{item.doThisInstead}</span>
                    </div>
                  </div>
                );
              })}
            </>
          ) : (
            <div className="rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] p-4 text-xs text-[#69665F] dark:text-[#A09D95]">
              Click <strong className="text-[#24231F] dark:text-[#FFFDF8]">Check Answer</strong> anytime to validate your connections in plain English.
            </div>
          )}

          {revealedHintsCount > 0 && (
            <div className="rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] p-3.5 space-y-2">
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
                Hints ({revealedHintsCount}/{problemHints.length})
              </div>
              {problemHints.slice(0, revealedHintsCount).map((hint, idx) => (
                <p key={hint} className="text-xs text-[#24231F] dark:text-[#EAE7DF] leading-relaxed">
                  <strong className="font-mono text-[#EF592A]">#{idx + 1}:</strong> {hint}
                </p>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
