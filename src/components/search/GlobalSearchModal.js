import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  getGlobalSearchItems,
  SEARCH_CATEGORIES,
  CATALOG_CATEGORIES,
  searchCatalog,
} from '../../../lib/search/catalogSearch';
import SearchHighlight from './SearchHighlight';
import { useHidePurchasesInApp } from '../../../lib/platform/appShell';

export default function GlobalSearchModal({ isOpen, onClose }) {
  const hidePurchasesInApp = useHidePurchasesInApp();
  const router = useRouter();
  const [rawQuery, setRawQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  // Debounce search input cleanly without artificial blocking
  useEffect(() => {
    if (!rawQuery) {
      setDebouncedQuery('');
      return;
    }
    const timer = setTimeout(() => setDebouncedQuery(rawQuery), 120);
    return () => clearTimeout(timer);
  }, [rawQuery]);

  // Autofocus input when modal opens
  useEffect(() => {
    if (isOpen) {
      setActiveIndex(0);
      const t = setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
      return () => clearTimeout(t);
    }
  }, [isOpen]);

  const { results } = useMemo(
    () =>
      searchCatalog({
        query: debouncedQuery,
        category: selectedCategory,
        items: getGlobalSearchItems(),
        excludePaidInApp: hidePurchasesInApp,
      }),
    [debouncedQuery, selectedCategory, hidePurchasesInApp]
  );

  // Keyboard navigation inside modal (Escape, ArrowDown, ArrowUp, Enter)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (results.length === 0) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % results.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
      } else if (e.key === 'Enter' && document.activeElement === inputRef.current) {
        const chosen = results[activeIndex] || results[0];
        if (chosen?.route) {
          e.preventDefault();
          onClose();
          if (chosen.route.startsWith('/labs/system-design')) {
            window.location.assign(chosen.route);
          } else {
            router.push(chosen.route);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, results, activeIndex, onClose, router]);

  useEffect(() => {
    setActiveIndex(0);
  }, [debouncedQuery, selectedCategory]);

  if (!isOpen) return null;

  const handleClear = () => {
    setRawQuery('');
    setDebouncedQuery('');
    setSelectedCategory('All');
    inputRef.current?.focus();
  };

  return (
    <div
      className="fixed inset-0 z-70 flex items-start justify-center pt-10 sm:pt-16 px-3 sm:px-6 bg-[#1C1B18]/70 dark:bg-black/80 backdrop-blur-sm animate-fadeIn motion-reduce:animate-none"
      role="dialog"
      aria-modal="true"
      aria-label="Global website search"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
        {/* Search Header */}
        <div className="p-3 sm:p-4 border-b border-[#DED9CE] dark:border-[#383630] space-y-3">
          <div className="relative flex items-center">
            <svg
              className="w-4 h-4 text-[#69665F] dark:text-[#A09D95] absolute left-3.5 pointer-events-none"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <input
              ref={inputRef}
              type="search"
              value={rawQuery}
              onChange={(e) => setRawQuery(e.target.value)}
              placeholder="Search algorithms, data structures, topics..."
              aria-label="Search algorithms, data structures, topics"
              className="w-full min-h-[44px] pl-10 pr-20 py-2.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1A1916] text-sm text-[#24231F] dark:text-[#FFFDF8] placeholder-[#69665F] dark:placeholder-[#8E8B83] outline-none focus:border-[#EF592A] focus:ring-2 focus:ring-[#EF592A]/20 transition-all"
            />
            <div className="absolute right-2 flex items-center space-x-1.5">
              {(rawQuery || selectedCategory !== 'All') && (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label="Clear search"
                  className="px-2 py-1 rounded-lg text-[11px] font-mono font-bold text-[#69665F] hover:text-[#EF592A] hover:bg-[#EAE5D8]/60 dark:hover:bg-[#383630] transition-colors"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close search"
                className="px-2 py-1 rounded-lg text-[11px] font-mono font-bold text-[#69665F] dark:text-[#A09D95] border border-[#DED9CE] dark:border-[#383630] hover:border-[#EF592A] transition-colors"
              >
                ESC
              </button>
            </div>
          </div>

          {/* Horizontal Category Filter Chips */}
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-1"
            role="tablist"
            aria-label="Filter search by category"
          >
            {(CATALOG_CATEGORIES || SEARCH_CATEGORIES).map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat}
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold whitespace-nowrap transition-colors ${
                  selectedCategory === cat
                    ? 'bg-[#28533D] text-[#FFFDF8]'
                    : 'bg-[#FAF8F3] dark:bg-[#1A1916] border border-[#DED9CE] dark:border-[#383630] text-[#69665F] dark:text-[#A09D95] hover:text-[#24231F] dark:hover:text-[#FFFDF8]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Results Count Bar */}
        <div className="px-4 py-2 bg-[#FAF8F3] dark:bg-[#1E1D1A] border-b border-[#DED9CE] dark:border-[#383630] flex items-center justify-between text-[11px] font-mono text-[#69665F] dark:text-[#8E8B83]">
          <span>
            {results.length} {results.length === 1 ? 'matching topic' : 'matching topics'}
          </span>
          <Link
            href={
              debouncedQuery.trim()
                ? `/algorithms?q=${encodeURIComponent(debouncedQuery.trim())}`
                : '/algorithms'
            }
            onClick={onClose}
            className="font-bold text-[#EF592A] hover:underline"
          >
            Open Full Catalog →
          </Link>
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto p-2 sm:p-3 space-y-1.5">
          {results.length > 0 ? (
            results.slice(0, 16).map((item, idx) => {
              const isSelected = idx === activeIndex;
              const isFullReloadRoute = item.route?.startsWith('/labs/system-design');
              const RowTag = isFullReloadRoute ? 'a' : Link;
              return (
                <RowTag
                  key={item.id}
                  href={item.route}
                  onClick={onClose}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`block p-3 rounded-xl border transition-all ${
                    isSelected
                      ? 'bg-[#F8F5ED] dark:bg-[#2B2924] border-[#EF592A]'
                      : 'bg-[#FFFDF8] dark:bg-[#24231F] border-transparent hover:border-[#DED9CE] dark:hover:border-[#383630]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#24231F] dark:text-[#FFFDF8]">
                          <SearchHighlight text={item.name} query={debouncedQuery} />
                        </span>
                        <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#88C49F]">
                          <SearchHighlight text={item.category} query={debouncedQuery} />
                        </span>
                        {item.id === 'system_design_notes' && (
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#EF592A]/15 text-[#EF592A]">
                            {hidePurchasesInApp ? 'PLAYBOOK' : 'PREMIUM · ₹15'}
                          </span>
                        )}
                        {item.id === 'kafka_distributed_lab' && (
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#28533D]/15 text-[#28533D] dark:text-[#88C49F]">
                            10 INTERACTIVE LABS
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#69665F] dark:text-[#A09D95] mt-1 line-clamp-1">
                        <SearchHighlight text={item.description} query={debouncedQuery} />
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-mono font-bold text-[#EF592A] mt-0.5">
                      →
                    </span>
                  </div>
                </RowTag>
              );
            })
          ) : (
            <div className="py-10 px-4 text-center space-y-2.5">
              <div className="text-2xl">🔍</div>
              <p className="text-sm font-bold text-[#24231F] dark:text-[#FFFDF8]">
                No matching topics found.
              </p>
              <p className="text-xs text-[#69665F] dark:text-[#A09D95]">
                Try a different keyword or clear your filters.
              </p>
              <button
                type="button"
                onClick={handleClear}
                className="mt-1 px-4 py-2 rounded-xl bg-[#28533D] hover:bg-[#1f4230] text-[#FFFDF8] text-xs font-mono font-bold transition-colors"
              >
                Clear Search
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
