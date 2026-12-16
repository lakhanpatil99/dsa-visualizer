import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { getNodeDefinition } from '../lib/system-design/nodePalette.js';
import { createEdgeConnection, createNodeInstance } from '../lib/system-design/canvasHistory.js';
import { validateArchitecture } from '../lib/system-design/validatorEngine.js';
import { HLD_PROBLEMS, getProblemById } from '../lib/system-design/problems/index.js';

function buildGraph(nodeSpecs, edgeSpecs) {
  const nodes = nodeSpecs.map(([id, type]) => {
    const def = getNodeDefinition(type);
    assert.ok(def, `Unknown palette node type in test: ${type}`);
    return createNodeInstance({ nodeDef: def, id, position: { x: 100, y: 100 } });
  });
  const edges = edgeSpecs.map(([source, target], i) =>
    createEdgeConnection({ source, target, id: `e-${i}-${source}-${target}` })
  );
  return { nodes, edges };
}

function runReference(problem) {
  const nodes = problem.referenceSolution.nodes.map((rn) =>
    createNodeInstance({ nodeDef: getNodeDefinition(rn.type), id: rn.id, position: rn.position })
  );
  const edges = problem.referenceSolution.edges.map((re, i) =>
    createEdgeConnection({ source: re.source, target: re.target, id: `ref-${i}` })
  );
  return validateArchitecture(problem, { nodes, edges });
}

