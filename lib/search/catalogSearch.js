import { ALGORITHMS, ALGORITHM_CATEGORIES } from '../../src/engine/AlgorithmRegistry.js';
import { isSystemDesignLabEnabled } from '../system-design/featureFlag.js';
import { PAID_SEARCH_ITEM_IDS } from '../platform/appShell.js';

export const DISTRIBUTED_SYSTEMS_CATEGORY = 'Distributed Systems & Messaging';

export const KAFKA_LAB_SEARCH_ITEM = Object.freeze({
  id: 'kafka_distributed_lab',
  name: 'Kafka Distributed Systems Lab',
  subtitle: 'Understand how real-world distributed event streaming systems work.',
  category: DISTRIBUTED_SYSTEMS_CATEGORY,
  paradigm: 'Event Streaming',
  difficulty: 'Interactive Lab',
  timeComplexity: { best: '10 Interactive Labs', average: 'Live Simulation', worst: 'Broker Failover' },
  spaceComplexity: 'Distributed Log',
  route: '/labs/kafka',
  tags: [
    'Apache Kafka',
    'Event Streaming',
    'Message Brokers',
    'Distributed Systems',
    'High Throughput',
    'Consumer Groups',
    'kafka',
    'partitions',
    'offsets',
    'replication',
    'dlq',
  ],
  description:
    'Explore how millions of events move through distributed systems. Produce messages, distribute them across partitions, observe consumer groups, trigger failures, and understand Kafka’s architecture through live simulations.',
});

export const MESSAGE_BROKER_LAB_SEARCH_ITEM = Object.freeze({
  id: 'message_broker_queue_lab',
  name: 'Message Broker & Queue Visualizer',
  subtitle: 'Understand how modern distributed applications communicate through message brokers, queues, producers, consumers, topics, partitions and event streaming.',
  category: DISTRIBUTED_SYSTEMS_CATEGORY,
  paradigm: 'Messaging & Queues',
  difficulty: 'Interactive Lab',
  timeComplexity: { best: '12 Interactive Labs', average: 'RabbitMQ + Kafka', worst: 'DLQ & Backpressure' },
  spaceComplexity: 'Broker & Queue Sim',
  route: '/labs/message-broker',
  tags: [
    'Message Broker',
    'Message Queue',
    'RabbitMQ',
    'Exchanges',
    'Bindings',
    'Direct Exchange',
    'Fanout Exchange',
    'Topic Exchange',
    'Headers Exchange',
    'Acknowledgement',
    'Dead Letter Queue',
    'Backpressure',
    'Consumer Lag',
    'Apache Kafka',
    'Partitions',
    'Consumer Groups',
    'Distributed Systems',
  ],
  description:
    '12 interactive simulations covering Message Queues, Producer-Consumer scaling, Kafka Architecture & Consumer Groups, RabbitMQ Exchanges & Bindings, Acknowledgements, Retries/DLQ, Message Ordering, Replication & Backpressure.',
});

export const SYSTEM_DESIGN_LAB_SEARCH_ITEM = Object.freeze({
  id: 'system_design_interactive_lab',
  name: 'System Design Lab (HLD & LLD)',
  subtitle: 'Interactive n8n-style architecture canvas with instant validation.',
  category: 'System Design',
  paradigm: 'HLD & LLD',
  difficulty: '23 HLD · 5 LLD',
  timeComplexity: { best: '23 HLD Labs', average: '5 LLD Labs', worst: 'Instant Checks' },
  spaceComplexity: 'Interactive Studio',
  route: '/labs/system-design',
  tags: [
    'system design',
    'system design lab',
    'hld',
    'lld',
    'url shortener',
    'rate limiter',
    'whatsapp chat',
    'parking lot',
    'architecture canvas',
    'redis',
    'kafka',
    'microservices',
  ],
  description:
    'Design 23 HLD architectures and 5 OOP LLD systems on a drag-and-connect canvas with deterministic rule feedback and animated request walkthroughs.',
});

