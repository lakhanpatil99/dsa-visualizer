/**
 * AlgoMania Verified Lab Context Retriever
 * Retrieves grounded, implementation-verified context directly from existing
 * educational catalogs and algorithm metadata without duplicating copy or
 * inventing unimplemented interactive features.
 */

import { EDUCATION_GUIDES, TOPIC_OVERRIDES } from '../education/guidesCatalog.js';
import { LAB_SECTIONS, LAB_LEARNING_GUIDES, REAL_WORLD_SCENARIOS } from '../kafka/kafkaCatalog.js';
import { MESSAGING_LABS } from '../messaging/messagingLabsCatalog.js';
import { ALGORITHMS } from '../../src/engine/AlgorithmRegistry.js';

export const KNOWLEDGE_STATUS = Object.freeze({
  IMPLEMENTED_AND_VERIFIED: 'IMPLEMENTED_AND_VERIFIED',
  CONCEPTUALLY_REPRESENTED: 'CONCEPTUALLY_REPRESENTED',
  TEXT_ONLY: 'TEXT_ONLY',
  NOT_IMPLEMENTED: 'NOT_IMPLEMENTED',
  UNKNOWN_OR_UNVERIFIED: 'UNKNOWN_OR_UNVERIFIED',
});

const ROUTE_DOMAIN_HINTS = [
  { prefix: '/labs/kafka', domain: 'kafka' },
  { prefix: '/labs/message-broker', domain: 'messaging' },
  { prefix: '/sorting', domain: 'sorting' },
  { prefix: '/compare', domain: 'compare' },
  { prefix: '/app', domain: 'workspace' },
  { prefix: '/data-structures/searching', domain: 'searching' },
  { prefix: '/graphs/route-lab', domain: 'graphs' },
  { prefix: '/graphs', domain: 'graphs' },
  { prefix: '/trees', domain: 'trees' },
  { prefix: '/dynamic-programming', domain: 'dp' },
  { prefix: '/strings', domain: 'strings' },
  { prefix: '/backtracking', domain: 'backtracking' },
  { prefix: '/data-structures/stack', domain: 'stack' },
  { prefix: '/data-structures/queue', domain: 'queue' },
  { prefix: '/data-structures/linked-list', domain: 'linked-list' },
  { prefix: '/data-structures/heap', domain: 'heap' },
  { prefix: '/data-structures/hash-table', domain: 'hash-table' },
  { prefix: '/system-design-notes', domain: 'redis' },
];

