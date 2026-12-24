import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NODE_CATEGORIES, filterNodePalette } from '../../../lib/system-design/nodePalette';
import { LLD_PALETTE } from '../../../lib/system-design/lldPalette';

const CATEGORY_SUBTITLES = Object.freeze({
  all: 'Recommended components scoped for this problem',
  client: 'Web browsers and native mobile apps',
  net: 'DNS, CDN, Load Balancers, API Gateways, WebSockets',
  compute: 'Backend services, workers, containers, serverless',
  data: 'SQL, NoSQL, Search indexes, Object storage, Warehouse',
  cache: 'Redis / in-memory caches and distributed locks',
  messaging: 'Kafka streams, RabbitMQ queues, Pub/Sub & DLQs',
  external: 'Stripe/UPI PSPs, email, SMS, push & webhooks',
  ops: 'Auth services, monitoring, logging, discovery & analytics',
  brands: 'Kafka, Redis, PostgreSQL, RabbitMQ, Docker, S3 & more',
});

const CATEGORY_ICON_MAP = Object.freeze({
  all: '/system-design/icons/categories/all-nodes.svg',
  client: '/system-design/icons/categories/clients.svg',
  net: '/system-design/icons/categories/edge-network.svg',
  compute: '/system-design/icons/categories/compute.svg',
  data: '/system-design/icons/categories/storage-db.svg',
  cache: '/system-design/icons/categories/cache-locks.svg',
  messaging: '/system-design/icons/categories/messaging.svg',
  external: '/system-design/icons/categories/external-apps.svg',
  ops: '/system-design/icons/categories/auth-ops.svg',
  brands: '/system-design/icons/categories/popular-tools.svg',
});

