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

function runRef(problem) {
  const nodes = problem.referenceSolution.nodes.map((rn) =>
    createNodeInstance({ nodeDef: getNodeDefinition(rn.type), id: rn.id, position: rn.position })
  );
  const edges = problem.referenceSolution.edges.map((re, i) =>
    createEdgeConnection({ source: re.source, target: re.target, id: `ref-${i}` })
  );
  return validateArchitecture(problem, { nodes, edges });
}

describe('System Design Lab — Phase 4 First 5 HLD Problems End-to-End', () => {
  test('All 5 flagship HLD problems contain complete educational & validation fields', () => {
    const expectedIds = [
      'url-shortener',
      'rate-limiter',
      'notification-system',
      'whatsapp-chat',
      'file-storage',
    ];
    for (const id of expectedIds) {
      const p = getProblemById(id, 'hld');
      assert.equal(p.id, id);
      assert.ok(p.requirements.length >= 3);
      assert.ok(p.scale.length >= 3);
      assert.ok(p.difficulty);
      assert.ok(p.topics.length >= 3);
      assert.ok(p.allowedNodes.length >= 8);
      for (const nodeId of p.allowedNodes) {
        assert.ok(getNodeDefinition(nodeId), `Invalid allowedNode ${nodeId} in ${id}`);
      }
      assert.ok(p.hints.length >= 3);
      assert.ok(p.tradeOffs.length >= 2);
      assert.ok(p.rules.length >= 5);
      assert.ok(p.referenceSolution.nodes.length >= 4);
      assert.ok(p.referenceSolution.edges.length >= 3);

      const refResult = runRef(p);
      assert.equal(refResult.passed, true, `Reference solution failed for ${id}`);
      assert.ok(refResult.walkthroughSteps.length >= 3);
    }
    assert.ok(HLD_PROBLEMS.length >= 5);
  });

  test('URL Shortener: valid alternative passes & direct Client->DB fails', () => {
    const p = getProblemById('url-shortener');

    const alt = buildGraph(
      [
        ['c', 'mobile-client'],
        ['lb', 'nginx'],
        ['s', 'kubernetes'],
        ['cache', 'in-memory-cache'],
        ['db', 'cassandra'],
        ['mon', 'monitoring'],
      ],
      [
        ['c', 'lb'],
        ['lb', 's'],
        ['s', 'cache'],
        ['s', 'db'],
        ['s', 'mon'],
      ]
    );
    assert.equal(validateArchitecture(p, alt).passed, true);

    const wrongDirect = buildGraph(
      [
        ['c', 'web-client'],
        ['gw', 'api-gateway'],
        ['s', 'service'],
        ['cache', 'redis'],
        ['db', 'mysql'],
      ],
      [
        ['c', 'db'],
        ['c', 'gw'],
        ['gw', 's'],
        ['s', 'cache'],
        ['s', 'db'],
      ]
    );
    const badRes = validateArchitecture(p, wrongDirect);
    assert.equal(badRes.passed, false);
    assert.ok(badRes.feedback.some((f) => f.ruleType === 'forbiddenDirectConnection'));
  });

  test('Rate Limiter: valid alternative passes & Rate Limiter placed AFTER service fails', () => {
    const p = getProblemById('rate-limiter');

    const alt = buildGraph(
      [
        ['c', 'mobile-client'],
        ['rl', 'rate-limiter'],
        ['cache', 'in-memory-cache'],
        ['svc', 'docker'],
      ],
      [
        ['c', 'rl'],
        ['rl', 'cache'],
        ['rl', 'svc'],
      ]
    );
    assert.equal(validateArchitecture(p, alt).passed, true);

    const wrongOrder = buildGraph(
      [
        ['c', 'web-client'],
        ['svc', 'service'],
        ['rl', 'rate-limiter'],
        ['cache', 'redis'],
      ],
      [
        ['c', 'svc'],
        ['svc', 'rl'],
        ['rl', 'cache'],
      ]
    );
    const badRes = validateArchitecture(p, wrongOrder);
    assert.equal(badRes.passed, false);
    assert.ok(badRes.feedback.some((f) => f.ruleType === 'order'));
  });

  test('Notification System: valid Kafka+Serverless alternative passes & synchronous provider call fails', () => {
    const p = getProblemById('notification-system');

    const alt = buildGraph(
      [
        ['api', 'service'],
        ['db', 'nosql-db'],
        ['kafka', 'kafka'],
        ['fn', 'serverless-function'],
        ['sms', 'sms-provider'],
      ],
      [
        ['api', 'db'],
        ['api', 'kafka'],
        ['kafka', 'fn'],
        ['fn', 'sms'],
      ]
    );
    assert.equal(validateArchitecture(p, alt).passed, true);

    const syncWrong = buildGraph(
      [
        ['nr', 'notification-service'],
        ['db', 'postgresql'],
        ['q', 'message-queue'],
        ['w', 'worker'],
        ['em', 'email-provider'],
      ],
      [
        ['nr', 'db'],
        ['nr', 'em'],
        ['q', 'w'],
        ['w', 'em'],
      ]
    );
    const badRes = validateArchitecture(p, syncWrong);
    assert.equal(badRes.passed, false);
    assert.ok(badRes.feedback.some((f) => f.ruleType === 'order'));
  });

  test('WhatsApp Chat: valid alternative passes & missing WebSocket Server fails', () => {
    const p = getProblemById('whatsapp-chat');

    const alt = buildGraph(
      [
        ['c', 'web-client'],
        ['ws', 'websocket-server'],
        ['s', 'kubernetes'],
        ['cache', 'in-memory-cache'],
        ['db', 'mongodb'],
      ],
      [
        ['c', 'ws'],
        ['ws', 's'],
        ['s', 'cache'],
        ['s', 'db'],
      ]
    );
    assert.equal(validateArchitecture(p, alt).passed, true);

    const noWs = buildGraph(
      [
        ['c', 'mobile-client'],
        ['s', 'service'],
        ['cache', 'redis'],
        ['db', 'cassandra'],
      ],
      [
        ['c', 's'],
        ['s', 'cache'],
        ['s', 'db'],
      ]
    );
    const badRes = validateArchitecture(p, noWs);
    assert.equal(badRes.passed, false);
    assert.ok(badRes.feedback.some((f) => /WebSocket/i.test(f.whatYouDid)));
  });

  test('File Storage: valid alternative passes & missing Object Storage fails', () => {
    const p = getProblemById('file-storage');

    const alt = buildGraph(
      [
        ['c', 'mobile-client'],
        ['lb', 'nginx'],
        ['s', 'service'],
        ['meta', 'mysql'],
        ['obj', 'object-storage'],
      ],
      [
        ['c', 'lb'],
        ['lb', 's'],
        ['s', 'meta'],
        ['s', 'obj'],
      ]
    );
    assert.equal(validateArchitecture(p, alt).passed, true);

    const noObj = buildGraph(
      [
        ['c', 'web-client'],
        ['gw', 'api-gateway'],
        ['s', 'service'],
        ['meta', 'postgresql'],
      ],
      [
        ['c', 'gw'],
        ['gw', 's'],
        ['s', 'meta'],
      ]
    );
    const badRes = validateArchitecture(p, noObj);
    assert.equal(badRes.passed, false);
    assert.ok(badRes.feedback.some((f) => /Object Storage/i.test(f.whatYouDid)));
  });
});
