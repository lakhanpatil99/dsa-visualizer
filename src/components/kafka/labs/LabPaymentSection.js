import React, { useState, useRef, useEffect } from 'react';
import { createPaymentEventRecord, routePartition } from '../../../../lib/kafka/kafkaSimulationEngine';

const CUSTOMERS = ['Customer A', 'Customer B', 'Customer C', 'Customer D'];

const STATUS_COLORS = {
  PAYMENT_INITIATED: 'bg-[#EF592A]/15 text-[#EF592A] border-[#EF592A]/30',
  PAYMENT_AUTHORIZED: 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300',
  PAYMENT_COMPLETED: 'bg-[#E4E9DD] text-[#28533D] border-[#28533D]/30 dark:bg-[#28382F] dark:text-[#88C49F]',
  PAYMENT_FAILED: 'bg-red-100 text-red-800 border-red-300 dark:bg-red-950/50 dark:text-red-300',
  PAYMENT_REFUNDED: 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/50 dark:text-sky-300',
};

export default function LabPaymentSection({ onEmitLog }) {
  const [payments, setPayments] = useState([]);
  const [seenIds, setSeenIds] = useState([]);
  const [duplicateBlockedCount, setDuplicateBlockedCount] = useState(0);
  const seqRef = useRef(1001);
  const offsetCountersRef = useRef([0, 0, 0]);
  const seenCompletedRef = useRef(new Set());
  const timersRef = useRef([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const appendTransition = (payment, nextStatus, { isRetry = false } = {}) => {
    const pIdx = payment.partition;
    const offset = offsetCountersRef.current[pIdx];
    offsetCountersRef.current[pIdx] = offset + 1;

    // Idempotency guard using synchronous Set ref so concurrent/batched timers never read stale state
    const terminalKey = `${payment.paymentId}:COMPLETED`;
    const isDuplicateCharge =
      isRetry && nextStatus === 'PAYMENT_COMPLETED' && seenCompletedRef.current.has(terminalKey);

    const record = createPaymentEventRecord({
      paymentId: payment.paymentId,
      customerName: payment.customerName,
      amountInr: payment.amountInr,
      status: nextStatus,
      partitionCount: 3,
      partitionOffset: offset,
      seq: offset + 1,
    });
    record.duplicateBlocked = isDuplicateCharge;

    if (isDuplicateCharge) {
      setDuplicateBlockedCount((c) => c + 1);
    } else if (nextStatus === 'PAYMENT_COMPLETED') {
      seenCompletedRef.current.add(terminalKey);
      setSeenIds((prev) => (prev.includes(terminalKey) ? prev : [...prev, terminalKey]));
    }

    setPayments((prev) =>
      prev.map((item) =>
        item.paymentId === payment.paymentId
          ? {
              ...item,
              status: isDuplicateCharge ? 'PAYMENT_COMPLETED' : nextStatus,
              lastOffset: offset,
              duplicateNotice: isDuplicateCharge ? 'Duplicate safely ignored (Idempotent)' : null,
            }
          : item
      )
    );

    if (onEmitLog) {
      onEmitLog({
        ...record,
        payload: `${payment.customerName} • ₹${payment.amountInr}${
          isDuplicateCharge ? ' [DUPLICATE DEDUPED]' : ''
        }`,
        status: isDuplicateCharge ? 'DEDUPLICATED' : nextStatus,
        lifecycle: [
          {
            stage: nextStatus,
            label: isDuplicateCharge
              ? `Consumer idempotency check blocked duplicate charge for ${payment.paymentId}`
              : `${payment.paymentId} transitioned to ${nextStatus} on P${record.partition} #${offset}`,
            at: record.timestamp,
          },
        ],
      });
    }
  };

  const triggerSinglePayment = ({ forceFail = false } = {}) => {
    const num = seqRef.current;
    seqRef.current += 1;
    const paymentId = `PAY-${num}`;
    const customerName = CUSTOMERS[num % CUSTOMERS.length];
    const amounts = [499, 799, 299, 1499];
    const amountInr = amounts[num % amounts.length];

    // Resolve partition first so initial offset reads & increments the same partition counter
    const routing = routePartition({ key: paymentId, partitionCount: 3 });
    const assignedOffset = offsetCountersRef.current[routing.partition];
    offsetCountersRef.current[routing.partition] = assignedOffset + 1;

    const initialEvt = createPaymentEventRecord({
      paymentId,
      customerName,
      amountInr,
      status: 'PAYMENT_INITIATED',
      partitionCount: 3,
      partitionOffset: assignedOffset,
      seq: num,
    });

    const newItem = {
      paymentId,
      customerName,
      amountInr,
      partition: initialEvt.partition,
      lastOffset: initialEvt.offset,
      status: 'PAYMENT_INITIATED',
      duplicateNotice: null,
    };

    setPayments((prev) => [newItem, ...prev].slice(0, 30));
    if (onEmitLog) {
      onEmitLog({
        ...initialEvt,
        payload: `${customerName} • ₹${amountInr}`,
        lifecycle: [
          {
            stage: 'PAYMENT_INITIATED',
            label: `${paymentId} initiated via simulated Payment API → P${initialEvt.partition}`,
            at: initialEvt.timestamp,
          },
        ],
      });
    }

    // Progress through simulated pipeline stages with tracked cleanup timers
    const authTimer = window.setTimeout(() => {
      appendTransition(newItem, 'PAYMENT_AUTHORIZED');
    }, 320);
    const finalTimer = window.setTimeout(() => {
      appendTransition(
        newItem,
        forceFail ? 'PAYMENT_FAILED' : 'PAYMENT_COMPLETED'
      );
    }, 680);
    timersRef.current.push(authTimer, finalTimer);
  };

  const handleBatch = (count) => {
    for (let i = 0; i < count; i += 1) {
      const batchTimer = window.setTimeout(() => triggerSinglePayment({ forceFail: false }), i * 45);
      timersRef.current.push(batchTimer);
    }
  };

  const handleRetryLatest = () => {
    const target = payments.find((p) => p.status === 'PAYMENT_FAILED') || payments[0];
    if (!target) {
      triggerSinglePayment({ forceFail: false });
      return;
    }
    appendTransition(target, 'PAYMENT_COMPLETED', { isRetry: true });
  };

  const handleRefundLatest = () => {
    const target = payments.find((p) => p.status === 'PAYMENT_COMPLETED');
    if (!target) return;
    appendTransition(target, 'PAYMENT_REFUNDED');
  };

  const handleReset = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    seenCompletedRef.current.clear();
    setPayments([]);
    setSeenIds([]);
    setDuplicateBlockedCount(0);
    seqRef.current = 1001;
    offsetCountersRef.current = [0, 0, 0];
  };

  return (
    <section className="rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-4 sm:p-6 space-y-5 shadow-2xs">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#DED9CE] dark:border-[#383630] pb-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
            Lab 03 • Fictional Fintech Event Simulator (Zero Real Transactions)
          </span>
          <h3 className="text-xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
            Real-Time Payment Event Streaming &amp; Idempotency
          </h3>
        </div>

        <span className="px-3 py-1 rounded-full bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#88C49F] text-[11px] font-mono font-bold self-start lg:self-auto">
          Duplicates Blocked: {duplicateBlockedCount}
        </span>
      </div>

      {/* Simulated Architecture Flow */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-center font-mono text-[11px]">
        {[
          '1. Customer',
          '2. Payment API',
          '3. Payment Producer',
          '4. Kafka (3 Part.)',
          '5. Worker Consumers',
          '6. Final Status',
        ].map((step) => (
          <div
            key={step}
            className="p-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] font-bold text-[#24231F] dark:text-[#EAE7DF]"
          >
            {step}
          </div>
        ))}
      </div>

      {/* Interactive Payment Triggers */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => triggerSinglePayment()}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] text-xs font-mono font-bold"
        >
          Trigger Payment (₹499)
        </button>
        <button
          type="button"
          onClick={() => handleBatch(5)}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#28533D] hover:bg-[#1f4230] text-[#FFFDF8] text-xs font-mono font-bold"
        >
          Trigger 5 Payments
        </button>
        <button
          type="button"
          onClick={() => handleBatch(20)}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#24231F] dark:bg-[#FFFDF8] text-[#FFFDF8] dark:text-[#24231F] text-xs font-mono font-bold"
        >
          Trigger 20 Payments
        </button>
        <button
          type="button"
          onClick={() => triggerSinglePayment({ forceFail: true })}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-mono font-bold"
        >
          Trigger Payment Failure
        </button>
        <button
          type="button"
          onClick={handleRetryLatest}
          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#28533D] text-[#28533D] dark:text-[#88C49F] text-xs font-mono font-bold"
        >
          Retry Payment (Test Idempotency)
        </button>
        <button
          type="button"
          onClick={handleRefundLatest}
          disabled={!payments.some((p) => p.status === 'PAYMENT_COMPLETED')}
          className="min-h-[40px] px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] disabled:opacity-40 text-xs font-mono font-bold"
        >
          Refund Latest
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="min-h-[40px] px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] text-xs font-mono font-bold text-[#69665F]"
        >
          Reset Simulation ↺
        </button>
      </div>

      {/* Live Simulated Payment Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {payments.length === 0 ? (
          <div className="md:col-span-2 lg:col-span-3 p-8 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-dashed border-[#DED9CE] dark:border-[#383630] text-center text-xs font-mono text-[#69665F] dark:text-[#8E8B83]">
            Click &ldquo;Trigger Payment&rdquo; or &ldquo;Trigger 5 Payments&rdquo; to simulate concurrent payment streaming.
          </div>
        ) : (
          payments.slice(0, 9).map((p) => (
            <div
              key={p.paymentId}
              className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] font-mono text-xs space-y-2"
            >
              <div className="flex items-center justify-between">
                <strong className="text-[#24231F] dark:text-[#FFFDF8]">{p.paymentId}</strong>
                <span className="font-bold text-[#EF592A]">₹{p.amountInr}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#69665F] dark:text-[#A09D95]">
                <span>{p.customerName}</span>
                <span>
                  P{p.partition} · #{p.lastOffset}
                </span>
              </div>
              <div
                className={`px-2 py-1 rounded-lg border text-[10px] font-bold text-center ${
                  STATUS_COLORS[p.status] || ''
                }`}
              >
                {p.status}
              </div>
              {p.duplicateNotice && (
                <div className="text-[10px] text-sky-700 dark:text-sky-300 font-semibold">
                  ✓ {p.duplicateNotice}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