export default function WhatComesNextPanel({
  isOpen,
  onClose,
  onSelectNode,
  allowedNodeIds = null,
  isLld = false,
  suggestedEntities = [],
  contextTitle = 'What comes next?',
}) {
  const [selectedCategory, setSelectedCategory] = useState(null); // null => category view
  const [query, setQuery] = useState('');
  const [showAllNodes, setShowAllNodes] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedCategory(null);
    setQuery('');
    setActiveIdx(0);
    searchInputRef.current?.focus();
    const raf = requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, [isOpen]);

  const effectiveAllowed = showAllNodes ? null : allowedNodeIds;

  const allMatchingNodes = useMemo(() => {
    if (isLld) {
      const q = query.trim().toLowerCase();
      if (!q) return LLD_PALETTE;
      return LLD_PALETTE.filter(
        (b) =>
          b.label.toLowerCase().includes(q) ||
          b.description.toLowerCase().includes(q) ||
          b.keywords.some((k) => k.includes(q))
      );
    }
    return filterNodePalette({
      category: selectedCategory || 'all',
      query,
      allowedNodeIds: effectiveAllowed,
    });
  }, [isLld, query, selectedCategory, effectiveAllowed]);

  // Categories populated with counts (only non-empty categories)
  const categoryItems = useMemo(() => {
    if (isLld) return [];
    return NODE_CATEGORIES.map((cat) => {
      const count = filterNodePalette({
        category: cat.id,
        query: '',
        allowedNodeIds: effectiveAllowed,
      }).length;
      return {
        ...cat,
        count,
        subtitle: CATEGORY_SUBTITLES[cat.id] || '',
      };
    }).filter((c) => c.count > 0);
  }, [isLld, effectiveAllowed]);

  const showingCategories = !isLld && !query.trim() && !selectedCategory;
  const activeListLength = showingCategories ? categoryItems.length : allMatchingNodes.length;

  useEffect(() => {
    setActiveIdx(0);
  }, [query, selectedCategory, showingCategories, showAllNodes]);

  if (!isOpen) return null;

  const chooseNode = (nodeDef, customName = null) => {
    onSelectNode(nodeDef, customName);
    onClose();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if ((e.key === 'Backspace' || e.key === 'ArrowLeft') && !query && selectedCategory) {
      e.preventDefault();
      setSelectedCategory(null);
      return;
    }
    if (activeListLength === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((prev) => (prev + 1) % activeListLength);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((prev) => (prev - 1 + activeListLength) % activeListLength);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (showingCategories) {
        const pickedCat = categoryItems[activeIdx];
        if (pickedCat) setSelectedCategory(pickedCat.id);
      } else {
        const pickedNode = allMatchingNodes[activeIdx];
        if (pickedNode) chooseNode(pickedNode);
      }
    }
  };

  const activeCategoryObj = selectedCategory
    ? NODE_CATEGORIES.find((c) => c.id === selectedCategory)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 lg:absolute lg:inset-y-0 lg:left-auto lg:right-0 lg:w-[360px] flex flex-col justify-end lg:justify-start bg-[#1A1916]/60 lg:bg-transparent backdrop-blur-xs lg:backdrop-blur-none"
      role="dialog"
      aria-modal="true"
      aria-label={contextTitle}
      onKeyDown={handleKeyDown}
    >
      {/* Mobile backdrop tap to close */}
      <button
        type="button"
        aria-label="Close component drawer"
        onClick={onClose}
        className="flex-1 w-full lg:hidden cursor-default"
      />

      <div className="w-full max-h-[82dvh] lg:max-h-full lg:h-full rounded-t-3xl lg:rounded-none bg-[#FFFDF8] dark:bg-[#24231F] border-t lg:border-t-0 lg:border-l border-[#DED9CE] dark:border-[#383630] shadow-2xl flex flex-col min-h-0 overflow-hidden transition-transform duration-200 motion-reduce:transition-none">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#DED9CE] dark:border-[#383630] flex items-center justify-between gap-2 shrink-0 bg-[#FAF8F3] dark:bg-[#1D1C19]">
          <div className="flex items-center gap-2 min-w-0">
            {activeCategoryObj && !query.trim() && (
              <button
                type="button"
                onClick={() => setSelectedCategory(null)}
                aria-label="Back to categories"
                className="min-w-[44px] min-h-[44px] -ml-2 inline-flex items-center justify-center rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] text-sm font-bold text-[#24231F] dark:text-[#FFFDF8] hover:border-[#EF592A]"
              >
                ←
              </button>
            )}
            <div className="min-w-0">
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
                {activeCategoryObj && !query.trim()
                  ? `Category · ${activeCategoryObj.label}`
                  : isLld
                  ? 'OOP Building Blocks'
                  : 'Node Library'}
              </div>
              <h3 className="text-sm font-bold text-[#24231F] dark:text-[#FFFDF8] truncate">
                {activeCategoryObj && !query.trim() ? activeCategoryObj.label : contextTitle}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] text-xs font-bold text-[#24231F] dark:text-[#FFFDF8] hover:border-[#EF592A]"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Search */}
        <div className="p-3 border-b border-[#DED9CE] dark:border-[#383630] space-y-2 shrink-0">
          <div className="relative flex items-center">
            <input
              ref={searchInputRef}
              autoFocus
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isLld
                  ? 'Search class, interface, enum...'
                  : 'Search nodes (Redis, Kafka, DB)...'
              }
              aria-label="Search architecture nodes"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-sm text-[#24231F] dark:text-[#FFFDF8] placeholder-[#69665F] focus:outline-none focus:ring-2 focus:ring-[#EF592A]"
            />
          </div>

          {!isLld && allowedNodeIds?.length > 0 && (
            <div className="flex items-center justify-between text-[11px] px-0.5">
              <span className="font-mono text-[#69665F] dark:text-[#A09D95]">
                {showAllNodes ? 'Showing all 48 nodes' : 'Recommended for this problem'}
              </span>
              <button
                type="button"
                onClick={() => setShowAllNodes((v) => !v)}
                className="font-bold text-[#EF592A] hover:underline min-h-[44px] px-2"
              >
                {showAllNodes ? 'Scoped only' : 'Show all (48)'}
              </button>
            </div>
          )}

          {isLld && suggestedEntities.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {suggestedEntities.map((entityName) => (
                <button
                  key={entityName}
                  type="button"
                  onClick={() => {
                    const lower = entityName.toLowerCase();
                    const block = lower.includes('strategy') || lower.includes('state')
                      ? LLD_PALETTE[1]
                      : lower.includes('type') || lower.includes('status') || lower.includes('coin') || lower.includes('direction')
                      ? LLD_PALETTE[2]
                      : LLD_PALETTE[0];
                    chooseNode(block, entityName);
                  }}
                  className="min-h-[44px] px-3 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs font-mono font-semibold text-[#24231F] dark:text-[#EAE7DF] hover:border-[#EF592A]"
                >
                  + {entityName}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Body (Categories or Nodes List) */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 pb-[max(1rem,env(safe-area-inset-bottom,0px))] space-y-1.5">
          {showingCategories ? (
            categoryItems.map((cat, idx) => {
              const highlighted = idx === activeIdx;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  onMouseEnter={() => setActiveIdx(idx)}
                  className={`w-full min-h-[54px] text-left flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-colors ${
                    highlighted
                      ? 'border-[#EF592A] bg-[#F6DDD0]/35 dark:bg-[#EF592A]/15'
                      : 'border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] hover:border-[#EF592A]'
                  }`}
                >
                  <img
                    src={CATEGORY_ICON_MAP[cat.id] || CATEGORY_ICON_MAP.all}
                    alt=""
                    width="44"
                    height="44"
                    className="w-11 h-11 shrink-0 pointer-events-none"
                    loading="lazy"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#24231F] dark:text-[#FFFDF8] truncate">
                        {cat.label}
                      </span>
                      <span className="text-[10px] font-mono text-[#69665F] dark:text-[#A09D95]">
                        ({cat.count})
                      </span>
                    </div>
                    <div className="text-[11px] text-[#69665F] dark:text-[#A09D95] truncate">
                      {cat.subtitle}
                    </div>
                  </div>
                  <span className="text-sm font-bold text-[#69665F] dark:text-[#A09D95] shrink-0">
                    →
                  </span>
                </button>
              );
            })
          ) : allMatchingNodes.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#69665F] dark:text-[#A09D95] space-y-2">
              <p>No matching nodes for &ldquo;{query}&rdquo;.</p>
              {!showAllNodes && allowedNodeIds?.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllNodes(true)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#EF592A] text-[#EF592A] font-bold"
                >
                  Search all 48 nodes
                </button>
              )}
            </div>
          ) : (
            allMatchingNodes.map((node, idx) => {
              const highlighted = idx === activeIdx;
              return (
                <button
                  key={node.id}
                  type="button"
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData('application/algomania-sd-node', node.id);
                    event.dataTransfer.effectAllowed = 'move';
                  }}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => chooseNode(node)}
                  className={`w-full min-h-[52px] text-left flex items-center gap-3 p-2.5 rounded-xl border transition-colors ${
                    highlighted
                      ? 'border-[#EF592A] bg-[#F6DDD0]/35 dark:bg-[#EF592A]/15'
                      : 'border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] hover:border-[#EF592A]'
                  }`}
                >
                  {!node.icon ? (
                    <span
                      className="w-9 h-9 rounded-xl shrink-0 flex items-center justify-center text-xs font-mono font-bold text-white"
                      style={{ backgroundColor: node.color || '#EF592A' }}
                    >
                      {node.label.slice(0, 2).toUpperCase()}
                    </span>
                  ) : (
                    <img
                      src={node.icon}
                      alt=""
                      width={isLld ? '44' : '36'}
                      height={isLld ? '44' : '36'}
                      className={`${isLld ? 'w-11 h-11' : 'w-9 h-9 rounded-xl'} shrink-0 pointer-events-none`}
                      loading="lazy"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#24231F] dark:text-[#FFFDF8] truncate">
                      {node.label}
                    </div>
                    <div className="text-[11px] text-[#69665F] dark:text-[#A09D95] truncate">
                      {node.description}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer keyboard shortcut hint (desktop) */}
        <div className="hidden lg:flex items-center justify-between px-4 py-2 border-t border-[#DED9CE] dark:border-[#383630] text-[11px] font-mono text-[#69665F] dark:text-[#A09D95] bg-[#FAF8F3] dark:bg-[#1D1C19] shrink-0">
          <span>↑↓ navigate · Enter pick · Esc close</span>
          <span>N opens</span>
        </div>
      </div>
    </div>
  );
}
