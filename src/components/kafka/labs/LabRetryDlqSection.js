import React, { useState } from 'react';

export default function LabRetryDlqSection({ maxRetries = 3, onEmitLog }) {
  const [mainQueue, setMainQueue] = useState([]);
  const [retryQueue, setRetryQueue] = useState([]);
  const [dlqItems, setDlqItems] = useState([]);
  const [processedOk, setProcessedOk] = useState(0);
  const [seq, setSeq] = useState(1);

  const sendMessage = (poison = false) => {
    const evt = {
      eventId: `MSG-${seq}`,
      payload: poison ? 'Malformed JSON / Poison Payload' : `Order #${200 + seq}`,
      poison,
      retries: 0,
      backoffMs: 0,
    };
    setSeq((s) => s + 1);

    if (!poison) {
      setMainQueue((prev) => [...prev.slice(-4), { ...evt, state: 'PROCESSED' }]);
      setProcessedOk((c) => c + 1);
      if (onEmitLog) {
        onEmitLog({
          eventId: evt.eventId,
          topic: 'orders',
          partition: 0,
          offset: seq,
          key: 'healthy',
          payload: evt.payload,
          status: 'PROCESSED',
          timestamp: new Date().toISOString(),
        });
      }
      return;
    }

    // Trigger consumer processing failure → route to Retry 1 with 100ms backoff
    const retryItem = { ...evt, retries: 1, backoffMs: 100, state: 'RETRYING' };
    setRetryQueue((prev) => [...prev, retryItem]);
    if (onEmitLog) {
      onEmitLog({
        eventId: evt.eventId,
        topic: 'orders.retry',
        partition: 0,
        offset: seq,
        key: 'poison',
        payload: `${evt.payload} (Attempt 1 · 100ms backoff)`,
        status: 'RETRYING',
        timestamp: new Date().toISOString(),
      });
    }
  };

  const stepRetryAttempt = () => {
    if (retryQueue.length === 0) return;
    const [head, ...rest] = retryQueue;
    const nextRetryCount = head.retries + 1;

    if (nextRetryCount > maxRetries) {
      const deadLetter = {
        ...head,
        retries: head.retries,
        state: 'DLQ_ROUTED',
        reason: `Exhausted maxRetries (${maxRetries})`,
      };
      setRetryQueue(rest);
      setDlqItems((prev) => [deadLetter, ...prev]);
      if (onEmitLog) {
        onEmitLog({
          eventId: head.eventId,
          topic: 'orders.DLQ',
          partition: 0,
          offset: dlqItems.length,
          key: 'poison',
          payload: `${head.payload} → Dead Letter Queue`,
          status: 'DLQ_ROUTED',
          timestamp: new Date().toISOString(),
        });
      }
      return;
    }

    const nextBackoff = head.backoffMs * 2;
    const updated = { ...head, retries: nextRetryCount, backoffMs: nextBackoff };
    setRetryQueue([updated, ...rest]);
    if (onEmitLog) {
      onEmitLog({
        eventId: head.eventId,
        topic: 'orders.retry',
        partition: 0,
        offset: seq,
        key: 'poison',
        payload: `Retry #${nextRetryCount} (Backoff ${nextBackoff}ms)`,
        status: 'RETRYING',
        timestamp: new Date().toISOString(),
      });
    }
  };

  const handleReset = () => {
    setMainQueue([]);
    setRetryQueue([]);
    setDlqItems([]);
    setProcessedOk(0);
    setSeq(1);
  };

  return (
    <section className="rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-4 sm:p-6 space-y-5 shadow-2xs">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#DED9CE] dark:border-[#383630] pb-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
            Lab 08 • Retries, Exponential Backoff &amp; Dead Letter Topic (`orders.DLQ`)
          </span>
          <h3 className="text-xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
            Failure Isolation &amp; Poison Message Handling (Max Retries: {maxRetries})
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => sendMessage(false)}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#28533D] text-[#FFFDF8] text-xs font-mono font-bold"
          >
            Send Healthy Event
          </button>
          <button
            type="button"
            onClick={() => sendMessage(true)}
            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-mono font-bold"
          >
            Trigger Processing Failure
          </button>
          <button
            type="button"
            onClick={stepRetryAttempt}
            disabled={retryQueue.length === 0}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#EF592A] disabled:opacity-45 text-[#FFFDF8] text-xs font-mono font-bold"
          >
            Step Retry / Backoff ⏭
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

      {/* 3-Lane Failure Flow */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono text-xs">
        {/* Main Partition */}
        <div className="p-4 rounded-2xl bg-[#E4E9DD]/45 dark:bg-[#28382F]/45 border border-[#28533D]/30 space-y-2.5">
          <div className="flex items-center justify-between font-bold text-[#28533D] dark:text-[#88C49F]">
            <span>1 · Main Topic (`orders`)</span>
            <span>OK: {processedOk}</span>
          </div>
          {mainQueue.length === 0 ? (
            <p className="text-[11px] text-[#69665F] dark:text-[#8E8B83] italic">
              Healthy events keep flowing unblocked
            </p>
          ) : (
            mainQueue.map((m) => (
              <div
                key={m.eventId}
                className="p-2.5 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#28533D]/25"
              >
                <strong>{m.eventId}</strong> · {m.payload} ✓
              </div>
            ))
          )}
        </div>

        {/* Retry Queue */}
        <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-300 dark:border-amber-800 space-y-2.5">
          <div className="flex items-center justify-between font-bold text-amber-800 dark:text-amber-300">
            <span>2 · Retry Topic (`orders.retry`)</span>
            <span>Active: {retryQueue.length}</span>
          </div>
          {retryQueue.length === 0 ? (
            <p className="text-[11px] text-[#69665F] dark:text-[#8E8B83] italic">
              No failing messages awaiting backoff
            </p>
          ) : (
            retryQueue.map((r) => (
              <div
                key={r.eventId}
                className="p-2.5 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-amber-300 space-y-1"
              >
                <div className="flex justify-between font-bold">
                  <span>{r.eventId}</span>
                  <span className="text-[#EF592A]">
                    Attempt {r.retries}/{maxRetries}
                  </span>
                </div>
                <div className="text-[10px] text-[#69665F]">Backoff: {r.backoffMs} ms</div>
              </div>
            ))
          )}
        </div>

        {/* Dead Letter Topic */}
        <div className="p-4 rounded-2xl bg-red-50/70 dark:bg-red-950/25 border border-red-300 dark:border-red-800 space-y-2.5">
          <div className="flex items-center justify-between font-bold text-red-800 dark:text-red-300">
            <span>3 · Dead Letter (`orders.DLQ`)</span>
            <span>Quarantined: {dlqItems.length}</span>
          </div>
          {dlqItems.length === 0 ? (
            <p className="text-[11px] text-[#69665F] dark:text-[#8E8B83] italic">
              Poison events move here after max retries
            </p>
          ) : (
            dlqItems.map((d) => (
              <div
                key={d.eventId}
                className="p-2.5 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-red-300 space-y-1"
              >
                <strong>{d.eventId}</strong> · {d.payload}
                <div className="text-[10px] text-red-700 dark:text-red-300">{d.reason}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
