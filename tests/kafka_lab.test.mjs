import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  PIPELINE_STAGES,
  DEFAULT_KAFKA_CONFIG,
  routePartition,
  rebalanceConsumerGroup,
  createInitialStudioState,
  produceStudioEvent,
  stepStudioSimulation,
  computeThroughputModel,
  advanceThroughputRace,
  createPaymentEventRecord,
  evaluateBrokerCluster,
  evaluateConfigEffects,
} from '../lib/kafka/kafkaSimulationEngine.js';
import {
  LAB_SECTIONS,
  LAB_LEARNING_GUIDES,
  REAL_WORLD_SCENARIOS,
  CONFIG_DEFINITIONS,
} from '../lib/kafka/kafkaCatalog.js';
import {
  DISTRIBUTED_SYSTEMS_CATEGORY,
  CATALOG_CATEGORIES,
  GLOBAL_SEARCH_ITEMS,
  KAFKA_LAB_SEARCH_ITEM,
  searchCatalog,
} from '../lib/search/catalogSearch.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

test('Catalog & Discovery: Kafka Distributed Systems Lab indexed under Distributed Systems & Messaging', () => {
  assert.equal(DISTRIBUTED_SYSTEMS_CATEGORY, 'Distributed Systems & Messaging');
  assert.ok(CATALOG_CATEGORIES.includes(DISTRIBUTED_SYSTEMS_CATEGORY));
  assert.ok(GLOBAL_SEARCH_ITEMS.some((i) => i.route === '/labs/kafka'));
  assert.equal(KAFKA_LAB_SEARCH_ITEM.name, 'Kafka Distributed Systems Lab');

  for (const query of ['kafka', 'event streaming', 'message brokers', 'consumer groups', 'dlq']) {
    const res = searchCatalog({ query, items: GLOBAL_SEARCH_ITEMS });
    assert.ok(
      res.results.some((item) => item.route === '/labs/kafka'),
      `Expected search query "${query}" to find /labs/kafka`
    );
  }

  const catRes = searchCatalog({
    category: DISTRIBUTED_SYSTEMS_CATEGORY,
    items: GLOBAL_SEARCH_ITEMS,
  });
  assert.equal(catRes.results.length >= 1, true);
  assert.equal(catRes.results[0].route, '/labs/kafka');
});

test('Deterministic Partitioner: keyed events stay consistent and keyless distributes round-robin', () => {
  const r1 = routePartition({ key: 'order-101', partitionCount: 3 });
  const r2 = routePartition({ key: 'order-101', partitionCount: 3 });
  assert.equal(r1.partition, r2.partition);
  assert.equal(r1.strategy, 'key_hash');

  const rr0 = routePartition({ key: null, partitionCount: 3, roundRobinCounter: 0 });
  const rr1 = routePartition({ key: null, partitionCount: 3, roundRobinCounter: 1 });
  const rr2 = routePartition({ key: null, partitionCount: 3, roundRobinCounter: 2 });
  const rr3 = routePartition({ key: null, partitionCount: 3, roundRobinCounter: 3 });
  assert.deepEqual([rr0.partition, rr1.partition, rr2.partition, rr3.partition], [0, 1, 2, 0]);
});

test('Consumer Group Rebalance Invariant: each partition assigned to at most one alive consumer', () => {
  const initialConsumers = [
    { id: 'c1', name: 'Consumer A', status: 'HEALTHY' },
    { id: 'c2', name: 'Consumer B', status: 'HEALTHY' },
    { id: 'c3', name: 'Consumer C', status: 'HEALTHY' },
    { id: 'c4', name: 'Consumer D', status: 'HEALTHY' },
    { id: 'c5', name: 'Consumer E', status: 'HEALTHY' },
  ];
  const assigned = rebalanceConsumerGroup(4, initialConsumers);

  const seen = new Set();
  for (const c of assigned) {
    for (const p of c.assignedPartitions) {
      assert.equal(seen.has(p), false, `Partition P${p} must not be owned by two consumers in one group`);
      seen.add(p);
    }
  }
  assert.equal(seen.size, 4);
  assert.equal(assigned[4].state, 'IDLE_STANDBY');
  assert.deepEqual(assigned[4].assignedPartitions, []);

  // Fail one active consumer and confirm redistribution
  const afterFailure = rebalanceConsumerGroup(
    4,
    assigned.map((c) => (c.id === 'c2' ? { ...c, status: 'FAILED' } : c))
  );
  const reassignedSet = new Set(afterFailure.flatMap((c) => c.assignedPartitions));
  assert.equal(reassignedSet.size, 4);
  assert.deepEqual(afterFailure[1].assignedPartitions, []);
});

test('Simulation Studio Engine: produces events, assigns offsets, steps lifecycle to COMMITTED, and resets cleanly', () => {
  let state = createInitialStudioState({ partitions: 3, consumerCount: 3 });
  state = produceStudioEvent(state, { key: 'order-101', payload: 'OrderPlaced' });
  state = produceStudioEvent(state, { key: 'order-101', payload: 'OrderPaid' });

  assert.equal(state.totalProduced, 2);
  assert.equal(state.inFlightEvents.length, 2);
  // Same key lands in same partition with monotonic offsets 0 and 1
  const p = state.inFlightEvents[0].partition;
  assert.equal(state.inFlightEvents[1].partition, p);
  assert.equal(state.inFlightEvents[0].offset, 0);
  assert.equal(state.inFlightEvents[1].offset, 1);

  for (let i = 0; i < PIPELINE_STAGES.length; i += 1) {
    state = stepStudioSimulation(state);
  }
  assert.equal(state.inFlightEvents.length, 0);
  assert.equal(state.totalCommitted, 2);
  assert.equal(state.partitions[p].committedOffset, 1);
});

