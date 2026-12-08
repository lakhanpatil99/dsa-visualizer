/**
 * AlgoMania Message Broker & Queue Visualizer — Deterministic Simulation Engine.
 *
 * Pure ES module (zero React/DOM imports) covering:
 *  - Lab 1 & 2: FIFO Queue + Multi-Producer / Competing Consumer Simulation
 *  - Lab 3, 4, 5, 10: Kafka Brokers, Custom Topics/Partitions, Non-Destructive Offsets,
 *    Consumer Group Rebalancing, Replication & ISR Failover (reusing core Kafka helpers)
 *  - Lab 6: RabbitMQ Exchanges (Direct, Fanout, Topic with * / #, Headers with all / any) & Bindings
 *  - Lab 7: Delivery Acknowledgements (PENDING -> DELIVERED -> PROCESSING -> ACK | NACK / Crash)
 *  - Lab 8: Bounded Retries & Dead Letter Queue (DLQ) + Idempotent Replay
 *  - Lab 9: Single-Queue Parallel Race vs Keyed Partition Strict Ordering
 *  - Lab 11 & 12: Deterministic Throughput Model & Backpressure / Consumer Lag Time-Series
 *
 * NOTE: Strictly simulated frontend engine; never connects to live external clusters.
 */

import {
  deterministicHash,
  routePartition,
  rebalanceConsumerGroup,
  evaluateBrokerCluster,
} from '../kafka/kafkaSimulationEngine.js';

export { deterministicHash, routePartition, rebalanceConsumerGroup, evaluateBrokerCluster };

const SAMPLE_EVENTS = [
  { event: 'OrderCreated', payload: '{"orderId":"ord-401","amount":1499}' },
  { event: 'PaymentCaptured', payload: '{"txnId":"pay-882","status":"ok"}' },
  { event: 'InvoiceGenerated', payload: '{"invoice":"inv-309","format":"pdf"}' },
  { event: 'EmailDispatched', payload: '{"template":"welcome","priority":"high"}' },
  { event: 'InventoryReserved', payload: '{"sku":"BOOK-DS","qty":2}' },
  { event: 'ShipmentBooked', payload: '{"courier":"bluedart","awb":"BD910"}' },
];

function nextSample(seq) {
  return SAMPLE_EVENTS[Math.abs(seq - 1) % SAMPLE_EVENTS.length];
}

function nowClock() {
  return new Date().toISOString().split('T')[1].slice(0, 8);
}

// ============================================================================
// LAB 1 & LAB 2: FIFO MESSAGE QUEUE & MULTI-PRODUCER / COMPETING CONSUMER SIM
// ============================================================================

export function createQueueSimState({
  queueName = 'orders_queue',
  producerCount = 1,
  consumerCount = 1,
  producerSpeed = 1,
  consumerSpeed = 1,
  maxCapacity = 50,
} = {}) {
  const pCount = Math.max(1, Math.min(4, Number(producerCount) || 1));
  const cCount = Math.max(1, Math.min(5, Number(consumerCount) || 1));

  const producers = Array.from({ length: pCount }, (_, idx) => ({
    id: `P-${idx + 1}`,
    name: `Producer ${idx + 1}`,
    paused: false,
    sentCount: 0,
  }));

  const consumers = Array.from({ length: cCount }, (_, idx) => ({
    id: `C-${idx + 1}`,
    name: `Consumer ${idx + 1}`,
    paused: false,
    processedCount: 0,
    failedCount: 0,
    activeMessageId: null,
  }));

  return {
    queueName,
    maxCapacity: Math.max(5, Number(maxCapacity) || 50),
    producerSpeed: Math.max(1, Math.min(4, Number(producerSpeed) || 1)),
    consumerSpeed: Math.max(1, Math.min(4, Number(consumerSpeed) || 1)),
    sequence: 0,
    producers,
    consumers,
    pendingQueue: [],
    processingList: [],
    completedList: [],
    failedList: [],
    metrics: {
      produced: 0,
      consumed: 0,
      pending: 0,
      processing: 0,
      succeeded: 0,
      failed: 0,
      rejectedFull: 0,
    },
    lastStage: 'IDLE',
    lastExplanation:
      'Queue initialized cleanly. Click Send Message to enqueue your first FIFO event.',
    history: [],
  };
}

function syncQueueMetrics(state) {
  const pending = Math.max(0, state.pendingQueue.length);
  const processing = Math.max(0, state.processingList.length);
  const succeeded = Math.max(0, state.completedList.length);
  const failed = Math.max(0, state.failedList.length);
  return {
    ...state,
    metrics: {
      ...state.metrics,
      pending,
      processing,
      succeeded,
      failed,
      consumed: Math.max(state.metrics.consumed, succeeded + failed),
    },
  };
}

export function produceQueueMessage(state, { producerId, payload, simulateFailure = false } = {}) {
  const activeProducers = state.producers.filter((p) => !p.paused);
  const targetProducer =
    state.producers.find((p) => p.id === producerId) || activeProducers[0] || null;

  if (!targetProducer || targetProducer.paused) {
    return {
      ...state,
      lastStage: 'PRODUCER_PAUSED',
      lastExplanation:
        'All selected producers are paused. Resume at least one producer to emit messages.',
    };
  }

  if (state.pendingQueue.length >= state.maxCapacity) {
    return {
      ...state,
      metrics: { ...state.metrics, rejectedFull: state.metrics.rejectedFull + 1 },
      lastStage: 'QUEUE_FULL',
      lastExplanation: `Backpressure triggered: ${state.queueName} reached capacity (${state.maxCapacity}). Consumer must drain messages first.`,
    };
  }

  const nextSeq = state.sequence + 1;
  const sample = nextSample(nextSeq);
  const msg = {
    id: `msg-${nextSeq}`,
    seq: nextSeq,
    producerId: targetProducer.id,
    eventType: sample.event,
    payload: (payload && String(payload).trim()) || sample.payload,
    willFail: Boolean(simulateFailure),
    status: 'PENDING',
    createdAt: nowClock(),
  };

  const producers = state.producers.map((p) =>
    p.id === targetProducer.id ? { ...p, sentCount: p.sentCount + 1 } : p
  );

  const nextState = syncQueueMetrics({
    ...state,
    sequence: nextSeq,
    producers,
    pendingQueue: [...state.pendingQueue, msg],
    metrics: { ...state.metrics, produced: state.metrics.produced + 1 },
    lastStage: 'ENQUEUED',
    lastExplanation: `${targetProducer.name} pushed ${msg.id} (${msg.eventType}) onto tail of ${state.queueName}. Queue depth is now ${state.pendingQueue.length + 1}.`,
    history: [
      { id: msg.id, text: `${targetProducer.id} → ${state.queueName} (${msg.eventType})`, time: msg.createdAt },
      ...state.history,
    ].slice(0, 20),
  });

  return nextState;
}

