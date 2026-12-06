import React from 'react';

const SPEEDS = [1, 2, 4];

export default function SimulationControls({
  isPlaying,
  hasPending,
  speed,
  onTogglePlay,
  onStep,
  onReset,
  onSpeedChange,
  statusLabel,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 sm:px-5 py-3 rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] shadow-2xs">
      {/* Left Playback Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onTogglePlay}
          className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-mono font-bold transition-all active:scale-95 motion-reduce:transform-none flex items-center gap-1.5 shadow-2xs ${
            isPlaying
              ? 'bg-[#24231F] dark:bg-[#FFFDF8] text-[#FFFDF8] dark:text-[#24231F]'
              : 'bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8]'
          }`}
        >
          <span aria-hidden="true">{isPlaying ? '❚❚' : '▶'}</span>
          <span>{isPlaying ? 'Pause' : hasPending ? 'Resume' : 'Play'}</span>
        </button>

        <button
          type="button"
          onClick={onStep}
          disabled={!hasPending && isPlaying}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] hover:border-[#28533D] disabled:opacity-45 text-xs font-mono font-bold text-[#24231F] dark:text-[#FFFDF8] transition-colors"
        >
          Step ⏭
        </button>

        <button
          type="button"
          onClick={onReset}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] hover:border-[#EF592A] text-xs font-mono font-bold text-[#69665F] dark:text-[#A09D95] hover:text-[#EF592A] transition-colors"
        >
          Reset ↺
        </button>
      </div>

      {/* Right Speed & Simulated Status Indicator */}
      <div className="flex flex-wrap items-center gap-2.5">
        {statusLabel && (
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E4E9DD]/70 dark:bg-[#28382F]/80 text-[#28533D] dark:text-[#88C49F] text-[11px] font-mono font-semibold">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isPlaying ? 'bg-[#EF592A] animate-pulse motion-reduce:animate-none' : 'bg-[#28533D]'
              }`}
            />
            <span>{statusLabel}</span>
          </span>
        )}

        <div
          role="group"
          aria-label="Simulation speed"
          className="inline-flex items-center p-1 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630]"
        >
          <span className="px-2 text-[10px] font-mono uppercase tracking-wider text-[#69665F] dark:text-[#8E8B83]">
            Speed
          </span>
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onSpeedChange(s)}
              aria-pressed={speed === s}
              className={`min-h-[30px] px-2.5 rounded-lg text-xs font-mono font-bold transition-colors ${
                speed === s
                  ? 'bg-[#28533D] text-[#FFFDF8]'
                  : 'text-[#69665F] dark:text-[#A09D95] hover:text-[#24231F] dark:hover:text-[#FFFDF8]'
              }`}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
