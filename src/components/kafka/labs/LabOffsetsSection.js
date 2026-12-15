import React, { useState } from 'react';

const TIMELINE_EVENTS = [
  { offset: 0, id: 'EVT-0', payload: 'Order #101 Created' },
  { offset: 1, id: 'EVT-1', payload: 'Order #102 Created' },
  { offset: 2, id: 'EVT-2', payload: 'Inventory Checked' },
  { offset: 3, id: 'EVT-3', payload: 'Payment Authorized' },
  { offset: 4, id: 'EVT-4', payload: 'Receipt Dispatched' },
  { offset: 5, id: 'EVT-5', payload: 'Analytics Synced' },
];

export default function LabOffsetsSection({ onEmitLog }) {
  const [readPosition, setReadPosition] = useState(0); // next unread offset
  const [committedOffset, setCommittedOffset] = useState(0); // next offset after restart
  const [commitMode, setCommitMode] = useState('manual'); // 'auto' | 'manual'
  const [semantics, setSemantics] = useState('at_least_once'); // 'at_most_once' | 'at_least_once' | 'exactly_once'
  const [crashed, setCrashed] = useState(false);
  const [processedHistory, setProcessedHistory] = useState([]);
  const [notice, setNotice] = useState('Ready: Click "Process One Event" to advance the consumer position.');

  const handleProcessOne = () => {
    if (crashed) {
      setNotice('Consumer is crashed! Click "Restart Consumer" to resume from committed offset.');
      return;
    }
    if (readPosition >= TIMELINE_EVENTS.length) {
      setNotice('Reached end of partition log (Offset 6). Click Replay or Reset to re-read.');
      return;
    }

    const evt = TIMELINE_EVENTS[readPosition];
    const nextPos = readPosition + 1;
    setReadPosition(nextPos);
    setProcessedHistory((prev) => [...prev, evt.offset]);

    if (semantics === 'at_most_once' || commitMode === 'auto') {
      setCommittedOffset(nextPos);
      setNotice(
        `Processed Offset #${evt.offset} (${evt.payload}) & auto-committed checkpoint -> #${nextPos}.`
      );
    } else {
      setNotice(
        `Processed Offset #${evt.offset} (${evt.payload}), UNCOMMITTED! Committed checkpoint is still #${committedOffset}.`
      );
    }

    if (onEmitLog) {
      onEmitLog({
        eventId: evt.id,
        topic: 'offsets-demo',
        partition: 0,
        offset: evt.offset,
        key: semantics,
        payload: evt.payload,
        status: (commitMode === 'auto' || semantics === 'at_most_once') ? 'COMMITTED' : 'STORED',
        timestamp: new Date().toISOString(),
        lifecycle: [
          {
            stage: 'OFFSET_READ',
            label: `Consumer processed offset #${evt.offset} (${commitMode} commit, ${semantics})`,
            at: new Date().toISOString(),
          },
        ],
      });
    }
  };

  const handleCommit = () => {
    if (crashed) return;
    setCommittedOffset(readPosition);
    setNotice(`Manual Commit saved checkpoint at Offset #${readPosition}.`);
  };

  const handleCrash = () => {
    setCrashed(true);
    if (semantics === 'at_most_once') {
      setNotice(
        `CRASH! Under at-most-once, if crash happens right after pre-commit, skipped offsets can be lost.`
      );
    } else if (readPosition > committedOffset) {
      setNotice(
        `CRASHED while uncommitted! Offsets #${committedOffset}–#${readPosition - 1} were processed in memory but NEVER committed.`
      );
    } else {
      setNotice('Consumer crashed safely with committed checkpoint up to date.');
    }
  };

  const handleRestart = () => {
    setCrashed(false);
    const replayed = readPosition > committedOffset;
    setReadPosition(committedOffset);
    setNotice(
      replayed
        ? `Restarted at Committed Offset #${committedOffset} — uncommitted messages will now be redelivered (${semantics}).`
        : `Restarted cleanly at Committed Offset #${committedOffset}.`
    );
  };

  const handleReplayAll = () => {
    setCrashed(false);
    setReadPosition(0);
    setCommittedOffset(0);
    setProcessedHistory([]);
    setNotice('Rewound consumer offset pointer back to Offset #0 for full stream replay.');
  };

  return (
    <section className="rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-4 sm:p-6 space-y-5 shadow-2xs">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#DED9CE] dark:border-[#383630] pb-4">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
            Lab 07 • Offsets, Acknowledgments &amp; Delivery Semantics
          </span>
          <h3 className="text-xl font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
            Interactive Offset Timeline &amp; Crash Recovery
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <select
            value={commitMode}
            onChange={(e) => setCommitMode(e.target.value)}
            aria-label="Offset commit mode"
            className="min-h-[36px] px-2.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18]"
          >
            <option value="manual">Manual Commit</option>
            <option value="auto">Automatic Commit</option>
          </select>

          <select
            value={semantics}
            onChange={(e) => setSemantics(e.target.value)}
            aria-label="Delivery semantics"
            className="min-h-[36px] px-2.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18]"
          >
            <option value="at_least_once">At-Least-Once Delivery</option>
            <option value="at_most_once">At-Most-Once Delivery</option>
            <option value="exactly_once">Exactly-Once (Needs Idempotency/Tx)</option>
          </select>
        </div>
      </div>

      {/* Action Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleProcessOne}
          disabled={crashed}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#EF592A] hover:bg-[#d64b20] disabled:opacity-45 text-[#FFFDF8] text-xs font-mono font-bold"
        >
          Process One Event →
        </button>
        <button
          type="button"
          onClick={handleCommit}
          disabled={crashed || readPosition === committedOffset}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#28533D] hover:bg-[#1f4230] disabled:opacity-45 text-[#FFFDF8] text-xs font-mono font-bold"
        >
          Commit Offset (#{readPosition})
        </button>
        <button
          type="button"
          onClick={handleCrash}
          disabled={crashed}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-45 text-white text-xs font-mono font-bold"
        >
          Simulate Consumer Crash
        </button>
        <button
          type="button"
          onClick={handleRestart}
          disabled={!crashed}
          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#28533D] text-[#28533D] dark:text-[#88C49F] disabled:opacity-40 text-xs font-mono font-bold"
        >
          Restart Consumer
        </button>
        <button
          type="button"
          onClick={handleReplayAll}
          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] text-xs font-mono font-bold"
        >
          Replay From Offset 0 ↺
        </button>
      </div>

      {/* Status Notice */}
      <div
        className={`p-3 rounded-xl border text-xs font-mono ${
          crashed
            ? 'bg-red-50 dark:bg-red-950/30 border-red-300 text-red-800 dark:text-red-300'
            : 'bg-[#FAF8F3] dark:bg-[#1C1B18] border-[#DED9CE] dark:border-[#383630] text-[#24231F] dark:text-[#EAE7DF]'
        }`}
      >
        <strong>{crashed ? 'CRASHED:' : 'STATUS:'}</strong> {notice}
      </div>

      {/* Visual Offset Timeline */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {TIMELINE_EVENTS.map((evt) => {
          const isCommitted = evt.offset < committedOffset;
          const isUncommittedProcessed = evt.offset >= committedOffset && evt.offset < readPosition;
          const isNext = evt.offset === readPosition;
          const processCount = processedHistory.filter((o) => o === evt.offset).length;

          return (
            <div
              key={evt.offset}
              className={`p-3 rounded-xl border-2 font-mono text-xs space-y-1.5 transition-all ${
                isNext && !crashed
                  ? 'border-[#EF592A] bg-[#FDEDEA]/60 dark:bg-[#3D251D]/50'
                  : isUncommittedProcessed
                  ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30'
                  : isCommitted
                  ? 'border-[#28533D]/45 bg-[#E4E9DD]/60 dark:bg-[#28382F]/60'
                  : 'border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18]'
              }`}
            >
              <div className="flex items-center justify-between">
                <strong>Offset #{evt.offset}</strong>
                {processCount > 1 && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-200 text-amber-900 text-[9px] font-bold">
                    {processCount}x Replay
                  </span>
                )}
              </div>
              <div className="text-[11px] font-sans text-[#4B4943] dark:text-[#C5C2B8]">
                {evt.payload}
              </div>
              <div className="text-[10px] font-bold uppercase">
                {isNext
                  ? '← Next Position'
                  : isUncommittedProcessed
                  ? 'Processed (Uncommitted)'
                  : isCommitted
                  ? 'Committed ✓'
                  : 'Waiting'}
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-[11px] text-[#69665F] dark:text-[#A09D95]">
        <strong>Exactly-once takeaway:</strong> Kafka alone provides at-least-once delivery across crashes unless you pair it with idempotent producers, Kafka Transactions (`read_committed`), and idempotent consumer writes to your database.
      </p>
    </section>
  );
}