export function consumeNextMessage(state, { consumerId } = {}) {
  // First settle any already processing messages by this consumer (or all idle transitions)
  const idleConsumers = state.consumers.filter((c) => !c.paused && !c.activeMessageId);
  const requested = consumerId
    ? state.consumers.find((c) => c.id === consumerId)
    : idleConsumers[0];

  if (!requested) {
    return {
      ...state,
      lastStage: 'NO_IDLE_CONSUMER',
      lastExplanation:
        'No active idle consumer available (all are paused or currently busy processing).',
    };
  }

  if (requested.paused) {
    return {
      ...state,
      lastStage: 'CONSUMER_PAUSED',
      lastExplanation: `${requested.name} is paused. Pending messages remain safely buffered in ${state.queueName}.`,
    };
  }

  if (requested.activeMessageId) {
    // Complete current active message first
    return completeConsumerWork(state, requested.id);
  }

  // Strictly prevent consuming a nonexistent message!
  if (state.pendingQueue.length === 0) {
    return {
      ...state,
      lastStage: 'QUEUE_EMPTY',
      lastExplanation: `Queue "${state.queueName}" is empty (0 pending). ${requested.name} waits cleanly without consuming nonexistent messages.`,
    };
  }

  const [head, ...restQueue] = state.pendingQueue;
  const inFlightMsg = {
    ...head,
    status: 'PROCESSING',
    consumerId: requested.id,
  };

  const consumers = state.consumers.map((c) =>
    c.id === requested.id ? { ...c, activeMessageId: head.id } : c
  );

  return syncQueueMetrics({
    ...state,
    pendingQueue: restQueue,
    processingList: [...state.processingList, inFlightMsg],
    consumers,
    lastStage: 'DELIVERED_TO_CONSUMER',
    lastExplanation: `${requested.name} dequeued head message ${head.id} (${head.eventType}) from ${state.queueName} and began processing.`,
    history: [
      { id: `${head.id}-proc`, text: `${state.queueName} → ${requested.id} processing ${head.id}`, time: nowClock() },
      ...state.history,
    ].slice(0, 20),
  });
}

export function completeConsumerWork(state, consumerId) {
  const targetConsumer = state.consumers.find((c) => c.id === consumerId);
  if (!targetConsumer || !targetConsumer.activeMessageId) {
    return state;
  }

  const activeMsg = state.processingList.find((m) => m.id === targetConsumer.activeMessageId);
  const remainingProcessing = state.processingList.filter(
    (m) => m.id !== targetConsumer.activeMessageId
  );

  if (!activeMsg) {
    const cleanConsumers = state.consumers.map((c) =>
      c.id === consumerId ? { ...c, activeMessageId: null } : c
    );
    return syncQueueMetrics({ ...state, processingList: remainingProcessing, consumers: cleanConsumers });
  }

  const failed = Boolean(activeMsg.willFail);
  const finishedMsg = {
    ...activeMsg,
    status: failed ? 'FAILED' : 'SUCCEEDED',
    completedAt: nowClock(),
  };

  const consumers = state.consumers.map((c) =>
    c.id === consumerId
      ? {
          ...c,
          activeMessageId: null,
          processedCount: c.processedCount + (failed ? 0 : 1),
          failedCount: c.failedCount + (failed ? 1 : 0),
        }
      : c
  );

  return syncQueueMetrics({
    ...state,
    processingList: remainingProcessing,
    completedList: failed ? state.completedList : [finishedMsg, ...state.completedList].slice(0, 40),
    failedList: failed ? [finishedMsg, ...state.failedList].slice(0, 40) : state.failedList,
    consumers,
    lastStage: failed ? 'PROCESSED_FAILED' : 'PROCESSED_OK',
    lastExplanation: failed
      ? `${targetConsumer.name} failed processing ${activeMsg.id} (moved to Failed).`
      : `${targetConsumer.name} finished & acknowledged ${activeMsg.id} cleanly.`,
    history: [
      {
        id: `${activeMsg.id}-done`,
        text: `${targetConsumer.id} ${failed ? 'failed' : 'completed'} ${activeMsg.id}`,
        time: nowClock(),
      },
      ...state.history,
    ].slice(0, 20),
  });
}

export function stepQueueSimulation(state, { autoProduce = false, autoConsume = true } = {}) {
  let next = { ...state };

  // Complete any in-flight messages currently held by active consumers
  for (const c of next.consumers) {
    if (!c.paused && c.activeMessageId) {
      next = completeConsumerWork(next, c.id);
    }
  }

  // Auto-produce based on active producer count & producerSpeed
  if (autoProduce) {
    const activeProducers = next.producers.filter((p) => !p.paused);
    const emitBudget = Math.min(3, Math.max(1, activeProducers.length));
    for (let i = 0; i < emitBudget; i += 1) {
      const p = activeProducers[i % Math.max(1, activeProducers.length)];
      if (p) {
        next = produceQueueMessage(next, { producerId: p.id });
      }
    }
  }

  // Dispatch up to each idle unpaused consumer (never consumes from empty queue)
  if (autoConsume) {
    const freeConsumers = next.consumers.filter((c) => !c.paused && !c.activeMessageId);
    for (const c of freeConsumers) {
      if (next.pendingQueue.length === 0) break;
      next = consumeNextMessage(next, { consumerId: c.id });
    }
  }

  return syncQueueMetrics(next);
}

export function addQueueProducer(state) {
  if (state.producers.length >= 4) return state;
  const idx = state.producers.length + 1;
  return {
    ...state,
    producers: [
      ...state.producers,
      { id: `P-${idx}`, name: `Producer ${idx}`, paused: false, sentCount: 0 },
    ],
    lastExplanation: `Added Producer ${idx} to emit concurrent traffic.`,
  };
}

