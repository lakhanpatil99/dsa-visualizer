import React, { useState, useEffect } from 'react';
import {
  createRabbitMqState,
  addRabbitExchange,
  addRabbitQueue,
  addRabbitBinding,
  publishRabbitMessage,
  consumeRabbitQueueMessage,
} from '../../../../lib/messaging/brokerSimulationEngine';

/**
 * Lab 6: RabbitMQ Exchanges & Routing
 * PRODUCER -> EXCHANGE (Direct / Fanout / Topic / Headers) -> BINDINGS -> QUEUES -> CONSUMERS
 */
export default function RabbitMqExchangesLab({ resetSignal = 0, onInteract }) {
  const [rmq, setRmq] = useState(() => createRabbitMqState());
  const [selectedExchange, setSelectedExchange] = useState('topic_logs');
  const [routingKey, setRoutingKey] = useState('order.india.paid');
  const [headerRegion, setHeaderRegion] = useState('in');
  const [headerTier, setHeaderTier] = useState('vip');
  const [payloadText, setPayloadText] = useState('{"orderId":"rmq-701"}');

  // Topology creator states
  const [newExchangeName, setNewExchangeName] = useState('');
  const [newExchangeType, setNewExchangeType] = useState('topic');
  const [newQueueName, setNewQueueName] = useState('');
  const [bindQueue, setBindQueue] = useState('email_queue');
  const [bindKey, setBindKey] = useState('order.created');
  const [bindMatchType, setBindMatchType] = useState('all');

  useEffect(() => {
    setRmq(createRabbitMqState());
    setSelectedExchange('topic_logs');
    setRoutingKey('order.india.paid');
  }, [resetSignal]);

  const activeExchange =
    rmq.exchanges.find((e) => e.name === selectedExchange) || rmq.exchanges[0];

  const exchangeBindings = rmq.bindings.filter((b) => b.exchange === activeExchange.name);

  const handlePublish = () => {
    setRmq((prev) =>
      publishRabbitMessage(prev, {
        exchangeName: activeExchange.name,
        routingKey,
        headers: { region: headerRegion, tier: headerTier },
        payload: payloadText,
      })
    );
    onInteract?.();
  };

  const handleCreateExchange = (e) => {
    e.preventDefault();
    if (!newExchangeName.trim()) return;
    const clean = newExchangeName.trim().toLowerCase().replace(/\s+/g, '_');
    setRmq((prev) => addRabbitExchange(prev, { name: clean, type: newExchangeType }));
    setSelectedExchange(clean);
    setNewExchangeName('');
    onInteract?.();
  };

  const handleCreateQueue = (e) => {
    e.preventDefault();
    if (!newQueueName.trim()) return;
    const clean = newQueueName.trim().toLowerCase().replace(/\s+/g, '_');
    setRmq((prev) => addRabbitQueue(prev, { name: clean }));
    setBindQueue(clean);
    setNewQueueName('');
    onInteract?.();
  };

  const handleCreateBinding = (e) => {
    e.preventDefault();
    setRmq((prev) =>
      addRabbitBinding(prev, {
        exchange: activeExchange.name,
        queue: bindQueue,
        routingKey: activeExchange.type === 'fanout' ? '(ignored)' : bindKey,
        matchType: bindMatchType,
        headers:
          activeExchange.type === 'headers'
            ? { region: headerRegion, tier: headerTier }
            : {},
      })
    );
    onInteract?.();
  };

  return (
    <div className="space-y-5">
      {/* Architecture Pill & Live Routing Status */}
      <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-mono font-semibold text-[#C84319] dark:text-[#FFA284]">
            PRODUCER → EXCHANGE ({activeExchange.name} · {activeExchange.type.toUpperCase()}) → BINDINGS ({exchangeBindings.length}) → QUEUES → CONSUMERS
          </div>
          <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#28533D]/10 text-[#28533D] dark:text-[#84E1B0] font-semibold">
            Smart Broker Routing (Unlike Kafka!)
          </span>
        </div>

        <div className="rounded-xl border border-[#EF592A]/25 bg-[#EF592A]/8 px-3.5 py-2.5 text-xs">
          <strong className="text-[#C84319] dark:text-[#FFA284] mr-1.5">Routing Outcome:</strong>
          <span>{rmq.lastExplanation}</span>
        </div>
      </div>

      {/* Exchange Selector & Message Publisher */}
      <div className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          {rmq.exchanges.map((ex) => {
            const selected = ex.name === activeExchange.name;
            return (
              <button
                key={ex.name}
                type="button"
                onClick={() => {
                  setSelectedExchange(ex.name);
                  if (ex.type === 'direct') setRoutingKey('order.paid');
                  if (ex.type === 'topic') setRoutingKey('order.india.paid');
                }}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${
                  selected
                    ? 'border-[#EF592A] bg-[#EF592A] text-white shadow-sm'
                    : 'border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18]'
                }`}
              >
                <span className="uppercase text-[10px] opacity-80 mr-1.5">[{ex.type}]</span>
                {ex.name}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          {activeExchange.type === 'headers' ? (
            <>
              <label className="text-xs space-y-1">
                <span className="font-semibold block">Header: region</span>
                <input
                  type="text"
                  value={headerRegion}
                  onChange={(e) => setHeaderRegion(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] font-mono"
                />
              </label>
              <label className="text-xs space-y-1">
                <span className="font-semibold block">Header: tier</span>
                <input
                  type="text"
                  value={headerTier}
                  onChange={(e) => setHeaderTier(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] font-mono"
                />
              </label>
            </>
          ) : (
            <label className="text-xs space-y-1 sm:col-span-2">
              <span className="font-semibold block">
                Routing Key{' '}
                {activeExchange.type === 'topic'
                  ? '(Test wildcards like order.india.paid or order.created)'
                  : activeExchange.type === 'fanout'
                  ? '(Ignored by Fanout broadcast)'
                  : '(Exact match e.g. order.paid or order.created)'}
              </span>
              <input
                type="text"
                disabled={activeExchange.type === 'fanout'}
                value={activeExchange.type === 'fanout' ? '(ignored in fanout)' : routingKey}
                onChange={(e) => setRoutingKey(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] font-mono disabled:opacity-50"
              />
            </label>
          )}

          <label className="text-xs space-y-1">
            <span className="font-semibold block">Payload</span>
            <input
              type="text"
              value={payloadText}
              onChange={(e) => setPayloadText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] font-mono"
            />
          </label>

          <button
            type="button"
            onClick={handlePublish}
            className="px-4 py-2 rounded-xl bg-[#EF592A] hover:bg-[#D94A1E] text-white text-xs font-semibold h-[38px]"
          >
            Publish to Exchange
          </button>
        </div>

        {/* Binding Match Explanation Badges */}
        <div className="space-y-2 pt-2 border-t border-[#DED9CE]/70 dark:border-[#34322B]">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#28533D] dark:text-[#84E1B0]">
            Active Bindings on &quot;{activeExchange.name}&quot;
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {exchangeBindings.map((b) => {
              const evalItem = rmq.lastRoutingResult?.evaluations?.find(
                (ev) => ev.binding.id === b.id
              );
              return (
                <div
                  key={b.id}
                  className={`rounded-xl border px-3 py-2 text-xs ${
                    evalItem?.matched
                      ? 'border-[#28533D] bg-[#28533D]/12'
                      : evalItem
                      ? 'border-[#DED9CE] dark:border-[#34322B] opacity-70 bg-[#F8F5ED] dark:bg-[#1C1B18]'
                      : 'border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18]'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono font-semibold">
                    <span>
                      Rule: {b.routingKey || `headers(${b.matchType})`}
                    </span>
                    <span className="text-[#EF592A]">→ {b.queue}</span>
                  </div>
                  {evalItem && (
                    <div className="text-[11px] mt-1">
                      <span
                        className={`font-bold mr-1.5 ${
                          evalItem.matched ? 'text-[#28533D] dark:text-[#84E1B0]' : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {evalItem.matched ? 'MATCHED:' : 'SKIPPED:'}
                      </span>
                      {evalItem.reason}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Queues & Consumers Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {rmq.queues.map((q) => (
          <div
            key={q.name}
            className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-3.5 flex flex-col justify-between gap-2.5"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold font-mono">{q.name}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EF592A]/15 text-[#C84319] dark:text-[#FFA284] font-bold">
                  {q.messages.length} queued
                </span>
              </div>
              <div className="text-[10px] text-[#6B675E] dark:text-[#B4AFA3] mt-0.5">
                Delivered to consumer: {q.consumedCount}
              </div>

              <div className="mt-2.5 space-y-1 max-h-28 overflow-y-auto">
                {q.messages.length === 0 ? (
                  <div className="text-[11px] italic text-[#858075] py-2 border border-dashed border-[#DED9CE] dark:border-[#34322B] rounded-lg text-center">
                    Empty
                  </div>
                ) : (
                  q.messages.map((m) => (
                    <div
                      key={m.id}
                      className="text-[11px] font-mono px-2 py-1 rounded-lg bg-[#F8F5ED] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#34322B] truncate"
                    >
                      {m.id} · {m.routingKey}
                    </div>
                  ))
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setRmq((prev) => consumeRabbitQueueMessage(prev, q.name));
                onInteract?.();
              }}
              className="w-full py-1.5 rounded-xl bg-[#28533D] hover:bg-[#1F412F] text-white text-[11px] font-semibold"
            >
              Consumer Pop &amp; Ack
            </button>
          </div>
        ))}
      </div>

      {/* Create Custom Exchanges, Queues & Bindings */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <form
          onSubmit={handleCreateExchange}
          className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-3.5 space-y-2.5"
        >
          <div className="text-xs font-bold">1. Declare New Exchange</div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newExchangeName}
              onChange={(e) => setNewExchangeName(e.target.value)}
              placeholder="exchange_name"
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] text-xs"
            />
            <select
              value={newExchangeType}
              onChange={(e) => setNewExchangeType(e.target.value)}
              className="px-2 py-1.5 rounded-lg border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] text-xs"
            >
              <option value="direct">Direct</option>
              <option value="fanout">Fanout</option>
              <option value="topic">Topic</option>
              <option value="headers">Headers</option>
            </select>
          </div>
          <button
            type="submit"
            className="w-full py-1.5 rounded-lg border border-[#28533D] text-[#28533D] dark:text-[#84E1B0] text-xs font-semibold hover:bg-[#28533D]/10"
          >
            + Add Exchange
          </button>
        </form>

        <form
          onSubmit={handleCreateQueue}
          className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-3.5 space-y-2.5"
        >
          <div className="text-xs font-bold">2. Declare New Queue</div>
          <input
            type="text"
            value={newQueueName}
            onChange={(e) => setNewQueueName(e.target.value)}
            placeholder="e.g. billing_dlq"
            className="w-full px-2.5 py-1.5 rounded-lg border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] text-xs"
          />
          <button
            type="submit"
            className="w-full py-1.5 rounded-lg border border-[#28533D] text-[#28533D] dark:text-[#84E1B0] text-xs font-semibold hover:bg-[#28533D]/10"
          >
            + Add Queue
          </button>
        </form>

        <form
          onSubmit={handleCreateBinding}
          className="rounded-2xl border border-[#DED9CE] dark:border-[#34322B] bg-[#FFFDF8] dark:bg-[#23221E] p-3.5 space-y-2.5"
        >
          <div className="text-xs font-bold">
            3. Bind &quot;{activeExchange.name}&quot; → Queue
          </div>
          <div className="flex gap-2">
            <select
              value={bindQueue}
              onChange={(e) => setBindQueue(e.target.value)}
              className="flex-1 min-w-0 px-2 py-1.5 rounded-lg border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] text-xs"
            >
              {rmq.queues.map((q) => (
                <option key={q.name} value={q.name}>
                  {q.name}
                </option>
              ))}
            </select>
            {activeExchange.type === 'headers' ? (
              <select
                value={bindMatchType}
                onChange={(e) => setBindMatchType(e.target.value)}
                className="px-2 py-1.5 rounded-lg border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] text-xs"
              >
                <option value="all">x-match: all</option>
                <option value="any">x-match: any</option>
              </select>
            ) : (
              <input
                type="text"
                disabled={activeExchange.type === 'fanout'}
                value={bindKey}
                onChange={(e) => setBindKey(e.target.value)}
                placeholder="routing key"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#DED9CE] dark:border-[#34322B] bg-[#F8F5ED] dark:bg-[#1C1B18] text-xs font-mono"
              />
            )}
          </div>
          <button
            type="submit"
            className="w-full py-1.5 rounded-lg bg-[#EF592A] text-white text-xs font-semibold hover:bg-[#D94A1E]"
          >
            + Create Binding
          </button>
        </form>
      </div>
    </div>
  );
}
