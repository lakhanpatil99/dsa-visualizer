import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ALL_PROBLEMS } from '../lib/system-design/problems/index.js';
import {
  findNonOverlappingPosition,
  getNodeFootprint,
  layoutGraphLeftToRight,
  rectsOverlap,
} from '../lib/system-design/autoLayout.js';
import {
  createEdgeConnection,
  createNodeInstance,
  insertNodeOnEdge,
} from '../lib/system-design/canvasHistory.js';
import { getNodeDefinition } from '../lib/system-design/nodePalette.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

describe('System Design Lab — Smooth Node-Editor Layout, Edge Insert & Chrome Isolation', () => {
  test('layoutGraphLeftToRight produces zero overlapping nodes across all 28 problems', () => {
    assert.equal(ALL_PROBLEMS.length, 28);

    for (const problem of ALL_PROBLEMS) {
      const isLld = problem.track === 'lld';
      const nodes = problem.referenceSolution.nodes.map((rn) =>
        createNodeInstance({
          id: rn.id,
          nodeDef: getNodeDefinition(rn.type) || {
            id: rn.type,
            label: rn.label || rn.type,
            category: 'compute',
            capabilities: [rn.type],
          },
          position: rn.position,
          customLabel: rn.label || null,
          lldDetails: rn.lld || null,
        })
      );
      const edges = problem.referenceSolution.edges.map((re, idx) =>
        createEdgeConnection({
          id: `e-${idx}`,
          source: re.source,
          target: re.target,
          relation: re.relation || 'flow',
        })
      );

      const laidOut = layoutGraphLeftToRight(nodes, edges, isLld);
      assert.equal(laidOut.length, nodes.length);

      for (let i = 0; i < laidOut.length; i += 1) {
        const aSize = getNodeFootprint(laidOut[i]);
        const rectA = {
          x: laidOut[i].position.x,
          y: laidOut[i].position.y,
          width: aSize.width,
          height: aSize.height,
        };
        assert.ok(rectA.x >= 40 && rectA.y >= 40, `Expected non-negative margin in ${problem.id}`);

        for (let j = i + 1; j < laidOut.length; j += 1) {
          const bSize = getNodeFootprint(laidOut[j]);
          const rectB = {
            x: laidOut[j].position.x,
            y: laidOut[j].position.y,
            width: bSize.width,
            height: bSize.height,
          };
          assert.equal(
            rectsOverlap(rectA, rectB, 10),
            false,
            `Overlap detected in ${problem.id} between ${laidOut[i].id} and ${laidOut[j].id}`
          );
        }
      }
    }
  });

  test('findNonOverlappingPosition places sequentially added nodes without collisions', () => {
    const existing = [];
    const redisDef = getNodeDefinition('redis');
    for (let i = 0; i < 12; i += 1) {
      const pos = findNonOverlappingPosition({
        existingNodes: existing,
        anchorPos: { x: 140, y: 180 },
        isLld: false,
      });
      const node = createNodeInstance({ nodeDef: redisDef, position: pos, id: `n-${i}` });
      for (const prev of existing) {
        const a = { ...prev.position, ...getNodeFootprint(prev) };
        const b = { ...node.position, ...getNodeFootprint(node) };
        assert.equal(rectsOverlap(a, b, 10), false);
      }
      existing.push(node);
    }
  });

  test('insertNodeOnEdge splits A -> B into A -> Mid -> B cleanly', () => {
    const defA = getNodeDefinition('web-client');
    const defMid = getNodeDefinition('api-gateway');
    const defB = getNodeDefinition('service');
    const nA = createNodeInstance({ nodeDef: defA, id: 'a' });
    const nMid = createNodeInstance({ nodeDef: defMid, id: 'mid' });
    const nB = createNodeInstance({ nodeDef: defB, id: 'b' });
    const e0 = createEdgeConnection({ id: 'e0', source: 'a', target: 'b' });

    const res = insertNodeOnEdge({
      nodes: [nA, nB],
      edges: [e0],
      edgeId: 'e0',
      newNode: nMid,
    });
    assert.equal(res.inserted, true);
    assert.equal(res.nodes.length, 3);
    assert.equal(res.edges.length, 2);
    assert.ok(res.edges.some((e) => e.source === 'a' && e.target === 'mid'));
    assert.ok(res.edges.some((e) => e.source === 'mid' && e.target === 'b'));
    assert.equal(res.edges.some((e) => e.id === 'e0'), false);
  });

  test('route chrome uses 100dvh lock without Navbar/Footer and hides Chat & BackToTop on /labs/system-design', () => {
    const pageSrc = fs.readFileSync(path.join(ROOT, 'pages/labs/system-design.js'), 'utf8');
    assert.match(pageSrc, /100dvh/);
    assert.equal(pageSrc.includes('<Navbar'), false);
    assert.equal(pageSrc.includes('<Footer'), false);

    const chatSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/chatbot/AlgoManiaAssistant.js'),
      'utf8'
    );
    assert.match(chatSrc, /\/labs\/system-design/);

    const topSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/common/BackToTopButton.js'),
      'utf8'
    );
    assert.match(topSrc, /\/labs\/system-design/);
  });
});
