import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { NODE_CATEGORIES, filterNodePalette } from '../../../lib/system-design/nodePalette';

export default function SystemDesignLabShell() {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredNodes = useMemo(
    () => filterNodePalette({ category: selectedCategory, query: searchQuery }),
    [selectedCategory, searchQuery]
  );

  return (
    <section className="w-full overflow-x-clip py-6 sm:py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Header Bar */}
      <div className="rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-5 sm:p-6 shadow-xs mb-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold uppercase tracking-wider bg-[#F6DDD0] dark:bg-[#EF592A]/20 text-[#EF592A]">
                System Design Lab
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold uppercase tracking-wider bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#84E1B0]">
                Interactive Architecture Studio
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#24231F] dark:text-[#FFFDF8]">
              Build & Validate Real-World System Architectures
            </h1>
            <p className="mt-1.5 text-sm text-[#69665F] dark:text-[#A09D95] max-w-2xl">
              Connect clients, gateways, caches, queues, and databases on an interactive flow canvas with instant plain-English feedback.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/system-design-notes"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs sm:text-sm font-semibold text-[#24231F] dark:text-[#EAE7DF] hover:border-[#EF592A] transition-colors"
            >
              <span>Further reading: System Design Notes</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Phase 1 Foundation Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Searchable Component Palette Preview */}
        <aside className="lg:col-span-5 rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-[#24231F] dark:text-[#FFFDF8]">
              Architecture Nodes ({filteredNodes.length})
            </h2>
            <span className="text-xs font-mono text-[#69665F] dark:text-[#A09D95]">
              Generic + Vendor Tools
            </span>
          </div>

          <label className="block mb-3">
            <span className="sr-only">Search system design nodes</span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Redis, Kafka, SQL, gateway..."
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-sm text-[#24231F] dark:text-[#FFFDF8] placeholder-[#69665F] dark:placeholder-[#A09D95] focus:outline-none focus:ring-2 focus:ring-[#EF592A]"
            />
          </label>

          <div className="flex flex-wrap gap-1.5 mb-4">
            {NODE_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors border ${
                    active
                      ? 'bg-[#EF592A] text-[#FFFDF8] border-[#EF592A]'
                      : 'bg-[#FAF8F3] dark:bg-[#1D1C19] text-[#69665F] dark:text-[#A09D95] border-[#DED9CE] dark:border-[#383630] hover:border-[#24231F] dark:hover:border-[#EAE7DF]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 max-h-[460px] overflow-y-auto pr-1">
            {filteredNodes.map((node) => (
              <div
                key={node.id}
                className="flex items-start gap-3 p-2.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19]"
              >
                <img
                  src={node.icon}
                  alt={node.label}
                  width="36"
                  height="36"
                  className="w-9 h-9 rounded-lg shrink-0"
                  loading="lazy"
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#24231F] dark:text-[#FFFDF8] truncate">
                    {node.label}
                  </div>
                  <p className="text-xs text-[#69665F] dark:text-[#A09D95] leading-snug">
                    {node.description}
                  </p>
                </div>
              </div>
            ))}
            {filteredNodes.length === 0 && (
              <p className="text-sm text-[#69665F] dark:text-[#A09D95] py-6 text-center">
                No matching nodes found for &ldquo;{searchQuery}&rdquo;.
              </p>
            )}
          </div>
        </aside>

        {/* Interactive Canvas Mount Container */}
        <div className="lg:col-span-7 rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-6 sm:p-8 shadow-xs min-h-[420px] flex flex-col justify-between">
          <div>
            <span className="inline-block text-xs font-mono font-bold uppercase tracking-wider text-[#28533D] dark:text-[#84E1B0] mb-2">
              Workspace Ready
            </span>
            <h2 className="text-xl font-bold text-[#24231F] dark:text-[#FFFDF8] mb-2">
              n8n-Style Flow Canvas (Phase 1 Foundation Active)
            </h2>
            <p className="text-sm text-[#69665F] dark:text-[#A09D95] leading-relaxed max-w-xl">
              Asset icons, vendor capability mappings, dark-mode editorial shell, and environment feature gating are verified and ready for the interactive React Flow workspace.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE] dark:border-[#383630]">
              <div className="text-xs font-mono uppercase text-[#69665F] dark:text-[#A09D95]">Icons Ready</div>
              <div className="mt-1 text-lg font-bold text-[#24231F] dark:text-[#FFFDF8]">48 Nodes</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE] dark:border-[#383630]">
              <div className="text-xs font-mono uppercase text-[#69665F] dark:text-[#A09D95]">Storage</div>
              <div className="mt-1 text-lg font-bold text-[#24231F] dark:text-[#FFFDF8]">Local Only</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE] dark:border-[#383630]">
              <div className="text-xs font-mono uppercase text-[#69665F] dark:text-[#A09D95]">Validation</div>
              <div className="mt-1 text-lg font-bold text-[#24231F] dark:text-[#FFFDF8]">Deterministic</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
