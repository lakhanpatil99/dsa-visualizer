import React, { useState, useEffect, useMemo } from 'react';
import { normalizeLearningGuide } from '../../../lib/education/curriculumSchema.js';
import { getEducationGuide } from '../../../lib/education/guidesCatalog.js';
import ResultInterpreterBanner from './ResultInterpreterBanner.js';

/**
 * Isolates runtime errors inside the educational companion so host labs
 * and interactive simulation canvases continue running uninterrupted.
 */
export class EducationErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage:
        error && typeof error.message === 'string' && error.message.trim()
          ? error.message
          : 'Unable to display companion guide content.',
    };
  }

  componentDidCatch() {
    // Deliberately silent so simulation controls are never disrupted
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="note"
          data-testid="education-error-fallback"
          className="rounded-2xl border border-amber-400/50 dark:border-amber-500/40 bg-amber-50/80 dark:bg-amber-950/25 p-4 text-xs font-mono text-amber-950 dark:text-amber-200"
        >
          Educational guide temporarily unavailable ({this.state.errorMessage}). Interactive lab controls remain active.
        </div>
      );
    }
    return this.props.children;
  }
}

const TABS = [
  { id: 'learn', label: 'Learn & Internals' },
  { id: 'walkthrough', label: 'Walkthrough' },
  { id: 'quiz', label: 'Knowledge Check' },
];

function MissingGuideCard({ title, labId, topicId }) {
  const displayTopic = topicId || labId || 'this lab';
  return (
    <div
      data-testid="missing-guide-fallback"
      className="rounded-xl border border-dashed border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] p-4 sm:p-5 space-y-1.5"
    >
      <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
        Curriculum Pending
      </div>
      <h4 className="text-sm font-bold text-[#24231F] dark:text-[#FFFDF8]">
        {title || `Guided curriculum for "${displayTopic}" is coming soon`}
      </h4>
      <p className="text-xs leading-relaxed text-[#5E5B52] dark:text-[#A09D95]">
        No structured guide entry is published for this topic yet. You can continue using every live simulation control without restriction.
      </p>
    </div>
  );
}

/**
 * Pure Educational Companion Shell:
 * - Can run standalone beneath any lab (`children` omitted) OR wrap `{children}` safely.
 * - Never owns simulation timers, controls, or state; consumes read-only snapshots only.
 * - Collapsing, switching tabs, or error fallbacks never remount `{children}`.
 */
