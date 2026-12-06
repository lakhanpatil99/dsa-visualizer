// Pure educational simulation engines for AlgoMania's Real-World Algorithm Showcase.
// All models are client-side deterministic teaching simulations, not external live APIs.

// ─── A. Zomato-Style Food Delivery Dispatch (Dijkstra + Greedy Min-Distance) ─
export const DELIVERY_GRAPH = {
  nodes: {
    R: { id: 'R', label: 'Spice Kitchen', short: 'Restaurant', x: 185, y: 120 },
    C: { id: 'C', label: 'Customer Home', short: 'Customer', x: 380, y: 120 },
    A: { id: 'A', label: 'MG Road', short: 'MG Rd', x: 95, y: 55 },
    B: { id: 'B', label: 'Station Sq', short: 'Station', x: 95, y: 190 },
    D: { id: 'D', label: 'Tech Park', short: 'Tech Park', x: 285, y: 50 },
    E: { id: 'E', label: 'Lake View', short: 'Lake View', x: 285, y: 195 },
  },
  edges: [
    { from: 'A', to: 'R', weight: 2.1 },
    { from: 'B', to: 'R', weight: 2.6 },
    { from: 'A', to: 'D', weight: 3.4 },
    { from: 'B', to: 'E', weight: 3.1 },
    { from: 'R', to: 'D', weight: 1.8 },
    { from: 'R', to: 'E', weight: 2.2 },
    { from: 'D', to: 'C', weight: 1.6 },
    { from: 'E', to: 'C', weight: 2.4 },
    { from: 'D', to: 'E', weight: 2.7 },
  ],
};

export const INITIAL_PARTNERS = [
  { id: 'P1', name: 'Aarav', nodeId: 'A', rating: 4.9 },
  { id: 'P2', name: 'Diya', nodeId: 'B', rating: 4.8 },
  { id: 'P3', name: 'Kabir', nodeId: 'E', rating: 4.7 },
];

export function dijkstraShortestPath(graph, startId, endId) {
  const adj = {};
  Object.keys(graph.nodes).forEach((k) => {
    adj[k] = [];
  });
  graph.edges.forEach(({ from, to, weight }) => {
    if (adj[from]) adj[from].push({ node: to, weight });
    if (adj[to]) adj[to].push({ node: from, weight });
  });

  const dist = {};
  const prev = {};
  const visited = new Set();
  Object.keys(graph.nodes).forEach((k) => {
    dist[k] = Infinity;
    prev[k] = null;
  });
  dist[startId] = 0;

  // Priority-queue style min-extraction
  const pq = [{ node: startId, d: 0 }];
  while (pq.length > 0) {
    pq.sort((a, b) => a.d - b.d);
    const { node: u, d } = pq.shift();
    if (visited.has(u)) continue;
    visited.add(u);
    if (u === endId) break;

    for (const edge of adj[u] || []) {
      const alt = d + edge.weight;
      if (alt < dist[edge.node]) {
        dist[edge.node] = Number(alt.toFixed(2));
        prev[edge.node] = u;
        pq.push({ node: edge.node, d: dist[edge.node] });
      }
    }
  }

  const path = [];
  let curr = endId;
  while (curr) {
    path.unshift(curr);
    curr = prev[curr];
  }
  if (path[0] !== startId) return { distance: Infinity, path: [] };
  return { distance: Number(dist[endId].toFixed(1)), path };
}

export function computeFoodDeliveryDispatch(
  partners = INITIAL_PARTNERS,
  restaurantId = 'R',
  customerId = 'C',
  graph = DELIVERY_GRAPH
) {
  const legToCustomer = dijkstraShortestPath(graph, restaurantId, customerId);

  const candidates = partners
    .map((partner) => {
      const legToRestaurant = dijkstraShortestPath(graph, partner.nodeId, restaurantId);
      const totalKm = Number((legToRestaurant.distance + legToCustomer.distance).toFixed(1));
      const etaMin = Math.max(6, Math.round(totalKm * 3.8 + 4));
      const fullRoute = [
        ...legToRestaurant.path,
        ...legToCustomer.path.slice(1),
      ];
      return {
        ...partner,
        pickupKm: legToRestaurant.distance,
        deliveryKm: legToCustomer.distance,
        totalKm,
        etaMin,
        pickupPath: legToRestaurant.path,
        fullRoute,
      };
    })
    .sort((a, b) => a.totalKm - b.totalKm);

  return {
    candidates,
    nearestPartner: candidates[0] || null,
    restaurantToCustomer: legToCustomer,
  };
}

