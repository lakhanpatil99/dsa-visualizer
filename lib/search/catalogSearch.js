import { ALGORITHMS, ALGORITHM_CATEGORIES } from '../../src/engine/AlgorithmRegistry.js';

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

export const GLOBAL_SEARCH_ITEMS = [...ALGORITHMS, SYSTEM_DESIGN_SEARCH_ITEM];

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

  const allTokensMatch = tokens.every((token) => searchable.includes(token));
  if (!allTokensMatch) return 0;

  let score = 10;
  if (name === normalizedQuery) score += 100;
  else if (name.startsWith(normalizedQuery)) score += 60;
  else if (name.includes(normalizedQuery)) score += 40;

  if (category.includes(normalizedQuery)) score += 25;
  if (paradigm.includes(normalizedQuery)) score += 25;
  if (tags.includes(normalizedQuery)) score += 20;
  if (description.includes(normalizedQuery)) score += 10;

  return score;
}

/**
 * Filters and ranks catalog items by category and search query.
 * Supports case-insensitive partial matching, multi-word queries, and whitespace trimming.
 */
export function searchCatalog({
  query = '',
  category = 'All',
  items = ALGORITHMS,
} = {}) {
  const normalizedQuery = typeof query === 'string' ? query.trim().toLowerCase() : '';
  const activeCategory = normalizeCategory(category);
  const tokens = normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : [];

  const matched = [];
  for (const item of items) {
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
  SEARCH_CATEGORIES,
  GLOBAL_SEARCH_ITEMS,
  SYSTEM_DESIGN_SEARCH_ITEM,
  searchCatalog,
  getHighlightSegments,
};
