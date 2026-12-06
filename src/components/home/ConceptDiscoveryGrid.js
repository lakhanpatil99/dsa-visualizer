import React, { useState } from 'react';
import Link from 'next/link';

const SORT_INIT = [44, 18, 59, 26, 37];
const SEARCH_DATA = [8, 14, 23, 35, 42, 58, 73, 89];
const DP_FIB = [0, 1, 1, 2, 3, 5, 8];

export default function ConceptDiscoveryGrid() {
  // 01 Sorting interactive mini-state
  const [sortArr, setSortArr] = useState([...SORT_INIT]);
  const [sortPtr, setSortPtr] = useState(0);

  // 02 Searching interactive mini-state
  const [searchTarget, setSearchTarget] = useState(42);
  const [searchBounds, setSearchBounds] = useState({ low: 0, high: 7, mid: 3 });

  // 03 Graph interactive mini-state
  const [graphSource, setGraphSource] = useState('A');

  // 04 Tree interactive mini-state
  const [treeTarget, setTreeTarget] = useState(37);

  // 05 Linked List mini-state
  const [miniList, setMiniList] = useState([12, 29, 47]);

  // 06 Stack & Queue mini-state
  const [sqMode, setSqMode] = useState('stack');
  const [sqItems, setSqItems] = useState([10, 24, 38]);

  // 07 Hash Table mini-state
  const [hashKey, setHashKey] = useState('redis');

  // 08 DP cell focus
  const [dpIdx, setDpIdx] = useState(5);

  // 09 Recursion depth
  const [recDepth, setRecDepth] = useState(3);

  // 10 Complexity N slider
  const [inputN, setInputN] = useState(100);

  const stepMiniSort = () => {
    const next = [...sortArr];
    let idx = sortPtr;
    if (idx >= next.length - 1) idx = 0;
    if (next[idx] > next[idx + 1]) {
      [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
      setSortArr(next);
    }
    setSortPtr((idx + 1) % (next.length - 1));
  };

  const resetMiniSort = () => {
    setSortArr([...SORT_INIT]);
    setSortPtr(0);
  };

  const stepMiniSearch = () => {
    const { low, high } = searchBounds;
    if (low > high) {
      setSearchBounds({ low: 0, high: SEARCH_DATA.length - 1, mid: 3 });
      return;
    }
    const mid = Math.floor((low + high) / 2);
    if (SEARCH_DATA[mid] === searchTarget) {
      setSearchBounds({ low, high, mid });
      return;
    }
    if (SEARCH_DATA[mid] < searchTarget) {
      const nLow = mid + 1;
      setSearchBounds({ low: nLow, high, mid: Math.floor((nLow + high) / 2) });
    } else {
      const nHigh = mid - 1;
      setSearchBounds({ low, high: nHigh, mid: Math.floor((low + nHigh) / 2) });
    }
  };

  const selectSearchTarget = (val) => {
    setSearchTarget(val);
    setSearchBounds({ low: 0, high: SEARCH_DATA.length - 1, mid: 3 });
  };

  const graphNeighbors = {
    A: ['B', 'C'],
    B: ['A', 'D'],
    C: ['A', 'D'],
    D: ['B', 'C'],
  };

  const treePathMap = {
    50: [50],
    25: [50, 25],
    75: [50, 75],
    12: [50, 25, 12],
    37: [50, 25, 37],
  };

  const computeHashBucket = (k) => {
    let sum = 0;
    for (let i = 0; i < k.length; i++) sum += k.charCodeAt(i);
    return sum % 5;
  };
  const activeBucket = computeHashBucket(hashKey);

  return (
    <section
      id="algorithm-index"
      className="w-full py-16 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-[#DED9CE]"
    >
      {/* Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between mb-12 gap-6">
        <div className="max-w-2xl space-y-3">
          <span className="text-[11px] font-mono font-bold tracking-widest text-[#EF592A] uppercase block">
            01 // Interactive Curriculum Architecture
          </span>
          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#24231F] leading-[1.08]">
            Explore the logic behind everyday technology.
          </h2>
        </div>
        <p className="text-sm sm:text-base text-[#69665F] max-w-xl leading-relaxed">
          From the moment you order food to the way social networks recommend content, algorithms
          are working behind the scenes. Explore the computer science that powers the products you
          use every day.
        </p>
      </div>

      {/* Editorial Asymmetric 12-Column Discovery Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
        {/* 01. SORTING ALGORITHMS (7 cols feature) */}
        <article className="lg:col-span-7 bg-[#FFFDF8] border border-[#DED9CE] hover:border-[#24231F] rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-5 transition-all hover:shadow-md">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="text-[11px] font-mono font-bold text-[#EF592A]">
                01 // ORDERING &amp; RANKING
              </span>
              <h3 className="text-xl sm:text-2xl font-bold text-[#24231F] mt-1">
                Sorting Algorithms
              </h3>
              <p className="text-xs sm:text-sm text-[#69665F] mt-1.5 max-w-lg leading-relaxed">
                Arrange messy feeds, search rankings, and price tables using pairwise swaps,
                divide-and-conquer pivots, and binary heaps.
              </p>
            </div>
            <div className="flex flex-col items-end gap-1 font-mono text-[10px]">
              <span className="px-2 py-0.5 rounded bg-[#E4E9DD] text-[#28533D] font-bold">
                Time: O(n log n)
              </span>
              <span className="px-2 py-0.5 rounded bg-[#F8F5ED] border border-[#DED9CE] text-[#24231F]">
                Space: O(1)–O(n)
              </span>
            </div>
          </div>

          {/* Mini Interactive Bar Sorter */}
          <div className="p-4 rounded-xl bg-[#F8F5ED] border border-[#DED9CE] space-y-3">
            <div className="h-24 flex items-end gap-2">
              {sortArr.map((v, idx) => {
                const active = idx === sortPtr || idx === sortPtr + 1;
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center justify-end h-full">
                    <div
                      style={{ height: `${Math.max(22, (v / 62) * 100)}%` }}
                      className={`w-full rounded-t-md transition-all duration-200 flex items-start justify-center pt-1 text-[10px] font-mono font-bold ${
                        active
                          ? 'bg-[#EF592A] text-[#FFFDF8]'
                          : 'bg-[#28533D] text-[#FFFDF8]'
                      }`}
                    >
                      {v}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={stepMiniSort}
                  className="px-3 py-1.5 rounded-lg bg-[#24231F] text-[#FFFDF8] hover:bg-[#EF592A] font-bold transition-colors"
                >
                  Step Swap →
                </button>
                <button
                  type="button"
                  onClick={resetMiniSort}
                  className="px-2.5 py-1.5 rounded-lg border border-[#DED9CE] bg-[#FFFDF8] text-[#69665F] hover:text-[#24231F]"
                >
                  Reset
                </button>
              </div>
              <span className="text-[#69665F]">
                Inspecting [{sortPtr}, {sortPtr + 1}]
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
              {['Bubble', 'Quick', 'Merge', 'Heap'].map((t) => (
                <span key={t} className="px-2 py-0.5 rounded bg-[#FAF8F3] border border-[#DED9CE]">
                  {t}
                </span>
              ))}
            </div>
            <Link
              href="/sorting"
              className="text-xs sm:text-sm font-bold text-[#24231F] hover:text-[#EF592A] inline-flex items-center gap-1"
            >
              <span>Explore Sorting</span>
              <span>→</span>
            </Link>
          </div>
        </article>

        {/* 02. SEARCHING ALGORITHMS (5 cols) */}
        <article className="lg:col-span-5 bg-[#FFFDF8] border border-[#DED9CE] hover:border-[#24231F] rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-5 transition-all hover:shadow-md">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono font-bold text-[#28533D]">
                02 // INTERVAL HALVING
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#E4E9DD] text-[#28533D] font-bold">
                O(log n) / O(1)
              </span>
            </div>
            <h3 className="text-xl font-bold text-[#24231F] mt-1">Searching Algorithms</h3>
            <p className="text-xs text-[#69665F] mt-1 leading-relaxed">
              Locate exact records across sorted catalogs by cutting the remaining search range in half every step.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F8F5ED] border border-[#DED9CE] space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-[#69665F]">Target:</span>
              <div className="flex gap-1">
                {[14, 42, 73].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => selectSearchTarget(val)}
                    className={`px-2 py-0.5 rounded font-bold ${
                      searchTarget === val
                        ? 'bg-[#EF592A] text-[#FFFDF8]'
                        : 'bg-[#FFFDF8] border border-[#DED9CE] text-[#24231F]'
                    }`}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-8 gap-1">
              {SEARCH_DATA.map((val, idx) => {
                const inRange = idx >= searchBounds.low && idx <= searchBounds.high;
                const isMid = idx === searchBounds.mid;
                const found = isMid && val === searchTarget;
                return (
                  <div
                    key={val}
                    className={`py-1.5 rounded text-center text-[10px] font-mono font-bold border transition-all ${
                      found
                        ? 'bg-[#28533D] text-[#FFFDF8] border-[#28533D]'
                        : isMid
                        ? 'bg-[#EF592A] text-[#FFFDF8] border-[#EF592A]'
                        : inRange
                        ? 'bg-[#FFFDF8] text-[#24231F] border-[#DED9CE]'
                        : 'bg-[#EAE5D8]/50 text-[#69665F]/40 border-transparent'
                    }`}
                  >
                    {val}
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              onClick={stepMiniSearch}
              className="w-full py-1.5 rounded-lg bg-[#24231F] hover:bg-[#28533D] text-[#FFFDF8] text-[11px] font-mono font-bold transition-colors"
            >
              {SEARCH_DATA[searchBounds.mid] === searchTarget
                ? `Found ${searchTarget} at idx ${searchBounds.mid} (Click to Restart)`
                : `Halve Interval [low=${searchBounds.low}, high=${searchBounds.high}] →`}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-mono text-[11px] text-[#69665F]">Binary · Linear · Jump</span>
            <Link
              href="/data-structures/searching"
              className="font-bold text-[#24231F] hover:text-[#EF592A]"
            >
              Explore Searching →
            </Link>
          </div>
        </article>

        {/* 03. GRAPH ALGORITHMS (5 cols) */}
        <article className="lg:col-span-5 bg-[#FFFDF8] border border-[#DED9CE] hover:border-[#24231F] rounded-2xl p-6 flex flex-col justify-between gap-4 transition-all hover:shadow-md">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono font-bold text-[#EF592A]">
                03 // NETWORKS &amp; ROUTING
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#E4E9DD] text-[#28533D] font-bold">
                O(V + E)
              </span>
            </div>
            <h3 className="text-xl font-bold text-[#24231F] mt-1">Graph Algorithms</h3>
            <p className="text-xs text-[#69665F] mt-1 leading-relaxed">
              Model roads, social connections, and dependencies. Click any vertex to inspect its direct neighbors.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-[#F8F5ED] border border-[#DED9CE] flex items-center justify-between gap-3">
            <svg viewBox="0 0 180 110" className="w-40 h-24 shrink-0" aria-label="Interactive mini graph">
              <line x1="35" y1="28" x2="135" y2="28" stroke="#CFC9BC" strokeWidth="2" />
              <line x1="35" y1="28" x2="35" y2="85" stroke="#CFC9BC" strokeWidth="2" />
              <line x1="135" y1="28" x2="135" y2="85" stroke="#CFC9BC" strokeWidth="2" />
              <line x1="35" y1="85" x2="135" y2="85" stroke="#CFC9BC" strokeWidth="2" />
              {[
                { id: 'A', x: 35, y: 28 },
                { id: 'B', x: 135, y: 28 },
                { id: 'C', x: 35, y: 85 },
                { id: 'D', x: 135, y: 85 },
              ].map((n) => {
                const isSrc = graphSource === n.id;
                const isNbr = graphNeighbors[graphSource].includes(n.id);
                return (
                  <g
                    key={n.id}
                    onClick={() => setGraphSource(n.id)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r="14"
                      fill={isSrc ? '#EF592A' : isNbr ? '#28533D' : '#FFFDF8'}
                      stroke="#24231F"
                      strokeWidth="1.5"
                    />
                    <text
                      x={n.x}
                      y={n.y + 4}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="bold"
                      fill={isSrc || isNbr ? '#FFFDF8' : '#24231F'}
                    >
                      {n.id}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="text-[11px] font-mono space-y-1 min-w-0">
              <div className="font-bold text-[#24231F]">Source: {graphSource}</div>
              <div className="text-[#28533D]">
                1-Hop: {graphNeighbors[graphSource].join(', ')}
              </div>
              <div className="text-[#69665F] text-[10px]">Tap nodes A–D</div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-[11px] text-[#69665F]">BFS · DFS · Dijkstra · A*</span>
            <Link href="/graphs" className="font-bold text-[#24231F] hover:text-[#EF592A]">
              Explore Graphs →
            </Link>
          </div>
        </article>

        {/* 04. TREES & HIERARCHICAL STRUCTURES (7 cols) */}
        <article className="lg:col-span-7 bg-[#FFFDF8] border border-[#DED9CE] hover:border-[#24231F] rounded-2xl p-6 flex flex-col justify-between gap-4 transition-all hover:shadow-md">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <span className="text-[11px] font-mono font-bold text-[#28533D]">
                04 // ORDERED HIERARCHIES
              </span>
              <h3 className="text-xl font-bold text-[#24231F] mt-1">
                Trees &amp; Hierarchical Structures
              </h3>
              <p className="text-xs sm:text-sm text-[#69665F] mt-1 max-w-lg leading-relaxed">
                Database B-Trees, DOM trees, and decision paths organize hierarchical data for logarithmic lookup.
              </p>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#E4E9DD] text-[#28533D] font-bold">
              Avg: O(log n) · Space: O(n)
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F8F5ED] border border-[#DED9CE] flex flex-col sm:flex-row items-center justify-between gap-4">
            <svg viewBox="0 0 240 120" className="w-56 h-28 shrink-0" aria-label="Interactive Binary Search Tree">
              <line x1="120" y1="22" x2="65" y2="60" stroke="#CFC9BC" strokeWidth="2" />
              <line x1="120" y1="22" x2="175" y2="60" stroke="#CFC9BC" strokeWidth="2" />
              <line x1="65" y1="60" x2="35" y2="98" stroke="#CFC9BC" strokeWidth="2" />
              <line x1="65" y1="60" x2="95" y2="98" stroke="#CFC9BC" strokeWidth="2" />
              {[
                { v: 50, x: 120, y: 22 },
                { v: 25, x: 65, y: 60 },
                { v: 75, x: 175, y: 60 },
                { v: 12, x: 35, y: 98 },
                { v: 37, x: 95, y: 98 },
              ].map((node) => {
                const path = treePathMap[treeTarget] || [];
                const onPath = path.includes(node.v);
                const isTarget = treeTarget === node.v;
                return (
                  <g
                    key={node.v}
                    onClick={() => setTreeTarget(node.v)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r="14"
                      fill={isTarget ? '#EF592A' : onPath ? '#28533D' : '#FFFDF8'}
                      stroke="#24231F"
                      strokeWidth="1.5"
                    />
                    <text
                      x={node.x}
                      y={node.y + 4}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="bold"
                      fill={onPath ? '#FFFDF8' : '#24231F'}
                    >
                      {node.v}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="space-y-2 text-xs font-mono">
              <div className="text-[#24231F] font-bold">
                BST Search Path to {treeTarget}:
              </div>
              <div className="px-3 py-1.5 rounded-lg bg-[#FFFDF8] border border-[#DED9CE] text-[#28533D] font-bold">
                {(treePathMap[treeTarget] || []).join(' → ')}
              </div>
              <div className="text-[11px] text-[#69665F]">
                Click any node (50, 25, 75, 12, 37) to trace comparisons.
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-[11px] text-[#69665F]">BST · Inorder · Preorder · Postorder</span>
            <Link href="/trees" className="font-bold text-[#24231F] hover:text-[#EF592A]">
              Explore Trees →
            </Link>
          </div>
        </article>

        {/* 05. LINKED LISTS (4 cols) */}
        <article className="lg:col-span-4 bg-[#FFFDF8] border border-[#DED9CE] hover:border-[#24231F] rounded-2xl p-6 flex flex-col justify-between gap-4 transition-all hover:shadow-md">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono font-bold text-[#EF592A]">
                05 // POINTER CHAINS
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#E4E9DD] text-[#28533D] font-bold">
                O(1) Head
              </span>
            </div>
            <h3 className="text-xl font-bold text-[#24231F] mt-1">Linked Lists</h3>
            <p className="text-xs text-[#69665F] mt-1 leading-relaxed">
              Non-contiguous nodes connected by memory pointers for constant-time head mutations.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-[#F8F5ED] border border-[#DED9CE] space-y-2.5">
            <div className="flex items-center gap-1 overflow-x-auto pb-1 font-mono text-[11px]">
              {miniList.map((v, i) => (
                <React.Fragment key={`${v}-${i}`}>
                  <span className="px-2 py-1 rounded bg-[#28533D] text-[#FFFDF8] font-bold shrink-0">
                    {v}
                  </span>
                  <span className="text-[#EF592A] font-bold shrink-0">→</span>
                </React.Fragment>
              ))}
              <span className="text-[#69665F] font-bold">NULL</span>
            </div>
            <div className="flex gap-1.5 text-[11px] font-mono">
              <button
                type="button"
                onClick={() =>
                  setMiniList((prev) =>
                    prev.length < 4 ? [Math.floor(Math.random() * 80) + 10, ...prev] : [12, 29, 47]
                  )
                }
                className="flex-1 py-1 rounded bg-[#24231F] text-[#FFFDF8] font-bold hover:bg-[#EF592A] transition-colors"
              >
                {miniList.length < 4 ? 'Prepend Node' : 'Reset'}
              </button>
              <button
                type="button"
                onClick={() => setMiniList((prev) => [...prev].reverse())}
                className="flex-1 py-1 rounded border border-[#DED9CE] bg-[#FFFDF8] text-[#24231F] font-bold"
              >
                Reverse
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <a href="#linked-list-lab" className="font-mono text-[11px] text-[#28533D] font-bold hover:underline">
              Try Full Lab Below ↓
            </a>
            <Link
              href="/data-structures/linked-list"
              className="font-bold text-[#24231F] hover:text-[#EF592A]"
            >
              Open →
            </Link>
          </div>
        </article>

        {/* 06. STACKS & QUEUES (4 cols) */}
        <article className="lg:col-span-4 bg-[#FFFDF8] border border-[#DED9CE] hover:border-[#24231F] rounded-2xl p-6 flex flex-col justify-between gap-4 transition-all hover:shadow-md">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono font-bold text-[#28533D]">
                06 // LIFO &amp; FIFO BUFFERS
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#E4E9DD] text-[#28533D] font-bold">
                O(1) Ops
              </span>
            </div>
            <h3 className="text-xl font-bold text-[#24231F] mt-1">Stacks &amp; Queues</h3>
            <p className="text-xs text-[#69665F] mt-1 leading-relaxed">
              Power undo history (LIFO) and task/request scheduling queues (FIFO).
            </p>
          </div>

          <div className="p-3 rounded-xl bg-[#F8F5ED] border border-[#DED9CE] space-y-2.5">
            <div className="flex gap-1 text-[10px] font-mono">
              <button
                type="button"
                onClick={() => setSqMode('stack')}
                className={`flex-1 py-1 rounded font-bold ${
                  sqMode === 'stack' ? 'bg-[#28533D] text-[#FFFDF8]' : 'bg-[#FFFDF8] border border-[#DED9CE]'
                }`}
              >
                Stack (LIFO)
              </button>
              <button
                type="button"
                onClick={() => setSqMode('queue')}
                className={`flex-1 py-1 rounded font-bold ${
                  sqMode === 'queue' ? 'bg-[#28533D] text-[#FFFDF8]' : 'bg-[#FFFDF8] border border-[#DED9CE]'
                }`}
              >
                Queue (FIFO)
              </button>
            </div>
            <div className="flex items-center gap-1.5 min-h-[30px]">
              {sqItems.map((val, idx) => (
                <span
                  key={`${val}-${idx}`}
                  className="px-2.5 py-1 rounded bg-[#FFFDF8] border border-[#DED9CE] text-xs font-mono font-bold"
                >
                  {val}
                </span>
              ))}
              {sqItems.length === 0 && (
                <span className="text-[11px] font-mono text-[#69665F]">Empty</span>
              )}
            </div>
            <div className="flex gap-1.5 text-[11px] font-mono">
              <button
                type="button"
                onClick={() =>
                  setSqItems((prev) =>
                    prev.length < 5 ? [...prev, Math.floor(Math.random() * 89) + 10] : prev
                  )
                }
                className="flex-1 py-1 rounded bg-[#24231F] text-[#FFFDF8] font-bold"
              >
                {sqMode === 'stack' ? 'Push' : 'Enqueue'}
              </button>
              <button
                type="button"
                onClick={() =>
                  setSqItems((prev) =>
                    sqMode === 'stack' ? prev.slice(0, -1) : prev.slice(1)
                  )
                }
                className="flex-1 py-1 rounded border border-[#DED9CE] bg-[#FFFDF8] text-[#EF592A] font-bold"
              >
                {sqMode === 'stack' ? 'Pop' : 'Dequeue'}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <Link href="/data-structures/queue" className="font-mono text-[11px] text-[#69665F] hover:text-[#24231F]">
              Queue Lab →
            </Link>
            <Link href="/data-structures/stack" className="font-bold text-[#24231F] hover:text-[#EF592A]">
              Explore Stack →
            </Link>
          </div>
        </article>

        {/* 07. HASH TABLES (4 cols) */}
        <article className="lg:col-span-4 bg-[#FFFDF8] border border-[#DED9CE] hover:border-[#24231F] rounded-2xl p-6 flex flex-col justify-between gap-4 transition-all hover:shadow-md">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono font-bold text-[#EF592A]">
                07 // CONSTANT LOOKUP
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#E4E9DD] text-[#28533D] font-bold">
                Avg: O(1)
              </span>
            </div>
            <h3 className="text-xl font-bold text-[#24231F] mt-1">Hash Tables</h3>
            <p className="text-xs text-[#69665F] mt-1 leading-relaxed">
              Map arbitrary keys directly to memory buckets for instant caches, sessions, and SKU lookups.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-[#F8F5ED] border border-[#DED9CE] space-y-2.5">
            <div className="flex gap-1 text-[10px] font-mono">
              {['redis', 'kafka', 'api'].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setHashKey(k)}
                  className={`flex-1 py-1 rounded font-bold ${
                    hashKey === k
                      ? 'bg-[#EF592A] text-[#FFFDF8]'
                      : 'bg-[#FFFDF8] border border-[#DED9CE] text-[#24231F]'
                  }`}
                >
                  &quot;{k}&quot;
                </button>
              ))}
            </div>
            <div className="grid grid-cols-5 gap-1 font-mono text-[10px]">
              {[0, 1, 2, 3, 4].map((b) => (
                <div
                  key={b}
                  className={`py-1.5 rounded text-center border font-bold ${
                    b === activeBucket
                      ? 'bg-[#28533D] text-[#FFFDF8] border-[#28533D]'
                      : 'bg-[#FFFDF8] border-[#DED9CE] text-[#69665F]'
                  }`}
                >
                  [{b}]
                </div>
              ))}
            </div>
            <div className="text-[10px] font-mono text-[#69665F]">
              hash(&quot;{hashKey}&quot;) % 5 → Bucket [{activeBucket}]
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-[11px] text-[#69665F]">Buckets · Chaining</span>
            <Link
              href="/data-structures/hash-table"
              className="font-bold text-[#24231F] hover:text-[#EF592A]"
            >
              Explore Hash Table →
            </Link>
          </div>
        </article>

        {/* 08. DYNAMIC PROGRAMMING (4 cols) */}
        <article className="lg:col-span-4 bg-[#FFFDF8] border border-[#DED9CE] hover:border-[#24231F] rounded-2xl p-6 flex flex-col justify-between gap-4 transition-all hover:shadow-md">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono font-bold text-[#28533D]">
                08 // MEMOIZED SUBPROBLEMS
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#E4E9DD] text-[#28533D] font-bold">
                O(N · W)
              </span>
            </div>
            <h3 className="text-xl font-bold text-[#24231F] mt-1">Dynamic Programming</h3>
            <p className="text-xs text-[#69665F] mt-1 leading-relaxed">
              Cache overlapping subproblems in tables to turn exponential brute force into polynomial speed.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-[#F8F5ED] border border-[#DED9CE] space-y-2">
            <div className="grid grid-cols-7 gap-1 font-mono text-[10px]">
              {DP_FIB.map((val, idx) => {
                const isTarget = idx === dpIdx;
                const isDep = idx === dpIdx - 1 || idx === dpIdx - 2;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setDpIdx(Math.max(2, idx))}
                    className={`py-1.5 rounded border font-bold ${
                      isTarget
                        ? 'bg-[#EF592A] text-[#FFFDF8] border-[#EF592A]'
                        : isDep
                        ? 'bg-[#28533D] text-[#FFFDF8] border-[#28533D]'
                        : 'bg-[#FFFDF8] border-[#DED9CE] text-[#24231F]'
                    }`}
                  >
                    {val}
                  </button>
                );
              })}
            </div>
            <div className="text-[10px] font-mono text-[#69665F]">
              dp[{dpIdx}] = dp[{dpIdx - 1}] ({DP_FIB[dpIdx - 1]}) + dp[{dpIdx - 2}] ({DP_FIB[dpIdx - 2]}) ={' '}
              <strong className="text-[#24231F]">{DP_FIB[dpIdx]}</strong>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-[11px] text-[#69665F]">0/1 Knapsack · Coin Change · LCS</span>
            <Link
              href="/dynamic-programming"
              className="font-bold text-[#24231F] hover:text-[#EF592A]"
            >
              Explore DP →
            </Link>
          </div>
        </article>

        {/* 09. RECURSION & BACKTRACKING (4 cols) */}
        <article className="lg:col-span-4 bg-[#FFFDF8] border border-[#DED9CE] hover:border-[#24231F] rounded-2xl p-6 flex flex-col justify-between gap-4 transition-all hover:shadow-md">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono font-bold text-[#EF592A]">
                09 // CALL STACK &amp; PRUNING
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#E4E9DD] text-[#28533D] font-bold">
                Stack: O(d)
              </span>
            </div>
            <h3 className="text-xl font-bold text-[#24231F] mt-1">Recursion</h3>
            <p className="text-xs text-[#69665F] mt-1 leading-relaxed">
              Solve self-similar problems and prune invalid decision branches on the call stack.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-[#F8F5ED] border border-[#DED9CE] space-y-2">
            <div className="space-y-1 font-mono text-[10px]">
              {Array.from({ length: recDepth }, (_, i) => recDepth - i).map((frame, idx) => (
                <div
                  key={frame}
                  className={`px-2.5 py-1 rounded border flex justify-between ${
                    idx === 0
                      ? 'bg-[#28533D] text-[#FFFDF8] border-[#28533D]'
                      : 'bg-[#FFFDF8] border-[#DED9CE] text-[#24231F]'
                  }`}
                >
                  <span>solve(n = {frame})</span>
                  <span>{frame === 1 ? 'base → 1' : `wait solve(${frame - 1})`}</span>
                </div>
              ))}
            </div>
            <div className="flex gap-1.5 text-[10px] font-mono">
              <button
                type="button"
                onClick={() => setRecDepth((d) => Math.min(4, d + 1))}
                className="flex-1 py-1 rounded bg-[#24231F] text-[#FFFDF8] font-bold"
              >
                Push Frame +
              </button>
              <button
                type="button"
                onClick={() => setRecDepth((d) => Math.max(1, d - 1))}
                className="flex-1 py-1 rounded border border-[#DED9CE] bg-[#FFFDF8] text-[#24231F] font-bold"
              >
                Unwind −
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-[11px] text-[#69665F]">N-Queens · Sudoku</span>
            <Link href="/backtracking" className="font-bold text-[#24231F] hover:text-[#EF592A]">
              Explore Recursion →
            </Link>
          </div>
        </article>

        {/* 10. TIME & SPACE COMPLEXITY (4 cols) */}
        <article className="lg:col-span-4 bg-[#24231F] text-[#FFFDF8] border border-[#24231F] rounded-2xl p-6 flex flex-col justify-between gap-4 transition-all hover:shadow-md">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono font-bold text-[#EF592A]">
                10 // ASYMPTOTIC BOUNDS
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#28533D] text-[#FFFDF8] font-bold">
                Big-O Lab
              </span>
            </div>
            <h3 className="text-xl font-bold mt-1">Time &amp; Space Complexity</h3>
            <p className="text-xs text-[#C5C2B8] mt-1 leading-relaxed">
              See how input size n separates instant O(log n) algorithms from quadratic O(n²) bottlenecks.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-[#1A1916] border border-[#383630] space-y-2.5 font-mono text-[11px]">
            <div className="flex items-center justify-between">
              <label htmlFor="complexity-n-slider" className="text-[#A09D95]">
                Input n = <strong className="text-[#FFFDF8]">{inputN}</strong>
              </label>
              <input
                id="complexity-n-slider"
                type="range"
                min="10"
                max="1000"
                step="10"
                value={inputN}
                onChange={(e) => setInputN(Number(e.target.value))}
                className="w-28 accent-[#EF592A]"
              />
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
              <div className="p-1.5 rounded bg-[#28382F] text-[#88C49F]">
                <div>O(log n)</div>
                <strong className="text-xs">{Math.ceil(Math.log2(inputN))}</strong>
              </div>
              <div className="p-1.5 rounded bg-[#24231F] text-[#FFFDF8] border border-[#383630]">
                <div>O(n log n)</div>
                <strong className="text-xs">
                  {Math.round(inputN * Math.log2(inputN)).toLocaleString()}
                </strong>
              </div>
              <div className="p-1.5 rounded bg-[#3D251D] text-[#EF592A]">
                <div>O(n²)</div>
                <strong className="text-xs">{(inputN * inputN).toLocaleString()}</strong>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <Link href="/compare" className="font-mono text-[11px] text-[#C5C2B8] hover:text-[#FFFDF8]">
              Compare Mode →
            </Link>
            <Link href="/dashboard" className="font-bold text-[#EF592A] hover:underline">
              Open Dashboard →
            </Link>
          </div>
        </article>
      </div>
    </section>
  );
}