export function addQueueConsumer(state) {
  if (state.consumers.length >= 5) return state;
  const idx = state.consumers.length + 1;
  return {
    ...state,
    consumers: [
      ...state.consumers,
      {
        id: `C-${idx}`,
        name: `Consumer ${idx}`,
        paused: false,
        processedCount: 0,
        failedCount: 0,
        activeMessageId: null,
      },
    ],
    lastExplanation: `Scaled out Consumer ${idx} in competing-consumer pool.`,
  };
}

export function toggleQueueProducer(state, producerId) {
  return {
    ...state,
    producers: state.producers.map((p) =>
      p.id === producerId ? { ...p, paused: !p.paused } : p
    ),
    lastExplanation: `Toggled pause state for ${producerId}.`,
  };
}

export function toggleQueueConsumer(state, consumerId) {
  return {
    ...state,
    consumers: state.consumers.map((c) =>
      c.id === consumerId ? { ...c, paused: !c.paused } : c
    ),
    lastExplanation: `Toggled active state for ${consumerId}.`,
  };
}

// ============================================================================
// LAB 3, 4 & 5: KAFKA BROKERS, TOPICS, NON-DESTRUCTIVE OFFSETS & GROUPS
// ============================================================================

export function createKafkaLabState({
  topicName = 'orders',
  partitionCount = 3,
  replicationFactor = 3,
  brokerCount = 3,
  consumerCount = 3,
} = {}) {
  const bCount = Math.max(1, Math.min(3, Number(brokerCount) || 3));
  const pCount = Math.max(1, Math.min(6, Number(partitionCount) || 3));
  const rf = Math.max(1, Math.min(bCount, Number(replicationFactor) || 1));

  const brokers = Array.from({ length: bCount }, (_, i) => ({
    id: i + 1,
    name: `Broker ${i + 1}`,
    alive: true,
  }));

  const partitions = Array.from({ length: pCount }, (_, p) => {
    const leaderBroker = (p % bCount) + 1;
    const replicas = Array.from({ length: rf }, (__, rIdx) => ((p + rIdx) % bCount) + 1);
    return {
      partition: p,
      leaderBroker,
      replicas,
      isr: [...replicas],
      messages: [], // non-destructive append-only log
      groupCommittedOffset: -1,
    };
  });

  const cCount = Math.max(1, Math.min(6, Number(consumerCount) || 3));
  const rawConsumers = Array.from({ length: cCount }, (_, idx) => ({
    id: `CG-A-${idx + 1}`,
    name: `Consumer ${idx + 1}`,
    status: 'ACTIVE',
    processedCount: 0,
  }));

  return {
    topicName: String(topicName || 'orders').trim() || 'orders',
    brokerCount: bCount,
    partitionCount: pCount,
    replicationFactor: rf,
    sequence: 0,
    roundRobinCursor: 0,
    brokers,
    partitions,
    consumers: rebalanceConsumerGroup(pCount, rawConsumers),
    lastExplanation: `Topic "${topicName || 'orders'}" created with ${pCount} partitions and Replication Factor ${rf} across ${bCount} brokers.`,
  };
}

export function produceKafkaLabRecord(
  state,
  { key = '', payload = '', strategy = 'key_hash' } = {}
) {
  const cleanKey = String(key ?? '').trim();
  const effectiveKey = strategy === 'round_robin' ? null : cleanKey || null;
  const routing = routePartition({
    key: effectiveKey,
    partitionCount: state.partitionCount,
    roundRobinCounter: state.roundRobinCursor,
  });

  const nextSeq = state.sequence + 1;
  const targetPartition = routing.partition;
  const pObj = state.partitions[targetPartition];
  const offset = pObj.messages.length;

  const record = {
    id: `rec-${nextSeq}`,
    seq: nextSeq,
    topic: state.topicName,
    key: cleanKey || 'null (round-robin)',
    payload: String(payload || '').trim() || nextSample(nextSeq).payload,
    partition: targetPartition,
    offset,
    leaderBroker: pObj.leaderBroker,
    replicas: pObj.replicas,
    strategy: routing.strategy,
    timestamp: nowClock(),
  };

  const partitions = state.partitions.map((p) =>
    p.partition === targetPartition ? { ...p, messages: [...p.messages, record] } : p
  );

  return {
    ...state,
    sequence: nextSeq,
    roundRobinCursor:
      routing.strategy === 'round_robin' ? state.roundRobinCursor + 1 : state.roundRobinCursor,
    partitions,
    lastExplanation:
      routing.strategy === 'key_hash'
        ? `Key "${cleanKey}" hashed deterministically to Partition ${targetPartition} (Offset ${offset}) on Leader Broker ${pObj.leaderBroker}.`
        : `Round-robin placed keyless record at Partition ${targetPartition} (Offset ${offset}) on Leader Broker ${pObj.leaderBroker}.`,
  };
}

/**
 * Advances consumer polling for one consumer in Consumer Group A.
 * Notice: Kafka reads NON-DESTRUCTIVELY—partition messages remain stored in the log!
 */
export function pollKafkaConsumerGroup(state, consumerId) {
  const target = state.consumers.find((c) => c.id === consumerId);
  if (!target || target.status === 'PAUSED' || target.status === 'DOWN') {
    return {
      ...state,
      lastExplanation: `${consumerId || 'Consumer'} is paused/down and cannot poll assigned partitions.`,
    };
  }

  if (!target.assignedPartitions || target.assignedPartitions.length === 0) {
    return {
      ...state,
      lastExplanation: `${target.name} is an IDLE standby consumer (active consumers > ${state.partitionCount} partitions).`,
    };
  }

  let polledCount = 0;
  const partitions = state.partitions.map((p) => {
    if (!target.assignedPartitions.includes(p.partition)) return p;
    const nextOffset = p.groupCommittedOffset + 1;
    if (nextOffset < p.messages.length) {
      polledCount += 1;
      return { ...p, groupCommittedOffset: nextOffset };
    }
    return p;
  });

  const consumers = state.consumers.map((c) =>
    c.id === target.id ? { ...c, processedCount: c.processedCount + polledCount } : c
  );

  return {
    ...state,
    partitions,
    consumers,
    lastExplanation:
      polledCount > 0
        ? `${target.name} read ${polledCount} record(s) and committed offset(s). Records remain preserved in the append-only partition log.`
        : `${target.name} is completely caught up (Consumer Lag = 0 on owned partitions).`,
  };
}

