import React, { useState, useEffect } from 'react';
import { LAB_LEARNING_GUIDES } from '../../../lib/kafka/kafkaCatalog';

export default function LearningPanel({ activeSectionId }) {
  const guide = LAB_LEARNING_GUIDES[activeSectionId] || LAB_LEARNING_GUIDES.studio;
  const [showTechnical, setShowTechnical] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState(null);

  useEffect(() => {
    setShowTechnical(false);
    setSelectedChoice(null);
  }, [activeSectionId]);

  const isCorrect =
    selectedChoice !== null && guide.quiz && selectedChoice === guide.quiz.correctIndex;

  return (
    <section
      aria-label="Guided learning companion"
      className="rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-4 sm:p-6 space-y-5 shadow-2xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#DED9CE] dark:border-[#383630] pb-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
            Guided Lab Guide
          </span>
          <h3 className="text-lg sm:text-xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8] mt-0.5">
            {guide.title}
          </h3>
        </div>

        <button
          type="button"
          onClick={() => setShowTechnical((s) => !s)}
          aria-expanded={showTechnical}
          className="self-start sm:self-auto min-h-[36px] px-3.5 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] hover:border-[#28533D] text-xs font-mono font-bold text-[#28533D] dark:text-[#88C49F] transition-colors"
        >
          {showTechnical ? 'Hide Technical Details ▲' : 'Show Technical Details ▼'}
        </button>
      </div>

      {/* Concise 4-Card Learning Flow */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] space-y-1">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
            1 · What We Build
          </div>
          <p className="text-xs text-[#4B4943] dark:text-[#C5C2B8] leading-relaxed">
            {guide.whatWeBuild}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] space-y-1">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#28533D] dark:text-[#88C49F]">
            2 · Event Journey
          </div>
          <p className="text-xs text-[#4B4943] dark:text-[#C5C2B8] leading-relaxed">
            {guide.whatHappens}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] space-y-1">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#28533D] dark:text-[#88C49F]">
            3 · Experiment
          </div>
          <p className="text-xs text-[#4B4943] dark:text-[#C5C2B8] leading-relaxed">
            {guide.experimentHint}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] space-y-1">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
            4 · Failure Insight
          </div>
          <p className="text-xs text-[#4B4943] dark:text-[#C5C2B8] leading-relaxed">
            {guide.failureHint}
          </p>
        </div>
      </div>

      {/* Optional Advanced Internals */}
      {showTechnical && (
        <div className="p-4 rounded-xl bg-[#E4E9DD]/55 dark:bg-[#28382F]/60 border border-[#28533D]/25 text-xs sm:text-sm text-[#24231F] dark:text-[#EAE7DF] leading-relaxed animate-fadeIn motion-reduce:animate-none space-y-2.5">
          <div>
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#28533D] dark:text-[#88C49F] block mb-1">
              Architecture Internals
            </span>
            {guide.technicalDetails}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-[#28533D]/15 text-[11px] font-mono">
            <div className="p-2 rounded-lg bg-[#FFFDF8]/75 dark:bg-[#1C1B18]/75">
              <strong className="text-[#EF592A] block">Zero-Copy (`sendfile`)</strong>
              <span>OS streams page-cache bytes straight to NIC socket, skipping user-space copies.</span>
            </div>
            <div className="p-2 rounded-lg bg-[#FFFDF8]/75 dark:bg-[#1C1B18]/75">
              <strong className="text-[#28533D] dark:text-[#88C49F] block">Sequential Disk I/O</strong>
              <span>Append-only partition segments avoid slow random disk seeks &amp; pair with OS cache.</span>
            </div>
            <div className="p-2 rounded-lg bg-[#FFFDF8]/75 dark:bg-[#1C1B18]/75">
              <strong className="text-[#EF592A] block">Retention vs Compaction</strong>
              <span>Delete segments by `retention.ms`/`bytes` or retain latest value per key (`compact`).</span>
            </div>
            <div className="p-2 rounded-lg bg-[#FFFDF8]/75 dark:bg-[#1C1B18]/75">
              <strong className="text-[#28533D] dark:text-[#88C49F] block">Browser Simulation</strong>
              <span>Deterministic educational model; no live external Kafka broker or Zookeeper/KRaft runs.</span>
            </div>
          </div>
        </div>
      )}

      {/* Short Interactive Knowledge Check */}
      {guide.quiz && (
        <div className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] space-y-3">
          <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#28533D] dark:text-[#88C49F]">
            Knowledge Check
          </div>
          <p className="text-xs sm:text-sm font-semibold text-[#24231F] dark:text-[#FFFDF8]">
            {guide.quiz.question}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {guide.quiz.options.map((option, idx) => {
              const isPicked = selectedChoice === idx;
              const isRightOption = idx === guide.quiz.correctIndex;
              let btnStyle =
                'bg-[#FFFDF8] dark:bg-[#24231F] border-[#DED9CE] dark:border-[#383630] text-[#24231F] dark:text-[#EAE7DF] hover:border-[#EF592A]';
              if (selectedChoice !== null) {
                if (isRightOption) {
                  btnStyle =
                    'bg-[#E4E9DD] dark:bg-[#28382F] border-[#28533D] text-[#28533D] dark:text-[#88C49F] font-semibold';
                } else if (isPicked) {
                  btnStyle =
                    'bg-red-50 dark:bg-red-950/40 border-red-400 text-red-800 dark:text-red-300';
                }
              }

              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => setSelectedChoice(idx)}
                  className={`text-left p-3 rounded-xl border text-xs leading-snug transition-colors ${btnStyle}`}
                >
                  {option}
                </button>
              );
            })}
          </div>

          {selectedChoice !== null && (
            <p
              className={`text-xs leading-relaxed ${
                isCorrect
                  ? 'text-[#28533D] dark:text-[#88C49F]'
                  : 'text-[#EF592A] dark:text-[#F59E0B]'
              }`}
            >
              <strong>{isCorrect ? 'Correct:' : 'Not quite:'}</strong> {guide.quiz.explanation}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
