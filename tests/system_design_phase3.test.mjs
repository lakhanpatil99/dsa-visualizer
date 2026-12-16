import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { getNodeDefinition } from '../lib/system-design/nodePalette.js';
import { createEdgeConnection, createNodeInstance } from '../lib/system-design/canvasHistory.js';
import { validateArchitecture, buildWalkthroughSteps } from '../lib/system-design/validatorEngine.js';
import { getStarterProblem } from '../lib/system-design/starterProblem.js';

function makeNode(typeId, id) {
  return createNodeInstance({ nodeDef: getNodeDefinition(typeId), id });
}

function makeEdge(source, target, id) {
  return createEdgeConnection({ source, target, id });
}

describe('System Design Lab — Phase 3 Deterministic Checking Engine', () => {
  test('Empty canvas fails safely with clear plain-English guidance', () => {
    const res = validateArchitecture(getStarterProblem('url-shortener'), { nodes: [], edges: [] });
    assert.equal(res.passed, false);
    assert.equal(res.score, 0);
    assert.equal(res.feedback[0].ruleType, 'emptyCanvas');
    assert.ok(res.feedback[0].whatYouDid && res.feedback[0].whyItIsAProblem && res.feedback[0].doThisInstead);
  });

  test('requiredCapability accepts both generic nodes and brand equivalents', () => {
    const problem = {
      id: 'cap-test',
      track: 'hld',
      rules: [
        {
          type: 'requiredCapability',
          anyOf: ['in-memory-cache'],
          whatYouDid: 'No cache.',
          whyItIsAProblem: 'Reads hit DB.',
          doThisInstead: 'Add Redis or In-Memory Cache.',
        },
        {
          type: 'requiredCapability',
          anyOf: ['sql-db', 'nosql-db'],
          whatYouDid: 'No DB.',
          whyItIsAProblem: 'Data lost.',
          doThisInstead: 'Add SQL/NoSQL DB.',
        },
      ],
    };

    const passBrand = validateArchitecture(problem, {
      nodes: [makeNode('redis', 'r1'), makeNode('mysql', 'm1')],
      edges: [makeEdge('r1', 'm1', 'e1')],
    });
    assert.equal(passBrand.passed, true);

    const passExtra = validateArchitecture(problem, {
      nodes: [makeNode('redis', 'r1'), makeNode('mysql', 'm1'), makeNode('monitoring', 'mon')],
      edges: [makeEdge('r1', 'm1', 'e1'), makeEdge('m1', 'mon', 'e2')],
    });
    assert.equal(passExtra.passed, true, 'Extra connected valid components must never cause failure');
  });

  test('requiredPath passes multi-hop graphs and highlights disconnected ends on failure', () => {
    const problem = {
      id: 'path-test',
      track: 'hld',
      rules: [
        {
          type: 'requiredPath',
          from: { anyOf: ['web-client', 'mobile-client'] },
          to: { anyOf: ['sql-db'] },
          whatYouDid: 'No client-to-DB path.',
          whyItIsAProblem: 'Data cannot be saved.',
          doThisInstead: 'Connect client -> service -> DB.',
        },
      ],
    };

    const good = validateArchitecture(problem, {
      nodes: [makeNode('web-client', 'c'), makeNode('api-gateway', 'gw'), makeNode('service', 's'), makeNode('postgresql', 'db')],
      edges: [makeEdge('c', 'gw', 'e1'), makeEdge('gw', 's', 'e2'), makeEdge('s', 'db', 'e3')],
    });
    assert.equal(good.passed, true);

    const broken = validateArchitecture(problem, {
      nodes: [makeNode('web-client', 'c'), makeNode('service', 's'), makeNode('postgresql', 'db')],
      edges: [makeEdge('c', 's', 'e1')],
    });
    assert.equal(broken.passed, false);
    assert.equal(broken.feedback[0].ruleType, 'requiredPath');
    assert.ok(broken.highlightedNodeIds.includes('c'));
    assert.ok(broken.highlightedNodeIds.includes('db'));
  });

  test('forbiddenDirectConnection highlights both direct edge and violating nodes', () => {
    const problem = {
      id: 'forbid-test',
      track: 'hld',
      rules: [
        {
          type: 'forbiddenDirectConnection',
          from: { anyOf: ['client'] },
          to: { anyOf: ['sql-db', 'nosql-db'] },
          whatYouDid: 'Client talks directly to DB.',
          whyItIsAProblem: 'Security breach.',
          doThisInstead: 'Put a service between Client and DB.',
        },
      ],
    };

    const bad = validateArchitecture(problem, {
      nodes: [makeNode('mobile-client', 'mob'), makeNode('mongodb', 'mongo')],
      edges: [makeEdge('mob', 'mongo', 'bad-edge')],
    });
    assert.equal(bad.passed, false);
    assert.equal(bad.feedback[0].ruleType, 'forbiddenDirectConnection');
    assert.deepEqual(bad.highlightedEdgeIds, ['bad-edge']);
    assert.ok(bad.highlightedNodeIds.includes('mob'));
    assert.ok(bad.highlightedNodeIds.includes('mongo'));
  });

  test('order rule enforces upstream ordering and detects bypass edges', () => {
    const problem = {
      id: 'order-test',
      track: 'hld',
      rules: [
        {
          type: 'order',
          entry: { anyOf: ['client'] },
          before: { anyOf: ['rate-limiter'] },
          after: { anyOf: ['service'] },
          whatYouDid: 'Service is exposed before Rate Limiter.',
          whyItIsAProblem: 'Traffic spikes crash service.',
          doThisInstead: 'Place Rate Limiter upstream of Service.',
        },
      ],
    };

    const ordered = validateArchitecture(problem, {
      nodes: [makeNode('web-client', 'c'), makeNode('rate-limiter', 'rl'), makeNode('service', 's')],
      edges: [makeEdge('c', 'rl', 'e1'), makeEdge('rl', 's', 'e2')],
    });
    assert.equal(ordered.passed, true);

    const reversed = validateArchitecture(problem, {
      nodes: [makeNode('web-client', 'c'), makeNode('rate-limiter', 'rl'), makeNode('service', 's')],
      edges: [makeEdge('c', 's', 'e1'), makeEdge('s', 'rl', 'e2')],
    });
    assert.equal(reversed.passed, false);
    assert.equal(reversed.feedback[0].ruleType, 'order');

    const bypassed = validateArchitecture(problem, {
      nodes: [makeNode('web-client', 'c'), makeNode('rate-limiter', 'rl'), makeNode('service', 's')],
      edges: [makeEdge('c', 'rl', 'e1'), makeEdge('rl', 's', 'e2'), makeEdge('c', 's', 'e-bypass')],
    });
    assert.equal(bypassed.passed, false);
  });

  test('unconnectedNode and optionalImprovement emit warning/tip without failing a valid core design', () => {
    const problem = {
      id: 'warn-tip-test',
      track: 'hld',
      rules: [
        {
          type: 'requiredCapability',
          anyOf: ['service'],
          whatYouDid: 'No service.',
          whyItIsAProblem: 'Missing compute.',
          doThisInstead: 'Add service.',
        },
        {
          type: 'optionalImprovement',
          anyOf: ['monitoring'],
          whatYouDid: 'Tip: add monitoring.',
          whyItIsAProblem: 'Harder to debug latency spikes.',
          doThisInstead: 'Add Metrics & Monitoring.',
        },
      ],
    };

    const res = validateArchitecture(problem, {
      nodes: [makeNode('web-client', 'c'), makeNode('service', 's'), makeNode('redis', 'orphan')],
      edges: [makeEdge('c', 's', 'e1')],
    });
    assert.equal(res.passed, true);
    assert.ok(res.feedback.some((f) => f.severity === 'warning' && f.ruleType === 'unconnectedNode'));
    assert.ok(res.feedback.some((f) => f.severity === 'tip' && f.ruleType === 'optionalImprovement'));
  });

  test('URL Shortener reference solution passes validation and builds walkthrough steps', () => {
    const problem = getStarterProblem('url-shortener');
    const nodes = problem.referenceSolution.nodes.map((rn) =>
      createNodeInstance({ nodeDef: getNodeDefinition(rn.type), id: rn.id, position: rn.position })
    );
    const edges = problem.referenceSolution.edges.map((re, idx) =>
      makeEdge(re.source, re.target, `e-${idx}`)
    );

    const res = validateArchitecture(problem, { nodes, edges });
    assert.equal(res.passed, true);
    assert.equal(res.score, 100);
    assert.equal(res.feedback.length, 0);
    assert.ok(res.walkthroughSteps.length >= 5);

    const steps = buildWalkthroughSteps(problem, nodes, edges);
    assert.equal(steps[0].nodeId, 'ref-client');
    assert.ok(steps[0].caption.length > 10);
  });
});
