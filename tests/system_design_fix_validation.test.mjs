import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ALL_PROBLEMS, HLD_PROBLEMS, LLD_PROBLEMS } from '../lib/system-design/problems/index.js';
import { validateArchitecture } from '../lib/system-design/validatorEngine.js';
import { getGlobalSearchItems, searchCatalog } from '../lib/search/catalogSearch.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function hydrateSolution(problem) {
  const nodes = problem.referenceSolution.nodes.map((n) => ({
    ...n,
    data: {
      label: n.label || n.type,
      nodeType: n.type,
      lld: n.lld,
    },
  }));
  const edges = problem.referenceSolution.edges.map((e, i) => ({
    id: `ref-${i}`,
    ...e,
    data: { relation: e.relation || (problem.track === 'lld' ? 'has' : 'calls') },
  }));
  return { nodes, edges };
}

function buildStraightLineGraph(problem) {
  const { nodes } = hydrateSolution(problem);
  const edges = [];
  for (let i = 0; i < nodes.length - 1; i += 1) {
    edges.push({
      id: `sl-${i}`,
      source: nodes[i].id,
      target: nodes[i + 1].id,
      data: { relation: problem.track === 'lld' ? 'uses' : 'calls' },
    });
  }
  return { nodes, edges };
}

function buildAlternativeValidHldDesign(problem) {
  const { nodes, edges } = hydrateSolution(problem);
  const altNodes = nodes.map((n) => {
    const nt = n.data.nodeType;
    let swapped = nt;
    if (nt === 'web-client') swapped = 'mobile-client';
    else if (nt === 'mobile-client') swapped = 'web-client';
    else if (nt === 'redis') swapped = 'in-memory-cache';
    else if (nt === 'kafka') swapped = 'event-stream';
    else if (nt === 'rabbitmq') swapped = 'message-queue';
    else if (nt === 'postgresql') swapped = 'mysql';
    else if (nt === 'amazon-s3') swapped = 'object-storage';
    else if (nt === 'elasticsearch') swapped = 'search-index';

    // Some rules check specifically for client/service capability; keep valid aliases
    return {
      ...n,
      type: swapped,
      data: {
        ...n.data,
        nodeType: swapped,
        label: swapped,
      },
    };
  });

  const altEdges = [...edges];
  // Add an extra valid observability node + edge (must never penalize extra valid components)
  const computeOrEdge =
    altNodes.find((n) => n.data.nodeType === 'service') ||
    altNodes.find((n) => n.data.nodeType === 'api-gateway') ||
    altNodes[0];
  if (computeOrEdge) {
    const monId = `${problem.id}-alt-mon`;
    altNodes.push({
      id: monId,
      type: 'monitoring',
      position: { x: 960, y: 420 },
      data: { label: 'Monitoring', nodeType: 'monitoring' },
    });
    altEdges.push({
      id: 'alt-edge-mon',
      source: computeOrEdge.id,
      target: monId,
      data: { relation: 'calls' },
    });
  }

  // Test real-world callback / read-through / WebSocket patterns where relevant
  const payNode = altNodes.find((n) => n.data.nodeType === 'payment-gateway');
  const gwOrSvc =
    altNodes.find((n) => n.data.nodeType === 'api-gateway') ||
    altNodes.find((n) => n.data.nodeType === 'service');
  if (payNode && gwOrSvc) {
    altEdges.push({
      id: 'alt-psp-callback',
      source: payNode.id,
      target: gwOrSvc.id,
      data: { relation: 'calls' },
    });
  }

  const dbNode = altNodes.find((n) =>
    ['sql-db', 'postgresql', 'mysql', 'nosql-db', 'mongodb', 'cassandra'].includes(n.data.nodeType)
  );
  const cacheNode = altNodes.find((n) => ['redis', 'in-memory-cache'].includes(n.data.nodeType));
  if (cacheNode && dbNode && problem.id !== 'leaderboard') {
    // Read-through cache fallback is valid outside explicit direct-bypass rules
    altEdges.push({
      id: 'alt-read-through',
      source: cacheNode.id,
      target: dbNode.id,
      data: { relation: 'calls' },
    });
  }

  return { nodes: altNodes, edges: altEdges };
}

