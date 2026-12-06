import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import LinkedListPlayground from '../../../lib/home/linkedListPlayground';

const LIST_TYPES = [
  { id: 'singly', label: 'Singly Linked List' },
  { id: 'doubly', label: 'Doubly Linked List' },
  { id: 'circular', label: 'Circular Linked List' },
];

export default function LinkedListShowcase() {
  const playgroundRef = useRef(null);
  if (!playgroundRef.current) {
    playgroundRef.current = new LinkedListPlayground('singly', [14, 28, 42, 67]);
  }

  const [listType, setListType] = useState('singly');
  const [nodes, setNodes] = useState(() => playgroundRef.current.snapshot());
  const [valueInput, setValueInput] = useState('55');
  const [indexInput, setIndexInput] = useState('2');
  const [activeNodeId, setActiveNodeId] = useState(null);
  const [visitedIds, setVisitedIds] = useState([]);
  const [explanation, setExplanation] = useState(
    'HEAD points to node 14 at 0x104A. Choose any pointer operation to inspect memory transitions.'
  );
  const [pseudocode, setPseudocode] = useState([
    'curr = head',
    'while curr != null:',
    '  curr = curr.next',
  ]);
  const [isAnimating, setIsAnimating] = useState(false);

  const animTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (animTimerRef.current) clearInterval(animTimerRef.current);
    };
  }, []);

  const stopAnimation = () => {
    if (animTimerRef.current) {
      clearInterval(animTimerRef.current);
      animTimerRef.current = null;
    }
    setIsAnimating(false);
  };

  const applyResult = (res) => {
    stopAnimation();
    setNodes(res.nodes || []);
    setActiveNodeId(res.activeNodeId || null);
    setVisitedIds(res.visitedIds || []);
    if (res.explanation || res.message) {
      setExplanation(res.explanation || res.message);
    }
    if (res.pseudocode) {
      setPseudocode(res.pseudocode);
    }
  };

  const handleSwitchType = (nextType) => {
    stopAnimation();
    playgroundRef.current.setType(nextType);
    setListType(nextType);
    setNodes(playgroundRef.current.snapshot());
    setActiveNodeId(null);
    setVisitedIds([]);
    setExplanation(
      nextType === 'doubly'
        ? 'Switched to Doubly Linked List: every node maintains both next and prev pointers.'
        : nextType === 'circular'
        ? 'Switched to Circular Linked List: tail.next wraps back to HEAD.'
        : 'Switched to Singly Linked List: linear forward pointers ending at NULL.'
    );
  };

  const handleAnimatedSequence = (idsToVisit, finalRes) => {
    stopAnimation();
    setNodes(finalRes.nodes || []);
    setPseudocode(finalRes.pseudocode || []);
    if (!idsToVisit || idsToVisit.length === 0) {
      setActiveNodeId(null);
      setVisitedIds([]);
      setExplanation(finalRes.explanation);
      return;
    }

    setIsAnimating(true);
    let stepIdx = 0;
    setVisitedIds([idsToVisit[0]]);
    setActiveNodeId(idsToVisit[0]);
    setExplanation(`Following pointer to node #1...`);

    animTimerRef.current = setInterval(() => {
      stepIdx += 1;
      if (stepIdx >= idsToVisit.length) {
        stopAnimation();
        setVisitedIds(idsToVisit);
        setActiveNodeId(finalRes.activeNodeId || idsToVisit[idsToVisit.length - 1]);
        setExplanation(finalRes.explanation);
        return;
      }
      const id = idsToVisit[stepIdx];
      setVisitedIds(idsToVisit.slice(0, stepIdx + 1));
      setActiveNodeId(id);
      setExplanation(`Pointer followed → visiting node #${stepIdx + 1}...`);
    }, 320);
  };

  const parseValue = () => {
    const v = parseInt(valueInput, 10);
    return isNaN(v) ? 55 : v;
  };

  return (
    <section
      id="linked-list-lab"
      className="w-full py-16 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-[#DED9CE]"
    >
      {/* Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between mb-10 gap-6">
        <div className="space-y-2.5 max-w-2xl">
          <span className="text-[11px] font-mono font-bold tracking-widest text-[#28533D] uppercase block">
            03 // Pointer &amp; Heap Memory Laboratory
          </span>
          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#24231F] leading-[1.08]">
            Understand memory, one node at a time.
          </h2>
          <p className="text-sm sm:text-base text-[#69665F] leading-relaxed">
            Inspect how HEAD pointers, dynamic heap addresses, and next/prev references rewire live during insertions, deletions, searches, and reversals.
          </p>
        </div>

        {/* Structure Type Switcher */}
        <div
          className="inline-flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-[#FFFDF8] border border-[#DED9CE]"
          role="tablist"
          aria-label="Linked list structure type"
        >
          {LIST_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={listType === t.id}
              onClick={() => handleSwitchType(t.id)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-mono font-bold transition-all ${
                listType === t.id
                  ? 'bg-[#28533D] text-[#FFFDF8] shadow-xs'
                  : 'text-[#69665F] hover:text-[#24231F]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Laboratory Card */}
      <div className="rounded-3xl bg-[#FFFDF8] border border-[#DED9CE] shadow-sm overflow-hidden">
        {/* Interactive Pointer Canvas */}
        <div className="p-5 sm:p-8 bg-[#F8F5ED] border-b border-[#DED9CE] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded bg-[#24231F] text-[#FFFDF8] font-bold">
                HEAD → {nodes[0] ? nodes[0].address : 'NULL'}
              </span>
              {listType !== 'singly' && (
                <span className="px-2.5 py-1 rounded bg-[#E4E9DD] text-[#28533D] font-bold">
                  TAIL → {nodes[nodes.length - 1] ? nodes[nodes.length - 1].address : 'NULL'}
                </span>
              )}
            </div>
            <span className="text-[#69665F]">
              Nodes: <strong className="text-[#24231F]">{nodes.length}</strong> · Sample educational addresses
            </span>
          </div>

          {/* Horizontal Scrollable Node Chain (wraps neatly or scrolls smoothly inside box) */}
          <div className="w-full overflow-x-auto pb-2">
            <div className="flex items-center gap-2 sm:gap-3 min-w-max py-3 px-1">
              {nodes.length === 0 ? (
                <div className="px-5 py-4 rounded-xl border-2 border-dashed border-[#DED9CE] bg-[#FFFDF8] font-mono text-xs text-[#69665F]">
                  HEAD → NULL (Empty List — insert a node below)
                </div>
              ) : (
                nodes.map((node, idx) => {
                  const isActive = node.id === activeNodeId;
                  const isVisited = visitedIds.includes(node.id);
                  return (
                    <React.Fragment key={node.id}>
                      <div
                        className={`w-36 sm:w-40 rounded-xl border-2 p-3 transition-all duration-200 ${
                          isActive
                            ? 'bg-[#FFFDF8] border-[#EF592A] shadow-md -translate-y-0.5'
                            : isVisited
                            ? 'bg-[#E4E9DD]/60 border-[#28533D]'
                            : 'bg-[#FFFDF8] border-[#DED9CE]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono text-[#69665F] border-b border-[#DED9CE] pb-1 mb-2">
                          <span>idx [{idx}]</span>
                          <span className="font-bold text-[#28533D]">{node.address}</span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-[9px] font-mono uppercase text-[#69665F]">DATA</div>
                            <div className="text-xl font-black font-mono text-[#24231F]">
                              {node.value}
                            </div>
                          </div>
                          <div className="text-right font-mono text-[10px]">
                            <div className="text-[#69665F]">next</div>
                            <div className="font-bold text-[#EF592A]">
                              {node.pointsToHead ? nodes[0]?.address : node.nextAddress}
                            </div>
                            {listType === 'doubly' && (
                              <div className="text-[#28533D] text-[9px] mt-0.5">
                                prev: {node.prevAddress}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Pointer Connector */}
                      <div className="flex flex-col items-center justify-center font-mono text-xs shrink-0">
                        <span
                          className={`font-black transition-colors ${
                            isActive || isVisited ? 'text-[#EF592A]' : 'text-[#28533D]'
                          }`}
                        >
                          {listType === 'doubly' && idx < nodes.length - 1 ? '⇄' : '→'}
                        </span>
                      </div>
                    </React.Fragment>
                  );
                })
              )}

              {nodes.length > 0 && (
                <div className="px-3 py-2 rounded-lg border border-dashed border-[#DED9CE] bg-[#FFFDF8] font-mono text-xs font-bold text-[#69665F] shrink-0">
                  {listType === 'circular' ? `HEAD (${nodes[0]?.address})` : 'NULL'}
                </div>
              )}
            </div>
          </div>

          {/* Live Operation Explanation */}
          <div className="p-3.5 rounded-xl bg-[#FFFDF8] border border-[#DED9CE] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono">
            <div className="text-[#24231F] font-semibold">
              <span className="text-[#EF592A] mr-1.5">▶</span>
              {explanation}
            </div>
            {isAnimating && (
              <span className="text-[11px] text-[#28533D] font-bold animate-pulse">
                TRACING POINTERS...
              </span>
            )}
          </div>
        </div>

        {/* Controls + Memory & Pseudocode Grid */}
        <div className="p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 cols: Inputs & All 9 Operations */}
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="ll-value-input"
                  className="block text-[11px] font-mono font-bold uppercase text-[#69665F] mb-1"
                >
                  Node Value
                </label>
                <input
                  id="ll-value-input"
                  type="number"
                  value={valueInput}
                  onChange={(e) => setValueInput(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#DED9CE] bg-[#FAF8F3] text-sm font-mono font-bold text-[#24231F] outline-none focus:border-[#EF592A]"
                />
              </div>
              <div>
                <label
                  htmlFor="ll-index-input"
                  className="block text-[11px] font-mono font-bold uppercase text-[#69665F] mb-1"
                >
                  Position Index
                </label>
                <input
                  id="ll-index-input"
                  type="number"
                  min="0"
                  value={indexInput}
                  onChange={(e) => setIndexInput(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#DED9CE] bg-[#FAF8F3] text-sm font-mono font-bold text-[#24231F] outline-none focus:border-[#EF592A]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-mono font-bold">
              <button
                type="button"
                onClick={() => applyResult(playgroundRef.current.insertAtBeginning(parseValue()))}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#28533D] hover:bg-[#1f4230] text-[#FFFDF8] transition-colors"
              >
                + Insert Head
              </button>
              <button
                type="button"
                onClick={() => applyResult(playgroundRef.current.insertAtEnd(parseValue()))}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#28533D] hover:bg-[#1f4230] text-[#FFFDF8] transition-colors"
              >
                + Insert Tail
              </button>
              <button
                type="button"
                onClick={() =>
                  applyResult(playgroundRef.current.insertAtPosition(indexInput, parseValue()))
                }
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#24231F] hover:bg-[#EF592A] text-[#FFFDF8] transition-colors"
              >
                + Insert @ Index
              </button>

              <button
                type="button"
                onClick={() => applyResult(playgroundRef.current.deleteFromBeginning())}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-[#DED9CE] bg-[#FAF8F3] hover:border-[#EF592A] text-[#24231F] transition-colors"
              >
                − Delete Head
              </button>
              <button
                type="button"
                onClick={() => applyResult(playgroundRef.current.deleteFromEnd())}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-[#DED9CE] bg-[#FAF8F3] hover:border-[#EF592A] text-[#24231F] transition-colors"
              >
                − Delete Tail
              </button>
              <button
                type="button"
                onClick={() => applyResult(playgroundRef.current.deleteAtPosition(indexInput))}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-[#DED9CE] bg-[#FAF8F3] hover:border-[#EF592A] text-[#24231F] transition-colors"
              >
                − Delete @ Index
              </button>

              <button
                type="button"
                onClick={() => {
                  const res = playgroundRef.current.search(parseValue());
                  handleAnimatedSequence(res.visitedIds, res);
                }}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] transition-colors"
              >
                Search Value
              </button>
              <button
                type="button"
                onClick={() => applyResult(playgroundRef.current.reverse())}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-[#28533D]/30 bg-[#E4E9DD]/60 hover:bg-[#E4E9DD] text-[#28533D] transition-colors"
              >
                Reverse List ⇄
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = playgroundRef.current.traverse();
                  handleAnimatedSequence(res.visitedIds, res);
                }}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-[#DED9CE] bg-[#FFFDF8] hover:border-[#24231F] text-[#24231F] transition-colors"
              >
                Traverse All →
              </button>
            </div>
          </div>

          {/* Right 5 cols: Synchronized Pseudocode & Memory Table */}
          <div className="lg:col-span-5 space-y-3">
            <div className="p-4 rounded-xl bg-[#1C1B18] text-[#EAE7DF] font-mono text-xs space-y-1.5">
              <div className="text-[10px] text-[#EF592A] font-bold uppercase tracking-wider mb-1">
                Synchronized Pointer Logic
              </div>
              {pseudocode.map((line, i) => (
                <div key={i} className="px-2 py-0.5 rounded bg-[#24231F]/80">
                  {line}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] font-mono text-[#69665F]">
                O(1) head ops · O(n) search/index
              </span>
              <Link
                href="/data-structures/linked-list"
                className="text-xs font-bold text-[#EF592A] hover:underline"
              >
                Open Full Linked List Lab →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
