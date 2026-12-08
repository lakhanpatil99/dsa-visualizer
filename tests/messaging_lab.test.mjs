import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { MESSAGING_LABS, LAB_CATEGORIES, LAB_BY_ID } from '../lib/messaging/messagingLabsCatalog.js';
import {
  createQueueSimState,
  produceQueueMessage,
  consumeNextMessage,
  stepQueueSimulation,
  createKafkaLabState,
  produceKafkaLabRecord,
  pollKafkaConsumerGroup,
  rebalanceKafkaGroupMembers,
  matchRabbitTopicPattern,
  matchRabbitHeaders,
  createRabbitMqState,
  addRabbitExchange,
  addRabbitQueue,
  addRabbitBinding,
  publishRabbitMessage,
  consumeRabbitQueueMessage,
  createAckLabState,
  enqueueAckMessage,
  deliverNextAckMessage,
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
  computeBrokerThroughputModel,
  createBackpressureLabState,
  stepBackpressureTick,
  evaluateBrokerCluster,
} from '../lib/messaging/brokerSimulationEngine.js';
import {
  DISTRIBUTED_SYSTEMS_CATEGORY,
  GLOBAL_SEARCH_ITEMS,
  MESSAGE_BROKER_LAB_SEARCH_ITEM,
  searchCatalog,
} from '../lib/search/catalogSearch.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

test('Messaging Catalog & Discovery: all 12 labs complete and indexed safely', () => {
  assert.equal(MESSAGING_LABS.length, 12);
  assert.ok(LAB_CATEGORIES.includes('RabbitMQ'));
  assert.ok(LAB_CATEGORIES.includes('Apache Kafka'));

  for (let i = 0; i < MESSAGING_LABS.length; i += 1) {
    const lab = MESSAGING_LABS[i];
    assert.equal(lab.number, i + 1);
    assert.ok(LAB_BY_ID[lab.id]);
    assert.ok(lab.objectives.length >= 3);
    assert.ok(lab.learningGuide.quiz.options.length === 4);
    assert.ok(lab.learningGuide.realWorldUseCase.length > 15);
  }

  assert.ok(GLOBAL_SEARCH_ITEMS.some((i) => i.route === '/labs/message-broker'));
  assert.equal(MESSAGE_BROKER_LAB_SEARCH_ITEM.category, DISTRIBUTED_SYSTEMS_CATEGORY);

  const searchRmq = searchCatalog({ query: 'rabbitmq', items: GLOBAL_SEARCH_ITEMS });
  assert.ok(searchRmq.results.some((i) => i.route === '/labs/message-broker'));

  const searchDlq = searchCatalog({ query: 'dead letter queue', items: GLOBAL_SEARCH_ITEMS });
  assert.ok(searchDlq.results.some((i) => i.route === '/labs/message-broker'));
});

test('Labs 1 & 2: FIFO queue preserves order, bounds non-negative, never consumes nonexistent', () => {
  let sim = createQueueSimState({ producerCount: 1, consumerCount: 1 });

  // Attempt consume on empty queue
  const emptyConsume = consumeNextMessage(sim);
  assert.equal(emptyConsume.lastStage, 'QUEUE_EMPTY');
  assert.equal(emptyConsume.metrics.pending, 0);
  assert.equal(emptyConsume.metrics.consumed, 0);

  // Enqueue 2 messages
  sim = produceQueueMessage(sim, { payload: 'first-order' });
  sim = produceQueueMessage(sim, { payload: 'second-order' });
  assert.equal(sim.metrics.produced, 2);
  assert.equal(sim.metrics.pending, 2);
  assert.equal(sim.pendingQueue[0].payload, 'first-order');

  // Step picks up head then completes
  sim = stepQueueSimulation(sim, { autoProduce: false, autoConsume: true });
  assert.equal(sim.processingList[0].payload, 'first-order');
  sim = stepQueueSimulation(sim, { autoProduce: false, autoConsume: true });
  assert.equal(sim.metrics.succeeded, 1);
  assert.equal(sim.metrics.pending, 0);
});

