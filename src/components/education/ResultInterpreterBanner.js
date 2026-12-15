import React from 'react';
import { interpretSimulationEvent } from '../../../lib/education/curriculumSchema.js';

const TONE_STYLES = {
  info: {
    container:
      'border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-[#24231F] dark:text-[#EAE7DF]',
    badge:
      'bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#84E1B0]',
    dot: 'bg-[#28533D] dark:bg-[#84E1B0]',
  },
  active: {
    container:
      'border-[#EF592A]/40 dark:border-[#EF592A]/45 bg-[#FFF6F2] dark:bg-[#271F1B] text-[#24231F] dark:text-[#FFFDF8]',
    badge: 'bg-[#EF592A] text-white',
    dot: 'bg-[#EF592A]',
  },
  success: {
    container:
      'border-[#28533D]/45 dark:border-[#84E1B0]/35 bg-[#EEF4EE] dark:bg-[#1E2B22] text-[#1A3929] dark:text-[#EAE7DF]',
    badge: 'bg-[#28533D] text-white',
    dot: 'bg-[#28533D] dark:bg-[#84E1B0]',
  },
  warning: {
    container:
      'border-amber-400/60 dark:border-amber-500/40 bg-amber-50/90 dark:bg-amber-950/30 text-amber-950 dark:text-amber-100',
    badge: 'bg-amber-600 text-white',
    dot: 'bg-amber-500',
  },
};

/**
 * Lightweight, strictly read-only simulation event interpreter banner.
 * Observes a step/metrics snapshot and renders a beginner-friendly summary
 * without owning timers, audio triggers, or simulation state.
 */
export default function ResultInterpreterBanner({
  event = null,
  guide = null,
  topicLabel = 'What Happened',
  idleMessage = 'Ready. Run or step through the lab to see live beginner explanations.',
  compact = false,
  className = '',
}) {
  let interpreted;
  try {
    interpreted = interpretSimulationEvent(event, {
      guide,
      topicLabel,
      idleMessage,
    });
  } catch {
    interpreted = {
      headline: topicLabel || 'Simulation Trace',
      detail: idleMessage,
      badge: 'READY',
      tone: 'info',
      isIdle: true,
      metricsSummary: '',
    };
  }

  const palette = TONE_STYLES[interpreted.tone] || TONE_STYLES.info;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="result-interpreter-banner"
      className={`w-full min-w-0 rounded-xl border transition-colors ${
        compact ? 'px-3 py-2' : 'px-3.5 py-2.5 sm:px-4 sm:py-3'
      } ${palette.container} ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 min-w-0">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
          <span
            aria-hidden="true"
            className={`mt-1 sm:mt-0 w-2 h-2 rounded-full shrink-0 ${palette.dot}`}
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider opacity-75">
                {interpreted.headline}
              </span>
              {interpreted.metricsSummary && (
                <span className="text-[10px] font-mono opacity-80">
                  ({interpreted.metricsSummary})
                </span>
              )}
            </div>
            <p className="text-xs sm:text-[13px] font-mono leading-relaxed break-words mt-0.5">
              {interpreted.detail}
            </p>
          </div>
        </div>

        <span
          className={`self-start sm:self-center shrink-0 text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${palette.badge}`}
        >
          {interpreted.badge}
        </span>
      </div>
    </div>
  );
}
