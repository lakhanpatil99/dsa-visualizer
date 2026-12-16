import React, { useEffect, useMemo, useState } from 'react';
import { getProblemsByTrack } from '../../../lib/system-design/problems';

export default function ProblemPickerDrawer({
  isOpen,
  onClose,
  activeProblemId,
  activeTrack,
  solvedMap = {},
  onSelectProblem,
}) {
  const [tabTrack, setTabTrack] = useState(activeTrack || 'hld');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (isOpen && activeTrack) {
      setTabTrack(activeTrack);
    }
  }, [isOpen, activeTrack]);

  const hldList = useMemo(() => getProblemsByTrack('hld'), []);
  const lldList = useMemo(() => getProblemsByTrack('lld'), []);

  const displayed = useMemo(() => {
    const base = tabTrack === 'lld' ? lldList : hldList;
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        (p.topics || []).some((t) => t.toLowerCase().includes(q))
    );
  }, [tabTrack, hldList, lldList, search]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center sm:justify-start bg-[#1A1916]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Choose System Design Problem"
    >
      <div className="w-full max-w-md h-full sm:h-screen bg-[#FFFDF8] dark:bg-[#24231F] border-r border-[#DED9CE] dark:border-[#383630] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[#DED9CE] dark:border-[#383630] flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
              Challenge Library
            </div>
            <h2 className="text-base font-bold text-[#24231F] dark:text-[#FFFDF8]">
              Select a System Design Problem
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close problem selector"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-sm font-bold text-[#24231F] dark:text-[#FFFDF8]"
          >
            ✕
          </button>
        </div>

        <div className="p-3 border-b border-[#DED9CE] dark:border-[#383630] space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTabTrack('hld')}
              className={`min-h-[44px] rounded-xl text-xs font-bold border transition-colors ${
                tabTrack === 'hld'
                  ? 'bg-[#EF592A] text-[#FFFDF8] border-[#EF592A]'
                  : 'bg-[#FAF8F3] dark:bg-[#1D1C19] text-[#69665F] dark:text-[#A09D95] border-[#DED9CE] dark:border-[#383630]'
              }`}
            >
              HLD Architecture ({hldList.length})
            </button>
            <button
              type="button"
              onClick={() => setTabTrack('lld')}
              disabled={lldList.length === 0}
              className={`min-h-[44px] rounded-xl text-xs font-bold border transition-colors disabled:opacity-45 ${
                tabTrack === 'lld'
                  ? 'bg-[#28533D] text-[#FFFDF8] border-[#28533D]'
                  : 'bg-[#FAF8F3] dark:bg-[#1D1C19] text-[#69665F] dark:text-[#A09D95] border-[#DED9CE] dark:border-[#383630]'
              }`}
            >
              LLD Design ({lldList.length})
            </button>
          </div>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by name or topic (Kafka, caching, chat...)"
            aria-label="Filter problems"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs text-[#24231F] dark:text-[#FFFDF8] focus:outline-none focus:ring-2 focus:ring-[#EF592A]"
          />
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {displayed.map((prob) => {
            const isActive = prob.id === activeProblemId;
            const isSolved = Boolean(solvedMap[prob.id]);
            return (
              <button
                key={prob.id}
                type="button"
                onClick={() => {
                  onSelectProblem(prob);
                  onClose();
                }}
                className={`w-full min-h-[64px] text-left p-3 rounded-xl border transition-all ${
                  isActive
                    ? 'border-[#EF592A] bg-[#F6DDD0]/40 dark:bg-[#EF592A]/15'
                    : 'border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] hover:border-[#EF592A]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#69665F] dark:text-[#A09D95]">
                    {prob.difficulty}
                  </span>
                  {isSolved && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#84E1B0]">
                      ✓ Solved
                    </span>
                  )}
                </div>
                <div className="text-xs sm:text-sm font-bold text-[#24231F] dark:text-[#FFFDF8]">
                  {prob.title}
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {(prob.topics || []).slice(0, 3).map((topic) => (
                    <span
                      key={topic}
                      className="px-1.5 py-0.5 rounded bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] text-[10px] text-[#69665F] dark:text-[#A09D95]"
                    >
                      {topic}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
          {displayed.length === 0 && (
            <div className="py-8 text-center text-xs text-[#69665F] dark:text-[#A09D95]">
              No problems matched &ldquo;{search}&rdquo;.
            </div>
          )}
        </div>
      </div>

      <button
        type="button"
        aria-label="Close overlay"
        onClick={onClose}
        className="hidden sm:block flex-1 h-full cursor-default"
      />
    </div>
  );
}
