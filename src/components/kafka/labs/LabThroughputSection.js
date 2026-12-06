import React, { useState, useEffect } from 'react';
import {
  advanceThroughputRace,
  computeThroughputModel,
} from '../../../../lib/kafka/kafkaSimulationEngine';

const EVENT_PRESETS = [100, 1000, 10000];

export default function LabThroughputSection({ speed = 1, onEmitLog }) {
  const [totalEvents, setTotalEvents] = useState(1000);
  const [producerCount, setProducerCount] = useState(2);
  const [partitionCount, setPartitionCount] = useState(4);
  const [consumerCount, setConsumerCount] = useState(4);
  const [batchSize, setBatchSize] = useState(50);
  const [processingSpeed, setProcessingSpeed] = useState(2);
  const [running, setRunning] = useState(false);

  const [race, setRace] = useState(() => ({
    ticks: 0,
    remainingTotal: 1000,
    seqQueue: 0,
    kafkaQueue: 0,
    seqProcessed: 0,
    kafkaProcessed: 0,
  }));

  const model = computeThroughputModel({
    producerCount,
    partitionCount,
    consumerCount,
    batchSize,
    processingSpeed,
  });

  const resetRace = (targetCount = totalEvents) => {
    setRunning(false);
    setRace({
      ticks: 0,
      remainingTotal: targetCount,
      seqQueue: 0,
      kafkaQueue: 0,
      seqProcessed: 0,
      kafkaProcessed: 0,
    });
  };

  useEffect(() => {
    if (!running) return undefined;
    const intervalMs = Math.max(80, Math.round(280 / speed));
    const timer = window.setInterval(() => {
      setRace((prev) => {
        const next = advanceThroughputRace(prev, model);
        if (
          next.remainingTotal === 0 &&
          next.seqQueue === 0 &&
          next.kafkaQueue === 0
        ) {
          setRunning(false);
        }
        return next;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [running, speed, model]);

  const handleStep = () => {
    setRace((prev) => advanceThroughputRace(prev, model));
  };

  const handleStartBurst = (count) => {
    setTotalEvents(count);
    setRace({
      ticks: 0,
      remainingTotal: count,
      seqQueue: 0,
      kafkaQueue: 0,
      seqProcessed: 0,
      kafkaProcessed: 0,
    });
    setRunning(true);
    if (onEmitLog) {
      onEmitLog({
        eventId: `SIM-${count}`,
        topic: 'throughput-bench',
        partition: 0,
        offset: count,
        key: `${partitionCount}P-${consumerCount}C`,
        payload: `Benchmark started (${count} simulated events)`,
        status: 'IN_FLIGHT',
        timestamp: new Date().toISOString(),
        lifecycle: [
          {
            stage: 'BENCHMARK_STARTED',
            label: `Started ${count} simulated event race (${model.activeParallelLanes} active lanes)`,
            at: new Date().toISOString(),
          },
        ],
      });
    }
  };

  const seqPct = Math.min(100, Math.round((race.seqProcessed / totalEvents) * 100));
  const kafkaPct = Math.min(100, Math.round((race.kafkaProcessed / totalEvents) * 100));

  return (
    <section className="rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-4 sm:p-6 space-y-6 shadow-2xs">
      {/* Header & Burst Presets */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#DED9CE] dark:border-[#383630] pb-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
            Lab 01 • High Throughput Comparison (Simulated Metrics)
          </span>
          <h3 className="text-xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
            Sequential Single Worker vs. Partitioned Kafka Cluster
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {EVENT_PRESETS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => handleStartBurst(n)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-colors ${
                totalEvents === n
                  ? 'bg-[#EF592A] text-[#FFFDF8]'
                  : 'bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] text-[#24231F] dark:text-[#FFFDF8] hover:border-[#EF592A]'
              }`}
            >
              {n.toLocaleString()} Events
            </button>
          ))}
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#28533D] text-[#FFFDF8] text-xs font-mono font-bold"
          >
            {running ? 'Pause ❚❚' : 'Run Race ▶'}
          </button>
          <button
            type="button"
            onClick={handleStep}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] text-xs font-mono font-bold"
          >
            Step ⏭
          </button>
          <button
            type="button"
            onClick={() => resetRace(totalEvents)}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] text-xs font-mono font-bold text-[#69665F]"
          >
            Reset ↺
          </button>
        </div>
      </div>

      {/* Controls Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Producers', val: producerCount, set: setProducerCount, min: 1, max: 6 },
          { label: 'Partitions', val: partitionCount, set: setPartitionCount, min: 1, max: 8 },
          { label: 'Consumers', val: consumerCount, set: setConsumerCount, min: 1, max: 8 },
          { label: 'Batch Size', val: batchSize, set: setBatchSize, min: 10, max: 200, step: 10 },
          { label: 'Worker Speed', val: processingSpeed, set: setProcessingSpeed, min: 1, max: 3 },
        ].map((ctrl) => (
          <div
            key={ctrl.label}
            className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] space-y-1.5"
          >
            <div className="flex justify-between text-xs font-mono">
              <span className="font-bold text-[#24231F] dark:text-[#FFFDF8]">{ctrl.label}</span>
              <span className="text-[#EF592A] font-extrabold">{ctrl.val}</span>
            </div>
            <input
              type="range"
              min={ctrl.min}
              max={ctrl.max}
              step={ctrl.step || 1}
              value={ctrl.val}
              onChange={(e) => ctrl.set(Number(e.target.value))}
              aria-label={ctrl.label}
              className="w-full accent-[#28533D]"
            />
          </div>
        ))}
      </div>

      {/* Side-by-Side Race Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Traditional Sequential Lane */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-mono uppercase text-[#69665F] dark:text-[#8E8B83] font-bold">
                Baseline · 1 Serial Worker
              </span>
              <h4 className="text-base font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
                Traditional Sequential Processor
              </h4>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-[#ECEAE4] dark:bg-[#2D2A24] font-mono text-xs font-bold">
              {seqPct}%
            </span>
          </div>

          <div className="h-3 w-full rounded-full bg-[#DED9CE] dark:bg-[#383630] overflow-hidden">
            <div
              className="h-full bg-[#69665F] transition-all duration-150"
              style={{ width: `${seqPct}%` }}
            />
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs font-mono">
            <div className="p-2.5 rounded-lg bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630]">
              <div className="text-[10px] text-[#69665F]">Processed</div>
              <div className="font-bold">{race.seqProcessed.toLocaleString()}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630]">
              <div className="text-[10px] text-[#69665F]">Queue Backlog</div>
              <div className="font-bold text-red-600 dark:text-red-400">
                {race.seqQueue.toLocaleString()}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630]">
              <div className="text-[10px] text-[#69665F]">Sim. Throughput</div>
              <div className="font-bold">{model.sequentialThroughput} evt/s</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630]">
              <div className="text-[10px] text-[#69665F]">Sim. Latency</div>
              <div className="font-bold">~{model.sequentialLatencyMs} ms</div>
            </div>
          </div>
        </div>

        {/* Distributed Kafka Cluster */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#E4E9DD]/45 dark:bg-[#28382F]/45 border-2 border-[#28533D]/35 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-mono uppercase text-[#28533D] dark:text-[#88C49F] font-bold">
                Parallel · {model.activeParallelLanes} Active Partitions / Consumers
              </span>
              <h4 className="text-base font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
                Kafka Partitioned Cluster
              </h4>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-[#28533D] text-[#FFFDF8] font-mono text-xs font-bold">
              {kafkaPct}% ({model.speedupFactor}x)
            </span>
          </div>

          <div className="h-3 w-full rounded-full bg-[#FFFDF8] dark:bg-[#1C1B18] overflow-hidden border border-[#28533D]/25">
            <div
              className="h-full bg-[#EF592A] transition-all duration-150"
              style={{ width: `${kafkaPct}%` }}
            />
          </div>

          {/* Concurrent Partition Worker Badges */}
          <div className="flex flex-wrap gap-1.5">
            {Array.from({ length: partitionCount }).map((_, idx) => {
              const isActive = idx < consumerCount;
              return (
                <span
                  key={idx}
                  className={`px-2 py-1 rounded-lg font-mono text-[10px] font-bold border ${
                    isActive
                      ? 'bg-[#FFFDF8] dark:bg-[#24231F] border-[#28533D]/40 text-[#28533D] dark:text-[#88C49F]'
                      : 'bg-[#ECEAE4]/60 dark:bg-[#1C1B18] border-dashed border-[#DED9CE] text-[#69665F]'
                  }`}
                >
                  P{idx} {isActive ? `⇄ C${idx}` : '· Waiting'}
                </span>
              );
            })}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
            <div className="p-2.5 rounded-lg bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630]">
              <div className="text-[10px] text-[#69665F]">Incoming</div>
              <div className="font-bold">{model.incomingRate} evt/s</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630]">
              <div className="text-[10px] text-[#69665F]">Processed</div>
              <div className="font-bold text-[#28533D] dark:text-[#88C49F]">
                {race.kafkaProcessed.toLocaleString()}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630]">
              <div className="text-[10px] text-[#69665F]">Sim. Throughput</div>
              <div className="font-bold text-[#EF592A]">{model.kafkaThroughput} evt/s</div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630]">
              <div className="text-[10px] text-[#69665F]">Backlog / Lat.</div>
              <div className="font-bold">
                {race.kafkaQueue} · {model.kafkaLatencyMs}ms
              </div>
            </div>
          </div>
        </div>
      </div>

      <p className="text-[11px] font-mono text-[#69665F] dark:text-[#8E8B83]">
        Note: All rates and millisecond figures are simulated educational metrics illustrating O(1) per-partition worker scaling.
      </p>
    </section>
  );
}
