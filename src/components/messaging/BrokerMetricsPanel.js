import React from 'react';

/**
 * Reusable Live Metrics & Pure-SVG Trend Visualization Component.
 * Every displayed counter and chart point is derived strictly from simulation state.
 */
export default function BrokerMetricsPanel({
  cards = [],
  chartTitle = 'Simulated Queue & Throughput Telemetry',
  series = [],
  seriesPrimaryKey = 'queueDepth',
  seriesSecondaryKey = 'lag',
  primaryLabel = 'Queue Depth',
  secondaryLabel = 'Consumer Lag',
}) {
  const maxVal = Math.max(
    10,
    ...series.map((pt) =>
      Math.max(Number(pt[seriesPrimaryKey] || 0), Number(pt[seriesSecondaryKey] || 0))
    )
  );

  const width = 520;
  const height = 148;
  const padX = 24;
  const padY = 16;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;

  const buildPath = (key) => {
    if (!series || series.length === 0) return '';
    return series
      .map((pt, i) => {
        const x =
          series.length === 1
            ? padX + usableW / 2
            : padX + (i / (series.length - 1)) * usableW;
        const val = Math.max(0, Number(pt[key] || 0));
        const y = padY + usableH - (val / maxVal) * usableH;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  return (
    <div className="space-y-4">
      {cards.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {cards.map((c) => {
            const toneMap = {
              green:
                'border-[#28533D]/25 bg-[#28533D]/8 dark:bg-[#28533D]/20 text-[#28533D] dark:text-[#84E1B0]',
              orange:
                'border-[#EF592A]/30 bg-[#EF592A]/10 text-[#C84319] dark:text-[#FFA284]',
              red: 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300',
              amber:
                'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300',
              neutral:
                'border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] text-[#24231F] dark:text-[#EAE7DF]',
            };
            const cls = toneMap[c.tone || 'neutral'] || toneMap.neutral;

            return (
              <div
                key={c.label}
                className={`rounded-xl border px-3 py-2.5 transition-colors ${cls}`}
              >
                <div className="text-[11px] font-medium opacity-75 truncate">{c.label}</div>
                <div className="mt-0.5 text-lg font-bold tracking-tight tabular-nums">
                  {c.value}
                </div>
                {c.sub && <div className="text-[10px] opacity-70 truncate">{c.sub}</div>}
              </div>
            );
          })}
        </div>
      )}

      {series && series.length > 0 && (
        <div className="rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#24231F] dark:text-[#EAE7DF]">
                {chartTitle}
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#28533D]/10 text-[#28533D] dark:text-[#84E1B0] font-medium">
                Simulated
              </span>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#6B675E] dark:text-[#B4AFA3]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#EF592A]" />
                {primaryLabel}
              </span>
              {seriesSecondaryKey && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#28533D] dark:bg-[#6CD49E]" />
                  {secondaryLabel}
                </span>
              )}
            </div>
          </div>

          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-36 select-none"
              role="img"
              aria-label={chartTitle}
            >
              {[0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padY + usableH - ratio * usableH;
                return (
                  <g key={ratio}>
                    <line
                      x1={padX}
                      x2={width - padX}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      className="text-[#DED9CE] dark:text-[#34322B]"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                    <text
                      x={2}
                      y={y + 3}
                      fontSize="9"
                      fill="currentColor"
                      className="text-[#858075]"
                    >
                      {Math.round(maxVal * ratio)}
                    </text>
                  </g>
                );
              })}

              {seriesSecondaryKey && (
                <path
                  d={buildPath(seriesSecondaryKey)}
                  fill="none"
                  stroke="#28533D"
                  className="dark:stroke-[#6CD49E]"
                  strokeWidth="2"
                  strokeDasharray="4 2"
                  strokeLinecap="round"
                />
              )}
              <path
                d={buildPath(seriesPrimaryKey)}
                fill="none"
                stroke="#EF592A"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
      )}
    </div>
  );
}