// ─── B. LinkedIn-Style Professional Network (BFS Degrees & DFS Traversal) ───
export const PROFESSIONAL_NETWORK = {
  nodes: [
    { id: 'ananya', name: 'Ananya', role: 'Staff Eng', x: 220, y: 55 },
    { id: 'rohan', name: 'Rohan', role: 'Backend', x: 105, y: 115 },
    { id: 'priya', name: 'Priya', role: 'ML Lead', x: 335, y: 115 },
    { id: 'vikram', name: 'Vikram', role: 'SRE', x: 75, y: 205 },
    { id: 'meera', name: 'Meera', role: 'Product', x: 220, y: 175 },
    { id: 'kabir', name: 'Kabir', role: 'Systems', x: 365, y: 205 },
    { id: 'neha', name: 'Neha', role: 'Data Eng', x: 220, y: 250 },
  ],
  edges: [
    ['ananya', 'rohan'],
    ['ananya', 'priya'],
    ['ananya', 'meera'],
    ['rohan', 'vikram'],
    ['rohan', 'meera'],
    ['priya', 'kabir'],
    ['priya', 'meera'],
    ['meera', 'neha'],
    ['vikram', 'neha'],
    ['kabir', 'neha'],
  ],
};

export function analyzeProfessionalNetwork(selectedId = 'ananya', mode = 'bfs') {
  const adj = {};
  PROFESSIONAL_NETWORK.nodes.forEach((n) => {
    adj[n.id] = [];
  });
  PROFESSIONAL_NETWORK.edges.forEach(([u, v]) => {
    adj[u].push(v);
    adj[v].push(u);
  });

  if (!adj[selectedId]) {
    return { selectedId, mode, degrees: {}, firstDegree: [], secondDegree: [], traversalOrder: [], mutualCounts: {} };
  }

  // BFS always gives shortest degree distances
  const degrees = { [selectedId]: 0 };
  const bfsOrder = [];
  const queue = [selectedId];
  while (queue.length > 0) {
    const curr = queue.shift();
    bfsOrder.push(curr);
    for (const next of adj[curr]) {
      if (degrees[next] === undefined) {
        degrees[next] = degrees[curr] + 1;
        queue.push(next);
      }
    }
  }

  // DFS traversal order
  const dfsVisited = new Set();
  const dfsOrder = [];
  const dfs = (u) => {
    dfsVisited.add(u);
    dfsOrder.push(u);
    for (const v of adj[u]) {
      if (!dfsVisited.has(v)) dfs(v);
    }
  };
  dfs(selectedId);

  const firstDegree = Object.keys(degrees).filter((id) => degrees[id] === 1);
  const secondDegree = Object.keys(degrees).filter((id) => degrees[id] === 2);

  // Mutual connections count for 2nd-degree connections
  const selectedNeighbors = new Set(firstDegree);
  const mutualCounts = {};
  secondDegree.forEach((id) => {
    mutualCounts[id] = adj[id].filter((n) => selectedNeighbors.has(n)).length;
  });

  return {
    selectedId,
    mode,
    degrees,
    firstDegree,
    secondDegree,
    mutualCounts,
    traversalOrder: mode === 'dfs' ? dfsOrder : bfsOrder,
  };
}

// ─── C. Google Maps-Style Navigation (Dijkstra & A* Search) ──────────────────
export const MAPS_ROAD_GRAPH = {
  nodes: {
    MUM: { id: 'MUM', label: 'Mumbai', x: 75, y: 125 },
    THN: { id: 'THN', label: 'Thane', x: 145, y: 75 },
    LON: { id: 'LON', label: 'Lonavala', x: 175, y: 170 },
    NSK: { id: 'NSK', label: 'Nashik', x: 255, y: 55 },
    PUN: { id: 'PUN', label: 'Pune', x: 270, y: 195 },
    AHM: { id: 'AHM', label: 'Ahmednagar', x: 375, y: 110 },
    SAT: { id: 'SAT', label: 'Satara', x: 390, y: 215 },
  },
  edges: [
    { from: 'MUM', to: 'THN', weight: 28 },
    { from: 'MUM', to: 'LON', weight: 82 },
    { from: 'THN', to: 'NSK', weight: 142 },
    { from: 'THN', to: 'LON', weight: 74 },
    { from: 'LON', to: 'PUN', weight: 66 },
    { from: 'NSK', to: 'PUN', weight: 210 },
    { from: 'NSK', to: 'AHM', weight: 158 },
    { from: 'PUN', to: 'AHM', weight: 122 },
    { from: 'PUN', to: 'SAT', weight: 112 },
    { from: 'AHM', to: 'SAT', weight: 185 },
  ],
};

