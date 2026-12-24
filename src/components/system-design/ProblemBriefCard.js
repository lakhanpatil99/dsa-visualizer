import React from 'react';
import Link from 'next/link';

export default function ProblemBriefCard({ problem, isOpen, onToggle }) {
  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onToggle}
        data-testid="toggle-brief-btn"
        aria-expanded={false}
        className="pointer-events-auto min-h-[44px] px-3.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8]/95 dark:bg-[#24231F]/95 text-xs font-bold text-[#24231F] dark:text-[#FFFDF8] shadow-sm hover:border-[#EF592A] transition-colors inline-flex items-center gap-2"
      >
        <span className="w-2 h-2 rounded-full bg-[#EF592A]" />
        <span>Brief</span>
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Problem brief"
      className="fixed inset-0 z-50 flex flex-col justify-end bg-[#1A1916]/55 backdrop-blur-xs md:static md:inset-auto md:z-auto md:block md:h-full md:bg-transparent md:backdrop-blur-none md:pointer-events-none"
    >
      <button
        type="button"
        aria-label="Close problem brief"
        onClick={onToggle}
        className="flex-1 w-full md:hidden cursor-default"
      />

      <section
        aria-label="Problem brief"
        data-testid="problem-brief-panel"
        className="pointer-events-auto w-full max-h-[82dvh] rounded-t-3xl md:rounded-2xl md:w-[350px] md:max-h-full border-t md:border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] md:bg-[#FFFDF8]/97 md:dark:bg-[#24231F]/97 shadow-2xl md:shadow-xl flex flex-col min-h-0 overflow-hidden transition-all duration-200 motion-reduce:transition-none"
      >
        <div className="px-4 py-2.5 border-b border-[#DED9CE] dark:border-[#383630] flex items-center justify-between gap-2 shrink-0 bg-[#FAF8F3] dark:bg-[#1D1C19]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#84E1B0] shrink-0">
              {problem.difficulty}
            </span>
            <span className="text-[11px] font-mono font-bold text-[#69665F] dark:text-[#A09D95] uppercase truncate">
              {problem.track} Brief
            </span>
          </div>

          <button
            type="button"
            onClick={onToggle}
            data-testid="toggle-brief-btn"
            aria-expanded={true}
            aria-label="Collapse problem brief"
            className="min-w-[44px] min-h-[44px] -my-1.5 -mr-2 inline-flex items-center justify-center rounded-xl text-xs font-bold text-[#69665F] dark:text-[#A09D95] hover:text-[#24231F] dark:hover:text-[#FFFDF8]"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-4 pb-[max(1.75rem,env(safe-area-inset-bottom,0px))] md:pb-6 space-y-3.5 text-xs">
        <div>
          <h2 className="text-sm font-bold text-[#24231F] dark:text-[#FFFDF8]">
            {problem.title}
          </h2>
          <p className="mt-1 text-[#69665F] dark:text-[#A09D95] leading-relaxed">
            {problem.summary}
          </p>
        </div>

        <div>
          <h3 className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#24231F] dark:text-[#FFFDF8] mb-1.5">
            Requirements
          </h3>
          <ul className="space-y-1 text-[#69665F] dark:text-[#A09D95]">
            {(problem.requirements || []).map((req) => (
              <li key={req} className="flex items-start gap-2">
                <span className="text-[#EF592A] font-bold">•</span>
                <span>{req}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#24231F] dark:text-[#FFFDF8] mb-1.5">
            Target Scale
          </h3>
          <ul className="space-y-1 font-mono text-[11px] text-[#69665F] dark:text-[#A09D95]">
            {(problem.scale || []).map((item) => (
              <li
                key={item}
                className="px-2.5 py-1.5 rounded-lg bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE] dark:border-[#383630]"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>

        {problem.topics?.length > 0 && (
          <div>
            <h3 className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#24231F] dark:text-[#FFFDF8] mb-1.5">
              Key Topics
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {problem.topics.map((topic) => (
                <span
                  key={topic}
                  className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#84E1B0]"
                >
                  {topic}
                </span>
              ))}
            </div>
          </div>
        )}

        {problem.tradeOffs?.length > 0 && (
          <div>
            <h3 className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#24231F] dark:text-[#FFFDF8] mb-1.5">
              Trade-Offs
            </h3>
            <ul className="space-y-1 text-[#69665F] dark:text-[#A09D95]">
              {problem.tradeOffs.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="text-[#28533D] dark:text-[#84E1B0] font-bold">⚖</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <Link
          href="/system-design-notes"
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs font-semibold text-[#24231F] dark:text-[#EAE7DF] hover:border-[#EF592A]"
        >
          Further reading: System Design Notes →
        </Link>
        </div>
      </section>
    </div>
  );
}
