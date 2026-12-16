import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/router';

import { useTheme } from '../../../context/ThemeContext';
import { NODE_CATEGORIES, filterNodePalette, getNodeDefinition } from '../../../lib/system-design/nodePalette';
import { LLD_EDGE_RELATIONS, LLD_PALETTE } from '../../../lib/system-design/lldPalette';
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
} from '../../../lib/system-design/canvasHistory';
import {
  loadProblemDiagram,
  loadWorkspaceState,
  markProblemSolved,
  resetAllWorkspace,
  resetProblemDiagram,
  saveProblemDiagram,
} from '../../../lib/system-design/storage';
import { getAllProblems, getProblemById } from '../../../lib/system-design/problems';
import {
  resolveSystemDesignProblemParam,
  resolveSystemDesignTrackParam,
} from '../../../lib/navigation/deepLink';
import { validateArchitecture } from '../../../lib/system-design/validatorEngine';
import MobileBottomSheet from './MobileBottomSheet';
import ProblemPickerDrawer from './ProblemPickerDrawer';

const SystemDesignCanvas = dynamic(() => import('./SystemDesignCanvas'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#FAF8F3] dark:bg-[#1D1C19] text-sm text-[#69665F] dark:text-[#A09D95] gap-2">
      <div className="w-7 h-7 rounded-full border-2 border-[#DED9CE] dark:border-[#383630] border-t-[#EF592A] animate-spin" />
      <span>Loading Interactive Flow Canvas...</span>
    </div>
  ),
});