export function rebalanceKafkaGroupMembers(state, nextConsumersRaw) {
  const engineConsumers = nextConsumersRaw.map((c) =>
    c.status === 'PAUSED' ? { ...c, status: 'DOWN', _wasPaused: true } : c
  );
  const rebalanced = rebalanceConsumerGroup(state.partitionCount, engineConsumers).map((c) =>
    c._wasPaused ? { ...c, status: 'PAUSED', _wasPaused: undefined } : c
  );
  const activeCount = rebalanced.filter((c) => c.status !== 'PAUSED' && c.status !== 'DOWN').length;
  const idleCount = rebalanced.filter(
    (c) => c.status !== 'PAUSED' && c.status !== 'DOWN' && c.assignedPartitions.length === 0
  ).length;

  return {
    ...state,
    consumers: rebalanced,
    lastExplanation:
      idleCount > 0
        ? `Rebalanced ${state.partitionCount} partitions across ${activeCount} consumers. ${idleCount} consumer(s) sit IDLE because consumers exceed partition count.`
        : `Rebalanced ${state.partitionCount} partitions exclusively across ${activeCount} active consumer(s).`,
  };
}

// ============================================================================
// LAB 6: RABBITMQ EXCHANGES, BINDINGS & QUEUE ROUTING ENGINE
// ============================================================================

/**
 * Implements authentic AMQP dot-separated topic pattern matching:
 *  '*' matches exactly one token
 *  '#' matches zero or more tokens
 */
export function matchRabbitTopicPattern(pattern, routingKey) {
  const pTokens = String(pattern || '').split('.').filter((t) => t.length > 0);
  const kTokens = String(routingKey || '').split('.').filter((t) => t.length > 0);

  // Dynamic programming match handles multiple '#' cleanly
  const m = pTokens.length;
  const n = kTokens.length;
  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(false));
  dp[0][0] = true;

  for (let i = 1; i <= m; i += 1) {
    if (pTokens[i - 1] === '#') {
      dp[i][0] = dp[i - 1][0];
    }
  }

  for (let i = 1; i <= m; i += 1) {
    const p = pTokens[i - 1];
    for (let j = 1; j <= n; j += 1) {
      if (p === '#') {
        dp[i][j] = dp[i - 1][j] || dp[i][j - 1] || dp[i - 1][j - 1];
      } else if (p === '*' || p === kTokens[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      }
    }
  }

  return dp[m][n];
}

export function matchRabbitHeaders(bindingHeaders = {}, messageHeaders = {}, matchType = 'all') {
  const entries = Object.entries(bindingHeaders || {}).filter(([k]) => !k.startsWith('x-'));
  if (entries.length === 0) return false;
  if (matchType === 'any') {
    return entries.some(([k, v]) => String(messageHeaders[k] ?? '') === String(v));
  }
  return entries.every(([k, v]) => String(messageHeaders[k] ?? '') === String(v));
}

export function createRabbitMqState() {
  return {
    sequence: 0,
    exchanges: [
      { name: 'direct_orders', type: 'direct' },
      { name: 'fanout_events', type: 'fanout' },
      { name: 'topic_logs', type: 'topic' },
      { name: 'headers_alerts', type: 'headers' },
    ],
    queues: [
      { name: 'payment_queue', messages: [], consumedCount: 0 },
      { name: 'email_queue', messages: [], consumedCount: 0 },
      { name: 'analytics_queue', messages: [], consumedCount: 0 },
      { name: 'priority_ops_queue', messages: [], consumedCount: 0 },
    ],
    bindings: [
      {
        id: 'b-1',
        exchange: 'direct_orders',
        queue: 'payment_queue',
        routingKey: 'order.paid',
        matchType: 'all',
        headers: {},
      },
      {
        id: 'b-2',
        exchange: 'direct_orders',
        queue: 'email_queue',
        routingKey: 'order.created',
        matchType: 'all',
        headers: {},
      },
      {
        id: 'b-3',
        exchange: 'fanout_events',
        queue: 'email_queue',
        routingKey: '(ignored)',
        matchType: 'all',
        headers: {},
      },
      {
        id: 'b-4',
        exchange: 'fanout_events',
        queue: 'analytics_queue',
        routingKey: '(ignored)',
        matchType: 'all',
        headers: {},
      },
      {
        id: 'b-5',
        exchange: 'topic_logs',
        queue: 'payment_queue',
        routingKey: 'order.*.paid',
        matchType: 'all',
        headers: {},
      },
      {
        id: 'b-6',
        exchange: 'topic_logs',
        queue: 'analytics_queue',
        routingKey: 'order.#',
        matchType: 'all',
        headers: {},
      },
      {
        id: 'b-7',
        exchange: 'headers_alerts',
        queue: 'priority_ops_queue',
        routingKey: '',
        matchType: 'all',
        headers: { region: 'in', tier: 'vip' },
      },
      {
        id: 'b-8',
        exchange: 'headers_alerts',
        queue: 'analytics_queue',
        routingKey: '',
        matchType: 'any',
        headers: { region: 'in', tier: 'standard' },
      },
    ],
    lastRoutingResult: null,
    lastExplanation:
      'RabbitMQ Broker ready. Publish a message to an Exchange and inspect how Bindings evaluate delivery to Queues.',
  };
}

export function addRabbitExchange(state, { name, type = 'direct' }) {
  const clean = String(name || '').trim().toLowerCase().replace(/\s+/g, '_');
  if (!clean) return state;
  if (state.exchanges.some((e) => e.name === clean)) {
    return { ...state, lastExplanation: `Exchange "${clean}" already exists.` };
  }
  const validType = ['direct', 'fanout', 'topic', 'headers'].includes(type) ? type : 'direct';
  return {
    ...state,
    exchanges: [...state.exchanges, { name: clean, type: validType }],
    lastExplanation: `Created ${validType.toUpperCase()} exchange "${clean}".`,
  };
}

export function addRabbitQueue(state, { name }) {
  const clean = String(name || '').trim().toLowerCase().replace(/\s+/g, '_');
  if (!clean) return state;
  if (state.queues.some((q) => q.name === clean)) {
    return { ...state, lastExplanation: `Queue "${clean}" already exists.` };
  }
  return {
    ...state,
    queues: [...state.queues, { name: clean, messages: [], consumedCount: 0 }],
    lastExplanation: `Declared RabbitMQ Queue "${clean}".`,
  };
}

