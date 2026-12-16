/**
 * Deterministic System Design Architecture Validator & Request Walkthrough Engine.
 * Supports both HLD flow graphs and LLD class/interface/enum entity graphs.
 * Pure functions — runs in browser with 0ms API/network dependency.
 */

import { nodeSatisfiesCapability } from './nodePalette.js';

function normalizeToken(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function getNodeCapabilities(node) {
  const caps = new Set();
  const rawType = node?.data?.nodeType;
  if (rawType) caps.add(String(rawType).toLowerCase());
  for (const cap of node?.data?.capabilities || []) {
    caps.add(String(cap).toLowerCase());
  }
  return Array.from(caps);
}

function nodeMatchesAnyCapability(node, expectedList) {
  const candidates = Array.isArray(expectedList) ? expectedList : [expectedList];
  const nodeCaps = getNodeCapabilities(node);
  const nodeType = node?.data?.nodeType || '';
  return candidates.some(
    (expected) =>
      nodeSatisfiesCapability(nodeType, expected) ||
      nodeSatisfiesCapability(nodeCaps, expected)
  );
}

function nodeMatchesEntitySynonyms(node, synonyms = []) {
  const normCandidates = [
    node?.data?.label,
    node?.data?.lld?.name,
    ...(node?.data?.aliases || []),
  ]
    .map(normalizeToken)
    .filter(Boolean);

  return synonyms.some((syn) => {
    const target = normalizeToken(syn);
    if (!target) return false;
    return normCandidates.some((cand) => {
      if (cand === target) return true;
      if (target.length >= 5 && cand.length >= target.length && cand.includes(target)) {
        // Prevent enum suffixes (e.g. "ElevatorState") from matching concrete class names like "Elevator"
        const looksLikeEnumSuffix = /(status|state|type)$/.test(cand) && !/(status|state|type)$/.test(target);
        return !looksLikeEnumSuffix;
      }
      return false;
    });
  });
}

function findMatchingNodes(nodes, matcher) {
  if (!matcher) return [];
  if (matcher.synonyms) {
    return nodes.filter((n) => nodeMatchesEntitySynonyms(n, matcher.synonyms));
  }
  const caps = matcher.anyOf || (matcher.capability ? [matcher.capability] : Array.isArray(matcher) ? matcher : []);
  return nodes.filter((n) => nodeMatchesAnyCapability(n, caps));
}

function buildAdjacency(nodes, edges) {
  const outMap = new Map();
  const inDegree = new Map();
  for (const n of nodes) {
    outMap.set(n.id, []);
    inDegree.set(n.id, 0);
  }
  for (const e of edges) {
    if (!outMap.has(e.source) || !outMap.has(e.target)) continue;
    outMap.get(e.source).push({ targetId: e.target, edge: e });
    inDegree.set(e.target, (inDegree.get(e.target) || 0) + 1);
  }
  return { outMap, inDegree };
}

function findDirectedPath(startIds, targetIdSet, outMap) {
  if (!startIds.length || targetIdSet.size === 0) return null;
  const queue = [];
  const visited = new Set();
  const parent = new Map();

  for (const sId of startIds) {
    queue.push(sId);
    visited.add(sId);
  }

  while (queue.length > 0) {
    const curr = queue.shift();
    if (targetIdSet.has(curr) && !startIds.includes(curr)) {
      const nodeIds = [];
      const edgeIds = [];
      let trace = curr;
      while (trace !== undefined) {
        nodeIds.unshift(trace);
        const prev = parent.get(trace);
        if (!prev) break;
        edgeIds.unshift(prev.edgeId);
        trace = prev.from;
      }
      return { nodeIds, edgeIds };
    }
    for (const next of outMap.get(curr) || []) {
      if (!visited.has(next.targetId)) {
        visited.add(next.targetId);
        parent.set(next.targetId, { from: curr, edgeId: next.edge.id });
        queue.push(next.targetId);
      }
    }
  }
  return null;
}

function collectReachableWithout(startIds, blockedIdSet, outMap) {
  const visited = new Set();
  const queue = [];
  for (const id of startIds) {
    if (!blockedIdSet.has(id)) {
      visited.add(id);
      queue.push(id);
    }
  }
  while (queue.length > 0) {
    const curr = queue.shift();
    for (const next of outMap.get(curr) || []) {
      if (!blockedIdSet.has(next.targetId) && !visited.has(next.targetId)) {
        visited.add(next.targetId);
        queue.push(next.targetId);
      }
    }
  }
  return visited;
}

function evaluateHldRule(rule, nodes, edges, { outMap, inDegree }) {
  switch (rule.type) {
    case 'requiredCapability': {
      const expected = rule.anyOf || [rule.capability];
      const matches = findMatchingNodes(nodes, { anyOf: expected });
      if (matches.length > 0) return null;
      return {
        severity: rule.severity || 'error',
        ruleType: rule.type,
        whatYouDid: rule.whatYouDid || `Your diagram does not include a ${rule.label || expected[0]} yet.`,
        whyItIsAProblem: rule.whyItIsAProblem,
        doThisInstead: rule.doThisInstead,
        highlightNodeIds: [],
        highlightEdgeIds: [],
      };
    }

    case 'requiredPath': {
      const fromMatches = findMatchingNodes(nodes, rule.from);
      const toMatches = findMatchingNodes(nodes, rule.to);
      if (fromMatches.length === 0 || toMatches.length === 0) {
        return null; // Handled cleanly by requiredCapability rules so errors don't stack noise
      }
      const targetIds = new Set(toMatches.map((n) => n.id));
      const path = findDirectedPath(
        fromMatches.map((n) => n.id),
        targetIds,
        outMap
      );
      if (path) return null;

      return {
        severity: rule.severity || 'error',
        ruleType: rule.type,
        whatYouDid: rule.whatYouDid,
        whyItIsAProblem: rule.whyItIsAProblem,
        doThisInstead: rule.doThisInstead,
        highlightNodeIds: [...fromMatches.map((n) => n.id), ...toMatches.map((n) => n.id)],
        highlightEdgeIds: [],
      };
    }

    case 'forbiddenDirectConnection': {
      const fromSet = new Set(findMatchingNodes(nodes, rule.from).map((n) => n.id));
      const toSet = new Set(findMatchingNodes(nodes, rule.to).map((n) => n.id));
      const badEdges = edges.filter((e) => fromSet.has(e.source) && toSet.has(e.target));
      if (badEdges.length === 0) return null;

      const involvedNodes = new Set();
      badEdges.forEach((e) => {
        involvedNodes.add(e.source);
        involvedNodes.add(e.target);
      });

      return {
        severity: rule.severity || 'error',
        ruleType: rule.type,
        whatYouDid: rule.whatYouDid,
        whyItIsAProblem: rule.whyItIsAProblem,
        doThisInstead: rule.doThisInstead,
        highlightNodeIds: Array.from(involvedNodes),
        highlightEdgeIds: badEdges.map((e) => e.id),
      };
    }

    case 'order': {
      const beforeNodes = findMatchingNodes(nodes, rule.before);
      const afterNodes = findMatchingNodes(nodes, rule.after);
      if (beforeNodes.length === 0 || afterNodes.length === 0) return null;

      const entryNodes =
        rule.entry && findMatchingNodes(nodes, rule.entry).length > 0
          ? findMatchingNodes(nodes, rule.entry)
          : nodes.filter((n) => (inDegree.get(n.id) || 0) === 0);

      const entryIds = entryNodes.map((n) => n.id);
      if (entryIds.length === 0) return null;

      const beforeIds = new Set(beforeNodes.map((n) => n.id));
      const afterIds = new Set(afterNodes.map((n) => n.id));

      // Check if traffic from entry can reach "after" completely bypassing "before"
      const reachableBypassing = collectReachableWithout(entryIds, beforeIds, outMap);
      const bypassedTargets = afterNodes.filter((n) => reachableBypassing.has(n.id));

      // Also verify that "before" sits upstream on some path to "after"
      const forwardOrderPath = findDirectedPath(
        beforeNodes.map((n) => n.id),
        afterIds,
        outMap
      );

      if (forwardOrderPath && bypassedTargets.length === 0) return null;

      return {
        severity: rule.severity || 'error',
        ruleType: rule.type,
        whatYouDid: rule.whatYouDid,
        whyItIsAProblem: rule.whyItIsAProblem,
        doThisInstead: rule.doThisInstead,
        highlightNodeIds: [
          ...beforeNodes.map((n) => n.id),
          ...afterNodes.map((n) => n.id),
        ],
        highlightEdgeIds: [],
      };
    }

    case 'optionalImprovement': {
      const expected = rule.anyOf || [rule.capability];
      const matches = findMatchingNodes(nodes, { anyOf: expected });
      if (matches.length > 0) return null;
      return {
        severity: 'tip',
        ruleType: rule.type,
        whatYouDid: rule.whatYouDid,
        whyItIsAProblem: rule.whyItIsAProblem,
        doThisInstead: rule.doThisInstead,
        highlightNodeIds: [],
        highlightEdgeIds: [],
      };
    }

    default:
      return null;
  }
}

function evaluateLldRule(rule, nodes, edges) {
  switch (rule.type) {
    case 'requiredEntity': {
      const matches = nodes.filter((n) => nodeMatchesEntitySynonyms(n, rule.synonyms || []));
      if (rule.entityKind && matches.length > 0) {
        const kindOk = matches.some(
          (m) =>
            (m.data?.lld?.kind || m.data?.nodeType || '').toLowerCase() ===
            rule.entityKind.toLowerCase()
        );
        if (kindOk) return null;
      } else if (matches.length > 0) {
        return null;
      }

      return {
        severity: rule.severity || 'error',
        ruleType: rule.type,
        whatYouDid: rule.whatYouDid,
        whyItIsAProblem: rule.whyItIsAProblem,
        doThisInstead: rule.doThisInstead,
        highlightNodeIds: matches.map((m) => m.id),
        highlightEdgeIds: [],
      };
    }

    case 'requiredMethodOrResponsibility': {
      const entityMatches = nodes.filter((n) =>
        nodeMatchesEntitySynonyms(n, rule.entitySynonyms || [])
      );
      if (entityMatches.length === 0) return null; // Covered by requiredEntity

      const hasResponsibility = entityMatches.some((node) => {
        const methods = node.data?.lld?.methods || [];
        const attrs = node.data?.lld?.attributes || [];
        const text = [node.data?.note, ...methods, ...attrs].join(' ').toLowerCase();
        return (rule.keywords || []).some((kw) => text.includes(String(kw).toLowerCase()));
      });

      if (hasResponsibility) return null;
      return {
        severity: rule.severity || 'warning',
        ruleType: rule.type,
        whatYouDid: rule.whatYouDid,
        whyItIsAProblem: rule.whyItIsAProblem,
        doThisInstead: rule.doThisInstead,
        highlightNodeIds: entityMatches.map((m) => m.id),
        highlightEdgeIds: [],
      };
    }

    case 'requiredRelationship': {
      const fromMatches = nodes.filter((n) =>
        nodeMatchesEntitySynonyms(n, rule.fromSynonyms || [])
      );
      const toMatches = nodes.filter((n) =>
        nodeMatchesEntitySynonyms(n, rule.toSynonyms || [])
      );
      if (fromMatches.length === 0 || toMatches.length === 0) return null;

      const fromSet = new Set(fromMatches.map((n) => n.id));
      const toSet = new Set(toMatches.map((n) => n.id));
      const allowedRels = rule.relations
        ? rule.relations.map((r) => r.toLowerCase())
        : null;

      const found = edges.some((e) => {
        const endpointsMatch = rule.bidirectional
          ? (fromSet.has(e.source) && toSet.has(e.target)) ||
            (toSet.has(e.source) && fromSet.has(e.target))
          : fromSet.has(e.source) && toSet.has(e.target);
        if (!endpointsMatch) return false;
        if (!allowedRels) return true;
        const rel = String(e.data?.relation || e.label || 'has').toLowerCase();
        return allowedRels.includes(rel);
      });

      if (found) return null;
      return {
        severity: rule.severity || 'error',
        ruleType: rule.type,
        whatYouDid: rule.whatYouDid,
        whyItIsAProblem: rule.whyItIsAProblem,
        doThisInstead: rule.doThisInstead,
        highlightNodeIds: [...fromMatches.map((n) => n.id), ...toMatches.map((n) => n.id)],
        highlightEdgeIds: [],
      };
    }

    case 'optionalImprovement':
      return evaluateHldRule(rule, nodes, edges, buildAdjacency(nodes, edges));

    default:
      return null;
  }
}

export function buildWalkthroughSteps(problem, nodes = [], edges = []) {
  if (!nodes.length) return [];
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const { outMap, inDegree } = buildAdjacency(nodes, edges);

  const clientStarts = nodes.filter(
    (n) =>
      nodeMatchesAnyCapability(n, ['web-client', 'mobile-client', 'client']) ||
      (inDegree.get(n.id) || 0) === 0
  );

  const queue = clientStarts.length ? [clientStarts[0].id] : [nodes[0].id];
  const visited = new Set([queue[0]]);
  const steps = [];
  const captionMap = problem?.walkthroughCaptions || {};

  let idx = 0;
  while (queue.length > 0 && idx < 16) {
    const currId = queue.shift();
    const node = nodeMap.get(currId);
    if (!node) continue;

    const outgoing = outMap.get(currId) || [];
    const incomingEdge = edges.find((e) => e.target === currId && visited.has(e.source));
    const nodeType = String(node.data?.nodeType || '').toLowerCase();

    let customCaption = captionMap[nodeType];
    if (!customCaption && Array.isArray(node.data?.capabilities)) {
      for (const cap of node.data.capabilities) {
        if (captionMap[cap]) {
          customCaption = captionMap[cap];
          break;
        }
      }
    }

    steps.push({
      stepNumber: idx + 1,
      nodeId: currId,
      edgeId: incomingEdge ? incomingEdge.id : null,
      title: node.data?.label || nodeType || 'Step',
      caption:
        customCaption ||
        node.data?.description ||
        `${node.data?.label || 'Component'} processes the request and forwards it downstream.`,
    });
    idx += 1;

    for (const next of outgoing) {
      if (!visited.has(next.targetId)) {
        visited.add(next.targetId);
        queue.push(next.targetId);
      }
    }
  }

  return steps;
}

export function validateArchitecture(problem, { nodes = [], edges = [] } = {}) {
  if (!nodes || nodes.length === 0) {
    return {
      passed: false,
      score: 0,
      summary: 'Your canvas is empty. Place your first component to start building.',
      feedback: [
        {
          severity: 'error',
          ruleType: 'emptyCanvas',
          whatYouDid: 'You clicked Check before placing any nodes on the canvas.',
          whyItIsAProblem:
            'There are no components yet to receive traffic, process requests, or store data.',
          doThisInstead:
            'Add a Client node, connect it toward a service or gateway, then click Check again.',
          highlightNodeIds: [],
          highlightEdgeIds: [],
        },
      ],
      highlightedNodeIds: [],
      highlightedEdgeIds: [],
      walkthroughSteps: [],
    };
  }

  const graph = buildAdjacency(nodes, edges);
  const feedback = [];
  const isLld = problem?.track === 'lld';

  // Run problem-specific rules
  for (const rule of problem?.rules || []) {
    const item = isLld
      ? evaluateLldRule(rule, nodes, edges)
      : evaluateHldRule(rule, nodes, edges, graph);
    if (item) feedback.push(item);
  }

  // Always check unconnected nodes gently (warning unless graph has >1 nodes with isolated ones)
  const isolated = nodes.filter(
    (n) => (graph.inDegree.get(n.id) || 0) === 0 && (graph.outMap.get(n.id)?.length || 0) === 0
  );

  if (isolated.length > 0 && nodes.length > 1) {
    feedback.push({
      severity: 'warning',
      ruleType: 'unconnectedNode',
      whatYouDid: `You placed ${isolated.map((n) => n.data?.label || n.id).join(', ')}, but did not connect ${isolated.length === 1 ? 'it' : 'them'} to anything.`,
      whyItIsAProblem:
        'An isolated box sits outside the system flow—like buying a new kitchen fridge and never plugging it in.',
      doThisInstead:
        'Draw an arrow connecting it to a neighbor, or remove it if your architecture does not need it.',
      highlightNodeIds: isolated.map((n) => n.id),
      highlightEdgeIds: [],
    });
  } else if (isolated.length === 1 && nodes.length === 1 && (problem?.rules || []).length > 0) {
    feedback.push({
      severity: 'warning',
      ruleType: 'unconnectedNode',
      whatYouDid: `You placed ${isolated[0].data?.label || isolated[0].id} by itself without any arrows.`,
      whyItIsAProblem: 'A system needs connected pieces passing requests or relationships.',
      doThisInstead: 'Add more components and connect them with arrows.',
      highlightNodeIds: [isolated[0].id],
      highlightEdgeIds: [],
    });
  }

  // Sort: errors -> warnings -> tips
  const rank = { error: 0, warning: 1, tip: 2 };
  feedback.sort((a, b) => (rank[a.severity] ?? 9) - (rank[b.severity] ?? 9));

  const errorCount = feedback.filter((f) => f.severity === 'error').length;
  const warningCount = feedback.filter((f) => f.severity === 'warning').length;
  const totalRules = Math.max(1, (problem?.rules || []).filter((r) => r.type !== 'optionalImprovement').length);
  const penalty = errorCount * Math.ceil(75 / totalRules) + warningCount * 10;
  const score = errorCount === 0 ? Math.max(85, 100 - warningCount * 10) : Math.max(10, 100 - penalty);
  const passed = errorCount === 0;

  const highlightedNodeIds = Array.from(
    new Set(feedback.flatMap((f) => f.highlightNodeIds || []))
  );
  const highlightedEdgeIds = Array.from(
    new Set(feedback.flatMap((f) => f.highlightEdgeIds || []))
  );

  const walkthroughSteps = passed ? buildWalkthroughSteps(problem, nodes, edges) : [];

  let summary = '';
  if (passed && feedback.length === 0) {
    summary = 'Great architecture! Every requirement and safety check passed cleanly.';
  } else if (passed) {
    summary = `Solid design! Core flow works (${warningCount} warning${warningCount === 1 ? '' : 's'}, optional tips below).`;
  } else {
    summary = `Found ${errorCount} key issue${errorCount === 1 ? '' : 's'} to fix before this handles scale safely.`;
  }

  return {
    passed,
    score,
    summary,
    feedback,
    highlightedNodeIds,
    highlightedEdgeIds,
    walkthroughSteps,
  };
}
