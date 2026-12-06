import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  LAB_ALGORITHMS,
  LAB_GRAPH_DATA,
  LAB_TREE_DATA,
  generateLabSteps,
} from '../../../lib/home/homepageLabEngine';

const INITIAL_ARRAY = [48, 19, 65, 27, 82, 14, 56, 33];

export default function FeaturedInteractivePreview() {
  const [selectedAlgoId, setSelectedAlgoId] = useState('bubble');
  const [seedArray, setSeedArray] = useState([...INITIAL_ARRAY]);
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(450);

  const algoMeta = useMemo(
    () => LAB_ALGORITHMS.find((a) => a.id === selectedAlgoId) || LAB_ALGORITHMS[0],
    [selectedAlgoId]
  );

  const steps = useMemo(
    () => generateLabSteps(selectedAlgoId, seedArray, 56),
    [selectedAlgoId, seedArray]
  );

  const activeStep = steps[Math.min(stepIndex, steps.length - 1)] || steps[0];
  const isAtEnd = stepIndex >= steps.length - 1;

  useEffect(() => {
    if (!isPlaying) return undefined;
    if (isAtEnd) {
      setIsPlaying(false);
      return undefined;
    }
    const timer = setInterval(() => {
      setStepIndex((prev) => {
        if (prev >= steps.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, speed);
    return () => clearInterval(timer);
  }, [isPlaying, speed, isAtEnd, steps.length]);

  const handleSelectAlgorithm = (id) => {
    setIsPlaying(false);
    setSelectedAlgoId(id);
    setStepIndex(0);
  };

  const handleTogglePlay = () => {
    if (isAtEnd) {
      setStepIndex(0);
    }
    setIsPlaying((prev) => !prev);
  };

  const handleStep = () => {
    setIsPlaying(false);
    setStepIndex((prev) => Math.min(steps.length - 1, prev + 1));
  };

  const handleReset = () => {
    setIsPlaying(false);
    setStepIndex(0);
  };

  const handleRandomize = () => {
    setIsPlaying(false);
    const randomized = Array.from({ length: 8 }, () => Math.floor(Math.random() * 75) + 15);
    setSeedArray(randomized);
    setStepIndex(0);
  };

  return (
    <div className="w-full bg-[#FFFDF8] border border-[#DED9CE] rounded-2xl lg:rounded-3xl p-5 sm:p-8 lg:p-10 shadow-sm space-y-6">
      {/* Algorithm Selector Pills */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#DED9CE]"
        role="tablist"
        aria-label="Select live lab algorithm"
      >
        {LAB_ALGORITHMS.map((algo) => {
          const active = algo.id === selectedAlgoId;
          return (
            <button
              key={algo.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleSelectAlgorithm(algo.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold whitespace-nowrap transition-all ${
                active
                  ? 'bg-[#EF592A] text-[#FFFDF8] shadow-xs'
                  : 'bg-[#FAF8F3] border border-[#DED9CE] text-[#69665F] hover:text-[#24231F]'
              }`}
            >
              {algo.name}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 7 cols: Interactive Visualization Canvas & Controls */}
        <div className="lg:col-span-7 space-y-5">
          {/* Status & Complexity Badges */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#DED9CE]">
            <div className="flex items-center space-x-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  isPlaying ? 'bg-[#EF592A] animate-pulse' : 'bg-[#28533D]'
                }`}
              />
              <span className="text-xs font-mono font-bold tracking-wider text-[#24231F] uppercase">
                {algoMeta.name}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#E4E9DD] text-[#28533D] font-bold">
                Time: {algoMeta.time}
              </span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#F8F5ED] border border-[#DED9CE] text-[#24231F] font-bold">
                Space: {algoMeta.space}
              </span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#24231F] text-[#FFFDF8] font-bold">
                Step {stepIndex + 1} / {steps.length}
              </span>
            </div>
          </div>

          {/* Dynamic Visualization Canvas (Array / Search / Graph / Tree) */}
          <div className="w-full h-56 sm:h-64 bg-[#F8F5ED] border border-[#DED9CE] rounded-xl p-4 sm:p-6 flex items-end justify-between gap-2 relative overflow-hidden">
            {activeStep.kind === 'array' &&
              activeStep.array.map((value, idx) => {
                const isComparing = activeStep.comparing?.includes(idx);
                const isSwapping = activeStep.swapping?.includes(idx);
                const isSorted = activeStep.sorted?.includes(idx);

                let barBg = '#28533D';
                let barBorder = '#28533D';
                let textColor = '#FFFDF8';

                if (isSwapping) {
                  barBg = '#EF592A';
                  barBorder = '#d64b20';
                } else if (isComparing) {
                  barBg = '#F6DDD0';
                  barBorder = '#EF592A';
                  textColor = '#24231F';
                } else if (isSorted) {
                  barBg = '#24231F';
                  barBorder = '#24231F';
                }

                const heightPercentage = Math.max(16, (value / 95) * 100);
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end">
                    <div className="h-5 flex items-center justify-center text-[10px] font-mono font-bold mb-1">
                      {isSwapping ? (
                        <span className="text-[#EF592A]">SWAP</span>
                      ) : isComparing ? (
                        <span className="text-[#24231F]">CMP</span>
                      ) : (
                        <span className="text-[#69665F]/50">[{idx}]</span>
                      )}
                    </div>
                    <div
                      style={{
                        height: `${heightPercentage}%`,
                        backgroundColor: barBg,
                        borderColor: barBorder,
                      }}
                      className="w-full rounded-t-md border-2 transition-all duration-200 flex items-start justify-center pt-1.5"
                    >
                      <span
                        style={{ color: textColor }}
                        className="text-[10px] sm:text-xs font-mono font-bold select-none"
                      >
                        {value}
                      </span>
                    </div>
                  </div>
                );
              })}

            {activeStep.kind === 'search' && (
              <div className="w-full h-full flex flex-col justify-between">
                <div className="text-xs font-mono font-bold text-[#28533D]">
                  Target: {activeStep.target} · Range [{activeStep.low}..{activeStep.high}]
                </div>
                <div className="grid grid-cols-8 gap-1.5 sm:gap-2 items-end flex-1 py-4">
                  {activeStep.array.map((val, idx) => {
                    const inBounds = idx >= activeStep.low && idx <= activeStep.high;
                    const isMid = idx === activeStep.mid;
                    const isFound = idx === activeStep.found;
                    return (
                      <div key={idx} className="flex flex-col items-center gap-1">
                        <span className="text-[9px] font-mono font-bold text-[#EF592A]">
                          {isFound
                            ? 'FOUND'
                            : isMid
                            ? 'MID'
                            : idx === activeStep.low
                            ? 'LOW'
                            : idx === activeStep.high
                            ? 'HIGH'
                            : ''}
                        </span>
                        <div
                          className={`w-full py-3 rounded-lg border-2 text-center font-mono text-xs font-bold transition-all ${
                            isFound
                              ? 'bg-[#28533D] text-[#FFFDF8] border-[#28533D]'
                              : isMid
                              ? 'bg-[#EF592A] text-[#FFFDF8] border-[#EF592A]'
                              : inBounds
                              ? 'bg-[#FFFDF8] text-[#24231F] border-[#24231F]'
                              : 'bg-[#EAE5D8]/50 text-[#69665F]/40 border-transparent'
                          }`}
                        >
                          {val}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeStep.kind === 'graph' && (
              <svg viewBox="0 0 450 220" className="w-full h-full" aria-label="Graph traversal preview">
                {LAB_GRAPH_DATA.edges.map(([u, v]) => {
                  const n1 = LAB_GRAPH_DATA.nodes.find((n) => n.id === u);
                  const n2 = LAB_GRAPH_DATA.nodes.find((n) => n.id === v);
                  return (
                    <line
                      key={`${u}-${v}`}
                      x1={n1.x}
                      y1={n1.y}
                      x2={n2.x}
                      y2={n2.y}
                      stroke="#CFC9BC"
                      strokeWidth="2.5"
                    />
                  );
                })}
                {LAB_GRAPH_DATA.nodes.map((n) => {
                  const isActive = activeStep.active === n.id;
                  const isVisited = activeStep.visited?.includes(n.id);
                  return (
                    <g key={n.id}>
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r="20"
                        fill={isActive ? '#EF592A' : isVisited ? '#28533D' : '#FFFDF8'}
                        stroke="#24231F"
                        strokeWidth="2"
                      />
                      <text
                        x={n.x}
                        y={n.y + 4}
                        textAnchor="middle"
                        fontSize="12"
                        fontWeight="bold"
                        fill={isActive || isVisited ? '#FFFDF8' : '#24231F'}
                      >
                        {n.id}
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}

            {activeStep.kind === 'tree' && (
              <svg viewBox="0 0 420 215" className="w-full h-full" aria-label="BST traversal preview">
                {LAB_TREE_DATA.edges.map(([u, v]) => {
                  const n1 = LAB_TREE_DATA.nodes.find((n) => n.id === u);
                  const n2 = LAB_TREE_DATA.nodes.find((n) => n.id === v);
                  return (
                    <line
                      key={`${u}-${v}`}
                      x1={n1.x}
                      y1={n1.y}
                      x2={n2.x}
                      y2={n2.y}
                      stroke="#CFC9BC"
                      strokeWidth="2.5"
                    />
                  );
                })}
                {LAB_TREE_DATA.nodes.map((n) => {
                  const isActive = activeStep.active === n.id;
                  const isVisited = activeStep.visited?.includes(n.id);
                  return (
                    <g key={n.id}>
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r="18"
                        fill={isActive ? '#EF592A' : isVisited ? '#28533D' : '#FFFDF8'}
                        stroke="#24231F"
                        strokeWidth="2"
                      />
                      <text
                        x={n.x}
                        y={n.y + 4}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="bold"
                        fill={isActive || isVisited ? '#FFFDF8' : '#24231F'}
                      >
                        {n.id}
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}
          </div>

          {/* Live Execution Telemetry */}
          <div className="p-3.5 rounded-lg bg-[#F8F5ED] border border-[#DED9CE] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs font-mono">
            <div className="text-[#24231F] font-medium">
              <span className="text-[#EF592A] mr-1.5">▶</span>
              {activeStep.message}
            </div>
            <div className="flex items-center space-x-4 text-[#69665F] shrink-0 font-bold">
              <span>
                CMP: <strong className="text-[#24231F]">{activeStep.comparisons}</strong>
              </span>
              <span>
                SWAPS: <strong className="text-[#24231F]">{activeStep.swaps}</strong>
              </span>
            </div>
          </div>

          {/* Execution Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="min-h-[38px] px-4 py-2 rounded-lg text-xs font-bold font-mono tracking-wider bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] transition-all active:scale-95"
              >
                {isPlaying ? 'PAUSE ⏸' : isAtEnd ? 'REPLAY ▶' : 'PLAY ▶'}
              </button>
              <button
                type="button"
                onClick={handleStep}
                disabled={isAtEnd}
                className="min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-bold font-mono bg-[#F8F5ED] hover:bg-[#FFFDF8] disabled:opacity-40 text-[#24231F] border border-[#DED9CE] hover:border-[#24231F] transition-all"
              >
                STEP ⏭
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="min-h-[38px] px-3 py-2 rounded-lg text-xs font-bold font-mono text-[#69665F] hover:text-[#24231F] border border-[#DED9CE]"
              >
                RESET
              </button>
              {(activeStep.kind === 'array' || activeStep.kind === 'search') && (
                <button
                  type="button"
                  onClick={handleRandomize}
                  className="min-h-[38px] px-3 py-2 rounded-lg text-xs font-bold font-mono text-[#69665F] hover:text-[#24231F] border border-[#DED9CE]"
                >
                  RANDOMIZE
                </button>
              )}
            </div>

            <div className="flex items-center space-x-1 text-xs font-mono text-[#69665F]">
              <span className="mr-1">SPEED:</span>
              {[
                { label: '1x', val: 700 },
                { label: '2x', val: 400 },
                { label: '4x', val: 160 },
              ].map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setSpeed(s.val)}
                  className={`px-2 py-1 rounded text-[11px] font-bold ${
                    speed === s.val
                      ? 'bg-[#24231F] text-[#FFFDF8]'
                      : 'bg-[#F8F5ED] text-[#69665F] hover:text-[#24231F]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right 5 cols: Synchronized Pseudocode & Explanation Panel */}
        <div className="lg:col-span-5 flex flex-col justify-between space-y-5">
          <div className="space-y-2">
            <span className="text-[11px] font-mono font-bold tracking-widest text-[#EF592A] uppercase">
              Synchronized Execution State
            </span>
            <h3 className="text-2xl font-black tracking-tight text-[#24231F]">
              {algoMeta.name}
            </h3>
            <p className="text-xs sm:text-sm text-[#69665F] leading-relaxed">
              Every visual transition maps 1-to-1 to the highlighted instruction below—step forward
              one operation at a time or switch algorithms seamlessly.
            </p>
          </div>

          {/* Synchronized Pseudocode Panel */}
          <div className="p-4 rounded-xl bg-[#1C1B18] text-[#EAE7DF] font-mono text-xs space-y-1">
            <div className="text-[10px] text-[#EF592A] font-bold uppercase tracking-wider mb-2">
              Pseudocode Trace
            </div>
            {algoMeta.pseudocode.map((line, idx) => {
              const isActiveLine = idx === activeStep.line;
              return (
                <div
                  key={idx}
                  className={`px-2.5 py-1 rounded transition-colors ${
                    isActiveLine ? 'bg-[#EF592A] text-[#FFFDF8] font-bold' : 'text-[#C5C2B8]'
                  }`}
                >
                  <span className="opacity-50 mr-2">{idx + 1}</span>
                  <span>{line}</span>
                </div>
              );
            })}
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAF8F3] border border-[#DED9CE] text-xs space-y-1">
            <div className="font-mono font-bold text-[#28533D] uppercase text-[10px]">
              Current Step Explanation
            </div>
            <p className="text-[#24231F] leading-relaxed">{activeStep.message}</p>
          </div>

          <div className="pt-2 border-t border-[#DED9CE] flex flex-wrap items-center justify-between gap-2">
            <Link
              href={algoMeta.route}
              className="inline-flex items-center text-sm font-bold text-[#EF592A] hover:text-[#d64b20] group"
            >
              <span>Open Full {algoMeta.category} Visualizer</span>
              <span className="ml-1.5 group-hover:translate-x-1 transition-transform">→</span>
            </Link>
            <Link href="/algorithms" className="text-xs font-mono font-bold text-[#24231F] hover:underline">
              All Topics →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