export function addRabbitBinding(
  state,
  { exchange, queue, routingKey = '', matchType = 'all', headers = {} }
) {
  if (!exchange || !queue) return state;
  const newBinding = {
    id: `b-${Date.now()}-${state.bindings.length + 1}`,
    exchange,
    queue,
    routingKey: String(routingKey || '').trim(),
    matchType: matchType === 'any' ? 'any' : 'all',
    headers: { ...(headers || {}) },
  };
  return {
    ...state,
    bindings: [...state.bindings, newBinding],
    lastExplanation: `Bound Exchange "${exchange}" → Queue "${queue}" (${newBinding.routingKey || newBinding.matchType}).`,
  };
}

export function publishRabbitMessage(
  state,
  { exchangeName, routingKey = '', headers = {}, payload = '' }
) {
  const ex = state.exchanges.find((e) => e.name === exchangeName);
  if (!ex) return state;

  const nextSeq = state.sequence + 1;
  const exBindings = state.bindings.filter((b) => b.exchange === ex.name);
  const evaluations = exBindings.map((b) => {
    let matched = false;
    let reason = '';

    if (ex.type === 'fanout') {
      matched = true;
      reason = 'Fanout ignores routing keys and broadcasts to every bound queue.';
    } else if (ex.type === 'direct') {
      matched = b.routingKey === String(routingKey || '').trim();
      reason = matched
        ? `Exact routing key match: "${routingKey}" === "${b.routingKey}".`
        : `No match: "${routingKey || '(empty)'}" !== "${b.routingKey}".`;
    } else if (ex.type === 'topic') {
      matched = matchRabbitTopicPattern(b.routingKey, routingKey);
      reason = matched
        ? `Wildcard pattern "${b.routingKey}" matched key "${routingKey}".`
        : `Pattern "${b.routingKey}" did not match "${routingKey}".`;
    } else if (ex.type === 'headers') {
      matched = matchRabbitHeaders(b.headers, headers, b.matchType);
      reason = matched
        ? `x-match="${b.matchType}" matched message headers cleanly.`
        : `x-match="${b.matchType}" failed header criteria.`;
    }

    return { binding: b, matched, reason };
  });

  const matchedQueues = Array.from(
    new Set(evaluations.filter((ev) => ev.matched).map((ev) => ev.binding.queue))
  );

  const deliveredRecord = {
    id: `rmq-${nextSeq}`,
    seq: nextSeq,
    exchange: ex.name,
    exchangeType: ex.type,
    routingKey: routingKey || '(none)',
    headers,
    payload: String(payload || '').trim() || `{"event":"rmq_${nextSeq}"}`,
    timestamp: nowClock(),
  };

  const queues = state.queues.map((q) =>
    matchedQueues.includes(q.name)
      ? { ...q, messages: [...q.messages, deliveredRecord] }
      : q
  );

  const summary =
    matchedQueues.length > 0
      ? `Exchange "${ex.name}" (${ex.type}) routed ${deliveredRecord.id} into [${matchedQueues.join(', ')}].`
      : `Unroutable message: "${ex.name}" (${ex.type}) matched 0 bindings—message discarded by exchange.`;

  return {
    ...state,
    sequence: nextSeq,
    queues,
    lastRoutingResult: {
      message: deliveredRecord,
      evaluations,
      matchedQueues,
    },
    lastExplanation: summary,
  };
}

export function consumeRabbitQueueMessage(state, queueName) {
  const target = state.queues.find((q) => q.name === queueName);
  if (!target || target.messages.length === 0) {
    return {
      ...state,
      lastExplanation: `Queue "${queueName}" is empty (0 pending). Consumer cannot pop a nonexistent message.`,
    };
  }
  const [popped, ...rest] = target.messages;
  return {
    ...state,
    queues: state.queues.map((q) =>
      q.name === queueName ? { ...q, messages: rest, consumedCount: q.consumedCount + 1 } : q
    ),
    lastExplanation: `Consumer popped & acknowledged ${popped.id} from RabbitMQ queue "${queueName}". Remaining depth: ${rest.length}.`,
  };
}

// ============================================================================
// LAB 7: MESSAGE ACKNOWLEDGEMENT STATE MACHINE (AUTO vs MANUAL ACK + NACK)
// ============================================================================

export function createAckLabState({ ackMode = 'manual' } = {}) {
  return {
    ackMode: ackMode === 'auto' ? 'auto' : 'manual',
    sequence: 0,
    messages: [],
    stats: {
      pending: 0,
      delivered: 0,
      processing: 0,
      acknowledged: 0,
      requeued: 0,
      rejected: 0,
      lostOnCrash: 0,
    },
    lastExplanation:
      'Ack state machine ready. Enqueue a message and compare Manual Ack safety against Auto-Ack crash risk.',
  };
}

function recomputeAckStats(messages, prevLost) {
  return {
    pending: messages.filter((m) => m.status === 'PENDING' || m.status === 'REQUEUED').length,
    delivered: messages.filter((m) => m.status === 'DELIVERED').length,
    processing: messages.filter((m) => m.status === 'PROCESSING').length,
    acknowledged: messages.filter((m) => m.status === 'ACKNOWLEDGED').length,
    requeued: messages.reduce((acc, m) => acc + (m.requeueCount || 0), 0),
    rejected: messages.filter((m) => m.status === 'REJECTED_DEAD').length,
    lostOnCrash: prevLost,
  };
}

export function enqueueAckMessage(state, payload = '') {
  const nextSeq = state.sequence + 1;
  const msg = {
    id: `ack-${nextSeq}`,
    payload: String(payload || '').trim() || `ChargeOrder #${nextSeq}`,
    status: 'PENDING',
    requeueCount: 0,
    createdAt: nowClock(),
  };
  const messages = [...state.messages, msg];
  return {
    ...state,
    sequence: nextSeq,
    messages,
    stats: recomputeAckStats(messages, state.stats.lostOnCrash),
    lastExplanation: `Enqueued ${msg.id} in PENDING state waiting for consumer delivery.`,
  };
}

export function deliverNextAckMessage(state) {
  const nextPending = state.messages.find(
    (m) => m.status === 'PENDING' || m.status === 'REQUEUED'
  );
  if (!nextPending) {
    return {
      ...state,
      lastExplanation: 'No pending or requeued messages waiting for delivery.',
    };
  }

  // In auto-ack mode, broker marks message ACKNOWLEDGED immediately at delivery!
  const targetStatus = state.ackMode === 'auto' ? 'PROCESSING' : 'DELIVERED';
  const messages = state.messages.map((m) =>
    m.id === nextPending.id
      ? {
          ...m,
          status: targetStatus,
          autoAckedOnWire: state.ackMode === 'auto',
        }
      : m
  );

  return {
    ...state,
    messages,
    stats: recomputeAckStats(messages, state.stats.lostOnCrash),
    lastExplanation:
      state.ackMode === 'auto'
        ? `Auto-Ack delivered ${nextPending.id} AND removed broker protection immediately before work completed!`
        : `Manual-Ack delivered ${nextPending.id} (DELIVERED). Broker retains lock until explicit ACK/NACK.`,
  };
}