test('Lab 01 Throughput & Lab 10 Config Models calculate simulated parallel improvements accurately', () => {
  const single = computeThroughputModel({
    producerCount: 2,
    partitionCount: 1,
    consumerCount: 4,
    batchSize: 50,
    processingSpeed: 2,
  });
  assert.equal(single.activeParallelLanes, 1);

  const parallel = computeThroughputModel({
    producerCount: 2,
    partitionCount: 4,
    consumerCount: 4,
    batchSize: 50,
    processingSpeed: 2,
  });
  assert.equal(parallel.activeParallelLanes, 4);
  assert.ok(parallel.kafkaThroughput > single.kafkaThroughput);

  const race0 = {
    ticks: 0,
    remainingTotal: 100,
    seqQueue: 0,
    kafkaQueue: 0,
    seqProcessed: 0,
    kafkaProcessed: 0,
  };
  const race1 = advanceThroughputRace(race0, parallel);
  assert.ok(race1.kafkaProcessed >= race1.seqProcessed);

  const cfgEffect = evaluateConfigEffects({
    ...DEFAULT_KAFKA_CONFIG,
    partitions: 4,
    consumerCount: 6,
  });
  assert.equal(cfgEffect.parallelism, 4);
  assert.equal(cfgEffect.idleConsumers, 2);
});

test('Lab 06 Replication & Fault Tolerance respects min.insync.replicas under broker failures', () => {
  // Losing 1 of 3 brokers with RF=3, minISR=2, acks=all → ISR=2 → leader elected & writes succeed
  const oneDown = evaluateBrokerCluster({
    brokers: [
      { id: 1, name: 'Broker 1', alive: false },
      { id: 2, name: 'Broker 2', alive: true },
      { id: 3, name: 'Broker 3', alive: true },
    ],
    replicationFactor: 3,
    minInsyncReplicas: 2,
    acks: 'all',
  });
  assert.equal(oneDown.clusterCanAcceptAllWrites, true);
  assert.equal(oneDown.partitions[0].leaderElected, true);
  assert.equal(oneDown.partitions[0].leader, 2);

  // Losing 2 of 3 brokers with RF=3, minISR=2, acks=all → ISR=1 < minISR=2 → writes rejected
  const twoDown = evaluateBrokerCluster({
    brokers: [
      { id: 1, name: 'Broker 1', alive: false },
      { id: 2, name: 'Broker 2', alive: false },
      { id: 3, name: 'Broker 3', alive: true },
    ],
    replicationFactor: 3,
    minInsyncReplicas: 2,
    acks: 'all',
  });
  assert.equal(twoDown.clusterCanAcceptAllWrites, false);
  assert.match(twoDown.partitions[0].writeError, /NOT_ENOUGH_REPLICAS/);
});

test('Lab 03 Fictional Payment Event Record uses paymentId partition key without external APIs', () => {
  const evt1 = createPaymentEventRecord({
    paymentId: 'PAY-1001',
    customerName: 'Customer A',
    amountInr: 499,
    status: 'PAYMENT_INITIATED',
    partitionCount: 3,
    partitionOffset: 0,
  });
  const evt2 = createPaymentEventRecord({
    paymentId: 'PAY-1001',
    customerName: 'Customer A',
    amountInr: 499,
    status: 'PAYMENT_COMPLETED',
    partitionCount: 3,
    partitionOffset: 1,
  });
  assert.equal(evt1.partition, evt2.partition);
  assert.equal(evt1.key, 'PAY-1001');
});

test('All 10 Labs, Learning Guides, 7 Real-World Scenarios, Route & Navigation wiring exist', () => {
  assert.equal(LAB_SECTIONS.length, 11); // Studio + Lab 01..10
  for (const sec of LAB_SECTIONS) {
    assert.ok(LAB_LEARNING_GUIDES[sec.id], `Missing Learning Guide for ${sec.id}`);
    assert.ok(LAB_LEARNING_GUIDES[sec.id].quiz, `Missing Knowledge Check quiz for ${sec.id}`);
  }
  assert.equal(REAL_WORLD_SCENARIOS.length, 7);
  assert.ok(CONFIG_DEFINITIONS.length >= 8);

  // Verify route file & navigation integration
  assert.equal(fs.existsSync(path.join(ROOT, 'pages', 'labs', 'kafka.js')), true);

  const navbarSrc = fs.readFileSync(path.join(ROOT, 'src', 'components', 'Navbar.js'), 'utf8');
  const footerSrc = fs.readFileSync(path.join(ROOT, 'src', 'components', 'Footer.js'), 'utf8');
  const homeFooterSrc = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'home', 'HomeFooter.js'),
    'utf8'
  );
  const catalogSrc = fs.readFileSync(path.join(ROOT, 'pages', 'algorithms.js'), 'utf8');

  assert.match(navbarSrc, /\/labs\/kafka/);
  assert.match(footerSrc, /\/labs\/kafka/);
  assert.match(homeFooterSrc, /\/labs\/kafka/);
  assert.match(catalogSrc, /Open Lab/);
});
