import React, { useState, useEffect } from 'react';

/**
 * Structured Educational Companion Panel displayed alongside or beneath every lab:
 * - Overview & Learning Objectives
 * - Architecture Summary
 * - Step-by-Step Guide & Internal Broker Mechanics
 * - Real-World Production Use Case
 * - Common Mistakes & Key Takeaways
 * - Interactive Knowledge Check Quiz
 */
export default function LabLearningExperience({ lab, onQuizMastered }) {
  const [selectedOption, setSelectedOption] = useState(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    setSelectedOption(null);
    setChecked(false);
  }, [lab?.id]);

  if (!lab) return null;
  const guide = lab.learningGuide;
  const quiz = guide?.quiz;
  const isCorrect = checked && selectedOption === quiz?.correctIndex;

  const handleSubmitQuiz = () => {
    if (selectedOption === null) return;
    setChecked(true);
    if (selectedOption === quiz?.correctIndex && onQuizMastered) {
      onQuizMastered(lab.id);
    }
  };

  return (
    <section
      aria-label={`Learning guide for ${lab.title}`}
      className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-5 sm:p-6 shadow-sm space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DED9CE] dark:border-[#34322B] pb-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#EF592A]">
            Deep Learning Companion · Lab {lab.number}
          </div>
          <h3 className="text-lg font-bold text-[#24231F] dark:text-[#EAE7DF] mt-0.5">
            {lab.title}: Architecture, Internals &amp; Trade-Offs
          </h3>
        </div>
        <span className="text-xs px-3 py-1 rounded-full border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] font-mono text-[#524F48] dark:text-[#CCC7BC]">
          {lab.pipelineDiagram}
        </span>
      </div>

      {/* Overview & Learning Objectives */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#28533D] dark:text-[#84E1B0]">
            Concept Overview
          </h4>
          <p className="text-sm leading-relaxed text-[#46443E] dark:text-[#CCC7BC]">
            {guide.overview}
          </p>
          <div className="rounded-xl bg-[#F8F5ED] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#34322B] p-3 mt-2">
            <div className="text-[11px] font-semibold text-[#6B675E] dark:text-[#9D988C] uppercase">
              System Flow Summary
            </div>
            <div className="text-xs font-mono font-medium text-[#24231F] dark:text-[#EAE7DF] mt-1">
              {guide.conceptArchitecture}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#28533D] dark:text-[#84E1B0]">
            Learning Objectives
          </h4>
          <ul className="space-y-2">
            {lab.objectives.map((obj, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-sm text-[#46443E] dark:text-[#CCC7BC]"
              >
                <span className="mt-1 inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#28533D] text-white text-[10px] font-bold shrink-0">
                  {idx + 1}
                </span>
                <span>{obj}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Step-by-Step + Broker Internals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2 border-t border-[#DED9CE]/70 dark:border-[#34322B]">
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#28533D] dark:text-[#84E1B0]">
            Try This Step-by-Step
          </h4>
          <ol className="space-y-1.5 list-decimal list-inside text-sm text-[#46443E] dark:text-[#CCC7BC]">
            {guide.stepByStep.map((step, idx) => (
              <li key={idx} className="leading-relaxed">
                {step}
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-3">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#28533D] dark:text-[#84E1B0] mb-1">
              Internal Broker Mechanics
            </h4>
            <p className="text-sm leading-relaxed text-[#46443E] dark:text-[#CCC7BC]">
              {guide.internals}
            </p>
          </div>
          <div className="rounded-xl border border-[#EF592A]/25 bg-[#EF592A]/8 p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#C84319] dark:text-[#FFA284]">
              Real-World Production Use Case
            </div>
            <p className="text-xs sm:text-sm text-[#3A3832] dark:text-[#EAE7DF] mt-1 leading-relaxed">
              {guide.realWorldUseCase}
            </p>
          </div>
        </div>
      </div>

      {/* Common Mistakes & Key Takeaways */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#DED9CE]/70 dark:border-[#34322B]">
        <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300 mb-2">
            Common Production Mistakes
          </h4>
          <ul className="space-y-1.5 text-xs sm:text-sm text-[#46443E] dark:text-[#CCC7BC] list-disc list-inside">
            {guide.commonMistakes.map((m, idx) => (
              <li key={idx}>{m}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-[#28533D]/25 bg-[#28533D]/6 p-3.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#28533D] dark:text-[#84E1B0] mb-2">
            Key Architectural Takeaways
          </h4>
          <ul className="space-y-1.5 text-xs sm:text-sm text-[#46443E] dark:text-[#CCC7BC] list-disc list-inside">
            {guide.keyTakeaways.map((t, idx) => (
              <li key={idx}>{t}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Interactive Knowledge Check */}
      {quiz && (
        <div className="rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#EF592A]">
              Knowledge Check
            </span>
            {checked && (
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                  isCorrect
                    ? 'bg-[#28533D] text-white'
                    : 'bg-rose-600 text-white'
                }`}
              >
                {isCorrect ? 'Correct — Concept Mastered!' : 'Review & Try Again'}
              </span>
            )}
          </div>

          <p className="text-sm font-semibold text-[#24231F] dark:text-[#EAE7DF] mb-3">
            {quiz.question}
          </p>

          <div className="space-y-2">
            {quiz.options.map((opt, idx) => {
              const isSelected = selectedOption === idx;
              const isAnswer = idx === quiz.correctIndex;
              let rowStyle =
                'border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] hover:border-[#28533D]/50';
              if (checked && isAnswer) {
                rowStyle =
                  'border-[#28533D] bg-[#28533D]/12 text-[#1A3929] dark:text-[#84E1B0]';
              } else if (checked && isSelected && !isAnswer) {
                rowStyle = 'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300';
              } else if (isSelected) {
                rowStyle = 'border-[#EF592A] bg-[#EF592A]/10';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setSelectedOption(idx);
                    setChecked(false);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm transition-all flex items-center gap-2.5 ${rowStyle}`}
                >
                  <span
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 text-[10px] font-bold ${
                      isSelected
                        ? 'border-[#EF592A] bg-[#EF592A] text-white'
                        : 'border-[#9D988C]'
                    }`}
                  >
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={selectedOption === null}
              onClick={handleSubmitQuiz}
              className="px-4 py-2 rounded-xl bg-[#28533D] hover:bg-[#1F412F] disabled:opacity-40 text-white text-xs font-semibold transition-colors"
            >
              Check Answer
            </button>
            {checked && (
              <p className="text-xs text-[#46443E] dark:text-[#CCC7BC] flex-1 min-w-[220px]">
                {quiz.explanation}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