function LabLearningShellInner({
  labId,
  topicId = null,
  guide: explicitGuide = undefined,
  title = '',
  event = undefined,
  showInterpreter = false,
  interpreterLabel = 'Live Step Interpreter',
  idleMessage = 'Ready. Interact with the simulation controls to trace each step.',
  defaultOpen = false,
  onQuizMastered = null,
  className = '',
  children = null,
}) {
  const [isOpen, setIsOpen] = useState(Boolean(defaultOpen));
  const [activeTab, setActiveTab] = useState('learn');
  const [selectedOption, setSelectedOption] = useState(null);
  const [checked, setChecked] = useState(false);

  const resolved = useMemo(() => {
    if (explicitGuide !== undefined) {
      const normalized = normalizeLearningGuide(explicitGuide, {
        id: labId || 'custom',
        title: title || explicitGuide?.title,
      });
      return {
        found: !normalized.isMissingContent,
        guide: normalized,
      };
    }
    return getEducationGuide(labId, topicId);
  }, [explicitGuide, labId, topicId, title]);

  const guide = resolved.guide;
  const effectiveTitle = title || guide.title;
  const quiz = guide.quiz;
  const hasQuiz = Boolean(quiz && Array.isArray(quiz.options) && quiz.options.length >= 2);
  const isCorrect = checked && hasQuiz && selectedOption === quiz.correctIndex;

  // Reset quiz UI strictly inside this companion when lab/topic switches
  useEffect(() => {
    setSelectedOption(null);
    setChecked(false);
  }, [labId, topicId, guide.id]);

  const handleSubmitQuiz = () => {
    if (selectedOption === null || !hasQuiz) return;
    setChecked(true);
    if (selectedOption === quiz.correctIndex && typeof onQuizMastered === 'function') {
      onQuizMastered({ labId, topicId, guideId: guide.id });
    }
  };

  const companionPanel = (
    <section
      aria-label={`Learning guide for ${effectiveTitle}`}
      data-testid="lab-learning-shell"
      className={`w-full min-w-0 rounded-2xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#23221E] shadow-2xs transition-colors ${className}`}
    >
      {/* Optional Read-Only Result Interpreter Strip */}
      {showInterpreter && (
        <div className="p-3 sm:p-4 border-b border-[#DED9CE] dark:border-[#383630] bg-[#F8F5ED]/60 dark:bg-[#1C1B18]/60 rounded-t-2xl">
          <ResultInterpreterBanner
            event={event}
            guide={guide}
            topicLabel={interpreterLabel}
            idleMessage={idleMessage}
            compact
          />
        </div>
      )}

      {/* Companion Header Bar (Collapsible Toggle) */}
      <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
              Guided Learning Companion · {guide.category}
            </span>
            {guide.complexityHint && (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#84E1B0] font-semibold">
                {guide.complexityHint}
              </span>
            )}
          </div>
          <h3 className="text-base sm:text-lg font-bold text-[#24231F] dark:text-[#FFFDF8] break-words">
            {effectiveTitle}
          </h3>
          <p className="text-xs text-[#5E5B52] dark:text-[#B4AFA3] leading-relaxed">
            {guide.summary}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          data-testid="learning-shell-toggle"
          className="self-start sm:self-center shrink-0 min-h-[38px] px-4 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1A1916] hover:border-[#EF592A] text-xs font-mono font-bold text-[#28533D] dark:text-[#84E1B0] transition-colors"
        >
          {isOpen ? 'Hide Guide ▲' : 'Open Learning Guide ▼'}
        </button>
      </div>

      {/* Expandable Companion Body */}
      {isOpen && (
        <div className="border-t border-[#DED9CE] dark:border-[#383630] p-4 sm:p-5 space-y-5">
          {guide.isMissingContent ? (
            <MissingGuideCard title={effectiveTitle} labId={labId} topicId={topicId} />
          ) : (
            <>
              {/* Responsive Tab Strip */}
              <div
                role="tablist"
                aria-label="Learning guide sections"
                className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#F8F5ED] dark:bg-[#1A1916] border border-[#DED9CE] dark:border-[#383630]"
              >
                {TABS.map((tab) => {
                  const active = activeTab === tab.id;
                  const disabled = tab.id === 'quiz' && !hasQuiz;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      disabled={disabled}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex-1 min-w-[115px] py-1.5 px-3 rounded-lg text-xs font-mono font-bold transition-colors disabled:opacity-40 ${
                        active
                          ? 'bg-[#28533D] text-white'
                          : 'text-[#5E5B52] dark:text-[#A09D95] hover:text-[#24231F] dark:hover:text-[#FFFDF8]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Tab 1: Learn & Internals */}
              {activeTab === 'learn' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] p-4 space-y-2.5">
                      <h4 className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
                        1 · Introduction &amp; Purpose
                      </h4>
                      {guide.introduction.whatItIs && (
                        <p className="text-xs sm:text-sm leading-relaxed text-[#3A3832] dark:text-[#EAE7DF]">
                          <strong className="font-semibold">What it is: </strong>
                          {guide.introduction.whatItIs}
                        </p>
                      )}
                      {guide.introduction.whyItMatters && (
                        <p className="text-xs leading-relaxed text-[#5E5B52] dark:text-[#C5C2B8]">
                          <strong className="font-semibold">Why it matters: </strong>
                          {guide.introduction.whyItMatters}
                        </p>
                      )}
                      {guide.introduction.problemSolved && (
                        <p className="text-xs leading-relaxed text-[#5E5B52] dark:text-[#C5C2B8]">
                          <strong className="font-semibold">Problem solved: </strong>
                          {guide.introduction.problemSolved}
                        </p>
                      )}
                    </div>

                    <div className="rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] p-4 space-y-2.5">
                      <h4 className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#28533D] dark:text-[#84E1B0]">
                        2 · How It Works Internally
                      </h4>
                      {guide.theory.intuition && (
                        <p className="text-xs sm:text-sm leading-relaxed text-[#3A3832] dark:text-[#EAE7DF]">
                          {guide.theory.intuition}
                        </p>
                      )}
                      {guide.theory.mechanics && (
                        <p className="text-xs leading-relaxed text-[#5E5B52] dark:text-[#C5C2B8]">
                          {guide.theory.mechanics}
                        </p>
                      )}
                      {guide.theory.architecture && (
                        <div className="rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#23221E] px-3 py-2 mt-1">
                          <div className="text-[9px] font-mono font-bold uppercase tracking-wider text-[#69665F] dark:text-[#A09D95]">
                            Architecture / Data Flow
                          </div>
                          <div className="text-[11px] font-mono font-semibold text-[#24231F] dark:text-[#EAE7DF] mt-0.5 break-words">
                            {guide.theory.architecture}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {guide.simulationNote && (
                    <div
                      data-testid="simulation-scope-note"
                      className="rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#F8F5ED] dark:bg-[#1A1916] px-3.5 py-2.5 text-[11px] font-mono text-[#524F48] dark:text-[#CCC7BC] leading-relaxed"
                    >
                      <strong className="text-[#EF592A] uppercase mr-1.5">Simulation Scope:</strong>
                      {guide.simulationNote}
                    </div>
                  )}

                  {guide.theory.keyTerms.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {guide.theory.keyTerms.map((item) => (
                        <div
                          key={item.term}
                          className="rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] p-3"
                        >
                          <div className="text-[11px] font-mono font-bold text-[#28533D] dark:text-[#84E1B0]">
                            {item.term}
                          </div>
                          {item.definition && (
                            <p className="text-[11px] leading-relaxed text-[#5E5B52] dark:text-[#B4AFA3] mt-1">
                              {item.definition}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {(guide.limitations.whenToUse ||
                    guide.limitations.whenNotToUse ||
                    guide.limitations.realWorldUse) && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {guide.limitations.whenToUse && (
                        <div className="rounded-xl border border-[#28533D]/25 bg-[#28533D]/5 p-3.5">
                          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#28533D] dark:text-[#84E1B0]">
                            When to Use
                          </div>
                          <p className="text-xs leading-relaxed text-[#46443E] dark:text-[#CCC7BC] mt-1">
                            {guide.limitations.whenToUse}
                          </p>
                        </div>
                      )}
                      {guide.limitations.whenNotToUse && (
                        <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-3.5">
                          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                            Watch Limitations
                          </div>
                          <p className="text-xs leading-relaxed text-[#46443E] dark:text-[#CCC7BC] mt-1">
                            {guide.limitations.whenNotToUse}
                          </p>
                        </div>
                      )}
                      {guide.limitations.realWorldUse && (
                        <div className="rounded-xl border border-[#EF592A]/25 bg-[#EF592A]/6 p-3.5">
                          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#C84319] dark:text-[#FFA284]">
                            Industry Usage
                          </div>
                          <p className="text-xs leading-relaxed text-[#46443E] dark:text-[#CCC7BC] mt-1">
                            {guide.limitations.realWorldUse}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Walkthrough & Control Guide */}
              {activeTab === 'walkthrough' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] p-4 space-y-2.5">
                      <h4 className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
                        {guide.walkthrough.exampleTitle || 'Worked Step-by-Step Example'}
                      </h4>
                      {guide.walkthrough.exampleSteps.length > 0 ? (
                        <ol className="space-y-2 list-decimal list-inside text-xs sm:text-sm text-[#46443E] dark:text-[#CCC7BC]">
                          {guide.walkthrough.exampleSteps.map((stepText, idx) => (
                            <li key={idx} className="leading-relaxed">
                              {stepText}
                            </li>
                          ))}
                        </ol>
                      ) : (
                        <p className="text-xs text-[#69665F] dark:text-[#A09D95]">
                          Use Play or Next Step above to observe each transition directly.
                        </p>
                      )}
                      {guide.walkthrough.expectedOutput && (
                        <div className="rounded-lg border border-[#28533D]/25 bg-[#28533D]/5 px-3 py-2 text-xs text-[#24231F] dark:text-[#EAE7DF]">
                          <strong className="text-[#28533D] dark:text-[#84E1B0] font-mono text-[10px] uppercase block mb-0.5">
                            What Output Means
                          </strong>
                          {guide.walkthrough.expectedOutput}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] p-4 space-y-2.5">
                      <h4 className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#28533D] dark:text-[#84E1B0]">
                        What To Observe In This Lab
                      </h4>
                      {guide.walkthrough.watchFor.length > 0 ? (
                        <ul className="space-y-2 list-disc list-inside text-xs sm:text-sm text-[#46443E] dark:text-[#CCC7BC]">
                          {guide.walkthrough.watchFor.map((tip, idx) => (
                            <li key={idx} className="leading-relaxed">
                              {tip}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-[#69665F] dark:text-[#A09D95]">
                          Compare metrics before and after switching presets or parameters.
                        </p>
                      )}
                    </div>
                  </div>

                  {guide.controlGuides.length > 0 && (
                    <div
                      data-testid="control-guides-panel"
                      className="rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] p-4 space-y-2.5"
                    >
                      <h4 className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
                        Contextual Control Guide
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {guide.controlGuides.map((cg) => (
                          <div
                            key={cg.control}
                            className="rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#23221E] px-3 py-2 text-xs"
                          >
                            <span className="font-mono font-bold text-[#28533D] dark:text-[#84E1B0]">
                              {cg.control}
                            </span>
                            <p className="text-[#5E5B52] dark:text-[#C5C2B8] mt-0.5 leading-relaxed">
                              {cg.action}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: Knowledge Check */}
              {activeTab === 'quiz' && hasQuiz && (
                <div className="rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
                      Quick Knowledge Check
                    </span>
                    {checked && (
                      <span
                        className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded-full ${
                          isCorrect
                            ? 'bg-[#28533D] text-white'
                            : 'bg-rose-600 text-white'
                        }`}
                      >
                        {isCorrect ? 'Correct' : 'Try Again'}
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-semibold text-[#24231F] dark:text-[#FFFDF8]">
                    {quiz.question}
                  </p>

                  <div className="space-y-2">
                    {quiz.options.map((opt, idx) => {
                      const isPicked = selectedOption === idx;
                      const isAnswer = idx === quiz.correctIndex;
                      let optionStyle =
                        'border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] hover:border-[#28533D]/60';
                      if (checked && isAnswer) {
                        optionStyle =
                          'border-[#28533D] bg-[#28533D]/12 text-[#1A3929] dark:text-[#84E1B0]';
                      } else if (checked && isPicked && !isAnswer) {
                        optionStyle =
                          'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300';
                      } else if (isPicked) {
                        optionStyle = 'border-[#EF592A] bg-[#EF592A]/10';
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setSelectedOption(idx);
                            setChecked(false);
                          }}
                          className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm transition-colors flex items-center gap-2.5 ${optionStyle}`}
                        >
                          <span
                            className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 text-[10px] font-mono font-bold ${
                              isPicked
                                ? 'border-[#EF592A] bg-[#EF592A] text-white'
                                : 'border-[#9D988C]'
                            }`}
                          >
                            {String.fromCharCode(65 + idx)}
                          </span>
                          <span className="min-w-0 break-words">{opt}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={selectedOption === null}
                      onClick={handleSubmitQuiz}
                      className="px-4 py-2 rounded-xl bg-[#28533D] hover:bg-[#1F412F] disabled:opacity-40 text-white text-xs font-mono font-bold transition-colors"
                    >
                      Check Answer
                    </button>
                    {checked && (
                      <p className="text-xs leading-relaxed text-[#46443E] dark:text-[#CCC7BC] flex-1 min-w-[200px]">
                        {quiz.explanation}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );

  // Render optional `{children}` completely outside EducationErrorBoundary & collapse state
  // so host lab state, timers, and controls can never unmount or be disturbed.
  if (children) {
    return (
      <div className="w-full space-y-5">
        {children}
        <EducationErrorBoundary>{companionPanel}</EducationErrorBoundary>
      </div>
    );
  }

  return <EducationErrorBoundary>{companionPanel}</EducationErrorBoundary>;
}

export default function LabLearningShell(props) {
  return <LabLearningShellInner {...props} />;
}
