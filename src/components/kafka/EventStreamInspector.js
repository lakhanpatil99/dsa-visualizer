import React, { useMemo, useState } from 'react';

const STATUS_BADGE = {
  COMMITTED: 'bg-[#E4E9DD] text-[#28533D] dark:bg-[#28382F] dark:text-[#88C49F]',
  PROCESSED: 'bg-[#E4E9DD] text-[#28533D] dark:bg-[#28382F] dark:text-[#88C49F]',
  PAYMENT_COMPLETED: 'bg-[#E4E9DD] text-[#28533D] dark:bg-[#28382F] dark:text-[#88C49F]',
  STORED: 'bg-[#FAF8F3] text-[#24231F] border border-[#DED9CE] dark:bg-[#24231F] dark:text-[#EAE7DF] dark:border-[#383630]',
  IN_FLIGHT: 'bg-[#EF592A]/15 text-[#EF592A]',
  PAYMENT_INITIATED: 'bg-[#EF592A]/15 text-[#EF592A]',
  PAYMENT_AUTHORIZED: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  RETRYING: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  PAYMENT_FAILED: 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300',
  DLQ_ROUTED: 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300',
  QUEUED_LAG: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  DEDUPLICATED: 'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300',
};

export default function EventStreamInspector({
  events = [],
  streamPaused,
  onToggleStreamPause,
  onClearLogs,
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [partitionFilter, setPartitionFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedEvent, setSelectedEvent] = useState(null);

  const availablePartitions = useMemo(() => {
    const set = new Set(events.map((e) => e.partition).filter((p) => p !== undefined && p !== null));
    return Array.from(set).sort((a, b) => a - b);
  }, [events]);

  const availableStatuses = useMemo(() => {
    const set = new Set(events.map((e) => e.status).filter(Boolean));
    return Array.from(set).sort();
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return events.filter((evt) => {
      if (partitionFilter !== 'ALL' && String(evt.partition) !== partitionFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && evt.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const hay = `${evt.eventId} ${evt.topic || ''} ${evt.key || ''} ${evt.payload || ''} ${evt.status || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [events, searchTerm, partitionFilter, statusFilter]);

  const handleExportJson = () => {
    if (typeof window === 'undefined' || filteredEvents.length === 0) return;
    const blob = new Blob([JSON.stringify(filteredEvents, null, 2)], {
      type: 'application/json',
    });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `algomania-kafka-sim-logs-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
  };

  return (
    <section
      aria-label="Live Event Stream and Debug Console"
      className="rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] shadow-2xs overflow-hidden"
    >
      {/* Header Bar */}
      <div className="px-4 sm:px-6 py-4 bg-[#FAF8F3] dark:bg-[#1E1D1A] border-b border-[#DED9CE] dark:border-[#383630] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
            Live Event Stream &amp; Debug Console
          </div>
          <h3 className="text-base sm:text-lg font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
            Simulated Cluster Event Inspector ({filteredEvents.length})
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleStreamPause}
            className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-mono font-bold border transition-colors ${
              streamPaused
                ? 'bg-[#EF592A] border-[#EF592A] text-[#FFFDF8]'
                : 'bg-[#FFFDF8] dark:bg-[#24231F] border-[#DED9CE] dark:border-[#383630] text-[#24231F] dark:text-[#FFFDF8]'
            }`}
          >
            {streamPaused ? 'Resume Stream ▶' : 'Pause Stream ❚❚'}
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            disabled={filteredEvents.length === 0}
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#28533D] hover:bg-[#1f4230] disabled:opacity-45 text-[#FFFDF8] text-xs font-mono font-bold transition-colors"
          >
            Export JSON
          </button>

          <button
            type="button"
            onClick={onClearLogs}
            disabled={events.length === 0}
            className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] hover:border-[#EF592A] disabled:opacity-45 text-xs font-mono font-bold text-[#69665F] dark:text-[#A09D95]"
          >
            Clear Logs
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="px-4 sm:px-6 py-3 border-b border-[#DED9CE] dark:border-[#383630] grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <input
          type="search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search Event ID, key, topic..."
          aria-label="Search simulated events"
          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] text-xs font-mono text-[#24231F] dark:text-[#FFFDF8] outline-none focus:border-[#28533D]"
        />

        <select
          value={partitionFilter}
          onChange={(e) => setPartitionFilter(e.target.value)}
          aria-label="Filter by partition"
          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] text-xs font-mono text-[#24231F] dark:text-[#FFFDF8] outline-none focus:border-[#28533D]"
        >
          <option value="ALL">All Partitions</option>
          {availablePartitions.map((p) => (
            <option key={p} value={String(p)}>
              Partition P{p}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] text-xs font-mono text-[#24231F] dark:text-[#FFFDF8] outline-none focus:border-[#28533D]"
        >
          <option value="ALL">All Statuses</option>
          {availableStatuses.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Responsive Event Table */}
      <div className="overflow-x-auto max-h-[340px]">
        <table className="w-full text-left border-collapse font-mono text-xs">
          <thead className="sticky top-0 bg-[#FAF8F3] dark:bg-[#1E1D1A] text-[10px] uppercase tracking-wider text-[#69665F] dark:text-[#8E8B83] border-b border-[#DED9CE] dark:border-[#383630]">
            <tr>
              <th className="py-2.5 px-3 sm:px-4">Event ID</th>
              <th className="py-2.5 px-3">Topic</th>
              <th className="py-2.5 px-3">Partition</th>
              <th className="py-2.5 px-3">Offset</th>
              <th className="py-2.5 px-3">Key</th>
              <th className="py-2.5 px-3 sm:px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DED9CE]/60 dark:divide-[#383630]/60">
            {filteredEvents.length > 0 ? (
              filteredEvents.map((evt) => (
                <tr
                  key={`${evt.eventId}-${evt.offset}-${evt.status}`}
                  onClick={() => setSelectedEvent(evt)}
                  className="cursor-pointer hover:bg-[#FAF8F3] dark:hover:bg-[#2A2823] transition-colors"
                >
                  <td className="py-2.5 px-3 sm:px-4 font-bold text-[#24231F] dark:text-[#FFFDF8] whitespace-nowrap">
                    {evt.eventId}
                  </td>
                  <td className="py-2.5 px-3 text-[#69665F] dark:text-[#A09D95] whitespace-nowrap">
                    {evt.topic || 'orders'}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span className="px-2 py-0.5 rounded bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#88C49F] font-bold">
                      P{evt.partition}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-[#24231F] dark:text-[#EAE7DF] whitespace-nowrap">
                    #{evt.offset}
                  </td>
                  <td className="py-2.5 px-3 text-[#69665F] dark:text-[#A09D95] whitespace-nowrap">
                    {evt.key || <span className="italic opacity-60">null</span>}
                  </td>
                  <td className="py-2.5 px-3 sm:px-4 whitespace-nowrap">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        STATUS_BADGE[evt.status] || 'bg-[#ECEAE4] text-[#24231F]'
                      }`}
                    >
                      {evt.status}
                    </span>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="py-10 text-center text-xs text-[#69665F] dark:text-[#8E8B83]">
                  No simulated events logged yet. Trigger or step a simulation above to inspect live traffic.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Detailed Lifecycle Inspector Modal */}
      {selectedEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Event lifecycle inspector"
          className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-[#1C1B18]/75 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelectedEvent(null);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] shadow-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[#DED9CE] dark:border-[#383630] pb-3">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
                  Event Lifecycle Details
                </span>
                <h4 className="text-lg font-mono font-bold text-[#24231F] dark:text-[#FFFDF8]">
                  {selectedEvent.eventId}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label="Close event inspector"
                className="w-9 h-9 rounded-lg border border-[#DED9CE] dark:border-[#383630] flex items-center justify-center text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] font-mono text-xs">
              <div>Topic: <strong>{selectedEvent.topic || 'orders'}</strong></div>
              <div>Partition: <strong>P{selectedEvent.partition}</strong></div>
              <div>Offset: <strong>#{selectedEvent.offset}</strong></div>
              <div>Key: <strong>{selectedEvent.key || 'null'}</strong></div>
              <div className="col-span-2">
                Payload: <span className="text-[#28533D] dark:text-[#88C49F]">{selectedEvent.payload || selectedEvent.status}</span>
              </div>
            </div>

            {Array.isArray(selectedEvent.lifecycle) && selectedEvent.lifecycle.length > 0 && (
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                <div className="text-[10px] font-mono font-bold uppercase text-[#69665F] dark:text-[#8E8B83]">
                  Execution Steps
                </div>
                {selectedEvent.lifecycle.map((step, i) => (
                  <div
                    key={`${step.stage}-${i}`}
                    className="flex items-start gap-2.5 text-xs p-2 rounded-lg bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE]/70 dark:border-[#383630]"
                  >
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#88C49F] font-bold">
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-mono font-bold text-[11px] text-[#24231F] dark:text-[#FFFDF8]">
                        {step.stage}
                      </div>
                      <div className="text-[11px] text-[#69665F] dark:text-[#A09D95]">
                        {step.label}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
