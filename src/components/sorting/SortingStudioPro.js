import React, { useState, useEffect, useMemo, useCallback, useContext } from 'react';
import { useRouter } from 'next/router';
import SaveProgressButton from '../SaveProgressButton';
import LabLearningShell from '../education/LabLearningShell';
import { DarkModeContext } from '../../../context/ThemeContext';
import { dispatchAudio, AudioEventTypes } from '../../audio';
import { resolveSortingAlgoParam } from '../../../lib/navigation/deepLink';
import {
  SORTING_CATALOG,
  DEFAULT_STUDIO_ARRAY,
  generatePresetArray,
  parseCustomArrayInput,
  buildSortingTrace,
  benchmarkAllSortingAlgorithms,
} from '../../../lib/sorting/sortingStudioEngine';

const VIEW_MODES = [
  { id: 'bars', label: 'Bars & Arcs' },
  { id: 'scatter', label: 'Scatter Nodes' },
  { id: 'spectrum', label: 'Heat Spectrum' },
];

const PRESETS = [
  { id: 'random', label: 'Random' },
  { id: 'nearly_sorted', label: 'Nearly Sorted' },
  { id: 'reversed', label: 'Worst (Rev)' },
  { id: 'few_unique', label: 'Few Unique' },
  { id: 'pyramid', label: 'Pyramid' },
];

const SPEEDS = [
  { label: '0.25x', value: 0.25 },
  { label: '0.5x', value: 0.5 },
  { label: '1x', value: 1 },
  { label: '2x', value: 2 },
  { label: '4x', value: 4 },
];

