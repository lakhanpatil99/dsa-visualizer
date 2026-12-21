import React, { useState, useEffect, useMemo, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Navbar from '../src/components/Navbar';
import Footer from '../src/components/Footer';
import { ALGORITHMS } from '../src/engine/AlgorithmRegistry';
import {
  SEARCH_CATEGORIES,
  CATALOG_CATEGORIES,
  GLOBAL_SEARCH_ITEMS,
  searchCatalog,
} from '../lib/search/catalogSearch';
import SearchHighlight from '../src/components/search/SearchHighlight';
import { useHidePurchasesInApp } from '../lib/platform/appShell';

const RECOVERY_SUGGESTIONS = [
  'Kafka',
  'System Design Notes',
  'Sorting',
  'Linked List',
  'Dynamic Programming',
  'Binary Search',
];

export default function AlgorithmsCatalogPage() {
  const hidePurchasesInApp = useHidePurchasesInApp();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const searchInputRef = useRef(null);

  // Sync initial ?q= or ?category= from URL if present
  useEffect(() => {
    if (!router.isReady) return;
    if (typeof router.query.q === 'string') {
      setSearchQuery(router.query.q);
      setDebouncedQuery(router.query.q);
    }
    if (typeof router.query.category === 'string' && CATALOG_CATEGORIES.includes(router.query.category)) {
      setSelectedCategory(router.query.category);
    }
  }, [router.isReady, router.query.q, router.query.category]);

  // Debounced filtering without artificial latency
  useEffect(() => {
    if (!searchQuery) {
      setDebouncedQuery('');
      return;
    }
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), 120);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const { results: filteredAlgorithms, totalCount } = useMemo(
    () =>
      searchCatalog({
        query: debouncedQuery,
        category: selectedCategory,
        items: GLOBAL_SEARCH_ITEMS,
        excludePaidInApp: hidePurchasesInApp,
      }),
    [debouncedQuery, selectedCategory, hidePurchasesInApp]
  );

  const hasActiveFilters = Boolean(searchQuery.trim()) || selectedCategory !== 'All';

  const handleClearAll = () => {
    setSearchQuery('');
    setDebouncedQuery('');
    setSelectedCategory('All');
    searchInputRef.current?.focus();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F5ED] dark:bg-[#1A1916] text-[#24231F] dark:text-[#FFFDF8] transition-colors selection:bg-[#EF592A]/20 selection:text-[#EF592A] overflow-x-hidden">
      <Head>
        <title>Curriculum Catalog - AlgoMania</title>
        <meta
          name="description"
          content="Explore AlgoMania's complete curriculum of Data Structures & Algorithms with asymptotic Big-O breakdowns and interactive visualizers."
        />
      </Head>

      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14 space-y-8 sm:space-y-10">
        {/* Editorial Header */}
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tracking-widest uppercase text-[#EF592A] font-bold">
              <span>01 // COMPLETE REPERTOIRE</span>
              <span>·</span>
              <span>{ALGORITHMS.length} Interactive Topics</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-[#24231F] dark:text-[#FFFDF8]">
              Algorithm Catalog.
            </h1>
            <p className="text-sm sm:text-base text-[#69665F] dark:text-[#A09D95] max-w-2xl leading-relaxed">
              Search, filter, and launch interactive step-by-step visualizations across algorithms and core data structures.
            </p>
          </div>

          {!hidePurchasesInApp && (
            <Link
              href="/system-design-notes"
              className="inline-flex items-center justify-between sm:justify-start gap-2.5 px-4 py-2.5 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#28533D]/25 dark:border-[#88C49F]/25 hover:border-[#EF592A] text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] transition-colors shrink-0"
            >
              <span>System Design Notes Playbook</span>
              <span className="px-2 py-0.5 rounded bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#88C49F] font-mono text-[10px] font-bold">
                PREMIUM · ₹15
              </span>
            </Link>
          )}
        </div>

        {/* Search & Category Filter Bar */}
        <section
          aria-label="Search and filter catalog"
          className="p-4 sm:p-5 rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] shadow-2xs space-y-4"
        >
          {/* Search Input */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <svg
                className="w-4 h-4 text-[#69665F] dark:text-[#A09D95] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && searchQuery) {
                    setSearchQuery('');
                    setDebouncedQuery('');
                  }
                }}
                placeholder="Search algorithms, data structures, topics..."
                aria-label="Search algorithms, data structures, topics"
                className="w-full min-h-[44px] pl-10 pr-20 py-2.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-sm font-medium text-[#24231F] dark:text-[#FFFDF8] placeholder-[#69665F] dark:placeholder-[#8E8B83] outline-none focus:border-[#EF592A] focus:ring-2 focus:ring-[#EF592A]/25 transition-all"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setDebouncedQuery('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg text-xs font-mono font-bold text-[#69665F] dark:text-[#A09D95] hover:text-[#EF592A] hover:bg-[#EAE5D8]/60 dark:hover:bg-[#383630] transition-colors"
                >
                  Clear
                </button>
              ) : (
                <span
                  aria-hidden="true"
                  className="hidden md:inline-flex absolute right-3 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded border border-[#DED9CE] dark:border-[#383630] text-[10px] font-mono text-[#69665F] dark:text-[#8E8B83]"
                >
                  Ctrl+K
                </span>
              )}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearAll}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] hover:border-[#EF592A] text-xs font-mono font-bold text-[#24231F] dark:text-[#FFFDF8] transition-colors whitespace-nowrap"
              >
                Clear Filters
              </button>
            )}
          </div>

          {/* Category Filter Chips (Horizontal scroll on small screens with clean padding, wrap on desktop) */}
          <div
            className="flex items-center gap-2 overflow-x-auto md:flex-wrap px-0.5 py-1 md:p-0 scroll-pl-1"
            role="tablist"
            aria-label="Filter topics by category"
          >
            {(CATALOG_CATEGORIES || SEARCH_CATEGORIES).map((cat) => {
              const isSelected = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedCategory(cat)}
                  className={`shrink-0 min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-mono font-bold whitespace-nowrap transition-all ${
                    isSelected
                      ? 'bg-[#EF592A] text-[#FFFDF8] shadow-xs'
                      : 'bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE] dark:border-[#383630] text-[#69665F] dark:text-[#A09D95] hover:text-[#24231F] dark:hover:text-[#FFFDF8] hover:border-[#EF592A]/50'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Result Count & Active Filter Summary */}
          <div className="pt-2 border-t border-[#DED9CE]/70 dark:border-[#383630]/70 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#69665F] dark:text-[#A09D95]">
            <span>
              Showing <strong className="text-[#24231F] dark:text-[#FFFDF8]">{totalCount}</strong> of{' '}
              {GLOBAL_SEARCH_ITEMS.length} topics
              {selectedCategory !== 'All' ? ` in ${selectedCategory}` : ''}
              {debouncedQuery.trim() ? ` matching "${debouncedQuery.trim()}"` : ''}
            </span>
          </div>
        </section>

        {/* Algorithms Grid */}
        {filteredAlgorithms.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredAlgorithms.map((algo) => (
              <div
                key={algo.id}
                className="flex flex-col justify-between p-6 rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] shadow-2xs hover:border-[#EF592A] transition-all group"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-mono tracking-widest text-[#EF592A] font-bold uppercase">
                        <SearchHighlight text={algo.category} query={debouncedQuery} />
                      </span>
                      {algo.paradigm && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE] dark:border-[#383630] text-[#69665F] dark:text-[#A09D95]">
                          {algo.paradigm}
                        </span>
                      )}
                    </div>
                    <span
                      className={`shrink-0 text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
                        algo.difficulty === 'Beginner'
                          ? 'bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#E4E9DD]'
                          : algo.difficulty === 'Intermediate'
                          ? 'bg-[#FDEDEA] dark:bg-[#3D251D] text-[#EF592A]'
                          : 'bg-[#ECEAE4] dark:bg-[#2D2A24] text-[#24231F] dark:text-[#FFFDF8]'
                      }`}
                    >
                      {algo.difficulty}
                    </span>
                  </div>

                  <h3 className="text-xl font-extrabold tracking-tight text-[#24231F] dark:text-[#FFFDF8] group-hover:text-[#EF592A] transition-colors">
                    <SearchHighlight text={algo.name} query={debouncedQuery} />
                  </h3>

                  {algo.subtitle && (
                    <p className="text-xs font-semibold text-[#28533D] dark:text-[#88C49F]">
                      {algo.subtitle}
                    </p>
                  )}

                  <p className="text-xs text-[#69665F] dark:text-[#A09D95] leading-relaxed line-clamp-3">
                    <SearchHighlight text={algo.description} query={debouncedQuery} />
                  </p>

                  {algo.id === 'kafka_distributed_lab' && Array.isArray(algo.tags) && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {algo.tags.slice(0, 6).map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-[#E4E9DD]/70 dark:bg-[#28382F] text-[#28533D] dark:text-[#A8C8AE]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Big-O Specs Card */}
                  <div className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE] dark:border-[#383630] space-y-1 font-mono text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-[#69665F] dark:text-[#A09D95]">Worst Time:</span>
                      <strong className="text-[#EF592A]">{algo.timeComplexity.worst}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#69665F] dark:text-[#A09D95]">Best Time:</span>
                      <strong className="text-[#28533D] dark:text-[#E4E9DD]">{algo.timeComplexity.best}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#69665F] dark:text-[#A09D95]">Space:</span>
                      <strong>{algo.spaceComplexity}</strong>
                    </div>
                  </div>
                </div>

                {/* Launch Visualizer / Resource Link */}
                <div className="pt-5 mt-5 border-t border-[#DED9CE]/60 dark:border-[#383630]/60">
                  {algo.route?.startsWith('/labs/system-design') ? (
                    <a
                      href={algo.route}
                      className="w-full min-h-[42px] flex items-center justify-center space-x-2 py-2.5 rounded-xl font-mono text-xs font-bold bg-[#24231F] dark:bg-[#FFFDF8] text-[#FFFDF8] dark:text-[#24231F] hover:bg-[#EF592A] dark:hover:bg-[#EF592A] dark:hover:text-[#FFFDF8] transition-all shadow-xs"
                    >
                      <span>Launch Studio</span>
                      <span>→</span>
                    </a>
                  ) : (
                    <Link
                      href={algo.route}
                      className="w-full min-h-[42px] flex items-center justify-center space-x-2 py-2.5 rounded-xl font-mono text-xs font-bold bg-[#24231F] dark:bg-[#FFFDF8] text-[#FFFDF8] dark:text-[#24231F] hover:bg-[#EF592A] dark:hover:bg-[#EF592A] dark:hover:text-[#FFFDF8] transition-all shadow-xs"
                    >
                      <span>
                        {algo.id === 'kafka_distributed_lab'
                          ? 'Open Lab'
                          : algo.id === 'system_design_notes'
                          ? 'Open System Design Notes'
                          : algo.id === 'complexity_compare'
                          ? 'Open Compare Lab'
                          : 'Launch Visualizer'}
                      </span>
                      <span>→</span>
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-14 px-6 bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] rounded-2xl space-y-4">
            <div className="text-3xl">🔍</div>
            <h3 className="text-lg font-bold text-[#24231F] dark:text-[#FFFDF8]">
              No matching topics found.
            </h3>
            <p className="text-xs sm:text-sm text-[#69665F] dark:text-[#A09D95]">
              Try a different keyword or clear your filters.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {RECOVERY_SUGGESTIONS.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    setSelectedCategory('All');
                    setSearchQuery(term);
                    setDebouncedQuery(term);
                  }}
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE] dark:border-[#383630] hover:border-[#EF592A] text-[#28533D] dark:text-[#88C49F] transition-colors"
                >
                  {term}
                </button>
              ))}
            </div>
            <div className="pt-1">
              <button
                type="button"
                onClick={handleClearAll}
                className="min-h-[42px] px-5 py-2.5 rounded-xl bg-[#28533D] hover:bg-[#1f4230] text-[#FFFDF8] text-xs font-mono font-bold transition-colors"
              >
                Clear Search
              </button>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