function buildAlternativeValidLldDesign(problem) {
  const { nodes, edges } = hydrateSolution(problem);
  const altNodes = nodes.map((n) => ({
    ...n,
    data: { ...n.data, lld: n.data.lld ? { ...n.data.lld } : undefined },
  }));
  let altEdges = [...edges];

  if (problem.id === 'movie-seat-booking') {
    // Alternative valid design: TheaterScreen -[has]-> Show instead of Show -[uses]-> TheaterScreen
    altEdges = altEdges.map((e) =>
      e.source === 'mb-show' && e.target === 'mb-screen'
        ? { ...e, source: 'mb-screen', target: 'mb-show', label: 'has', data: { relation: 'has' } }
        : e
    );
  } else {
    // Add an extra valid Strategy/Implementation or Enum dependency without breaking invariants
    const targetInterface = altNodes.find((n) => n.data.lld?.kind === 'interface');
    if (targetInterface) {
      const extraId = `${problem.id}-alt-impl`;
      altNodes.push({
        id: extraId,
        type: 'lld-class',
        position: { x: 820, y: 380 },
        data: {
          label: 'WeekendPolicy',
          nodeType: 'lld-class',
          lld: { kind: 'class', name: 'WeekendPolicy', attributes: [], methods: ['execute()'] },
        },
      });
      altEdges.push({
        id: 'alt-impl-edge',
        source: extraId,
        target: targetInterface.id,
        label: 'implements',
        data: { relation: 'implements' },
      });
    } else {
      const enumNode = altNodes.find((n) => n.data.lld?.kind === 'enum');
      const rootClass = altNodes[0];
      if (enumNode && rootClass) {
        altEdges.push({
          id: 'alt-enum-use',
          source: rootClass.id,
          target: enumNode.id,
          label: 'uses',
          data: { relation: 'uses' },
        });
      }
    }
  }

  return { nodes: altNodes, edges: altEdges };
}

// Intentionally allowed single-arrow reversals (two-way WebSocket telemetry in Food Delivery
// while requests still flow forward Client -> API Gateway -> Order Service).
const ALLOWED_REVERSALS = new Set([
  'food-delivery:fd-client->fd-ws',
  'food-delivery:fd-ws->fd-svc',
]);