export const SYSTEM_DESIGN_SEARCH_ITEM = Object.freeze({
  id: 'system_design_notes',
  name: 'Master System Design Playbook (Notes)',
  category: 'System Design',
  paradigm: 'Architecture',
  difficulty: 'PREMIUM · ₹15',
  timeComplexity: { best: '10 Chapters', average: '40 Pages', worst: '35+ Q&As' },
  spaceComplexity: 'PDF Download',
  route: '/system-design-notes',
  tags: [
    'system design',
    'system design notes',
    'notes',
    'playbook',
    'pdf',
    'high load',
    'redis',
    'kafka',
    'dynamodb',
    'vector db',
    'load balancer',
    'cdn',
    'premium',
  ],
  description:
    'Learn how real-world scalable systems are designed, architected, and engineered — 1M likes/min, Redis, Kafka, DynamoDB, Vector DBs, and mock interviews.',
});

export const COLD_EMAIL_SEARCH_ITEM = Object.freeze({
  id: 'outreach_tracker_xlsx',
  name: 'Cold Email & Outreach Tracker (XLSX)',
  category: 'Career & Outreach',
  paradigm: 'Engineering Outreach',
  difficulty: 'UNLOCK · ₹30',
  timeComplexity: { best: 'XLSX Sheet', average: 'Pipeline Tracker', worst: '30-Day Plan' },
  spaceComplexity: 'Private Download',
  route: '/cold-emails',
  tags: [
    'cold email',
    'cold emails',
    'outreach',
    'outreach tracker',
    'tracker',
    'excel',
    'xlsx',
    'sheet',
    '30',
  ],
  description:
    'Unlock the AlgoMania Cold Email & 30-Day Outreach Tracker Excel (.xlsx) template for Rs. 30.',
});

export const MY_DOWNLOADS_SEARCH_ITEM = Object.freeze({
  id: 'my_downloads_vault',
  name: 'My Downloads & Purchase Receipts',
  category: 'Career & Outreach',
  paradigm: 'Digital Vault',
  difficulty: 'Account Vault',
  timeComplexity: { best: 'Instant', average: 'Signed URLs', worst: 'Receipts' },
  spaceComplexity: 'PDF & XLSX',
  route: '/my-downloads',
  tags: ['downloads', 'my downloads', 'receipts', 'unlocked', 'purchases', 'cold email', 'tracker'],
  description:
    'Re-download any unlocked AlgoMania digital kit and inspect your Razorpay payment receipts.',
});

export const AUTOMATION_ACADEMY_SEARCH_ITEM = Object.freeze({
  id: 'automation_academy_webinars',
  name: 'Automation Academy & Live Webinars',
  category: 'Automation Academy',
  paradigm: 'n8n & AI Workflows',
  difficulty: 'Live Sessions',
  timeComplexity: { best: 'Live', average: 'Meet / Zoom', worst: 'Certificate' },
  spaceComplexity: 'Starting ₹39',
  route: '/webinars',
  tags: [
    'automation',
    'academy',
    'webinar',
    'webinars',
    'live webinar',
    'n8n',
    'ai agents',
    'gmail',
    'google sheets',
  ],
  description:
    'Join live practical automation webinars covering n8n, AI workflows, Gmail, and Google Sheets with verifiable participation certificates.',
});

export const COMPLEXITY_ANALYSIS_SEARCH_ITEM = Object.freeze({
  id: 'complexity_compare',
  name: 'Complexity Analysis & Algorithm Compare Mode',
  category: ALGORITHM_CATEGORIES.SORTING,
  paradigm: 'Asymptotic Analysis',
  difficulty: 'Interactive Lab',
  timeComplexity: { best: 'O(n log n)', average: 'Side-by-Side', worst: 'O(n²)' },
  spaceComplexity: 'Real-Time Trace',
  route: '/compare',
  tags: [
    'complexity analysis',
    'big o',
    'time complexity',
    'space complexity',
    'compare algorithms',
    'benchmark',
    'asymptotic',
  ],
  description:
    'Compare algorithms side by side in real time and analyze best-case, average-case, and worst-case time & space complexity.',
});

