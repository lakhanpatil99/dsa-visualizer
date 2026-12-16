/**
 * Deterministic System Design Architecture Validator & Request Walkthrough Engine.
 * Enforces real request/data direction grammar alongside problem-specific paths.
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
        const looksLikeEnumSuffix =
          /(status|state|type)$/.test(cand) && !/(status|state|type)$/.test(target);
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
  const caps =
    matcher.anyOf ||
    (matcher.capability ? [matcher.capability] : Array.isArray(matcher) ? matcher : []);
  return nodes.filter((n) => nodeMatchesAnyCapability(n, caps));
}

const ROLE_BY_TYPE = Object.freeze({
  'web-client': 'client',
  'mobile-client': 'client',
  dns: 'dns',
  cdn: 'cdn',
  'load-balancer': 'edge',
  nginx: 'edge',
  'api-gateway': 'edge',
  'rate-limiter': 'edge',
  'websocket-server': 'websocket',
  service: 'compute',
  worker: 'compute',
  'serverless-function': 'compute',
  docker: 'compute',
  kubernetes: 'compute',
  'notification-service': 'compute',
  scheduler: 'scheduler',
  'id-generator': 'idgen',
  'in-memory-cache': 'cache',
  redis: 'cache',
  'distributed-lock': 'lock',
  'message-queue': 'queue',
  rabbitmq: 'queue',
  'event-stream': 'queue',
  kafka: 'queue',
  'pub-sub': 'queue',
  'dead-letter-queue': 'dlq',
  'sql-db': 'db',
  postgresql: 'db',
  mysql: 'db',
  'nosql-db': 'db',
  mongodb: 'db',
  cassandra: 'db',
  'search-index': 'search',
  elasticsearch: 'search',
  'data-warehouse': 'warehouse',
  'object-storage': 'objectstore',
  'amazon-s3': 'objectstore',
  'payment-gateway': 'paymentgw',
  webhook: 'webhook',
  'email-provider': 'extprovider',
  'sms-provider': 'extprovider',
  'push-provider': 'extprovider',
  'chat-app': 'extprovider',
  'auth-service': 'auth',
  'service-discovery': 'discovery',
  monitoring: 'obs',
  logging: 'obs',
  analytics: 'obs',
});

function getNodeRole(node) {
  const t = String(node?.data?.nodeType || '').toLowerCase();
  return ROLE_BY_TYPE[t] || 'compute';
}

function makeConnectionViolation(edge, sourceNode, targetNode, whyItIsAProblem, doThisInstead) {
  const sLabel = sourceNode?.data?.label || edge.source;
  const tLabel = targetNode?.data?.label || edge.target;
  return {
    severity: 'error',
    ruleType: 'invalidConnection',
    whatYouDid: `You drew an arrow from ${sLabel} → ${tLabel}.`,
    whyItIsAProblem,
    doThisInstead,
    highlightNodeIds: [edge.source, edge.target],
    highlightEdgeIds: [edge.id],
  };
}

/**
 * Shared HLD request/data direction rules covering real patterns
 * (CDC DB->Kafka, read-through Cache->DB, callbacks/webhooks, WebSocket two-way)
 * while rejecting reversed/nonsensical chains.
 */