function euclideanHeuristic(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.round(Math.hypot(dx, dy) * 0.8);
}

function findShortestWithBlocked(graph, startId, endId, blockedEdgeKey = null, useAStar = false) {
  const adj = {};
  Object.keys(graph.nodes).forEach((k) => {
    adj[k] = [];
  });
  graph.edges.forEach(({ from, to, weight }) => {
    const k1 = `${from}-${to}`;
    const k2 = `${to}-${from}`;
    if (blockedEdgeKey === k1 || blockedEdgeKey === k2) return;
    adj[from].push({ node: to, weight });
    adj[to].push({ node: from, weight });
  });

  const gScore = {};
  const prev = {};
  const exploredOrder = [];
  const closed = new Set();

  Object.keys(graph.nodes).forEach((k) => {
    gScore[k] = Infinity;
    prev[k] = null;
  });
  gScore[startId] = 0;

  const targetNode = graph.nodes[endId];
  const open = [
    {
      node: startId,
      f: useAStar ? euclideanHeuristic(graph.nodes[startId], targetNode) : 0,
    },
  ];

  while (open.length > 0) {
    open.sort((a, b) => a.f - b.f);
    const { node: u } = open.shift();
    if (closed.has(u)) continue;
    closed.add(u);
    exploredOrder.push(u);
    if (u === endId) break;

    for (const edge of adj[u]) {
      const tentativeG = gScore[u] + edge.weight;
      if (tentativeG < gScore[edge.node]) {
        gScore[edge.node] = tentativeG;
        prev[edge.node] = u;
        const h = useAStar ? euclideanHeuristic(graph.nodes[edge.node], targetNode) : 0;
        open.push({ node: edge.node, f: tentativeG + h });
      }
    }
  }

  const path = [];
  let curr = endId;
  while (curr) {
    path.unshift(curr);
    curr = prev[curr];
  }
  if (path[0] !== startId) return { distance: Infinity, path: [], exploredOrder };
  return { distance: gScore[endId], path, exploredOrder };
}

export function computeMapRoute(startId = 'MUM', endId = 'SAT', algorithm = 'dijkstra') {
  if (!MAPS_ROAD_GRAPH.nodes[startId] || !MAPS_ROAD_GRAPH.nodes[endId]) {
    return { shortest: { distance: Infinity, path: [], exploredOrder: [] }, alternative: null, algorithm };
  }
  if (startId === endId) {
    return {
      shortest: { distance: 0, path: [startId], exploredOrder: [startId] },
      alternative: null,
      algorithm,
    };
  }

  const useAStar = algorithm === 'astar';
  const shortest = findShortestWithBlocked(MAPS_ROAD_GRAPH, startId, endId, null, useAStar);

  // Find best alternative route by temporarily blocking each edge on the shortest path
  let bestAlt = null;
  for (let i = 0; i < shortest.path.length - 1; i++) {
    const edgeKey = `${shortest.path[i]}-${shortest.path[i + 1]}`;
    const candidate = findShortestWithBlocked(MAPS_ROAD_GRAPH, startId, endId, edgeKey, useAStar);
    if (
      candidate.distance < Infinity &&
      candidate.path.join('->') !== shortest.path.join('->') &&
      (!bestAlt || candidate.distance < bestAlt.distance)
    ) {
      bestAlt = candidate;
    }
  }

  return {
    shortest,
    alternative: bestAlt,
    algorithm,
  };
}

// ─── D. Social Media Recommendation Engine (Hash Map Weights + Ranking Sort) ─
export const RECOMMENDATION_POSTS = [
  {
    id: 'post1',
    title: 'How Sharded Redis Counters Survive 1M Likes/Min',
    category: 'Systems',
    likes: 940,
    saves: 410,
    recencyHours: 2,
  },
  {
    id: 'post2',
    title: 'Visualizing Dijkstra vs A* on Real Street Networks',
    category: 'DSA',
    likes: 760,
    saves: 380,
    recencyHours: 4,
  },
  {
    id: 'post3',
    title: 'Zero-Layout-Shift Animations with CSS Transforms',
    category: 'Frontend',
    likes: 620,
    saves: 210,
    recencyHours: 3,
  },
  {
    id: 'post4',
    title: 'HNSW Vector Search & pgvector Trade-Offs Explained',
    category: 'AI',
    likes: 880,
    saves: 460,
    recencyHours: 5,
  },
  {
    id: 'post5',
    title: 'Understanding Dynamic Programming Memoization Tables',
    category: 'DSA',
    likes: 540,
    saves: 290,
    recencyHours: 1,
  },
];

