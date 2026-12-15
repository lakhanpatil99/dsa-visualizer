import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  MESSAGING_LABS,
  LAB_CATEGORIES,
  LAB_BY_ID,
} from '../../../lib/messaging/messagingLabsCatalog';
import { resolveMessagingLabParam } from '../../../lib/navigation/deepLink';
import FundamentalsAndProducerLab from './labs/FundamentalsAndProducerLab';
import KafkaArchitectureAndPartitionsLab from './labs/KafkaArchitectureAndPartitionsLab';
import RabbitMqExchangesLab from './labs/RabbitMqExchangesLab';
import AckRetryOrderingLabs from './labs/AckRetryOrderingLabs';
import ThroughputBackpressureLabs from './labs/ThroughputBackpressureLabs';
import LabLearningExperience from './LabLearningExperience';
import ResultInterpreterBanner from '../education/ResultInterpreterBanner';

const PROGRESS_STORAGE_KEY = 'algomania_messaging_lab_progress_v1';

export default function MessageBrokerLabDashboard() {
  const router = useRouter();
  const [selectedLabId, setSelectedLabId] = useState(null);
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Shared interactive playback controls
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [autoGenerate, setAutoGenerate] = useState(false);
  const [stepSignal, setStepSignal] = useState(0);
  const [resetSignal, setResetSignal] = useState(0);

  // Persisted progress (explored + quiz-mastered)
  const [progress, setProgress] = useState({ explored: {}, mastered: {} });

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          setProgress({
            explored: parsed.explored || {},
            mastered: parsed.mastered || {},
          });
        }
      }
    } catch {
      // Ignore unavailable storage gracefully
    }
  }, []);

  const persistProgress = useCallback((next) => {
    setProgress(next);
    try {
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const markExplored = useCallback(
    (id) => {
      if (!id) return;
      setProgress((prev) => {
        if (prev.explored[id]) return prev;
        const next = {
          ...prev,
          explored: { ...prev.explored, [id]: true },
        };
        try {
          window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
    },
    []
  );

  const markMastered = useCallback(
    (id) => {
      if (!id) return;
      setProgress((prev) => {
        const next = {
          explored: { ...prev.explored, [id]: true },
          mastered: { ...prev.mastered, [id]: true },
        };
        try {
          window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
    },
    []
  );

  useEffect(() => {
    if (!router.isReady) return;
    if (!router.query.lab) {
      setIsPlaying(false);
      setAutoGenerate(false);
      setSelectedLabId(null);
      return;
    }
    const resolvedId = resolveMessagingLabParam(router.query.lab, MESSAGING_LABS);
    if (resolvedId) {
      setIsPlaying(false);
      setAutoGenerate(false);
      setSelectedLabId((prev) => (prev === resolvedId ? prev : resolvedId));
    }
  }, [router.isReady, router.query.lab]);

  const openLab = (labId) => {
    setIsPlaying(false);
    setAutoGenerate(false);
    setSelectedLabId(labId);
    markExplored(labId);
    if (router.isReady) {
      router.push(
        { pathname: router.pathname, query: { ...router.query, lab: labId } },
        undefined,
        { shallow: true }
      );
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const closeLab = () => {
    setIsPlaying(false);
    setAutoGenerate(false);
    setSelectedLabId(null);
    if (router.isReady) {
      router.push({ pathname: router.pathname }, undefined, { shallow: true });
    }
  };

  const resetAllProgress = () => {
    persistProgress({ explored: {}, mastered: {} });
  };

  const activeLab = selectedLabId ? LAB_BY_ID[selectedLabId] : null;
  const exploredCount = Object.keys(progress.explored).length;
  const masteredCount = Object.keys(progress.mastered).length;

  const filteredLabs = MESSAGING_LABS.filter((lab) => {
    const catOk = activeCategory === 'All' || lab.category === activeCategory;
    const q = searchQuery.trim().toLowerCase();
    const queryOk =
      !q ||
      lab.title.toLowerCase().includes(q) ||
      lab.shortDescription.toLowerCase().includes(q) ||
      lab.category.toLowerCase().includes(q);
    return catOk && queryOk;
  });

  const renderLabWorkspace = (lab) => {
    const sharedProps = {
      labId: lab.id,
      isPlaying,
      speed,
      autoGenerate,
      stepSignal,
      resetSignal,
      onInteract: () => markExplored(lab.id),
    };

    switch (lab.id) {
      case 'queue-fundamentals':
      case 'producer-consumer':
        return <FundamentalsAndProducerLab {...sharedProps} />;
      case 'kafka-architecture':
      case 'kafka-topics-partitions':
      case 'kafka-consumer-groups':
      case 'kafka-replication':
        return <KafkaArchitectureAndPartitionsLab {...sharedProps} />;
      case 'rabbitmq-exchanges':
        return <RabbitMqExchangesLab {...sharedProps} />;
      case 'message-acknowledgement':
      case 'retry-dlq':
      case 'message-ordering':
        return <AckRetryOrderingLabs {...sharedProps} />;
      case 'throughput-performance':
      case 'backpressure-lag':
        return <ThroughputBackpressureLabs {...sharedProps} />;
      default:
        return null;
    }
  };

  const difficultyTone = {
    Beginner: 'bg-[#28533D]/12 text-[#28533D] dark:text-[#84E1B0]',
    Intermediate: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
    Advanced: 'bg-[#EF592A]/15 text-[#C84319] dark:text-[#FFA284]',
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-7">
      {/* Top Category & Hero Header */}
      <header className="rounded-3xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-5 sm:p-8 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-[#28533D] text-white text-[11px] font-bold uppercase tracking-wider">
              Distributed Systems &amp; Messaging Labs
            </span>
            <span className="px-3 py-1 rounded-full border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] text-[11px] font-mono text-[#524F48] dark:text-[#CCC7BC]">
              Frontend Deterministic Simulation · Educational Engine
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-3 py-1 rounded-xl bg-[#F8F5ED] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#34322B] font-semibold">
              {exploredCount}/12 Explored · {masteredCount}/12 Quizzes Passed
            </span>
            {(exploredCount > 0 || masteredCount > 0) && (
              <button
                type="button"
                onClick={resetAllProgress}
                className="px-2.5 py-1 rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 font-semibold"
              >
                Reset Progress
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <h1 className="text-2xl sm:text-4xl font-serif font-bold text-[#24231F] dark:text-[#EAE7DF] tracking-tight">
              Message Broker &amp; Queue Visualizer
            </h1>
            <p className="text-sm sm:text-base text-[#5E5B52] dark:text-[#B4AFA3] leading-relaxed">
              Understand how modern distributed applications communicate through message brokers, queues, producers, consumers, topics, partitions and event streaming through interactive simulations.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeLab ? (
              <button
                type="button"
                onClick={closeLab}
                className="px-4 py-2.5 rounded-xl bg-[#24231F] dark:bg-[#EAE7DF] text-white dark:text-[#1C1B18] text-xs font-bold hover:opacity-90 transition-opacity"
              >
                ← Back to 12-Lab Dashboard
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openLab('queue-fundamentals')}
                className="px-4 py-2.5 rounded-xl bg-[#EF592A] hover:bg-[#D94A1E] text-white text-xs font-bold shadow-sm transition-colors"
              >
                Launch Lab 1: Queue Fundamentals →
              </button>
            )}

            <Link
              href="/labs/kafka"
              className="px-3.5 py-2.5 rounded-xl border border-[#28533D]/35 bg-[#28533D]/8 hover:bg-[#28533D]/15 text-[#28533D] dark:text-[#84E1B0] text-xs font-semibold transition-colors"
            >
              Open Kafka Systems Studio
            </Link>
          </div>
        </div>
      </header>

      {/* ACTIVE LAB WORKSPACE vs 12-LAB OVERVIEW DASHBOARD */}
      {activeLab ? (
        <div className="space-y-6">
          {/* Quick Horizontal Lab Switcher */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {MESSAGING_LABS.map((lab) => {
              const current = lab.id === activeLab.id;
              const done = Boolean(progress.mastered[lab.id]);
              return (
                <button
                  key={lab.id}
                  type="button"
                  onClick={() => openLab(lab.id)}
                  className={`shrink-0 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all flex items-center gap-1.5 ${
                    current
                      ? 'border-[#EF592A] bg-[#EF592A] text-white shadow-sm'
                      : 'border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] hover:border-[#EF592A]/50'
                  }`}
                >
                  <span className="font-mono opacity-80">{lab.number}.</span>
                  <span>{lab.title}</span>
                  {done && <span aria-label="Mastered">✓</span>}
                </button>
              );
            })}
          </div>

          {/* Active Lab Banner + Consistent Simulation Controls */}
          <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono font-bold text-[#EF592A]">
                  LAB {String(activeLab.number).padStart(2, '0')} / 12
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    difficultyTone[activeLab.difficulty]
                  }`}
                >
                  {activeLab.difficulty}
                </span>
                <span className="text-[11px] text-[#6B675E] dark:text-[#B4AFA3] font-mono">
                  Est. {activeLab.estimatedTime}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#24231F] dark:text-[#EAE7DF]">
                {activeLab.title}
              </h2>
              <p className="text-xs sm:text-sm text-[#5E5B52] dark:text-[#B4AFA3]">
                {activeLab.shortDescription}
              </p>
            </div>

            {/* Consistent Simulation Playback Controls */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold text-white transition-colors ${
                  isPlaying
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-[#28533D] hover:bg-[#1F412F]'
                }`}
              >
                {isPlaying ? '⏸ Pause' : '▶ Play Simulation'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStepSignal((n) => n + 1);
                  markExplored(activeLab.id);
                }}
                className="px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] text-xs font-semibold hover:border-[#28533D]"
              >
                Step →
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setResetSignal((n) => n + 1);
                }}
                className="px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] text-xs font-semibold hover:border-rose-500"
              >
                ↺ Reset
              </button>

              <div className="flex items-center rounded-xl border border-[#DED9CE] dark:border-[#34322B] overflow-hidden text-xs font-mono">
                {[1, 2, 4].map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setSpeed(sp)}
                    className={`px-2.5 py-2 font-bold ${
                      speed === sp
                        ? 'bg-[#EF592A] text-white'
                        : 'bg-[#F8F5ED] dark:bg-[#1C1B18]'
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>

              {(activeLab.id === 'queue-fundamentals' ||
                activeLab.id === 'producer-consumer') && (
                <button
                  type="button"
                  onClick={() => setAutoGenerate((g) => !g)}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold ${
                    autoGenerate
                      ? 'border-[#EF592A] bg-[#EF592A]/15 text-[#C84319] dark:text-[#FFA284]'
                      : 'border-[#DED9CE] dark:border-[#34322B]'
                  }`}
                >
                  Auto-Generate: {autoGenerate ? 'ON' : 'OFF'}
                </button>
              )}
            </div>
          </div>

          {/* Interactive Simulator Component */}
          {renderLabWorkspace(activeLab)}

          {/* Read-Only Contextual Pipeline Summary */}
          <ResultInterpreterBanner
            compact
            topicLabel={`Lab ${String(activeLab.number).padStart(2, '0')} · ${activeLab.category}`}
            event={{
              opType: isPlaying ? 'visit' : 'complete',
              isRunning: isPlaying,
              isCompleted: !isPlaying,
              message: `Flow: ${activeLab.pipelineDiagram} · Speed ${speed}x (Browser simulation — Queue Ack pops vs Kafka pull offsets retained).`,
            }}
          />

          {/* Structured 10-Section Learning Experience + Knowledge Check */}
          <LabLearningExperience lab={activeLab} onQuizMastered={markMastered} />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Search & Category Filters */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {LAB_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                    activeCategory === cat
                      ? 'border-[#28533D] bg-[#28533D] text-white'
                      : 'border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] hover:border-[#28533D]/40'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter labs (e.g. RabbitMQ, DLQ, lag, partitions)..."
              aria-label="Filter messaging labs"
              className="w-full md:w-72 px-3.5 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] text-xs sm:text-sm"
            />
          </div>

          {/* 12-Lab Dashboard Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredLabs.map((lab) => {
              const isExplored = Boolean(progress.explored[lab.id]);
              const isMastered = Boolean(progress.mastered[lab.id]);

              return (
                <article
                  key={lab.id}
                  className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-5 flex flex-col justify-between gap-4 hover:border-[#EF592A]/60 hover:shadow-md transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono font-bold text-[#EF592A]">
                        LAB {String(lab.number).padStart(2, '0')} · {lab.category.toUpperCase()}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {isMastered ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#28533D] text-white">
                            ✓ Mastered
                          </span>
                        ) : isExplored ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300">
                            In Progress
                          </span>
                        ) : null}
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            difficultyTone[lab.difficulty]
                          }`}
                        >
                          {lab.difficulty}
                        </span>
                      </div>
                    </div>

                    <div>
                      <h2 className="text-base sm:text-lg font-bold text-[#24231F] dark:text-[#EAE7DF]">
                        {lab.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-[#5E5B52] dark:text-[#B4AFA3] mt-1 leading-relaxed">
                        {lab.shortDescription}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#F8F5ED] dark:bg-[#1C1B18] border border-[#DED9CE]/80 dark:border-[#34322B] px-3 py-2 text-[10px] font-mono text-[#524F48] dark:text-[#CCC7BC] truncate">
                      {lab.pipelineDiagram}
                    </div>

                    <ul className="space-y-1 text-xs text-[#46443E] dark:text-[#CCC7BC]">
                      {lab.objectives.slice(0, 2).map((obj, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="text-[#28533D] dark:text-[#84E1B0] font-bold">•</span>
                          <span className="line-clamp-1">{obj}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[#DED9CE]/70 dark:border-[#34322B]">
                    <span className="text-[11px] font-mono text-[#6B675E] dark:text-[#B4AFA3]">
                      Est. {lab.estimatedTime}
                    </span>
                    <button
                      type="button"
                      onClick={() => openLab(lab.id)}
                      className="px-4 py-2 rounded-xl bg-[#EF592A] hover:bg-[#D94A1E] text-white text-xs font-bold transition-colors"
                    >
                      Launch Lab →
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
