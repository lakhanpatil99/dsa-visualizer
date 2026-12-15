import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { LAB_SECTIONS } from '../../../lib/kafka/kafkaCatalog';
import { resolveKafkaLabParam } from '../../../lib/navigation/deepLink';
import {
  DEFAULT_KAFKA_CONFIG,
  createInitialStudioState,
  produceStudioEvent,
  stepStudioSimulation,
} from '../../../lib/kafka/kafkaSimulationEngine';
import SimulationControls from './SimulationControls';
import KafkaArchitectureCanvas from './KafkaArchitectureCanvas';
import KafkaConfigurationPanel from './KafkaConfigurationPanel';
import EventStreamInspector from './EventStreamInspector';
import LearningPanel from './LearningPanel';
import ResultInterpreterBanner from '../education/ResultInterpreterBanner';
import LabThroughputSection from './labs/LabThroughputSection';
import LabPartitionsSection from './labs/LabPartitionsSection';
import LabPaymentSection from './labs/LabPaymentSection';
import LabBrokersSection from './labs/LabBrokersSection';
import LabConsumerGroupsSection from './labs/LabConsumerGroupsSection';
import LabReplicationSection from './labs/LabReplicationSection';
import LabOffsetsSection from './labs/LabOffsetsSection';
import LabRetryDlqSection from './labs/LabRetryDlqSection';
import LabRealWorldSection from './labs/LabRealWorldSection';

const VALID_KAFKA_SECTION_IDS = LAB_SECTIONS.map((s) => s.id);

