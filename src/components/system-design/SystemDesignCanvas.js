import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  MarkerType,
  applyEdgeChanges,
  applyNodeChanges,
  useReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import FlowArchitectureNode from './FlowArchitectureNode';
import FlowLldEntityNode from './FlowLldEntityNode';
import { getNodeDefinition } from '../../../lib/system-design/nodePalette';
import { getLldBlockDefinition } from '../../../lib/system-design/lldPalette';
import { snapPosition } from '../../../lib/system-design/canvasHistory';

const NODE_TYPES = {
  sdArchitecture: FlowArchitectureNode,
  lldEntity: FlowLldEntityNode,
};

function CanvasInner({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  onConnectEdge,
  onDropPaletteNode,
  connectMode,
  connectSourceId,
  onNodeTapInConnectMode,
  onNodeClickSelect,
  onEdgeClickSelect,
  registerFitView,
  isDark,
  nodeValidationMap = {},
  activeWalkthroughNodeId = null,
  activeWalkthroughEdgeIds = [],
  highlightedEdgeIds = [],
}) {
  const reactFlowWrapper = useRef(null);
  const { screenToFlowPosition, fitView } = useReactFlow();

  useEffect(() => {
    if (typeof registerFitView === 'function') {
      registerFitView(() => {
        fitView({ padding: 0.2, duration: 280 });
      });
    }
  }, [registerFitView, fitView]);

  const decoratedNodes = useMemo(
    () =>
      nodes.map((n) => {
        const validationState = nodeValidationMap[n.id] || null;
        const isWalkthroughActive = activeWalkthroughNodeId === n.id;
        const isConnectSource = Boolean(connectMode && connectSourceId === n.id);
        const isConnectTargetCandidate = Boolean(
          connectMode && connectSourceId && connectSourceId !== n.id
        );

        if (
          !validationState &&
          !isWalkthroughActive &&
          !isConnectSource &&
          !isConnectTargetCandidate &&
          !n.data?.validationState &&
          !n.data?.isWalkthroughActive &&
          !n.data?.isConnectSource &&
          !n.data?.isConnectTargetCandidate
        ) {
          return n;
        }

        return {
          ...n,
          data: {
            ...n.data,
            validationState,
            isWalkthroughActive,
            isConnectSource,
            isConnectTargetCandidate,
          },
        };
      }),
    [nodes, nodeValidationMap, activeWalkthroughNodeId, connectMode, connectSourceId]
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
          ? '#28533D'
          : isFlagged
          ? '#EF4444'
          : edge.selected
          ? '#EF592A'
          : isDark
          ? '#A09D95'
          : '#69665F';

        return {
          ...edge,
          type: edge.type || 'default',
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
        };
      }),
    [edges, activeEdgeSet, flaggedEdgeSet, isDark]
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
      const snapped = snapPosition({ x: rawPos.x - 94, y: rawPos.y - 28 }, 20);
      onDropPaletteNode(nodeDef, snapped);
    },
    [screenToFlowPosition, onDropPaletteNode]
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
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        onConnect={onConnectEdge}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onNodeClick={handleNodeClick}
        onEdgeClick={handleEdgeClick}
        snapToGrid
        snapGrid={[20, 20]}
        panOnDrag
        zoomOnPinch
        minZoom={0.25}
        maxZoom={1.8}
        onlyRenderVisibleElements
        fitView
        fitViewOptions={{ padding: 0.25 }}
        colorMode={isDark ? 'dark' : 'light'}
        proOptions={{ hideAttribution: true }}
        defaultEdgeOptions={{
          type: 'default',
          markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
        }}
      >
        <Background
          gap={20}
          size={1.25}
          color={isDark ? '#383630' : '#DED9CE'}
        />

        {/* Controls pinned bottom-left so AlgoManiaAssistant/BackToTop bottom-right stay clear */}
        <Controls
          position="bottom-left"
          showInteractive={false}
          className="!m-3 !mb-16 lg:!mb-3 !rounded-xl !overflow-hidden !border !border-[#DED9CE] dark:!border-[#383630] !shadow-sm [&_button]:!min-w-[44px] [&_button]:!min-h-[44px] [&_button]:!bg-[#FFFDF8] dark:[&_button]:!bg-[#24231F] [&_button]:!text-[#24231F] dark:[&_button]:!text-[#FFFDF8] [&_button]:!border-[#DED9CE] dark:[&_button]:!border-[#383630]"
        />

        {/* Desktop MiniMap placed top-right away from bottom-right corner launcher */}
        <div className="hidden md:block">
          <MiniMap
            position="top-right"
            pannable
            zoomable
            nodeColor={(n) => n?.data?.color || '#EF592A'}
            maskColor={isDark ? 'rgba(28, 27, 24, 0.72)' : 'rgba(248, 245, 237, 0.72)'}
            className="!m-3 !rounded-xl !border !border-[#DED9CE] dark:!border-[#383630] !bg-[#FFFDF8] dark:!bg-[#24231F] !shadow-sm"
          />
        </div>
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
