import React, { useState, useMemo } from 'react';
import {
  DELIVERY_GRAPH,
  INITIAL_PARTNERS,
  computeFoodDeliveryDispatch,
  PROFESSIONAL_NETWORK,
  analyzeProfessionalNetwork,
  MAPS_ROAD_GRAPH,
  computeMapRoute,
  rankRecommendedPosts,
  searchEcommerceCatalog,
} from '../../../lib/home/realWorldSimulations';

const APPS = [
  { id: 'food', title: 'Food Delivery', subtitle: 'Zomato-style Dispatch', tag: 'Dijkstra · Min-Heap' },
  { id: 'network', title: 'Pro Network', subtitle: 'LinkedIn-style Graph', tag: 'BFS · DFS' },
  { id: 'maps', title: 'Maps Navigation', subtitle: 'Google Maps-style Routing', tag: 'Dijkstra · A*' },
  { id: 'feed', title: 'Feed Ranking', subtitle: 'Social Recommendations', tag: 'Hash Map · Sort' },
  { id: 'shop', title: 'Product Search', subtitle: 'E-Commerce Catalog', tag: 'Binary Search · Hash' },
];

const PARTNER_SPOTS = ['A', 'B', 'D', 'E'];

export default function RealWorldShowcase() {
  const [activeApp, setActiveApp] = useState('food');

  // ── A. Food Delivery State ────────────────────────────────────────────
  const [partners, setPartners] = useState(INITIAL_PARTNERS);
  const [highlightNearest, setHighlightNearest] = useState(true);
  const [assignedPartnerId, setAssignedPartnerId] = useState(null);
  const [deliveryStatus, setDeliveryStatus] = useState(
    'Ready: compare all active partners via shortest-path distance to Spice Kitchen → Customer.'
  );

  const dispatchResult = useMemo(
    () => computeFoodDeliveryDispatch(partners, 'R', 'C', DELIVERY_GRAPH),
    [partners]
  );

  const handleFindNearest = () => {
    setHighlightNearest(true);
    setAssignedPartnerId(null);
    if (dispatchResult.nearestPartner) {
      setDeliveryStatus(
        `Nearest partner: ${dispatchResult.nearestPartner.name} (${dispatchResult.nearestPartner.totalKm} km total, ~${dispatchResult.nearestPartner.etaMin} mins).`
      );
    }
  };

  const handleAssignDelivery = () => {
    setHighlightNearest(true);
    if (dispatchResult.nearestPartner) {
      setAssignedPartnerId(dispatchResult.nearestPartner.id);
      setDeliveryStatus(
        `Order assigned to ${dispatchResult.nearestPartner.name}! Route locked: ${dispatchResult.nearestPartner.fullRoute.join(' → ')}.`
      );
    }
  };

  const handleMovePartners = () => {
    setAssignedPartnerId(null);
    setPartners((prev) =>
      prev.map((p, idx) => {
        const curIdx = PARTNER_SPOTS.indexOf(p.nodeId);
        const nextNode = PARTNER_SPOTS[(curIdx + idx + 1) % PARTNER_SPOTS.length];
        return { ...p, nodeId: nextNode };
      })
    );
    setDeliveryStatus('Delivery partner GPS positions updated. Click Recalculate Route or Inspect.');
  };

  const handleResetDelivery = () => {
    setPartners(INITIAL_PARTNERS);
    setAssignedPartnerId(null);
    setHighlightNearest(true);
    setDeliveryStatus('Simulation reset to initial city positions.');
  };

  // ── B. Professional Network State ─────────────────────────────────────
  const [selectedPerson, setSelectedPerson] = useState('ananya');
  const [networkMode, setNetworkMode] = useState('bfs');

  const networkAnalysis = useMemo(
    () => analyzeProfessionalNetwork(selectedPerson, networkMode),
    [selectedPerson, networkMode]
  );

  // ── C. Maps Navigation State ──────────────────────────────────────────
  const [mapStart, setMapStart] = useState('MUM');
  const [mapEnd, setMapEnd] = useState('SAT');
  const [mapAlgo, setMapAlgo] = useState('dijkstra');

  const mapResult = useMemo(
    () => computeMapRoute(mapStart, mapEnd, mapAlgo),
    [mapStart, mapEnd, mapAlgo]
  );

  // ── D. Social Recommendation State ────────────────────────────────────
  const [interests, setInterests] = useState({ Systems: 90, DSA: 80, Frontend: 40, AI: 65 });
  const [engagementBoost, setEngagementBoost] = useState(1.0);

  const rankedPosts = useMemo(
    () => rankRecommendedPosts(interests, engagementBoost),
    [interests, engagementBoost]
  );

  // ── E. E-Commerce Search State ────────────────────────────────────────
  const [shopQuery, setShopQuery] = useState('');
  const [shopCategory, setShopCategory] = useState('All');
  const [shopSort, setShopSort] = useState('price_asc');
  const [shopBudget, setShopBudget] = useState(7000);
  const [useBudgetSearch, setUseBudgetSearch] = useState(true);

  const shopResult = useMemo(
    () =>
      searchEcommerceCatalog({
        query: shopQuery,
        category: shopCategory,
        sortBy: shopSort,
        maxPriceTarget: useBudgetSearch ? shopBudget : null,
      }),
    [shopQuery, shopCategory, shopSort, useBudgetSearch, shopBudget]
  );

  return (
    <section
      id="real-world-algorithms"
      className="w-full py-16 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-[#DED9CE]"
    >
      {/* Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between mb-10 gap-6">
        <div className="max-w-2xl space-y-2.5">
          <span className="text-[11px] font-mono font-bold tracking-widest text-[#EF592A] uppercase block">
            02 // Real-World Engineering Applications
          </span>
          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#24231F] leading-[1.08]">
            The algorithms behind the apps you use every day.
          </h2>
        </div>
        <p className="text-sm sm:text-base text-[#69665F] max-w-xl leading-relaxed">
          Discover how the same computer science concepts power food delivery, professional networks,
          navigation, recommendation systems, and large-scale applications.
        </p>
      </div>

      {/* Interactive App Selector Tabs */}
      <div
        className="flex items-stretch gap-2.5 overflow-x-auto pb-3 mb-6"
        role="tablist"
        aria-label="Real-world algorithm simulations"
      >
        {APPS.map((app) => {
          const active = activeApp === app.id;
          return (
            <button
              key={app.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveApp(app.id)}
              className={`min-w-[168px] sm:flex-1 text-left p-3.5 rounded-2xl border transition-all ${
                active
                  ? 'bg-[#24231F] text-[#FFFDF8] border-[#24231F] shadow-md'
                  : 'bg-[#FFFDF8] text-[#24231F] border-[#DED9CE] hover:border-[#EF592A]'
              }`}
            >
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
                {app.tag}
              </div>
              <div className="text-sm font-bold mt-0.5">{app.title}</div>
              <div
                className={`text-[11px] mt-0.5 ${
                  active ? 'text-[#C5C2B8]' : 'text-[#69665F]'
                }`}
              >
                {app.subtitle}
              </div>
            </button>
          );
        })}
      </div>

      {/* Simulation Stage */}
      <div className="rounded-3xl bg-[#FFFDF8] border border-[#DED9CE] shadow-sm p-5 sm:p-8">
        {/* ─── A. ZOMATO-STYLE FOOD DELIVERY ───────────────────────────── */}
        {activeApp === 'food' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-mono font-bold uppercase text-[#28533D]">
                    Zomato-Style Dispatch Simulation
                  </span>
                  <h3 className="text-xl sm:text-2xl font-bold text-[#24231F]">
                    Nearest Delivery Partner &amp; Shortest Route
                  </h3>
                </div>
                <span className="text-[10px] font-mono px-2.5 py-1 rounded bg-[#E4E9DD] text-[#28533D] font-bold">
                  Dijkstra + Priority Queue
                </span>
              </div>

              {/* Interactive SVG City Map */}
              <div className="w-full rounded-2xl bg-[#F8F5ED] border border-[#DED9CE] p-3 overflow-hidden">
                <svg viewBox="0 0 460 245" className="w-full h-auto" aria-label="Food delivery dispatch map">
                  {DELIVERY_GRAPH.edges.map((edge) => {
                    const n1 = DELIVERY_GRAPH.nodes[edge.from];
                    const n2 = DELIVERY_GRAPH.nodes[edge.to];
                    const activeRoute = dispatchResult.nearestPartner?.fullRoute || [];
                    const onRoute =
                      highlightNearest &&
                      activeRoute.some(
                        (id, i) =>
                          i < activeRoute.length - 1 &&
                          ((activeRoute[i] === edge.from && activeRoute[i + 1] === edge.to) ||
                            (activeRoute[i] === edge.to && activeRoute[i + 1] === edge.from))
                      );
                    const midX = (n1.x + n2.x) / 2;
                    const midY = (n1.y + n2.y) / 2;
                    return (
                      <g key={`${edge.from}-${edge.to}`}>
                        <line
                          x1={n1.x}
                          y1={n1.y}
                          x2={n2.x}
                          y2={n2.y}
                          stroke={onRoute ? '#EF592A' : '#CFC9BC'}
                          strokeWidth={onRoute ? '4' : '2'}
                          strokeDasharray={onRoute ? undefined : '4 3'}
                        />
                        <rect x={midX - 13} y={midY - 8} width="26" height="15" rx="4" fill="#FFFDF8" />
                        <text
                          x={midX}
                          y={midY + 3}
                          textAnchor="middle"
                          fontSize="9"
                          fontFamily="monospace"
                          fontWeight="bold"
                          fill={onRoute ? '#EF592A' : '#69665F'}
                        >
                          {edge.weight}km
                        </text>
                      </g>
                    );
                  })}

                  {Object.values(DELIVERY_GRAPH.nodes).map((node) => {
                    const isRest = node.id === 'R';
                    const isCust = node.id === 'C';
                    const herePartners = partners.filter((p) => p.nodeId === node.id);
                    const isAssignedHere = herePartners.some((p) => p.id === assignedPartnerId);
                    return (
                      <g key={node.id}>
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r={isRest || isCust ? '18' : '14'}
                          fill={
                            isRest
                              ? '#EF592A'
                              : isCust
                              ? '#28533D'
                              : isAssignedHere
                              ? '#24231F'
                              : '#FFFDF8'
                          }
                          stroke="#24231F"
                          strokeWidth="2"
                        />
                        <text
                          x={node.x}
                          y={node.y + 4}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="bold"
                          fill={isRest || isCust || isAssignedHere ? '#FFFDF8' : '#24231F'}
                        >
                          {node.id}
                        </text>
                        <text
                          x={node.x}
                          y={node.y + (node.y < 80 ? -21 : 28)}
                          textAnchor="middle"
                          fontSize="10"
                          fontFamily="monospace"
                          fontWeight="bold"
                          fill="#24231F"
                        >
                          {node.short}
                        </text>
                        {herePartners.map((p, pIdx) => (
                          <g key={p.id}>
                            <rect
                              x={node.x - 22}
                              y={node.y - 36 - pIdx * 16}
                              width="44"
                              height="15"
                              rx="4"
                              fill={
                                dispatchResult.nearestPartner?.id === p.id ? '#28533D' : '#24231F'
                              }
                            />
                            <text
                              x={node.x}
                              y={node.y - 25 - pIdx * 16}
                              textAnchor="middle"
                              fontSize="9"
                              fontFamily="monospace"
                              fontWeight="bold"
                              fill="#FFFDF8"
                            >
                              {p.id}:{p.name}
                            </text>
                          </g>
                        ))}
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Action Controls */}
              <div className="flex flex-wrap gap-2 text-xs font-mono font-bold">
                <button
                  type="button"
                  onClick={handleFindNearest}
                  className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#24231F] hover:bg-[#EF592A] text-[#FFFDF8] transition-colors"
                >
                  Find Nearest Partner
                </button>
                <button
                  type="button"
                  onClick={handleAssignDelivery}
                  className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#28533D] hover:bg-[#1f4230] text-[#FFFDF8] transition-colors"
                >
                  Assign Delivery
                </button>
                <button
                  type="button"
                  onClick={handleMovePartners}
                  className="min-h-[38px] px-3.5 py-2 rounded-xl border border-[#DED9CE] bg-[#FAF8F3] hover:border-[#24231F] text-[#24231F] transition-colors"
                >
                  Change Partner Positions
                </button>
                <button
                  type="button"
                  onClick={handleFindNearest}
                  className="min-h-[38px] px-3.5 py-2 rounded-xl border border-[#DED9CE] bg-[#FFFDF8] hover:border-[#EF592A] text-[#24231F] transition-colors"
                >
                  Recalculate Route
                </button>
                <button
                  type="button"
                  onClick={handleResetDelivery}
                  className="min-h-[38px] px-3 py-2 rounded-xl text-[#69665F] hover:text-[#24231F]"
                >
                  Reset
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="p-4 rounded-xl bg-[#F8F5ED] border border-[#DED9CE] text-xs font-mono text-[#24231F]">
                <span className="text-[#EF592A] font-bold mr-1">▶</span>
                {deliveryStatus}
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-mono font-bold uppercase text-[#69665F]">
                  Priority Queue Candidate Ranking
                </div>
                {dispatchResult.candidates.map((cand, idx) => {
                  const isWinner = idx === 0;
                  const isAssigned = cand.id === assignedPartnerId;
                  return (
                    <div
                      key={cand.id}
                      className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                        isAssigned
                          ? 'bg-[#E4E9DD] border-[#28533D]'
                          : isWinner
                          ? 'bg-[#FAF8F3] border-[#EF592A]'
                          : 'bg-[#FFFDF8] border-[#DED9CE]'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-[#24231F]">
                          #{idx + 1} {cand.name} ({cand.id} @ {cand.nodeId})
                          {isAssigned && (
                            <span className="ml-2 text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#28533D] text-[#FFFDF8]">
                              ASSIGNED
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[11px] text-[#69665F] mt-0.5">
                          Route: {cand.fullRoute.join(' → ')}
                        </div>
                      </div>
                      <div className="text-right font-mono shrink-0">
                        <div className="font-bold text-[#24231F]">{cand.totalKm} km</div>
                        <div className="text-[11px] text-[#28533D]">~{cand.etaMin} min</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <p className="text-[11px] text-[#69665F] leading-relaxed border-t border-[#DED9CE] pt-3">
                Educational simulation: models graph traversal, Dijkstra shortest paths, and greedy
                min-heap partner selection—not connected to live Zomato infrastructure.
              </p>
            </div>
          </div>
        )}

        {/* ─── B. LINKEDIN-STYLE PROFESSIONAL NETWORK ───────────────────── */}
        {activeApp === 'network' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-mono font-bold uppercase text-[#28533D]">
                    LinkedIn-Style Relationship Graph
                  </span>
                  <h3 className="text-xl sm:text-2xl font-bold text-[#24231F]">
                    1st-Degree, 2nd-Degree &amp; Mutual Connections
                  </h3>
                </div>
                <div className="flex gap-1.5 font-mono text-xs">
                  {['bfs', 'dfs'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setNetworkMode(m)}
                      className={`px-3 py-1.5 rounded-lg font-bold uppercase ${
                        networkMode === m
                          ? 'bg-[#28533D] text-[#FFFDF8]'
                          : 'bg-[#FAF8F3] border border-[#DED9CE] text-[#69665F]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="w-full rounded-2xl bg-[#F8F5ED] border border-[#DED9CE] p-3 overflow-hidden">
                <svg viewBox="0 0 440 280" className="w-full h-auto" aria-label="Professional social graph">
                  {PROFESSIONAL_NETWORK.edges.map(([u, v]) => {
                    const n1 = PROFESSIONAL_NETWORK.nodes.find((n) => n.id === u);
                    const n2 = PROFESSIONAL_NETWORK.nodes.find((n) => n.id === v);
                    const touchesSelected = u === selectedPerson || v === selectedPerson;
                    return (
                      <line
                        key={`${u}-${v}`}
                        x1={n1.x}
                        y1={n1.y}
                        x2={n2.x}
                        y2={n2.y}
                        stroke={touchesSelected ? '#EF592A' : '#CFC9BC'}
                        strokeWidth={touchesSelected ? '3' : '1.75'}
                      />
                    );
                  })}
                  {PROFESSIONAL_NETWORK.nodes.map((person) => {
                    const deg = networkAnalysis.degrees[person.id];
                    const isSelf = deg === 0;
                    const isFirst = deg === 1;
                    const isSecond = deg === 2;
                    return (
                      <g
                        key={person.id}
                        onClick={() => setSelectedPerson(person.id)}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={person.x}
                          cy={person.y}
                          r={isSelf ? '24' : '20'}
                          fill={
                            isSelf
                              ? '#EF592A'
                              : isFirst
                              ? '#28533D'
                              : isSecond
                              ? '#E4E9DD'
                              : '#FFFDF8'
                          }
                          stroke="#24231F"
                          strokeWidth="2"
                        />
                        <text
                          x={person.x}
                          y={person.y + 3}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="bold"
                          fill={isSelf || isFirst ? '#FFFDF8' : '#24231F'}
                        >
                          {person.name}
                        </text>
                        <text
                          x={person.x}
                          y={person.y + 32}
                          textAnchor="middle"
                          fontSize="9"
                          fontFamily="monospace"
                          fill="#69665F"
                        >
                          {isSelf ? 'YOU' : `${deg}° · ${person.role}`}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div>
                <div className="text-[11px] font-mono font-bold uppercase text-[#69665F] mb-2">
                  Select Person Node
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PROFESSIONAL_NETWORK.nodes.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPerson(p.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold ${
                        selectedPerson === p.id
                          ? 'bg-[#EF592A] text-[#FFFDF8]'
                          : 'bg-[#FAF8F3] border border-[#DED9CE] text-[#24231F]'
                      }`}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F8F5ED] border border-[#DED9CE] space-y-2.5 text-xs">
                <div>
                  <span className="font-mono font-bold text-[#28533D]">1st-Degree Connections:</span>
                  <div className="mt-1 font-semibold text-[#24231F]">
                    {networkAnalysis.firstDegree
                      .map((id) => PROFESSIONAL_NETWORK.nodes.find((n) => n.id === id)?.name)
                      .join(', ')}
                  </div>
                </div>
                <div>
                  <span className="font-mono font-bold text-[#EF592A]">2nd-Degree &amp; Mutuals:</span>
                  <div className="mt-1 space-y-1">
                    {networkAnalysis.secondDegree.map((id) => {
                      const person = PROFESSIONAL_NETWORK.nodes.find((n) => n.id === id);
                      return (
                        <div key={id} className="flex justify-between font-mono text-[11px]">
                          <span>{person?.name}</span>
                          <span className="text-[#69665F]">
                            {networkAnalysis.mutualCounts[id]} mutual connection(s)
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="pt-2 border-t border-[#DED9CE] font-mono text-[11px]">
                  <span className="text-[#69665F]">{networkMode.toUpperCase()} Traversal Order: </span>
                  <strong className="text-[#24231F]">
                    {networkAnalysis.traversalOrder
                      .map((id) => PROFESSIONAL_NETWORK.nodes.find((n) => n.id === id)?.name)
                      .join(' → ')}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ─── C. GOOGLE MAPS-STYLE NAVIGATION ──────────────────────────── */}
        {activeApp === 'maps' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-mono font-bold uppercase text-[#28533D]">
                    Google Maps-Style Weighted Routing
                  </span>
                  <h3 className="text-xl sm:text-2xl font-bold text-[#24231F]">
                    Shortest Path &amp; Alternative Highway Route
                  </h3>
                </div>
                <div className="flex gap-1.5 font-mono text-xs">
                  {[
                    { id: 'dijkstra', label: 'Dijkstra' },
                    { id: 'astar', label: 'A* Search' },
                  ].map((algo) => (
                    <button
                      key={algo.id}
                      type="button"
                      onClick={() => setMapAlgo(algo.id)}
                      className={`px-3 py-1.5 rounded-lg font-bold ${
                        mapAlgo === algo.id
                          ? 'bg-[#28533D] text-[#FFFDF8]'
                          : 'bg-[#FAF8F3] border border-[#DED9CE] text-[#69665F]'
                      }`}
                    >
                      {algo.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="w-full rounded-2xl bg-[#F8F5ED] border border-[#DED9CE] p-3 overflow-hidden">
                <svg viewBox="0 0 460 255" className="w-full h-auto" aria-label="Road network map">
                  {MAPS_ROAD_GRAPH.edges.map((edge) => {
                    const n1 = MAPS_ROAD_GRAPH.nodes[edge.from];
                    const n2 = MAPS_ROAD_GRAPH.nodes[edge.to];
                    const sp = mapResult.shortest.path;
                    const onShortest = sp.some(
                      (id, i) =>
                        i < sp.length - 1 &&
                        ((sp[i] === edge.from && sp[i + 1] === edge.to) ||
                          (sp[i] === edge.to && sp[i + 1] === edge.from))
                    );
                    const altP = mapResult.alternative?.path || [];
                    const onAlt =
                      !onShortest &&
                      altP.some(
                        (id, i) =>
                          i < altP.length - 1 &&
                          ((altP[i] === edge.from && altP[i + 1] === edge.to) ||
                            (altP[i] === edge.to && altP[i + 1] === edge.from))
                      );
                    const midX = (n1.x + n2.x) / 2;
                    const midY = (n1.y + n2.y) / 2;
                    return (
                      <g key={`${edge.from}-${edge.to}`}>
                        <line
                          x1={n1.x}
                          y1={n1.y}
                          x2={n2.x}
                          y2={n2.y}
                          stroke={onShortest ? '#EF592A' : onAlt ? '#28533D' : '#CFC9BC'}
                          strokeWidth={onShortest ? '4' : onAlt ? '2.5' : '1.75'}
                          strokeDasharray={onAlt ? '5 4' : undefined}
                        />
                        <rect x={midX - 15} y={midY - 8} width="30" height="15" rx="4" fill="#FFFDF8" />
                        <text
                          x={midX}
                          y={midY + 3}
                          textAnchor="middle"
                          fontSize="9"
                          fontFamily="monospace"
                          fontWeight="bold"
                          fill={onShortest ? '#EF592A' : '#69665F'}
                        >
                          {edge.weight}
                        </text>
                      </g>
                    );
                  })}

                  {Object.values(MAPS_ROAD_GRAPH.nodes).map((city) => {
                    const isStart = city.id === mapStart;
                    const isEnd = city.id === mapEnd;
                    const onPath = mapResult.shortest.path.includes(city.id);
                    return (
                      <g key={city.id}>
                        <circle
                          cx={city.x}
                          cy={city.y}
                          r={isStart || isEnd ? '18' : '14'}
                          fill={
                            isStart
                              ? '#28533D'
                              : isEnd
                              ? '#EF592A'
                              : onPath
                              ? '#24231F'
                              : '#FFFDF8'
                          }
                          stroke="#24231F"
                          strokeWidth="2"
                        />
                        <text
                          x={city.x}
                          y={city.y + 3}
                          textAnchor="middle"
                          fontSize="9"
                          fontFamily="monospace"
                          fontWeight="bold"
                          fill={isStart || isEnd || onPath ? '#FFFDF8' : '#24231F'}
                        >
                          {city.id}
                        </text>
                        <text
                          x={city.x}
                          y={city.y + (city.y < 85 ? -21 : 27)}
                          textAnchor="middle"
                          fontSize="10"
                          fontFamily="monospace"
                          fontWeight="bold"
                          fill="#24231F"
                        >
                          {city.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="maps-start"
                    className="block text-[11px] font-mono font-bold uppercase text-[#69665F] mb-1"
                  >
                    Starting Point
                  </label>
                  <select
                    id="maps-start"
                    value={mapStart}
                    onChange={(e) => setMapStart(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#DED9CE] bg-[#FAF8F3] text-xs font-mono font-bold"
                  >
                    {Object.values(MAPS_ROAD_GRAPH.nodes).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label} ({c.id})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="maps-end"
                    className="block text-[11px] font-mono font-bold uppercase text-[#69665F] mb-1"
                  >
                    Destination
                  </label>
                  <select
                    id="maps-end"
                    value={mapEnd}
                    onChange={(e) => setMapEnd(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-[#DED9CE] bg-[#FAF8F3] text-xs font-mono font-bold"
                  >
                    {Object.values(MAPS_ROAD_GRAPH.nodes).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label} ({c.id})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#FAF8F3] border border-[#EF592A] space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-bold text-[#EF592A] uppercase">Shortest Route</span>
                  <strong className="text-sm text-[#24231F]">
                    {mapResult.shortest.distance} km
                  </strong>
                </div>
                <div className="font-mono text-xs font-bold text-[#24231F]">
                  {mapResult.shortest.path.join(' → ')}
                </div>
                <div className="text-[11px] font-mono text-[#69665F]">
                  Nodes settled by {mapAlgo === 'astar' ? 'A*' : 'Dijkstra'}:{' '}
                  {mapResult.shortest.exploredOrder.length} (
                  {mapResult.shortest.exploredOrder.join(', ')})
                </div>
              </div>

              {mapResult.alternative && (
                <div className="p-4 rounded-xl bg-[#F8F5ED] border border-[#28533D]/40 space-y-1">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="font-bold text-[#28533D] uppercase">Alternative Route</span>
                    <strong className="text-[#24231F]">
                      {mapResult.alternative.distance} km
                    </strong>
                  </div>
                  <div className="font-mono text-xs text-[#24231F]">
                    {mapResult.alternative.path.join(' → ')}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ─── D. SOCIAL MEDIA RECOMMENDATION ENGINE ────────────────────── */}
        {activeApp === 'feed' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4">
              <div>
                <span className="text-[11px] font-mono font-bold uppercase text-[#EF592A]">
                  Educational Ranking Model
                </span>
                <h3 className="text-xl sm:text-2xl font-bold text-[#24231F]">
                  Hash Map Interest Weights &amp; Feed Sort
                </h3>
                <p className="text-xs text-[#69665F] mt-1 leading-relaxed">
                  Adjust topic affinity weights to see O(1) category lookups and score sorting
                  re-order your personalized feed in real time.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#F8F5ED] border border-[#DED9CE] space-y-3">
                {Object.entries(interests).map(([topic, weight]) => (
                  <div key={topic} className="space-y-1">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="font-bold text-[#24231F]">{topic} Affinity</span>
                      <span className="text-[#28533D] font-bold">{weight} pts</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={weight}
                      onChange={(e) =>
                        setInterests((prev) => ({ ...prev, [topic]: Number(e.target.value) }))
                      }
                      className="w-full accent-[#EF592A]"
                    />
                  </div>
                ))}

                <div className="pt-2 border-t border-[#DED9CE] flex items-center justify-between text-xs font-mono">
                  <span className="text-[#69665F]">Engagement Multiplier:</span>
                  <div className="flex gap-1.5">
                    {[0.5, 1.0, 1.5].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setEngagementBoost(m)}
                        className={`px-2.5 py-1 rounded font-bold ${
                          engagementBoost === m
                            ? 'bg-[#28533D] text-[#FFFDF8]'
                            : 'bg-[#FFFDF8] border border-[#DED9CE]'
                        }`}
                      >
                        {m}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-[#69665F] leading-relaxed">
                Educational model only—illustrates hash-map lookups and weighted score sorting,
                not the proprietary ranking pipeline of any social platform.
              </p>
            </div>

            <div className="lg:col-span-7 space-y-2.5">
              <div className="text-[11px] font-mono font-bold uppercase text-[#69665F]">
                Live Sorted Feed (Descending Total Score)
              </div>
              {rankedPosts.map((post, idx) => (
                <div
                  key={post.id}
                  className="p-4 rounded-xl bg-[#FAF8F3] border border-[#DED9CE] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2 text-[10px] font-mono">
                      <span className="px-2 py-0.5 rounded bg-[#24231F] text-[#FFFDF8] font-bold">
                        RANK #{idx + 1}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#E4E9DD] text-[#28533D] font-bold">
                        {post.category}
                      </span>
                      <span className="text-[#69665F]">
                        {post.likes} likes · {post.saves} saves
                      </span>
                    </div>
                    <div className="text-sm font-bold text-[#24231F] mt-1">{post.title}</div>
                  </div>
                  <div className="text-left sm:text-right font-mono shrink-0">
                    <div className="text-base font-black text-[#EF592A]">{post.totalScore}</div>
                    <div className="text-[10px] text-[#69665F]">
                      {post.interestScore} + {post.engagementScore} + {post.freshnessScore}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ─── E. E-COMMERCE PRODUCT SEARCH ─────────────────────────────── */}
        {activeApp === 'shop' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4">
              <div>
                <span className="text-[11px] font-mono font-bold uppercase text-[#28533D]">
                  E-Commerce Search &amp; Binary Budget Filter
                </span>
                <h3 className="text-xl sm:text-2xl font-bold text-[#24231F]">
                  SKU Hash Lookup + Binary Search + Sort
                </h3>
              </div>

              <div className="space-y-3 p-4 rounded-2xl bg-[#F8F5ED] border border-[#DED9CE]">
                <input
                  type="search"
                  value={shopQuery}
                  onChange={(e) => setShopQuery(e.target.value)}
                  placeholder="Try 'keyboard' or exact 'SKU-104'..."
                  aria-label="Search e-commerce products"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#DED9CE] bg-[#FFFDF8] text-xs font-mono outline-none focus:border-[#EF592A]"
                />

                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  <select
                    value={shopCategory}
                    onChange={(e) => setShopCategory(e.target.value)}
                    aria-label="Filter product category"
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#DED9CE] bg-[#FFFDF8] font-bold"
                  >
                    {['All', 'Accessories', 'Desk', 'Peripherals', 'Books', 'Storage', 'Audio', 'Displays'].map(
                      (c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      )
                    )}
                  </select>

                  <select
                    value={shopSort}
                    onChange={(e) => setShopSort(e.target.value)}
                    aria-label="Sort products"
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#DED9CE] bg-[#FFFDF8] font-bold"
                  >
                    <option value="price_asc">Price: Low → High</option>
                    <option value="price_desc">Price: High → Low</option>
                    <option value="rating_desc">Top Rated</option>
                  </select>
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <label className="flex items-center gap-1.5 font-bold text-[#24231F]">
                      <input
                        type="checkbox"
                        checked={useBudgetSearch}
                        onChange={(e) => setUseBudgetSearch(e.target.checked)}
                        className="accent-[#28533D]"
                      />
                      <span>Binary Search Max Budget:</span>
                    </label>
                    <strong className="text-[#28533D]">₹{shopBudget.toLocaleString()}</strong>
                  </div>
                  <input
                    type="range"
                    min="1200"
                    max="26000"
                    step="500"
                    disabled={!useBudgetSearch}
                    value={shopBudget}
                    onChange={(e) => setShopBudget(Number(e.target.value))}
                    className="w-full accent-[#28533D]"
                  />
                </div>
              </div>

              {shopResult.binaryTrace.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[#1C1B18] text-[#EAE7DF] font-mono text-[11px] space-y-1">
                  <div className="text-[#EF592A] font-bold uppercase text-[10px]">
                    Binary Search Step Trace ({shopResult.binaryTrace.length} steps)
                  </div>
                  {shopResult.binaryTrace.map((t, i) => (
                    <div key={i}>
                      [{t.low}..{t.high}] mid={t.mid} (₹{t.midPrice}) → {t.decision}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="px-2.5 py-1 rounded bg-[#E4E9DD] text-[#28533D] font-bold">
                  Strategy: {shopResult.lookupMethod}
                </span>
                <span className="text-[#69665F]">{shopResult.items.length} products</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {shopResult.items.map((item) => (
                  <div
                    key={item.sku}
                    className="p-4 rounded-xl bg-[#FAF8F3] border border-[#DED9CE] flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono text-[#69665F]">
                      <span>{item.sku}</span>
                      <span>★ {item.rating}</span>
                    </div>
                    <div className="text-sm font-bold text-[#24231F]">{item.name}</div>
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-[#69665F]">{item.category}</span>
                      <strong className="text-[#EF592A]">₹{item.price.toLocaleString()}</strong>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
