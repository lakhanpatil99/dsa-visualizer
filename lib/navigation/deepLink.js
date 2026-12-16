/**
 * Pure URL deep-link resolution helpers for AlgoMania interactive labs.
 * Ensures direct navigation, browser refresh, back/forward history, and invalid
 * query parameters resolve deterministically without side effects.
 */

export const SORTING_ALGO_IDS = Object.freeze([
  'bubble',
  'selection',
  'insertion',
  'quick',
  'merge',
  'heap',
  'counting',
  'radix',
  'shell',
]);

export const SEARCHING_ALGO_IDS = Object.freeze([
  'linear',
  'binary',
  'jump',
  'interpolation',
]);

export const GRAPH_ALGO_IDS = Object.freeze([
  'bfs',
  'dfs',
  'dijkstra',
  'astar',
  'bellman',
  'kruskal',
  'topological',
]);

const GRAPH_ALIASES = Object.freeze({
  bellman_ford: 'bellman',
  topological_sort: 'topological',
});

const DP_TAB_ALIASES = Object.freeze({
  knapsack: 'knapsack',
  coin: 'coin',
  coin_change: 'coin',
  lcs: 'lcs',
});

export function normalizeQueryValue(raw) {
  if (Array.isArray(raw)) return typeof raw[0] === 'string' ? raw[0].trim().toLowerCase() : '';
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

export function resolveAllowedParam(raw, allowedList, fallback, aliases = {}) {
  const normalized = normalizeQueryValue(raw);
  if (!normalized) return fallback;
  const canonical = aliases[normalized] || normalized;
  return allowedList.includes(canonical) ? canonical : fallback;
}

export function resolveSortingAlgoParam(raw, fallback = 'bubble') {
  return resolveAllowedParam(raw, SORTING_ALGO_IDS, fallback);
}

export function resolveSearchingAlgoParam(raw, fallback = 'binary') {
  return resolveAllowedParam(raw, SEARCHING_ALGO_IDS, fallback);
}

export function resolveGraphAlgoParam(raw, fallback = 'dijkstra') {
  return resolveAllowedParam(raw, GRAPH_ALGO_IDS, fallback, GRAPH_ALIASES);
}

export function resolveDpTabParam(raw, fallback = 'knapsack') {
  const normalized = normalizeQueryValue(raw);
  if (!normalized) return fallback;
  return DP_TAB_ALIASES[normalized] || fallback;
}

export function resolveKafkaLabParam(raw, validSectionIds, fallback = 'studio') {
  return resolveAllowedParam(raw, validSectionIds, fallback);
}

export function resolveMessagingLabParam(raw, labsCatalog) {
  const normalized = normalizeQueryValue(raw);
  if (!normalized || !Array.isArray(labsCatalog)) return null;

  const byId = labsCatalog.find((lab) => lab.id.toLowerCase() === normalized);
  if (byId) return byId.id;

  const asNumber = Number(normalized);
  if (Number.isInteger(asNumber) && asNumber >= 1) {
    const byNum = labsCatalog.find((lab) => lab.number === asNumber);
    if (byNum) return byNum.id;
  }

  return null;
}

export const SYSTEM_DESIGN_TRACK_IDS = Object.freeze(['hld', 'lld']);

const SYSTEM_DESIGN_TRACK_ALIASES = Object.freeze({
  high_level: 'hld',
  highlevel: 'hld',
  low_level: 'lld',
  lowlevel: 'lld',
  oop: 'lld',
});

export function resolveSystemDesignTrackParam(raw, fallback = 'hld') {
  return resolveAllowedParam(
    raw,
    SYSTEM_DESIGN_TRACK_IDS,
    fallback,
    SYSTEM_DESIGN_TRACK_ALIASES
  );
}

export function resolveSystemDesignProblemParam(raw, validIds, fallback = 'url-shortener') {
  return resolveAllowedParam(raw, validIds, fallback);
}
