import React, { useMemo, useState } from 'react';
import { NODE_CATEGORIES, filterNodePalette } from '../../../lib/system-design/nodePalette';

export default function MobileBottomSheet({
  isOpen,
  onClose,
  onSelectNode,
  allowedNodeIds = null,
}) {
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () => filterNodePalette({ category, query, allowedNodeIds }),
    [category, query, allowedNodeIds]
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end bg-[#1A1916]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Add architecture component"
    >
      <button
        type="button"
        aria-label="Close component drawer"
        onClick={onClose}
        className="flex-1 w-full cursor-default"
      />

      <div className="w-full max-h-[78vh] rounded-t-3xl bg-[#FFFDF8] dark:bg-[#24231F] border-t border-[#DED9CE] dark:border-[#383630] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-4 pt-3 pb-2 border-b border-[#DED9CE] dark:border-[#383630] flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
              Tap To Add Node
            </div>
            <h3 className="text-base font-bold text-[#24231F] dark:text-[#FFFDF8]">
              Choose a Component ({filtered.length})
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-sm font-bold text-[#24231F] dark:text-[#FFFDF8]"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="p-3 border-b border-[#DED9CE] dark:border-[#383630] space-y-2.5">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Redis, Kafka, database, queue..."
            aria-label="Search nodes"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-sm text-[#24231F] dark:text-[#FFFDF8] focus:outline-none focus:ring-2 focus:ring-[#EF592A]"
          />

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {NODE_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`shrink-0 min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-[#EF592A] text-[#FFFDF8] border-[#EF592A]'
                      : 'bg-[#FAF8F3] dark:bg-[#1D1C19] text-[#69665F] dark:text-[#A09D95] border-[#DED9CE] dark:border-[#383630]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 grid grid-cols-1 gap-2 pb-6">
          {filtered.map((node) => (
            <button
              key={node.id}
              type="button"
              onClick={() => {
                onSelectNode(node);
                onClose();
              }}
              className="w-full min-h-[56px] text-left flex items-center gap-3 p-3 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] active:scale-[0.99] hover:border-[#EF592A] transition-all"
            >
              <img
                src={node.icon}
                alt=""
                width="36"
                height="36"
                className="w-9 h-9 rounded-lg shrink-0"
                loading="lazy"
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-[#24231F] dark:text-[#FFFDF8]">
                  {node.label}
                </div>
                <div className="text-xs text-[#69665F] dark:text-[#A09D95] line-clamp-2">
                  {node.description}
                </div>
              </div>
              <span className="text-xs font-mono font-bold text-[#EF592A] shrink-0">+ Add</span>
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="py-8 text-center text-sm text-[#69665F] dark:text-[#A09D95]">
              No matching nodes found.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