export const SEARCH_CATEGORIES = [
  'All',
  ALGORITHM_CATEGORIES.SORTING,
  ALGORITHM_CATEGORIES.SEARCHING,
  ALGORITHM_CATEGORIES.TREES,
  ALGORITHM_CATEGORIES.GRAPHS,
  ALGORITHM_CATEGORIES.DYNAMIC_PROGRAMMING,
  'Greedy',
  ALGORITHM_CATEGORIES.STRINGS,
  ALGORITHM_CATEGORIES.DATA_STRUCTURES,
  ALGORITHM_CATEGORIES.BACKTRACKING,
];

export const CATALOG_CATEGORIES = [
  'All',
  DISTRIBUTED_SYSTEMS_CATEGORY,
  'System Design',
  ...SEARCH_CATEGORIES.slice(1),
];

export function getGlobalSearchItems() {
  return [
    ...ALGORITHMS,
    KAFKA_LAB_SEARCH_ITEM,
    MESSAGE_BROKER_LAB_SEARCH_ITEM,
    ...(isSystemDesignLabEnabled() ? [SYSTEM_DESIGN_LAB_SEARCH_ITEM] : []),
    COMPLEXITY_ANALYSIS_SEARCH_ITEM,
    SYSTEM_DESIGN_SEARCH_ITEM,
    COLD_EMAIL_SEARCH_ITEM,
    MY_DOWNLOADS_SEARCH_ITEM,
    AUTOMATION_ACADEMY_SEARCH_ITEM,
  ];
}

export const GLOBAL_SEARCH_ITEMS = getGlobalSearchItems();