function evaluateSharedHldConnectionRules(nodes, edges) {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const violations = [];

  for (const edge of edges) {
    const src = nodeMap.get(edge.source);
    const dst = nodeMap.get(edge.target);
    if (!src || !dst) continue;

    const sRole = getNodeRole(src);
    const dRole = getNodeRole(dst);
    const sType = String(src.data?.nodeType || '').toLowerCase();
    const dType = String(dst.data?.nodeType || '').toLowerCase();

    // 1. Incoming arrows to User Clients: only WebSocket push or Push Provider notifications allowed
    if (dRole === 'client' && sRole !== 'websocket' && sType !== 'push-provider') {
      violations.push(
        makeConnectionViolation(
          edge,
          src,
          dst,
          'Clients initiate requests outward—servers, databases, and gateways do not start connections back into a user’s browser like a normal client request.',
          `Reverse the arrow so traffic flows from ${dst.data?.label || 'Client'} → ${src.data?.label || 'server'}.`
        )
      );
      continue;
    }

    // 2. ID Generator never calls databases, caches, queues, workers, or gateways
    if (sRole === 'idgen' && dRole !== 'obs') {
      violations.push(
        makeConnectionViolation(
          edge,
          src,
          dst,
          'An ID Generator is a helper called by a service to mint unique numbers—it never forwards requests to databases or other infrastructure.',
          `Point your Backend Service → ${src.data?.label || 'ID Generator'}, and connect Service → ${dst.data?.label || 'destination'} separately.`
        )
      );
      continue;
    }

    // 3. Distributed Lock is passive/called by services; it never calls DBs, queues, or services
    if (sRole === 'lock' && dRole !== 'obs') {
      violations.push(
        makeConnectionViolation(
          edge,
          src,
          dst,
          'A Distributed Lock only grants/releases leases when a service asks—it never calls databases, queues, or servers downstream.',
          `Connect your Backend Service or Scheduler → ${src.data?.label || 'Lock'}, and Service → ${dst.data?.label || 'destination'} separately.`
        )
      );
      continue;
    }

    // 4. Dead-Letter Queue is an error sink
    if (sRole === 'dlq' && dRole !== 'obs') {
      violations.push(
        makeConnectionViolation(
          edge,
          src,
          dst,
          'A Dead-Letter Queue stores failed messages safely—it should never push unverified failures straight into workers or external providers.',
          'Point Workers or Queues → Dead-Letter Queue to store failed jobs, optionally Monitoring for alerts.'
        )
      );
      continue;
    }

    // 5. Cache (Redis / In-Memory Cache): allow read-through Cache->DB/Search and Cache->Obs; block everything else
    if (sRole === 'cache' && !['db', 'search', 'obs'].includes(dRole)) {
      violations.push(
        makeConnectionViolation(
          edge,
          src,
          dst,
          'In-memory caches answer fast lookups from services (or fall back read-through to a DB)—they do not call gateways, queues, ID generators, locks, or workers.',
          `Connect your Service or Worker → ${src.data?.label || 'Cache'} directly instead of chaining out of the cache.`
        )
      );
      continue;
    }

    // 6. Passive Databases & Search/Warehouse: allow CDC (-> queue), search sync, warehouse ETL, obs, db->db; block backwards service/cache/client/provider calls
    if (sRole === 'db') {
      const allowedFromDb = ['queue', 'search', 'warehouse', 'obs', 'db'];
      if (!allowedFromDb.includes(dRole)) {
        violations.push(
          makeConnectionViolation(
            edge,
            src,
            dst,
            'A Database passively stores records (or emits CDC streams to Kafka/queues)—it does not call services, caches, locks, payment gateways, or clients.',
            `Draw the arrow from your Service or Worker → ${src.data?.label || 'Database'} instead.`
          )
        );
        continue;
      }
    }

    if (sRole === 'search' || sRole === 'warehouse') {
      const allowedFromSearch = sRole === 'search' ? ['obs'] : ['obs', 'analytics'];
      if (!allowedFromSearch.includes(dRole)) {
        violations.push(
          makeConnectionViolation(
            edge,
            src,
            dst,
            'A Search Index or Warehouse answers queries from services—it does not orchestrate writes to databases, queues, or external services.',
            `Have your Service or Worker call ${src.data?.label || 'the store'} directly.`
          )
        );
        continue;
      }
    }

    // 7. Object Storage (S3): may trigger async Queue/Events (-> queue/obs), never initiates pulls to CDN/Service/Search
    if (sRole === 'objectstore' && !['queue', 'obs'].includes(dRole)) {
      violations.push(
        makeConnectionViolation(
          edge,
          src,
          dst,
          'Object Storage holds files passively—clients/CDNs pull downloads from it, and services/workers upload blobs into it.',
          `Point CDN / Service / Worker → ${src.data?.label || 'Object Storage'}.`
        )
      );
      continue;
    }

    // 8. External Providers: Email/SMS/Chat/Push never call internal servers/workers/queues
    if (sRole === 'extprovider') {
      const allowedExt =
        sType === 'push-provider' ? ['client', 'obs'] : ['obs'];
      if (!allowedExt.includes(dRole)) {
        violations.push(
          makeConnectionViolation(
            edge,
            src,
            dst,
            'External delivery providers receive dispatches from your workers—they do not execute your internal workers, queues, or other providers.',
            `Draw your Worker / Service → ${src.data?.label || 'Provider'}.`
          )
        );
        continue;
      }
    }

    // 9. Payment Gateway / Webhook target: callbacks allowed ONLY into edge gateway, service, queue, or obs (never directly into workers, DLQ, DB, or cache)
    if ((sRole === 'paymentgw' || sRole === 'webhook') && !['edge', 'compute', 'queue', 'obs'].includes(dRole)) {
      violations.push(
        makeConnectionViolation(
          edge,
          src,
          dst,
          'External payment gateways and webhooks only notify your public gateway/service callback—never internal storage, locks, or monitoring.',
          `Send requests from your Service or Worker → ${src.data?.label || 'external gateway'}.`
        )
      );
      continue;
    }

    if ((sRole === 'paymentgw' || sRole === 'webhook') && (dType === 'worker' || dType === 'dlq')) {
      violations.push(
        makeConnectionViolation(
          edge,
          src,
          dst,
          'External gateways/webhooks receive deliveries from your background workers—they should not call back straight into an internal background worker.',
          `Keep outbound calls flowing Worker → ${src.data?.label || 'Webhook/PSP'}.`
        )
      );
      continue;
    }

    // 10. Observability sinks (monitoring, logging, analytics) never call runtime traffic nodes
    if (sRole === 'obs' && !['obs', 'warehouse'].includes(dRole)) {
      violations.push(
        makeConnectionViolation(
          edge,
          src,
          dst,
          'Monitoring, logging, and analytics observe your system passively—they never route live customer or worker requests.',
          `Point your Service, Worker, or Queue → ${src.data?.label || 'Observability'}.`
        )
      );
      continue;
    }

    // 11. Service Discovery: passive registry queried by services/brokers
    if (sRole === 'discovery' && dRole !== 'obs') {
      violations.push(
        makeConnectionViolation(
          edge,
          src,
          dst,
          'Service Discovery is a lookup directory queried by services and brokers—it does not send runtime data downstream to caches or workers.',
          `Connect your Service or Broker → ${src.data?.label || 'Service Discovery'}.`
        )
      );
      continue;
    }

    // 12. Compute (Service / Worker / Serverless) should not call backwards upstream into Edge proxies/Gateways/CDNs
    if (sRole === 'compute' && (dRole === 'edge' || dRole === 'cdn')) {
      violations.push(
        makeConnectionViolation(
          edge,
          src,
          dst,
          'Requests enter through CDNs, Load Balancers, Rate Limiters, and API Gateways into Services—backend services do not call backward into entry gateways.',
          `Reverse the arrow so ${dst.data?.label || 'Gateway/CDN'} → ${src.data?.label || 'Service'}.`
        )
      );
      continue;
    }

    // 13. Queue / Event Stream does not call backwards into Gateways, Clients, Caches, Locks, or ID Generators
    if (sRole === 'queue' && ['client', 'edge', 'cdn', 'dns', 'idgen', 'lock', 'cache', 'objectstore'].includes(dRole)) {
      violations.push(
        makeConnectionViolation(
          edge,
          src,
          dst,
          'Queues and event streams hand events off to consumer Workers or Services—they do not push backwards into caches, locks, clients, or gateways.',
          'Connect Queues → Background Workers (or consumer Services).'
        )
      );
      continue;
    }

    // 14. WebSocket Gateway does not sit after Storage
    if (sRole === 'edge' && dRole === 'cdn') {
      violations.push(
        makeConnectionViolation(
          edge,
          src,
          dst,
          'A CDN sits at the network edge in front of origins—an internal API Gateway or Rate Limiter does not route user traffic forward into a CDN.',
          'Connect Client → CDN → Origin/Storage, or Client → API Gateway → Service separately.'
        )
      );
      continue;
    }

    // 15. Auth Service verifies tokens when called by Gateways/Services; it does not call upstream into Clients or Edge Gateways
    if (sRole === 'auth' && ['client', 'edge', 'cdn', 'dns'].includes(dRole)) {
      violations.push(
        makeConnectionViolation(
          edge,
          src,
          dst,
          'Auth Services answer verification requests from your Gateway or Backend Services—they do not call upstream into edge gateways or clients.',
          `Reverse the arrow so ${dst.data?.label || 'API Gateway'} → ${src.data?.label || 'Auth Service'}.`
        )
      );
    }
  }

  return violations;
}