test('Labs 3, 4 & 5: Kafka retains records non-destructively and enforces partition ownership bounds', () => {
  let k = createKafkaLabState({
    topicName: 'payments',
    partitionCount: 3,
    replicationFactor: 3,
    consumerCount: 4, // > 3 partitions -> 1 idle standby
  });

  const idle = k.consumers.filter((c) => c.assignedPartitions.length === 0);
  assert.equal(idle.length, 1);

  k = produceKafkaLabRecord(k, { key: 'user-77', strategy: 'key_hash' });
  k = produceKafkaLabRecord(k, { key: 'user-77', strategy: 'key_hash' });

  const nonEmptyParts = k.partitions.filter((p) => p.messages.length > 0);
  assert.equal(nonEmptyParts.length, 1); // same key stays on same partition
  assert.equal(nonEmptyParts[0].messages.length, 2);

  // Poll with owning consumer
  const owner = k.consumers.find((c) => c.assignedPartitions.includes(nonEmptyParts[0].partition));
  k = pollKafkaConsumerGroup(k, owner.id);
  const updatedPart = k.partitions[nonEmptyParts[0].partition];
  assert.equal(updatedPart.groupCommittedOffset, 0);
  // Log still retains both messages non-destructively!
  assert.equal(updatedPart.messages.length, 2);

  // Rebalance when consumer pauses
  const pausedList = k.consumers.map((c) => (c.id === owner.id ? { ...c, status: 'PAUSED' } : c));
  k = rebalanceKafkaGroupMembers(k, pausedList);
  const newOwner = k.consumers.find(
    (c) => c.status === 'ACTIVE' && c.assignedPartitions.includes(nonEmptyParts[0].partition)
  );
  assert.ok(newOwner && newOwner.id !== owner.id);
});

test('Lab 6: RabbitMQ exchanges route correctly with Direct, Fanout, Topic (* / #) and Headers', () => {
  assert.equal(matchRabbitTopicPattern('order.*.paid', 'order.in.paid'), true);
  assert.equal(matchRabbitTopicPattern('order.*.paid', 'order.eu.vip.paid'), false);
  assert.equal(matchRabbitTopicPattern('order.#', 'order.eu.vip.paid'), true);
  assert.equal(matchRabbitHeaders({ region: 'in', tier: 'vip' }, { region: 'in' }, 'all'), false);
  assert.equal(matchRabbitHeaders({ region: 'in', tier: 'vip' }, { region: 'in' }, 'any'), true);

  let rmq = createRabbitMqState();
  rmq = publishRabbitMessage(rmq, {
    exchangeName: 'fanout_events',
    routingKey: 'ignored',
    payload: 'hello',
  });
  assert.equal(rmq.queues.find((q) => q.name === 'email_queue').messages.length, 1);
  assert.equal(rmq.queues.find((q) => q.name === 'analytics_queue').messages.length, 1);

  rmq = addRabbitExchange(rmq, { name: 'custom_topic', type: 'topic' });
  rmq = addRabbitQueue(rmq, { name: 'vip_billing_q' });
  rmq = addRabbitBinding(rmq, {
    exchange: 'custom_topic',
    queue: 'vip_billing_q',
    routingKey: 'vip.#.billed',
  });
  rmq = publishRabbitMessage(rmq, {
    exchangeName: 'custom_topic',
    routingKey: 'vip.eu.annual.billed',
  });
  assert.equal(rmq.queues.find((q) => q.name === 'vip_billing_q').messages.length, 1);

  rmq = consumeRabbitQueueMessage(rmq, 'vip_billing_q');
  assert.equal(rmq.queues.find((q) => q.name === 'vip_billing_q').messages.length, 0);
});

test('Lab 7: Acknowledgement protects Manual mode on crash vs Auto-Ack crash loss', () => {
  let manual = createAckLabState({ ackMode: 'manual' });
  manual = enqueueAckMessage(manual, 'Pay #1');
  manual = deliverNextAckMessage(manual);
  manual = simulateAckCrashMidWork(manual);
  assert.equal(manual.stats.lostOnCrash, 0);
  assert.equal(manual.messages[0].status, 'REQUEUED');

  manual = deliverNextAckMessage(manual);
  manual = acknowledgeAckMessage(manual, manual.messages[0].id);
  assert.equal(manual.messages[0].status, 'ACKNOWLEDGED');

  manual = enqueueAckMessage(manual, 'Bad #2');
  manual = deliverNextAckMessage(manual);
  manual = nackAckMessage(manual, 'ack-2', { requeue: false });
  assert.equal(manual.messages[1].status, 'REJECTED_DEAD');

  let auto = createAckLabState({ ackMode: 'auto' });
  auto = enqueueAckMessage(auto, 'Auto #1');
  auto = deliverNextAckMessage(auto);
  auto = simulateAckCrashMidWork(auto);
  assert.equal(auto.stats.lostOnCrash, 1);
});