function normalizeCategory(category) {
  if (!category || typeof category !== 'string') return 'All';
  const trimmed = category.trim();
  if (!trimmed) return 'All';
  if (trimmed.toLowerCase() === 'strings') return ALGORITHM_CATEGORIES.STRINGS;
  return trimmed;
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function boundedEditDistance(a, b) {
  if (a === b) return 0;
  const alen = a.length;
  const blen = b.length;
  if (Math.abs(alen - blen) > 1) return 99;

  const dp = Array.from({ length: alen + 1 }, () => new Array(blen + 1).fill(0));
  for (let i = 0; i <= alen; i += 1) dp[i][0] = i;
  for (let j = 0; j <= blen; j += 1) dp[0][j] = j;

  for (let i = 1; i <= alen; i += 1) {
    for (let j = 1; j <= blen; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
    }
  }
  return dp[alen][blen];
}

function scoreMatch(item, normalizedQuery, tokens) {
  if (!normalizedQuery) return 1;

  const name = (item.name || '').toLowerCase();
  const category = (item.category || '').toLowerCase();
  const paradigm = (item.paradigm || '').toLowerCase();
  const description = (item.description || '').toLowerCase();
  const tags = Array.isArray(item.tags) ? item.tags.join(' ').toLowerCase() : '';
  const worst = (item.timeComplexity?.worst || '').toLowerCase();
  const best = (item.timeComplexity?.best || '').toLowerCase();
  const space = (item.spaceComplexity || '').toLowerCase();

  const searchable = `${name} ${category} ${paradigm} ${description} ${tags} ${worst} ${best} ${space}`;
  let wordsCache = null;

  let fuzzyPenalty = 0;
  for (const token of tokens) {
    if (searchable.includes(token)) continue;
    if (token.length < 4) return 0;

    if (!wordsCache) {
      wordsCache = searchable.split(/[^a-z0-9+]+/).filter((w) => w.length >= 4);
    }
    const hasFuzzyHit = wordsCache.some((w) => boundedEditDistance(token, w) <= 1);
    if (!hasFuzzyHit) return 0;
    fuzzyPenalty += 5;
  }

  let score = 10 - fuzzyPenalty;
  if (name === normalizedQuery) score += 100;
  else if (name.startsWith(normalizedQuery)) score += 60;
  else if (name.includes(normalizedQuery)) score += 40;

  if (category.includes(normalizedQuery)) score += 25;
  if (paradigm.includes(normalizedQuery)) score += 25;
  if (tags.includes(normalizedQuery)) score += 20;
  if (description.includes(normalizedQuery)) score += 10;

  return Math.max(score, 1);
}

/**
 * Filters and ranks catalog items by category and search query.
 * Supports case-insensitive partial matching, multi-word queries,
 * bounded typo tolerance, and whitespace trimming.
 */
export function sanitizeSearchItemForApp(item) {
  if (!item) return item;
  if (item.id === 'system_design_notes') {
    return {
      ...item,
      difficulty: 'PLAYBOOK · PREVIEW',
    };
  }
  if (item.id === 'outreach_tracker_xlsx') {
    return {
      ...item,
      difficulty: 'XLSX TOOLKIT',
      tags: Array.isArray(item.tags) ? item.tags.filter((t) => t !== '30') : item.tags,
      description:
        'Structured Outreach Pipeline and 30-Day Execution Plan Excel (.xlsx) workbook.',
    };
  }
  if (item.id === 'automation_academy_webinars') {
    return {
      ...item,
      spaceComplexity: 'Live Sessions',
    };
  }
  if (item.id === 'my_downloads_vault') {
    return {
      ...item,
      description:
        'Re-download any unlocked AlgoMania digital kit and inspect your saved receipts.',
    };
  }
  return item;
}

export function searchCatalog({
  query = '',
  category = 'All',
  items = ALGORITHMS,
  excludePaidInApp = false,
} = {}) {
  const normalizedQuery = typeof query === 'string' ? query.trim().toLowerCase() : '';
  const activeCategory = normalizeCategory(category);
  const tokens = normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : [];
  const sourceItems = excludePaidInApp ? items.map(sanitizeSearchItemForApp) : items;

  const matched = [];
  for (const item of sourceItems) {
    const matchesCategory =
      activeCategory === 'All' ||
      item.category === activeCategory ||
      (activeCategory === 'Greedy' &&
        (item.paradigm === 'Greedy' ||
          (Array.isArray(item.tags) && item.tags.some((t) => t.toLowerCase() === 'greedy'))));

    if (!matchesCategory) continue;

    const score = scoreMatch(item, normalizedQuery, tokens);
    if (score > 0) {
      matched.push({ item, score });
    }
  }

  if (normalizedQuery) {
    matched.sort((a, b) => b.score - a.score);
  }

  const results = matched.map((entry) => entry.item);

  return {
    results,
    totalCount: results.length,
    normalizedQuery,
    activeCategory,
  };
}

/**
 * Splits text into matched and unmatched segments for safe React highlighting.
 */
export function getHighlightSegments(text, query) {
  const source = typeof text === 'string' ? text : String(text || '');
  const trimmed = typeof query === 'string' ? query.trim() : '';
  if (!trimmed || !source) {
    return [{ text: source, match: false }];
  }

  const tokens = Array.from(new Set(trimmed.split(/\s+/).filter(Boolean))).sort(
    (a, b) => b.length - a.length
  );
  if (tokens.length === 0) {
    return [{ text: source, match: false }];
  }

  const pattern = new RegExp(`(${tokens.map(escapeRegExp).join('|')})`, 'gi');
  const parts = source.split(pattern);

  return parts
    .filter((part) => part.length > 0)
    .map((part) => ({
      text: part,
      match: tokens.some((token) => part.toLowerCase() === token.toLowerCase()),
    }));
}

export default {
  DISTRIBUTED_SYSTEMS_CATEGORY,
  SEARCH_CATEGORIES,
  CATALOG_CATEGORIES,
  GLOBAL_SEARCH_ITEMS,
  KAFKA_LAB_SEARCH_ITEM,
  MESSAGE_BROKER_LAB_SEARCH_ITEM,
  SYSTEM_DESIGN_LAB_SEARCH_ITEM,
  SYSTEM_DESIGN_SEARCH_ITEM,
  getGlobalSearchItems,
  COMPLEXITY_ANALYSIS_SEARCH_ITEM,
  searchCatalog,
  getHighlightSegments,
};