export function startAckProcessing(state, msgId) {
  const msg = state.messages.find((m) => m.id === msgId);
  if (!msg || msg.status !== 'DELIVERED') return state;
  const messages = state.messages.map((m) =>
    m.id === msgId ? { ...m, status: 'PROCESSING' } : m
  );
  return {
    ...state,
    messages,
    stats: recomputeAckStats(messages, state.stats.lostOnCrash),
    lastExplanation: `Consumer began executing work for ${msgId} (PROCESSING).`,
  };
}

export function acknowledgeAckMessage(state, msgId) {
  const msg = state.messages.find((m) => m.id === msgId);
  if (!msg || (msg.status !== 'PROCESSING' && msg.status !== 'DELIVERED')) return state;
  const messages = state.messages.map((m) =>
    m.id === msgId ? { ...m, status: 'ACKNOWLEDGED', autoAckedOnWire: false } : m
  );
  return {
    ...state,
    messages,
    stats: recomputeAckStats(messages, state.stats.lostOnCrash),
    lastExplanation: `Consumer sent ACK for ${msgId}. Broker safely committed & removed it from delivery lock.`,
  };
}

export function nackAckMessage(state, msgId, { requeue = true } = {}) {
  const msg = state.messages.find((m) => m.id === msgId);
  if (!msg || (msg.status !== 'PROCESSING' && msg.status !== 'DELIVERED')) return state;

  if (state.ackMode === 'auto') {
    return {
      ...state,
      lastExplanation: `Cannot NACK ${msgId} in Auto-Ack mode—broker already purged delivery tracking on dispatch!`,
    };
  }

  const messages = state.messages.map((m) =>
    m.id === msgId
      ? {
          ...m,
          status: requeue ? 'REQUEUED' : 'REJECTED_DEAD',
          requeueCount: requeue ? (m.requeueCount || 0) + 1 : m.requeueCount || 0,
        }
      : m
  );

  return {
    ...state,
    messages,
    stats: recomputeAckStats(messages, state.stats.lostOnCrash),
    lastExplanation: requeue
      ? `NACK (requeue=true) returned ${msgId} to queue as REQUEUED for redelivery.`
      : `NACK (requeue=false) permanently rejected ${msgId} (REJECTED / dropped).`,
  };
}

export function simulateAckCrashMidWork(state) {
  const active = state.messages.find(
    (m) => m.status === 'PROCESSING' || m.status === 'DELIVERED'
  );
  if (!active) {
    return {
      ...state,
      lastExplanation: 'Deliver or process a message first before simulating a mid-work crash.',
    };
  }

  if (active.autoAckedOnWire || state.ackMode === 'auto') {
    const messages = state.messages.map((m) =>
      m.id === active.id ? { ...m, status: 'LOST_FOREVER' } : m
    );
    const lost = state.stats.lostOnCrash + 1;
    return {
      ...state,
      messages,
      stats: recomputeAckStats(messages, lost),
      lastExplanation: `DATA LOSS! Worker crashed processing ${active.id}. Because Auto-Ack had deleted broker state on delivery, ${active.id} is lost permanently!`,
    };
  }

  const messages = state.messages.map((m) =>
    m.id === active.id
      ? { ...m, status: 'REQUEUED', requeueCount: (m.requeueCount || 0) + 1 }
      : m
  );
  return {
    ...state,
    messages,
    stats: recomputeAckStats(messages, state.stats.lostOnCrash),
    lastExplanation: `Worker crashed mid-processing ${active.id}, so Manual-Ack automatically marked it REQUEUED with zero message loss!`,
  };
}

// ============================================================================
// LAB 8: RETRY QUEUE & DEAD LETTER QUEUE (DLQ) ENGINE
// ============================================================================

export function createRetryDlqState({ maxRetries = 3 } = {}) {
  return {
    maxRetries: Math.max(1, Math.min(5, Number(maxRetries) || 3)),
    sequence: 0,
    mainQueue: [],
    retryQueue: [],
    dlqQueue: [],
    succeededJobs: [],
    lastExplanation:
      'Main Queue → Consumer → Retry Queue → Dead Letter Queue pipeline ready. Enqueue a healthy or failing message.',
  };
}

export function enqueueRetryJob(
  state,
  { payload = '', willFail = true, failureReason = 'Downstream HTTP 503 Timeout' } = {}
) {
  const nextSeq = state.sequence + 1;
  const job = {
    id: `job-${nextSeq}`,
    payload: String(payload || '').trim() || `Webhook #${nextSeq}`,
    willFail: Boolean(willFail),
    failureReason: String(failureReason || 'Transient processing error'),
    retryCount: 0,
    createdAt: nowClock(),
    history: [`Enqueued into Main Queue at ${nowClock()}`],
  };

  return {
    ...state,
    sequence: nextSeq,
    mainQueue: [...state.mainQueue, job],
    lastExplanation: `Queued ${job.id} into Main Queue (${job.willFail ? 'configured to fail' : 'healthy'}).`,
  };
}

