import React, { useState } from 'react';
import { PIPELINE_STAGES } from '../../../lib/kafka/kafkaSimulationEngine';

const SAMPLE_KEYS = ['', 'order-101', 'order-102', 'user-42'];

export default function KafkaArchitectureCanvas({
  studioState,
  onProduceEvent,
  onProduceBurst,
}) {
  const [messageKey, setMessageKey] = useState('order-101');
  const [payloadText, setPayloadText] = useState('OrderPlaced');

  const latestInFlight = studioState.inFlightEvents[studioState.inFlightEvents.length - 1] || null;
  const activeStageIndex = latestInFlight ? latestInFlight.stageIndex : -1;

  const handleSend = (e) => {
    e.preventDefault();
    onProduceEvent({
      key: messageKey.trim() || null,
      payload: payloadText.trim() || 'OrderEvent',
    });
  };

  return (
    <section
      aria-label="Kafka Live Architecture Simulation Studio"
      className="rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-4 sm:p-6 space-y-6 shadow-2xs"
    >
      {/* Producer Composer */}
      <form
        onSubmit={handleSend}
        className="p-3.5 sm:p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] flex flex-col lg:flex-row lg:items-end gap-3"
      >
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1 text-xs">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#69665F] dark:text-[#A09D95]">
              Message Key (Empty = Round-Robin)
            </span>
            <input
              type="text"
              value={messageKey}
              onChange={(e) => setMessageKey(e.target.value)}
              placeholder="e.g. order-101"
              className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] font-mono text-xs text-[#24231F] dark:text-[#FFFDF8] outline-none focus:border-[#EF592A]"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#69665F] dark:text-[#A09D95]">
              Event Payload
            </span>
            <input
              type="text"
              value={payloadText}
              onChange={(e) => setPayloadText(e.target.value)}
              placeholder="OrderPlaced"
              className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] font-mono text-xs text-[#24231F] dark:text-[#FFFDF8] outline-none focus:border-[#EF592A]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {SAMPLE_KEYS.map((preset) => (
            <button
              key={preset || 'keyless'}
              type="button"
              onClick={() => setMessageKey(preset)}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border transition-colors ${
                messageKey === preset
                  ? 'bg-[#28533D] border-[#28533D] text-[#FFFDF8]'
                  : 'bg-[#FFFDF8] dark:bg-[#24231F] border-[#DED9CE] dark:border-[#383630] text-[#69665F] dark:text-[#A09D95]'
              }`}
            >
              {preset || 'null key'}
            </button>
          ))}

          <button
            type="submit"
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] text-xs font-mono font-bold shadow-xs transition-all active:scale-95"
          >
            Produce Event →
          </button>

          <button
            type="button"
            onClick={() => onProduceBurst(5)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#28533D] hover:bg-[#1f4230] text-[#FFFDF8] text-xs font-mono font-bold shadow-xs transition-all active:scale-95"
          >
            Send 5 Burst
          </button>
        </div>
      </form>

      {/* Animated Stage Tracker Pill Row */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px] font-mono text-[#69665F] dark:text-[#8E8B83]">
          <span>LIVE ARCHITECTURE PIPELINE</span>
          <span>
            Produced: <strong className="text-[#24231F] dark:text-[#FFFDF8]">{studioState.totalProduced}</strong> • Committed:{' '}
            <strong className="text-[#28533D] dark:text-[#88C49F]">{studioState.totalCommitted}</strong>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {PIPELINE_STAGES.map((stage, idx) => {
            const isCurrent = activeStageIndex === idx;
            const isPassed = activeStageIndex > idx;
            return (
              <div
                key={stage}
                className={`p-2 rounded-xl border text-[10px] font-mono transition-all ${
                  isCurrent
                    ? 'bg-[#EF592A] border-[#EF592A] text-[#FFFDF8] shadow-sm scale-[1.02] motion-reduce:transform-none'
                    : isPassed
                    ? 'bg-[#E4E9DD] dark:bg-[#28382F] border-[#28533D]/40 text-[#28533D] dark:text-[#88C49F]'
                    : 'bg-[#FAF8F3] dark:bg-[#1C1B18] border-[#DED9CE] dark:border-[#383630] text-[#69665F] dark:text-[#8E8B83]'
                }`}
              >
                <div className="font-bold">0{idx + 1}</div>
                <div className="truncate">{stage.replace(/_/g, ' ')}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Moving Event Cards Strip */}
      {studioState.inFlightEvents.length > 0 && (
        <div className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-dashed border-[#EF592A]/50 space-y-2">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
            In-Flight Event Cards ({studioState.inFlightEvents.length})
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {studioState.inFlightEvents.slice(-6).map((evt) => (
              <div
                key={evt.eventId}
                className="shrink-0 px-3 py-2 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border-2 border-[#EF592A] shadow-xs font-mono text-[11px] space-y-0.5 transition-all"
              >
                <div className="font-bold text-[#24231F] dark:text-[#FFFDF8] flex items-center gap-2">
                  <span>{evt.eventId}</span>
                  <span className="px-1.5 py-0.5 rounded bg-[#EF592A]/15 text-[#EF592A] text-[9px]">
                    {evt.stage}
                  </span>
                </div>
                <div className="text-[10px] text-[#69665F] dark:text-[#A09D95]">
                  key={evt.key || 'null'} → P{evt.partition} (#{evt.offset})
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main 3-Column Topology: Producers -> Topic Partitions -> Consumer Group */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Column 1: Producers & Partitioner */}
        <div className="lg:col-span-3 p-4 rounded-2xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] space-y-3">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
            1 · Producer Cluster
          </div>
          <div className="p-3 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] space-y-1.5 font-mono text-xs">
            <div className="font-bold text-[#24231F] dark:text-[#FFFDF8]">Topic: `{studioState.config.topic}`</div>
            <div className="text-[11px] text-[#69665F] dark:text-[#A09D95]">
              Batch: {studioState.config.batchSizeKb} KB • acks={studioState.config.acks}
            </div>
            <div className="text-[11px] text-[#28533D] dark:text-[#88C49F]">
              Strategy: {messageKey.trim() ? 'hash(key) % P' : 'Round-Robin'}
            </div>
          </div>
          {latestInFlight && (
            <div className="p-2.5 rounded-xl bg-[#EF592A]/10 border border-[#EF592A]/30 text-[11px] font-mono text-[#24231F] dark:text-[#FFFDF8]">
              Routing <strong>{latestInFlight.eventId}</strong> → Partition{' '}
              <strong>P{latestInFlight.partition}</strong>
            </div>
          )}
        </div>

        {/* Column 2: Kafka Topic Partitions (Append-Only Logs) */}
        <div className="lg:col-span-6 p-4 rounded-2xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#28533D] dark:text-[#88C49F]">
              2 · Kafka Cluster → Topic `{studioState.config.topic}` Partitions
            </span>
            <span className="text-[10px] font-mono text-[#69665F] dark:text-[#8E8B83]">
              RF={studioState.config.replicationFactor}
            </span>
          </div>

          <div className="space-y-2.5">
            {studioState.partitions.map((part) => (
              <div
                key={part.id}
                className="p-3 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] space-y-2"
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-bold text-[#24231F] dark:text-[#FFFDF8]">
                    Partition P{part.id}
                  </span>
                  <div className="flex items-center gap-2 text-[10px]">
                    <span className="text-[#69665F] dark:text-[#A09D95]">
                      Next Offset: {part.nextOffset}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#88C49F] font-bold">
                      Committed: {part.committedOffset >= 0 ? `#${part.committedOffset}` : '—'}
                    </span>
                  </div>
                </div>

                {/* Horizontal Append-Only Log Cells */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {part.messages.length === 0 ? (
                    <span className="text-[11px] font-mono italic text-[#69665F] dark:text-[#8E8B83] py-1">
                      Empty partition log — produce an event
                    </span>
                  ) : (
                    part.messages.slice(-8).map((msg) => (
                      <div
                        key={msg.eventId}
                        className={`shrink-0 px-2.5 py-1.5 rounded-lg border font-mono text-[10px] transition-all ${
                          msg.status === 'COMMITTED'
                            ? 'bg-[#E4E9DD]/80 dark:bg-[#28382F] border-[#28533D]/40 text-[#28533D] dark:text-[#88C49F]'
                            : 'bg-[#FDEDEA] dark:bg-[#3D251D] border-[#EF592A] text-[#EF592A]'
                        }`}
                      >
                        <div className="font-bold">#{msg.offset} · {msg.eventId}</div>
                        <div className="opacity-85">key={msg.key || 'null'}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Column 3: Consumer Group Instances */}
        <div className="lg:col-span-3 p-4 rounded-2xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] space-y-3">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#28533D] dark:text-[#88C49F]">
            3 · Consumer Group
          </div>

          <div className="space-y-2">
            {studioState.consumers.map((c) => (
              <div
                key={c.id}
                className="p-3 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] font-mono text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#24231F] dark:text-[#FFFDF8]">{c.name}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                      c.state === 'ACTIVE'
                        ? 'bg-[#E4E9DD] text-[#28533D] dark:bg-[#28382F] dark:text-[#88C49F]'
                        : 'bg-[#ECEAE4] text-[#69665F] dark:bg-[#2D2A24]'
                    }`}
                  >
                    {c.state}
                  </span>
                </div>
                <div className="text-[10px] text-[#69665F] dark:text-[#A09D95]">
                  Reads:{' '}
                  {c.assignedPartitions.length > 0
                    ? c.assignedPartitions.map((p) => `P${p}`).join(', ')
                    : 'Standby (0 partitions)'}
                </div>
                <div className="text-[10px] font-bold text-[#EF592A]">
                  Committed: {c.processedCount} events
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