describe('System Design Lab — Wrong-Direction Checker, Straight-Line & Reversal Rejection', () => {
  test('all 23 HLD + 5 LLD reference solutions pass cleanly with 0 errors', () => {
    assert.equal(HLD_PROBLEMS.length, 23);
    assert.equal(LLD_PROBLEMS.length, 5);

    for (const problem of ALL_PROBLEMS) {
      const res = validateArchitecture(problem, hydrateSolution(problem));
      assert.equal(
        res.passed,
        true,
        `Expected reference solution to pass for ${problem.id}, got errors: ${JSON.stringify(
          res.feedback.filter((f) => f.severity === 'error')
        )}`
      );
    }
  });

  test('straight-line sequential chains fail for all 23 HLD and 5 LLD problems with explanations and edge highlights', () => {
    for (const problem of ALL_PROBLEMS) {
      const straight = buildStraightLineGraph(problem);
      const res = validateArchitecture(problem, straight);
      assert.equal(
        res.passed,
        false,
        `Expected straight-line chain to FAIL for ${problem.id}`
      );
      const errors = res.feedback.filter((f) => f.severity === 'error');
      assert.ok(errors.length > 0, `Expected at least 1 error feedback item for ${problem.id}`);
      for (const err of errors) {
        assert.ok(err.whatYouDid && err.whyItIsAProblem && err.doThisInstead);
      }
      assert.ok(
        res.highlightedNodeIds.length > 0 || res.highlightedEdgeIds.length > 0,
        `Expected highlighted nodes or edges on failure for ${problem.id}`
      );
    }
  });

  test('reversing any essential single arrow fails across all 23 HLD and 5 LLD problems', () => {
    for (const problem of ALL_PROBLEMS) {
      const { nodes, edges: refEdges } = hydrateSolution(problem);
      for (let i = 0; i < refEdges.length; i += 1) {
        const flipped = refEdges[i];
        const key = `${problem.id}:${flipped.source}->${flipped.target}`;
        const edges = refEdges.map((e, idx) =>
          idx === i ? { ...e, source: e.target, target: e.source } : e
        );
        const res = validateArchitecture(problem, { nodes, edges });
        if (ALLOWED_REVERSALS.has(key)) {
          assert.equal(
            res.passed,
            true,
            `Expected documented two-way pattern ${key} to be allowed`
          );
        } else {
          assert.equal(
            res.passed,
            false,
            `Expected reversing essential arrow ${key} to FAIL`
          );
          const hasInvalidConn = res.feedback.some((f) => f.ruleType === 'invalidConnection');
          if (hasInvalidConn) {
            assert.ok(
              res.highlightedEdgeIds.includes(flipped.id),
              `Expected invalidConnection to highlight flipped edge ${flipped.id} in ${key}`
            );
          }
        }
      }
    }
  });

  test('genuinely different valid alternative designs pass for all 23 HLD and 5 LLD problems', () => {
    for (const problem of HLD_PROBLEMS) {
      const alt = buildAlternativeValidHldDesign(problem);
      const res = validateArchitecture(problem, alt);
      assert.equal(
        res.passed,
        true,
        `Expected valid alternative HLD design to pass for ${problem.id}, got: ${JSON.stringify(
          res.feedback.filter((f) => f.severity === 'error')
        )}`
      );
    }

    for (const problem of LLD_PROBLEMS) {
      const alt = buildAlternativeValidLldDesign(problem);
      const res = validateArchitecture(problem, alt);
      assert.equal(
        res.passed,
        true,
        `Expected valid alternative LLD design to pass for ${problem.id}, got: ${JSON.stringify(
          res.feedback.filter((f) => f.severity === 'error')
        )}`
      );
    }
  });

  test('explicit shared connection grammar patterns (CDC, callbacks, enums, interfaces)', () => {
    const urlShortener = HLD_PROBLEMS.find((p) => p.id === 'url-shortener');
    const base = hydrateSolution(urlShortener);
    // CDC: PostgreSQL -> Kafka -> Analytics is valid
    const cdcRes = validateArchitecture(urlShortener, {
      nodes: [
        ...base.nodes,
        { id: 'cdc-k', type: 'kafka', data: { label: 'Kafka', nodeType: 'kafka' } },
        { id: 'cdc-a', type: 'analytics', data: { label: 'Analytics', nodeType: 'analytics' } },
      ],
      edges: [
        ...base.edges,
        { id: 'e-cdc-1', source: 'url-db', target: 'cdc-k', data: { relation: 'calls' } },
        { id: 'e-cdc-2', source: 'cdc-k', target: 'cdc-a', data: { relation: 'calls' } },
      ],
    });
    assert.equal(cdcRes.passed, true);

    // Non-CDC DB -> Client or DB -> Redis must fail and highlight the wrong arrow
    const badDbRes = validateArchitecture(urlShortener, {
      nodes: base.nodes,
      edges: [
        ...base.edges,
        { id: 'e-bad-db', source: 'url-db', target: 'url-redis', data: { relation: 'calls' } },
      ],
    });
    assert.equal(badDbRes.passed, false);
    assert.equal(badDbRes.highlightedEdgeIds.includes('e-bad-db'), true);
  });

  test('UI direction guidance, HomeHeader Lab swap, Search filter, and Footer discovery links', () => {
    const shellSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/system-design/SystemDesignLabShell.js'),
      'utf8'
    );
    assert.match(shellSrc, /request or data flow direction/i);

    const homeHeaderSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/home/HomeHeader.js'),
      'utf8'
    );
    assert.equal(
      homeHeaderSrc.includes('/system-design-notes'),
      false,
      'HomeHeader should replace System Design Notes ₹15 button with System Design Lab'
    );
    assert.match(homeHeaderSrc, /\/labs\/system-design/);
    assert.match(homeHeaderSrc, /isSystemDesignLabEnabled/);

    const prev = process.env.NEXT_PUBLIC_SYSTEM_DESIGN_LAB;
    try {
      process.env.NEXT_PUBLIC_SYSTEM_DESIGN_LAB = 'true';
      const items = getGlobalSearchItems();
      const systemDesignItems = items.filter((i) => i.category === 'System Design');
      assert.ok(
        systemDesignItems.some((i) => i.route === '/labs/system-design'),
        'Search System Design filter must include System Design Lab'
      );
      assert.ok(
        systemDesignItems.some((i) => i.route === '/system-design-notes'),
        'Search System Design filter must retain System Design Notes'
      );
      const queryMatch = searchCatalog({ query: 'system design', items });
      assert.ok(queryMatch.results.some((r) => r.route === '/labs/system-design'));
      assert.ok(queryMatch.results.some((r) => r.route === '/system-design-notes'));
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_SYSTEM_DESIGN_LAB;
      else process.env.NEXT_PUBLIC_SYSTEM_DESIGN_LAB = prev;
    }

    for (const footerRel of [
      'src/components/Footer.js',
      'src/components/home/HomeFooter.js',
    ]) {
      const fSrc = fs.readFileSync(path.join(ROOT, footerRel), 'utf8');
      assert.match(fSrc, /\/labs\/system-design/);
      assert.match(fSrc, /\/system-design-notes/);
    }
  });
});
