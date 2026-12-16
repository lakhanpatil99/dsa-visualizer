import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { getNodeDefinition } from '../lib/system-design/nodePalette.js';
import {
  createEdgeConnection,
  createHistoryState,
  createNodeInstance,
  deleteSelectedItems,
  duplicateSelectedNodes,
  edgeAlreadyExists,
  pushHistorySnapshot,
  redoHistory,
  snapPosition,
  undoHistory,
} from '../lib/system-design/canvasHistory.js';
import {
  SYSTEM_DESIGN_STORAGE_KEY,
  loadProblemDiagram,
  loadWorkspaceState,
  markProblemSolved,
  resetAllWorkspace,
  resetProblemDiagram,
  saveProblemDiagram,
} from '../lib/system-design/storage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function createMockStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, val) {
      map.set(key, String(val));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

describe('System Design Lab — Phase 2 Canvas & Workspace Mechanics', () => {
  test('snapPosition snaps coordinates to 20px grid cleanly', () => {
    assert.deepEqual(snapPosition({ x: 113, y: 249 }, 20), { x: 120, y: 240 });
    assert.deepEqual(snapPosition({ x: 0, y: 0 }, 20), { x: 0, y: 0 });
  });

  test('createNodeInstance, createEdgeConnection, duplicateSelectedNodes, and deleteSelectedItems', () => {
    const gatewayDef = getNodeDefinition('api-gateway');
    const cacheDef = getNodeDefinition('redis');
    const n1 = createNodeInstance({ nodeDef: gatewayDef, position: { x: 103, y: 97 }, id: 'n1' });
    const n2 = createNodeInstance({ nodeDef: cacheDef, position: { x: 301, y: 102 }, id: 'n2' });

    assert.deepEqual(n1.position, { x: 100, y: 100 });
    assert.equal(n2.data.capabilities.includes('in-memory-cache'), true);

    const edge = createEdgeConnection({ source: 'n1', target: 'n2' });
    assert.equal(edge.source, 'n1');
    assert.equal(edge.target, 'n2');
    assert.equal(createEdgeConnection({ source: 'n1', target: 'n1' }), null);
    assert.equal(edgeAlreadyExists([edge], 'n1', 'n2'), true);

    const dup = duplicateSelectedNodes({
      nodes: [n1, n2],
      edges: [edge],
      selectedNodeIds: ['n1', 'n2'],
    });
    assert.equal(dup.nodes.length, 4);
    assert.equal(dup.edges.length, 2);
    assert.equal(dup.newSelectedIds.length, 2);

    const del = deleteSelectedItems({
      nodes: dup.nodes,
      edges: dup.edges,
      selectedNodeIds: ['n1'],
    });
    assert.equal(del.nodes.length, 3);
    assert.equal(del.edges.length, 1);
  });

  test('Undo and Redo history stack restores snapshots accurately', () => {
    const gatewayDef = getNodeDefinition('api-gateway');
    const n1 = createNodeInstance({ nodeDef: gatewayDef, id: 'n1' });

    let hist = createHistoryState([], []);
    hist = pushHistorySnapshot(hist, [n1], []);
    assert.equal(hist.present.nodes.length, 1);
    assert.equal(hist.past.length, 1);

    hist = undoHistory(hist);
    assert.equal(hist.present.nodes.length, 0);
    assert.equal(hist.future.length, 1);

    hist = redoHistory(hist);
    assert.equal(hist.present.nodes.length, 1);
  });

  test('Handles 60 nodes + edges smoothly without lag', () => {
    const serviceDef = getNodeDefinition('service');
    const nodes = [];
    const edges = [];
    const start = Date.now();
    for (let i = 0; i < 60; i += 1) {
      const n = createNodeInstance({
        nodeDef: serviceDef,
        position: { x: (i % 10) * 220, y: Math.floor(i / 10) * 120 },
        id: `n-${i}`,
      });
      nodes.push(n);
      if (i > 0) {
        edges.push(createEdgeConnection({ source: `n-${i - 1}`, target: `n-${i}` }));
      }
    }
    const hist = pushHistorySnapshot(createHistoryState([], []), nodes, edges);
    const undone = undoHistory(hist);
    const elapsedMs = Date.now() - start;

    assert.equal(hist.present.nodes.length, 60);
    assert.equal(hist.present.edges.length, 59);
    assert.equal(undone.present.nodes.length, 0);
    assert.ok(elapsedMs < 250, `Expected <250ms for 60-node operations, took ${elapsedMs}ms`);
  });

  test('localStorage persistence saves, loads, marks solved, resets, and handles errors safely', () => {
    const store = createMockStorage();
    const n1 = createNodeInstance({ nodeDef: getNodeDefinition('web-client'), id: 'c1' });
    const savedOk = saveProblemDiagram('url-shortener', { nodes: [n1], edges: [] }, store);
    assert.equal(savedOk, true);

    const loaded = loadProblemDiagram('url-shortener', store);
    assert.equal(loaded.nodes.length, 1);
    assert.equal(loaded.nodes[0].id, 'c1');

    markProblemSolved('url-shortener', { score: 100 }, store);
    const full = loadWorkspaceState(store);
    assert.equal(full.solved['url-shortener'].score, 100);

    resetProblemDiagram('url-shortener', store);
    assert.equal(loadProblemDiagram('url-shortener', store), null);

    resetAllWorkspace(store);
    assert.equal(store.getItem(SYSTEM_DESIGN_STORAGE_KEY), null);

    // Corrupted JSON and throwing storage must fail safe without throwing
    const badStore = createMockStorage({ [SYSTEM_DESIGN_STORAGE_KEY]: '{broken-json' });
    assert.equal(loadWorkspaceState(badStore).version, 1);

    const throwingStore = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
      removeItem() {
        throw new Error('SecurityError');
      },
    };
    assert.equal(loadWorkspaceState(throwingStore).version, 1);
    assert.equal(saveProblemDiagram('url-shortener', { nodes: [n1], edges: [] }, throwingStore), false);
    assert.equal(resetAllWorkspace(throwingStore), false);
  });

  test('Canvas uses dynamic SSR-false loading, memoized nodes, and corner-safe controls', () => {
    const shellSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/system-design/SystemDesignLabShell.js'),
      'utf8'
    );
    const canvasSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/system-design/SystemDesignCanvas.js'),
      'utf8'
    );
    const nodeSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/system-design/FlowArchitectureNode.js'),
      'utf8'
    );

    assert.match(shellSrc, /dynamic\(\(\)\s*=>\s*import\(['"]\.\/SystemDesignCanvas['"]\),\s*\{\s*ssr:\s*false/);
    assert.match(shellSrc, /min-h-\[44px\]/);
    assert.match(shellSrc, /MobileBottomSheet/);
    assert.match(shellSrc, /right-20/);
    assert.match(canvasSrc, /onlyRenderVisibleElements/);
    assert.match(canvasSrc, /Controls[\s\S]*?position="bottom-left"/);
    assert.match(canvasSrc, /MiniMap[\s\S]*?position="top-right"/);
    assert.match(nodeSrc, /React\.memo/);
  });
});
