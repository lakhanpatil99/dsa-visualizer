import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  MarkerType,
  ConnectionLineType,
  applyEdgeChanges,
  applyNodeChanges,
  useNodesInitialized,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import FlowArchitectureNode from './FlowArchitectureNode';
import FlowLldEntityNode from './FlowLldEntityNode';
import SmartFlowEdge from './SmartFlowEdge';
import { getNodeDefinition } from '../../../lib/system-design/nodePalette';
import { getLldBlockDefinition } from '../../../lib/system-design/lldPalette';
import { snapPosition } from '../../../lib/system-design/canvasHistory';
import { getDesktopZoomControlsMarginLeft } from '../../../lib/system-design/canvasLayout';

const NODE_TYPES = {
  sdArchitecture: FlowArchitectureNode,
  lldEntity: FlowLldEntityNode,
};

const EDGE_TYPES = {
  smartFlow: SmartFlowEdge,
  default: SmartFlowEdge,
};

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function CanvasInner({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  onConnectEdge,
  onDropPaletteNode,
  onDropConnectionOnEmpty,
  onQuickAddAfterNode,
  onInsertOnEdge,
  onDeleteEdge,
  connectMode,
  connectSourceId,
  onNodeTapInConnectMode,
  onNodeClickSelect,
  onEdgeClickSelect,
  onPaneClickClear,
  registerFitView,
  fitViewTrigger = 0,
  isDark,
  nodeValidationMap = {},
  validationPassed = null,
  activeWalkthroughNodeId = null,
  activeWalkthroughEdgeIds = [],
  highlightedEdgeIds = [],
  isBriefOpen = false,
  hideZoomControls = false,
  hideMiniMap = false,
  walkthroughActive = false,
  fitViewPadding = null,
}) {
  const reactFlowWrapper = useRef(null);
  const { screenToFlowPosition, fitView, getNodes } = useReactFlow();
  const nodesInitialized = useNodesInitialized();
  const [connectingFromId, setConnectingFromId] = useState(null);
  const pendingFitRef = useRef(false);

  const zoomControlsMarginLeft = getDesktopZoomControlsMarginLeft(isBriefOpen);

  const resolvedFitViewOptions = useMemo(
    () => ({
      padding: fitViewPadding || 0.2,
      maxZoom: 1.15,
    }),
    [fitViewPadding]
  );

  const runMeasuredFitView = useCallback(
    (options = {}) => {
      const reduced = prefersReducedMotion();
      fitView({
        ...resolvedFitViewOptions,
        maxZoom: 1.2,
        duration: reduced ? 0 : 220,
        ...options,
      });
    },
    [fitView, resolvedFitViewOptions]
  );

  useEffect(() => {
    if (typeof registerFitView === 'function') {
      registerFitView(() => {
        pendingFitRef.current = true;
        runMeasuredFitView();
      });
    }
  }, [registerFitView, runMeasuredFitView]);

  // Queue fitView whenever caller bumps fitViewTrigger (Show Solution, Restore, Problem Switch)
  useEffect(() => {
    if (fitViewTrigger > 0) {
      pendingFitRef.current = true;
    }
  }, [fitViewTrigger]);

  // Wait until React Flow measures newly rendered nodes before running fitView (fixes empty canvas bug)
  useEffect(() => {
    if (!pendingFitRef.current || nodes.length === 0 || !nodesInitialized) return undefined;
    const allMeasured = getNodes().every((n) => (n.measured?.width || 0) > 0);
    if (!allMeasured) return undefined;

    pendingFitRef.current = false;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        runMeasuredFitView({ maxZoom: 1.15 });
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [nodesInitialized, fitViewTrigger, nodes.length, getNodes, runMeasuredFitView]);

  // Gently follow active walkthrough step node (and fit whole flow cleanly if exited back to null)
  const prevWalkthroughIdRef = useRef(null);
  useEffect(() => {
    if (!nodesInitialized || nodes.length === 0) return;
    if (activeWalkthroughNodeId) {
      prevWalkthroughIdRef.current = activeWalkthroughNodeId;
      const isPhone = typeof window !== 'undefined' && window.innerWidth < 640;
      const reduced = prefersReducedMotion();
      fitView({
        nodes: [{ id: activeWalkthroughNodeId }],
        padding: isPhone ? 0.65 : isBriefOpen ? { top: '80px', right: '260px', bottom: '184px', left: '440px' } : 1.0,
        maxZoom: isPhone ? 1.25 : 1.12,
        minZoom: 0.45,
        duration: reduced ? 0 : 240,
      });
    } else if (prevWalkthroughIdRef.current) {
      prevWalkthroughIdRef.current = null;
      runMeasuredFitView({ maxZoom: 1.15 });
    }
  }, [activeWalkthroughNodeId, nodesInitialized, nodes.length, fitView, runMeasuredFitView, isBriefOpen]);

  const decoratedNodes = useMemo(
    () =>
      nodes.map((n) => {
        const rawValidation = nodeValidationMap[n.id] || null;
        const validationState =
          rawValidation || (validationPassed === true ? 'passed' : null);
        const isWalkthroughActive = activeWalkthroughNodeId === n.id;
        const isConnectSource = Boolean(connectMode && connectSourceId === n.id);
        const isConnectTargetCandidate = Boolean(
          connectMode && connectSourceId && connectSourceId !== n.id
        );
        const isConnectingTarget = Boolean(connectingFromId && connectingFromId !== n.id);

        return {
          ...n,
          data: {
            ...n.data,
            validationState,
            isWalkthroughActive,
            isConnectSource,
            isConnectTargetCandidate,
            isConnectingTarget,
            onQuickAddAfterNode,
          },
        };
      }),
    [
      nodes,
      nodeValidationMap,
      validationPassed,
      activeWalkthroughNodeId,
      connectMode,
      connectSourceId,
      connectingFromId,
      onQuickAddAfterNode,
    ]
  );

  const activeEdgeSet = useMemo(
    () => new Set(activeWalkthroughEdgeIds),
    [activeWalkthroughEdgeIds]
  );
  const flaggedEdgeSet = useMemo(() => new Set(highlightedEdgeIds), [highlightedEdgeIds]);

  const decoratedEdges = useMemo(
    () =>
      edges.map((edge) => {
        const isActive = activeEdgeSet.has(edge.id);
        const isFlagged = flaggedEdgeSet.has(edge.id);
        const strokeColor = isActive
          ? isDark
            ? '#84E1B0'
            : '#28533D'
          : isFlagged
          ? '#EF4444'
          : edge.selected
          ? '#EF592A'
          : validationPassed === true
          ? isDark
            ? '#4ADE80'
            : '#28533D'
          : isDark
          ? '#A09D95'
          : '#69665F';

        return {
          ...edge,
          type: 'smartFlow',
          animated: isActive || edge.animated || false,
          labelBgPadding: [6, 3],
          labelBgBorderRadius: 6,
          labelBgStyle: {
            fill: isDark ? '#24231F' : '#FFFDF8',
            fillOpacity: 0.94,
            stroke: isDark ? '#383630' : '#DED9CE',
            strokeWidth: 1,
          },
          labelStyle: {
            fill: isDark ? '#EAE7DF' : '#24231F',
            fontSize: 11,
            fontWeight: 700,
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: strokeColor,
            width: 18,
            height: 18,
          },
          style: {
            stroke: strokeColor,
            strokeWidth: isActive ? 3 : isFlagged || edge.selected ? 2.5 : 2,
            strokeDasharray:
              edge.data?.relation === 'implements' || edge.data?.relation === 'uses'
                ? '5 4'
                : undefined,
          },
          data: {
            ...(edge.data || {}),
            onInsertOnEdge,
            onDeleteEdge,
          },
        };
      }),
    [edges, activeEdgeSet, flaggedEdgeSet, isDark, validationPassed, onInsertOnEdge, onDeleteEdge]
  );

  const onDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event) => {
      event.preventDefault();
      const nodeId = event.dataTransfer.getData('application/algomania-sd-node');
      if (!nodeId) return;
      const nodeDef = getLldBlockDefinition(nodeId) || getNodeDefinition(nodeId);
      if (!nodeDef) return;

      const rawPos = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      const snapped = snapPosition({ x: rawPos.x - 62, y: rawPos.y - 36 }, 20);
      onDropPaletteNode(nodeDef, snapped);
    },
    [screenToFlowPosition, onDropPaletteNode]
  );

  const handleConnectStart = useCallback((_event, params) => {
    if (params?.nodeId) {
      setConnectingFromId(params.nodeId);
    }
  }, []);

  const handleConnectEnd = useCallback(
    (event, connectionState) => {
      setConnectingFromId(null);
      if (
        !connectionState?.isValid &&
        connectionState?.fromNode?.id &&
        connectionState?.fromHandle?.type === 'source' &&
        typeof onDropConnectionOnEmpty === 'function'
      ) {
        const pt =
          event?.changedTouches?.[0] ||
          event?.touches?.[0] ||
          event;
        if (pt && typeof pt.clientX === 'number' && typeof pt.clientY === 'number') {
          const flowPos = screenToFlowPosition({ x: pt.clientX, y: pt.clientY });
          const snapped = snapPosition({ x: flowPos.x - 42, y: flowPos.y - 36 }, 20);
          onDropConnectionOnEmpty(connectionState.fromNode.id, snapped);
        }
      }
    },
    [onDropConnectionOnEmpty, screenToFlowPosition]
  );

  const handleNodeClick = useCallback(
    (_event, node) => {
      if (connectMode && typeof onNodeTapInConnectMode === 'function') {
        onNodeTapInConnectMode(node.id);
      }
      if (typeof onNodeClickSelect === 'function') {
        onNodeClickSelect(node.id);
      }
    },
    [connectMode, onNodeTapInConnectMode, onNodeClickSelect]
  );

  const handleEdgeClick = useCallback(
    (_event, edge) => {
      if (typeof onEdgeClickSelect === 'function') {
        onEdgeClickSelect(edge.id);
      }
    },
    [onEdgeClickSelect]
  );

  const handleNodesChange = useCallback(
    (changes) => {
      const updated = applyNodeChanges(changes, nodes);
      const significant = changes.some(
        (c) => c.type === 'remove' || (c.type === 'position' && c.dragging === false)
      );
      onNodesChange(updated, significant);
    },
    [nodes, onNodesChange]
  );

  const handleEdgesChange = useCallback(
    (changes) => {
      const updated = applyEdgeChanges(changes, edges);
      const significant = changes.some((c) => c.type === 'remove');
      onEdgesChange(updated, significant);
    },
    [edges, onEdgesChange]
  );

  return (
    <div ref={reactFlowWrapper} className="w-full h-full relative">
      <ReactFlow
        nodes={decoratedNodes}
        edges={decoratedEdges}
        nodeTypes={NODE_TYPES}
        edgeTypes={EDGE_TYPES}
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        onConnect={onConnectEdge}
        onConnectStart={handleConnectStart}
        onConnectEnd={handleConnectEnd}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onNodeClick={handleNodeClick}
        onEdgeClick={handleEdgeClick}
        onPaneClick={onPaneClickClear}
        connectionRadius={36}
        connectionLineType={ConnectionLineType.Bezier}
        connectionLineStyle={{
          stroke: '#EF592A',
          strokeWidth: 2.5,
          strokeDasharray: '6 4',
        }}
        snapToGrid
        snapGrid={[20, 20]}
        panOnDrag
        zoomOnPinch
        minZoom={0.25}
        maxZoom={1.8}
        onlyRenderVisibleElements
        fitView
        fitViewOptions={resolvedFitViewOptions}
        colorMode={isDark ? 'dark' : 'light'}
        proOptions={{ hideAttribution: true }}
        defaultEdgeOptions={{
          type: 'smartFlow',
          markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
        }}
      >
        <Background
          gap={20}
          size={1.25}
          color={isDark ? '#383630' : '#DED9CE'}
        />

        {/* Zoom Controls: bottom-left when brief closed, 16px right of brief panel on desktop when open; hidden during mobile bottom sheets */}
        <Controls
          position="bottom-left"
          showInteractive={false}
          fitViewOptions={resolvedFitViewOptions}
          style={{ '--sd-zoom-left': `${zoomControlsMarginLeft}px` }}
          className={`${
            hideZoomControls ? '!hidden md:!flex' : '!flex'
          } ${
            walkthroughActive
              ? 'max-md:!top-16 max-md:!bottom-auto max-md:!mb-0'
              : '!mb-[calc(4.75rem+env(safe-area-inset-bottom,0px))]'
          } !mt-3 !mr-3 !ml-3 md:!top-auto md:!bottom-0 md:!ml-[var(--sd-zoom-left)] md:!mb-[max(1rem,env(safe-area-inset-bottom,0px))] !rounded-xl !overflow-hidden !border !border-[#DED9CE] dark:!border-[#383630] !shadow-sm transition-[margin] duration-200 motion-reduce:transition-none [&_button]:!min-w-[44px] [&_button]:!min-h-[44px] [&_button]:!bg-[#FFFDF8] dark:[&_button]:!bg-[#24231F] [&_button]:!text-[#24231F] dark:[&_button]:!text-[#FFFDF8] [&_button]:!border-[#DED9CE] dark:[&_button]:!border-[#383630]`}
        />

        {/* Desktop MiniMap sits cleanly beneath top-right floating '+' button (hidden when right drawer covers top-right) */}
        {!hideMiniMap && (
          <div className="hidden md:block">
            <MiniMap
              position="top-right"
              pannable
              zoomable
              nodeColor={(n) => n?.data?.color || '#EF592A'}
              maskColor={isDark ? 'rgba(28, 27, 24, 0.72)' : 'rgba(248, 245, 237, 0.72)'}
              className="!m-3 !mt-16 !rounded-xl !border !border-[#DED9CE] dark:!border-[#383630] !bg-[#FFFDF8] dark:!bg-[#24231F] !shadow-sm"
            />
          </div>
        )}
      </ReactFlow>
    </div>
  );
}

export default function SystemDesignCanvas(props) {
  return (
    <ReactFlowProvider>
      <CanvasInner {...props} />
    </ReactFlowProvider>
  );
}
