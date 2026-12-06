import React, { useState } from 'react';
import { evaluateBrokerCluster } from '../../../../lib/kafka/kafkaSimulationEngine';

const INITIAL_BROKERS = [
  { id: 1, name: 'Broker 1', alive: true },
  { id: 2, name: 'Broker 2', alive: true },
  { id: 3, name: 'Broker 3', alive: true },
];

export default function LabReplicationSection({ onEmitLog }) {
  const [brokers, setBrokers] = useState(INITIAL_BROKERS);
  const [replicationFactor, setReplicationFactor] = useState(3);
  const [minIsr, setMinIsr] = useState(2);
  const [acks, setAcks] = useState('all');
  const [writeSeq, setWriteSeq] = useState(1);
  const [lastWriteResult, setLastWriteResult] = useState(null);

  const cluster = evaluateBrokerCluster({
    brokers,
    replicationFactor,
    minInsyncReplicas: minIsr,
    acks,
  });

  const handleToggleBroker = (brokerId) => {
    setBrokers((prev) =>
      prev.map((b) => (b.id === brokerId ? { ...b, alive: !b.alive } : b))
    );
  };

  const handleSimulateBrokerFailure = () => {
    const firstAlive = brokers.find((b) => b.alive);
    if (!firstAlive) return;
    handleToggleBroker(firstAlive.id);
    if (onEmitLog) {
      onEmitLog({
        eventId: `BRK-FAIL-${firstAlive.id}`,
        topic: '__cluster_metadata',
        partition: 0,
        offset: writeSeq,
        key: firstAlive.name,
        payload: `${firstAlive.name} unavailable → ISR leader election triggered`,
        status: 'RETRYING',
        timestamp: new Date().toISOString(),
        lifecycle: [
          {
            stage: 'BROKER_OFFLINE',
            label: `${firstAlive.name} marked unavailable; healthy ISR followers take leadership`,
            at: new Date().toISOString(),
          },
        ],
      });
    }
  };

  const handleTestWrite = () => {
    const targetPartition = cluster.partitions[writeSeq % cluster.partitions.length];
    const ok = targetPartition.canAcceptWrites;
    const msg = {
      ok,
      partition: targetPartition.partition,
      leader: targetPartition.leader,
      isr: targetPartition.isr,
      error: targetPartition.writeError,
    };
    setLastWriteResult(msg);
    setWriteSeq((s) => s + 1);

    if (onEmitLog) {
      onEmitLog({
        eventId: `REP-${writeSeq}`,
        topic: 'replicated-orders',
        partition: targetPartition.partition,
        offset: writeSeq,
        key: `acks=${acks}`,
        payload: ok
          ? `Committed to Leader Broker ${targetPartition.leader} (ISR: ${targetPartition.isr.join(',')})`
          : targetPartition.writeError,
        status: ok ? 'COMMITTED' : 'PAYMENT_FAILED',
        timestamp: new Date().toISOString(),
        lifecycle: [
          {
            stage: ok ? 'WRITE_ACKED' : 'WRITE_REJECTED',
            label: ok
              ? `Broker ${targetPartition.leader} replicated write across ISR [${targetPartition.isr.join(', ')}]`
              : targetPartition.writeError,
            at: new Date().toISOString(),
          },
        ],
      });
    }
  };

  const handleReset = () => {
    setBrokers(INITIAL_BROKERS);
    setReplicationFactor(3);
    setMinIsr(2);
    setAcks('all');
    setLastWriteResult(null);
  };

  return (
    <section className="rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-4 sm:p-6 space-y-5 shadow-2xs">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#DED9CE] dark:border-[#383630] pb-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
            Lab 06 • High Availability, Leaders &amp; In-Sync Replicas (ISR)
          </span>
          <h3 className="text-xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
            Replication Factor, Leader Election &amp; Broker Failure
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSimulateBrokerFailure}
            disabled={!brokers.some((b) => b.alive)}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-45 text-white text-xs font-mono font-bold"
          >
            Simulate Broker Failure
          </button>
          <button
            type="button"
            onClick={handleTestWrite}
            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] text-xs font-mono font-bold"
          >
            Produce Write Test →
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] text-xs font-mono font-bold text-[#69665F]"
          >
            Reset Cluster ↺
          </button>
        </div>
      </div>

      {/* Config Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] text-xs font-mono">
        <label className="space-y-1 block">
          <span className="font-bold text-[#24231F] dark:text-[#FFFDF8]">
            Replication Factor ({replicationFactor})
          </span>
          <select
            value={replicationFactor}
            onChange={(e) => {
              const nextRf = Number(e.target.value);
              setReplicationFactor(nextRf);
              if (minIsr > nextRf) setMinIsr(nextRf);
            }}
            className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F]"
          >
            <option value={1}>RF = 1 (No Redundancy)</option>
            <option value={2}>RF = 2 (1 Backup)</option>
            <option value={3}>RF = 3 (Production Standard)</option>
          </select>
        </label>

        <label className="space-y-1 block">
          <span className="font-bold text-[#24231F] dark:text-[#FFFDF8]">
            min.insync.replicas ({minIsr})
          </span>
          <select
            value={minIsr}
            onChange={(e) => setMinIsr(Number(e.target.value))}
            className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F]"
          >
            {[1, 2, 3].map((v) => (
              <option key={v} value={v} disabled={v > replicationFactor}>
                min.insync.replicas = {v}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 block">
          <span className="font-bold text-[#24231F] dark:text-[#FFFDF8]">Producer acks</span>
          <select
            value={acks}
            onChange={(e) => setAcks(e.target.value)}
            className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F]"
          >
            <option value="all">acks=all (Require ISR &gt;= min)</option>
            <option value="1">acks=1 (Leader Only)</option>
            <option value="0">acks=0 (No Ack)</option>
          </select>
        </label>
      </div>

      {/* Write Status Banner */}
      <div
        className={`p-3.5 rounded-xl border font-mono text-xs flex flex-wrap items-center justify-between gap-2 ${
          cluster.clusterCanAcceptAllWrites
            ? 'bg-[#E4E9DD]/60 dark:bg-[#28382F]/60 border-[#28533D]/35 text-[#28533D] dark:text-[#88C49F]'
            : 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-800 dark:text-red-300'
        }`}
      >
        <span>
          <strong>Cluster Availability:</strong>{' '}
          {cluster.clusterCanAcceptAllWrites
            ? `Writable (${cluster.writablePartitions}/3 partitions satisfy acks=${acks}, min.isr=${cluster.minInsyncReplicas})`
            : `Degraded — Only ${cluster.writablePartitions}/3 partitions can accept writes`}
        </span>
        {lastWriteResult && (
          <span className="font-bold">
            Last Write (P{lastWriteResult.partition}):{' '}
            {lastWriteResult.ok ? 'ACCEPTED ✓' : lastWriteResult.error}
          </span>
        )}
      </div>

      {/* 3 Brokers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {brokers.map((broker) => {
          const hostedReplicas = cluster.partitions
            .filter((p) => p.replicas.includes(broker.id))
            .map((p) => ({
              partition: p.partition,
              isLeader: p.leader === broker.id && broker.alive,
              inIsr: p.isr.includes(broker.id),
              elected: p.leaderElected && p.leader === broker.id,
            }));

          return (
            <div
              key={broker.id}
              className={`p-4 rounded-2xl border-2 space-y-3 transition-all ${
                broker.alive
                  ? 'bg-[#FAF8F3] dark:bg-[#1C1B18] border-[#28533D]/35'
                  : 'bg-red-50/70 dark:bg-red-950/30 border-red-400 opacity-85'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-mono text-sm font-bold text-[#24231F] dark:text-[#FFFDF8]">
                    {broker.name}
                  </div>
                  <div
                    className={`text-[10px] font-mono font-bold uppercase ${
                      broker.alive ? 'text-[#28533D] dark:text-[#88C49F]' : 'text-red-600'
                    }`}
                  >
                    {broker.alive ? '● ONLINE (IN-SYNC)' : '✕ UNAVAILABLE'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleBroker(broker.id)}
                  className="px-2.5 py-1 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] text-[11px] font-mono font-bold hover:border-[#EF592A]"
                >
                  {broker.alive ? 'Kill Broker' : 'Recover'}
                </button>
              </div>

              <div className="space-y-1.5">
                {hostedReplicas.map((rep) => (
                  <div
                    key={rep.partition}
                    className="p-2.5 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] flex items-center justify-between text-xs font-mono"
                  >
                    <span>Partition P{rep.partition}</span>
                    {!broker.alive ? (
                      <span className="text-[10px] text-red-600 font-bold">Out of Sync</span>
                    ) : rep.isLeader ? (
                      <span className="px-2 py-0.5 rounded bg-[#EF592A] text-[#FFFDF8] text-[10px] font-bold">
                        {rep.elected ? 'NEW LEADER ★' : 'LEADER'}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#88C49F] text-[10px] font-bold">
                        FOLLOWER (ISR)
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