const VERIFIED_TOPIC_ENTRIES = [
  {
    id: 'kafka-offsets-commits',
    domain: 'kafka',
    keywords: ['offset', 'offsets', 'commit', 'commits', 'logendoffset', 'readposition', 'committedoffset', 'replay', 'at-least-once', 'at-most-once', 'exactly-once', 'crash', 'consumer offset'],
    route: '/labs/kafka?lab=lab-07',
    status: KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED,
    buildContext: () => {
      const guide = LAB_LEARNING_GUIDES['lab-07'];
      return [
        `Kafka Lab 07 — ${guide.title} (/labs/kafka?lab=lab-07) [${KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED} — Client-side educational simulation, not a live broker]:`,
        `- UI Timeline State (LabOffsetsSection.js): separates \`logEndOffset\` (latest appended offset), \`readPosition\` (current consumer read cursor), and \`committedOffset\` (saved checkpoint).`,
        `- Modes & Controls: supports \`Auto-Commit\` vs \`Manual Commit\`, Commit Offset action, Simulate Consumer Crash, Restart Consumer, Replay from Offset 0, and delivery semantics (\`at-most-once\`, \`at-least-once\`, conceptual \`exactly-once\`).`,
        `- Behavior: ${guide.whatHappens} ${guide.technicalDetails}`,
      ].join('\n');
    },
  },
  {
    id: 'kafka-partitions-keys',
    domain: 'kafka',
    keywords: ['kafka', 'partition', 'partitions', 'topic', 'topics', 'producer', 'key', 'murmur', 'hash', 'order', 'ordering', 'round-robin', 'broker', 'brokers', 'throughput', 'zero-copy', 'sendfile', 'page cache', 'batch', 'linger'],
    route: '/labs/kafka',
    status: KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED,
    buildContext: () => {
      const studio = LAB_LEARNING_GUIDES.studio;
      const lab01 = LAB_LEARNING_GUIDES['lab-01'];
      const lab02 = LAB_LEARNING_GUIDES['lab-02'];
      return [
        `Kafka Distributed Systems Lab (/labs/kafka — 10 labs + Studio) [${KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED} — Browser simulation]:`,
        `- Partition Routing (${LAB_SECTIONS[2].shortTitle}): ${lab02.whatHappens} ${lab02.technicalDetails}`,
        `- Throughput & Internals (${LAB_SECTIONS[1].shortTitle}): ${lab01.whatHappens} Concepts like Sequential Disk I/O, OS Page Cache, and Zero-Copy (\`sendfile\`) are ${KNOWLEDGE_STATUS.CONCEPTUALLY_REPRESENTED} in explanations and deterministic lab-10 sliders (${studio.technicalDetails}).`,
      ].join('\n');
    },
  },
  {
    id: 'kafka-consumer-groups-replication-dlq',
    domain: 'kafka',
    keywords: ['consumer group', 'consumer groups', 'rebalance', 'rebalancing', 'replication', 'replica', 'isr', 'leader', 'follower', 'min.insync.replicas', 'acks', 'dlq', 'dead letter', 'dead-letter', 'retry', 'backoff', 'zomato', 'food delivery', 'scenario', 'real-world example'],
    route: '/labs/kafka?lab=lab-05',
    status: KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED,
    buildContext: () => {
      const lab05 = LAB_LEARNING_GUIDES['lab-05'];
      const lab06 = LAB_LEARNING_GUIDES['lab-06'];
      const lab08 = LAB_LEARNING_GUIDES['lab-08'];
      const lab09 = LAB_LEARNING_GUIDES['lab-09'];
      const scenarioCount = REAL_WORLD_SCENARIOS.length;
      return [
        `Kafka Consumer Groups, Replication, Retries & Real-World Scenarios (/labs/kafka) [${KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED} — Browser simulation]:`,
        `- Lab 05 (${lab05.title}): Each partition is assigned to at most one consumer inside a single consumer group; parallel groups maintain independent offsets.`,
        `- Lab 06 (${lab06.title}): ${lab06.technicalDetails}`,
        `- Lab 08 (${lab08.title}): ${lab08.whatHappens}`,
        `- Lab 09 (${lab09.title}): Includes ${scenarioCount} fictional event-streaming scenarios (Food Delivery, Zomato-Style Events, E-Commerce, Banking, Ride-Booking, Notifications, Analytics) with zero live microservice connections.`,
      ].join('\n');
    },
  },
  {
    id: 'message-broker-queue',
    domain: 'messaging',
    keywords: ['message broker', 'rabbitmq', 'exchange', 'exchanges', 'direct exchange', 'fanout', 'topic exchange', 'routing key', 'binding', 'fifo queue', 'ack', 'acknowledgement', 'backpressure', 'consumer lag', 'broker'],
    route: '/labs/message-broker',
    status: KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED,
    buildContext: () => {
      const queueLab = MESSAGING_LABS.find((l) => l.id === 'queue-fundamentals');
      const rabbitLab = MESSAGING_LABS.find((l) => l.id === 'rabbitmq-exchanges');
      const dlqLab = MESSAGING_LABS.find((l) => l.id === 'retry-dlq');
      const ackLab = MESSAGING_LABS.find((l) => l.id === 'message-acknowledgement');
      return [
        `Message Broker & Queue Visualizer (/labs/message-broker — ${MESSAGING_LABS.length} labs) [${KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED} — Browser simulation, no live RabbitMQ/Kafka server]:`,
        `- Verified Route: /labs/message-broker (note: there is no separate /labs/message-broker-queue page route).`,
        `- Queue Fundamentals: ${queueLab?.shortDescription || ''}`,
        `- RabbitMQ Exchanges (${rabbitLab?.title || 'Exchanges'}): ${rabbitLab?.shortDescription || ''} (${rabbitLab?.learningGuide?.internals || ''})`,
        `- Acknowledgements & Retries/DLQ: ${ackLab?.shortDescription || ''} / ${dlqLab?.shortDescription || ''}`,
      ].join('\n');
    },
  },
  {
    id: 'redis-scope',
    domain: 'redis',
    keywords: ['redis', 'cache', 'caching', 'cache hit', 'cache miss', 'ttl', 'eviction', 'lru', 'lfu', 'in-memory', 'sorted set', 'pub/sub', 'pubsub'],
    route: '/system-design-notes',
    status: KNOWLEDGE_STATUS.CONCEPTUALLY_REPRESENTED,
    buildContext: () => {
      const redisGuide = EDUCATION_GUIDES.redis;
      return [
        `Redis Scope Disclosure [${KNOWLEDGE_STATUS.NOT_IMPLEMENTED} as standalone interactive simulator; ${KNOWLEDGE_STATUS.CONCEPTUALLY_REPRESENTED} & ${KNOWLEDGE_STATUS.TEXT_ONLY} in System Design Notes Ch. 03 and Kafka Lab 04]:`,
        `- IMPORTANT TRUTH: AlgoMania does NOT currently have a \`/labs/redis\` interactive Redis server simulator. Never claim a live or interactive Redis simulator exists here.`,
        `- Verified educational reference: ${redisGuide.introduction.whatItIs} ${redisGuide.theory.mechanics}`,
        `- Available reading/comparison routes: System Design Notes (\`/system-design-notes\`) and Kafka Lab 04 (\`/labs/kafka?lab=lab-04\`).`,
      ].join('\n');
    },
  },
  {
    id: 'trees-bst-avl',
    domain: 'trees',
    keywords: ['tree', 'trees', 'bst', 'binary search tree', 'avl', 'rotation', 'rotations', 'red-black', 'b+ tree', 'inorder', 'in-order', 'preorder', 'postorder', 'level order', 'traversal', 'traversals'],
    route: '/trees',
    status: KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED,
    buildContext: () => {
      const g = EDUCATION_GUIDES.trees;
      return [
        `Trees Visualizer (/trees) [${KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED} for Unbalanced BST & Traversals]:`,
        `- Supported interactively: Unbalanced Binary Search Tree insertion and 4 traversals (In-Order, Pre-Order, Post-Order, Level-Order).`,
        `- LIMITATION (${KNOWLEDGE_STATUS.NOT_IMPLEMENTED}): ${g.simulationNote} AVL auto-rotations, BST node deletion, and Red-Black rebalancing are NOT implemented in the interactive /trees UI.`,
      ].join('\n');
    },
  },
  {
    id: 'strings-kmp-rabin-karp',
    domain: 'strings',
    keywords: ['string', 'strings', 'kmp', 'knuth-morris-pratt', 'lps', 'prefix table', 'rabin-karp', 'rabin karp', 'rolling hash', 'pattern matching'],
    route: '/strings',
    status: KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED,
    buildContext: () => {
      const g = EDUCATION_GUIDES.strings;
      return [
        `String Matching Visualizer (/strings) [${KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED} for KMP]:`,
        `- Supported interactively: KMP Pattern Matching & Prefix (π/LPS) table (${g.summary}).`,
        `- LIMITATION (${KNOWLEDGE_STATUS.NOT_IMPLEMENTED}): Rabin-Karp interactive visualization is NOT currently implemented in /strings (only KMP is runnable).`,
      ].join('\n');
    },
  },
  {
    id: 'backtracking-nqueens-sudoku',
    domain: 'backtracking',
    keywords: ['backtracking', 'n-queens', 'n queens', 'queens', 'sudoku', 'constraint pruning'],
    route: '/backtracking',
    status: KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED,
    buildContext: () => {
      const g = EDUCATION_GUIDES.backtracking;
      return [
        `Backtracking Visualizer (/backtracking) [${KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED} for N-Queens]:`,
        `- Supported interactively: N-Queens constraint pruning (${g.summary}).`,
        `- LIMITATION (${KNOWLEDGE_STATUS.NOT_IMPLEMENTED}): Interactive Sudoku Solver visualization is NOT currently implemented in /backtracking.`,
      ].join('\n');
    },
  },
  {
    id: 'sorting-algorithms',
    domain: 'sorting',
    keywords: ['sort', 'sorting', 'bubble', 'selection', 'insertion', 'merge', 'quick', 'quicksort', 'mergesort', 'heap sort', 'counting', 'radix', 'shell', 'comparison', 'comparisons', 'swap', 'swaps', 'step counter'],
    route: '/sorting',
    status: KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED,
    buildContext: () => {
      const g = EDUCATION_GUIDES.sorting;
      const sortAlgos = ALGORITHMS.filter((a) => a.category === 'Sorting').map((a) => `${a.name} (${a.timeComplexity.average}, space ${a.spaceComplexity})`).join(', ');
      return [
        `Sorting Visualizer (/sorting) [${KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED}]:`,
        `- 9 Implemented Algorithms: ${sortAlgos}.`,
        `- Counter Mechanics (Phase-A verified): ${g.theory.mechanics} Counting Sort & Radix Sort support negative integers cleanly via min-value offset shifting.`,
        `- Related routes: /compare for side-by-side comparison and /app for Sorting Studio Pro multi-view workspace.`,
      ].join('\n');
    },
  },
  {
    id: 'sorting-workspace-app',
    domain: 'workspace',
    keywords: ['workspace', 'app workspace', 'sorting studio', 'studio pro', 'bars & arcs', 'scatter', 'heat spectrum', '9-algo race', 'algo race'],
    route: '/app',
    status: KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED,
    buildContext: () => {
      const g = EDUCATION_GUIDES.sorting;
      return [
        `Sorting Studio Pro Workspace (/app) [${KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED}]:`,
        `- Multi-mode interactive workspace featuring Bars & Arcs, Scatter Nodes, Heat Spectrum, and the 9-Algo Race across 5 presets plus custom array input.`,
        `- Verified Counter Semantics: ${g.theory.mechanics}`,
      ].join('\n');
    },
  },
  {
    id: 'sorting-compare',
    domain: 'compare',
    keywords: ['compare', 'side by side', 'side-by-side', 'comparison mode', 'compare sorting'],
    route: '/compare',
    status: KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED,
    buildContext: () => {
      const g = EDUCATION_GUIDES.compare || EDUCATION_GUIDES.sorting;
      return [
        `Side-by-Side Sorting Comparison (/compare) [${KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED}]:`,
        `- Lets learners run any two of the 9 sorting algorithms simultaneously over identical input presets with independent comparison, swap, and step counters.`,
        `- Summary: ${g.summary}`,
      ].join('\n');
    },
  },
  {
    id: 'searching-algorithms',
    domain: 'searching',
    keywords: ['search', 'searching', 'linear search', 'binary search', 'jump search', 'interpolation search', 'lower bound', 'mid'],
    route: '/data-structures/searching',
    status: KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED,
    buildContext: () => {
      const g = EDUCATION_GUIDES.searching;
      const searchAlgos = ALGORITHMS.filter((a) => a.category === 'Searching').map((a) => `${a.name} (${a.timeComplexity.average})`).join(', ');
      return [
        `Searching Lab (/data-structures/searching) [${KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED}]:`,
        `- Implemented Algorithms: ${searchAlgos}.`,
        `- Verified Details: ${g.summary} Binary Search, Jump Search, and Interpolation Search require ascending sorted arrays. Interpolation Search runs O(log log n) average / O(n) worst and guards against zero denominator when \`arr[high] === arr[low]\`.`,
      ].join('\n');
    },
  },
  {
    id: 'graphs-and-route-lab',
    domain: 'graphs',
    keywords: ['graph', 'graphs', 'bfs', 'breadth first', 'dfs', 'depth first', 'dijkstra', 'bellman', 'bellman-ford', 'kruskal', 'mst', 'topological', 'a*', 'astar', 'route lab', 'shortest path'],
    route: '/graphs',
    status: KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED,
    buildContext: () => {
      const g = EDUCATION_GUIDES.graphs;
      const r = EDUCATION_GUIDES.routelab;
      const graphAlgos = ALGORITHMS.filter((a) => a.category === 'Graphs').map((a) => `${a.name} (${a.route})`).join(', ');
      return [
        `Graphs Visualizer (/graphs) & Route Lab (/graphs/route-lab) [${KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED}]:`,
        `- Implemented Algorithms: ${graphAlgos}.`,
        `- Graphs Guide (/graphs): ${g.summary} ${TOPIC_OVERRIDES.graphs?.bfs?.complexityHint || ''}`,
        `- Route Lab (/graphs/route-lab): ${r.summary} Demonstrates interactive A* and pathfinding on weighted grid/route maps.`,
      ].join('\n');
    },
  },
  {
    id: 'dynamic-programming',
    domain: 'dp',
    keywords: ['dynamic programming', 'dp', 'knapsack', '0/1 knapsack', 'coin change', 'lcs', 'longest common subsequence', 'memoization', 'tabulation'],
    route: '/dynamic-programming',
    status: KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED,
    buildContext: () => {
      const g = EDUCATION_GUIDES.dp;
      return [
        `Dynamic Programming Visualizer (/dynamic-programming) [${KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED}]:`,
        `- Implemented Problems: 0/1 Knapsack, Coin Change, Longest Common Subsequence (LCS).`,
        `- Summary: ${g.summary}`,
      ].join('\n');
    },
  },
  {
    id: 'ds-stack',
    domain: 'stack',
    keywords: ['stack', 'lifo', 'push', 'pop', 'peek', 'call stack'],
    route: '/data-structures/stack',
    status: KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED,
    buildContext: () => {
      const g = EDUCATION_GUIDES.stack;
      return [
        `Stack Visualizer (/data-structures/stack) [${KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED}]:`,
        `- ${g.title} (${g.complexityHint}): ${g.summary}`,
        `- Mechanics: Supports interactive Push, Pop, Peek, and Reset with LIFO top-of-stack visualization.`,
      ].join('\n');
    },
  },
  {
    id: 'ds-queue',
    domain: 'queue',
    keywords: ['queue', 'fifo', 'enqueue', 'dequeue', 'front', 'rear', 'circular queue'],
    route: '/data-structures/queue',
    status: KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED,
    buildContext: () => {
      const g = EDUCATION_GUIDES.queue;
      return [
        `Queue Visualizer (/data-structures/queue) [${KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED}]:`,
        `- ${g.title} (${g.complexityHint}): ${g.summary}`,
        `- Mechanics: Supports interactive Enqueue, Dequeue, Peek/Front, and Reset with FIFO head/tail pointers.`,
      ].join('\n');
    },
  },
  {
    id: 'ds-linked-list',
    domain: 'linked-list',
    keywords: ['linked list', 'singly', 'doubly', 'circular', 'pointer', 'head pointer', 'tail pointer'],
    route: '/data-structures/linked-list',
    status: KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED,
    buildContext: () => {
      const g = EDUCATION_GUIDES['linked-list'];
      return [
        `Linked List Visualizer (/data-structures/linked-list) [${KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED}]:`,
        `- ${g.title} (${g.complexityHint}): ${g.summary}`,
        `- Modes Supported: Singly, Doubly (\`prev\`/\`next\`), and Circular Linked List topologies with step-by-step traversal and insertion/deletion.`,
      ].join('\n');
    },
  },
  {
    id: 'ds-heap',
    domain: 'heap',
    keywords: ['heap', 'binary heap', 'min heap', 'max heap', 'priority queue', 'heapify', 'bubble up', 'sink down'],
    route: '/data-structures/heap',
    status: KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED,
    buildContext: () => {
      const g = EDUCATION_GUIDES.heap;
      return [
        `Binary Heap Visualizer (/data-structures/heap) [${KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED}]:`,
        `- ${g.title} (${g.complexityHint}): ${g.summary}`,
        `- Mechanics: Supports Min-Heap / Max-Heap insert, extract-root, array-to-tree parent/child indexing, and heapify swaps.`,
      ].join('\n');
    },
  },
  {
    id: 'ds-hash-table',
    domain: 'hash-table',
    keywords: ['hash table', 'hashing', 'chaining', 'collision', 'collisions', 'hash function', 'bucket', 'buckets', 'load factor'],
    route: '/data-structures/hash-table',
    status: KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED,
    buildContext: () => {
      const g = EDUCATION_GUIDES['hash-table'];
      return [
        `Hash Table Visualizer (/data-structures/hash-table) [${KNOWLEDGE_STATUS.IMPLEMENTED_AND_VERIFIED}]:`,
        `- ${g.title} (${g.complexityHint}): ${g.summary}`,
        `- Mechanics: Demonstrates modulo bucket mapping and collision handling cleanly in the browser.`,
      ].join('\n');
    },
  },
];