export function stepRetryDlqPipeline(state) {
  // Prefer advancing retryQueue back to mainQueue head if mainQueue empty, OR pop mainQueue first
  if (state.mainQueue.length > 0) {
    const [head, ...restMain] = state.mainQueue;
    if (!head.willFail) {
      const done = {
        ...head,
        history: [...head.history, `Attempt #${head.retryCount + 1}: Succeeded`],
      };
      return {
        ...state,
        mainQueue: restMain,
        succeededJobs: [done, ...state.succeededJobs].slice(0, 20),
        lastExplanation: `${head.id} succeeded on attempt #${head.retryCount + 1} (idempotent commit complete).`,
      };
    }

    const nextAttempt = head.retryCount + 1;
    if (nextAttempt <= state.maxRetries) {
      const retried = {
        ...head,
        retryCount: nextAttempt,
        history: [
          ...head.history,
          `Attempt #${nextAttempt} failed (${head.failureReason}) → Routed to Retry Queue`,
        ],
      };
      return {
        ...state,
        mainQueue: restMain,
        retryQueue: [...state.retryQueue, retried],
        lastExplanation: `${head.id} failed (${head.failureReason}). Retry #${nextAttempt}/${state.maxRetries} scheduled into Retry Queue.`,
      };
    }

    // Exceeded retry limit -> isolate in DLQ
    const dead = {
      ...head,
      quarantinedAt: nowClock(),
      history: [
        ...head.history,
        `Retry limit (${state.maxRetries}) exhausted → Quarantined in Dead Letter Queue`,
      ],
    };
    return {
      ...state,
      mainQueue: restMain,
      dlqQueue: [dead, ...state.dlqQueue].slice(0, 25),
      lastExplanation: `${head.id} exceeded maxRetries (${state.maxRetries}) and moved to the Dead Letter Queue without blocking healthy messages.`,
    };
  }

  if (state.retryQueue.length > 0) {
    const [retryItem, ...restRetry] = state.retryQueue;
    const requeued = {
      ...retryItem,
      history: [...retryItem.history, `Backoff elapsed → Redelivered to Main Queue`],
    };
    return {
      ...state,
      retryQueue: restRetry,
      mainQueue: [...state.mainQueue, requeued],
      lastExplanation: `Retry backoff completed for ${retryItem.id}; returned to Main Queue for attempt #${retryItem.retryCount + 1}.`,
    };
  }

  return {
    ...state,
    lastExplanation: 'Main Queue and Retry Queue are empty. Nothing left to step.',
  };
}

export function replayDlqJob(state, jobId, { fixFailure = true } = {}) {
  const target = state.dlqQueue.find((j) => j.id === jobId);
  if (!target) return state;

  const fixed = {
    ...target,
    willFail: fixFailure ? false : target.willFail,
    retryCount: 0,
    history: [
      ...target.history,
      `Replayed from DLQ (idempotencyKey=${target.id}, fixed=${fixFailure})`,
    ],
  };

  return {
    ...state,
    dlqQueue: state.dlqQueue.filter((j) => j.id !== jobId),
    mainQueue: [...state.mainQueue, fixed],
    lastExplanation: `Replayed ${target.id} safely from DLQ with retry counter reset (downstream must check idempotency key).`,
  };
}

// ============================================================================
// LAB 9: MESSAGE ORDERING COMPARATOR (SINGLE QUEUE vs KEYED KAFKA PARTITIONS)
// ============================================================================

export function createOrderingLabState({ mode = 'single_queue_multi_consumer' } = {}) {
  return {
    mode:
      mode === 'kafka_keyed_partitions'
        ? 'kafka_keyed_partitions'
        : 'single_queue_multi_consumer',
    sequence: 0,
    arrivalOrder: [],
    inFlight: [],
    completionOrder: [],
    orderBroken: false,
    lastExplanation:
      mode === 'kafka_keyed_partitions'
        ? 'Keyed Kafka Partition Mode: All events sharing key "order-42" route sequentially into 1 partition.'
        : 'Single Queue + 3 Competing Consumers Mode: Fast workers can overtake slow workers and invert completion order!',
  };
}

export function emitOrderingBatch(state, entityKey = 'order-42') {
  const labels = ['1. Created', '2. Paid', '3. Shipped'];
  const partitionRoute = routePartition({ key: entityKey, partitionCount: 3 });

  const newEvents = labels.map((label, idx) => {
    const seq = state.sequence + idx + 1;
    // Intentionally give Step 1 higher simulated worker latency (3 ticks) and Step 2 fast latency (1 tick)
    const ticksRemaining =
      state.mode === 'single_queue_multi_consumer' ? (idx === 0 ? 3 : idx === 1 ? 1 : 2) : 1;
    const worker =
      state.mode === 'single_queue_multi_consumer'
        ? `Consumer-${idx + 1}`
        : `P${partitionRoute.partition}-Owner`;

    return {
      id: `ord-ev-${seq}`,
      stepNumber: idx + 1,
      label,
      entityKey,
      partition: state.mode === 'kafka_keyed_partitions' ? partitionRoute.partition : null,
      worker,
      ticksRemaining,
    };
  });

  return {
    ...state,
    sequence: state.sequence + 3,
    arrivalOrder: [...state.arrivalOrder, ...newEvents],
    inFlight: [...state.inFlight, ...newEvents],
    lastExplanation:
      state.mode === 'kafka_keyed_partitions'
        ? `Emitted [1. Created → 2. Paid → 3. Shipped] with key "${entityKey}" into Partition ${partitionRoute.partition} (single consumer owner).`
        : `Emitted [1. Created → 2. Paid → 3. Shipped] into FIFO queue; Consumer-1, Consumer-2, and Consumer-3 pulled concurrently!`,
  };
}

export function stepOrderingLab(state) {
  if (state.inFlight.length === 0) {
    return {
      ...state,
      lastExplanation: 'All emitted ordering events have completed. Emit a new 3-step order sequence to compare.',
    };
  }

  let newlyCompleted = [];
  let remaining = [];

  if (state.mode === 'kafka_keyed_partitions') {
    // Strictly sequential head-of-partition execution
    const [head, ...tail] = state.inFlight;
    if (head.ticksRemaining <= 1) {
      newlyCompleted = [head];
      remaining = tail;
    } else {
      remaining = [{ ...head, ticksRemaining: head.ticksRemaining - 1 }, ...tail];
    }
  } else {
    // Parallel execution across independent consumers: tick all concurrently!
    for (const ev of state.inFlight) {
      if (ev.ticksRemaining <= 1) {
        newlyCompleted.push(ev);
      } else {
        remaining.push({ ...ev, ticksRemaining: ev.ticksRemaining - 1 });
      }
    }
  }

  const completionOrder = [...state.completionOrder, ...newlyCompleted];
  const orderBroken =
    state.orderBroken ||
    completionOrder.some((ev, idx) => ev.stepNumber !== (idx % 3) + 1);

  return {
    ...state,
    inFlight: remaining,
    completionOrder,
    orderBroken,
    lastExplanation:
      newlyCompleted.length > 0
        ? `Completed [${newlyCompleted.map((e) => e.label).join(', ')}]. ${
            orderBroken
              ? 'RACE DETECTED: Completion order broke causal arrival order!'
              : 'Strict sequence preserved.'
          }`
        : 'Workers still processing in parallel...',
  };
}