export default function SystemDesignLabShell() {
  const router = useRouter();
  const { isDarkMode: isDark } = useTheme();
  const allProblems = useMemo(() => getAllProblems(), []);

  const [activeProblemId, setActiveProblemId] = useState('url-shortener');
  const problem = useMemo(() => getProblemById(activeProblemId, 'hld'), [activeProblemId]);

  // Desktop left panel mode ('brief' | 'palette'), mobile view tab ('canvas' | 'brief' | 'results')
  const [leftTab, setLeftTab] = useState('palette');
  const [mobileTab, setMobileTab] = useState('canvas');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllPaletteNodes, setShowAllPaletteNodes] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [solvedMap, setSolvedMap] = useState({});

  // Canvas state & undo/redo history
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [history, setHistory] = useState(() => createHistoryState([], []));
  const [hydrated, setHydrated] = useState(false);
  const [saveStamp, setSaveStamp] = useState(null);

  // Interaction & validation state
  const [connectMode, setConnectMode] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState(null);
  const [activeLldRelation, setActiveLldRelation] = useState('has');
  const [confirmAction, setConfirmAction] = useState(null); // null | 'clear' | 'reset' | 'solution'
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const [validationResult, setValidationResult] = useState(null);
  const [revealedHintsCount, setRevealedHintsCount] = useState(0);
  const [walkthroughPlaying, setWalkthroughPlaying] = useState(false);
  const [walkthroughStepIdx, setWalkthroughStepIdx] = useState(-1);

  const fitViewFnRef = useRef(null);
  const isUndoRedoRef = useRef(false);
  const nodesRef = useRef(nodes);
  const edgesRef = useRef(edges);
  nodesRef.current = nodes;
  edgesRef.current = edges;

  // Sync deep-link query ?track=&problem= on load and browser history changes
  useEffect(() => {
    if (!router.isReady) return;
    const validIds = allProblems.map((p) => p.id);
    const resolvedTrack = resolveSystemDesignTrackParam(router.query.track, 'hld');
    const trackDefault = resolvedTrack === 'lld' ? 'parking-lot' : 'url-shortener';
    const resolvedProblemId = resolveSystemDesignProblemParam(
      router.query.problem,
      validIds,
      trackDefault
    );
    const resolved = getProblemById(resolvedProblemId, resolvedTrack);
    if (resolved) {
      setActiveProblemId(resolved.id);
    }
  }, [router.isReady, router.query.problem, router.query.track, allProblems]);

  const handleSelectProblem = useCallback(
    (nextProb) => {
      if (!nextProb) return;
      setActiveProblemId(nextProb.id);
      setValidationResult(null);
      setRevealedHintsCount(0);
      setWalkthroughPlaying(false);
      setWalkthroughStepIdx(-1);
      setConnectMode(false);
      setConnectSourceId(null);
      setConfirmAction(null);
      setSelectedCategory('all');
      setSearchQuery('');
      router.replace(
        {
          pathname: '/labs/system-design',
          query: { track: nextProb.track, problem: nextProb.id },
        },
        undefined,
        { shallow: true }
      );
    },
    [router]
  );

  // Hydrate diagram and solved status from localStorage safely
  useEffect(() => {
    setHydrated(false);
    const workspace = loadWorkspaceState();
    setSolvedMap(workspace.solved || {});
    const saved = loadProblemDiagram(problem.id);
    if (saved && Array.isArray(saved.nodes) && Array.isArray(saved.edges)) {
      nodesRef.current = saved.nodes;
      edgesRef.current = saved.edges;
      setNodes(saved.nodes);
      setEdges(saved.edges);
      setHistory(createHistoryState(saved.nodes, saved.edges));
    } else {
      nodesRef.current = [];
      edgesRef.current = [];
      setNodes([]);
      setEdges([]);
      setHistory(createHistoryState([], []));
    }
    setValidationResult(null);
    setRevealedHintsCount(0);
    setWalkthroughPlaying(false);
    setWalkthroughStepIdx(-1);
    setHydrated(true);
  }, [problem.id]);

  // Persist diagram to localStorage whenever nodes/edges settle after hydration
  useEffect(() => {
    if (!hydrated) return;
    const ok = saveProblemDiagram(problem.id, { nodes, edges });
    if (ok) {
      setSaveStamp(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }
  }, [hydrated, problem.id, nodes, edges]);

  const commitGraphChange = useCallback((nextNodes, nextEdges) => {
    nodesRef.current = nextNodes;
    edgesRef.current = nextEdges;
    setNodes(nextNodes);
    setEdges(nextEdges);
    setValidationResult(null);
    setWalkthroughPlaying(false);
    setWalkthroughStepIdx(-1);
    setHistory((prev) => pushHistorySnapshot(prev, nextNodes, nextEdges));
  }, []);

  const handleNodesChange = useCallback((updated, significantStructural) => {
    nodesRef.current = updated;
    setNodes(updated);
    if (significantStructural && !isUndoRedoRef.current) {
      setValidationResult(null);
      setWalkthroughPlaying(false);
      setWalkthroughStepIdx(-1);
      setHistory((h) => pushHistorySnapshot(h, updated, edgesRef.current));
    }
  }, []);

  const handleEdgesChange = useCallback((updated, hasRemove) => {
    edgesRef.current = updated;
    setEdges(updated);
    if (hasRemove && !isUndoRedoRef.current) {
      setValidationResult(null);
      setWalkthroughPlaying(false);
      setWalkthroughStepIdx(-1);
      setHistory((h) => pushHistorySnapshot(h, nodesRef.current, updated));
    }
  }, []);

  const handleConnect = useCallback(
    (connection) => {
      if (!connection?.source || !connection?.target || connection.source === connection.target) {
        return;
      }
      const currEdges = edgesRef.current;
      const isLld = problem.track === 'lld';
      const rel = isLld ? activeLldRelation : 'flow';
      if (edgeAlreadyExists(currEdges, connection.source, connection.target, isLld ? rel : null)) {
        return;
      }
      const nextEdge = createEdgeConnection({
        source: connection.source,
        target: connection.target,
        relation: rel,
        label: isLld ? rel : '',
      });
      const nextEdges = [...currEdges, nextEdge];
      edgesRef.current = nextEdges;
      setEdges(nextEdges);
      setValidationResult(null);
      setWalkthroughPlaying(false);
      setWalkthroughStepIdx(-1);
      setHistory((h) => pushHistorySnapshot(h, nodesRef.current, nextEdges));
    },
    [problem.track, activeLldRelation]
  );

  const addNodeToCanvas = useCallback(
    (nodeDef, explicitPos = null, customEntityName = null) => {
      const offsetIndex = nodes.length % 10;
      const rowIndex = Math.floor(nodes.length / 10) % 5;
      const defaultPos = snapPosition(
        {
          x: 100 + offsetIndex * 60,
          y: 100 + rowIndex * 90 + (offsetIndex % 2) * 40,
        },
        20
      );
      const lldDetails = nodeDef.defaultLld
        ? {
            ...nodeDef.defaultLld,
            name: customEntityName || nodeDef.defaultLld.name,
            attributes: [...(nodeDef.defaultLld.attributes || [])],
            methods: [...(nodeDef.defaultLld.methods || [])],
          }
        : null;
      const created = createNodeInstance({
        nodeDef,
        position: explicitPos || defaultPos,
        customLabel: customEntityName || null,
        lldDetails,
      });
      const nextNodes = nodes.map((n) => (n.selected ? { ...n, selected: false } : n));
      nextNodes.push({ ...created, selected: true });
      commitGraphChange(nextNodes, edges);
      setStatusNotice(`Added ${customEntityName || nodeDef.label}`);
    },
    [nodes, edges, commitGraphChange]
  );

  const selectedNodeIds = useMemo(
    () => nodes.filter((n) => n.selected).map((n) => n.id),
    [nodes]
  );
  const selectedEdgeIds = useMemo(
    () => edges.filter((e) => e.selected).map((e) => e.id),
    [edges]
  );
  const selectedNode = useMemo(
    () => nodes.find((n) => n.selected) || null,
    [nodes]
  );
  const selectedEdge = useMemo(
    () => edges.find((e) => e.selected) || null,
    [edges]
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (!prev.past.length) return prev;
      const undone = undoHistory(prev);
      isUndoRedoRef.current = true;
      setNodes(undone.present.nodes);
      setEdges(undone.present.edges);
      setTimeout(() => {
        isUndoRedoRef.current = false;
      }, 0);
      setStatusNotice('Undid last change');
      return undone;
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistory((prev) => {
      if (!prev.future.length) return prev;
      const redone = redoHistory(prev);
      isUndoRedoRef.current = true;
      setNodes(redone.present.nodes);
      setEdges(redone.present.edges);
      setTimeout(() => {
        isUndoRedoRef.current = false;
      }, 0);
      setStatusNotice('Redid change');
      return redone;
    });
  }, []);

  const handleDuplicateSelected = useCallback(() => {
    if (selectedNodeIds.length === 0) return;
    const res = duplicateSelectedNodes({
      nodes,
      edges,
      selectedNodeIds,
    });
    commitGraphChange(res.nodes, res.edges);
    setStatusNotice(`Duplicated ${res.newSelectedIds.length} node(s)`);
  }, [nodes, edges, selectedNodeIds, commitGraphChange]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedNodeIds.length === 0 && selectedEdgeIds.length === 0) return;
    const res = deleteSelectedItems({
      nodes,
      edges,
      selectedNodeIds,
      selectedEdgeIds,
    });
    commitGraphChange(res.nodes, res.edges);
    if (connectSourceId && selectedNodeIds.includes(connectSourceId)) {
      setConnectSourceId(null);
    }
    setStatusNotice('Removed selection');
  }, [nodes, edges, selectedNodeIds, selectedEdgeIds, connectSourceId, commitGraphChange]);

  const handleConfirmClearCanvas = useCallback(() => {
    commitGraphChange([], []);
    setConnectSourceId(null);
    setConfirmAction(null);
    setStatusNotice('Canvas cleared');
  }, [commitGraphChange]);

  const handleConfirmResetProgress = useCallback(() => {
    resetProblemDiagram(problem.id);
    resetAllWorkspace();
    loadWorkspaceState();
    setNodes([]);
    setEdges([]);
    setHistory(createHistoryState([], []));
    setValidationResult(null);
    setRevealedHintsCount(0);
    setWalkthroughPlaying(false);
    setWalkthroughStepIdx(-1);
    setConnectSourceId(null);
    setConfirmAction(null);
    setSaveStamp(null);
    setStatusNotice('Saved progress reset');
  }, [problem.id]);

  const applyReferenceSolution = useCallback(() => {
    const refNodes = (problem.referenceSolution?.nodes || []).map((rn) => {
      const def = getNodeDefinition(rn.type) || {
        id: rn.type,
        label: rn.label || rn.type,
        category: 'compute',
        icon: '',
        color: '#EF592A',
        capabilities: [rn.type],
      };
      return createNodeInstance({
        nodeDef: def,
        position: rn.position,
        id: rn.id,
        customLabel: rn.label || null,
        lldDetails: rn.lld || null,
      });
    });

    const refEdges = (problem.referenceSolution?.edges || []).map((re, idx) =>
      createEdgeConnection({
        id: re.id || `ref-edge-${idx}-${re.source}->${re.target}`,
        source: re.source,
        target: re.target,
        relation: re.relation || 'flow',
        label: re.label || '',
      })
    );

    commitGraphChange(refNodes, refEdges);
    setConfirmAction(null);
    setStatusNotice('Loaded reference architecture');
    setTimeout(() => {
      if (fitViewFnRef.current) fitViewFnRef.current();
    }, 60);
  }, [problem, commitGraphChange]);

  const handleCheckAnswer = useCallback(() => {
    const result = validateArchitecture(problem, {
      nodes: nodesRef.current,
      edges: edgesRef.current,
    });
    setValidationResult(result);
    setWalkthroughPlaying(false);
    setWalkthroughStepIdx(result.passed && result.walkthroughSteps.length > 0 ? 0 : -1);
    if (result.passed) {
      markProblemSolved(problem.id, { score: result.score });
      setSolvedMap((prev) => ({ ...prev, [problem.id]: { score: result.score } }));
    }
    setStatusNotice(result.passed ? 'Architecture check passed!' : 'Review feedback on the right');
    setMobileTab('results');
  }, [problem]);

  const handleRevealNextHint = useCallback(() => {
    const total = problem.hints?.length || 0;
    if (total === 0) return;
    setRevealedHintsCount((prev) => Math.min(total, prev + 1));
    setMobileTab('results');
  }, [problem]);

  // Animate request walkthrough step-by-step when passed
  useEffect(() => {
    if (!walkthroughPlaying || !validationResult?.walkthroughSteps?.length) {
      return undefined;
    }
    const timer = setInterval(() => {
      setWalkthroughStepIdx((prev) => {
        const next = prev + 1;
        if (next >= validationResult.walkthroughSteps.length) {
          setWalkthroughPlaying(false);
          return 0;
        }
        return next;
      });
    }, 1150);
    return () => clearInterval(timer);
  }, [walkthroughPlaying, validationResult]);

  const nodeValidationMap = useMemo(() => {
    const map = {};
    const rank = { error: 3, warning: 2, tip: 1 };
    for (const item of validationResult?.feedback || []) {
      const r = rank[item.severity] || 0;
      for (const nId of item.highlightNodeIds || []) {
        const currRank = map[nId] ? rank[map[nId]] || 0 : 0;
        if (r > currRank) {
          map[nId] = item.severity;
        }
      }
    }
    return map;
  }, [validationResult]);

  const activeWalkthroughStep =
    walkthroughStepIdx >= 0 && validationResult?.walkthroughSteps?.[walkthroughStepIdx]
      ? validationResult.walkthroughSteps[walkthroughStepIdx]
      : null;

  const handleNodeTapInConnectMode = useCallback(
    (tappedId) => {
      if (!connectMode) return;
      if (!connectSourceId) {
        setConnectSourceId(tappedId);
        setStatusNotice('Source chosen — tap target node to connect');
        return;
      }
      if (connectSourceId === tappedId) {
        setConnectSourceId(null);
        setStatusNotice('Connection canceled');
        return;
      }
      const isLld = problem.track === 'lld';
      const rel = isLld ? activeLldRelation : 'flow';
      if (!edgeAlreadyExists(edges, connectSourceId, tappedId, isLld ? rel : null)) {
        const edge = createEdgeConnection({
          source: connectSourceId,
          target: tappedId,
          relation: rel,
          label: isLld ? rel : '',
        });
        commitGraphChange(nodes, [...edges, edge]);
        setStatusNotice('Connected nodes');
      } else {
        setStatusNotice('Nodes already connected');
      }
      setConnectSourceId(null);
    },
    [connectMode, connectSourceId, edges, nodes, commitGraphChange, problem.track, activeLldRelation]
  );

  const selectOnlyNode = useCallback((nodeId) => {
    setNodes((prev) => prev.map((n) => ({ ...n, selected: n.id === nodeId })));
    setEdges((prev) => prev.map((e) => (e.selected ? { ...e, selected: false } : e)));
  }, []);

  const selectOnlyEdge = useCallback((edgeId) => {
    setEdges((prev) => prev.map((e) => ({ ...e, selected: e.id === edgeId })));
    setNodes((prev) => prev.map((n) => (n.selected ? { ...n, selected: false } : n)));
  }, []);

  const updateSelectedNodeField = useCallback((field, value) => {
    setNodes((prev) =>
      prev.map((n) =>
        n.selected
          ? {
              ...n,
              data: {
                ...n.data,
                [field]: value,
              },
            }
          : n
      )
    );
  }, []);

  const updateSelectedLldField = useCallback((lldField, value) => {
    setNodes((prev) =>
      prev.map((n) => {
        if (!n.selected) return n;
        const currLld = n.data?.lld || { kind: 'class', name: n.data?.label || 'Entity', attributes: [], methods: [] };
        const updatedLld = { ...currLld, [lldField]: value };
        const nextKind = lldField === 'kind' ? value : updatedLld.kind;
        const nextTypeId = `lld-${nextKind}`;
        return {
          ...n,
          data: {
            ...n.data,
            nodeType: nextTypeId,
            capabilities: [nextTypeId],
            label: lldField === 'name' ? value : n.data?.label,
            lld: updatedLld,
          },
        };
      })
    );
  }, []);

  const updateSelectedEdgeRelation = useCallback((relation) => {
    setEdges((prev) =>
      prev.map((e) =>
        e.selected
          ? {
              ...e,
              label: relation,
              data: {
                ...(e.data || {}),
                relation,
              },
            }
          : e
      )
    );
  }, []);

  // Keyboard shortcuts (ignored while typing inside input/textarea/select)
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
        return;
      }
      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((mod && e.key.toLowerCase() === 'y') || (mod && e.shiftKey && e.key.toLowerCase() === 'z')) {
        e.preventDefault();
        handleRedo();
      } else if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateSelected();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedNodeIds.length > 0 || selectedEdgeIds.length > 0) {
          e.preventDefault();
          handleDeleteSelected();
        }
      } else if (e.key === 'Escape') {
        setConnectSourceId(null);
        setConnectMode(false);
        setShowShortcuts(false);
        setConfirmAction(null);
      } else if (e.key.toLowerCase() === 'f') {
        if (fitViewFnRef.current) fitViewFnRef.current();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleDuplicateSelected, handleDeleteSelected, selectedNodeIds.length, selectedEdgeIds.length]);

  const filteredNodes = useMemo(
    () =>
      filterNodePalette({
        category: selectedCategory,
        query: searchQuery,
        allowedNodeIds: showAllPaletteNodes ? null : problem.allowedNodes || null,
      }),
    [selectedCategory, searchQuery, showAllPaletteNodes, problem.allowedNodes]
  );

  const solvedCount = useMemo(
    () => allProblems.filter((p) => Boolean(solvedMap[p.id])).length,
    [allProblems, solvedMap]
  );

  return (
    <div className="w-full overflow-x-clip flex flex-col">
      {/* Studio Top Bar */}
      <div className="w-full border-b border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] px-3 sm:px-5 py-2.5">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2.5">
          {/* Problem identity + picker trigger */}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="min-h-[44px] inline-flex items-center gap-2 px-3 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] hover:border-[#EF592A] transition-colors text-left max-w-full"
            >
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-[#F6DDD0] dark:bg-[#EF592A]/20 text-[#EF592A] shrink-0">
                {problem.track.toUpperCase()}
              </span>
              <h1 className="text-xs sm:text-sm font-bold text-[#24231F] dark:text-[#FFFDF8] truncate max-w-[200px] sm:max-w-xs md:max-w-md">
                {problem.title}
              </h1>
              <span className="text-xs font-mono text-[#69665F] dark:text-[#A09D95] shrink-0">
                ({solvedCount}/{allProblems.length}) ▾
              </span>
            </button>
            <Link
              href="/system-design-notes"
              className="hidden sm:inline-flex items-center gap-1 min-h-[44px] px-2.5 py-1 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs font-semibold text-[#69665F] dark:text-[#A09D95] hover:border-[#EF592A] hover:text-[#EF592A] transition-colors"
            >
              Notes →
            </Link>
          </div>

          {/* Canvas Actions (all >= 44px touch target) */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.past.length === 0}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] disabled:opacity-40 hover:border-[#24231F] dark:hover:border-[#EAE7DF] transition-colors"
            >
              Undo
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={history.future.length === 0}
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
              className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] disabled:opacity-40 hover:border-[#24231F] dark:hover:border-[#EAE7DF] transition-colors"
            >
              Redo
            </button>
            <button
              type="button"
              onClick={handleDuplicateSelected}
              disabled={selectedNodeIds.length === 0}
              title="Duplicate selected (Ctrl+D)"
              className="min-h-[44px] px-2.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] disabled:opacity-40 hover:border-[#24231F] dark:hover:border-[#EAE7DF] transition-colors"
            >
              Duplicate
            </button>
            <button
              type="button"
              onClick={handleDeleteSelected}
              disabled={selectedNodeIds.length === 0 && selectedEdgeIds.length === 0}
              title="Delete selected (Del)"
              className="min-h-[44px] px-2.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs font-semibold text-red-600 dark:text-red-400 disabled:opacity-40 hover:border-red-500 transition-colors"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={() => fitViewFnRef.current && fitViewFnRef.current()}
              title="Fit view (F)"
              className="min-h-[44px] px-2.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] hover:border-[#24231F] dark:hover:border-[#EAE7DF] transition-colors"
            >
              Fit
            </button>
            <button
              type="button"
              onClick={() => setConfirmAction('clear')}
              disabled={nodes.length === 0 && edges.length === 0}
              className="min-h-[44px] px-2.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs font-semibold text-[#69665F] dark:text-[#A09D95] disabled:opacity-40 hover:border-red-500 hover:text-red-600 transition-colors"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={handleCheckAnswer}
              className="min-h-[44px] px-4 rounded-xl bg-[#EF592A] text-[#FFFDF8] text-xs font-bold shadow-xs hover:bg-[#d64b20] transition-colors"
            >
              Check Answer
            </button>
            <button
              type="button"
              onClick={handleRevealNextHint}
              disabled={revealedHintsCount >= (problem.hints?.length || 0)}
              className="min-h-[44px] px-3 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs font-semibold text-[#28533D] dark:text-[#84E1B0] disabled:opacity-45 hover:border-[#28533D] transition-colors"
            >
              Hint ({revealedHintsCount}/{problem.hints?.length || 0})
            </button>
            <button
              type="button"
              onClick={() => {
                if (nodes.length > 0) {
                  setConfirmAction('solution');
                } else {
                  applyReferenceSolution();
                }
              }}
              className="min-h-[44px] px-3 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] hover:border-[#EF592A] transition-colors"
            >
              Show Solution
            </button>
            <button
              type="button"
              onClick={() => setShowShortcuts((v) => !v)}
              aria-expanded={showShortcuts}
              title="Keyboard shortcuts"
              className="hidden sm:inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs font-mono font-bold text-[#69665F] dark:text-[#A09D95]"
            >
              ?
            </button>
          </div>
        </div>

        {/* In-page Confirmation Strip (no native browser confirm) */}
        {confirmAction && (
          <div className="max-w-[1600px] mx-auto mt-2.5 p-2.5 rounded-xl bg-[#F6DDD0]/60 dark:bg-[#EF592A]/15 border border-[#EF592A]/40 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8]">
              {confirmAction === 'clear'
                ? 'Clear all nodes and connections on this canvas?'
                : confirmAction === 'solution'
                ? 'Load reference solution onto canvas? (You can Undo anytime.)'
                : 'Reset all saved System Design Lab diagrams and solved history?'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={
                  confirmAction === 'clear'
                    ? handleConfirmClearCanvas
                    : confirmAction === 'solution'
                    ? applyReferenceSolution
                    : handleConfirmResetProgress
                }
                className="min-h-[44px] px-3.5 rounded-xl bg-[#EF592A] text-[#FFFDF8] text-xs font-bold hover:bg-[#d64b20]"
              >
                {confirmAction === 'clear'
                  ? 'Confirm Clear'
                  : confirmAction === 'solution'
                  ? 'Load Solution'
                  : 'Confirm Reset'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="min-h-[44px] px-3.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {showShortcuts && (
          <div className="max-w-[1600px] mx-auto mt-2.5 p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE] dark:border-[#383630] text-xs text-[#69665F] dark:text-[#A09D95] flex flex-wrap gap-x-5 gap-y-1.5">
            <span><strong className="text-[#24231F] dark:text-[#FFFDF8]">Ctrl/Cmd+Z:</strong> Undo</span>
            <span><strong className="text-[#24231F] dark:text-[#FFFDF8]">Ctrl/Cmd+Y / Shift+Z:</strong> Redo</span>
            <span><strong className="text-[#24231F] dark:text-[#FFFDF8]">Ctrl/Cmd+D:</strong> Duplicate node</span>
            <span><strong className="text-[#24231F] dark:text-[#FFFDF8]">Del / Backspace:</strong> Delete selected</span>
            <span><strong className="text-[#24231F] dark:text-[#FFFDF8]">F:</strong> Fit view</span>
            <span><strong className="text-[#24231F] dark:text-[#FFFDF8]">Esc:</strong> Cancel connect</span>
          </div>
        )}
      </div>

      {/* Mobile Tab Switcher */}
      <div className="lg:hidden grid grid-cols-3 border-b border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19]">
        {[
          { id: 'canvas', label: 'Canvas' },
          { id: 'brief', label: 'Brief' },
          { id: 'results', label: `Results (${nodes.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMobileTab(tab.id)}
            className={`min-h-[44px] text-xs font-bold border-b-2 transition-colors ${
              mobileTab === tab.id
                ? 'border-[#EF592A] text-[#EF592A] bg-[#FFFDF8] dark:bg-[#24231F]'
                : 'border-transparent text-[#69665F] dark:text-[#A09D95]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Full-Height 3-Column Studio */}
      <div className="flex-1 max-w-[1600px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 min-h-[580px] lg:h-[calc(100vh-146px)]">
        {/* LEFT PANE: Problem Brief + Searchable Node Palette */}
        <aside
          className={`${
            mobileTab === 'brief' ? 'flex' : 'hidden'
          } lg:flex lg:col-span-3 flex-col border-r border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] overflow-hidden`}
        >
          <div className="hidden lg:grid grid-cols-2 border-b border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19]">
            <button
              type="button"
              onClick={() => setLeftTab('palette')}
              className={`min-h-[44px] text-xs font-bold border-b-2 transition-colors ${
                leftTab === 'palette'
                  ? 'border-[#EF592A] text-[#EF592A] bg-[#FFFDF8] dark:bg-[#24231F]'
                  : 'border-transparent text-[#69665F] dark:text-[#A09D95]'
              }`}
            >
              Nodes ({filteredNodes.length})
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('brief')}
              className={`min-h-[44px] text-xs font-bold border-b-2 transition-colors ${
                leftTab === 'brief'
                  ? 'border-[#EF592A] text-[#EF592A] bg-[#FFFDF8] dark:bg-[#24231F]'
                  : 'border-transparent text-[#69665F] dark:text-[#A09D95]'
              }`}
            >
              Problem Brief
            </button>
          </div>

          {/* Brief View (always active on mobile 'brief' tab OR desktop 'brief' tab) */}
          <div
            className={`${
              mobileTab === 'brief' || leftTab === 'brief' ? 'block' : 'hidden'
            } flex-1 overflow-y-auto p-4 space-y-4`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#28533D] dark:text-[#84E1B0]">
                  {problem.difficulty}
                </span>
                <span className="text-[11px] font-mono text-[#69665F] dark:text-[#A09D95]">
                  {problem.track.toUpperCase()}
                </span>
              </div>
              <h2 className="text-base font-bold text-[#24231F] dark:text-[#FFFDF8]">
                {problem.title}
              </h2>
              <p className="mt-1.5 text-xs text-[#69665F] dark:text-[#A09D95] leading-relaxed">
                {problem.summary}
              </p>
            </div>

            <div>
              <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#24231F] dark:text-[#FFFDF8] mb-1.5">
                Requirements
              </h3>
              <ul className="space-y-1.5 text-xs text-[#69665F] dark:text-[#A09D95]">
                {problem.requirements.map((req) => (
                  <li key={req} className="flex items-start gap-2">
                    <span className="text-[#EF592A] font-bold">•</span>
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#24231F] dark:text-[#FFFDF8] mb-1.5">
                Target Scale
              </h3>
              <ul className="space-y-1 text-xs font-mono text-[#69665F] dark:text-[#A09D95]">
                {problem.scale.map((item) => (
                  <li key={item} className="px-2.5 py-1.5 rounded-lg bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE] dark:border-[#383630]">
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            {problem.topics?.length > 0 && (
              <div>
                <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#24231F] dark:text-[#FFFDF8] mb-1.5">
                  Key Topics
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {problem.topics.map((topic) => (
                    <span
                      key={topic}
                      className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#84E1B0]"
                    >
                      {topic}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {problem.tradeOffs?.length > 0 && (
              <div>
                <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#24231F] dark:text-[#FFFDF8] mb-1.5">
                  Trade-Offs
                </h3>
                <ul className="space-y-1.5 text-xs text-[#69665F] dark:text-[#A09D95]">
                  {problem.tradeOffs.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span className="text-[#28533D] dark:text-[#84E1B0] font-bold">⚖</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <Link
              href="/system-design-notes"
              className="lg:hidden inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs font-semibold text-[#24231F] dark:text-[#EAE7DF]"
            >
              Further reading: System Design Notes →
            </Link>
          </div>

          {/* Searchable Palette View (desktop leftTab === 'palette') */}
          <div
            className={`${
              leftTab === 'palette' ? 'hidden lg:flex' : 'hidden'
            } flex-1 flex-col overflow-hidden`}
          >
            <div className="p-3 border-b border-[#DED9CE] dark:border-[#383630] space-y-2">
              {problem.track === 'lld' ? (
                <div className="space-y-2">
                  <div className="text-[11px] font-mono font-bold text-[#28533D] dark:text-[#84E1B0]">
                    OOP Building Blocks (LLD)
                  </div>
                  <div className="text-[11px] font-semibold text-[#69665F] dark:text-[#A09D95]">
                    Active arrow relation:
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {LLD_EDGE_RELATIONS.map((rel) => (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={() => setActiveLldRelation(rel.id)}
                        className={`min-h-[36px] px-2 rounded-lg text-xs font-mono font-bold border transition-colors ${
                          activeLldRelation === rel.id
                            ? 'bg-[#28533D] text-[#FFFDF8] border-[#28533D]'
                            : 'bg-[#FAF8F3] dark:bg-[#1D1C19] text-[#69665F] dark:text-[#A09D95] border-[#DED9CE] dark:border-[#383630]'
                        }`}
                      >
                        {rel.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-bold text-[#69665F] dark:text-[#A09D95]">
                      {showAllPaletteNodes ? 'All Palette Nodes' : 'Recommended for Problem'}
                    </span>
                    {problem.allowedNodes?.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowAllPaletteNodes((v) => !v)}
                        className="text-[11px] font-semibold text-[#EF592A] hover:underline"
                      >
                        {showAllPaletteNodes ? 'Show Scoped' : 'Show All (48)'}
                      </button>
                    )}
                  </div>
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search nodes (Redis, Kafka, SQL...)"
                    aria-label="Search architecture nodes"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs text-[#24231F] dark:text-[#FFFDF8] placeholder-[#69665F] focus:outline-none focus:ring-2 focus:ring-[#EF592A]"
                  />

                  <div className="flex flex-wrap gap-1">
                    {NODE_CATEGORIES.map((cat) => {
                      const active = selectedCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setSelectedCategory(cat.id)}
                          className={`min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                            active
                              ? 'bg-[#EF592A] text-[#FFFDF8] border-[#EF592A]'
                              : 'bg-[#FAF8F3] dark:bg-[#1D1C19] text-[#69665F] dark:text-[#A09D95] border-[#DED9CE] dark:border-[#383630] hover:border-[#24231F]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              <p className="text-[11px] font-mono text-[#69665F] dark:text-[#A09D95]">
                {problem.track === 'lld'
                  ? 'Drag onto canvas or click to add. Arrows show relationship direction (A → B):'
                  : 'Drag onto canvas or click to add. Arrows mean request/data direction (A → B):'}
              </p>

              {problem.track === 'lld' ? (
                <>
                  {LLD_PALETTE.map((block) => (
                    <button
                      key={block.id}
                      type="button"
                      draggable
                      onDragStart={(event) => {
                        event.dataTransfer.setData('application/algomania-sd-node', block.id);
                        event.dataTransfer.effectAllowed = 'move';
                      }}
                      onClick={() => addNodeToCanvas(block)}
                      className="w-full min-h-[48px] text-left flex items-center gap-2.5 p-2.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] hover:border-[#EF592A] transition-all cursor-grab active:cursor-grabbing"
                    >
                      <span
                        className="w-8 h-8 rounded-lg shrink-0 flex items-center justify-center text-xs font-mono font-bold text-white"
                        style={{ backgroundColor: block.color }}
                      >
                        {block.label.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[#24231F] dark:text-[#FFFDF8]">
                          {block.label}
                        </div>
                        <div className="text-[11px] text-[#69665F] dark:text-[#A09D95] truncate">
                          {block.description}
                        </div>
                      </div>
                    </button>
                  ))}

                  {problem.suggestedEntities?.length > 0 && (
                    <div className="pt-2">
                      <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#69665F] dark:text-[#A09D95] mb-1.5">
                        Suggested Entity Names
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {problem.suggestedEntities.map((name) => {
                          const inferKind = /Strategy|State|Policy/i.test(name)
                            ? 'interface'
                            : /Type|Status|Coin|Direction/i.test(name)
                            ? 'enum'
                            : 'class';
                          const block =
                            LLD_PALETTE.find((b) => b.kind === inferKind) || LLD_PALETTE[0];
                          return (
                            <button
                              key={name}
                              type="button"
                              onClick={() => addNodeToCanvas(block, null, name)}
                              className="min-h-[36px] px-2.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-[11px] font-mono font-bold text-[#24231F] dark:text-[#FFFDF8] hover:border-[#EF592A]"
                            >
                              + {name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                filteredNodes.map((node) => (
                  <button
                    key={node.id}
                    type="button"
                    draggable
                    onDragStart={(event) => {
                      event.dataTransfer.setData('application/algomania-sd-node', node.id);
                      event.dataTransfer.effectAllowed = 'move';
                    }}
                    onClick={() => addNodeToCanvas(node)}
                    className="w-full min-h-[48px] text-left flex items-center gap-2.5 p-2 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] hover:border-[#EF592A] hover:shadow-xs transition-all cursor-grab active:cursor-grabbing"
                  >
                    <img
                      src={node.icon}
                      alt=""
                      width="32"
                      height="32"
                      draggable={false}
                      className="w-8 h-8 rounded-lg shrink-0 pointer-events-none"
                      loading="lazy"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#24231F] dark:text-[#FFFDF8] truncate">
                        {node.label}
                      </div>
                      <div className="text-[11px] text-[#69665F] dark:text-[#A09D95] truncate">
                        {node.description}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </aside>

        {/* CENTER PANE: Dynamic React Flow Canvas */}
        <div
          className={`${
            mobileTab === 'canvas' ? 'flex' : 'hidden'
          } lg:flex lg:col-span-6 relative bg-[#FAF8F3] dark:bg-[#1A1916] min-h-[500px] lg:min-h-0 flex-col`}
        >
          {/* Subtle top direction & status chips inside canvas */}
          <div className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-full text-[11px] font-mono bg-[#FFFDF8]/90 dark:bg-[#24231F]/90 border border-[#DED9CE] dark:border-[#383630] text-[#69665F] dark:text-[#A09D95] shadow-xs">
              {problem.track === 'lld'
                ? 'Arrows show dependency direction (Class → dependency / interface)'
                : 'Arrows show request or data flow direction (Caller → Target)'}
            </span>
            {connectMode && (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#EF592A] text-[#FFFDF8] shadow-sm">
                {connectSourceId ? 'Now tap a target node →' : 'Connect Mode: Tap source node'}
              </span>
            )}
            {statusNotice && (
              <span className="px-2.5 py-1 rounded-full text-[11px] font-mono bg-[#FFFDF8]/95 dark:bg-[#24231F]/95 border border-[#DED9CE] dark:border-[#383630] text-[#24231F] dark:text-[#FFFDF8] shadow-xs">
                {statusNotice}
              </span>
            )}
          </div>

          {/* Empty state guidance */}
          {nodes.length === 0 && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6">
              <div className="max-w-xs text-center rounded-2xl bg-[#FFFDF8]/90 dark:bg-[#24231F]/90 border border-[#DED9CE] dark:border-[#383630] p-4 shadow-sm">
                <div className="text-xs font-mono font-bold uppercase tracking-wider text-[#EF592A] mb-1">
                  Empty Architecture Canvas
                </div>
                <p className="text-xs text-[#69665F] dark:text-[#A09D95] leading-relaxed">
                  <span className="lg:hidden">
                    Tap &quot;+ Add Node&quot; below to place components, then use &quot;Connect&quot; to draw arrows in the direction of request or data flow.
                  </span>
                  <span className="hidden lg:inline">
                    Drag nodes from the left palette or click any node to place it here, then drag handle-to-handle to draw arrows showing request or data flow direction.
                  </span>
                </p>
              </div>
            </div>
          )}

          <div className="flex-1 w-full h-full min-h-[500px] lg:min-h-0">
            <SystemDesignCanvas
              nodes={nodes}
              edges={edges}
              onNodesChange={handleNodesChange}
              onEdgesChange={handleEdgesChange}
              onConnectEdge={handleConnect}
              onDropPaletteNode={addNodeToCanvas}
              connectMode={connectMode}
              connectSourceId={connectSourceId}
              onNodeTapInConnectMode={handleNodeTapInConnectMode}
              onNodeClickSelect={selectOnlyNode}
              onEdgeClickSelect={selectOnlyEdge}
              registerFitView={(fn) => {
                fitViewFnRef.current = fn;
              }}
              isDark={isDark}
              nodeValidationMap={nodeValidationMap}
              highlightedEdgeIds={validationResult?.highlightedEdgeIds || []}
              activeWalkthroughNodeId={activeWalkthroughStep?.nodeId || null}
              activeWalkthroughEdgeIds={
                activeWalkthroughStep?.edgeId ? [activeWalkthroughStep.edgeId] : []
              }
            />
          </div>

          {/* Active Animated Walkthrough Step Caption Banner */}
          {activeWalkthroughStep && (
            <div className="hidden lg:flex items-center justify-between gap-3 px-4 py-2.5 border-t border-[#DED9CE] dark:border-[#383630] bg-[#E4E9DD] dark:bg-[#28382F] text-xs">
              <div className="min-w-0">
                <span className="font-mono font-bold text-[#28533D] dark:text-[#84E1B0] mr-2">
                  Step {activeWalkthroughStep.stepNumber}/{validationResult?.walkthroughSteps?.length}:
                </span>
                <strong className="text-[#24231F] dark:text-[#FFFDF8] mr-1.5">
                  {activeWalkthroughStep.title}
                </strong>
                <span className="text-[#24231F]/80 dark:text-[#EAE7DF]">
                  — {activeWalkthroughStep.caption}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setWalkthroughPlaying((p) => !p)}
                className="min-h-[36px] px-3 rounded-lg bg-[#28533D] text-white font-bold shrink-0"
              >
                {walkthroughPlaying ? 'Pause' : 'Animate Flow'}
              </button>
            </div>
          )}

          {/* Mobile Canvas Action Pill Bar — positioned left-3 right-20 so bottom-right chat launcher stays uncovered */}
          <div className="lg:hidden absolute bottom-3 left-3 right-20 z-20 flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={() => setMobileSheetOpen(true)}
              className="min-h-[44px] px-4 rounded-xl bg-[#EF592A] text-[#FFFDF8] text-xs font-bold shadow-md hover:bg-[#d64b20]"
            >
              + Add Node
            </button>
            <button
              type="button"
              onClick={() => {
                setConnectMode((v) => !v);
                setConnectSourceId(null);
              }}
              aria-pressed={connectMode}
              className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-bold shadow-md transition-colors ${
                connectMode
                  ? 'bg-[#28533D] text-[#FFFDF8] border-[#28533D]'
                  : 'bg-[#FFFDF8] dark:bg-[#24231F] text-[#24231F] dark:text-[#FFFDF8] border-[#DED9CE] dark:border-[#383630]'
              }`}
            >
              {connectMode ? 'Done Connecting' : 'Connect'}
            </button>
          </div>
        </div>

        {/* RIGHT PANE: Inspector, Local Persistence & Results */}
        <aside
          className={`${
            mobileTab === 'results' ? 'flex' : 'hidden'
          } lg:flex lg:col-span-3 flex-col border-l border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] overflow-y-auto p-4 pb-24 lg:pb-4 space-y-4`}
        >
          {/* Graph Stats */}
          <div className="rounded-xl bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE] dark:border-[#383630] p-3 flex items-center justify-between gap-2">
            <div className="text-xs">
              <div className="font-bold text-[#24231F] dark:text-[#FFFDF8]">
                {nodes.length} nodes • {edges.length} connections
              </div>
              <div className="text-[11px] font-mono text-[#69665F] dark:text-[#A09D95]">
                {saveStamp ? `Saved locally ${saveStamp}` : 'Local workspace ready'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setConfirmAction('reset')}
              className="min-h-[44px] px-3 rounded-lg border border-[#DED9CE] dark:border-[#383630] text-[11px] font-semibold text-[#69665F] dark:text-[#A09D95] hover:border-red-500 hover:text-red-500"
            >
              Reset All
            </button>
          </div>

          {/* Selected Node or Edge Inspector */}
          {selectedNode ? (
            <div className="rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
                  {selectedNode.data?.lld ? 'Selected OOP Entity' : 'Selected Node'}
                </span>
                <span className="text-[11px] font-mono text-[#69665F] dark:text-[#A09D95]">
                  {selectedNode.data?.nodeType}
                </span>
              </div>

              {selectedNode.data?.lld ? (
                <>
                  <label className="block">
                    <span className="block text-[11px] font-semibold text-[#69665F] dark:text-[#A09D95] mb-1">
                      Entity Name
                    </span>
                    <input
                      type="text"
                      value={selectedNode.data.lld.name || ''}
                      onChange={(e) => updateSelectedLldField('name', e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] text-xs font-bold text-[#24231F] dark:text-[#FFFDF8]"
                    />
                  </label>

                  <div>
                    <span className="block text-[11px] font-semibold text-[#69665F] dark:text-[#A09D95] mb-1">
                      Entity Kind
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {['class', 'interface', 'enum'].map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => updateSelectedLldField('kind', k)}
                          className={`min-h-[38px] rounded-lg text-[11px] font-mono font-bold uppercase border ${
                            selectedNode.data.lld.kind === k
                              ? 'bg-[#EF592A] text-white border-[#EF592A]'
                              : 'bg-[#FFFDF8] dark:bg-[#24231F] text-[#69665F] dark:text-[#A09D95] border-[#DED9CE] dark:border-[#383630]'
                          }`}
                        >
                          {k}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="block">
                    <span className="block text-[11px] font-semibold text-[#69665F] dark:text-[#A09D95] mb-1">
                      {selectedNode.data.lld.kind === 'enum'
                        ? 'Enum Values (one per line)'
                        : 'Fields / Attributes (one per line)'}
                    </span>
                    <textarea
                      rows={3}
                      value={(selectedNode.data.lld.attributes || []).join('\n')}
                      onChange={(e) =>
                        updateSelectedLldField(
                          'attributes',
                          e.target.value.split('\n').map((s) => s.trim()).filter(Boolean)
                        )
                      }
                      className="w-full p-2.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] text-xs font-mono text-[#24231F] dark:text-[#FFFDF8]"
                    />
                  </label>

                  {selectedNode.data.lld.kind !== 'enum' && (
                    <label className="block">
                      <span className="block text-[11px] font-semibold text-[#69665F] dark:text-[#A09D95] mb-1">
                        Methods (one per line)
                      </span>
                      <textarea
                        rows={3}
                        value={(selectedNode.data.lld.methods || []).join('\n')}
                        onChange={(e) =>
                          updateSelectedLldField(
                            'methods',
                            e.target.value.split('\n').map((s) => s.trim()).filter(Boolean)
                          )
                        }
                        className="w-full p-2.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] text-xs font-mono text-[#24231F] dark:text-[#FFFDF8]"
                      />
                    </label>
                  )}
                </>
              ) : (
                <>
                  <label className="block">
                    <span className="block text-[11px] font-semibold text-[#69665F] dark:text-[#A09D95] mb-1">
                      Display Label
                    </span>
                    <input
                      type="text"
                      value={selectedNode.data?.label || ''}
                      onChange={(e) => updateSelectedNodeField('label', e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8]"
                    />
                  </label>

                  <label className="block">
                    <span className="block text-[11px] font-semibold text-[#69665F] dark:text-[#A09D95] mb-1">
                      Note (optional)
                    </span>
                    <input
                      type="text"
                      value={selectedNode.data?.note || ''}
                      onChange={(e) => updateSelectedNodeField('note', e.target.value)}
                      placeholder="e.g. Base62 hash, TTL 10m"
                      className="w-full min-h-[44px] px-3 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] text-xs text-[#24231F] dark:text-[#FFFDF8]"
                    />
                  </label>

                  <div>
                    <div className="text-[11px] font-semibold text-[#69665F] dark:text-[#A09D95] mb-1">
                      Satisfies Capabilities
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(selectedNode.data?.capabilities || []).map((cap) => (
                        <span
                          key={cap}
                          className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#84E1B0]"
                        >
                          {cap}
                        </span>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : selectedEdge && problem.track === 'lld' ? (
            <div className="rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] p-3.5 space-y-2.5">
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#28533D] dark:text-[#84E1B0]">
                Relationship Type
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {LLD_EDGE_RELATIONS.map((rel) => {
                  const active = (selectedEdge.data?.relation || 'has') === rel.id;
                  return (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => updateSelectedEdgeRelation(rel.id)}
                      className={`min-h-[40px] rounded-lg text-xs font-mono font-bold border ${
                        active
                          ? 'bg-[#28533D] text-white border-[#28533D]'
                          : 'bg-[#FFFDF8] dark:bg-[#24231F] text-[#69665F] dark:text-[#A09D95] border-[#DED9CE] dark:border-[#383630]'
                      }`}
                    >
                      {rel.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#DED9CE] dark:border-[#383630] p-4 text-xs text-[#69665F] dark:text-[#A09D95]">
              Tap or click any node on the canvas to rename it, add methods/notes, or inspect it.
            </div>
          )}

          {/* Validation Results & Hints */}
          <div className="space-y-3">
            {validationResult ? (
              <div className="space-y-2.5">
                <div
                  className={`rounded-xl p-3.5 border ${
                    validationResult.passed
                      ? 'bg-[#E4E9DD]/70 dark:bg-[#28382F]/60 border-[#28533D]/40'
                      : 'bg-[#F6DDD0]/60 dark:bg-[#EF592A]/15 border-[#EF592A]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-mono font-bold uppercase tracking-wider ${
                        validationResult.passed
                          ? 'text-[#28533D] dark:text-[#84E1B0]'
                          : 'text-[#EF592A]'
                      }`}
                    >
                      {validationResult.passed ? 'Passed' : 'Needs Fixes'} • Score {validationResult.score}%
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8]">
                    {validationResult.summary}
                  </p>

                  {validationResult.passed && validationResult.walkthroughSteps.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (walkthroughStepIdx < 0) setWalkthroughStepIdx(0);
                          setWalkthroughPlaying((p) => !p);
                        }}
                        className="min-h-[44px] px-3.5 rounded-xl bg-[#28533D] text-[#FFFDF8] text-xs font-bold"
                      >
                        {walkthroughPlaying ? 'Pause Flow' : 'Animate Flow'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setWalkthroughStepIdx((prev) =>
                            (prev + 1) % validationResult.walkthroughSteps.length
                          )
                        }
                        className="min-h-[44px] px-3 rounded-xl border border-[#28533D]/40 bg-[#FFFDF8] dark:bg-[#24231F] text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8]"
                      >
                        Next Step
                      </button>
                    </div>
                  )}

                  {activeWalkthroughStep && (
                    <div className="mt-2.5 lg:hidden p-2.5 rounded-lg bg-[#FFFDF8] dark:bg-[#24231F] border border-[#28533D]/30 text-xs">
                      <div className="font-mono font-bold text-[#28533D] dark:text-[#84E1B0]">
                        Step {activeWalkthroughStep.stepNumber}: {activeWalkthroughStep.title}
                      </div>
                      <p className="mt-0.5 text-[#69665F] dark:text-[#A09D95]">
                        {activeWalkthroughStep.caption}
                      </p>
                    </div>
                  )}
                </div>

                {validationResult.feedback.map((item, index) => {
                  const badgeTone =
                    item.severity === 'error'
                      ? 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'
                      : item.severity === 'warning'
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                      : 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300';

                  return (
                    <div
                      key={`${item.ruleType}-${index}`}
                      className="rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] p-3 space-y-1.5 text-xs"
                    >
                      <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase ${badgeTone}`}>
                        {item.severity}
                      </span>
                      <div>
                        <span className="font-bold text-[#24231F] dark:text-[#FFFDF8]">What you did: </span>
                        <span className="text-[#69665F] dark:text-[#A09D95]">{item.whatYouDid}</span>
                      </div>
                      <div>
                        <span className="font-bold text-[#24231F] dark:text-[#FFFDF8]">Why it is a problem: </span>
                        <span className="text-[#69665F] dark:text-[#A09D95]">{item.whyItIsAProblem}</span>
                      </div>
                      <div>
                        <span className="font-bold text-[#28533D] dark:text-[#84E1B0]">Do this instead: </span>
                        <span className="text-[#24231F] dark:text-[#EAE7DF]">{item.doThisInstead}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] p-4 space-y-2">
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#28533D] dark:text-[#84E1B0]">
                  Architecture Review
                </div>
                <p className="text-xs text-[#69665F] dark:text-[#A09D95] leading-relaxed">
                  Click <strong>Check Answer</strong> anytime to test your flow locally. Any valid design that satisfies the problem goals passes—even if you add extra helpful tools.
                </p>
              </div>
            )}

            {/* Revealed Hints */}
            {revealedHintsCount > 0 && (
              <div className="rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] p-3.5 space-y-2">
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
                  Hints ({revealedHintsCount}/{problem.hints?.length || 0})
                </div>
                {(problem.hints || []).slice(0, revealedHintsCount).map((hint, idx) => (
                  <p key={hint} className="text-xs text-[#24231F] dark:text-[#EAE7DF] leading-relaxed">
                    <strong className="font-mono text-[#EF592A]">#{idx + 1}:</strong> {hint}
                  </p>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Mobile Add-Node Bottom Sheet */}
      <MobileBottomSheet
        isOpen={mobileSheetOpen}
        onClose={() => setMobileSheetOpen(false)}
        onSelectNode={(nodeDef, customName) => addNodeToCanvas(nodeDef, null, customName)}
        allowedNodeIds={showAllPaletteNodes ? null : problem.allowedNodes || null}
        isLld={problem.track === 'lld'}
        suggestedEntities={problem.suggestedEntities || []}
      />

      {/* Problem Picker Drawer */}
      <ProblemPickerDrawer
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        activeProblemId={problem.id}
        activeTrack={problem.track}
        solvedMap={solvedMap}
        onSelectProblem={handleSelectProblem}
      />
    </div>
  );
}
