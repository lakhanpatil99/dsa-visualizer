import React, { useState } from 'react';
import LabLearningShell from '../../education/LabLearningShell';

const ARCHITECTURES = [
  {
    id: 'point_to_point',
    name: 'Point-to-Point (Direct HTTP)',
    nodes: ['Producer Service', 'Direct Socket / API Call', 'Single Consumer Service'],
    retention: 'None (lost if consumer is down)',
    replay: 'Not supported',
    fanOut: 'Tight 1:1 coupling',
    ackModel: 'Synchronous request/response',
    summary: 'Producer directly invokes Consumer. If Consumer slows down or crashes, Producer fails too.',
  },
  {
    id: 'queue',
    name: 'Classic Message Queue (RabbitMQ / SQS)',
    nodes: ['Producer', 'Broker Work Queue', 'Competing Worker A / B (Deleted on Ack)'],
    retention: 'Removed once acknowledged',
    replay: 'Not supported after Ack',
    fanOut: '1 message → 1 worker only',
    ackModel: 'Per-message Ack deletes item',
    summary: 'Distributes tasks cleanly across workers, but deletes each job immediately after acknowledgment.',
  },
  {
    id: 'pubsub',
    name: 'Classic Publish-Subscribe',
    nodes: ['Publisher', 'Pub/Sub Topic Router', 'Online Subscribers (Ephemeral)'],
    retention: 'Usually memory-only / fleeting',
    replay: 'Offline subscribers miss events',
    fanOut: 'Push broadcast to connected subscribers',
    ackModel: 'Fire-and-forget or ephemeral ack',
    summary: 'Broadcasts live notifications to active subscribers without durable disk log history.',
  },
  {
    id: 'kafka_streaming',
    name: 'Kafka Distributed Event Streaming',
    nodes: ['Producer', 'Topic Partitions (Disk Log)', 'Independent Groups A & B (Pull Offsets)'],
    retention: 'Durable disk retention (hours/days)',
    replay: 'Seek offset 0 anytime to replay',
    fanOut: 'Independent Consumer Groups read full stream',
    ackModel: 'Offset checkpoint commits',
    summary: 'Immutable partitioned commit log. Consumers pull at their own pace and replay history anytime.',
  },
];

export default function LabBrokersSection({ onEmitLog }) {
  const [activeId, setActiveId] = useState('kafka_streaming');
  const [pulseCount, setPulseCount] = useState(0);

  const activeArch = ARCHITECTURES.find((a) => a.id === activeId) || ARCHITECTURES[3];

  const handleSendSample = () => {
    const nextCount = pulseCount + 1;
    setPulseCount(nextCount);
    if (onEmitLog) {
      onEmitLog({
        eventId: `ARCH-${nextCount}`,
        topic: activeArch.id,
        partition: 0,
        offset: nextCount - 1,
        key: 'sample-event',
        payload: `${activeArch.name}: Sample event #${nextCount}`,
        status: activeArch.id === 'kafka_streaming' ? 'COMMITTED' : 'PROCESSED',
        timestamp: new Date().toISOString(),
        lifecycle: [
          {
            stage: activeArch.id.toUpperCase(),
            label: `${activeArch.nodes.join(' → ')}`,
            at: new Date().toISOString(),
          },
        ],
      });
    }
  };

  return (
    <section className="rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-4 sm:p-6 space-y-5 shadow-2xs">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#DED9CE] dark:border-[#383630] pb-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
            Lab 04 • Architecture Comparison
          </span>
          <h3 className="text-xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
            Point-to-Point vs. Queues vs. Pub/Sub vs. Kafka
          </h3>
        </div>

        <button
          type="button"
          onClick={handleSendSample}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] text-xs font-mono font-bold"
        >
          Send Sample Event (#{pulseCount + 1}) →
        </button>
      </div>

      {/* Architecture Selector Pills */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        {ARCHITECTURES.map((arch) => (
          <button
            key={arch.id}
            type="button"
            onClick={() => setActiveId(arch.id)}
            className={`text-left p-3 rounded-xl border text-xs font-bold transition-all ${
              activeId === arch.id
                ? 'bg-[#28533D] border-[#28533D] text-[#FFFDF8]'
                : 'bg-[#FAF8F3] dark:bg-[#1C1B18] border-[#DED9CE] dark:border-[#383630] text-[#24231F] dark:text-[#EAE7DF] hover:border-[#EF592A]'
            }`}
          >
            {arch.name}
          </button>
        ))}
      </div>

      {/* Animated Journey Visualization */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] space-y-4">
        <p className="text-xs sm:text-sm text-[#4B4943] dark:text-[#C5C2B8]">{activeArch.summary}</p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
          {activeArch.nodes.map((node, idx) => (
            <div
              key={`${activeArch.id}-${node}-${pulseCount}`}
              className="p-4 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border-2 border-[#28533D]/35 text-center space-y-1 animate-fadeIn motion-reduce:animate-none"
            >
              <div className="text-[10px] font-mono uppercase font-bold text-[#EF592A]">
                Step 0{idx + 1}
              </div>
              <div className="text-xs sm:text-sm font-bold text-[#24231F] dark:text-[#FFFDF8]">
                {node}
              </div>
              {pulseCount > 0 && (
                <span className="inline-block px-2 py-0.5 rounded bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#88C49F] font-mono text-[10px] font-bold">
                  Delivered #{pulseCount}
                </span>
              )}
            </div>
          ))}
        </div>

        {/* Comparison Trait Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs font-mono">
          <div className="p-3 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630]">
            <div className="text-[10px] text-[#69665F]">Message Retention</div>
            <strong className="text-[#24231F] dark:text-[#FFFDF8]">{activeArch.retention}</strong>
          </div>
          <div className="p-3 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630]">
            <div className="text-[10px] text-[#69665F]">Event Replay</div>
            <strong className="text-[#24231F] dark:text-[#FFFDF8]">{activeArch.replay}</strong>
          </div>
          <div className="p-3 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630]">
            <div className="text-[10px] text-[#69665F]">Fan-Out Model</div>
            <strong className="text-[#24231F] dark:text-[#FFFDF8]">{activeArch.fanOut}</strong>
          </div>
          <div className="p-3 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630]">
            <div className="text-[10px] text-[#69665F]">Acknowledgment</div>
            <strong className="text-[#24231F] dark:text-[#FFFDF8]">{activeArch.ackModel}</strong>
          </div>
        </div>
      </div>

      <LabLearningShell
        labId="redis"
        showInterpreter
        interpreterLabel="Broker Architecture vs Redis Scope"
        idleMessage="Select an architecture above and send a sample event, or expand below for Redis caching vs Kafka logs."
        event={
          pulseCount > 0
            ? {
                opType: 'visit',
                message: `Sent sample #${pulseCount} via ${activeArch.name} (${activeArch.retention}).`,
              }
            : null
        }
      />
    </section>
  );
}