test('Lab 8: Retry exhaustion isolates poison pills in DLQ and replay restores cleanly', () => {
  let dlq = createRetryDlqState({ maxRetries: 2 });
  dlq = enqueueRetryJob(dlq, { payload: 'FailJob', willFail: true, failureReason: '502 Bad Gateway' });

  // Attempt 1 fail -> retryQueue -> Main -> Attempt 2 fail -> retryQueue -> Main -> Attempt 3 exceeds 2 -> DLQ
  for (let i = 0; i < 6; i += 1) {
    dlq = stepRetryDlqPipeline(dlq);
  }
  assert.equal(dlq.dlqQueue.length, 1);
  assert.equal(dlq.dlqQueue[0].retryCount, 2);

  dlq = replayDlqJob(dlq, dlq.dlqQueue[0].id, { fixFailure: true });
  dlq = stepRetryDlqPipeline(dlq);
  assert.equal(dlq.dlqQueue.length, 0);
  assert.equal(dlq.succeededJobs.length, 1);
});

test('Lab 9: Single-queue competing consumers can invert completion order while keyed partition preserves sequence', () => {
  let unordered = createOrderingLabState({ mode: 'single_queue_multi_consumer' });
  unordered = emitOrderingBatch(unordered, 'order-1');
  unordered = stepOrderingLab(unordered);
  unordered = stepOrderingLab(unordered);
  unordered = stepOrderingLab(unordered);
  assert.equal(unordered.completionOrder[0].stepNumber, 2); // fast consumer 2 finished Paid before Created
  assert.equal(unordered.orderBroken, true);

  let ordered = createOrderingLabState({ mode: 'kafka_keyed_partitions' });
  ordered = emitOrderingBatch(ordered, 'order-1');
  ordered = stepOrderingLab(ordered);
  ordered = stepOrderingLab(ordered);
  ordered = stepOrderingLab(ordered);
  assert.deepEqual(
    ordered.completionOrder.map((e) => e.stepNumber),
    [1, 2, 3]
  );
  assert.equal(ordered.orderBroken, false);
});

test('Labs 10, 11 & 12: Replication ISR guard, Throughput model, and Backpressure lag recovery', () => {
  const degraded = evaluateBrokerCluster({
    brokers: [
      { id: 1, alive: false },
      { id: 2, alive: false },
      { id: 3, alive: true },
    ],
    replicationFactor: 3,
    minInsyncReplicas: 2,
    acks: 'all',
  });
  assert.equal(degraded.clusterCanAcceptAllWrites, false);

  const perf = computeBrokerThroughputModel({
    producerCount: 2,
    consumerCount: 6,
    partitions: 2,
    processingDelayMs: 50,
  });
  assert.equal(perf.effectiveLanes, 2);
  assert.equal(perf.idleConsumers, 4);

  let bp = createBackpressureLabState({ producerRate: 400, consumerSpeed: 100, consumerCount: 1 });
  bp = stepBackpressureTick(bp);
  bp = stepBackpressureTick(bp);
  assert.equal(bp.queueDepth, 600);
  assert.equal(bp.consumerLag, 600);
  assert.equal(bp.status, 'BACKPRESSURE');

  // Scale workers and drain cleanly
  bp = { ...bp, consumerCount: 8, consumerSpeed: 200 };
  bp = stepBackpressureTick(bp);
  assert.equal(bp.queueDepth, 0);
  assert.equal(bp.status, 'HEALTHY');
});

test('Next.js route & components exist cleanly for /labs/message-broker', () => {
  const pagePath = path.join(ROOT, 'pages', 'labs', 'message-broker.js');
  const dashPath = path.join(ROOT, 'src', 'components', 'messaging', 'MessageBrokerLabDashboard.js');
  assert.ok(fs.existsSync(pagePath));
  assert.ok(fs.existsSync(dashPath));
});