function inferLldKind(node) {
  const explicit = node?.data?.lld?.kind;
  if (explicit) return String(explicit).toLowerCase();
  const nt = String(node?.data?.nodeType || '').toLowerCase();
  if (nt === 'lld-interface') return 'interface';
  if (nt === 'lld-enum') return 'enum';
  if (nt === 'lld-abstract') return 'abstract-class';
  return 'class';
}

/**
 * Shared LLD OOP grammar checks:
 * - Enums cannot originate outgoing relationships
 * - `implements` must go concrete Class -> Interface
 * - `inherits` must stay Class -> Class or Interface -> Interface
 * - Interfaces must not depend on concrete Classes (`has` / `uses` points Class -> Interface)
 */
function evaluateSharedLldConnectionRules(nodes, edges) {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const violations = [];

  for (const edge of edges) {
    const src = nodeMap.get(edge.source);
    const dst = nodeMap.get(edge.target);
    if (!src || !dst) continue;

    const sKind = inferLldKind(src);
    const dKind = inferLldKind(dst);
    const sName = src.data?.lld?.name || src.data?.label || edge.source;
    const dName = dst.data?.lld?.name || dst.data?.label || edge.target;
    const rel = String(edge.data?.relation || edge.label || 'has').toLowerCase();

    if (sKind === 'enum') {
      violations.push(
        makeConnectionViolation(
          edge,
          src,
          dst,
          'An Enum is just a fixed list of constant values—it cannot own classes or invoke dependencies.',
          `Reverse the arrow so ${dName} —uses→ ${sName}.`
        )
      );
      continue;
    }

    if (rel === 'implements' && !(sKind === 'class' && dKind === 'interface')) {
      violations.push(
        makeConnectionViolation(
          edge,
          src,
          dst,
          `An \`implements\` arrow must start from a concrete Class and point to an Interface (not ${sKind} → ${dKind}).`,
          `Make sure the concrete Class points with \`implements\` → the Interface.`
        )
      );
      continue;
    }

    if (sKind === 'interface' && dKind === 'class') {
      violations.push(
        makeConnectionViolation(
          edge,
          src,
          dst,
          'Interfaces define abstract contracts—they should not own or depend on concrete classes (Dependency Inversion).',
          `Reverse the arrow so ${dName} —uses/implements→ ${sName}.`
        )
      );
      continue;
    }

    if (rel === 'inherits' && sKind !== dKind) {
      violations.push(
        makeConnectionViolation(
          edge,
          src,
          dst,
          `\`inherits\` means subclass extends superclass of the same kind (Class → Class or Interface → Interface).`,
          `Use \`implements\` if a Class realizes an Interface, or point Subclass → Superclass.`
        )
      );
    }
  }

  return violations;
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

function isAllowedIntermediateNode(node, rule) {
  if (!node) return false;
  if (Array.isArray(rule.through) && rule.through.length > 0) {
    return nodeMatchesAnyCapability(node, rule.through);
  }
  if (Array.isArray(rule.forbidIntermediate) && rule.forbidIntermediate.length > 0) {
    return !nodeMatchesAnyCapability(node, rule.forbidIntermediate);
  }
  return true;
}

function findDirectedPath(startIds, targetIdSet, outMap, nodeMap = null, rule = {}) {
  if (!startIds.length || targetIdSet.size === 0) return null;
  const startSet = new Set(startIds);
  const queue = [];
  const visited = new Set();
  const parent = new Map();

  for (const sId of startIds) {
    queue.push({ id: sId, hops: 0 });
    visited.add(sId);
  }

  while (queue.length > 0) {
    const { id: curr, hops } = queue.shift();
    if (targetIdSet.has(curr) && !startSet.has(curr)) {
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

    if (rule.direct && hops >= 1) continue;

    for (const next of outMap.get(curr) || []) {
      const nextHops = hops + 1;
      if (rule.direct && !targetIdSet.has(next.targetId)) continue;
      if (
        !targetIdSet.has(next.targetId) &&
        nodeMap &&
        !isAllowedIntermediateNode(nodeMap.get(next.targetId), rule)
      ) {
        continue;
      }
      if (!visited.has(next.targetId)) {
        visited.add(next.targetId);
        parent.set(next.targetId, { from: curr, edgeId: next.edge.id });
        queue.push({ id: next.targetId, hops: nextHops });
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

function evaluateHldRule(rule, nodes, edges, { outMap, inDegree }, nodeMap) {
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
        if (rule.whenBothPresentOnly) return null;
        return null; // Handled by requiredCapability rules so missing-node errors don't stack noise
      }
      const targetIds = new Set(toMatches.map((n) => n.id));
      const path = findDirectedPath(
        fromMatches.map((n) => n.id),
        targetIds,
        outMap,
        nodeMap,
        rule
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

      const reachableBypassing = collectReachableWithout(entryIds, beforeIds, outMap);
      const bypassedTargets = afterNodes.filter((n) => reachableBypassing.has(n.id));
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
          (m) => inferLldKind(m) === rule.entityKind.toLowerCase()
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
      if (entityMatches.length === 0) return null;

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
      const reverseRels = rule.allowReverseRelations
        ? rule.allowReverseRelations.map((r) => r.toLowerCase())
        : null;

      const found = edges.some((e) => {
        const rel = String(e.data?.relation || e.label || 'has').toLowerCase();
        const forward = fromSet.has(e.source) && toSet.has(e.target);
        if (forward) {
          return !allowedRels || allowedRels.includes(rel);
        }
        if (reverseRels && toSet.has(e.source) && fromSet.has(e.target)) {
          return reverseRels.includes(rel);
        }
        if (rule.bidirectional && toSet.has(e.source) && fromSet.has(e.target)) {
          return !allowedRels || allowedRels.includes(rel);
        }
        return false;
      });

      if (rule.onlyWhenDirectlyConnected) {
        const anyDirectEdge = edges.some(
          (e) =>
            (fromSet.has(e.source) && toSet.has(e.target)) ||
            (toSet.has(e.source) && fromSet.has(e.target))
        );
        if (!anyDirectEdge) return null;
      }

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
      return evaluateHldRule(
        rule,
        nodes,
        edges,
        buildAdjacency(nodes, edges),
        new Map(nodes.map((n) => [n.id, n]))
      );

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

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const graph = buildAdjacency(nodes, edges);
  const feedback = [];
  const isLld = problem?.track === 'lld';

  // 1. Problem-specific rules first so explicit domain/order rules lead feedback
  for (const rule of problem?.rules || []) {
    const item = isLld
      ? evaluateLldRule(rule, nodes, edges)
      : evaluateHldRule(rule, nodes, edges, graph, nodeMap);
    if (item) feedback.push(item);
  }

  // 2. Shared connection direction grammar rules
  const sharedViolations = isLld
    ? evaluateSharedLldConnectionRules(nodes, edges)
    : evaluateSharedHldConnectionRules(nodes, edges);
  feedback.push(...sharedViolations);

  // 3. Unconnected node check (gentle warning so learners connect placed boxes)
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

  // Deduplicate identical edge violation cards if multiple match
  const seenKeys = new Set();
  const dedupedFeedback = [];
  for (const item of feedback) {
    const key = `${item.ruleType}|${item.whatYouDid}|${(item.highlightEdgeIds || []).join(',')}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      dedupedFeedback.push(item);
    }
  }

  const rank = { error: 0, warning: 1, tip: 2 };
  dedupedFeedback.sort((a, b) => (rank[a.severity] ?? 9) - (rank[b.severity] ?? 9));

  const errorCount = dedupedFeedback.filter((f) => f.severity === 'error').length;
  const warningCount = dedupedFeedback.filter((f) => f.severity === 'warning').length;
  const totalRules = Math.max(
    1,
    (problem?.rules || []).filter((r) => r.type !== 'optionalImprovement').length
  );
  const penalty = errorCount * Math.ceil(75 / totalRules) + warningCount * 10;
  const score =
    errorCount === 0 ? Math.max(85, 100 - warningCount * 10) : Math.max(10, 100 - penalty);
  const passed = errorCount === 0;

  const highlightedNodeIds = Array.from(
    new Set(dedupedFeedback.flatMap((f) => f.highlightNodeIds || []))
  );
  const highlightedEdgeIds = Array.from(
    new Set(dedupedFeedback.flatMap((f) => f.highlightEdgeIds || []))
  );

  const walkthroughSteps = passed ? buildWalkthroughSteps(problem, nodes, edges) : [];

  let summary = '';
  if (passed && dedupedFeedback.length === 0) {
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
    feedback: dedupedFeedback,
    highlightedNodeIds,
    highlightedEdgeIds,
    walkthroughSteps,
  };
}
