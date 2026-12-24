import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/router';



import { useTheme } from '../../../context/ThemeContext';
import { getNodeDefinition } from '../../../lib/system-design/nodePalette';
import { LLD_EDGE_RELATIONS } from '../../../lib/system-design/lldPalette';
import {
  createEdgeConnection,
  createHistoryState,
  createNodeInstance,
  deleteSelectedItems,
  duplicateSelectedNodes,
  edgeAlreadyExists,
  insertNodeOnEdge,
  pushHistorySnapshot,
  redoHistory,
  snapPosition,
  undoHistory,
} from '../../../lib/system-design/canvasHistory';
import {
  findNonOverlappingPosition,
  layoutGraphLeftToRight,
} from '../../../lib/system-design/autoLayout';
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
import {
  canOpenBriefAndAssistantTogether,
  DESKTOP_BREAKPOINT,
  formatReferenceSolutionBannerText,
  getCanvasFitViewPadding,
  getDesktopBottomBarBounds,
} from '../../../lib/system-design/canvasLayout';
import {
  buildWalkthroughSteps,
  validateArchitecture,
} from '../../../lib/system-design/validatorEngine';
import MobileBottomSheet from './MobileBottomSheet';
import ProblemPickerDrawer from './ProblemPickerDrawer';
import ProblemBriefCard from './ProblemBriefCard';
import ResultsDrawer from './ResultsDrawer';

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
  const { isDarkMode: isDark, toggleDarkMode } = useTheme();
  const allProblems = useMemo(() => getAllProblems(), []);

  const [activeProblemId, setActiveProblemId] = useState('url-shortener');
  const problem = useMemo(() => getProblemById(activeProblemId, 'hld'), [activeProblemId]);

  // Drawers & overlays
  const [briefOpen, setBriefOpen] = useState(false);
  const [resultsOpen, setResultsOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [solvedMap, setSolvedMap] = useState({});

  // "What comes next?" adder context
  const [addPanelState, setAddPanelState] = useState(null);
  // null | { mode: 'free'|'afterNode'|'dropConnect'|'insertEdge', sourceNodeId?, edgeId?, dropPos? }

  // Canvas state & undo/redo history
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [history, setHistory] = useState(() => createHistoryState([], []));
  const [hydrated, setHydrated] = useState(false);
  const [saveStamp, setSaveStamp] = useState(null);
  const [fitViewTrigger, setFitViewTrigger] = useState(0);

  // Student backup before Show Solution so "Restore my design" works cleanly
  const [studentBackup, setStudentBackup] = useState(null); // { nodes, edges } | null

  // Interaction & validation state
  const [connectMode, setConnectMode] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState(null);
  const [activeLldRelation, setActiveLldRelation] = useState('has');
  const [confirmAction, setConfirmAction] = useState(null); // null | 'clear' | 'reset' | 'solution'
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [arrowHintOpen, setArrowHintOpen] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const [viewportWidth, setViewportWidth] = useState(1366);
  const [validationResult, setValidationResult] = useState(null);
  const [revealedHintsCount, setRevealedHintsCount] = useState(0);

  // Walkthrough playback (for passed checks & Show Solution)
  const [walkthroughSteps, setWalkthroughSteps] = useState([]);
  const [walkthroughPlaying, setWalkthroughPlaying] = useState(false);
  const [walkthroughStepIdx, setWalkthroughStepIdx] = useState(-1);

  const fitViewFnRef = useRef(null);
  const arrowHintRef = useRef(null);
  const isUndoRedoRef = useRef(false);
  const nodesRef = useRef(nodes);
  const edgesRef = useRef(edges);
  nodesRef.current = nodes;
  edgesRef.current = edges;

  // Track viewport width cleanly for responsive bottom-sheet mutual exclusion & panel clearances
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const updateWidth = () => setViewportWidth(window.innerWidth);
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  // Auto-dismiss transient canvas status toast after 3 seconds
  useEffect(() => {
    if (!statusNotice) return undefined;
    const timer = window.setTimeout(() => {
      setStatusNotice('');
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [statusNotice]);

  // Close arrow guidance popover on outside click/tap
  useEffect(() => {
    if (!arrowHintOpen || typeof document === 'undefined') return undefined;
    const onPointerDown = (e) => {
      if (arrowHintRef.current && !arrowHintRef.current.contains(e.target)) {
        setArrowHintOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [arrowHintOpen]);

  // Sync deep-link query ?track=&problem=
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
      setWalkthroughSteps([]);
      setWalkthroughPlaying(false);
      setWalkthroughStepIdx(-1);
      setStudentBackup(null);
      setConnectMode(false);
      setConnectSourceId(null);
      setConfirmAction(null);
      setResultsOpen(false);
      setAddPanelState(null);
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

  // Hydrate diagram and solved status from localStorage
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
      if (saved.nodes.length > 0) {
        setFitViewTrigger((c) => c + 1);
      }
    } else {
      nodesRef.current = [];
      edgesRef.current = [];
      setNodes([]);
      setEdges([]);
      setHistory(createHistoryState([], []));
    }
    setValidationResult(null);
    setRevealedHintsCount(0);
    setWalkthroughSteps([]);
    setWalkthroughPlaying(false);
    setWalkthroughStepIdx(-1);
    setStudentBackup(null);
    setHydrated(true);
  }, [problem.id]);

  // Persist diagram to localStorage
  useEffect(() => {
    if (!hydrated) return;
    const ok = saveProblemDiagram(problem.id, { nodes, edges });
    if (ok) {
      setSaveStamp(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    } else {
      setSaveStamp(null);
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

  const buildNewNodeInstance = useCallback(
    (nodeDef, explicitPos = null, customEntityName = null) => {
      const currNodes = nodesRef.current;
      const isLld = Boolean(nodeDef.defaultLld);
      const safePos =
        explicitPos ||
        findNonOverlappingPosition({
          existingNodes: currNodes,
          anchorPos: { x: 140, y: 180 },
          isLld,
        });
      const lldDetails = nodeDef.defaultLld
        ? {
          ...nodeDef.defaultLld,
          name: customEntityName || nodeDef.defaultLld.name,
          attributes: [...(nodeDef.defaultLld.attributes || [])],
          methods: [...(nodeDef.defaultLld.methods || [])],
        }
        : null;
      return createNodeInstance({
        nodeDef,
        position: safePos,
        customLabel: customEntityName || null,
        lldDetails,
      });
    },
    []
  );

  const addNodeToCanvas = useCallback(
    (nodeDef, explicitPos = null, customEntityName = null) => {
      const created = buildNewNodeInstance(nodeDef, explicitPos, customEntityName);
      const currNodes = nodesRef.current;
      const currEdges = edgesRef.current;
      const nextNodes = currNodes.map((n) => (n.selected ? { ...n, selected: false } : n));
      nextNodes.push({ ...created, selected: true });
      commitGraphChange(nextNodes, currEdges);
      setStatusNotice(`Added ${customEntityName || nodeDef.label}`);
    },
    [buildNewNodeInstance, commitGraphChange]
  );

  // Handles node selection from "What comes next?" for all 4 trigger modes
  const handleSelectNodeFromPanel = useCallback(
    (nodeDef, customEntityName = null) => {
      const state = addPanelState || { mode: 'free' };
      const currNodes = nodesRef.current;
      const currEdges = edgesRef.current;
      const isLld = problem.track === 'lld';
      const rel = isLld ? activeLldRelation : 'flow';

      if (state.mode === 'insertEdge' && state.edgeId) {
        const targetEdge = currEdges.find((e) => e.id === state.edgeId);
        const srcNode = currNodes.find((n) => n.id === targetEdge?.source);
        const dstNode = currNodes.find((n) => n.id === targetEdge?.target);
        const midAnchor =
          srcNode && dstNode
            ? {
              x: ((srcNode.position?.x || 0) + (dstNode.position?.x || 0)) / 2,
              y: ((srcNode.position?.y || 0) + (dstNode.position?.y || 0)) / 2,
            }
            : { x: 260, y: 180 };
        const created = buildNewNodeInstance(nodeDef, snapPosition(midAnchor, 20), customEntityName);
        const inserted = insertNodeOnEdge({
          nodes: currNodes,
          edges: currEdges,
          edgeId: state.edgeId,
          newNode: created,
          relation: rel,
          label: isLld ? rel : '',
        });
        if (inserted.inserted) {
          commitGraphChange(inserted.nodes, inserted.edges);
          setFitViewTrigger((c) => c + 1);
          setStatusNotice(`Inserted ${customEntityName || nodeDef.label} on edge`);
          return;
        }
      }

      if ((state.mode === 'afterNode' || state.mode === 'dropConnect') && state.sourceNodeId) {
        const srcNode = currNodes.find((n) => n.id === state.sourceNodeId);
        const stepX = isLld ? 300 : 240;
        const anchorPos = state.dropPos
          ? state.dropPos
          : srcNode
            ? { x: (srcNode.position?.x || 100) + stepX, y: srcNode.position?.y || 160 }
            : { x: 280, y: 160 };
        const placedPos = findNonOverlappingPosition({
          existingNodes: currNodes,
          anchorPos,
          isLld,
        });
        const created = buildNewNodeInstance(nodeDef, placedPos, customEntityName);
        const nextNodes = currNodes.map((n) => (n.selected ? { ...n, selected: false } : n));
        nextNodes.push({ ...created, selected: true });
        const edge = createEdgeConnection({
          source: state.sourceNodeId,
          target: created.id,
          relation: rel,
          label: isLld ? rel : '',
        });
        const nextEdges = edge ? [...currEdges, edge] : currEdges;
        commitGraphChange(nextNodes, nextEdges);
        setStatusNotice(`Added & connected ${customEntityName || nodeDef.label}`);
        return;
      }

      addNodeToCanvas(nodeDef, null, customEntityName);
    },
    [
      addPanelState,
      problem.track,
      activeLldRelation,
      buildNewNodeInstance,
      commitGraphChange,
      addNodeToCanvas,
    ]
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
      nodesRef.current = undone.present.nodes;
      edgesRef.current = undone.present.edges;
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
      nodesRef.current = redone.present.nodes;
      edgesRef.current = redone.present.edges;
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
      nodes: nodesRef.current,
      edges: edgesRef.current,
      selectedNodeIds,
    });
    commitGraphChange(res.nodes, res.edges);
    setStatusNotice(`Duplicated ${res.newSelectedIds.length} node(s)`);
  }, [selectedNodeIds, commitGraphChange]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedNodeIds.length === 0 && selectedEdgeIds.length === 0) return;
    const res = deleteSelectedItems({
      nodes: nodesRef.current,
      edges: edgesRef.current,
      selectedNodeIds,
      selectedEdgeIds,
    });
    commitGraphChange(res.nodes, res.edges);
    if (connectSourceId && selectedNodeIds.includes(connectSourceId)) {
      setConnectSourceId(null);
    }
    setStatusNotice('Removed selection');
  }, [selectedNodeIds, selectedEdgeIds, connectSourceId, commitGraphChange]);

  const handleDeleteEdgeById = useCallback(
    (edgeId) => {
      const nextEdges = edgesRef.current.filter((e) => e.id !== edgeId);
      commitGraphChange(nodesRef.current, nextEdges);
      setStatusNotice('Deleted connection');
    },
    [commitGraphChange]
  );

  const handleConfirmClearCanvas = useCallback(() => {
    commitGraphChange([], []);
    setConnectSourceId(null);
    setConfirmAction(null);
    setWalkthroughSteps([]);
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
    setWalkthroughSteps([]);
    setWalkthroughPlaying(false);
    setWalkthroughStepIdx(-1);
    setStudentBackup(null);
    setConnectSourceId(null);
    setConfirmAction(null);
    setSaveStamp(null);
    setStatusNotice('Saved progress reset');
  }, [problem.id]);

  // Show Solution: backs up student work, computes non-overlapping layered left-to-right positions,
  // bumps fitViewTrigger so Canvas waits for node measurement, and loads guided walkthrough steps!
  const applyReferenceSolution = useCallback(() => {
    const currNodes = nodesRef.current;
    const currEdges = edgesRef.current;
    if (currNodes.length > 0 && !studentBackup) {
      setStudentBackup({
        nodes: currNodes.map((n) => ({ ...n, position: { ...n.position } })),
        edges: currEdges.map((e) => ({ ...e })),
      });
    }

    const rawNodes = (problem.referenceSolution?.nodes || []).map((rn) => {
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

    const laidOutNodes = layoutGraphLeftToRight(rawNodes, refEdges, problem.track === 'lld');
    commitGraphChange(laidOutNodes, refEdges);
    const steps = buildWalkthroughSteps(problem, laidOutNodes, refEdges);
    setWalkthroughSteps(steps);
    setWalkthroughStepIdx(-1);
    setWalkthroughPlaying(false);
    setConfirmAction(null);
    setResultsOpen(false);
    setFitViewTrigger((c) => c + 1);
    setStatusNotice('Loaded reference architecture');
  }, [problem, studentBackup, commitGraphChange]);

  const handleRestoreStudentDesign = useCallback(() => {
    if (!studentBackup) return;
    commitGraphChange(studentBackup.nodes, studentBackup.edges);
    setStudentBackup(null);
    setWalkthroughSteps([]);
    setFitViewTrigger((c) => c + 1);
    setStatusNotice('Restored your design');
  }, [studentBackup, commitGraphChange]);

  const handleCheckAnswer = useCallback(() => {
    const result = validateArchitecture(problem, {
      nodes: nodesRef.current,
      edges: edgesRef.current,
    });
    setValidationResult(result);
    setWalkthroughSteps(result.walkthroughSteps || []);
    setWalkthroughPlaying(false);
    setWalkthroughStepIdx(-1);
    if (result.passed) {
      markProblemSolved(problem.id, { score: result.score });
      setSolvedMap((prev) => ({ ...prev, [problem.id]: { score: result.score } }));
    }
    setStatusNotice(result.passed ? 'Architecture check passed!' : 'Review feedback drawer');
    setResultsOpen(true);
  }, [problem]);

  const handleRevealNextHint = useCallback(() => {
    const total = problem.hints?.length || 0;
    if (total === 0) return;
    setRevealedHintsCount((prev) => Math.min(total, prev + 1));
    setResultsOpen(true);
  }, [problem]);

  // Walkthrough playback timer
  useEffect(() => {
    if (!walkthroughPlaying || walkthroughSteps.length === 0) {
      return undefined;
    }
    const timer = setInterval(() => {
      setWalkthroughStepIdx((prev) => {
        const next = prev + 1;
        if (next >= walkthroughSteps.length) {
          setWalkthroughPlaying(false);
          return -1; // triggers fit whole flow cleanly
        }
        return next;
      });
    }, 1500);
    return () => clearInterval(timer);
  }, [walkthroughPlaying, walkthroughSteps.length]);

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
    walkthroughStepIdx >= 0 && walkthroughSteps[walkthroughStepIdx]
      ? walkthroughSteps[walkthroughStepIdx]
      : null;

  const handleNodeTapInConnectMode = useCallback(
    (tappedId) => {
      if (!connectMode) return;
      if (!connectSourceId) {
        setConnectSourceId(tappedId);
        setStatusNotice('Source chosen — tap target node');
        return;
      }
      if (connectSourceId === tappedId) {
        setConnectSourceId(null);
        setStatusNotice('Connection canceled');
        return;
      }
      const isLld = problem.track === 'lld';
      const rel = isLld ? activeLldRelation : 'flow';
      if (!edgeAlreadyExists(edgesRef.current, connectSourceId, tappedId, isLld ? rel : null)) {
        const edge = createEdgeConnection({
          source: connectSourceId,
          target: tappedId,
          relation: rel,
          label: isLld ? rel : '',
        });
        commitGraphChange(nodesRef.current, [...edgesRef.current, edge]);
        setStatusNotice('Connected nodes');
      } else {
        setStatusNotice('Nodes already connected');
      }
      setConnectSourceId(null);
    },
    [connectMode, connectSourceId, commitGraphChange, problem.track, activeLldRelation]
  );

  const selectOnlyNode = useCallback(
    (nodeId) => {
      setNodes((prev) => prev.map((n) => ({ ...n, selected: n.id === nodeId })));
      setEdges((prev) => prev.map((e) => (e.selected ? { ...e, selected: false } : e)));
      setArrowHintOpen(false);
      if (!connectMode && typeof window !== 'undefined' && window.innerWidth < DESKTOP_BREAKPOINT) {
        setBriefOpen(false);
        setMoreMenuOpen(false);
      }
    },
    [connectMode]
  );

  const selectOnlyEdge = useCallback(
    (edgeId) => {
      setEdges((prev) => prev.map((e) => ({ ...e, selected: e.id === edgeId })));
      setNodes((prev) => prev.map((n) => (n.selected ? { ...n, selected: false } : n)));
      setArrowHintOpen(false);
      if (!connectMode && typeof window !== 'undefined' && window.innerWidth < DESKTOP_BREAKPOINT) {
        setBriefOpen(false);
        setMoreMenuOpen(false);
      }
    },
    [connectMode]
  );

  const clearSelection = useCallback(() => {
    setNodes((prev) => (prev.some((n) => n.selected) ? prev.map((n) => ({ ...n, selected: false })) : prev));
    setEdges((prev) => (prev.some((e) => e.selected) ? prev.map((e) => ({ ...e, selected: false })) : prev));
    setMoreMenuOpen(false);
  }, []);

  const handleToggleBrief = useCallback(() => {
    setArrowHintOpen(false);
    setBriefOpen((prev) => {
      const next = !prev;
      if (next) {
        const currentW =
          typeof window !== 'undefined' ? window.innerWidth : viewportWidth;
        if (currentW < DESKTOP_BREAKPOINT) {
          clearSelection();
          setAddPanelState(null);
          setResultsOpen(false);
          setMoreMenuOpen(false);
        }
        if (!canOpenBriefAndAssistantTogether(currentW) && typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('algomania:assistant-close'));
        }
      }
      return next;
    });
  }, [clearSelection, viewportWidth]);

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

  // Keyboard shortcuts (`N` opens What comes next?, Ctrl+Z, Ctrl+D, Del, F, Esc)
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
      } else if (!mod && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setResultsOpen(false);
        setMoreMenuOpen(false);
        setAddPanelState({ mode: 'free' });
      } else if (e.key === 'Escape') {
        setConnectSourceId(null);
        setConnectMode(false);
        setShowShortcuts(false);
        setConfirmAction(null);
        setMoreMenuOpen(false);
        setArrowHintOpen(false);
        setResultsOpen(false);
        setAddPanelState(null);
        if (typeof window !== 'undefined' && window.innerWidth < DESKTOP_BREAKPOINT) {
          setBriefOpen(false);
          clearSelection();
        }
      } else if (!mod && e.key.toLowerCase() === 'f') {
        if (fitViewFnRef.current) fitViewFnRef.current();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleUndo,
    handleRedo,
    handleDuplicateSelected,
    handleDeleteSelected,
    selectedNodeIds.length,
    selectedEdgeIds.length,
    clearSelection,
  ]);

  // Bidirectional mutual exclusion with global AlgoMania Assistant (reused from _app.js)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onAssistantState = (e) => {
      const nextOpen = Boolean(e?.detail?.isOpen);
      setAssistantOpen(nextOpen);
      if (nextOpen) {
        setAddPanelState(null);
        setResultsOpen(false);
        setPickerOpen(false);
        setMoreMenuOpen(false);
        setArrowHintOpen(false);
        if (!canOpenBriefAndAssistantTogether(window.innerWidth)) {
          setBriefOpen(false);
          clearSelection();
        }
      }
    };
    window.addEventListener('algomania:assistant-state', onAssistantState);
    return () => window.removeEventListener('algomania:assistant-state', onAssistantState);
  }, [clearSelection]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (addPanelState || resultsOpen || pickerOpen) {
      setArrowHintOpen(false);
      if (window.innerWidth < DESKTOP_BREAKPOINT) {
        setBriefOpen(false);
      }
      window.dispatchEvent(new CustomEvent('algomania:assistant-close'));
    }
  }, [addPanelState, resultsOpen, pickerOpen]);

  const solvedCount = useMemo(
    () => allProblems.filter((p) => Boolean(solvedMap[p.id])).length,
    [allProblems, solvedMap]
  );

  const entityEditorOpen = Boolean(
    (selectedNode || (selectedEdge && problem.track === 'lld')) &&
      !connectMode &&
      !addPanelState &&
      !resultsOpen &&
      !assistantOpen &&
      !pickerOpen
  );

  const mobileSheetOpen = Boolean(
    briefOpen ||
      entityEditorOpen ||
      addPanelState ||
      resultsOpen ||
      pickerOpen ||
      assistantOpen
  );

  const bottomBarBounds = useMemo(
    () =>
      getDesktopBottomBarBounds({
        viewportWidth,
        briefOpen,
        entityEditorOpen,
        addPanelOpen: Boolean(addPanelState),
        resultsOpen,
        assistantOpen,
      }),
    [viewportWidth, briefOpen, entityEditorOpen, addPanelState, resultsOpen, assistantOpen]
  );

  const fitViewPadding = useMemo(
    () =>
      getCanvasFitViewPadding({
        viewportWidth,
        briefOpen,
        entityEditorOpen,
        addPanelOpen: Boolean(addPanelState),
        resultsOpen,
        assistantOpen,
        walkthroughOpen: walkthroughSteps.length > 0,
      }),
    [
      viewportWidth,
      briefOpen,
      entityEditorOpen,
      addPanelState,
      resultsOpen,
      assistantOpen,
      walkthroughSteps.length,
    ]
  );

  const hideMiniMap = Boolean(
    addPanelState ||
      resultsOpen ||
      assistantOpen ||
      (entityEditorOpen && viewportWidth < 1024)
  );

  return (
    <div className="w-full h-full flex-1 min-h-0 flex flex-col overflow-hidden overflow-x-clip">
      {/* Slim 56px Studio Header Bar (respects safe-area cutouts) */}
      <header className="min-h-14 h-[calc(3.5rem+env(safe-area-inset-top,0px))] pt-[env(safe-area-inset-top,0px)] shrink-0 w-full border-b border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] px-2 sm:px-4 pl-[max(0.5rem,env(safe-area-inset-left,0px))] pr-[max(0.5rem,env(safe-area-inset-right,0px))] flex items-center justify-between gap-1.5 sm:gap-2 z-30">
        {/* Left: Back + Problem Picker */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 overflow-hidden">
          <Link
            href="/algorithms"
            aria-label="Back to catalog"
            title="Back to AlgoMania Catalog"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-sm font-bold text-[#24231F] dark:text-[#FFFDF8] hover:border-[#EF592A] transition-colors shrink-0"
          >
            ←
          </Link>

          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            data-testid="problem-picker-btn"
            className="min-h-[44px] inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] hover:border-[#EF592A] transition-colors text-left min-w-0 flex-1 sm:flex-initial max-w-full"
          >
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase bg-[#F6DDD0] dark:bg-[#EF592A]/20 text-[#EF592A] shrink-0">
              {problem.track.toUpperCase()}
            </span>
            <h1 className="text-xs sm:text-sm font-bold text-[#24231F] dark:text-[#FFFDF8] truncate min-w-0 flex-1 sm:flex-initial sm:max-w-[200px] md:max-w-[260px]">
              {problem.title}
            </h1>
            <span className="hidden sm:inline text-[11px] font-mono text-[#69665F] dark:text-[#A09D95] shrink-0">
              ({solvedCount}/{allProblems.length}) ▾
            </span>
          </button>
        </div>

        {/* Right: Check Answer, Hint, Show Solution, Assistant, More Menu */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCheckAnswer}
            data-testid="check-answer-btn"
            className="min-h-[44px] px-2.5 sm:px-4 rounded-xl bg-[#EF592A] text-[#FFFDF8] text-[11px] sm:text-xs font-bold shadow-xs hover:bg-[#d64b20] transition-colors whitespace-nowrap"
          >
            Check Answer
          </button>

          <button
            type="button"
            onClick={handleRevealNextHint}
            disabled={revealedHintsCount >= (problem.hints?.length || 0)}
            className="hidden sm:inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs font-semibold text-[#28533D] dark:text-[#84E1B0] disabled:opacity-45 hover:border-[#28533D] transition-colors whitespace-nowrap"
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
            data-testid="show-solution-btn"
            className="hidden md:inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] hover:border-[#EF592A] transition-colors whitespace-nowrap"
          >
            Show Solution
          </button>

          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('algomania:assistant-toggle'));
              }
            }}
            aria-expanded={assistantOpen}
            aria-label={assistantOpen ? 'Close AlgoMania Assistant' : 'Open AlgoMania Assistant'}
            title="AlgoMania Assistant"
            data-testid="top-bar-assistant-btn"
            className={`min-w-[44px] min-h-[44px] px-2.5 md:px-3 inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              assistantOpen
                ? 'border-[#28533D] bg-[#28533D] text-[#FFFDF8]'
                : 'border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-[#24231F] dark:text-[#FFFDF8] hover:border-[#28533D]'
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-4 h-4 shrink-0"
              aria-hidden="true"
            >
              <path d="M12 8V4H8" />
              <rect width="16" height="12" x="4" y="8" rx="2" />
              <path d="M2 14h2" />
              <path d="M20 14h2" />
              <path d="M15 13v2" />
              <path d="M9 13v2" />
            </svg>
            <span className="hidden md:inline">Assistant</span>
          </button>

          {/* More Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMoreMenuOpen((v) => !v)}
              aria-expanded={moreMenuOpen}
              aria-label="More options"
              data-testid="more-menu-btn"
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-sm font-bold text-[#24231F] dark:text-[#FFFDF8] hover:border-[#EF592A] transition-colors"
            >
              ⋯
            </button>

            {moreMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-60 rounded-2xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] shadow-2xl p-2 space-y-1 z-50 text-xs"
              >
                <button
                  type="button"
                  onClick={() => {
                    handleRevealNextHint();
                    setMoreMenuOpen(false);
                  }}
                  disabled={revealedHintsCount >= (problem.hints?.length || 0)}
                  className="sm:hidden w-full min-h-[44px] px-3 rounded-xl text-left font-semibold text-[#28533D] dark:text-[#84E1B0] hover:bg-[#FAF8F3] dark:hover:bg-[#1D1C19] disabled:opacity-45"
                >
                  Hint ({revealedHintsCount}/{problem.hints?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    if (nodes.length > 0) setConfirmAction('solution');
                    else applyReferenceSolution();
                  }}
                  className="md:hidden w-full min-h-[44px] px-3 rounded-xl text-left font-semibold text-[#24231F] dark:text-[#FFFDF8] hover:bg-[#FAF8F3] dark:hover:bg-[#1D1C19]"
                >
                  Show Solution
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setConnectMode((v) => !v);
                    setConnectSourceId(null);
                    setMoreMenuOpen(false);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl text-left font-semibold text-[#24231F] dark:text-[#FFFDF8] hover:bg-[#FAF8F3] dark:hover:bg-[#1D1C19] flex items-center justify-between"
                >
                  <span>Tap-to-Connect Mode</span>
                  <span className="font-mono text-[10px] text-[#EF592A]">
                    {connectMode ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleDuplicateSelected();
                    setMoreMenuOpen(false);
                  }}
                  disabled={selectedNodeIds.length === 0}
                  className="w-full min-h-[44px] px-3 rounded-xl text-left font-semibold text-[#24231F] dark:text-[#FFFDF8] hover:bg-[#FAF8F3] dark:hover:bg-[#1D1C19] disabled:opacity-40"
                >
                  Duplicate Selected (Ctrl+D)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleDeleteSelected();
                    setMoreMenuOpen(false);
                  }}
                  disabled={selectedNodeIds.length === 0 && selectedEdgeIds.length === 0}
                  className="w-full min-h-[44px] px-3 rounded-xl text-left font-semibold text-red-600 dark:text-red-400 hover:bg-[#FAF8F3] dark:hover:bg-[#1D1C19] disabled:opacity-40"
                >
                  Delete Selected (Del)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (fitViewFnRef.current) fitViewFnRef.current();
                    setMoreMenuOpen(false);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl text-left font-semibold text-[#24231F] dark:text-[#FFFDF8] hover:bg-[#FAF8F3] dark:hover:bg-[#1D1C19]"
                >
                  Fit Flow to Screen (F)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    toggleDarkMode();
                    setMoreMenuOpen(false);
                  }}
                  data-testid="lab-theme-toggle-btn"
                  className="w-full min-h-[44px] px-3 rounded-xl text-left font-semibold text-[#24231F] dark:text-[#FFFDF8] hover:bg-[#FAF8F3] dark:hover:bg-[#1D1C19]"
                >
                  Switch to {isDark ? 'Light' : 'Dark'} Theme
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowShortcuts((v) => !v);
                    setMoreMenuOpen(false);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl text-left font-semibold text-[#24231F] dark:text-[#FFFDF8] hover:bg-[#FAF8F3] dark:hover:bg-[#1D1C19]"
                >
                  Keyboard Shortcuts (?)
                </button>

                <Link
                  href="/system-design-notes"
                  className="w-full min-h-[44px] px-3 rounded-xl font-semibold text-[#28533D] dark:text-[#84E1B0] hover:bg-[#FAF8F3] dark:hover:bg-[#1D1C19] flex items-center justify-between"
                >
                  <span>System Design Notes</span>
                  <span>→</span>
                </Link>

                <div className="border-t border-[#DED9CE] dark:border-[#383630] my-1 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmAction('clear');
                      setMoreMenuOpen(false);
                    }}
                    disabled={nodes.length === 0 && edges.length === 0}
                    className="w-full min-h-[44px] px-3 rounded-xl text-left font-semibold text-[#69665F] dark:text-[#A09D95] hover:text-red-600 disabled:opacity-40"
                  >
                    Clear Canvas
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmAction('reset');
                      setMoreMenuOpen(false);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl text-left font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
                  >
                    Reset Saved Progress
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Confirmation or Restore Student Design Banner */}
      {(confirmAction || studentBackup) && (
        <div className="shrink-0 w-full px-3 sm:px-5 py-2 border-b border-[#EF592A]/35 bg-[#F6DDD0]/60 dark:bg-[#EF592A]/15 flex flex-wrap items-center justify-between gap-2 text-xs z-20">
          {confirmAction ? (
            <>
              <span className="font-semibold text-[#24231F] dark:text-[#FFFDF8]">
                {confirmAction === 'clear'
                  ? 'Clear all nodes and connections on this canvas?'
                  : confirmAction === 'solution'
                    ? 'Replace your current diagram with the reference solution? (You can restore yours anytime.)'
                    : 'Reset all saved System Design Lab diagrams and solved history?'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="min-h-[44px] px-3 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={
                    confirmAction === 'clear'
                      ? handleConfirmClearCanvas
                      : confirmAction === 'solution'
                        ? applyReferenceSolution
                        : handleConfirmResetProgress
                  }
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#EF592A] text-white font-bold"
                >
                  Confirm
                </button>
              </div>
            </>
          ) : (
            <>
              <span
                data-testid="reference-solution-banner-text"
                className="min-w-0 font-semibold text-[#24231F] dark:text-[#FFFDF8] break-words"
              >
                {formatReferenceSolutionBannerText(saveStamp)}
              </span>
              <button
                type="button"
                onClick={handleRestoreStudentDesign}
                className="shrink-0 min-h-[44px] px-3.5 rounded-xl bg-[#28533D] text-white font-bold hover:bg-[#1f4230] transition-colors"
              >
                Restore my design
              </button>
            </>
          )}
        </div>
      )}

      {showShortcuts && (
        <div className="shrink-0 w-full px-4 py-2 border-b border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#69665F] dark:text-[#A09D95] z-20">
          <span>N Add Node • Ctrl+Z Undo • Ctrl+Y Redo • Ctrl+D Duplicate • Del Remove • F Fit • Esc Close</span>
          <button
            type="button"
            onClick={() => setShowShortcuts(false)}
            className="min-h-[44px] px-2 font-bold text-[#EF592A]"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* FULL-SCREEN CANVAS AREA (min-h-0 guarantees 0 page overflow!) */}
      <div className="flex-1 min-h-0 relative w-full bg-[#FAF8F3] dark:bg-[#1A1916] overflow-hidden">
        {/* Dynamic React Flow Studio Canvas */}
        <SystemDesignCanvas
          nodes={nodes}
          edges={edges}
          onNodesChange={handleNodesChange}
          onEdgesChange={handleEdgesChange}
          onConnectEdge={handleConnect}
          onDropPaletteNode={addNodeToCanvas}
          onDropConnectionOnEmpty={(sourceNodeId, dropPos) => {
            setResultsOpen(false);
            setAddPanelState({ mode: 'dropConnect', sourceNodeId, dropPos });
          }}
          onQuickAddAfterNode={(sourceNodeId) => {
            setResultsOpen(false);
            setAddPanelState({ mode: 'afterNode', sourceNodeId });
          }}
          onInsertOnEdge={(edgeId) => {
            setResultsOpen(false);
            setAddPanelState({ mode: 'insertEdge', edgeId });
          }}
          onDeleteEdge={handleDeleteEdgeById}
          connectMode={connectMode}
          connectSourceId={connectSourceId}
          onNodeTapInConnectMode={handleNodeTapInConnectMode}
          onNodeClickSelect={selectOnlyNode}
          onEdgeClickSelect={selectOnlyEdge}
          onPaneClickClear={clearSelection}
          registerFitView={(fn) => {
            fitViewFnRef.current = fn;
          }}
          fitViewTrigger={fitViewTrigger}
          isDark={isDark}
          nodeValidationMap={nodeValidationMap}
          validationPassed={validationResult ? validationResult.passed : null}
          activeWalkthroughNodeId={activeWalkthroughStep?.nodeId || null}
          activeWalkthroughEdgeIds={
            activeWalkthroughStep?.edgeId ? [activeWalkthroughStep.edgeId] : []
          }
          highlightedEdgeIds={validationResult?.highlightedEdgeIds || []}
          isBriefOpen={briefOpen}
          hideZoomControls={mobileSheetOpen}
          hideMiniMap={hideMiniMap}
          walkthroughActive={walkthroughSteps.length > 0}
          fitViewPadding={fitViewPadding}
        />

        {/* TOP-LEFT OVERLAY: Collapsible Problem Brief (desktop side panel, mobile bottom sheet) */}
        <div
          className={`pointer-events-none absolute top-3 left-3 ${
            briefOpen
              ? 'bottom-3 right-3 md:right-auto z-50 md:z-30'
              : `z-30 ${mobileSheetOpen ? 'hidden md:flex' : 'flex'}`
          } flex-col items-start`}
        >
          <ProblemBriefCard
            problem={problem}
            isOpen={briefOpen}
            onToggle={handleToggleBrief}
          />
        </div>

        {/* TOP-CENTER TOAST: Auto-dismisses after 3s, screen-reader live, never blocks pointer clicks */}
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          style={{ '--sd-toast-left': briefOpen ? '374px' : '112px' }}
          className="pointer-events-none select-none absolute top-[64px] sm:top-3 left-3 right-3 md:left-[var(--sd-toast-left)] md:right-[148px] z-20 flex justify-center"
        >
          {statusNotice ? (
            <span
              data-testid="canvas-status-toast"
              className="max-w-full truncate px-3 py-1.5 rounded-full text-[11px] font-mono bg-[#FFFDF8]/95 dark:bg-[#24231F]/95 border border-[#DED9CE] dark:border-[#383630] text-[#24231F] dark:text-[#FFFDF8] shadow-sm"
            >
              {statusNotice}
            </span>
          ) : null}
        </div>

        {/* TOP-RIGHT OVERLAY: Canvas Arrow Guidance 'i' Popover + '+' Add Node Button */}
        <div
          className={`absolute top-3 right-3 z-30 ${
            addPanelState || resultsOpen || assistantOpen
              ? 'hidden'
              : mobileSheetOpen
              ? 'hidden md:flex'
              : 'flex'
          } items-center gap-2`}
        >
          <div ref={arrowHintRef} className="relative">
            <button
              type="button"
              onClick={() => setArrowHintOpen((v) => !v)}
              aria-expanded={arrowHintOpen}
              aria-controls="canvas-arrow-hint-popover"
              aria-label="Arrow direction help"
              title="Arrow direction help"
              data-testid="arrow-hint-btn"
              className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border text-sm font-bold shadow-sm transition-colors ${
                arrowHintOpen
                  ? 'border-[#28533D] bg-[#28533D] text-[#FFFDF8]'
                  : 'border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8]/95 dark:bg-[#24231F]/95 text-[#24231F] dark:text-[#FFFDF8] hover:border-[#EF592A]'
              }`}
            >
              <span aria-hidden="true" className="text-base leading-none">
                ⓘ
              </span>
            </button>

            {arrowHintOpen && (
              <div
                id="canvas-arrow-hint-popover"
                role="dialog"
                aria-label="Arrow direction help"
                data-testid="arrow-hint-popover"
                className="absolute top-full right-0 mt-2 md:top-0 md:mt-0 md:right-full md:mr-2 w-[min(264px,calc(100vw-24px))] rounded-2xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] p-3 shadow-xl text-xs text-[#24231F] dark:text-[#EAE7DF] z-40"
              >
                <div className="font-mono font-bold uppercase text-[10px] tracking-wider text-[#EF592A] mb-1">
                  Connection Direction
                </div>
                <p className="leading-relaxed text-[#69665F] dark:text-[#A09D95]">
                  {problem.track === 'lld'
                    ? 'Arrows show dependency direction (Class → dependency / interface).'
                    : 'Arrows show request or data flow direction (Caller → Target).'}
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setArrowHintOpen(false);
              setResultsOpen(false);
              setMoreMenuOpen(false);
              setAddPanelState({ mode: 'free' });
            }}
            data-testid="floating-add-btn"
            aria-label="Add node (N)"
            title="Add node (N)"
            className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-[#EF592A] text-[#FFFDF8] text-sm font-bold shadow-md hover:bg-[#d64b20] transition-colors inline-flex items-center justify-center gap-1.5"
          >
            <span className="text-lg leading-none">+</span>
            <span className="hidden sm:inline text-xs">Add</span>
          </button>
        </div>

        {/* Empty Canvas Guidance */}
        {nodes.length === 0 && (
          <div
            style={{ '--sd-empty-left': briefOpen ? '362px' : '0px' }}
            className="pointer-events-none absolute inset-0 md:pl-[var(--sd-empty-left)] z-10 flex items-center justify-center p-6"
          >
            <div className="max-w-xs text-center rounded-2xl bg-[#FFFDF8]/92 dark:bg-[#24231F]/92 border border-[#DED9CE] dark:border-[#383630] p-4 shadow-sm space-y-2">
              <div className="text-xs font-mono font-bold uppercase tracking-wider text-[#EF592A]">
                Clean Studio Canvas
              </div>
              <p className="text-xs text-[#69665F] dark:text-[#A09D95] leading-relaxed">
                Click <strong className="text-[#24231F] dark:text-[#FFFDF8]">+</strong> (or press{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE] dark:border-[#383630] font-mono text-[10px]">
                  N
                </kbd>
                ) to add components, drag handle-to-handle to connect, or test{' '}
                <strong className="text-[#24231F] dark:text-[#FFFDF8]">Show Solution</strong>. Arrows show request or data flow direction.
              </p>
            </div>
          </div>
        )}

        {/* Selected Node / Edge Inspector: mobile bottom sheet (< 768px) or non-overlapping desktop card */}
        {entityEditorOpen && (
          <div
            role="dialog"
            aria-modal="false"
            aria-label={selectedNode ? (selectedNode.data?.lld ? 'OOP Entity' : 'Node Inspector') : 'OOP Relation'}
            className={`fixed inset-0 z-50 flex flex-col justify-end bg-[#1A1916]/55 backdrop-blur-xs md:inset-auto md:block md:bg-transparent md:backdrop-blur-none ${
              walkthroughSteps.length > 0 ? 'md:bottom-[180px]' : 'md:bottom-[76px]'
            } lg:bottom-4 md:right-3 md:z-30`}
          >
            <button
              type="button"
              aria-label="Close inspector"
              onClick={clearSelection}
              className="flex-1 w-full md:hidden cursor-default"
            />

            <div
              data-testid="entity-editor-panel"
              className="w-full max-h-[78dvh] md:max-h-[min(360px,calc(100dvh-260px))] rounded-t-3xl md:rounded-2xl md:w-[276px] lg:w-[288px] border-t md:border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] md:bg-[#FFFDF8]/96 md:dark:bg-[#24231F]/96 shadow-2xl md:shadow-xl flex flex-col min-h-0 overflow-hidden text-xs"
            >
              <div className="px-3.5 py-2 border-b border-[#DED9CE] dark:border-[#383630] flex items-center justify-between gap-2 shrink-0 bg-[#FAF8F3] dark:bg-[#1D1C19]">
                <span className={`font-mono font-bold uppercase text-[10px] tracking-wider ${
                  selectedNode ? 'text-[#EF592A]' : 'text-[#28533D] dark:text-[#84E1B0]'
                }`}>
                  {selectedNode ? (selectedNode.data?.lld ? 'OOP Entity' : 'Node Inspector') : 'OOP Relation'}
                </span>
                <button
                  type="button"
                  onClick={clearSelection}
                  aria-label="Close inspector"
                  data-testid="close-entity-editor-btn"
                  className="min-w-[44px] min-h-[44px] -my-1 -mr-1.5 inline-flex items-center justify-center rounded-xl text-[#69665F] hover:text-[#24231F] dark:hover:text-[#FFFDF8]"
                >
                  ✕
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] md:pb-3.5 space-y-2.5">
                {selectedNode ? (
                  selectedNode.data?.lld ? (
                    <>
                      <input
                        type="text"
                        value={selectedNode.data.lld.name || ''}
                        onChange={(e) => updateSelectedLldField('name', e.target.value)}
                        aria-label="Entity name"
                        className="w-full min-h-[44px] px-2.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] font-bold"
                      />
                      <div className="grid grid-cols-3 gap-1.5">
                        {['class', 'interface', 'enum'].map((k) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => updateSelectedLldField('kind', k)}
                            className={`min-h-[44px] rounded-lg text-[10px] font-mono font-bold uppercase border ${
                              selectedNode.data.lld.kind === k
                                ? 'bg-[#EF592A] text-white border-[#EF592A]'
                                : 'bg-[#FAF8F3] dark:bg-[#1D1C19] text-[#69665F] border-[#DED9CE] dark:border-[#383630]'
                            }`}
                          >
                            {k}
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={2}
                        value={(selectedNode.data.lld.methods || []).join('\n')}
                        onChange={(e) =>
                          updateSelectedLldField(
                            'methods',
                            e.target.value.split('\n').filter((line) => line.trim().length > 0)
                          )
                        }
                        placeholder="Methods (one per line)"
                        aria-label="Entity methods"
                        className="w-full min-h-[56px] px-2.5 py-2 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] font-mono text-[11px]"
                      />
                    </>
                  ) : (
                    <>
                      <input
                        type="text"
                        value={selectedNode.data?.label || ''}
                        onChange={(e) => updateSelectedNodeField('label', e.target.value)}
                        aria-label="Node label"
                        className="w-full min-h-[44px] px-2.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] font-bold"
                      />
                      <input
                        type="text"
                        value={selectedNode.data?.note || ''}
                        onChange={(e) => updateSelectedNodeField('note', e.target.value)}
                        placeholder="Optional note (TTL, shard key...)"
                        aria-label="Node note"
                        className="w-full min-h-[44px] px-2.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19]"
                      />
                    </>
                  )
                ) : (
                  <div className="grid grid-cols-2 gap-1.5">
                    {LLD_EDGE_RELATIONS.map((rel) => {
                      const active = (selectedEdge.data?.relation || 'has') === rel.id;
                      return (
                        <button
                          key={rel.id}
                          type="button"
                          onClick={() => updateSelectedEdgeRelation(rel.id)}
                          className={`min-h-[44px] rounded-lg font-mono font-bold border ${
                            active
                              ? 'bg-[#28533D] text-white border-[#28533D]'
                              : 'bg-[#FAF8F3] dark:bg-[#1D1C19] text-[#69665F] border-[#DED9CE] dark:border-[#383630]'
                          }`}
                        >
                          {rel.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* BOTTOM-CENTER FLOATING BAR: Connect Status + Walkthrough Playback + Utility Pill */}
        <div
          style={{
            '--sd-bar-left': `${bottomBarBounds.leftPx}px`,
            '--sd-bar-right': `${bottomBarBounds.rightPx}px`,
          }}
          className={`pointer-events-none absolute bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))] left-3 right-3 sm:right-20 md:left-[var(--sd-bar-left)] md:right-[var(--sd-bar-right)] z-20 ${
            mobileSheetOpen ? 'hidden md:flex' : 'flex'
          } flex-col items-center gap-2`}
        >
          {connectMode && (
            <span className="pointer-events-auto px-3 py-1 rounded-full text-xs font-bold bg-[#EF592A] text-[#FFFDF8] shadow-sm text-center max-w-full">
              {connectSourceId ? 'Now tap a target node →' : 'Connect Mode: Tap source node'}
            </span>
          )}
          {/* Guided Walkthrough Bar (Play, Pause, Next, Back + Large Phone-Readable Caption) */}
          {walkthroughSteps.length > 0 && (
            <div className="pointer-events-auto max-w-xl w-full sm:w-auto rounded-2xl border border-[#28533D]/35 dark:border-[#84E1B0]/35 bg-[#FFFDF8]/96 dark:bg-[#24231F]/96 shadow-xl p-2.5 sm:px-3.5 space-y-2">
              {activeWalkthroughStep && (
                <div className="text-xs sm:text-sm leading-snug text-[#24231F] dark:text-[#FFFDF8]">
                  <span className="font-mono font-bold text-[#28533D] dark:text-[#84E1B0] mr-1.5">
                    Step {activeWalkthroughStep.stepNumber}/{walkthroughSteps.length}:
                  </span>
                  <strong>{activeWalkthroughStep.title}</strong>
                  <span className="text-[#69665F] dark:text-[#A09D95]">
                    {' '}
                    — {activeWalkthroughStep.caption}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setWalkthroughPlaying(false);
                    setWalkthroughStepIdx((prev) =>
                      prev <= 0 ? walkthroughSteps.length - 1 : prev - 1
                    );
                  }}
                  className="min-h-[44px] px-3 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs font-bold"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!walkthroughPlaying && walkthroughStepIdx < 0) {
                      setWalkthroughStepIdx(0);
                    }
                    setWalkthroughPlaying((p) => !p);
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-[#28533D] text-[#FFFDF8] text-xs font-bold hover:bg-[#1f4230]"
                >
                  {walkthroughPlaying ? 'Pause' : 'Play Walkthrough'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWalkthroughPlaying(false);
                    setWalkthroughStepIdx((prev) => {
                      if (prev >= walkthroughSteps.length - 1) {
                        setFitViewTrigger((c) => c + 1);
                        return -1;
                      }
                      return prev + 1;
                    });
                  }}
                  className="min-h-[44px] px-3 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] text-xs font-bold"
                >
                  Next →
                </button>
              </div>
            </div>
          )}

          {/* Compact Canvas Utility Pill (Undo, Redo, Connect, Results) */}
          <div className="pointer-events-auto max-w-full inline-flex flex-wrap items-center justify-center gap-1 p-1 rounded-2xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8]/95 dark:bg-[#24231F]/95 shadow-md">
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.past.length === 0}
              aria-label="Undo"
              title="Undo (Ctrl+Z)"
              className="min-h-[44px] px-2.5 sm:px-3 rounded-xl text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] disabled:opacity-35 hover:bg-[#FAF8F3] dark:hover:bg-[#1D1C19] transition-colors"
            >
              Undo
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={history.future.length === 0}
              aria-label="Redo"
              title="Redo (Ctrl+Y)"
              className="min-h-[44px] px-2.5 sm:px-3 rounded-xl text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] disabled:opacity-35 hover:bg-[#FAF8F3] dark:hover:bg-[#1D1C19] transition-colors"
            >
              Redo
            </button>
            <button
              type="button"
              onClick={() => {
                setConnectMode((v) => !v);
                setConnectSourceId(null);
              }}
              aria-pressed={connectMode}
              className={`min-h-[44px] px-2.5 sm:px-3 rounded-xl text-xs font-bold transition-colors ${connectMode
                  ? 'bg-[#28533D] text-[#FFFDF8]'
                  : 'text-[#24231F] dark:text-[#FFFDF8] hover:bg-[#FAF8F3] dark:hover:bg-[#1D1C19]'
                }`}
            >
              {connectMode ? 'Done' : 'Connect'}
            </button>
            {validationResult && !resultsOpen && (
              <button
                type="button"
                onClick={() => setResultsOpen(true)}
                className={`min-h-[44px] px-2.5 sm:px-3 rounded-xl text-xs font-bold ${validationResult.passed
                    ? 'bg-[#E4E9DD] text-[#28533D] dark:bg-[#28382F] dark:text-[#84E1B0]'
                    : 'bg-[#F6DDD0] text-[#EF592A] dark:bg-[#EF592A]/20'
                  }`}
              >
                {validationResult.passed ? 'Passed' : 'Results'}
              </button>
            )}
          </div>
        </div>

        {/* Slide-Over / Bottom-Sheet: What Comes Next? Node Picker */}
        <MobileBottomSheet
          isOpen={Boolean(addPanelState)}
          onClose={() => setAddPanelState(null)}
          onSelectNode={handleSelectNodeFromPanel}
          allowedNodeIds={problem.allowedNodes || null}
          isLld={problem.track === 'lld'}
          suggestedEntities={problem.suggestedEntities || []}
          contextTitle={
            addPanelState?.mode === 'insertEdge'
              ? 'Insert node here'
              : 'What comes next?'
          }
        />

        {/* Dismissible Results Drawer */}
        <ResultsDrawer
          isOpen={resultsOpen}
          onClose={() => setResultsOpen(false)}
          validationResult={validationResult}
          revealedHintsCount={revealedHintsCount}
          problemHints={problem.hints || []}
          onStartWalkthrough={() => {
            if (walkthroughSteps.length > 0) {
              setWalkthroughStepIdx(0);
              setWalkthroughPlaying(true);
            }
          }}
        />
      </div>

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
