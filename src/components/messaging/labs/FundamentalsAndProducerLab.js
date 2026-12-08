import React, { useState, useEffect } from 'react';
import {
  createQueueSimState,
  produceQueueMessage,
  consumeNextMessage,
  stepQueueSimulation,
  addQueueProducer,
  addQueueConsumer,
  toggleQueueProducer,
  toggleQueueConsumer,
} from '../../../../lib/messaging/brokerSimulationEngine';
import CoreBrokerFlowVisualizer from '../CoreBrokerFlowVisualizer';
import BrokerMetricsPanel from '../BrokerMetricsPanel';

/**
 * Interactive Workspace for:
 *  - Lab 1: Message Queue Fundamentals ('queue-fundamentals')
 *  - Lab 2: Producer & Consumer Simulation ('producer-consumer')
 */
export default function FundamentalsAndProducerLab({
  labId,
  isPlaying,
  speed = 1,
  autoGenerate = false,
  stepSignal = 0,
  resetSignal = 0,
  onInteract,
}) {
  const isLab2 = labId === 'producer-consumer';
  const [customPayload, setCustomPayload] = useState('');
  const [simState, setSimState] = useState(() =>
    createQueueSimState({
      queueName: isLab2 ? 'work_jobs_queue' : 'orders_fifo_queue',
      producerCount: isLab2 ? 2 : 1,
      consumerCount: isLab2 ? 2 : 1,
    })
  );
  const [trendSeries, setTrendSeries] = useState([
    { tick: 0, pending: 0, completed: 0 },
  ]);

  const recordSeries = (nextState) => {
    setTrendSeries((prev) =>
      [
        ...prev,
        {
          tick: prev.length,
          pending: nextState.metrics.pending,
          completed: nextState.metrics.succeeded,
        },
      ].slice(-20)
    );
  };

  // Reset cleanly on lab switch or global Reset button
  useEffect(() => {
    const fresh = createQueueSimState({
      queueName: isLab2 ? 'work_jobs_queue' : 'orders_fifo_queue',
      producerCount: isLab2 ? 2 : 1,
      consumerCount: isLab2 ? 2 : 1,
    });
    setSimState(fresh);
    setTrendSeries([{ tick: 0, pending: 0, completed: 0 }]);
  }, [labId, isLab2, resetSignal]);

  // Step button hook from parent bar
  useEffect(() => {
    if (stepSignal === 0) return;
    setSimState((prev) => {
      const next = stepQueueSimulation(prev, {
        autoProduce: autoGenerate,
        autoConsume: true,
      });
      recordSeries(next);
      return next;
    });
  }, [stepSignal, autoGenerate]);

  // Playback interval cleanly torn down on pause / unmount
  useEffect(() => {
    if (!isPlaying) return undefined;
    const ms = Math.max(180, Math.round(700 / speed));
    const timer = window.setInterval(() => {
      setSimState((prev) => {
        const next = stepQueueSimulation(prev, {
          autoProduce: autoGenerate,
          autoConsume: true,
        });
        recordSeries(next);
        return next;
      });
    }, ms);
    return () => window.clearInterval(timer);
  }, [isPlaying, speed, autoGenerate]);

  const sendMessages = (count = 1, simulateFailure = false) => {
    setSimState((prev) => {
      let next = prev;
      for (let i = 0; i < count; i += 1) {
        const prod = next.producers.filter((p) => !p.paused)[i % Math.max(1, next.producers.length)];
        next = produceQueueMessage(next, {
          producerId: prod?.id,
          payload: count === 1 ? customPayload : '',
          simulateFailure,
        });
      }
      recordSeries(next);
      return next;
    });
    if (count === 1) setCustomPayload('');
    onInteract?.();
  };

  const processBatch = (count = 1) => {
    setSimState((prev) => {
      let next = prev;
      for (let i = 0; i < count; i += 1) {
        next = stepQueueSimulation(next, { autoProduce: false, autoConsume: true });
      }
      recordSeries(next);
      return next;
    });
    onInteract?.();
  };

  const primaryConsumer = simState.consumers[0];

  const metricsCards = [
    { label: 'Total Produced', value: simState.metrics.produced, tone: 'neutral' },
    { label: 'Total Consumed', value: simState.metrics.consumed, tone: 'green' },
    { label: 'Pending Depth', value: simState.metrics.pending, tone: 'orange' },
    { label: 'Processing', value: simState.metrics.processing, tone: 'amber' },
    { label: 'Succeeded', value: simState.metrics.succeeded, tone: 'green' },
    { label: 'Failed', value: simState.metrics.failed, tone: 'red' },
  ];

  return (
    <div className="space-y-5">
      <CoreBrokerFlowVisualizer
        producerLabel={isLab2 ? 'Producers Pool' : 'Producer'}
        producerCount={simState.producers.filter((p) => !p.paused).length}
        brokerLabel="Message Broker"
        queueLabel={simState.queueName}
        queueCount={simState.metrics.pending}
        consumerLabel={isLab2 ? 'Worker Pool' : 'Consumer'}
        consumerCount={simState.consumers.filter((c) => !c.paused).length}
        activeStage={simState.lastStage}
        explanation={simState.lastExplanation}
      />

      {/* Lab-specific Controls */}
      <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={customPayload}
            onChange={(e) => setCustomPayload(e.target.value)}
            placeholder='Custom JSON or event (e.g. {"order":"ord-99"})'
            aria-label="Custom message payload"
            className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] text-xs sm:text-sm text-[#24231F] dark:text-[#EAE7DF] focus:outline-none focus:ring-2 focus:ring-[#EF592A]/50"
          />

          <button
            type="button"
            onClick={() => sendMessages(1)}
            className="px-4 py-2 rounded-xl bg-[#EF592A] hover:bg-[#D94A1E] text-white text-xs sm:text-sm font-semibold transition-colors"
          >
            + Send Message
          </button>

          <button
            type="button"
            onClick={() => sendMessages(isLab2 ? 5 : 3)}
            className="px-3.5 py-2 rounded-xl border border-[#EF592A]/40 bg-[#EF592A]/10 hover:bg-[#EF592A]/20 text-[#C84319] dark:text-[#FFA284] text-xs sm:text-sm font-semibold transition-colors"
          >
            + Send {isLab2 ? '5 Burst' : '3 Messages'}
          </button>

          {!isLab2 && primaryConsumer && (
            <button
              type="button"
              onClick={() => {
                setSimState((prev) => toggleQueueConsumer(prev, primaryConsumer.id));
                onInteract?.();
              }}
              className={`px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-colors ${
                primaryConsumer.paused
                  ? 'border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                  : 'border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] text-[#24231F] dark:text-[#EAE7DF]'
              }`}
            >
              {primaryConsumer.paused ? 'Resume Consumer' : 'Pause Consumer'}
            </button>
          )}

          <button
            type="button"
            onClick={() => processBatch(1)}
            className="px-3.5 py-2 rounded-xl bg-[#28533D] hover:bg-[#1F412F] text-white text-xs sm:text-sm font-semibold transition-colors"
          >
            Process Next
          </button>

          <button
            type="button"
            onClick={() => processBatch(4)}
            className="px-3.5 py-2 rounded-xl border border-[#28533D]/35 bg-[#28533D]/10 hover:bg-[#28533D]/20 text-[#28533D] dark:text-[#84E1B0] text-xs sm:text-sm font-semibold transition-colors"
          >
            Drain Multiple
          </button>
        </div>

        {/* Lab 2 Dynamic Node Scaling Controls */}
        {isLab2 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#DED9CE]/70 dark:border-[#34322B]">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#C84319] dark:text-[#FFA284]">
                  Producers ({simState.producers.length}/4)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSimState((prev) => addQueueProducer(prev));
                      onInteract?.();
                    }}
                    disabled={simState.producers.length >= 4}
                    className="px-2.5 py-1 rounded-lg bg-[#EF592A]/15 hover:bg-[#EF592A]/25 disabled:opacity-40 text-[#C84319] dark:text-[#FFA284] text-[11px] font-semibold"
                  >
                    + Add Producer
                  </button>
                  <button
                    type="button"
                    onClick={() => sendMessages(1, true)}
                    className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 text-[11px] font-semibold"
                  >
                    Inject Faulty Job
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {simState.producers.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSimState((prev) => toggleQueueProducer(prev, p.id))}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                      p.paused
                        ? 'border-amber-500/40 bg-amber-500/10 opacity-75'
                        : 'border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18]'
                    }`}
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span>{p.name}</span>
                      <span className="text-[10px]">{p.paused ? 'PAUSED' : 'LIVE'}</span>
                    </div>
                    <div className="text-[11px] text-[#6B675E] dark:text-[#B4AFA3] mt-0.5">
                      Sent: {p.sentCount}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#28533D] dark:text-[#84E1B0]">
                  Consumers ({simState.consumers.length}/5)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSimState((prev) => addQueueConsumer(prev));
                    onInteract?.();
                  }}
                  disabled={simState.consumers.length >= 5}
                  className="px-2.5 py-1 rounded-lg bg-[#28533D]/15 hover:bg-[#28533D]/25 disabled:opacity-40 text-[#28533D] dark:text-[#84E1B0] text-[11px] font-semibold"
                >
                  + Add Consumer
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {simState.consumers.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSimState((prev) => toggleQueueConsumer(prev, c.id))}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                      c.paused
                        ? 'border-amber-500/40 bg-amber-500/10 opacity-75'
                        : c.activeMessageId
                        ? 'border-[#28533D] bg-[#28533D]/12'
                        : 'border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18]'
                    }`}
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span>{c.name}</span>
                      <span className="text-[10px]">
                        {c.paused ? 'PAUSED' : c.activeMessageId ? 'BUSY' : 'IDLE'}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#6B675E] dark:text-[#B4AFA3] mt-0.5">
                      Done: {c.processedCount} · Fail: {c.failedCount}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live FIFO Buffer Visualization */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#24231F] dark:text-[#EAE7DF]">
              FIFO Queue Buffer ({simState.queueName})
            </h3>
            <span className="text-[11px] text-[#6B675E] dark:text-[#B4AFA3]">
              Head (Next Out) ◀── Tail (New In)
            </span>
          </div>

          {simState.pendingQueue.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#DED9CE] dark:border-[#34322B] py-8 text-center text-xs text-[#6B675E] dark:text-[#B4AFA3]">
              Queue is currently empty (0 pending). Consumers will safely stay idle until new messages arrive.
            </div>
          ) : (
            <div className="flex items-stretch gap-2 overflow-x-auto pb-2">
              {simState.pendingQueue.map((m, idx) => (
                <div
                  key={m.id}
                  className={`min-w-[140px] max-w-[160px] shrink-0 rounded-xl border p-2.5 text-xs ${
                    idx === 0
                      ? 'border-[#EF592A] bg-[#EF592A]/10 ring-1 ring-[#EF592A]/30'
                      : 'border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18]'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold text-[#24231F] dark:text-[#EAE7DF]">
                    <span>{m.id}</span>
                    {idx === 0 && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#EF592A] text-white">
                        HEAD
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-medium text-[#28533D] dark:text-[#84E1B0] truncate mt-0.5">
                    {m.eventType}
                  </div>
                  <div className="text-[10px] font-mono text-[#6B675E] dark:text-[#B4AFA3] truncate mt-1">
                    {m.payload}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Broker Activity Log */}
        <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#24231F] dark:text-[#EAE7DF] mb-2.5">
            Execution Trace
          </h3>
          {simState.history.length === 0 ? (
            <div className="text-xs text-[#6B675E] dark:text-[#B4AFA3] py-4">
              No trace events recorded yet.
            </div>
          ) : (
            <ul className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {simState.history.map((h) => (
                <li
                  key={h.id}
                  className="text-[11px] font-mono px-2.5 py-1.5 rounded-lg bg-[#F8F5ED] dark:bg-[#1C1B18] border border-[#DED9CE]/70 dark:border-[#34322B] flex items-center justify-between gap-2"
                >
                  <span className="truncate">{h.text}</span>
                  <span className="text-[10px] opacity-60 shrink-0">{h.time}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <BrokerMetricsPanel
        cards={metricsCards}
        chartTitle="Live Simulated Pending vs Completed Count"
        series={trendSeries}
        seriesPrimaryKey="pending"
        seriesSecondaryKey="completed"
        primaryLabel="Pending Queue"
        secondaryLabel="Completed Total"
      />
    </div>
  );
}
