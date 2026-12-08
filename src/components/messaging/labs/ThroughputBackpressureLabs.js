import React, { useState, useEffect } from 'react';
import {
  computeBrokerThroughputModel,
  createBackpressureLabState,
  stepBackpressureTick,
} from '../../../../lib/messaging/brokerSimulationEngine';
import BrokerMetricsPanel from '../BrokerMetricsPanel';

/**
 * Interactive Performance & Telemetry Labs:
 *  - Lab 11: Message Throughput & Performance ('throughput-performance')
 *  - Lab 12: Backpressure & Consumer Lag ('backpressure-lag')
 */
export default function ThroughputBackpressureLabs({
  labId,
  isPlaying,
  speed = 1,
  stepSignal = 0,
  resetSignal = 0,
  onInteract,
}) {
  // Lab 11 Parameters
  const [producerCount, setProducerCount] = useState(2);
  const [consumerCount, setConsumerCount] = useState(4);
  const [producerRatePerProducer, setProducerRatePerProducer] = useState(250);
  const [consumerCapacityPerConsumer, setConsumerCapacityPerConsumer] = useState(200);
  const [messageSizeKb, setMessageSizeKb] = useState(4);
  const [partitions, setPartitions] = useState(4);
  const [processingDelayMs, setProcessingDelayMs] = useState(12);

  // Lab 12 Backpressure State
  const [bpState, setBpState] = useState(() => createBackpressureLabState());

  useEffect(() => {
    setProducerCount(2);
    setConsumerCount(4);
    setProducerRatePerProducer(250);
    setConsumerCapacityPerConsumer(200);
    setMessageSizeKb(4);
    setPartitions(4);
    setProcessingDelayMs(12);
    setBpState(createBackpressureLabState());
  }, [labId, resetSignal]);

  useEffect(() => {
    if (labId !== 'backpressure-lag' || stepSignal === 0) return;
    setBpState((prev) => stepBackpressureTick(prev));
  }, [stepSignal, labId]);

  useEffect(() => {
    if (!isPlaying || labId !== 'backpressure-lag') return undefined;
    const ms = Math.max(200, Math.round(700 / speed));
    const timer = window.setInterval(() => {
      setBpState((prev) => stepBackpressureTick(prev));
    }, ms);
    return () => window.clearInterval(timer);
  }, [isPlaying, speed, labId]);

  // =========================================================================
  // LAB 11: MESSAGE THROUGHPUT & PERFORMANCE
  // =========================================================================
  if (labId === 'throughput-performance') {
    const model = computeBrokerThroughputModel({
      producerCount,
      consumerCount,
      producerRatePerProducer,
      consumerCapacityPerConsumer,
      messageSizeKb,
      partitions,
      processingDelayMs,
    });

    const loadRatio = Math.min(100, Math.round((model.totalIncomingRate / Math.max(1, model.totalDrainCapacity)) * 100));

    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#28533D] dark:text-[#84E1B0]">
                Throughput &amp; Bottleneck Modeling Controls (Deterministic Simulation)
              </div>
              <p className="text-xs text-[#6B675E] dark:text-[#B4AFA3]">
                Adjust broker concurrency and worker speed to spot bottlenecks immediately.
              </p>
            </div>
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full ${
                model.netQueueGrowthPerSec > 0
                  ? 'bg-rose-600 text-white'
                  : 'bg-[#28533D] text-white'
              }`}
            >
              Bottleneck: {model.bottleneck}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {[
              { label: 'Producers', val: producerCount, set: setProducerCount, min: 1, max: 10 },
              { label: 'Consumers', val: consumerCount, set: setConsumerCount, min: 1, max: 12 },
              { label: 'Partitions', val: partitions, set: setPartitions, min: 1, max: 12 },
              { label: 'Producer Rate / ea (msg/s)', val: producerRatePerProducer, set: setProducerRatePerProducer, min: 50, max: 1000, step: 50 },
              { label: 'Consumer Cap / ea (msg/s)', val: consumerCapacityPerConsumer, set: setConsumerCapacityPerConsumer, min: 50, max: 1000, step: 50 },
              { label: 'Message Size (KB)', val: messageSizeKb, set: setMessageSizeKb, min: 1, max: 128, step: 1 },
              { label: 'Processing Delay (ms)', val: processingDelayMs, set: setProcessingDelayMs, min: 2, max: 100, step: 2 },
            ].map((ctl) => (
              <label
                key={ctl.label}
                className="rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between font-semibold">
                  <span>{ctl.label}</span>
                  <span className="font-mono text-[#EF592A]">{ctl.val}</span>
                </div>
                <input
                  type="range"
                  min={ctl.min}
                  max={ctl.max}
                  step={ctl.step || 1}
                  value={ctl.val}
                  onChange={(e) => {
                    ctl.set(Number(e.target.value));
                    onInteract?.();
                  }}
                  className="w-full accent-[#EF592A]"
                />
              </label>
            ))}
          </div>

          {/* Pure CSS Comparison Bar Chart */}
          <div className="rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] p-4 space-y-3">
            <div className="text-xs font-bold">Incoming Rate vs Effective Drain Capacity (msg/sec)</div>
            <div className="space-y-2 text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <span>Incoming Producer Traffic</span>
                  <span className="font-mono font-bold text-[#EF592A]">
                    {model.totalIncomingRate} msg/sec
                  </span>
                </div>
                <div className="h-3 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#EF592A] transition-all duration-300"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (model.totalIncomingRate /
                            Math.max(1, model.totalIncomingRate, model.totalDrainCapacity)) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span>Effective Cluster Drain Capacity</span>
                  <span className="font-mono font-bold text-[#28533D] dark:text-[#84E1B0]">
                    {model.totalDrainCapacity} msg/sec
                  </span>
                </div>
                <div className="h-3 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#28533D] dark:bg-[#6CD49E] transition-all duration-300"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (model.totalDrainCapacity /
                            Math.max(1, model.totalIncomingRate, model.totalDrainCapacity)) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <BrokerMetricsPanel
          cards={[
            { label: 'Incoming Rate', value: `${model.totalIncomingRate}/s`, tone: 'orange' },
            { label: 'Delivered Rate', value: `${model.deliveredPerSec}/s`, tone: 'green' },
            { label: 'Queue Growth/sec', value: `+${model.netQueueGrowthPerSec}`, tone: model.netQueueGrowthPerSec > 0 ? 'red' : 'green' },
            { label: 'Active Lanes', value: `${model.effectiveLanes}`, tone: 'neutral', sub: `${model.idleConsumers} idle consumers` },
            { label: 'Est. Latency', value: `${model.estimatedLatencyMs} ms`, tone: 'amber' },
            { label: 'Bandwidth', value: `${model.bandwidthMbps} Mbps`, tone: 'neutral', sub: `Load ${loadRatio}%` },
          ]}
        />
      </div>
    );
  }

  // =========================================================================
  // LAB 12: BACKPRESSURE & CONSUMER LAG
  // =========================================================================
  const statusStyles = {
    HEALTHY: 'bg-[#28533D] text-white',
    ELEVATED: 'bg-amber-500 text-black',
    BACKPRESSURE: 'bg-[#EF592A] text-white',
    CRITICAL: 'bg-rose-600 text-white',
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#24231F] dark:text-[#EAE7DF]">
              System Health:
            </span>
            <span className={`text-xs font-bold px-3 py-1 rounded-full ${statusStyles[bpState.status]}`}>
              {bpState.status}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setBpState((prev) => ({
                  ...prev,
                  producerRate: 900,
                }));
                onInteract?.();
              }}
              className="px-3 py-1.5 rounded-xl bg-[#EF592A] text-white text-xs font-semibold"
            >
              Trigger Traffic Surge (900/tick)
            </button>
            <button
              type="button"
              onClick={() => {
                setBpState((prev) => ({
                  ...prev,
                  consumersPaused: !prev.consumersPaused,
                }));
                onInteract?.();
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                bpState.consumersPaused
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-[#F8F5ED] dark:bg-[#1C1B18] border-[#DED9CE] dark:border-[#34322B]'
              }`}
            >
              {bpState.consumersPaused ? 'Resume Consumers' : 'Pause Consumers'}
            </button>
            <button
              type="button"
              onClick={() => {
                setBpState((prev) => ({
                  ...prev,
                  consumersPaused: false,
                  producerRate: 220,
                  consumerCount: 5,
                  consumerSpeed: 180,
                }));
                onInteract?.();
              }}
              className="px-3 py-1.5 rounded-xl bg-[#28533D] text-white text-xs font-semibold"
            >
              Recover &amp; Scale Workers
            </button>
            <button
              type="button"
              onClick={() => {
                setBpState((prev) => stepBackpressureTick(prev));
                onInteract?.();
              }}
              className="px-3 py-1.5 rounded-xl border border-[#28533D] text-[#28533D] dark:text-[#84E1B0] text-xs font-semibold"
            >
              Advance 1 Tick →
            </button>
          </div>
        </div>

        {/* Interactive Rate Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <label className="rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] p-3 space-y-1">
            <div className="flex justify-between font-semibold">
              <span>Producer Speed</span>
              <span className="font-mono text-[#EF592A]">{bpState.producerRate}/tick</span>
            </div>
            <input
              type="range"
              min={40}
              max={1200}
              step={40}
              value={bpState.producerRate}
              onChange={(e) => setBpState((p) => ({ ...p, producerRate: Number(e.target.value) }))}
              className="w-full accent-[#EF592A]"
            />
          </label>

          <label className="rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] p-3 space-y-1">
            <div className="flex justify-between font-semibold">
              <span>Consumer Speed / worker</span>
              <span className="font-mono text-[#28533D] dark:text-[#84E1B0]">
                {bpState.consumerSpeed}/tick
              </span>
            </div>
            <input
              type="range"
              min={40}
              max={300}
              step={20}
              value={bpState.consumerSpeed}
              onChange={(e) => setBpState((p) => ({ ...p, consumerSpeed: Number(e.target.value) }))}
              className="w-full accent-[#28533D]"
            />
          </label>

          <label className="rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] p-3 space-y-1">
            <div className="flex justify-between font-semibold">
              <span>Active Consumers</span>
              <span className="font-mono">{bpState.consumerCount}</span>
            </div>
            <input
              type="range"
              min={1}
              max={8}
              value={bpState.consumerCount}
              onChange={(e) => setBpState((p) => ({ ...p, consumerCount: Number(e.target.value) }))}
              className="w-full accent-[#28533D]"
            />
          </label>

          <label className="rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] p-3 space-y-1">
            <div className="flex justify-between font-semibold">
              <span>Processing Delay</span>
              <span className="font-mono">{bpState.processingDelayMs}ms</span>
            </div>
            <input
              type="range"
              min={5}
              max={80}
              step={5}
              value={bpState.processingDelayMs}
              onChange={(e) =>
                setBpState((p) => ({ ...p, processingDelayMs: Number(e.target.value) }))
              }
              className="w-full accent-[#EF592A]"
            />
          </label>
        </div>

        <div className="rounded-xl border border-[#28533D]/25 bg-[#28533D]/8 px-3.5 py-2.5 text-xs">
          <strong className="text-[#28533D] dark:text-[#84E1B0] mr-1.5">Live Observation:</strong>
          <span>{bpState.lastExplanation}</span>
        </div>
      </div>

      <BrokerMetricsPanel
        cards={[
          { label: 'Queue Depth', value: bpState.queueDepth, tone: bpState.queueDepth > 500 ? 'red' : 'orange' },
          { label: 'Consumer Lag', value: bpState.consumerLag, tone: bpState.consumerLag > 500 ? 'red' : 'amber' },
          { label: 'Total Produced', value: bpState.totalProduced, tone: 'neutral' },
          { label: 'Total Consumed', value: bpState.totalConsumed, tone: 'green' },
          { label: 'Ticks Elapsed', value: bpState.tick, tone: 'neutral' },
          { label: 'Pressure State', value: bpState.status, tone: bpState.status === 'HEALTHY' ? 'green' : 'red' },
        ]}
        chartTitle="Live Queue Backlog & Consumer Lag Time-Series"
        series={bpState.timeSeries}
        seriesPrimaryKey="queueDepth"
        seriesSecondaryKey="lag"
        primaryLabel="Queue Depth"
        secondaryLabel="Consumer Lag"
      />
    </div>
  );
}
