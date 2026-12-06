/**
 * AlgoMania Kafka Distributed Systems Lab — Pure Deterministic Simulation Engine.
 * Zero React/DOM dependencies so every routing rule, consumer group rebalance,
 * ISR broker failover, offset commit/replay, payment lifecycle, and DLQ state
 * transition can be verified programmatically in Node unit tests.
 */

export const PIPELINE_STAGES = [
  'PRODUCER_CREATED',
  'KEY_ASSIGNED',
  'PARTITIONED',
  'IN_PARTITION_OFFSET',
  'CONSUMER_POLLING',
  'CONSUMER_PROCESSING',
  'OFFSET_COMMITTED',
];

export const DEFAULT_KAFKA_CONFIG = {
  topic: 'orders',
  partitions: 3,
  replicationFactor: 3,
  minInsyncReplicas: 2,
  batchSizeKb: 64,
  lingerMs: 10,
  compressionType: 'lz4',
  acks: 'all',
  consumerCount: 3,
  pollBatchSize: 250,
  retentionHours: 24,
  maxRetries: 3,
};

/**
 * Deterministic 32-bit FNV-1a hash for predictable educational key routing.
 */
export function deterministicHash(input) {
  const str = String(input ?? '');
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Computes partition destination index cleanly.
 * Keyed events always hash deterministically modulo partitionCount.
 * Keyless events distribute round-robin using sequenceCounter.
 */
export function routePartition({ key, partitionCount, roundRobinCounter = 0 }) {
  const count = Math.max(1, Number(partitionCount) || 1);
  if (key !== null && key !== undefined && String(key).trim() !== '') {
    const cleanKey = String(key).trim();
    const hashValue = deterministicHash(cleanKey);
    return {
      partition: hashValue % count,
      strategy: 'key_hash',
      hashValue,
      key: cleanKey,
    };
  }
  const seq = Math.max(0, Number(roundRobinCounter) || 0);
  return {
    partition: seq % count,
    strategy: 'round_robin',
    hashValue: null,
    key: null,
  };
}

/**
 * Assigns partitions across active consumers inside a consumer group.
 * Enforces Kafka's core invariant: each partition is assigned to AT MOST ONE
 * consumer within a single group at any time.
 */
export function rebalanceConsumerGroup(partitionCount, consumers = []) {
  const count = Math.max(1, Number(partitionCount) || 1);
  const aliveConsumers = consumers.filter((c) => c && c.status !== 'DOWN' && c.status !== 'FAILED');

  const assignments = new Map();
  for (const c of consumers) {
    assignments.set(c.id, []);
  }

  if (aliveConsumers.length === 0) {
    return consumers.map((c) => ({ ...c, assignedPartitions: [] }));
  }

  for (let p = 0; p < count; p += 1) {
    const targetConsumer = aliveConsumers[p % aliveConsumers.length];
    assignments.get(targetConsumer.id).push(p);
  }

  return consumers.map((c) => ({
    ...c,
    assignedPartitions: assignments.get(c.id) || [],
    state:
      c.status === 'DOWN' || c.status === 'FAILED'
        ? 'FAILED'
        : (assignments.get(c.id) || []).length > 0
        ? 'ACTIVE'
        : 'IDLE_STANDBY',
  }));
}

/**
 * Creates fresh initial state for the main interactive Simulation Studio.
 */
export function createInitialStudioState(configOverrides = {}) {
  const config = { ...DEFAULT_KAFKA_CONFIG, ...configOverrides };
  const partitionCount = Math.max(1, Math.min(8, Number(config.partitions) || 3));

  const partitions = Array.from({ length: partitionCount }, (_, id) => ({
    id,
    nextOffset: 0,
    committedOffset: -1,
    messages: [],
  }));

  const consumerCount = Math.max(0, Math.min(8, Number(config.consumerCount) || 3));
  const rawConsumers = Array.from({ length: consumerCount }, (_, i) => ({
    id: `consumer-${i + 1}`,
    name: `Consumer ${String.fromCharCode(65 + i)}`,
    groupId: 'orders-workers',
    status: 'HEALTHY',
    processedCount: 0,
  }));

  return {
    config: { ...config, partitions: partitionCount, consumerCount },
    seq: 1,
    roundRobinCounter: 0,
    partitions,
    consumers: rebalanceConsumerGroup(partitionCount, rawConsumers),
    inFlightEvents: [],
    eventLog: [],
    totalProduced: 0,
    totalCommitted: 0,
  };
}

/**
 * Enqueues a newly produced event into the live Simulation Studio pipeline.
 * Immediately computes its deterministic partition & offset while starting
 * its visual animation at stage 0 (`PRODUCER_CREATED`).
 */
export function produceStudioEvent(state, { key = '', payload = 'OrderCreated', topic } = {}) {
  const nextSeq = state.seq;
  const partitionCount = state.partitions.length;
  const routing = routePartition({
    key,
    partitionCount,
    roundRobinCounter: state.roundRobinCounter,
  });

  const targetPartition = state.partitions[routing.partition];
  const assignedOffset = targetPartition.nextOffset;
  const eventId = `EVT-${String(1000 + nextSeq)}`;
  const activeTopic = topic || state.config.topic || 'orders';
  const nowIso = new Date().toISOString();

  const lifecycle = [
    { stage: 'PRODUCER_CREATED', label: 'Producer emitted message payload', at: nowIso },
  ];

  const baseEvent = {
    eventId,
    topic: activeTopic,
    key: routing.key,
    strategy: routing.strategy,
    payload: payload || `Event #${nextSeq}`,
    partition: routing.partition,
    offset: assignedOffset,
    stageIndex: 0,
    stage: PIPELINE_STAGES[0],
    status: 'IN_FLIGHT',
    timestamp: nowIso,
    consumerName: null,
    lifecycle,
  };

  const nextPartitions = state.partitions.map((p) =>
    p.id === routing.partition
      ? {
          ...p,
          nextOffset: p.nextOffset + 1,
          messages: [...p.messages.slice(-24), { ...baseEvent }],
        }
      : p
  );

  return {
    ...state,
    seq: nextSeq + 1,
    roundRobinCounter:
      routing.strategy === 'round_robin' ? state.roundRobinCounter + 1 : state.roundRobinCounter,
    partitions: nextPartitions,
    inFlightEvents: [...state.inFlightEvents, baseEvent],
    eventLog: [baseEvent, ...state.eventLog].slice(0, 120),
    totalProduced: state.totalProduced + 1,
  };
}

/**
 * Advances every in-flight event by one deterministic pipeline step.
 * Updates partition message statuses, consumer processed counters, and committed offsets.
 */
export function stepStudioSimulation(state) {
  if (!state.inFlightEvents || state.inFlightEvents.length === 0) {
    return state;
  }

  let partitions = state.partitions.map((p) => ({
    ...p,
    messages: [...p.messages],
  }));
  let consumers = state.consumers.map((c) => ({ ...c }));
  let totalCommitted = state.totalCommitted;
  const updatedEventsMap = new Map();
  const stillInFlight = [];

  for (const evt of state.inFlightEvents) {
    const nextIdx = evt.stageIndex + 1;
    if (nextIdx >= PIPELINE_STAGES.length) continue;

    const stageName = PIPELINE_STAGES[nextIdx];
    const assignedConsumer = consumers.find(
      (c) => c.status === 'HEALTHY' && c.assignedPartitions.includes(evt.partition)
    );

    // If entering consumer stage with no alive consumer assigned, hold in partition (lag)
    if (nextIdx >= 4 && !assignedConsumer) {
      const stalledEvt = {
        ...evt,
        status: 'QUEUED_LAG',
        stage: 'IN_PARTITION_OFFSET',
        stageIndex: 3,
      };
      stillInFlight.push(stalledEvt);
      updatedEventsMap.set(evt.eventId, stalledEvt);
      continue;
    }

    const stageDescriptions = {
      KEY_ASSIGNED: evt.key ? `Assigned key "${evt.key}"` : 'Keyless message → round-robin mode',
      PARTITIONED: `Routed to Partition P${evt.partition} (${evt.strategy})`,
      IN_PARTITION_OFFSET: `Appended at P${evt.partition} offset #${evt.offset}`,
      CONSUMER_POLLING: `${assignedConsumer?.name || 'Consumer'} polled from P${evt.partition}`,
      CONSUMER_PROCESSING: `${assignedConsumer?.name || 'Consumer'} processing payload`,
      OFFSET_COMMITTED: `Committed P${evt.partition} offset #${evt.offset}`,
    };

    const nextStatus =
      nextIdx === PIPELINE_STAGES.length - 1
        ? 'COMMITTED'
        : nextIdx === 3
        ? 'STORED'
        : 'IN_FLIGHT';

    const nextEvt = {
      ...evt,
      stageIndex: nextIdx,
      stage: stageName,
      status: nextStatus,
      consumerName: nextIdx >= 4 ? assignedConsumer?.name || evt.consumerName : evt.consumerName,
      lifecycle: [
        ...evt.lifecycle,
        {
          stage: stageName,
          label: stageDescriptions[stageName] || stageName,
          at: new Date().toISOString(),
        },
      ],
    };

    // Reflect message status inside partition log
    const pObj = partitions[evt.partition];
    if (pObj) {
      pObj.messages = pObj.messages.map((m) => (m.eventId === evt.eventId ? nextEvt : m));
      if (nextStatus === 'COMMITTED') {
        pObj.committedOffset = Math.max(pObj.committedOffset, evt.offset);
      }
    }

    if (nextStatus === 'COMMITTED') {
      totalCommitted += 1;
      if (assignedConsumer) {
        assignedConsumer.processedCount += 1;
      }
    } else {
      stillInFlight.push(nextEvt);
    }

    updatedEventsMap.set(evt.eventId, nextEvt);
  }

  const nextLog = state.eventLog.map((item) =>
    updatedEventsMap.has(item.eventId) ? updatedEventsMap.get(item.eventId) : item
  );

  return {
    ...state,
    partitions,
    consumers,
    inFlightEvents: stillInFlight,
    eventLog: nextLog,
    totalCommitted,
  };
}

/**
 * Lab 01: Calculates simulated sequential vs partitioned parallel throughput metrics.
 * Explicitly deterministic and intended solely for educational modeling.
 */
export function computeThroughputModel({
  producerCount = 2,
  partitionCount = 4,
  consumerCount = 4,
  batchSize = 50,
  processingSpeed = 2, // 1 = slow, 2 = medium, 3 = fast
} = {}) {
  const producers = Math.max(1, Number(producerCount) || 1);
  const partitions = Math.max(1, Number(partitionCount) || 1);
  const consumers = Math.max(1, Number(consumerCount) || 1);
  const batch = Math.max(1, Number(batchSize) || 10);
  const speed = Math.max(1, Number(processingSpeed) || 1);

  const baseWorkerRate = 120 * speed; // events/sec per single consumer lane
  const batchMultiplier = 1 + Math.min(0.65, Math.log2(batch / 10 + 1) * 0.22);
  const incomingRate = producers * 340;

  const sequentialThroughput = Math.round(baseWorkerRate);
  const activeParallelLanes = Math.min(partitions, consumers);
  const kafkaThroughput = Math.round(baseWorkerRate * activeParallelLanes * batchMultiplier);

  const sequentialLatencyMs = Math.max(
    18,
    Math.round(1000 / Math.max(1, sequentialThroughput / 25) + (incomingRate > sequentialThroughput ? 140 : 12))
  );
  const kafkaLatencyMs = Math.max(
    4,
    Math.round(45 / activeParallelLanes + (incomingRate > kafkaThroughput ? 65 : 6))
  );

  return {
    incomingRate,
    sequentialThroughput,
    kafkaThroughput,
    activeParallelLanes,
    sequentialLatencyMs,
    kafkaLatencyMs,
    speedupFactor: Number((kafkaThroughput / Math.max(1, sequentialThroughput)).toFixed(1)),
  };
}

/**
 * Advances one simulation tick in Lab 01 sequential vs Kafka throughput comparison.
 */
export function advanceThroughputRace(raceState, model) {
  if (!raceState || raceState.remainingTotal <= 0) {
    const seqDone = raceState.seqQueue === 0;
    const kafkaDone = raceState.kafkaQueue === 0;
    if (seqDone && kafkaDone) return raceState;
  }

  const incomingTick = Math.min(
    raceState.remainingTotal,
    Math.max(10, Math.round(model.incomingRate / 12))
  );

  const nextRemaining = raceState.remainingTotal - incomingTick;
  const seqPool = raceState.seqQueue + incomingTick;
  const kafkaPool = raceState.kafkaQueue + incomingTick;

  const seqProcessedThisTick = Math.min(seqPool, Math.max(8, Math.round(model.sequentialThroughput / 12)));
  const kafkaProcessedThisTick = Math.min(kafkaPool, Math.max(10, Math.round(model.kafkaThroughput / 12)));

  return {
    ...raceState,
    ticks: raceState.ticks + 1,
    remainingTotal: nextRemaining,
    seqQueue: seqPool - seqProcessedThisTick,
    kafkaQueue: kafkaPool - kafkaProcessedThisTick,
    seqProcessed: raceState.seqProcessed + seqProcessedThisTick,
    kafkaProcessed: raceState.kafkaProcessed + kafkaProcessedThisTick,
  };
}

/**
 * Lab 03: Payment Pipeline state machine & idempotency verification helper.
 */
export const PAYMENT_LIFECYCLE = [
  'PAYMENT_INITIATED',
  'PAYMENT_AUTHORIZED',
  'PAYMENT_COMPLETED',
];

export function createPaymentEventRecord({
  paymentId,
  customerName,
  amountInr = 499,
  status = 'PAYMENT_INITIATED',
  partitionCount = 3,
  partitionOffset = 0,
  seq = 1,
}) {
  const routing = routePartition({ key: paymentId, partitionCount });
  return {
    eventId: `PEVT-${Date.now().toString(36).slice(-4).toUpperCase()}-${seq}`,
    paymentId,
    customerName,
    amountInr,
    topic: 'payment-events',
    partition: routing.partition,
    offset: partitionOffset,
    key: paymentId,
    status,
    duplicateBlocked: false,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Lab 06: Simulates Broker cluster failover, ISR tracking, Leader Election,
 * and write availability under replicationFactor & minInsyncReplicas.
 */
export function evaluateBrokerCluster({
  brokers = [
    { id: 1, name: 'Broker 1', alive: true },
    { id: 2, name: 'Broker 2', alive: true },
    { id: 3, name: 'Broker 3', alive: true },
  ],
  replicationFactor = 3,
  minInsyncReplicas = 2,
  acks = 'all',
} = {}) {
  const rf = Math.max(1, Math.min(3, Number(replicationFactor) || 3));
  const minIsr = Math.max(1, Math.min(rf, Number(minInsyncReplicas) || 1));

  // Build 3 topic partitions distributed evenly across Brokers 1..3
  const basePartitions = [
    { partition: 0, preferredLeader: 1, replicas: [1, 2, 3].slice(0, rf) },
    { partition: 1, preferredLeader: 2, replicas: [2, 3, 1].slice(0, rf) },
    { partition: 2, preferredLeader: 3, replicas: [3, 1, 2].slice(0, rf) },
  ];

  const brokerAliveMap = new Map(brokers.map((b) => [b.id, Boolean(b.alive)]));

  const partitions = basePartitions.map((p) => {
    const aliveIsr = p.replicas.filter((bId) => brokerAliveMap.get(bId));
    const currentLeader = aliveIsr.length > 0 ? aliveIsr[0] : null;
    const leaderElected = currentLeader !== null && currentLeader !== p.preferredLeader;
    const offline = currentLeader === null;
    const canAcceptWrites =
      !offline && (acks === 'all' ? aliveIsr.length >= minIsr : true);

    return {
      partition: p.partition,
      replicas: p.replicas,
      isr: aliveIsr,
      leader: currentLeader,
      leaderElected,
      offline,
      canAcceptWrites,
      writeError: offline
        ? 'LEADER_NOT_AVAILABLE'
        : !canAcceptWrites
        ? `NOT_ENOUGH_REPLICAS (ISR ${aliveIsr.length} < min.insync.replicas ${minIsr})`
        : null,
    };
  });

  const writablePartitions = partitions.filter((p) => p.canAcceptWrites).length;
  const clusterCanAcceptAllWrites = writablePartitions === partitions.length;

  return {
    brokers,
    replicationFactor: rf,
    minInsyncReplicas: minIsr,
    acks,
    partitions,
    writablePartitions,
    clusterCanAcceptAllWrites,
  };
}

/**
 * Lab 10: Computes simulated trade-offs for Kafka Config Playground knobs.
 */
export function evaluateConfigEffects(cfg) {
  const c = { ...DEFAULT_KAFKA_CONFIG, ...cfg };
  const parallelism = Math.min(c.partitions, c.consumerCount);
  const batchScore = Math.min(1, (c.batchSizeKb / 128) * 0.65 + (c.lingerMs / 50) * 0.35);
  const compressionBonus =
    c.compressionType === 'none'
      ? 1
      : c.compressionType === 'snappy'
      ? 1.18
      : c.compressionType === 'lz4'
      ? 1.25
      : 1.3; // zstd

  const throughputMultiplier = Number((parallelism * (1 + batchScore * 0.8) * compressionBonus).toFixed(1));
  const ackLatencyPenalty = c.acks === '0' ? 1 : c.acks === '1' ? 6 : 14 + (c.replicationFactor - 1) * 3;
  const estimatedLatencyMs = Math.round(c.lingerMs + ackLatencyPenalty + 4 / Math.max(1, parallelism));

  const durabilityLevel =
    c.acks === 'all' && c.replicationFactor >= 3
      ? 'High (Zero-loss with ISR >= 2)'
      : c.acks === '1' && c.replicationFactor >= 2
      ? 'Moderate (Leader-acknowledged)'
      : 'Low (Risk on sudden broker crash)';

  return {
    parallelism,
    idleConsumers: Math.max(0, c.consumerCount - c.partitions),
    throughputMultiplier,
    estimatedLatencyMs,
    durabilityLevel,
    storageWindowLabel: `${c.retentionHours} hr retention log`,
  };
}