export default function KafkaLabDashboard() {
  const router = useRouter();
  const [activeSection, setActiveSection] = useState('studio');
  const [config, setConfig] = useState({ ...DEFAULT_KAFKA_CONFIG });
  const [studioState, setStudioState] = useState(() =>
    createInitialStudioState(DEFAULT_KAFKA_CONFIG)
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [streamPaused, setStreamPaused] = useState(false);
  const [externalLogs, setExternalLogs] = useState([]);
  const [mobileConfigOpen, setMobileConfigOpen] = useState(false);

  // Sync ?lab= deep link with active Kafka section (mount, refresh, browser back/forward)
  useEffect(() => {
    if (!router.isReady) return;
    if (!router.query.lab) {
      setActiveSection('studio');
      return;
    }
    const resolved = resolveKafkaLabParam(router.query.lab, VALID_KAFKA_SECTION_IDS, 'studio');
    setActiveSection((prev) => (prev === resolved ? prev : resolved));
  }, [router.isReady, router.query.lab]);

  const selectSection = useCallback(
    (sectionId) => {
      const resolved = resolveKafkaLabParam(sectionId, VALID_KAFKA_SECTION_IDS, 'studio');
      setActiveSection(resolved);
      if (router.isReady) {
        const nextQuery = resolved === 'studio' ? {} : { ...router.query, lab: resolved };
        router.push({ pathname: router.pathname, query: nextQuery }, undefined, { shallow: true });
      }
    },
    [router]
  );

  // Sync configuration edits cleanly into the Studio topology
  const handleConfigChange = useCallback((nextConfig) => {
    setConfig(nextConfig);
    setStudioState(createInitialStudioState(nextConfig));
    setIsPlaying(false);
  }, []);

  const appendExternalLog = useCallback(
    (entry) => {
      if (streamPaused || !entry) return;
      setExternalLogs((prev) => [entry, ...prev].slice(0, 120));
    },
    [streamPaused]
  );

  // Clean playback timer with zero leaks when paused or unmounted
  useEffect(() => {
    if (!isPlaying || activeSection !== 'studio') return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const baseDelay = prefersReduced ? 450 : 600;
    const tickMs = Math.max(120, Math.round(baseDelay / speed));

    const timer = window.setInterval(() => {
      setStudioState((prev) => {
        if (!prev.inFlightEvents || prev.inFlightEvents.length === 0) {
          setIsPlaying(false);
          return prev;
        }
        return stepStudioSimulation(prev);
      });
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [isPlaying, speed, activeSection]);

  const handleProduceEvent = useCallback(
    ({ key, payload }) => {
      setStudioState((prev) => produceStudioEvent(prev, { key, payload }));
      setIsPlaying(true);
    },
    []
  );

  const handleProduceBurst = useCallback((count = 5) => {
    const keys = ['order-101', 'order-102', 'order-103', 'user-42', null];
    setStudioState((prev) => {
      let next = prev;
      for (let i = 0; i < count; i += 1) {
        next = produceStudioEvent(next, {
          key: keys[i % keys.length],
          payload: `BurstOrder #${next.seq}`,
        });
      }
      return next;
    });
    setIsPlaying(true);
  }, []);

  const handleStep = useCallback(() => {
    setIsPlaying(false);
    setStudioState((prev) => {
      if (!prev.inFlightEvents || prev.inFlightEvents.length === 0) {
        return produceStudioEvent(prev, {
          key: 'order-101',
          payload: 'SteppedOrder',
        });
      }
      return stepStudioSimulation(prev);
    });
  }, []);

  const handleTogglePlay = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    setStudioState((prev) => {
      if (!prev.inFlightEvents || prev.inFlightEvents.length === 0) {
        return produceStudioEvent(prev, {
          key: 'order-101',
          payload: 'OrderCreated',
        });
      }
      return prev;
    });
    setIsPlaying(true);
  }, [isPlaying]);

  const handleResetStudio = useCallback(() => {
    setIsPlaying(false);
    setStudioState(createInitialStudioState(config));
  }, [config]);

  const combinedLogs = streamPaused
    ? externalLogs
    : [...studioState.eventLog, ...externalLogs].slice(0, 140);

  return (
    <div className="max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      {/* Laboratory Hero Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#DED9CE] dark:border-[#383630] pb-6">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
            <Link href="/algorithms" className="hover:underline">
              Distributed Systems &amp; Messaging
            </Link>
            <span>/</span>
            <span className="text-[#28533D] dark:text-[#88C49F]">Apache Kafka Studio</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8] tracking-tight leading-tight">
            Kafka Distributed Systems Lab
          </h1>

          <p className="text-xs sm:text-base text-[#69665F] dark:text-[#A09D95] max-w-3xl leading-relaxed">
            Interactive educational simulation environment: produce events, trace keys into partitions, observe consumer groups rebalance, trigger broker failures, and experiment with delivery guarantees.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="px-3 py-1.5 rounded-xl bg-[#E4E9DD]/70 dark:bg-[#28382F]/80 text-[#28533D] dark:text-[#88C49F] text-xs font-mono font-bold">
            Educational Simulator • Simulated Cluster Metrics
          </span>
        </div>
      </div>

      {/* Horizontal Touch-Friendly Lab Navigation Bar */}
      <nav
        aria-label="Kafka interactive labs"
        className="flex items-center gap-1.5 overflow-x-auto pb-1.5 scroll-pl-1"
      >
        {LAB_SECTIONS.map((sec) => {
          const isSelected = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => selectSection(sec.id)}
              aria-current={isSelected ? 'page' : undefined}
              className={`shrink-0 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-mono font-bold whitespace-nowrap border transition-all ${
                isSelected
                  ? 'bg-[#EF592A] border-[#EF592A] text-[#FFFDF8] shadow-xs'
                  : 'bg-[#FFFDF8] dark:bg-[#24231F] border-[#DED9CE] dark:border-[#383630] text-[#24231F] dark:text-[#EAE7DF] hover:border-[#28533D]'
              }`}
            >
              {sec.shortTitle}
            </button>
          );
        })}
      </nav>

      {/* Studio Playback Controls + Active Workspace */}
      {activeSection === 'studio' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex-1">
              <SimulationControls
                isPlaying={isPlaying}
                hasPending={studioState.inFlightEvents.length > 0}
                speed={speed}
                onTogglePlay={handleTogglePlay}
                onStep={handleStep}
                onReset={handleResetStudio}
                onSpeedChange={setSpeed}
                statusLabel={
                  isPlaying
                    ? `Streaming (${speed}x)`
                    : studioState.inFlightEvents.length > 0
                    ? `${studioState.inFlightEvents.length} in flight`
                    : 'Ready to produce'
                }
              />
            </div>

            <button
              type="button"
              onClick={() => setMobileConfigOpen((o) => !o)}
              className="xl:hidden min-h-[40px] px-4 py-2 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] text-xs font-mono font-bold text-[#28533D] dark:text-[#88C49F]"
            >
              {mobileConfigOpen ? 'Hide Cluster Config ▲' : 'Cluster Config ⚙'}
            </button>
          </div>

          {mobileConfigOpen && (
            <div className="xl:hidden">
              <KafkaConfigurationPanel
                config={config}
                onChangeConfig={handleConfigChange}
                compact
              />
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <div className="xl:col-span-9 space-y-5">
              <KafkaArchitectureCanvas
                studioState={studioState}
                onProduceEvent={handleProduceEvent}
                onProduceBurst={handleProduceBurst}
              />
            </div>
            <div className="hidden xl:block xl:col-span-3">
              <KafkaConfigurationPanel
                config={config}
                onChangeConfig={handleConfigChange}
                compact
              />
            </div>
          </div>
        </div>
      )}

      {activeSection === 'lab-01' && (
        <LabThroughputSection speed={speed} onEmitLog={appendExternalLog} />
      )}
      {activeSection === 'lab-02' && <LabPartitionsSection onEmitLog={appendExternalLog} />}
      {activeSection === 'lab-03' && <LabPaymentSection onEmitLog={appendExternalLog} />}
      {activeSection === 'lab-04' && <LabBrokersSection onEmitLog={appendExternalLog} />}
      {activeSection === 'lab-05' && <LabConsumerGroupsSection onEmitLog={appendExternalLog} />}
      {activeSection === 'lab-06' && <LabReplicationSection onEmitLog={appendExternalLog} />}
      {activeSection === 'lab-07' && <LabOffsetsSection onEmitLog={appendExternalLog} />}
      {activeSection === 'lab-08' && (
        <LabRetryDlqSection maxRetries={config.maxRetries} onEmitLog={appendExternalLog} />
      )}
      {activeSection === 'lab-09' && <LabRealWorldSection onEmitLog={appendExternalLog} />}
      {activeSection === 'lab-10' && (
        <KafkaConfigurationPanel config={config} onChangeConfig={handleConfigChange} />
      )}

      {/* Read-Only Event Interpreter Banner */}
      <ResultInterpreterBanner
        compact
        topicLabel="Latest Kafka Stream Event"
        idleMessage="Produce or trigger an event above to trace partition routing, offset assignment, and consumer commit state."
        event={
          combinedLogs && combinedLogs.length > 0
            ? {
                opType:
                  combinedLogs[0].status === 'COMMITTED' || combinedLogs[0].status === 'PROCESSED'
                    ? 'committed'
                    : combinedLogs[0].status === 'DLQ' || combinedLogs[0].status === 'FAILED'
                    ? 'dlq'
                    : 'active',
                isCompleted:
                  combinedLogs[0].status === 'COMMITTED' || combinedLogs[0].status === 'PROCESSED',
                message: `${combinedLogs[0].eventId} · Topic "${combinedLogs[0].topic}" · Partition P${combinedLogs[0].partition} · Offset ${combinedLogs[0].offset} · Key=${combinedLogs[0].key ?? 'null'} -> ${combinedLogs[0].status}`,
              }
            : null
        }
      />

      {/* Guided Learning Companion (Adapts per active section) */}
      <LearningPanel activeSectionId={activeSection} />

      {/* Live Event Stream & Debug Console */}
      <EventStreamInspector
        events={combinedLogs}
        streamPaused={streamPaused}
        onToggleStreamPause={() => setStreamPaused((p) => !p)}
        onClearLogs={() => {
          setExternalLogs([]);
          setStudioState((prev) => ({ ...prev, eventLog: [] }));
        }}
      />
    </div>
  );
}
