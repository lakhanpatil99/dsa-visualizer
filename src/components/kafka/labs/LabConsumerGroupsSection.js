import React, { useState } from 'react';
import { rebalanceConsumerGroup } from '../../../../lib/kafka/kafkaSimulationEngine';

const INITIAL_CONSUMERS = [
  { id: 'cA', name: 'Consumer A', status: 'HEALTHY', processed: 0 },
  { id: 'cB', name: 'Consumer B', status: 'HEALTHY', processed: 0 },
  { id: 'cC', name: 'Consumer C', status: 'HEALTHY', processed: 0 },
];

export default function LabConsumerGroupsSection({ onEmitLog }) {
  const [consumers, setConsumers] = useState(() =>
    rebalanceConsumerGroup(4, INITIAL_CONSUMERS)
  );
  const [partitionLag, setPartitionLag] = useState([0, 0, 0, 0]);
  const [groupBOffset, setGroupBOffset] = useState([0, 0, 0, 0]);
  const [rebalanceCount, setRebalanceCount] = useState(0);
  const [seq, setSeq] = useState(1);

  const handleAddConsumer = () => {
    if (consumers.length >= 6) return;
    const letter = String.fromCharCode(65 + consumers.length);
    const nextRaw = [
      ...consumers,
      { id: `c${letter}-${Date.now()}`, name: `Consumer ${letter}`, status: 'HEALTHY', processed: 0 },
    ];
    setConsumers(rebalanceConsumerGroup(4, nextRaw));
    setRebalanceCount((r) => r + 1);
  };

  const handleRemoveLastConsumer = () => {
    if (consumers.length <= 1) return;
    const nextRaw = consumers.slice(0, -1);
    setConsumers(rebalanceConsumerGroup(4, nextRaw));
    setRebalanceCount((r) => r + 1);
  };

  const handleToggleFailure = (id) => {
    const nextRaw = consumers.map((c) =>
      c.id === id ? { ...c, status: c.status === 'HEALTHY' ? 'FAILED' : 'HEALTHY' } : c
    );
    setConsumers(rebalanceConsumerGroup(4, nextRaw));
    setRebalanceCount((r) => r + 1);
  };

  const handleGenerateEvents = () => {
    const updatedLag = [...partitionLag];
    const updatedGroupB = [...groupBOffset];

    const processedPerPartition = [0, 0, 0, 0];
    for (let i = 0; i < 4; i += 1) {
      const pIdx = (seq + i) % 4;
      const aliveOwner = consumers.find(
        (c) => c.status === 'HEALTHY' && c.assignedPartitions.includes(pIdx)
      );
      if (aliveOwner) {
        processedPerPartition[pIdx] += 1;
      } else {
        updatedLag[pIdx] += 1;
      }
      updatedGroupB[pIdx] += 1; // Independent analytics group consumes independently
    }

    setConsumers((prev) =>
      prev.map((c) => {
        if (c.status !== 'HEALTHY') return c;
        const delta = c.assignedPartitions.reduce(
          (sum, p) => sum + processedPerPartition[p],
          0
        );
        return { ...c, processed: (c.processed || 0) + delta };
      })
    );
    setPartitionLag(updatedLag);
    setGroupBOffset(updatedGroupB);
    setSeq((s) => s + 4);

    if (onEmitLog) {
      onEmitLog({
        eventId: `GRP-${seq}`,
        topic: 'orders',
        partition: seq % 4,
        offset: seq,
        key: `batch-${seq}`,
        payload: 'Group A & independent Analytics Group B polled 4 events',
        status: updatedLag.some((l) => l > 0) ? 'QUEUED_LAG' : 'COMMITTED',
        timestamp: new Date().toISOString(),
        lifecycle: [
          {
            stage: 'CONSUMER_GROUP_POLL',
            label: 'Each partition read by at most 1 consumer per group; Group B read full stream independently',
            at: new Date().toISOString(),
          },
        ],
      });
    }
  };

  const handleReset = () => {
    setConsumers(rebalanceConsumerGroup(4, INITIAL_CONSUMERS));
    setPartitionLag([0, 0, 0, 0]);
    setGroupBOffset([0, 0, 0, 0]);
    setRebalanceCount(0);
    setSeq(1);
  };

  return (
    <section className="rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-4 sm:p-6 space-y-5 shadow-2xs">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#DED9CE] dark:border-[#383630] pb-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
            Lab 05 • Topic `orders` (P0, P1, P2, P3) • Rebalances: {rebalanceCount}
          </span>
          <h3 className="text-xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
            Consumer Groups, Rebalancing &amp; Independent Streams
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAddConsumer}
            disabled={consumers.length >= 6}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#28533D] text-[#FFFDF8] disabled:opacity-45 text-xs font-mono font-bold"
          >
            + Add Consumer
          </button>
          <button
            type="button"
            onClick={handleRemoveLastConsumer}
            disabled={consumers.length <= 1}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] disabled:opacity-45 text-xs font-mono font-bold"
          >
            − Remove Consumer
          </button>
          <button
            type="button"
            onClick={handleGenerateEvents}
            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#EF592A] text-[#FFFDF8] text-xs font-mono font-bold"
          >
            Generate 4 Events →
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] text-xs font-mono font-bold text-[#69665F]"
          >
            Reset ↺
          </button>
        </div>
      </div>

      {/* Group A (Dynamic Scaling & Failover) vs Group B (Independent Analytics) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Partitions Row */}
        <div className="lg:col-span-4 space-y-2.5">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#28533D] dark:text-[#88C49F]">
            Topic `orders` Partitions (P0–P3)
          </div>
          {[0, 1, 2, 3].map((pIdx) => {
            const owner = consumers.find(
              (c) => c.status === 'HEALTHY' && c.assignedPartitions.includes(pIdx)
            );
            return (
              <div
                key={pIdx}
                className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] flex items-center justify-between font-mono text-xs"
              >
                <div>
                  <div className="font-bold text-[#24231F] dark:text-[#FFFDF8]">Partition P{pIdx}</div>
                  <div className="text-[10px] text-[#69665F] dark:text-[#8E8B83]">
                    Owner: {owner ? owner.name : 'Unassigned'}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    partitionLag[pIdx] > 0
                      ? 'bg-red-100 text-red-700'
                      : 'bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#88C49F]'
                  }`}
                >
                  Lag: {partitionLag[pIdx]}
                </span>
              </div>
            );
          })}
        </div>

        {/* Consumer Group A */}
        <div className="lg:col-span-5 space-y-2.5">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
            Consumer Group A (`order-fulfillment-group`)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {consumers.map((c) => (
              <div
                key={c.id}
                className={`p-3 rounded-xl border font-mono text-xs space-y-2 ${
                  c.status === 'FAILED'
                    ? 'bg-red-50/80 dark:bg-red-950/30 border-red-300 dark:border-red-800'
                    : 'bg-[#FAF8F3] dark:bg-[#1C1B18] border-[#DED9CE] dark:border-[#383630]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-[#24231F] dark:text-[#FFFDF8]">{c.name}</strong>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                      c.state === 'ACTIVE'
                        ? 'bg-[#E4E9DD] text-[#28533D] dark:bg-[#28382F] dark:text-[#88C49F]'
                        : c.status === 'FAILED'
                        ? 'bg-red-600 text-white'
                        : 'bg-[#ECEAE4] text-[#69665F]'
                    }`}
                  >
                    {c.state}
                  </span>
                </div>

                <div className="text-[10px] text-[#69665F] dark:text-[#A09D95]">
                  Assigned:{' '}
                  <strong>
                    {c.assignedPartitions.length > 0
                      ? c.assignedPartitions.map((p) => `P${p}`).join(', ')
                      : 'Idle (0 partitions)'}
                  </strong>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[10px] font-bold text-[#EF592A]">
                    Read: {c.processed || 0}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleFailure(c.id)}
                    className="px-2 py-1 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] text-[10px] font-bold hover:border-[#EF592A]"
                  >
                    {c.status === 'HEALTHY' ? 'Fail Consumer' : 'Recover'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Independent Consumer Group B */}
        <div className="lg:col-span-3 space-y-2.5">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#28533D] dark:text-[#88C49F]">
            Group B (`analytics-group`)
          </div>
          <div className="p-4 rounded-xl bg-[#E4E9DD]/50 dark:bg-[#28382F]/50 border border-[#28533D]/25 font-mono text-xs space-y-2">
            <div className="font-bold text-[#28533D] dark:text-[#88C49F]">
              Analytics Worker 1
            </div>
            <p className="text-[11px] font-sans text-[#4B4943] dark:text-[#C5C2B8]">
              Different `group.id` = independent offset pointer. Reads all 4 partitions without competing with Group A.
            </p>
            <div className="text-[11px] pt-1">
              Group B Total Read:{' '}
              <strong>{groupBOffset.reduce((a, b) => a + b, 0)} events</strong>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
