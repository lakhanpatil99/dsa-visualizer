import React from 'react';

/**
 * Interactive Visual Pipeline Component:
 * PRODUCER -> MESSAGE BROKER -> QUEUE / TOPIC -> CONSUMER
 * Reflects active stage, queue depth, and live action feedback clearly.
 */
export default function CoreBrokerFlowVisualizer({
  producerLabel = 'Producer',
  producerCount = 1,
  brokerLabel = 'Message Broker',
  queueLabel = 'Queue / Topic',
  queueCount = 0,
  consumerLabel = 'Consumer',
  consumerCount = 1,
  activeStage = 'IDLE',
  explanation = '',
}) {
  const stageHighlights = {
    ENQUEUED: ['producer', 'broker', 'queue'],
    DELIVERED_TO_CONSUMER: ['queue', 'consumer'],
    PROCESSED_OK: ['consumer'],
    PROCESSED_FAILED: ['consumer'],
    QUEUE_FULL: ['producer', 'broker'],
    QUEUE_EMPTY: ['queue'],
    CONSUMER_PAUSED: ['queue'],
    PRODUCER_PAUSED: ['producer'],
  };

  const activeSet = new Set(stageHighlights[activeStage] || []);

  const nodes = [
    {
      key: 'producer',
      title: producerLabel,
      metric: `${producerCount} Active`,
      accent: 'from-[#EF592A]/15 to-[#EF592A]/5 border-[#EF592A]/40',
    },
    {
      key: 'broker',
      title: brokerLabel,
      metric: 'Routing & Buffer',
      accent: 'from-[#28533D]/15 to-[#28533D]/5 border-[#28533D]/40',
    },
    {
      key: 'queue',
      title: queueLabel,
      metric: `${Math.max(0, queueCount)} Pending`,
      accent: 'from-amber-500/15 to-amber-500/5 border-amber-500/40',
    },
    {
      key: 'consumer',
      title: consumerLabel,
      metric: `${consumerCount} Worker${consumerCount === 1 ? '' : 's'}`,
      accent: 'from-[#28533D]/15 to-[#28533D]/5 border-[#28533D]/40',
    },
  ];

  return (
    <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#28533D] dark:text-[#84E1B0]">
          Live Message Pipeline Architecture
        </span>
        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#F8F5ED] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#34322B] font-mono text-[#524F48] dark:text-[#CCC7BC]">
          STAGE: {activeStage}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-7 gap-2 items-center">
        {nodes.map((node, index) => {
          const isLit = activeSet.has(node.key);
          return (
            <React.Fragment key={node.key}>
              <div
                className={`sm:col-span-1 md:col-span-1 rounded-xl border bg-gradient-to-br px-3 py-2.5 transition-all duration-200 ${
                  node.accent
                } ${
                  isLit
                    ? 'ring-2 ring-[#EF592A] shadow-md scale-[1.02]'
                    : 'opacity-90'
                }`}
              >
                <div className="text-[11px] font-bold text-[#24231F] dark:text-[#EAE7DF] truncate">
                  {node.title}
                </div>
                <div className="text-[11px] text-[#6B675E] dark:text-[#B4AFA3] mt-0.5 truncate">
                  {node.metric}
                </div>
              </div>

              {index < nodes.length - 1 && (
                <div className="hidden sm:flex items-center justify-center text-[#EF592A] font-bold text-sm select-none">
                  <span className={isLit ? 'animate-pulse' : 'opacity-60'}>──▶</span>
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {explanation && (
        <div
          role="status"
          aria-live="polite"
          className="mt-3 rounded-xl border border-[#28533D]/20 bg-[#28533D]/6 dark:bg-[#28533D]/20 px-3.5 py-2.5 text-xs text-[#24231F] dark:text-[#EAE7DF] flex items-start gap-2"
        >
          <span className="inline-block w-2 h-2 rounded-full bg-[#EF592A] mt-1 shrink-0" />
          <div>
            <span className="font-semibold text-[#28533D] dark:text-[#84E1B0] mr-1.5">
              What just happened:
            </span>
            <span>{explanation}</span>
          </div>
        </div>
      )}
    </div>
  );
}