export function rankRecommendedPosts(
  interestWeights = { Systems: 90, DSA: 80, Frontend: 40, AI: 65 },
  engagementBoost = 1.0
) {
  return RECOMMENDATION_POSTS.map((post) => {
    const interestScore = interestWeights[post.category] ?? 50; // O(1) hash map lookup
    const engagementRaw = (post.likes * 0.04 + post.saves * 0.08) * engagementBoost;
    const freshnessScore = Math.max(0, 20 - post.recencyHours * 2.5);
    const totalScore = Number((interestScore + engagementRaw + freshnessScore).toFixed(1));
    return {
      ...post,
      interestScore,
      engagementScore: Number(engagementRaw.toFixed(1)),
      freshnessScore: Number(freshnessScore.toFixed(1)),
      totalScore,
    };
  }).sort((a, b) => b.totalScore - a.totalScore);
}

// ─── E. E-Commerce Product Search (Hash Map SKU + Binary Search + Sort) ────
export const ECOMMERCE_CATALOG = [
  { sku: 'SKU-101', name: 'USB-C Hub', category: 'Accessories', price: 1299, rating: 4.4 },
  { sku: 'SKU-102', name: 'Laptop Stand', category: 'Desk', price: 1499, rating: 4.6 },
  { sku: 'SKU-103', name: 'Ergonomic Mouse', category: 'Peripherals', price: 2199, rating: 4.7 },
  { sku: 'SKU-104', name: 'System Design Playbook', category: 'Books', price: 2499, rating: 4.9 },
  { sku: 'SKU-105', name: 'Mechanical Keyboard', category: 'Peripherals', price: 4299, rating: 4.8 },
  { sku: 'SKU-106', name: 'NVMe SSD 1TB', category: 'Storage', price: 6499, rating: 4.8 },
  { sku: 'SKU-107', name: 'ANC Headphones', category: 'Audio', price: 8999, rating: 4.6 },
  { sku: 'SKU-108', name: '4K Coding Monitor', category: 'Displays', price: 24999, rating: 4.9 },
];

export function searchEcommerceCatalog({
  query = '',
  category = 'All',
  sortBy = 'price_asc',
  maxPriceTarget = null,
} = {}) {
  const trimmed = query.trim().toLowerCase();

  // O(1) SKU hash lookup check
  const skuMap = Object.create(null);
  for (const item of ECOMMERCE_CATALOG) {
    skuMap[item.sku.toLowerCase()] = item;
  }

  let items;
  let lookupMethod = 'Linear Scan + Filter';
  if (trimmed && skuMap[trimmed]) {
    items = [skuMap[trimmed]];
    lookupMethod = 'O(1) Hash Map SKU Lookup';
  } else {
    items = ECOMMERCE_CATALOG.filter((p) => {
      const catOk = category === 'All' || p.category === category;
      const qOk =
        !trimmed ||
        p.name.toLowerCase().includes(trimmed) ||
        p.category.toLowerCase().includes(trimmed) ||
        p.sku.toLowerCase().includes(trimmed);
      return catOk && qOk;
    });
  }

  // Binary search upper-bound trace on price-sorted catalog when budget target is provided
  const priceSorted = [...ECOMMERCE_CATALOG].sort((a, b) => a.price - b.price);
  const binaryTrace = [];
  if (typeof maxPriceTarget === 'number' && !isNaN(maxPriceTarget)) {
    let low = 0;
    let high = priceSorted.length - 1;
    let bestIdx = -1;
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const midVal = priceSorted[mid].price;
      binaryTrace.push({
        low,
        mid,
        high,
        midName: priceSorted[mid].name,
        midPrice: midVal,
        decision: midVal <= maxPriceTarget ? 'Fits budget → move right' : 'Over budget → move left',
      });
      if (midVal <= maxPriceTarget) {
        bestIdx = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    if (!trimmed) {
      items = items.filter((p) => p.price <= maxPriceTarget);
      lookupMethod = `Binary Search (${binaryTrace.length} comparisons) + Filter`;
    }
    void bestIdx;
  }

  const sorted = [...items].sort((a, b) => {
    if (sortBy === 'price_desc') return b.price - a.price;
    if (sortBy === 'rating_desc') return b.rating - a.rating;
    return a.price - b.price;
  });

  return {
    items: sorted,
    lookupMethod,
    binaryTrace,
  };
}
