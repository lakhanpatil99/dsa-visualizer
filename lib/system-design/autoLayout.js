/**
 * Layered left-to-right automatic layout & collision-free node placement
 * for AlgoMania System Design Lab (both HLD compact cards and LLD UML boxes).
 * Pure deterministic functions — 0ms execution, testable in Node.
 */

import { snapPosition } from './canvasHistory.js';

export const HLD_NODE_SIZE = Object.freeze({ width: 136, height: 112 });
export const LLD_NODE_SIZE = Object.freeze({ width: 230, height: 175 });

export function getNodeFootprint(nodeOrIsLld) {
  const isLld =
    typeof nodeOrIsLld === 'boolean'
      ? nodeOrIsLld
      : nodeOrIsLld?.type === 'lldEntity' || Boolean(nodeOrIsLld?.data?.lld);
  return isLld ? LLD_NODE_SIZE : HLD_NODE_SIZE;
}

export function rectsOverlap(a, b, padding = 20) {
  return (
    a.x < b.x + b.width + padding &&
    a.x + a.width + padding > b.x &&
    a.y < b.y + b.height + padding &&
    a.y + a.height + padding > b.y
  );
}

/**
 * Finds the nearest collision-free grid-snapped position relative to an anchor.
 */
export function findNonOverlappingPosition({
  existingNodes = [],
  anchorPos = { x: 120, y: 160 },
  isLld = false,
  grid = 20,
}) {
  const size = getNodeFootprint(isLld);
  const stepY = isLld ? 200 : 140;
  const stepX = isLld ? 300 : 240;

  const existingRects = existingNodes.map((n) => {
    const s = getNodeFootprint(n);
    return {
      x: n.position?.x || 0,
      y: n.position?.y || 0,
      width: s.width,
      height: s.height,
    };
  });

  // Search vertically down first (keeps columns tidy like n8n), then nudge right
  for (let col = 0; col < 10; col += 1) {
    for (let row = 0; row < 12; row += 1) {
      const candidate = snapPosition(
        {
          x: (anchorPos.x || 0) + col * stepX,
          y: (anchorPos.y || 0) + row * stepY,
        },
        grid
      );
      const candRect = { ...candidate, width: size.width, height: size.height };
      const collides = existingRects.some((r) => rectsOverlap(candRect, r, 24));
      if (!collides) {
        return candidate;
      }
    }
  }

  return snapPosition(
    {
      x: (anchorPos.x || 0) + stepX,
      y: (anchorPos.y || 0) + stepY,
    },
    grid
  );
}

/**
 * Assigns crisp left-to-right layers without node overlaps for Show Solution.
 */
export function layoutGraphLeftToRight(nodes = [], edges = [], isLld = false) {
  if (!nodes.length) return nodes;

  const nodeIds = nodes.map((n) => n.id);
  const nodeIndex = new Map(nodeIds.map((id, i) => [id, i]));
  const outMap = new Map(nodeIds.map((id) => [id, []]));
  const inDeg = new Map(nodeIds.map((id) => [id, 0]));

  for (const e of edges) {
    if (!outMap.has(e.source) || !outMap.has(e.target) || e.source === e.target) continue;
    outMap.get(e.source).push(e.target);
    inDeg.set(e.target, (inDeg.get(e.target) || 0) + 1);
  }

  // Compute longest path layers while guarding against back-edges/cycles
  const layer = new Map(nodeIds.map((id) => [id, 0]));
  const roots = nodeIds.filter((id) => (inDeg.get(id) || 0) === 0);
  const seeds = roots.length > 0 ? roots : [nodeIds[0]];

  // Break cycles cleanly by DFS edge classification
  const state = new Map(); // 0/undefined=unvisited, 1=visiting, 2=done
  const forwardAdj = new Map(nodeIds.map((id) => [id, []]));

  function dfs(u) {
    state.set(u, 1);
    for (const v of outMap.get(u) || []) {
      const st = state.get(v) || 0;
      if (st === 1) continue; // back-edge ignored for layering
      forwardAdj.get(u).push(v);
      if (st === 0) dfs(v);
    }
    state.set(u, 2);
  }

  for (const s of seeds) {
    if (!state.get(s)) dfs(s);
  }
  for (const id of nodeIds) {
    if (!state.get(id)) dfs(id);
  }

  // Relax longest paths on acyclic forwardAdj
  for (let pass = 0; pass < nodeIds.length; pass += 1) {
    let changed = false;
    for (const u of nodeIds) {
      const lu = layer.get(u) || 0;
      for (const v of forwardAdj.get(u) || []) {
        if ((layer.get(v) || 0) < lu + 1) {
          layer.set(v, lu + 1);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  // Group by layer while preserving original vertical/authored relative order
  const columns = new Map();
  for (const n of nodes) {
    const colIdx = layer.get(n.id) || 0;
    if (!columns.has(colIdx)) columns.set(colIdx, []);
    columns.get(colIdx).push(n);
  }

  const colGap = isLld ? 300 : 240;
  const rowGap = isLld ? 210 : 148;
  const startX = 60;
  const centerY = 260;

  const sortedCols = Array.from(columns.keys()).sort((a, b) => a - b);
  const posById = new Map();

  for (const colIdx of sortedCols) {
    const colNodes = columns.get(colIdx);
    // Keep authored vertical hints stable inside the column so diagrams read intuitively
    colNodes.sort((a, b) => {
      const ay = a.position?.y ?? 0;
      const by = b.position?.y ?? 0;
      if (ay !== by) return ay - by;
      return (nodeIndex.get(a.id) || 0) - (nodeIndex.get(b.id) || 0);
    });

    const totalH = (colNodes.length - 1) * rowGap;
    const topY = centerY - totalH / 2;

    colNodes.forEach((node, rowIdx) => {
      const pos = snapPosition(
        {
          x: startX + colIdx * colGap,
          y: topY + rowIdx * rowGap,
        },
        20
      );
      posById.set(node.id, pos);
    });
  }

  // Normalize so minimum x >= 40 and minimum y >= 40
  let minX = Infinity;
  let minY = Infinity;
  for (const pos of posById.values()) {
    if (pos.x < minX) minX = pos.x;
    if (pos.y < minY) minY = pos.y;
  }
  const shiftX = minX < 40 ? snapPosition({ x: 40 - minX, y: 0 }, 20).x : 0;
  const shiftY = minY < 40 ? snapPosition({ x: 0, y: 40 - minY }, 20).y : 0;

  return nodes.map((n) => {
    const base = posById.get(n.id) || n.position || { x: 40, y: 40 };
    return {
      ...n,
      position: snapPosition({ x: base.x + shiftX, y: base.y + shiftY }, 20),
    };
  });
}