// ============================================================================
// LAB 11 & LAB 12: THROUGHPUT MODEL & BACKPRESSURE / CONSUMER LAG ENGINE
// ============================================================================

export function computeBrokerThroughputModel({
  producerCount = 2,
  consumerCount = 3,
  producerRatePerProducer = 250,
  consumerCapacityPerConsumer = 200,
  messageSizeKb = 4,
  partitions = 4,
  processingDelayMs = 12,
} = {}) {
  const pCount = Math.max(1, Number(producerCount) || 1);
  const cCount = Math.max(1, Number(consumerCount) || 1);
  const pRate = Math.max(10, Number(producerRatePerProducer) || 10);
  const cCap = Math.max(10, Number(consumerCapacityPerConsumer) || 10);
  const sizeKb = Math.max(1, Number(messageSizeKb) || 1);
  const partCount = Math.max(1, Number(partitions) || 1);
  const delayMs = Math.max(1, Number(processingDelayMs) || 1);

  const totalIncomingRate = Math.round(pCount * pRate);
  const effectiveLanes = Math.min(partCount, cCount);
  const delayCappedPerWorker = Math.min(cCap, Math.round(1000 / delayMs));
  const payloadPenalty = sizeKb > 64 ? 0.65 : sizeKb > 16 ? 0.85 : 1;
  const totalDrainCapacity = Math.max(
    1,
    Math.round(effectiveLanes * delayCappedPerWorker * payloadPenalty)
  );

  const deliveredPerSec = Math.min(totalIncomingRate, totalDrainCapacity);
  const netQueueGrowthPerSec = Math.max(0, totalIncomingRate - totalDrainCapacity);
  const saturationPct = Math.min(
    200,
    Math.round((totalIncomingRate / Math.max(1, totalDrainCapacity)) * 100)
  );
  const bandwidthMbps = Number(((totalIncomingRate * sizeKb * 8) / 1000).toFixed(2));
  const estimatedLatencyMs = Math.round(
    delayMs + (saturationPct > 100 ? (saturationPct - 100) * 1.8 : 4)
  );

  let bottleneck = 'Balanced Pipeline';
  if (cCount > partCount && saturationPct > 90) {
    bottleneck = `Partition Cap (${partCount} partitions limit ${cCount} consumers)`;
  } else if (delayMs >= 40 && saturationPct > 90) {
    bottleneck = `Slow Consumer Handler (${delayMs}ms delay)`;
  } else if (sizeKb >= 64 && saturationPct > 90) {
    bottleneck = `Heavy Payload Serialization (${sizeKb} KB)`;
  } else if (netQueueGrowthPerSec > 0) {
    bottleneck = 'Insufficient Total Consumer Capacity';
  }

  return {
    totalIncomingRate,
    totalDrainCapacity,
    deliveredPerSec,
    netQueueGrowthPerSec,
    effectiveLanes,
    idleConsumers: Math.max(0, cCount - partCount),
    saturationPct,
    bandwidthMbps,
    estimatedLatencyMs,
    bottleneck,
  };
}

export function createBackpressureLabState({
  producerRate = 300,
  consumerSpeed = 120,
  consumerCount = 3,
  consumersPaused = false,
  processingDelayMs = 10,
} = {}) {
  return {
    tick: 0,
    producerRate: Math.max(20, Number(producerRate) || 300),
    consumerSpeed: Math.max(20, Number(consumerSpeed) || 120),
    consumerCount: Math.max(1, Number(consumerCount) || 3),
    consumersPaused: Boolean(consumersPaused),
    processingDelayMs: Math.max(1, Number(processingDelayMs) || 10),
    totalProduced: 0,
    totalConsumed: 0,
    queueDepth: 0,
    consumerLag: 0,
    status: 'HEALTHY',
    timeSeries: [
      { tick: 0, incoming: 0, drained: 0, queueDepth: 0, lag: 0 },
    ],
    lastExplanation:
      'Pipeline stable. Increase Producer Rate or Pause Consumers to watch lag and queue backlog climb.',
  };
}

export function stepBackpressureTick(state) {
  const nextTick = state.tick + 1;
  const delayFactor = state.processingDelayMs > 30 ? Math.max(0.35, 30 / state.processingDelayMs) : 1;
  const effectiveDrain = state.consumersPaused
    ? 0
    : Math.round(state.consumerCount * state.consumerSpeed * delayFactor);

  const incoming = Math.max(0, state.producerRate);
  const availableWork = state.queueDepth + incoming;
  const actuallyDrained = Math.min(availableWork, effectiveDrain);
  const nextQueueDepth = Math.max(0, availableWork - actuallyDrained);
  const totalProduced = state.totalProduced + incoming;
  const totalConsumed = state.totalConsumed + actuallyDrained;
  const consumerLag = Math.max(0, totalProduced - totalConsumed);

  let status = 'HEALTHY';
  if (nextQueueDepth > 2500 || (state.consumersPaused && nextQueueDepth > 800)) {
    status = 'CRITICAL';
  } else if (nextQueueDepth > 900 || incoming > effectiveDrain) {
    status = 'BACKPRESSURE';
  } else if (nextQueueDepth > 200) {
    status = 'ELEVATED';
  }

  const nextSeries = [
    ...state.timeSeries,
    {
      tick: nextTick,
      incoming,
      drained: actuallyDrained,
      queueDepth: nextQueueDepth,
      lag: consumerLag,
    },
  ].slice(-24);

  let lastExplanation = `Tick #${nextTick}: Incoming ${incoming} vs Drain ${effectiveDrain}/tick. Queue healthy.`;
  if (state.consumersPaused) {
    lastExplanation = `Tick #${nextTick}: Consumers PAUSED! +${incoming} events buffered; consumer lag climbed to ${consumerLag}.`;
  } else if (incoming > effectiveDrain) {
    lastExplanation = `Tick #${nextTick}: BACKPRESSURE — arrival (${incoming}) exceeds drain (${effectiveDrain}); queue depth at ${nextQueueDepth}.`;
  } else if (state.queueDepth > nextQueueDepth) {
    lastExplanation = `Tick #${nextTick}: RECOVERY — surplus consumer capacity drained backlog from ${state.queueDepth} down to ${nextQueueDepth}.`;
  }

  return {
    ...state,
    tick: nextTick,
    totalProduced,
    totalConsumed,
    queueDepth: nextQueueDepth,
    consumerLag,
    status,
    effectiveDrain,
    timeSeries: nextSeries,
    lastExplanation,
  };
}
