import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ALGORITHMS } from '../src/engine/AlgorithmRegistry.js';
import { LAB_SECTIONS } from '../lib/kafka/kafkaCatalog.js';
import { MESSAGING_LABS } from '../lib/messaging/messagingLabsCatalog.js';
import {
  PIPELINE_STAGES,
  createInitialStudioState,
  produceStudioEvent,
  stepStudioSimulation,
  routePartition,
  createPaymentEventRecord,
} from '../lib/kafka/kafkaSimulationEngine.js';
import {
  SORTING_ALGO_IDS,
  SEARCHING_ALGO_IDS,
  GRAPH_ALGO_IDS,
  resolveSortingAlgoParam,
  resolveSearchingAlgoParam,
  resolveGraphAlgoParam,
  resolveDpTabParam,
  resolveKafkaLabParam,
  resolveMessagingLabParam,
} from '../lib/navigation/deepLink.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

// =============================================================================
// 1. DEEP-LINK RESOLUTION & EDGE CASES
// =============================================================================

test('Deep-link resolvers handle valid IDs, aliases, casing, arrays, and invalid fallbacks cleanly', () => {
  // Sorting
  for (const id of SORTING_ALGO_IDS) {
    assert.equal(resolveSortingAlgoParam(id), id);
    assert.equal(resolveSortingAlgoParam(id.toUpperCase()), id);
  }
  assert.equal(resolveSortingAlgoParam(['quick']), 'quick');
  assert.equal(resolveSortingAlgoParam('nonexistent'), 'bubble');
  assert.equal(resolveSortingAlgoParam(undefined), 'bubble');

  // Searching
  for (const id of SEARCHING_ALGO_IDS) {
    assert.equal(resolveSearchingAlgoParam(id), id);
  }
  assert.equal(resolveSearchingAlgoParam('INTERPOLATION'), 'interpolation');
  assert.equal(resolveSearchingAlgoParam('unknown'), 'binary');

  // Graphs (including registry alias bellman_ford -> bellman)
  for (const id of GRAPH_ALGO_IDS) {
    assert.equal(resolveGraphAlgoParam(id), id);
  }
  assert.equal(resolveGraphAlgoParam('bellman_ford'), 'bellman');
  assert.equal(resolveGraphAlgoParam('topological_sort'), 'topological');
  assert.equal(resolveGraphAlgoParam('invalid_graph'), 'dijkstra');

  // Dynamic Programming (including registry alias coin_change -> coin)
  assert.equal(resolveDpTabParam('knapsack'), 'knapsack');
  assert.equal(resolveDpTabParam('coin_change'), 'coin');
  assert.equal(resolveDpTabParam('coin'), 'coin');
  assert.equal(resolveDpTabParam('lcs'), 'lcs');
  assert.equal(resolveDpTabParam('unknown'), 'knapsack');

  // Kafka & Message Broker Labs
  const kafkaIds = LAB_SECTIONS.map((s) => s.id);
  for (const id of kafkaIds) {
    assert.equal(resolveKafkaLabParam(id, kafkaIds), id);
  }
  assert.equal(resolveKafkaLabParam('lab-999', kafkaIds), 'studio');

  assert.equal(resolveMessagingLabParam('rabbitmq-exchanges', MESSAGING_LABS), 'rabbitmq-exchanges');
  assert.equal(resolveMessagingLabParam('6', MESSAGING_LABS), 'rabbitmq-exchanges');
  assert.equal(resolveMessagingLabParam('12', MESSAGING_LABS), 'backpressure-lag');
  assert.equal(resolveMessagingLabParam('999', MESSAGING_LABS), null);
  assert.equal(resolveMessagingLabParam('', MESSAGING_LABS), null);
});

test('AlgorithmRegistry deep-link query params resolve to supported visualizer states', () => {
  for (const algo of ALGORITHMS) {
    const [base, queryString] = algo.route.split('?');
    if (!queryString) continue;
    const params = new URLSearchParams(queryString);
    const paramAlgo = params.get('algo');
    if (!paramAlgo) continue;

    if (base === '/sorting') {
      assert.equal(resolveSortingAlgoParam(paramAlgo), paramAlgo);
    } else if (base === '/data-structures/searching') {
      assert.equal(resolveSearchingAlgoParam(paramAlgo), paramAlgo);
    } else if (base === '/graphs') {
      const resolved = resolveGraphAlgoParam(paramAlgo, '');
      assert.ok(GRAPH_ALGO_IDS.includes(resolved), `Graph deep-link ${algo.route} must resolve`);
    } else if (base === '/dynamic-programming') {
      const resolved = resolveDpTabParam(paramAlgo, '');
      assert.ok(['knapsack', 'coin', 'lcs'].includes(resolved), `DP deep-link ${algo.route} must resolve`);
    } else if (base === '/strings') {
      assert.equal(paramAlgo, 'kmp');
    } else if (base === '/backtracking') {
      assert.equal(paramAlgo, 'n_queens');
    }
  }
});

// =============================================================================
// 2. ADVERTISED FEATURE CONSISTENCY (AVL, RABIN-KARP, SUDOKU)
// =============================================================================

