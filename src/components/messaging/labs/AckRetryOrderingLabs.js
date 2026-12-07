import React, { useState, useEffect } from 'react';
import {
  createAckLabState,
  enqueueAckMessage,
  deliverNextAckMessage,
  startAckProcessing,
  acknowledgeAckMessage,
  nackAckMessage,
  simulateAckCrashMidWork,
  createRetryDlqState,
  enqueueRetryJob,
  stepRetryDlqPipeline,
  replayDlqJob,
  createOrderingLabState,
  emitOrderingBatch,
  stepOrderingLab,
} from '../../../../lib/messaging/brokerSimulationEngine';
import BrokerMetricsPanel from '../BrokerMetricsPanel';

/**
 * Interactive Workspaces for:
 *  - Lab 7: Message Acknowledgement ('message-acknowledgement')
 *  - Lab 8: Message Retry & Dead Letter Queue ('retry-dlq')
 *  - Lab 9: Message Ordering ('message-ordering')
 */
export default function AckRetryOrderingLabs({
  labId,
  isPlaying,
  speed = 1,
  stepSignal = 0,
  resetSignal = 0,
  onInteract,
}) {
  // Lab 7 state
  const [ackMode, setAckMode] = useState('manual');
  const [ackState, setAckState] = useState(() => createAckLabState({ ackMode: 'manual' }));

  // Lab 8 state
  const [maxRetries, setMaxRetries] = useState(3);
  const [failureReason, setFailureReason] = useState('Gateway 504 Timeout');
  const [dlqState, setDlqState] = useState(() => createRetryDlqState({ maxRetries: 3 }));

  // Lab 9 state
  const [orderMode, setOrderMode] = useState('single_queue_multi_consumer');
  const [orderKey, setOrderKey] = useState('order-42');
  const [orderState, setOrderState] = useState(() =>
    createOrderingLabState({ mode: 'single_queue_multi_consumer' })
  );

  useEffect(() => {
    setAckState(createAckLabState({ ackMode }));
    setDlqState(createRetryDlqState({ maxRetries }));
    setOrderState(createOrderingLabState({ mode: orderMode }));
  }, [labId, resetSignal, ackMode, maxRetries, orderMode]);

  useEffect(() => {
    if (stepSignal === 0) return;
    if (labId === 'retry-dlq') {
      setDlqState((prev) => stepRetryDlqPipeline(prev));
    } else if (labId === 'message-ordering') {
      setOrderState((prev) => stepOrderingLab(prev));
    }
  }, [stepSignal, labId]);

  useEffect(() => {
    if (!isPlaying) return undefined;
    if (labId !== 'retry-dlq' && labId !== 'message-ordering') return undefined;
    const ms = Math.max(220, Math.round(700 / speed));
    const timer = window.setInterval(() => {
      if (labId === 'retry-dlq') {
        setDlqState((prev) => stepRetryDlqPipeline(prev));
      } else {
        setOrderState((prev) => stepOrderingLab(prev));
      }
    }, ms);
    return () => window.clearInterval(timer);
  }, [isPlaying, speed, labId]);

  // =========================================================================
  // LAB 7: MESSAGE ACKNOWLEDGEMENT
  // =========================================================================
  if (labId === 'message-acknowledgement') {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold">Ack Mode:</span>
              {['manual', 'auto'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setAckMode(m);
                    onInteract?.();
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize border ${
                    ackMode === m
                      ? 'bg-[#28533D] text-white border-[#28533D]'
                      : 'bg-[#F8F5ED] dark:bg-[#1C1B18] border-[#DED9CE] dark:border-[#34322B]'
                  }`}
                >
                  {m === 'manual' ? 'Manual Ack (Safe)' : 'Auto-Ack (At-Most-Once)'}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setAckState((prev) => enqueueAckMessage(prev));
                  onInteract?.();
                }}
                className="px-3.5 py-2 rounded-xl bg-[#EF592A] text-white text-xs font-semibold"
              >
                + Enqueue Message
              </button>
              <button
                type="button"
                onClick={() => {
                  setAckState((prev) => deliverNextAckMessage(prev));
                  onInteract?.();
                }}
                className="px-3.5 py-2 rounded-xl bg-[#28533D] text-white text-xs font-semibold"
              >
                Deliver to Consumer
              </button>
              <button
                type="button"
                onClick={() => {
                  setAckState((prev) => simulateAckCrashMidWork(prev));
                  onInteract?.();
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                Simulate Crash Mid-Work
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[#28533D]/25 bg-[#28533D]/8 px-3.5 py-2.5 text-xs">
            <strong className="text-[#28533D] dark:text-[#84E1B0] mr-1.5">Broker State:</strong>
            <span>{ackState.lastExplanation}</span>
          </div>
        </div>

        {/* Message Lifecycle Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {ackState.messages.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-[#DED9CE] dark:border-[#34322B] p-8 text-center text-xs text-[#6B675E] dark:text-[#B4AFA3]">
              Click &quot;Enqueue Message&quot; then &quot;Deliver to Consumer&quot; to test PENDING → DELIVERED → PROCESSING → ACKNOWLEDGED transitions.
            </div>
          ) : (
            ackState.messages.map((msg) => (
              <div
                key={msg.id}
                className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold font-mono">{msg.id}</span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      msg.status === 'ACKNOWLEDGED'
                        ? 'bg-[#28533D] text-white'
                        : msg.status === 'LOST_FOREVER' || msg.status === 'REJECTED_DEAD'
                        ? 'bg-rose-600 text-white'
                        : msg.status === 'REQUEUED'
                        ? 'bg-amber-500 text-black'
                        : 'bg-[#EF592A]/15 text-[#C84319] dark:text-[#FFA284]'
                    }`}
                  >
                    {msg.status}
                  </span>
                </div>
                <div className="text-xs text-[#46443E] dark:text-[#CCC7BC]">{msg.payload}</div>
                {msg.requeueCount > 0 && (
                  <div className="text-[10px] font-mono text-amber-600 dark:text-amber-300">
                    Redelivered count: {msg.requeueCount}
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {msg.status === 'DELIVERED' && (
                    <button
                      type="button"
                      onClick={() => setAckState((prev) => startAckProcessing(prev, msg.id))}
                      className="px-2.5 py-1 rounded-lg bg-[#28533D]/15 text-[#28533D] dark:text-[#84E1B0] text-[11px] font-semibold"
                    >
                      Start Processing
                    </button>
                  )}
                  {(msg.status === 'DELIVERED' || msg.status === 'PROCESSING') && (
                    <>
                      <button
                        type="button"
                        onClick={() => setAckState((prev) => acknowledgeAckMessage(prev, msg.id))}
                        className="px-2.5 py-1 rounded-lg bg-[#28533D] text-white text-[11px] font-semibold"
                      >
                        Send ACK
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setAckState((prev) => nackAckMessage(prev, msg.id, { requeue: true }))
                        }
                        className="px-2.5 py-1 rounded-lg bg-amber-500 text-black text-[11px] font-semibold"
                      >
                        NACK + Requeue
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setAckState((prev) => nackAckMessage(prev, msg.id, { requeue: false }))
                        }
                        className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold"
                      >
                        NACK (Drop)
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <BrokerMetricsPanel
          cards={[
            { label: 'Pending/Requeued', value: ackState.stats.pending, tone: 'amber' },
            { label: 'Delivered', value: ackState.stats.delivered, tone: 'neutral' },
            { label: 'Processing', value: ackState.stats.processing, tone: 'orange' },
            { label: 'Acknowledged', value: ackState.stats.acknowledged, tone: 'green' },
            { label: 'Rejected/Dropped', value: ackState.stats.rejected, tone: 'red' },
            { label: 'Lost on Crash', value: ackState.stats.lostOnCrash, tone: 'red' },
          ]}
        />
      </div>
    );
  }

  // =========================================================================
  // LAB 8: MESSAGE RETRY & DEAD LETTER QUEUE (DLQ)
  // =========================================================================
  if (labId === 'retry-dlq') {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="text-xs flex items-center gap-2">
                <span className="font-semibold">Max Retries:</span>
                <select
                  value={maxRetries}
                  onChange={(e) => setMaxRetries(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded-lg border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18]"
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n} Attempts
                    </option>
                  ))}
                </select>
              </label>

              <input
                type="text"
                value={failureReason}
                onChange={(e) => setFailureReason(e.target.value)}
                aria-label="Simulated failure reason"
                className="px-3 py-1.5 rounded-lg border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDlqState((prev) =>
                    enqueueRetryJob(prev, { willFail: false, payload: 'InvoiceEmail #OK' })
                  );
                  onInteract?.();
                }}
                className="px-3.5 py-2 rounded-xl bg-[#28533D] text-white text-xs font-semibold"
              >
                + Enqueue Healthy Job
              </button>
              <button
                type="button"
                onClick={() => {
                  setDlqState((prev) =>
                    enqueueRetryJob(prev, {
                      willFail: true,
                      failureReason,
                      payload: 'PoisonWebhook #FAIL',
                    })
                  );
                  onInteract?.();
                }}
                className="px-3.5 py-2 rounded-xl bg-[#EF592A] text-white text-xs font-semibold"
              >
                + Inject Failing Job
              </button>
              <button
                type="button"
                onClick={() => {
                  setDlqState((prev) => stepRetryDlqPipeline(prev));
                  onInteract?.();
                }}
                className="px-3.5 py-2 rounded-xl border border-[#28533D] text-[#28533D] dark:text-[#84E1B0] text-xs font-semibold"
              >
                Step Pipeline →
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[#28533D]/25 bg-[#28533D]/8 px-3.5 py-2.5 text-xs">
            <strong className="text-[#28533D] dark:text-[#84E1B0] mr-1.5">Pipeline Event:</strong>
            <span>{dlqState.lastExplanation}</span>
          </div>
        </div>

        {/* 4 Columns: Main Queue -> Retry Queue -> DLQ -> Succeeded */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { title: 'Main Queue', items: dlqState.mainQueue, tone: 'neutral' },
            { title: `Retry Queue (Max ${dlqState.maxRetries})`, items: dlqState.retryQueue, tone: 'amber' },
            { title: 'Dead Letter Queue (DLQ)', items: dlqState.dlqQueue, tone: 'red', isDlq: true },
            { title: 'Succeeded (Idempotent)', items: dlqState.succeededJobs, tone: 'green' },
          ].map((col) => (
            <div
              key={col.title}
              className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">{col.title}</span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-[#F8F5ED] dark:bg-[#1C1B18]">
                  {col.items.length}
                </span>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto">
                {col.items.length === 0 ? (
                  <div className="text-[11px] italic text-[#858075] py-4 text-center border border-dashed border-[#DED9CE] dark:border-[#34322B] rounded-xl">
                    Empty
                  </div>
                ) : (
                  col.items.map((job) => (
                    <div
                      key={job.id}
                      className="rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] p-2.5 text-[11px] space-y-1"
                    >
                      <div className="flex items-center justify-between font-bold font-mono">
                        <span>{job.id}</span>
                        <span>retries: {job.retryCount}</span>
                      </div>
                      <div className="truncate">{job.payload}</div>
                      {job.willFail && (
                        <div className="text-[10px] text-rose-600 dark:text-rose-400">
                          {job.failureReason}
                        </div>
                      )}
                      {col.isDlq && (
                        <button
                          type="button"
                          onClick={() =>
                            setDlqState((prev) => replayDlqJob(prev, job.id, { fixFailure: true }))
                          }
                          className="mt-1 w-full py-1 rounded-lg bg-[#28533D] text-white text-[10px] font-semibold"
                        >
                          Fix Bug &amp; Replay Safemode
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // =========================================================================
  // LAB 9: MESSAGE ORDERING COMPARATOR
  // =========================================================================
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'single_queue_multi_consumer', label: 'A: Single Queue + 3 Consumers' },
              { id: 'kafka_keyed_partitions', label: 'B: Kafka Partition + Message Key' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setOrderMode(m.id);
                  onInteract?.();
                }}
                className={`px-3.5 py-2 rounded-xl border text-xs font-semibold ${
                  orderMode === m.id
                    ? 'bg-[#EF592A] text-white border-[#EF592A]'
                    : 'bg-[#F8F5ED] dark:bg-[#1C1B18] border-[#DED9CE] dark:border-[#34322B]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={orderKey}
              onChange={(e) => setOrderKey(e.target.value)}
              aria-label="Entity key"
              className="w-28 px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] text-xs font-mono"
            />
            <button
              type="button"
              onClick={() => {
                setOrderState((prev) => emitOrderingBatch(prev, orderKey || 'order-42'));
                onInteract?.();
              }}
              className="px-3.5 py-2 rounded-xl bg-[#EF592A] text-white text-xs font-semibold"
            >
              Emit [1.Created → 2.Paid → 3.Shipped]
            </button>
            <button
              type="button"
              onClick={() => {
                setOrderState((prev) => stepOrderingLab(prev));
                onInteract?.();
              }}
              className="px-3.5 py-2 rounded-xl bg-[#28533D] text-white text-xs font-semibold"
            >
              Step Workers
            </button>
          </div>
        </div>

        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs ${
            orderState.orderBroken
              ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
              : 'border-[#28533D]/25 bg-[#28533D]/8'
          }`}
        >
          <strong className="mr-1.5">Ordering Verdict:</strong>
          <span>{orderState.lastExplanation}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-[#28533D] dark:text-[#84E1B0]">
            Arrival Order (Producer → Broker)
          </div>
          {orderState.arrivalOrder.length === 0 ? (
            <div className="text-xs italic text-[#858075] py-4">Emit an order sequence above.</div>
          ) : (
            <div className="space-y-1.5">
              {orderState.arrivalOrder.map((e, i) => (
                <div
                  key={e.id}
                  className="text-xs font-mono px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] flex items-center justify-between"
                >
                  <span>
                    #{i + 1} · {e.label}
                  </span>
                  <span className="text-[11px] opacity-75">{e.worker}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-[#EF592A]">
            Completion Order (Finished Execution)
          </div>
          {orderState.completionOrder.length === 0 ? (
            <div className="text-xs italic text-[#858075] py-4">Click &quot;Step Workers&quot; or Play to compare completion order.</div>
          ) : (
            <div className="space-y-1.5">
              {orderState.completionOrder.map((e, i) => (
                <div
                  key={`${e.id}-done`}
                  className={`text-xs font-mono px-3 py-2 rounded-xl border flex items-center justify-between ${
                    orderState.orderBroken
                      ? 'border-rose-500/40 bg-rose-500/10'
                      : 'border-[#28533D]/35 bg-[#28533D]/8'
                  }`}
                >
                  <span>
                    Done #{i + 1} · {e.label}
                  </span>
                  <span className="text-[11px] opacity-75">{e.worker}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
