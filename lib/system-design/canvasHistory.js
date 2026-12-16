/**
 * Pure canvas graph & undo/redo state helpers for AlgoMania System Design Lab.
 * Works identically in Node tests and React Flow browser runtime.
 */

export const DEFAULT_GRID_SIZE = 20;

export function snapToGrid(value, grid = DEFAULT_GRID_SIZE) {
  const n = Number(value) || 0;
  return Math.round(n / grid) * grid;
}

export function snapPosition(pos = { x: 0, y: 0 }, grid = DEFAULT_GRID_SIZE) {
  return {
    x: snapToGrid(pos.x, grid),
    y: snapToGrid(pos.y, grid),
  };
}

let nodeCounter = 0;

export function createNodeInstance({
  nodeDef,
  position = { x: 160, y: 140 },
  id = null,
  customLabel = null,
  lldDetails = null,
  grid = DEFAULT_GRID_SIZE,
}) {
  nodeCounter += 1;
  const uniqueId =
    id || `sd-node-${nodeDef?.id || 'node'}-${Date.now().toString(36)}-${nodeCounter}`;
  const snapped = snapPosition(position, grid);

  return {
    id: uniqueId,
    type: lldDetails ? 'lldEntity' : 'sdArchitecture',
    position: snapped,
    data: {
      nodeType: nodeDef.id,
      label: customLabel || nodeDef.label,
      category: nodeDef.category,
      icon: nodeDef.icon || '',
      color: nodeDef.color || '#EF592A',
      description: nodeDef.description || '',
      capabilities: Array.isArray(nodeDef.capabilities) ? [...nodeDef.capabilities] : [nodeDef.id],
      note: '',
      ...(lldDetails ? { lld: lldDetails } : {}),
    },
  };
}

export function createEdgeConnection({
  source,
  target,
  relation = 'flow',
  label = '',
  id = null,
}) {
  if (!source || !target || source === target) return null;
  const edgeId = id || `sd-edge-${source}->${target}-${relation}`;
  return {
    id: edgeId,
    source,
    target,
    type: 'smartFlow',
    label: label || (relation && relation !== 'flow' ? relation : undefined),
    data: {
      relation,
    },
  };
}

export function edgeAlreadyExists(edges, source, target, relation = null) {
  return edges.some(
    (e) =>
      e.source === source &&
      e.target === target &&
      (!relation || (e.data?.relation || 'flow') === relation)
  );
}

export function duplicateSelectedNodes({
  nodes,
  edges,
  selectedNodeIds,
  grid = DEFAULT_GRID_SIZE,
}) {
  const selectedSet = new Set(selectedNodeIds || []);
  if (selectedSet.size === 0) return { nodes, edges, newSelectedIds: [] };

  const idMap = new Map();
  const clonedNodes = [];

  for (const node of nodes) {
    if (!selectedSet.has(node.id)) continue;
    nodeCounter += 1;
    const newId = `${node.id}-copy-${nodeCounter}`;
    idMap.set(node.id, newId);
    clonedNodes.push({
      ...node,
      id: newId,
      selected: true,
      position: snapPosition(
        {
          x: (node.position?.x || 0) + 40,
          y: (node.position?.y || 0) + 40,
        },
        grid
      ),
      data: {
        ...(node.data || {}),
        capabilities: Array.isArray(node.data?.capabilities) ? [...node.data.capabilities] : [],
      },
    });
  }

  const deselectedOriginals = nodes.map((n) => (n.selected ? { ...n, selected: false } : n));
  const clonedEdges = [];

  for (const edge of edges) {
    const newSource = idMap.get(edge.source);
    const newTarget = idMap.get(edge.target);
    if (newSource && newTarget) {
      nodeCounter += 1;
      clonedEdges.push({
        ...edge,
        id: `sd-edge-${newSource}->${newTarget}-${nodeCounter}`,
        source: newSource,
        target: newTarget,
        selected: false,
      });
    }
  }

  return {
    nodes: [...deselectedOriginals, ...clonedNodes],
    edges: [...edges, ...clonedEdges],
    newSelectedIds: Array.from(idMap.values()),
  };
}