test('Navigation, Registry, and Lab pages do not falsely advertise unimplemented AVL, Rabin-Karp, or Sudoku visualizers', () => {
  const ids = ALGORITHMS.map((a) => a.id);
  assert.equal(ids.includes('rabin_karp'), false);
  assert.equal(ids.includes('sudoku'), false);
  assert.equal(ids.includes('avl'), false);

  const navbarSrc = fs.readFileSync(path.join(ROOT, 'src/components/Navbar.js'), 'utf8');
  assert.doesNotMatch(navbarSrc, /BST & AVL/);
  assert.doesNotMatch(navbarSrc, /KMP & Rabin-Karp/);
  assert.doesNotMatch(navbarSrc, /N-Queens & Sudoku/);
  assert.match(navbarSrc, /BST & Traversals/);
  assert.match(navbarSrc, /KMP Pattern Search/);
  assert.match(navbarSrc, /N-Queens Solver/);

  const treesPageSrc = fs.readFileSync(path.join(ROOT, 'pages/trees.js'), 'utf8');
  assert.doesNotMatch(treesPageSrc, /AVL balancing/i);

  const stringsSrc = fs.readFileSync(path.join(ROOT, 'pages/strings.js'), 'utf8');
  assert.match(stringsSrc, /requestedAlgo === 'rabin_karp'/);
  assert.match(stringsSrc, /useRouter/);

  const backtrackingSrc = fs.readFileSync(path.join(ROOT, 'pages/backtracking.js'), 'utf8');
  assert.match(backtrackingSrc, /requestedAlgo === 'sudoku'/);
  assert.match(backtrackingSrc, /useRouter/);
});

// =============================================================================
// 3. KAFKA OFFSET & COMPLETION CONSISTENCY
// =============================================================================

test('Kafka Studio Engine: offsets advance uniquely per partition, messages commit once, and reset clears state', () => {
  let state = createInitialStudioState({ partitions: 3, consumerCount: 3 });

  // Produce 6 events across mixed keys and keyless round-robin
  const keys = ['pay-a', 'pay-b', null, 'pay-a', 'pay-c', null];
  for (let i = 0; i < keys.length; i += 1) {
    state = produceStudioEvent(state, { key: keys[i], payload: `Evt-${i}` });
  }
  assert.equal(state.totalProduced, 6);
  assert.equal(state.inFlightEvents.length, 6);

  // Verify strict 0..N-1 contiguous offsets per partition
  for (const p of state.partitions) {
    assert.deepEqual(
      p.messages.map((m) => m.offset),
      Array.from({ length: p.messages.length }, (_, idx) => idx)
    );
    assert.equal(p.nextOffset, p.messages.length);
  }

  // Advance full lifecycle and verify no extra completion on extra ticks
  for (let s = 0; s < PIPELINE_STAGES.length + 3; s += 1) {
    state = stepStudioSimulation(state);
  }
  assert.equal(state.inFlightEvents.length, 0);
  assert.equal(state.totalCommitted, 6);
  for (const m of state.eventLog) {
    assert.equal(m.status, 'COMMITTED');
    const committedSteps = m.lifecycle.filter((l) => l.stage === 'OFFSET_COMMITTED');
    assert.equal(committedSteps.length, 1, 'Each message must commit strictly once');
  }

  // Reset restores clean initial state
  const resetState = createInitialStudioState(state.config);
  assert.equal(resetState.totalProduced, 0);
  assert.equal(resetState.totalCommitted, 0);
  assert.ok(resetState.partitions.every((p) => p.nextOffset === 0 && p.committedOffset === -1));
});

test('Kafka Lab 03 & Lab 07 contracts: payment partition offsets sync with routePartition and timers/idempotency refs clean up', () => {
  // Verify partition routing matches createPaymentEventRecord partition deterministically
  const routing = routePartition({ key: 'PAY-1001', partitionCount: 3 });
  const rec = createPaymentEventRecord({
    paymentId: 'PAY-1001',
    customerName: 'Customer A',
    amountInr: 499,
    partitionCount: 3,
    partitionOffset: 0,
  });
  assert.equal(rec.partition, routing.partition);

  const paySrc = fs.readFileSync(path.join(ROOT, 'src/components/kafka/labs/LabPaymentSection.js'), 'utf8');
  assert.match(paySrc, /const routing = routePartition\(\{ key: paymentId, partitionCount: 3 \}\)/);
  assert.match(paySrc, /offsetCountersRef\.current\[routing\.partition\]/);
  assert.match(paySrc, /seenCompletedRef/);
  assert.match(paySrc, /timersRef/);
  assert.doesNotMatch(paySrc, /wasCompleted \|\| true/);
  assert.doesNotMatch(paySrc, /offsetCountersRef\.current\[num % 3\]/);

  const offsetSrc = fs.readFileSync(path.join(ROOT, 'src/components/kafka/labs/LabOffsetsSection.js'), 'utf8');
  assert.match(offsetSrc, /commitMode === 'auto' \|\| semantics === 'at_most_once'/);
});

// =============================================================================
// 4. DEEP-LINK WIRING CONTRACTS ACROSS VISUALIZERS & LABS
// =============================================================================

test('All visualizer and distributed-lab dashboards wire deep-link router sync cleanly', () => {
  const wiredFiles = [
    ['src/pages/SortingVisualizer.js', /resolveSortingAlgoParam/],
    ['src/components/sorting/SortingStudioPro.js', /resolveSortingAlgoParam/],
    ['src/pages/GraphVisualizer.js', /resolveGraphAlgoParam/],
    ['src/data-structures/visualizers/SearchingVisualizer.js', /resolveSearchingAlgoParam/],
    ['pages/dynamic-programming.js', /resolveDpTabParam/],
    ['src/components/kafka/KafkaLabDashboard.js', /resolveKafkaLabParam/],
    ['src/components/messaging/MessageBrokerLabDashboard.js', /resolveMessagingLabParam/],
  ];

  for (const [relPath, pattern] of wiredFiles) {
    const src = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    assert.match(src, /useRouter/, `${relPath} must use Next useRouter`);
    assert.match(src, /router\.isReady/, `${relPath} must guard on router.isReady`);
    assert.match(src, pattern, `${relPath} must resolve URL params via deepLink helper`);
  }
});
