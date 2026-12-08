import React, { useState, useEffect } from 'react';
import {
  createKafkaLabState,
  produceKafkaLabRecord,
  pollKafkaConsumerGroup,
  rebalanceKafkaGroupMembers,
  evaluateBrokerCluster,
} from '../../../../lib/messaging/brokerSimulationEngine';
import BrokerMetricsPanel from '../BrokerMetricsPanel';

/**
 * Dedicated Interactive Workspaces for Apache Kafka Labs:
 *  - Lab 3: Apache Kafka Architecture ('kafka-architecture')
 *  - Lab 4: Kafka Topics & Partitions ('kafka-topics-partitions')
 *  - Lab 5: Kafka Consumer Groups ('kafka-consumer-groups')
 *  - Lab 10: Kafka Replication & Fault Tolerance ('kafka-replication')
 */
export default function KafkaArchitectureAndPartitionsLab({
  labId,
  isPlaying,
  speed = 1,
  stepSignal = 0,
  resetSignal = 0,
  onInteract,
}) {
  const [topicName, setTopicName] = useState('orders');
  const [partitionCount, setPartitionCount] = useState(3);
  const [replicationFactor, setReplicationFactor] = useState(3);
  const [strategy, setStrategy] = useState('key_hash');
  const [msgKey, setMsgKey] = useState('order-101');
  const [msgPayload, setMsgPayload] = useState('');

  const [kafkaState, setKafkaState] = useState(() =>
    createKafkaLabState({
      topicName: 'orders',
      partitionCount: 3,
      replicationFactor: 3,
      consumerCount: 3,
    })
  );

  // Lab 10 Cluster Fault Tolerance State
  const [brokers, setBrokers] = useState([
    { id: 1, name: 'Broker 1', alive: true },
    { id: 2, name: 'Broker 2', alive: true },
    { id: 3, name: 'Broker 3', alive: true },
  ]);
  const [minIsr, setMinIsr] = useState(2);
  const [acksMode, setAcksMode] = useState('all');
  const [writeLog, setWriteLog] = useState([]);

  useEffect(() => {
    setKafkaState(
      createKafkaLabState({
        topicName: 'orders',
        partitionCount: 3,
        replicationFactor: 3,
        consumerCount: 3,
      })
    );
    setBrokers([
      { id: 1, name: 'Broker 1', alive: true },
      { id: 2, name: 'Broker 2', alive: true },
      { id: 3, name: 'Broker 3', alive: true },
    ]);
    setMinIsr(2);
    setAcksMode('all');
    setWriteLog([]);
  }, [labId, resetSignal]);

  // Step / playback polls active consumer group cleanly
  useEffect(() => {
    if (labId === 'kafka-replication') return undefined;
    if (stepSignal > 0) {
      setKafkaState((prev) => {
        const firstActive = prev.consumers.find(
          (c) => c.status === 'ACTIVE' && c.assignedPartitions.length > 0
        );
        return firstActive ? pollKafkaConsumerGroup(prev, firstActive.id) : prev;
      });
    }
    return undefined;
  }, [stepSignal, labId]);

  useEffect(() => {
    if (!isPlaying || labId === 'kafka-replication') return undefined;
    const ms = Math.max(220, Math.round(750 / speed));
    const timer = window.setInterval(() => {
      setKafkaState((prev) => {
        let next = produceKafkaLabRecord(prev, {
          key: strategy === 'key_hash' ? msgKey || 'order-101' : '',
          strategy,
        });
        const activeConsumers = next.consumers.filter(
          (c) => c.status === 'ACTIVE' && c.assignedPartitions.length > 0
        );
        if (activeConsumers.length > 0) {
          const picked = activeConsumers[next.sequence % activeConsumers.length];
          next = pollKafkaConsumerGroup(next, picked.id);
        }
        return next;
      });
    }, ms);
    return () => window.clearInterval(timer);
  }, [isPlaying, speed, labId, strategy, msgKey]);

  const handleProduce = (overrideKey) => {
    const keyToUse = overrideKey !== undefined ? overrideKey : msgKey;
    setKafkaState((prev) =>
      produceKafkaLabRecord(prev, {
        key: strategy === 'round_robin' ? '' : keyToUse,
        payload: msgPayload,
        strategy,
      })
    );
    setMsgPayload('');
    onInteract?.();
  };

  const handleApplyTopicConfig = (e) => {
    e.preventDefault();
    const clampedRF = Math.max(1, Math.min(3, Number(replicationFactor) || 1));
    const clampedParts = Math.max(1, Math.min(6, Number(partitionCount) || 3));
    setKafkaState((prev) =>
      createKafkaLabState({
        topicName: topicName || 'orders',
        partitionCount: clampedParts,
        replicationFactor: clampedRF,
        consumerCount: prev.consumers.length,
      })
    );
    onInteract?.();
  };

  // =========================================================================
  // LAB 10: KAFKA REPLICATION & FAULT TOLERANCE VIEW
  // =========================================================================
  if (labId === 'kafka-replication') {
    const evaluation = evaluateBrokerCluster({
      brokers,
      replicationFactor,
      minInsyncReplicas: minIsr,
      acks: acksMode,
    });

    const toggleBroker = (brokerId) => {
      setBrokers((prev) =>
        prev.map((b) => (b.id === brokerId ? { ...b, alive: !b.alive } : b))
      );
      onInteract?.();
    };

    const simulateWrite = () => {
      const targetPartition = evaluation.partitions[writeLog.length % evaluation.partitions.length];
      const msg = targetPartition.canAcceptWrites
        ? `ACCEPTED on Partition ${targetPartition.partition} (Leader: Broker ${targetPartition.leader}, ISR: [${targetPartition.isr.join(',')}], acks=${acksMode})`
        : `REJECTED Partition ${targetPartition.partition}: ${targetPartition.writeError}`;
      setWriteLog((prev) =>
        [{ ok: targetPartition.canAcceptWrites, msg }, ...prev].slice(0, 8)
      );
      onInteract?.();
    };

    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#28533D] dark:text-[#84E1B0]">
                Replication &amp; ISR Cluster Controls
              </div>
              <p className="text-xs text-[#6B675E] dark:text-[#B4AFA3]">
                Toggle brokers offline to test automatic Leader Election and write durability enforcement.
              </p>
            </div>
            <button
              type="button"
              onClick={simulateWrite}
              className="px-4 py-2 rounded-xl bg-[#EF592A] hover:bg-[#D94A1E] text-white text-xs font-semibold transition-colors"
            >
              Attempt Producer Write (acks={acksMode})
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="text-xs space-y-1">
              <span className="font-semibold block">Replication Factor (1–3)</span>
              <select
                value={replicationFactor}
                onChange={(e) => setReplicationFactor(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18]"
              >
                <option value={1}>RF = 1 (No redundancy)</option>
                <option value={2}>RF = 2 (Survives 1 failure)</option>
                <option value={3}>RF = 3 (Production Standard)</option>
              </select>
            </label>

            <label className="text-xs space-y-1">
              <span className="font-semibold block">min.insync.replicas</span>
              <select
                value={minIsr}
                onChange={(e) => setMinIsr(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18]"
              >
                <option value={1}>1 Replica Required</option>
                <option value={2}>2 Replicas Required</option>
                <option value={3}>3 Replicas Required</option>
              </select>
            </label>

            <label className="text-xs space-y-1">
              <span className="font-semibold block">Producer acks</span>
              <select
                value={acksMode}
                onChange={(e) => setAcksMode(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18]"
              >
                <option value="all">acks = all (Verify ISR quorum)</option>
                <option value="1">acks = 1 (Leader only)</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            {brokers.map((b) => (
              <div
                key={b.id}
                className={`rounded-xl border p-3 flex items-center justify-between ${
                  b.alive
                    ? 'border-[#28533D]/35 bg-[#28533D]/8'
                    : 'border-rose-500/40 bg-rose-500/10'
                }`}
              >
                <div>
                  <div className="text-sm font-bold">{b.name}</div>
                  <div className="text-[11px] font-mono">
                    {b.alive ? 'ONLINE · HEARTBEAT OK' : 'OFFLINE · CRASHED'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleBroker(b.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold text-white ${
                    b.alive ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#28533D] hover:bg-[#1F412F]'
                  }`}
                >
                  {b.alive ? 'Crash Broker' : 'Recover'}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Partition Leader & ISR Matrix */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {evaluation.partitions.map((p) => (
            <div
              key={p.partition}
              className={`rounded-2xl border p-4 space-y-2 ${
                p.canAcceptWrites
                  ? 'border-[#28533D]/30 bg-[#FFFDF8] dark:bg-[#23221E]'
                  : 'border-rose-500/40 bg-rose-500/8'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">Partition {p.partition}</span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                    p.canAcceptWrites
                      ? 'bg-[#28533D] text-white'
                      : 'bg-rose-600 text-white'
                  }`}
                >
                  {p.canAcceptWrites ? 'WRITABLE' : 'UNAVAILABLE'}
                </span>
              </div>
              <div className="text-xs font-mono space-y-1 text-[#46443E] dark:text-[#CCC7BC]">
                <div>
                  Leader:{' '}
                  <strong className="text-[#EF592A]">
                    {p.leader ? `Broker ${p.leader}` : 'NONE (Offline)'}
                  </strong>
                  {p.leaderElected && (
                    <span className="ml-1.5 text-[10px] text-amber-600 dark:text-amber-300">
                      (Failover Elected)
                    </span>
                  )}
                </div>
                <div>Replicas: [{p.replicas.join(', ')}]</div>
                <div>ISR Alive: [{p.isr.join(', ') || 'empty'}]</div>
                {p.writeError && (
                  <div className="text-rose-600 dark:text-rose-300 font-semibold pt-1">
                    {p.writeError}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {writeLog.length > 0 && (
          <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-wider mb-2">
              Producer Write Verification Log
            </div>
            {writeLog.map((entry, idx) => (
              <div
                key={idx}
                className={`text-xs font-mono px-3 py-2 rounded-lg border ${
                  entry.ok
                    ? 'border-[#28533D]/25 bg-[#28533D]/8 text-[#1F412F] dark:text-[#84E1B0]'
                    : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                }`}
              >
                {entry.msg}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // LAB 3, 4 & 5: KAFKA ARCHITECTURE, TOPICS/PARTITIONS, CONSUMER GROUPS
  // =========================================================================
  const totalRecords = kafkaState.partitions.reduce((sum, p) => sum + p.messages.length, 0);
  const totalCommitted = kafkaState.partitions.reduce(
    (sum, p) => sum + Math.max(0, p.groupCommittedOffset + 1),
    0
  );
  const totalLag = Math.max(0, totalRecords - totalCommitted);
  const activeConsumers = kafkaState.consumers.filter((c) => c.status === 'ACTIVE');
  const idleStandbys = activeConsumers.filter((c) => c.assignedPartitions.length === 0).length;

  const addGroupConsumer = () => {
    if (kafkaState.consumers.length >= 6) return;
    const nextIdx = kafkaState.consumers.length + 1;
    const nextRaw = [
      ...kafkaState.consumers,
      {
        id: `CG-A-${nextIdx}`,
        name: `Consumer ${nextIdx}`,
        status: 'ACTIVE',
        processedCount: 0,
      },
    ];
    setKafkaState((prev) => rebalanceKafkaGroupMembers(prev, nextRaw));
    onInteract?.();
  };

  const toggleGroupConsumer = (consumerId) => {
    const nextRaw = kafkaState.consumers.map((c) =>
      c.id === consumerId
        ? { ...c, status: c.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE' }
        : c
    );
    setKafkaState((prev) => rebalanceKafkaGroupMembers(prev, nextRaw));
    onInteract?.();
  };

  const removeLastConsumer = () => {
    if (kafkaState.consumers.length <= 1) return;
    const nextRaw = kafkaState.consumers.slice(0, -1);
    setKafkaState((prev) => rebalanceKafkaGroupMembers(prev, nextRaw));
    onInteract?.();
  };

  return (
    <div className="space-y-5">
      {/* Architecture Banner + Last Explanation */}
      <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-mono font-semibold text-[#28533D] dark:text-[#84E1B0]">
            PRODUCER → KAFKA BROKERS ({kafkaState.brokerCount}) → TOPIC &quot;{kafkaState.topicName}&quot; ({kafkaState.partitionCount} PARTITIONS) → CONSUMER GROUP A
          </div>
          <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#EF592A]/12 text-[#C84319] dark:text-[#FFA284] font-semibold">
            Append-Only Log (Non-Destructive Reads)
          </span>
        </div>

        <div className="rounded-xl border border-[#28533D]/20 bg-[#28533D]/8 px-3.5 py-2.5 text-xs">
          <strong className="text-[#28533D] dark:text-[#84E1B0] mr-1.5">Cluster Status:</strong>
          <span>{kafkaState.lastExplanation}</span>
        </div>
      </div>

      {/* Topic Creator (Lab 4) & Producer Bar (Labs 3, 4, 5) */}
      <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 space-y-4">
        {labId === 'kafka-topics-partitions' && (
          <form
            onSubmit={handleApplyTopicConfig}
            className="grid grid-cols-1 sm:grid-cols-4 gap-3 pb-4 border-b border-[#DED9CE]/70 dark:border-[#34322B] items-end"
          >
            <label className="text-xs space-y-1">
              <span className="font-semibold block">Topic Name</span>
              <input
                type="text"
                value={topicName}
                onChange={(e) => setTopicName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18]"
              />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold block">Partitions (1–6)</span>
              <input
                type="number"
                min={1}
                max={6}
                value={partitionCount}
                onChange={(e) => setPartitionCount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18]"
              />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold block">Replication Factor (1–3)</span>
              <input
                type="number"
                min={1}
                max={3}
                value={replicationFactor}
                onChange={(e) => setReplicationFactor(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18]"
              />
            </label>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#28533D] hover:bg-[#1F412F] text-white text-xs font-semibold h-[38px]"
            >
              Create / Update Topic
            </button>
          </form>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={strategy}
            onChange={(e) => setStrategy(e.target.value)}
            aria-label="Partitioning strategy"
            className="px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] text-xs font-semibold"
          >
            <option value="key_hash">Key-Hash Partitioning</option>
            <option value="round_robin">Round-Robin (Keyless)</option>
          </select>

          {strategy === 'key_hash' && (
            <input
              type="text"
              value={msgKey}
              onChange={(e) => setMsgKey(e.target.value)}
              placeholder="Message Key (e.g. order-101)"
              aria-label="Message partition key"
              className="w-44 px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] text-xs font-mono"
            />
          )}

          <input
            type="text"
            value={msgPayload}
            onChange={(e) => setMsgPayload(e.target.value)}
            placeholder="Optional event payload..."
            aria-label="Kafka record payload"
            className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] text-xs"
          />

          <button
            type="button"
            onClick={() => handleProduce()}
            className="px-4 py-2 rounded-xl bg-[#EF592A] hover:bg-[#D94A1E] text-white text-xs font-semibold"
          >
            Produce Event
          </button>

          <button
            type="button"
            onClick={() => {
              handleProduce('order-101');
              handleProduce('user-42');
              handleProduce('pay-999');
            }}
            className="px-3.5 py-2 rounded-xl border border-[#EF592A]/40 bg-[#EF592A]/10 text-[#C84319] dark:text-[#FFA284] text-xs font-semibold"
          >
            Produce 3 Multi-Key
          </button>
        </div>
      </div>

      {/* Partitions Log Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {kafkaState.partitions.map((p) => {
          const owner = kafkaState.consumers.find((c) =>
            c.assignedPartitions.includes(p.partition)
          );
          const lag = Math.max(0, p.messages.length - (p.groupCommittedOffset + 1));
          return (
            <div
              key={p.partition}
              className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-3.5 flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold">
                    Partition {p.partition}{' '}
                    <span className="text-[#EF592A] font-mono">· Broker {p.leaderBroker}</span>
                  </div>
                  <div className="text-[10px] text-[#6B675E] dark:text-[#B4AFA3]">
                    Replicas: [{p.replicas.join(',')}] · Owner: {owner ? owner.name : 'Unassigned'}
                  </div>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#F8F5ED] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#34322B]">
                  Offset: {p.groupCommittedOffset} · Lag: {lag}
                </span>
              </div>

              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {p.messages.length === 0 ? (
                  <div className="text-[11px] italic text-[#858075] py-3 text-center border border-dashed border-[#DED9CE] dark:border-[#34322B] rounded-xl">
                    Append-only log empty
                  </div>
                ) : (
                  p.messages.map((rec) => {
                    const isRead = rec.offset <= p.groupCommittedOffset;
                    return (
                      <div
                        key={rec.id}
                        className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-mono ${
                          isRead
                            ? 'border-[#28533D]/30 bg-[#28533D]/8'
                            : 'border-[#EF592A]/35 bg-[#EF592A]/10'
                        }`}
                      >
                        <div className="flex items-center justify-between font-bold">
                          <span>offset {rec.offset}</span>
                          <span className="text-[9px] uppercase">
                            {isRead ? 'COMMITTED (RETAINED)' : 'UNREAD'}
                          </span>
                        </div>
                        <div className="truncate opacity-80">
                          key={rec.key} · {rec.payload}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Consumer Group A Panel (Highlighted in Lab 5 & visible in 3/4) */}
      <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#28533D] dark:text-[#84E1B0]">
              Consumer Group A ({activeConsumers.length} active · {idleStandbys} idle standby)
            </h3>
            <p className="text-[11px] text-[#6B675E] dark:text-[#B4AFA3]">
              Active consumer concurrency caps cleanly at partition count ({kafkaState.partitionCount}).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={addGroupConsumer}
              disabled={kafkaState.consumers.length >= 6}
              className="px-3 py-1.5 rounded-xl bg-[#28533D] hover:bg-[#1F412F] disabled:opacity-40 text-white text-xs font-semibold"
            >
              + Add Consumer
            </button>
            <button
              type="button"
              onClick={removeLastConsumer}
              disabled={kafkaState.consumers.length <= 1}
              className="px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#34322B] text-xs font-semibold disabled:opacity-40"
            >
              Remove Consumer
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {kafkaState.consumers.map((c) => {
            const isIdleStandby = c.status === 'ACTIVE' && c.assignedPartitions.length === 0;
            return (
              <div
                key={c.id}
                className={`rounded-xl border p-3 text-xs space-y-2 ${
                  c.status === 'PAUSED'
                    ? 'border-rose-500/35 bg-rose-500/8'
                    : isIdleStandby
                    ? 'border-amber-500/35 bg-amber-500/10'
                    : 'border-[#28533D]/30 bg-[#F8F5ED] dark:bg-[#1C1B18]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold">{c.name}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/70 dark:bg-black/30">
                    {c.status === 'PAUSED'
                      ? 'PAUSED'
                      : isIdleStandby
                      ? 'IDLE STANDBY'
                      : `OWNING [${c.assignedPartitions.map((p) => `P${p}`).join(', ')}]`}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] opacity-80">Polled: {c.processedCount}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setKafkaState((prev) => pollKafkaConsumerGroup(prev, c.id));
                        onInteract?.();
                      }}
                      disabled={c.status === 'PAUSED'}
                      className="px-2.5 py-1 rounded-lg bg-[#EF592A] text-white text-[11px] font-semibold disabled:opacity-40"
                    >
                      Poll &amp; Commit
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleGroupConsumer(c.id)}
                      className="px-2.5 py-1 rounded-lg border border-[#DED9CE] dark:border-[#34322B] text-[11px] font-semibold"
                    >
                      {c.status === 'PAUSED' ? 'Restart' : 'Pause'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <BrokerMetricsPanel
        cards={[
          { label: 'Partitions', value: kafkaState.partitionCount, tone: 'neutral' },
          { label: 'Replication RF', value: kafkaState.replicationFactor, tone: 'green' },
          { label: 'Records Appended', value: totalRecords, tone: 'orange' },
          { label: 'Offsets Committed', value: totalCommitted, tone: 'green' },
          { label: 'Consumer Lag', value: totalLag, tone: totalLag > 0 ? 'amber' : 'green' },
          { label: 'Idle Consumers', value: idleStandbys, tone: 'neutral' },
        ]}
      />
    </div>
  );
}
