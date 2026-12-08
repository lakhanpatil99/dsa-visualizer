import React, { useState } from 'react';
import { REAL_WORLD_SCENARIOS } from '../../../../lib/kafka/kafkaCatalog';
import { routePartition } from '../../../../lib/kafka/kafkaSimulationEngine';

export default function LabRealWorldSection({ onEmitLog }) {
  const [selectedId, setSelectedId] = useState(REAL_WORLD_SCENARIOS[0].id);
  const [recentStream, setRecentStream] = useState([]);
  const [seq, setSeq] = useState(1);

  const scenario =
    REAL_WORLD_SCENARIOS.find((s) => s.id === selectedId) || REAL_WORLD_SCENARIOS[0];

  const handleEmitDomainEvent = (sampleIndex = 0) => {
    const sample = scenario.samplePayloads[sampleIndex % scenario.samplePayloads.length];
    const routing = routePartition({
      key: sample.key,
      partitionCount: scenario.partitions,
    });
    const evt = {
      eventId: `RW-${seq}`,
      topic: scenario.topic,
      partition: routing.partition,
      offset: seq,
      key: sample.key,
      payload: `${sample.type}: ${sample.detail}`,
      status: 'COMMITTED',
      consumersNotified: scenario.consumers.map((c) => c.name),
      timestamp: new Date().toISOString(),
    };
    setSeq((s) => s + 1);
    setRecentStream((prev) => [evt, ...prev.slice(0, 5)]);

    if (onEmitLog) {
      onEmitLog({
        ...evt,
        lifecycle: [
          { stage: 'PRODUCER', label: `${scenario.producer} emitted ${sample.type}`, at: evt.timestamp },
          { stage: 'KAFKA_TOPIC', label: `Appended to ${scenario.topic} P${routing.partition} #${evt.offset}`, at: evt.timestamp },
          {
            stage: 'MULTI_GROUP_CONSUME',
            label: `Delivered independently to ${scenario.consumers.length} consumer groups`,
            at: evt.timestamp,
          },
        ],
      });
    }
  };

  return (
    <section className="rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-4 sm:p-6 space-y-5 shadow-2xs">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#DED9CE] dark:border-[#383630] pb-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
            Lab 09 • 7 Fictional Real-World Streaming Scenarios
          </span>
          <h3 className="text-xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
            How Applications Fan Out Events Across Microservices
          </h3>
        </div>

        <button
          type="button"
          onClick={() => handleEmitDomainEvent(seq)}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] text-xs font-mono font-bold self-start lg:self-auto"
        >
          Emit `{scenario.topic}` Event →
        </button>
      </div>

      {/* 7 Scenario Tabs (Horizontal scroll on mobile) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {REAL_WORLD_SCENARIOS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSelectedId(item.id)}
            className={`shrink-0 min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-mono font-bold border transition-colors whitespace-nowrap ${
              item.id === selectedId
                ? 'bg-[#28533D] border-[#28533D] text-[#FFFDF8]'
                : 'bg-[#FAF8F3] dark:bg-[#1C1B18] border-[#DED9CE] dark:border-[#383630] text-[#69665F] dark:text-[#A09D95] hover:border-[#EF592A]'
            }`}
          >
            {item.name}
          </button>
        ))}
      </div>

      {/* Scenario Blueprint Card */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-mono font-bold text-[#28533D] dark:text-[#88C49F]">
            {scenario.flowSummary}
          </div>
          <span className="px-2 py-0.5 rounded bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#88C49F] text-[10px] font-mono font-bold">
            {scenario.badge}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          {/* Producer */}
          <div className="lg:col-span-3 p-3.5 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#EF592A]/40 font-mono text-xs space-y-1">
            <div className="text-[10px] font-bold text-[#EF592A] uppercase">Producer</div>
            <div className="font-bold text-[#24231F] dark:text-[#FFFDF8]">{scenario.producer}</div>
            <div className="text-[10px] text-[#69665F]">Key: `{scenario.keyField}`</div>
          </div>

          {/* Topic Partitions */}
          <div className="lg:col-span-4 p-3.5 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#28533D]/40 font-mono text-xs space-y-1.5">
            <div className="text-[10px] font-bold text-[#28533D] dark:text-[#88C49F] uppercase">
              Kafka Topic (`{scenario.topic}`)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: scenario.partitions }).map((_, p) => (
                <span
                  key={p}
                  className="px-2 py-0.5 rounded bg-[#E4E9DD]/70 dark:bg-[#28382F] text-[#28533D] dark:text-[#88C49F] text-[10px] font-bold"
                >
                  P{p}
                </span>
              ))}
            </div>
          </div>

          {/* Independent Consumer Groups */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {scenario.consumers.map((c) => (
              <div
                key={c.id}
                className="p-2.5 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] font-mono text-[11px]"
              >
                <div className="font-bold text-[#24231F] dark:text-[#FFFDF8]">{c.name}</div>
                <div className="text-[10px] text-[#28533D] dark:text-[#88C49F]">group: {c.group}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Sample Preset Event Triggers */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {scenario.samplePayloads.map((sample, idx) => (
            <button
              key={sample.type}
              type="button"
              onClick={() => handleEmitDomainEvent(idx)}
              className="min-h-[34px] px-3 py-1 rounded-lg bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] hover:border-[#EF592A] text-[11px] font-mono font-bold"
            >
              Emit `{sample.type}` ({sample.key})
            </button>
          ))}
        </div>

        {/* Recent Scenario Stream */}
        {recentStream.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-[#DED9CE] dark:border-[#383630]">
            {recentStream.slice(0, 3).map((evt) => (
              <div
                key={evt.eventId}
                className="p-2.5 rounded-lg bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] font-mono text-[11px] flex flex-wrap items-center justify-between gap-2"
              >
                <span>
                  <strong className="text-[#EF592A]">{evt.eventId}</strong> ({evt.key} → P{evt.partition}): {evt.payload}
                </span>
                <span className="text-[#28533D] dark:text-[#88C49F] font-bold">
                  ✓ {evt.consumersNotified.length} groups consumed
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