export function deleteSelectedItems({
  nodes,
  edges,
  selectedNodeIds = [],
  selectedEdgeIds = [],
}) {
  const removeNodes = new Set(selectedNodeIds);
  const removeEdges = new Set(selectedEdgeIds);

  const nextNodes = nodes.filter((n) => !removeNodes.has(n.id));
  const nextEdges = edges.filter(
    (e) =>
      !removeEdges.has(e.id) && !removeNodes.has(e.source) && !removeNodes.has(e.target)
  );

  return { nodes: nextNodes, edges: nextEdges };
}

export function insertNodeOnEdge({
  nodes = [],
  edges = [],
  edgeId,
  newNode,
  relation = 'flow',
  label = '',
}) {
  const targetEdge = edges.find((e) => e.id === edgeId);
  if (!targetEdge || !newNode) {
    return { nodes, edges, inserted: false };
  }
  const rel = targetEdge.data?.relation || relation || 'flow';
  const lbl = targetEdge.label || label || '';
  const remainingEdges = edges.filter((e) => e.id !== edgeId);
  const firstEdge = createEdgeConnection({
    source: targetEdge.source,
    target: newNode.id,
    relation: rel,
    label: lbl,
  });
  const secondEdge = createEdgeConnection({
    source: newNode.id,
    target: targetEdge.target,
    relation: rel,
    label: lbl,
  });

  const nextNodes = [...nodes.map((n) => (n.selected ? { ...n, selected: false } : n)), { ...newNode, selected: true }];
  const nextEdges = [...remainingEdges];
  if (firstEdge && !edgeAlreadyExists(nextEdges, firstEdge.source, firstEdge.target)) {
    nextEdges.push(firstEdge);
  }
  if (secondEdge && !edgeAlreadyExists(nextEdges, secondEdge.source, secondEdge.target)) {
    nextEdges.push(secondEdge);
  }

  return { nodes: nextNodes, edges: nextEdges, inserted: true };
}

export function cloneGraphSnapshot(nodes = [], edges = []) {
  return {
    nodes: nodes.map((n) => ({
      ...n,
      position: { x: n.position?.x || 0, y: n.position?.y || 0 },
      data: {
        ...(n.data || {}),
        capabilities: Array.isArray(n.data?.capabilities) ? [...n.data.capabilities] : [],
        ...(n.data?.lld
          ? {
              lld: {
                ...n.data.lld,
                attributes: [...(n.data.lld.attributes || [])],
                methods: [...(n.data.lld.methods || [])],
              },
            }
          : {}),
      },
    })),
    edges: edges.map((e) => ({
      ...e,
      data: e.data ? { ...e.data } : undefined,
    })),
  };
}

export function createHistoryState(initialNodes = [], initialEdges = []) {
  return {
    past: [],
    present: cloneGraphSnapshot(initialNodes, initialEdges),
    future: [],
  };
}

export function pushHistorySnapshot(historyState, nextNodes, nextEdges, maxPast = 40) {
  const past = [...historyState.past, cloneGraphSnapshot(historyState.present.nodes, historyState.present.edges)];
  if (past.length > maxPast) {
    past.splice(0, past.length - maxPast);
  }
  return {
    past,
    present: cloneGraphSnapshot(nextNodes, nextEdges),
    future: [],
  };
}

export function undoHistory(historyState) {
  if (!historyState.past.length) return historyState;
  const previous = historyState.past[historyState.past.length - 1];
  const nextPast = historyState.past.slice(0, -1);
  return {
    past: nextPast,
    present: cloneGraphSnapshot(previous.nodes, previous.edges),
    future: [
      cloneGraphSnapshot(historyState.present.nodes, historyState.present.edges),
      ...historyState.future,
    ],
  };
}

export function redoHistory(historyState) {
  if (!historyState.future.length) return historyState;
  const [next, ...restFuture] = historyState.future;
  return {
    past: [
      ...historyState.past,
      cloneGraphSnapshot(historyState.present.nodes, historyState.present.edges),
    ],
    present: cloneGraphSnapshot(next.nodes, next.edges),
    future: restFuture,
  };
}