describe('System Design Lab — Phase 5 All 23 HLD Problems Verification', () => {
  test('All 23 HLD problems exist cleanly, have complete specs, and pass reference solutions', () => {
    assert.equal(HLD_PROBLEMS.length, 23);

    const seen = new Set();
    for (const p of HLD_PROBLEMS) {
      assert.ok(p.id && !seen.has(p.id), `Duplicate id: ${p.id}`);
      seen.add(p.id);
      assert.equal(p.track, 'hld');
      assert.ok(p.requirements.length >= 3);
      assert.ok(p.scale.length >= 3);
      assert.ok(p.difficulty);
      assert.ok(p.topics.length >= 3);
      assert.ok(p.allowedNodes.length >= 5);
      for (const nId of p.allowedNodes) {
        assert.ok(getNodeDefinition(nId), `Invalid allowedNode ${nId} in ${p.id}`);
      }
      assert.ok(p.hints.length >= 3);
      assert.ok(p.tradeOffs.length >= 2);
      assert.ok(p.rules.length >= 5);

      const res = runReference(p);
      assert.equal(res.passed, true, `Reference solution failed for ${p.id}: ${res.summary}`);
      assert.ok(res.walkthroughSteps.length >= 3, `Walkthrough missing for ${p.id}`);
    }
  });

  const PHASE5_CASES = [
    {
      id: 'news-feed',
      altNodes: [['c', 'web-client'], ['s', 'service'], ['cache', 'in-memory-cache'], ['q', 'rabbitmq'], ['w', 'worker'], ['db', 'postgresql']],
      altEdges: [['c', 's'], ['s', 'cache'], ['s', 'q'], ['q', 'w'], ['w', 'cache'], ['s', 'db']],
      badNodes: [['c', 'web-client'], ['s', 'service'], ['db', 'postgresql']],
      badEdges: [['c', 's'], ['s', 'db']],
    },
    {
      id: 'instagram',
      altNodes: [['c', 'web-client'], ['cdn', 'cdn'], ['s', 'service'], ['s3', 'object-storage'], ['db', 'cassandra']],
      altEdges: [['c', 'cdn'], ['cdn', 's3'], ['c', 's'], ['s', 's3'], ['s', 'db']],
      badNodes: [['c', 'mobile-client'], ['s', 'service'], ['db', 'postgresql']],
      badEdges: [['c', 's'], ['s', 'db']],
    },
    {
      id: 'youtube',
      altNodes: [['c', 'mobile-client'], ['cdn', 'cdn'], ['s', 'service'], ['s3', 'object-storage'], ['q', 'message-queue'], ['w', 'worker'], ['db', 'postgresql']],
      altEdges: [['c', 'cdn'], ['cdn', 's3'], ['c', 's'], ['s', 'db'], ['s', 'q'], ['q', 'w'], ['w', 's3']],
      badNodes: [['c', 'web-client'], ['s', 'service'], ['db', 'mysql']],
      badEdges: [['c', 's'], ['s', 'db']],
    },
    {
      id: 'ride-hailing',
      altNodes: [['c', 'mobile-client'], ['ws', 'websocket-server'], ['s', 'service'], ['cache', 'in-memory-cache'], ['db', 'cassandra']],
      altEdges: [['c', 'ws'], ['ws', 's'], ['s', 'cache'], ['s', 'db']],
      badNodes: [['c', 'mobile-client'], ['s', 'service'], ['db', 'postgresql']],
      badEdges: [['c', 's'], ['s', 'db']],
    },
    {
      id: 'food-delivery',
      altNodes: [['c', 'web-client'], ['lb', 'load-balancer'], ['s', 'service'], ['db', 'postgresql'], ['cache', 'in-memory-cache'], ['pay', 'payment-gateway']],
      altEdges: [['c', 'lb'], ['lb', 's'], ['s', 'db'], ['s', 'cache'], ['s', 'pay']],
      badNodes: [['c', 'mobile-client'], ['db', 'postgresql']],
      badEdges: [['c', 'db']],
    },
    {
      id: 'ticket-booking',
      altNodes: [['c', 'mobile-client'], ['s', 'service'], ['lock', 'redis'], ['db', 'mysql'], ['pay', 'payment-gateway']],
      altEdges: [['c', 's'], ['s', 'lock'], ['s', 'db'], ['s', 'pay']],
      badNodes: [['c', 'web-client'], ['s', 'service'], ['db', 'postgresql'], ['pay', 'payment-gateway']],
      badEdges: [['c', 's'], ['s', 'db'], ['s', 'pay']],
    },
    {
      id: 'flash-sale',
      altNodes: [['c', 'mobile-client'], ['rl', 'rate-limiter'], ['s', 'service'], ['cache', 'in-memory-cache'], ['q', 'rabbitmq'], ['w', 'worker'], ['db', 'mysql']],
      altEdges: [['c', 'rl'], ['rl', 's'], ['s', 'cache'], ['s', 'q'], ['q', 'w'], ['w', 'db']],
      badNodes: [['c', 'web-client'], ['s', 'service'], ['rl', 'rate-limiter'], ['db', 'postgresql']],
      badEdges: [['c', 's'], ['s', 'rl'], ['s', 'db']],
    },
    {
      id: 'payment-system',
      altNodes: [['c', 'mobile-client'], ['auth', 'auth-service'], ['s', 'service'], ['db', 'mysql'], ['psp', 'payment-gateway']],
      altEdges: [['c', 'auth'], ['auth', 's'], ['s', 'db'], ['s', 'psp']],
      badNodes: [['c', 'web-client'], ['db', 'postgresql']],
      badEdges: [['c', 'db']],
    },
    {
      id: 'ecommerce-orders',
      altNodes: [['c', 'mobile-client'], ['s', 'service'], ['es', 'search-index'], ['db', 'mysql'], ['psp', 'payment-gateway'], ['q', 'message-queue']],
      altEdges: [['c', 's'], ['s', 'es'], ['s', 'db'], ['s', 'psp'], ['s', 'q']],
      badNodes: [['c', 'web-client'], ['s', 'service'], ['db', 'postgresql']],
      badEdges: [['c', 's'], ['s', 'db']],
    },
    {
      id: 'search-autocomplete',
      altNodes: [['c', 'mobile-client'], ['s', 'service'], ['es', 'search-index'], ['a', 'analytics']],
      altEdges: [['c', 's'], ['s', 'es'], ['s', 'a']],
      badNodes: [['c', 'web-client'], ['es', 'elasticsearch']],
      badEdges: [['c', 'es']],
    },
    {
      id: 'web-crawler',
      altNodes: [['sched', 'service'], ['q', 'kafka'], ['w', 'worker'], ['db', 'nosql-db'], ['s3', 'object-storage']],
      altEdges: [['sched', 'q'], ['q', 'w'], ['w', 'db'], ['w', 's3']],
      badNodes: [['sched', 'scheduler'], ['w', 'worker']],
      badEdges: [['sched', 'w']],
    },
    {
      id: 'job-scheduler',
      altNodes: [['sched', 'scheduler'], ['lock', 'redis'], ['db', 'postgresql'], ['q', 'message-queue'], ['w', 'worker']],
      altEdges: [['sched', 'lock'], ['sched', 'db'], ['sched', 'q'], ['q', 'w']],
      badNodes: [['sched', 'scheduler'], ['w', 'worker']],
      badEdges: [['sched', 'w']],
    },
    {
      id: 'distributed-cache',
      altNodes: [['s', 'service'], ['cache', 'in-memory-cache'], ['db', 'nosql-db'], ['mon', 'monitoring']],
      altEdges: [['s', 'cache'], ['s', 'db'], ['cache', 'mon']],
      badNodes: [['c', 'web-client'], ['cache', 'redis']],
      badEdges: [['c', 'cache']],
    },
    {
      id: 'message-queue',
      altNodes: [['s', 'service'], ['q', 'rabbitmq'], ['w', 'worker'], ['dlq', 'dead-letter-queue']],
      altEdges: [['s', 'q'], ['q', 'w'], ['w', 'dlq']],
      badNodes: [['s', 'service'], ['w', 'worker']],
      badEdges: [['s', 'w']],
    },
    {
      id: 'collaborative-editor',
      altNodes: [['c', 'web-client'], ['ws', 'websocket-server'], ['s', 'service'], ['ps', 'pub-sub'], ['db', 'sql-db']],
      altEdges: [['c', 'ws'], ['ws', 's'], ['s', 'ps'], ['s', 'db']],
      badNodes: [['c', 'web-client'], ['s', 'service'], ['db', 'mongodb']],
      badEdges: [['c', 's'], ['s', 'db']],
    },
    {
      id: 'leaderboard',
      altNodes: [['c', 'web-client'], ['s', 'service'], ['cache', 'in-memory-cache'], ['db', 'nosql-db']],
      altEdges: [['c', 's'], ['s', 'cache'], ['s', 'db']],
      badNodes: [['c', 'mobile-client'], ['cache', 'redis']],
      badEdges: [['c', 'cache']],
    },
    {
      id: 'webhook-delivery',
      altNodes: [['s', 'service'], ['q', 'kafka'], ['w', 'worker'], ['ext', 'webhook'], ['dlq', 'dead-letter-queue']],
      altEdges: [['s', 'q'], ['q', 'w'], ['w', 'ext'], ['w', 'dlq']],
      badNodes: [['s', 'service'], ['ext', 'webhook']],
      badEdges: [['s', 'ext']],
    },
    {
      id: 'metrics-logging',
      altNodes: [['s', 'service'], ['q', 'event-stream'], ['w', 'worker'], ['log', 'logging'], ['mon', 'monitoring']],
      altEdges: [['s', 'q'], ['q', 'w'], ['w', 'log'], ['w', 'mon']],
      badNodes: [['s', 'service'], ['es', 'elasticsearch']],
      badEdges: [['s', 'es']],
    },
  ];

  test('Each of the 18 remaining HLD problems passes valid alternatives and fails broken designs', () => {
    for (const tc of PHASE5_CASES) {
      const p = getProblemById(tc.id, 'hld');
      assert.equal(p.id, tc.id);

      const altRes = validateArchitecture(p, buildGraph(tc.altNodes, tc.altEdges));
      assert.equal(altRes.passed, true, `Valid alternative failed for ${tc.id}: ${altRes.summary}`);

      const badRes = validateArchitecture(p, buildGraph(tc.badNodes, tc.badEdges));
      assert.equal(badRes.passed, false, `Broken design unexpectedly passed for ${tc.id}`);
      assert.ok(badRes.feedback.length > 0);
    }
  });
});
