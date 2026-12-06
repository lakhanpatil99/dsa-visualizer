import React, { useState } from 'react';
import { routePartition } from '../../../../lib/kafka/kafkaSimulationEngine';

const SAMPLE_ORDERS = [
  { key: 'order-101', payload: 'OrderCreated ₹599' },
  { key: 'order-102', payload: 'OrderCreated ₹1,299' },
  { key: 'order-103', payload: 'OrderCreated ₹349' },
  { key: 'order-104', payload: 'OrderCreated ₹899' },
];

export default function LabPartitionsSection({ onEmitLog }) {
  const [partitionCount, setPartitionCount] = useState(3);
  const [partitions, setPartitions] = useState(() => [[], [], []]);
  const [selectedKey, setSelectedKey] = useState('order-101');
  const [keylessMode, setKeylessMode] = useState(false);
  const [rrCounter, setRrCounter] = useState(0);
  const [seq, setSeq] = useState(1);
  const [lastDecision, setLastDecision] = useState(null);

  const handleSendOrder = (customKey = selectedKey, customPayload = 'OrderEvent') => {
    const activeKey = keylessMode ? null : (customKey || '').trim() || null;
    const routing = routePartition({
      key: activeKey,
      partitionCount,
      roundRobinCounter: rrCounter,
    });

    const targetMsgs = partitions[routing.partition] || [];
    const offset = targetMsgs.length;
    const msg = {
      eventId: `ORD-EVT-${seq}`,
      topic: 'orders',
      key: routing.key,
      partition: routing.partition,
      offset,
      payload: customPayload,
      strategy: routing.strategy,
      status: 'STORED',
      timestamp: new Date().toISOString(),
    };

    setPartitions((prev) =>
      prev.map((list, idx) => (idx === routing.partition ? [...list, msg] : list))
    );
    if (routing.strategy === 'round_robin') {
      setRrCounter((c) => c + 1);
    }
    setSeq((s) => s + 1);
    setLastDecision({
      ...routing,
      offset,
      eventId: msg.eventId,
      partitionCountAtWrite: partitionCount,
    });

    if (onEmitLog) {
      onEmitLog({
        ...msg,
        lifecycle: [
          {
            stage: 'PARTITIONED',
            label: routing.key
              ? `hash("${routing.key}") % ${partitionCount} = P${routing.partition} (offset #${offset})`
              : `Keyless round-robin → P${routing.partition} (offset #${offset})`,
            at: msg.timestamp,
          },
        ],
      });
    }
  };

  const handleAddPartition = () => {
    if (partitionCount >= 6) return;
    setPartitionCount((c) => c + 1);
    setPartitions((prev) => [...prev, []]);
  };

  const handleReset = () => {
    setPartitionCount(3);
    setPartitions([[], [], []]);
    setRrCounter(0);
    setSeq(1);
    setLastDecision(null);
  };

  return (
    <section className="rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-4 sm:p-6 space-y-5 shadow-2xs">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#DED9CE] dark:border-[#383630] pb-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
            Lab 02 • Topic: `orders` ({partitionCount} Partitions)
          </span>
          <h3 className="text-xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
            Key-Based Partitioning vs. Round-Robin &amp; Scaling
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAddPartition}
            disabled={partitionCount >= 6}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#28533D] hover:bg-[#1f4230] disabled:opacity-45 text-[#FFFDF8] text-xs font-mono font-bold"
          >
            + Add Partition (P{partitionCount})
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] text-xs font-mono font-bold text-[#69665F]"
          >
            Reset Topic ↺
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setKeylessMode(false)}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-mono font-bold border ${
                !keylessMode
                  ? 'bg-[#28533D] border-[#28533D] text-[#FFFDF8]'
                  : 'bg-[#FFFDF8] dark:bg-[#24231F] border-[#DED9CE] dark:border-[#383630]'
              }`}
            >
              Keyed Mode: hash(key) % {partitionCount}
            </button>
            <button
              type="button"
              onClick={() => setKeylessMode(true)}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-mono font-bold border ${
                keylessMode
                  ? 'bg-[#EF592A] border-[#EF592A] text-[#FFFDF8]'
                  : 'bg-[#FFFDF8] dark:bg-[#24231F] border-[#DED9CE] dark:border-[#383630]'
              }`}
            >
              Keyless Mode: Round-Robin
            </button>
          </div>

          {!keylessMode && (
            <input
              type="text"
              value={selectedKey}
              onChange={(e) => setSelectedKey(e.target.value)}
              aria-label="Custom partition key"
              placeholder="Custom key..."
              className="min-h-[36px] px-3 py-1 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] font-mono text-xs"
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {SAMPLE_ORDERS.map((ord) => (
            <button
              key={ord.key}
              type="button"
              onClick={() => {
                if (!keylessMode) setSelectedKey(ord.key);
                handleSendOrder(ord.key, ord.payload);
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] hover:border-[#EF592A] text-xs font-mono font-bold transition-colors"
            >
              Send `{ord.key}` →
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleSendOrder(selectedKey, 'CustomOrder')}
            className="min-h-[36px] px-4 py-1.5 rounded-xl bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] text-xs font-mono font-bold"
          >
            {keylessMode ? 'Send Keyless Event →' : `Send "${selectedKey}" →`}
          </button>
        </div>
      </div>

      {/* Live Routing Formula Explainer */}
      {lastDecision && (
        <div className="p-3 rounded-xl bg-[#E4E9DD]/60 dark:bg-[#28382F]/60 border border-[#28533D]/25 font-mono text-xs text-[#24231F] dark:text-[#FFFDF8]">
          <strong>{lastDecision.eventId}</strong>:{' '}
          {lastDecision.key
            ? `hash("${lastDecision.key}") = ${lastDecision.hashValue} → ${lastDecision.hashValue} % ${lastDecision.partitionCountAtWrite} = Partition ${lastDecision.partition} (Offset #${lastDecision.offset})`
            : `Keyless Round-Robin → Partition ${lastDecision.partition} (Offset #${lastDecision.offset})`}
        </div>
      )}

      {/* Interactive Partitions Board */}
      <div className="space-y-2.5">
        {partitions.map((msgs, pIdx) => (
          <div
            key={pIdx}
            className={`p-3.5 rounded-xl border transition-all ${
              lastDecision && lastDecision.partition === pIdx
                ? 'bg-[#FAF8F3] dark:bg-[#1C1B18] border-[#EF592A] shadow-xs'
                : 'bg-[#FAF8F3] dark:bg-[#1C1B18] border-[#DED9CE] dark:border-[#383630]'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-mono mb-2">
              <span className="font-bold text-[#28533D] dark:text-[#88C49F]">
                Partition {pIdx} (`orders-{pIdx}`)
              </span>
              <span className="text-[#69665F] dark:text-[#A09D95]">
                {msgs.length} {msgs.length === 1 ? 'message' : 'messages'} · Ordered 0→{Math.max(0, msgs.length - 1)}
              </span>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {msgs.length === 0 ? (
                <span className="text-[11px] font-mono italic text-[#69665F] dark:text-[#8E8B83]">
                  No messages in Partition {pIdx} yet
                </span>
              ) : (
                msgs.map((m) => (
                  <div
                    key={m.eventId}
                    className="shrink-0 px-3 py-2 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] font-mono text-[11px] space-y-0.5 animate-fadeIn motion-reduce:animate-none"
                  >
                    <div className="font-bold text-[#EF592A]">
                      P{m.partition} • Offset #{m.offset}
                    </div>
                    <div className="text-[#24231F] dark:text-[#FFFDF8]">
                      key: <strong>{m.key || 'null'}</strong>
                    </div>
                    <div className="text-[10px] text-[#69665F] dark:text-[#8E8B83]">{m.payload}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