function inferDomainFromPath(currentPath) {
  if (typeof currentPath !== 'string' || !currentPath) return null;
  const hit = ROUTE_DOMAIN_HINTS.find((item) => currentPath.startsWith(item.prefix));
  return hit ? hit.domain : null;
}

function collectHistoryText(history) {
  if (!Array.isArray(history)) return '';
  return history
    .slice(-4)
    .map((m) => (typeof m?.text === 'string' ? m.text : typeof m?.content === 'string' ? m.content : ''))
    .join(' ')
    .toLowerCase();
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesKeyword(haystack, keyword) {
  if (!haystack || !keyword) return false;
  // Require word boundaries so short acronyms like "dp" do not match inside "udp",
  // and "ack" does not match inside "knapsack", "backtracking", or "stack".
  const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(keyword)}(?:$|[^a-z0-9])`, 'i');
  return pattern.test(haystack);
}

/**
 * Retrieves compact, verified educational & capability context relevant to the query.
 */
export function retrieveLabContext({ query = '', currentPath = '/', history = [], maxEntries = 3 } = {}) {
  const qLower = String(query || '').toLowerCase();
  const historyLower = collectHistoryText(history);
  const pathDomain = inferDomainFromPath(currentPath);

  const scored = VERIFIED_TOPIC_ENTRIES.map((entry) => {
    let score = 0;
    for (const kw of entry.keywords) {
      if (matchesKeyword(qLower, kw)) {
        score += kw.includes(' ') ? 3.5 : 2;
      } else if (historyLower && matchesKeyword(historyLower, kw)) {
        score += 0.6;
      }
    }
    if (pathDomain && entry.domain === pathDomain && score === 0) {
      // Context boost for generic queries inside a specific lab route (e.g. "/app" or "/labs/kafka")
      const isGenericFollowUp = /\b(this|it|lab|workspace|visualizations?|here|offset|partition|step|node|sort|search|tree|heap|queue|compare)\b/.test(qLower);
      if (isGenericFollowUp) {
        score += 1.25;
      }
    }
    return { entry, score };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxEntries);

  if (scored.length === 0) {
    return {
      matched: false,
      primaryDomain: pathDomain,
      entries: [],
      promptContext: '',
    };
  }

  const entries = scored.map(({ entry }) => ({
    id: entry.id,
    domain: entry.domain,
    route: entry.route,
    status: entry.status,
    context: entry.buildContext(),
  }));

  const combined = entries.map((e) => e.context).join('\n\n').slice(0, 2800);

  return {
    matched: true,
    primaryDomain: entries[0].domain,
    entries,
    promptContext: combined,
  };
}