export default function SortingStudioPro() {
  const router = useRouter();
  const { isDarkMode } = useContext(DarkModeContext);

  const [selectedAlgoId, setSelectedAlgoId] = useState('bubble');
  const [baseArray, setBaseArray] = useState(DEFAULT_STUDIO_ARRAY);
  const [arraySize, setArraySize] = useState(DEFAULT_STUDIO_ARRAY.length);
  const [customInput, setCustomInput] = useState(DEFAULT_STUDIO_ARRAY.join(', '));
  const [customError, setCustomError] = useState('');

  const [viewMode, setViewMode] = useState('bars');
  const [rightTab, setRightTab] = useState('code'); // 'code' | 'benchmark'
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);

  const [frameIndex, setFrameIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  const activeMeta = useMemo(
    () => SORTING_CATALOG.find((a) => a.id === selectedAlgoId) || SORTING_CATALOG[0],
    [selectedAlgoId]
  );

  // Instant synchronous deterministic trace capture whenever algo or dataset changes
  const frames = useMemo(
    () => buildSortingTrace(selectedAlgoId, baseArray),
    [selectedAlgoId, baseArray]
  );

  const benchmarks = useMemo(
    () => benchmarkAllSortingAlgorithms(baseArray),
    [baseArray]
  );

  const totalFrames = Math.max(1, frames.length);
  const safeFrameIdx = Math.min(frameIndex, totalFrames - 1);
  const currentFrame = frames[safeFrameIdx] || frames[0];
  const isCompleted = safeFrameIdx === totalFrames - 1 && totalFrames > 1;
  const isPaused = !isPlaying && safeFrameIdx > 0 && !isCompleted;

  // Sync URL ?algo= parameter on mount & browser back/forward
  useEffect(() => {
    if (!router.isReady || !router.query.algo) return;
    const resolved = resolveSortingAlgoParam(router.query.algo, 'bubble');
    setSelectedAlgoId((prev) => (prev === resolved ? prev : resolved));
  }, [router.isReady, router.query.algo]);

  const selectAlgorithm = useCallback(
    (nextId) => {
      const resolved = resolveSortingAlgoParam(nextId, 'bubble');
      setSelectedAlgoId(resolved);
      if (router.isReady) {
        router.push(
          { pathname: router.pathname, query: { ...router.query, algo: resolved } },
          undefined,
          { shallow: true }
        );
      }
    },
    [router]
  );

  // Reset frame pointer whenever dataset or algorithm switches
  useEffect(() => {
    setIsPlaying(false);
    setFrameIndex(0);
  }, [selectedAlgoId, baseArray]);

  // Clean playback loop with deterministic speed scaling and full unmount cleanup
  useEffect(() => {
    if (!isPlaying) return undefined;
    if (safeFrameIdx >= totalFrames - 1) {
      setIsPlaying(false);
      return undefined;
    }

    const delayMs = Math.max(35, Math.round(320 / speed));
    const timer = window.setTimeout(() => {
      const nextIdx = Math.min(totalFrames - 1, safeFrameIdx + 1);
      const nextFrame = frames[nextIdx];
      setFrameIndex(nextIdx);

      if (nextFrame) {
        if (nextFrame.opType === 'done') {
          dispatchAudio(AudioEventTypes.SORT_COMPLETE, { priority: true, force: true });
          setIsPlaying(false);
        } else if (nextFrame.opType === 'swap' || nextFrame.opType === 'write') {
          const val = nextFrame.array[nextFrame.currentIndex] || 50;
          dispatchAudio(AudioEventTypes.SORT_SWAP, { valueRatio: val / 100 });
        } else if (nextFrame.opType === 'pivot') {
          dispatchAudio(AudioEventTypes.SORT_PIVOT);
        } else if (nextFrame.opType === 'compare') {
          const val = nextFrame.array[nextFrame.currentIndex] || 50;
          dispatchAudio(AudioEventTypes.SORT_COMPARE, { valueRatio: val / 100 });
        }
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [isPlaying, safeFrameIdx, totalFrames, speed, frames]);

  const handlePlayToggle = useCallback(() => {
    if (isCompleted) {
      setFrameIndex(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
  }, [isCompleted]);

  const handleStepForward = useCallback(() => {
    setIsPlaying(false);
    setFrameIndex((i) => Math.min(totalFrames - 1, i + 1));
  }, [totalFrames]);

  const handleStepBackward = useCallback(() => {
    setIsPlaying(false);
    setFrameIndex((i) => Math.max(0, i - 1));
  }, []);

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setFrameIndex(0);
  }, []);

  // Keyboard shortcuts (Space, Left, Right, R) safely ignoring inputs
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handlePlayToggle();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepForward();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepBackward();
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        handleReset();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePlayToggle, handleStepForward, handleStepBackward, handleReset]);

  const applyPreset = (presetId, sizeOverride = arraySize) => {
    setIsPlaying(false);
    const nextArr = generatePresetArray(presetId, sizeOverride);
    setBaseArray(nextArr);
    setCustomInput(nextArr.join(', '));
    setCustomError('');
  };

  const handleSizeChange = (nextSize) => {
    setArraySize(nextSize);
    applyPreset('random', nextSize);
  };

  const handleApplyCustom = (e) => {
    e.preventDefault();
    const res = parseCustomArrayInput(customInput);
    if (!res.valid) {
      setCustomError(res.error);
      return;
    }
    setIsPlaying(false);
    setBaseArray(res.array);
    setArraySize(res.array.length);
    setCustomError('');
  };

  const arr = currentFrame?.array || baseArray;
  const maxVal = Math.max(100, ...arr);
  const sortedSet = useMemo(
    () => new Set(currentFrame?.sortedIndices || []),
    [currentFrame?.sortedIndices]
  );

  const codeLines = activeMeta.pseudocode.split('\n');

  // Coordinates helper for SVG comparison/swap arc overlay
  const showArc =
    viewMode === 'bars' &&
    currentFrame &&
    currentFrame.currentIndex >= 0 &&
    currentFrame.comparingIndex >= 0 &&
    currentFrame.currentIndex !== currentFrame.comparingIndex;

  const arcLeftIdx = showArc
    ? Math.min(currentFrame.currentIndex, currentFrame.comparingIndex)
    : 0;
  const arcRightIdx = showArc
    ? Math.max(currentFrame.currentIndex, currentFrame.comparingIndex)
    : 0;

  const xPercentForIndex = (idx) => ((idx + 0.5) / Math.max(1, arr.length)) * 100;

  return (
    <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5">
      {/* ====================================================================
          HERO HEADER & ALGORITHM SWITCHER PILLS
         ==================================================================== */}
      <header className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-[#28533D] text-white">
                Sorting Studio Pro
              </span>
              <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#EF592A]/12 text-[#C84319] dark:text-[#FFA284]">
                {activeMeta.family}
              </span>
              <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full border border-[#DED9CE] dark:border-[#34322B] text-[#5E5B52] dark:text-[#CCC7BC]">
                {activeMeta.stable ? 'Stable' : 'Unstable'} · {activeMeta.inPlace ? 'In-Place' : 'Aux Memory'}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-serif font-bold tracking-tight">
                {activeMeta.name}
              </h1>
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-lg bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#84E1B0]">
                Time: {activeMeta.complexity.time} · Space: {activeMeta.complexity.space}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Switcher Pills */}
            <div className="inline-flex rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1A1916] p-0.5">
              {VIEW_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                    viewMode === m.id
                      ? 'bg-[#24231F] dark:bg-[#EAE7DF] text-white dark:text-[#1A1916] shadow-xs'
                      : 'text-[#69665F] dark:text-[#A09D95] hover:text-[#24231F] dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowLeftPanel((v) => !v)}
              className="px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#34322B] text-xs font-mono font-semibold hover:border-[#EF592A]"
            >
              {showLeftPanel ? 'Hide Controls' : 'Show Controls'}
            </button>

            <button
              type="button"
              onClick={() => setShowRightPanel((v) => !v)}
              className="px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#34322B] text-xs font-mono font-semibold hover:border-[#EF592A]"
            >
              {showRightPanel ? 'Hide Inspector' : 'Show Inspector'}
            </button>
          </div>
        </div>

        {/* Horizontal Algorithm Pill Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {SORTING_CATALOG.map((algo) => {
            const active = algo.id === selectedAlgoId;
            return (
              <button
                key={algo.id}
                type="button"
                onClick={() => selectAlgorithm(algo.id)}
                className={`shrink-0 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  active
                    ? 'border-[#EF592A] bg-[#EF592A] text-white shadow-sm'
                    : 'border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1A1916] hover:border-[#EF592A]/50'
                }`}
              >
                <span>{algo.name}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-black/5 dark:bg-white/10 text-[#69665F] dark:text-[#A09D95]'
                  }`}
                >
                  {algo.complexity.time}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      {/* ====================================================================
          MAIN 3-ZONE STUDIO GRID
         ==================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT PANEL: DATASET BUILDER + CLOUD SAVE */}
        {showLeftPanel && (
          <aside className="lg:col-span-3 space-y-4">
            <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 space-y-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
                  Dataset Lab
                </span>
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-[#F8F5ED] dark:bg-[#1A1916] border border-[#DED9CE] dark:border-[#34322B]">
                  N = {arr.length}
                </span>
              </div>

              {/* Array Size Slider */}
              <label className="block space-y-1.5 text-xs">
                <div className="flex justify-between font-semibold">
                  <span>Elements Count</span>
                  <span className="font-mono text-[#EF592A]">{arraySize} items</span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={32}
                  value={arraySize}
                  onChange={(e) => handleSizeChange(Number(e.target.value))}
                  aria-label="Array element count"
                  className="w-full accent-[#EF592A]"
                />
              </label>

              {/* 5 Preset Distributions */}
              <div className="space-y-1.5">
                <span className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#69665F] dark:text-[#A09D95]">
                  Distribution Presets
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p.id)}
                      className="px-2.5 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1A1916] hover:border-[#EF592A] text-[11px] font-mono font-bold transition-colors text-left"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Input Builder */}
              <form onSubmit={handleApplyCustom} className="space-y-2 pt-2 border-t border-[#DED9CE]/70 dark:border-[#34322B]">
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#69665F] dark:text-[#A09D95]">
                  Custom Array Input
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    placeholder="52, 28, 84, 38..."
                    aria-label="Custom comma-separated numbers"
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1A1916] text-xs font-mono"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-xl bg-[#28533D] hover:bg-[#1F412F] text-white text-xs font-bold shrink-0"
                  >
                    Apply
                  </button>
                </div>
                {customError && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400">{customError}</p>
                )}
              </form>
            </div>

            {/* Preserved Cloud Progress Button */}
            <SaveProgressButton
              algorithmType="sorting"
              algorithmName={activeMeta.name}
              currentState={{ array: arr, comparisons: currentFrame?.comparisons || 0, swaps: currentFrame?.swaps || 0 }}
              stepsCompleted={safeFrameIdx}
              totalSteps={Math.max(1, totalFrames - 1)}
            />
          </aside>
        )}

        {/* CENTER STAGE: ANIMATED CANVAS + NARRATION + TELEMETRY + PLAYBACK CONSOLE */}
        <section
          className={`space-y-4 ${
            showLeftPanel && showRightPanel
              ? 'lg:col-span-6'
              : showLeftPanel || showRightPanel
              ? 'lg:col-span-9'
              : 'lg:col-span-12'
          }`}
        >
          {/* Animated Visualizer Canvas Card */}
          <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 sm:p-5 shadow-sm space-y-4">
            {/* Stage Header + Live Narration */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#DED9CE]/70 dark:border-[#34322B]">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    isCompleted
                      ? 'bg-[#28533D]'
                      : isPlaying
                      ? 'bg-[#EF592A] animate-ping'
                      : 'bg-amber-500'
                  }`}
                />
                <p className="text-xs font-mono font-semibold truncate text-[#24231F] dark:text-[#EAE7DF]">
                  {currentFrame?.actionText}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 text-[11px] font-mono">
                <span className="px-2 py-0.5 rounded-lg bg-[#28533D]/12 text-[#28533D] dark:text-[#84E1B0] font-bold">
                  {currentFrame?.sortedness ?? 0}% Sorted
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-[#F8F5ED] dark:bg-[#1A1916] border border-[#DED9CE] dark:border-[#34322B]">
                  Step {safeFrameIdx}/{totalFrames - 1}
                </span>
              </div>
            </div>

            {/* Interactive SVG Comparison/Swap Arc + Bars/Dots/Spectrum Container */}
            <div className="relative h-[300px] sm:h-[340px] rounded-xl border border-[#DED9CE]/80 dark:border-[#34322B] bg-gradient-to-b from-[#FAF8F3] to-[#F4EFE4] dark:from-[#1B1A17] dark:to-[#151411] p-3 sm:p-5 overflow-hidden flex flex-col justify-end">
              {/* Background Horizontal Reference Grid */}
              <div className="absolute inset-x-4 top-10 bottom-10 pointer-events-none flex flex-col justify-between opacity-35">
                {[0, 1, 2, 3].map((line) => (
                  <div
                    key={line}
                    className="border-t border-dashed border-[#C7C0B3] dark:border-[#383630] w-full"
                  />
                ))}
              </div>

              {/* Dynamic SVG Operation Arc connecting active elements */}
              {showArc && (
                <svg
                  viewBox="0 0 100 22"
                  preserveAspectRatio="none"
                  className="absolute inset-x-3 sm:inset-x-5 top-2 h-11 w-[calc(100%-1.5rem)] sm:w-[calc(100%-2.5rem)] pointer-events-none z-20"
                  aria-hidden="true"
                >
                  <path
                    d={`M ${xPercentForIndex(arcLeftIdx)} 20 Q ${(xPercentForIndex(arcLeftIdx) + xPercentForIndex(arcRightIdx)) / 2} 2 ${xPercentForIndex(arcRightIdx)} 20`}
                    fill="none"
                    stroke={currentFrame.opType === 'swap' ? '#EF592A' : '#28533D'}
                    strokeWidth="0.9"
                    strokeDasharray={currentFrame.opType === 'swap' ? 'none' : '2 1.5'}
                    strokeLinecap="round"
                  />
                  <circle cx={xPercentForIndex(arcLeftIdx)} cy="20" r="1.3" fill="#EF592A" />
                  <circle cx={xPercentForIndex(arcRightIdx)} cy="20" r="1.3" fill="#EF592A" />
                </svg>
              )}

              {/* Elements Stage */}
              <div className="relative z-10 flex items-end justify-center gap-1 sm:gap-1.5 h-[225px] sm:h-[255px] w-full pt-8">
                {arr.map((value, idx) => {
                  const isCurr = idx === currentFrame?.currentIndex;
                  const isComp = idx === currentFrame?.comparingIndex;
                  const isPivot = idx === currentFrame?.pivotIndex;
                  const isSorted = sortedSet.has(idx) || isCompleted;
                  const isHot = isCurr || isComp;
                  const pctHeight = Math.max(12, Math.round((value / maxVal) * 100));

                  let barBg = isDarkMode ? '#524F48' : '#24231F';
                  if (isSorted) barBg = '#28533D';
                  if (isPivot) barBg = '#B45309';
                  if (isHot) {
                    barBg = currentFrame?.opType === 'swap' ? '#EF592A' : '#F97316';
                  }

                  if (viewMode === 'spectrum') {
                    const hue = isSorted
                      ? 148
                      : isHot
                      ? 16
                      : Math.round(148 - (value / maxVal) * 130);
                    barBg = `hsl(${hue}, 68%, ${isDarkMode ? 52 : 42}%)`;
                  }

                  return (
                    <div
                      key={idx}
                      className="flex-1 min-w-[10px] max-w-[44px] h-full flex flex-col items-center justify-end group"
                    >
                      {/* Value Pill */}
                      {arr.length <= 22 && (
                        <span
                          className={`text-[9px] sm:text-[11px] font-mono font-bold mb-1 transition-all duration-200 ${
                            isHot
                              ? 'text-[#EF592A] scale-110 -translate-y-0.5'
                              : isPivot
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-[#69665F] dark:text-[#A09D95]'
                          }`}
                        >
                          {value}
                        </span>
                      )}

                      {viewMode === 'scatter' ? (
                        <div className="relative w-full flex-1 flex flex-col items-center justify-end">
                          <div
                            className="w-0.5 bg-[#DED9CE] dark:bg-[#383630] transition-all duration-300"
                            style={{ height: `${pctHeight}%` }}
                          />
                          <div
                            className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full shadow-md transition-all duration-300 border-2 border-white dark:border-[#1A1916]"
                            style={{
                              backgroundColor: barBg,
                              transform: isHot ? 'scale(1.35)' : 'scale(1)',
                              marginBottom: '-6px',
                            }}
                            title={`Index ${idx}: ${value}`}
                          />
                        </div>
                      ) : (
                        <div
                          className="w-full rounded-t-lg transition-all duration-300 ease-out relative"
                          style={{
                            height: `${viewMode === 'spectrum' ? '92%' : `${pctHeight}%`}`,
                            backgroundColor: barBg,
                            transform: isHot ? 'translateY(-4px) scaleX(1.06)' : 'none',
                            boxShadow: isHot
                              ? '0 8px 18px -4px rgba(239, 89, 42, 0.45)'
                              : isPivot
                              ? '0 6px 14px -4px rgba(180, 83, 9, 0.4)'
                              : 'none',
                          }}
                          title={`[${idx}] = ${value}`}
                        />
                      )}

                      {/* Index + Pointer Tag */}
                      <span
                        className={`text-[8px] sm:text-[9px] font-mono mt-1.5 font-bold ${
                          isHot
                            ? 'text-[#EF592A]'
                            : isPivot
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-[#9D988C]'
                        }`}
                      >
                        {isPivot ? 'PIV' : isCurr ? '▲' : arr.length <= 18 ? idx : ''}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Legend Row inside Canvas */}
              <div className="relative z-10 flex flex-wrap items-center justify-center gap-4 pt-2 mt-1 border-t border-[#DED9CE]/60 dark:border-[#34322B] text-[10px] font-mono text-[#69665F] dark:text-[#A09D95]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#24231F] dark:bg-[#524F48]" /> Unsorted
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#EF592A]" /> Compare / Swap
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#B45309]" /> Pivot / Min
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#28533D]" /> Sorted
                </span>
              </div>
            </div>

            {/* Live Telemetry Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { label: 'Comparisons', value: currentFrame?.comparisons ?? 0, tone: 'text-[#EF592A]' },
                { label: 'Swaps / Writes', value: currentFrame?.swaps ?? 0, tone: 'text-[#28533D] dark:text-[#84E1B0]' },
                { label: 'Array Reads', value: currentFrame?.reads ?? 0, tone: 'text-[#24231F] dark:text-[#EAE7DF]' },
                { label: 'Inversions Left', value: currentFrame?.inversions ?? 0, tone: 'text-amber-600 dark:text-amber-400' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1A1916] px-3 py-2 text-center"
                >
                  <div className="text-[10px] font-mono uppercase text-[#69665F] dark:text-[#A09D95]">
                    {stat.label}
                  </div>
                  <div className={`text-lg font-extrabold font-mono tabular-nums ${stat.tone}`}>
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ================================================================
              TIME-TRAVEL PLAYBACK & SCRUBBER CONSOLE
             ================================================================ */}
          <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 shadow-sm space-y-3">
            {/* Draggable Frame Timeline Scrubber */}
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-mono font-bold text-[#69665F] dark:text-[#A09D95] shrink-0">
                TIMELINE
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(0, totalFrames - 1)}
                value={safeFrameIdx}
                onChange={(e) => {
                  setIsPlaying(false);
                  setFrameIndex(Number(e.target.value));
                }}
                aria-label="Scrub execution timeline"
                className="flex-1 accent-[#EF592A]"
              />
              <span className="text-[11px] font-mono font-bold tabular-nums w-20 text-right">
                {safeFrameIdx} / {totalFrames - 1}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePlayToggle}
                  className="px-4 py-2 rounded-xl bg-[#EF592A] hover:bg-[#D94A1E] text-white text-xs font-mono font-bold tracking-wider shadow-xs transition-transform active:scale-95"
                >
                  {isPlaying ? '⏸ PAUSE' : isCompleted ? '↺ REPLAY' : isPaused ? '▶ RESUME' : '▶ PLAY'}
                </button>

                <button
                  type="button"
                  onClick={handleStepBackward}
                  disabled={safeFrameIdx <= 0}
                  className="px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1A1916] text-xs font-mono font-semibold disabled:opacity-40"
                >
                  ⏮ Prev
                </button>

                <button
                  type="button"
                  onClick={handleStepForward}
                  disabled={safeFrameIdx >= totalFrames - 1}
                  className="px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1A1916] text-xs font-mono font-semibold disabled:opacity-40"
                >
                  Step ⏭
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1A1916] text-xs font-mono font-semibold hover:border-rose-500"
                >
                  ↺ Reset
                </button>
              </div>

              <div className="flex items-center gap-1 font-mono text-xs">
                <span className="text-[10px] text-[#69665F] dark:text-[#A09D95] mr-1">SPEED</span>
                {SPEEDS.map((sp) => (
                  <button
                    key={sp.label}
                    type="button"
                    onClick={() => setSpeed(sp.value)}
                    className={`px-2 py-1 rounded-lg font-bold transition-colors ${
                      speed === sp.value
                        ? 'bg-[#28533D] text-white'
                        : 'bg-[#F8F5ED] dark:bg-[#1A1916] border border-[#DED9CE] dark:border-[#34322B]'
                    }`}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="text-[10px] font-mono text-[#858075] hidden sm:flex items-center gap-3">
              <span>Shortcuts: [Space] Play/Pause</span>
              <span>[← / →] Step Frame</span>
              <span>[R] Reset</span>
            </div>
          </div>
        </section>

        {/* RIGHT INSPECTOR: LIVE CODE TRACE & 9-ALGO BENCHMARK */}
        {showRightPanel && (
          <aside className="lg:col-span-3 space-y-4">
            <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 shadow-sm space-y-4">
              {/* Tab Switcher */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F8F5ED] dark:bg-[#1A1916] border border-[#DED9CE] dark:border-[#34322B] text-xs font-mono font-bold">
                <button
                  type="button"
                  onClick={() => setRightTab('code')}
                  className={`py-1.5 rounded-lg transition-colors ${
                    rightTab === 'code' ? 'bg-[#28533D] text-white' : 'text-[#69665F] dark:text-[#A09D95]'
                  }`}
                >
                  Code &amp; Bounds
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('benchmark')}
                  className={`py-1.5 rounded-lg transition-colors ${
                    rightTab === 'benchmark' ? 'bg-[#EF592A] text-white' : 'text-[#69665F] dark:text-[#A09D95]'
                  }`}
                >
                  9-Algo Race
                </button>
              </div>

              {rightTab === 'code' ? (
                <div className="space-y-4">
                  {/* Complexity Bounds Matrix */}
                  <div className="grid grid-cols-3 gap-1.5 text-center font-mono">
                    {[
                      { k: 'BEST', v: activeMeta.complexity.bestCase, accent: 'text-[#28533D] dark:text-[#84E1B0]' },
                      { k: 'AVG', v: activeMeta.complexity.averageCase, accent: 'text-[#EF592A]' },
                      { k: 'WORST', v: activeMeta.complexity.worstCase, accent: 'text-rose-600 dark:text-rose-400' },
                    ].map((b) => (
                      <div
                        key={b.k}
                        className="rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1A1916] p-2"
                      >
                        <div className="text-[9px] text-[#69665F] dark:text-[#A09D95]">{b.k}</div>
                        <div className={`text-[11px] font-bold mt-0.5 ${b.accent}`}>{b.v}</div>
                      </div>
                    ))}
                  </div>

                  {/* Line-Synced Pseudocode Viewer */}
                  <div className="rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FAF8F3] dark:bg-[#161513] overflow-hidden">
                    <div className="px-3 py-2 border-b border-[#DED9CE] dark:border-[#34322B] flex items-center justify-between text-[10px] font-mono font-bold uppercase text-[#69665F] dark:text-[#A09D95]">
                      <span>Live Code Execution</span>
                      <span className="text-[#EF592A]">Line {currentFrame?.line || 1}</span>
                    </div>
                    <div className="p-2 font-mono text-[11px] leading-relaxed overflow-x-auto">
                      {codeLines.map((lineText, i) => {
                        const lineNum = i + 1;
                        const activeLine = lineNum === (currentFrame?.line || 1);
                        return (
                          <div
                            key={lineNum}
                            className={`flex items-start px-2 py-0.5 rounded-md transition-colors ${
                              activeLine
                                ? 'bg-[#EF592A]/16 border-l-2 border-[#EF592A] font-bold text-[#24231F] dark:text-white'
                                : 'text-[#5E5B52] dark:text-[#A09D95]'
                            }`}
                          >
                            <span className="w-5 shrink-0 text-[10px] opacity-60 select-none">
                              {lineNum}
                            </span>
                            <pre className="whitespace-pre font-mono">{lineText}</pre>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="text-[11px] text-[#69665F] dark:text-[#A09D95]">
                    Simulated efficiency ranking on your current <strong>{arr.length}-element</strong> array (click any row to switch):
                  </div>

                  <div className="space-y-1.5 max-h-[370px] overflow-y-auto pr-1">
                    {benchmarks.map((b, rank) => {
                      const isCurrAlgo = b.id === selectedAlgoId;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => selectAlgorithm(b.id)}
                          className={`w-full text-left rounded-xl border p-2.5 transition-all ${
                            isCurrAlgo
                              ? 'border-[#EF592A] bg-[#EF592A]/10'
                              : 'border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1A1916] hover:border-[#28533D]'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span>
                              #{rank + 1} {b.name}
                            </span>
                            <span className="font-mono text-[10px] text-[#28533D] dark:text-[#84E1B0]">
                              {b.steps} steps
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[10px] font-mono text-[#69665F] dark:text-[#A09D95]">
                            <span>Cmp: {b.comparisons}</span>
                            <span>Writes: {b.swaps}</span>
                            <span>{b.time}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Non-Invasive Educational Companion Panel */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-8">
        <LabLearningShell
          labId="sorting"
          topicId={selectedAlgoId}
          showInterpreter
          interpreterLabel={`${activeMeta.name} Step Interpreter`}
          event={{
            opType: currentFrame?.opType,
            actionText: currentFrame?.actionText,
            sortedness: currentFrame?.sortedness,
            isCompleted,
            isRunning: isPlaying,
            isPaused,
          }}
        />
      </div>
    </div>
  );
}
