/**
 * Versioned localStorage persistence for AlgoMania System Design Lab.
 * Strictly guarded with try/catch so SSR, private browsing, or quota limits never crash.
 */

export const SYSTEM_DESIGN_STORAGE_KEY = 'algomania_sysdesign_workspace_v1';

function createEmptyState() {
  return {
    version: 1,
    diagrams: {},
    solved: {},
    lastProblemId: null,
  };
}

function getStorage(customStorage) {
  if (customStorage) return customStorage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function loadWorkspaceState(customStorage = null) {
  const store = getStorage(customStorage);
  if (!store) return createEmptyState();
  try {
    const raw = store.getItem(SYSTEM_DESIGN_STORAGE_KEY);
    if (!raw) return createEmptyState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) {
      return createEmptyState();
    }
    return {
      version: 1,
      diagrams: parsed.diagrams && typeof parsed.diagrams === 'object' ? parsed.diagrams : {},
      solved: parsed.solved && typeof parsed.solved === 'object' ? parsed.solved : {},
      lastProblemId: typeof parsed.lastProblemId === 'string' ? parsed.lastProblemId : null,
    };
  } catch {
    return createEmptyState();
  }
}

export function writeWorkspaceState(nextState, customStorage = null) {
  const store = getStorage(customStorage);
  if (!store) return false;
  try {
    store.setItem(SYSTEM_DESIGN_STORAGE_KEY, JSON.stringify(nextState));
    return true;
  } catch {
    return false;
  }
}

export function saveProblemDiagram(problemId, { nodes = [], edges = [] }, customStorage = null) {
  if (!problemId) return false;
  const state = loadWorkspaceState(customStorage);
  const compactNodes = nodes.map((n) => ({
    id: n.id,
    type: n.type,
    position: n.position,
    data: n.data,
  }));
  const compactEdges = edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    type: e.type,
    label: e.label,
    data: e.data,
  }));

  state.diagrams[problemId] = {
    nodes: compactNodes,
    edges: compactEdges,
    updatedAt: Date.now(),
  };
  state.lastProblemId = problemId;
  return writeWorkspaceState(state, customStorage);
}

export function loadProblemDiagram(problemId, customStorage = null) {
  if (!problemId) return null;
  const state = loadWorkspaceState(customStorage);
  const entry = state.diagrams[problemId];
  if (!entry || !Array.isArray(entry.nodes) || !Array.isArray(entry.edges)) {
    return null;
  }
  return entry;
}

export function markProblemSolved(problemId, metadata = {}, customStorage = null) {
  if (!problemId) return false;
  const state = loadWorkspaceState(customStorage);
  state.solved[problemId] = {
    solvedAt: Date.now(),
    ...metadata,
  };
  return writeWorkspaceState(state, customStorage);
}

export function resetProblemDiagram(problemId, customStorage = null) {
  if (!problemId) return false;
  const state = loadWorkspaceState(customStorage);
  delete state.diagrams[problemId];
  return writeWorkspaceState(state, customStorage);
}

export function resetAllWorkspace(customStorage = null) {
  const store = getStorage(customStorage);
  if (!store) return false;
  try {
    store.removeItem(SYSTEM_DESIGN_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
