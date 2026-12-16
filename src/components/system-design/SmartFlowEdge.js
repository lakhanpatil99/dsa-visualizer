import React, { useState } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  getSmoothStepPath,
} from '@xyflow/react';

/**
 * Custom edge renderer:
 * - Smooth Bezier curves for forward left->right connections
 * - Rounded orthogonal loop routing beneath/above intermediate nodes for backward feedback edges
 * - Hover or selected inline toolbar for "+ Insert node here" and "Delete edge"
 */
export default function SmartFlowEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
  label,
  labelStyle,
  labelBgStyle,
  selected,
  data,
}) {
  const [hovered, setHovered] = useState(false);

  const isBackward = targetX < sourceX - 24;
  let edgePath = '';
  let labelX = 0;
  let labelY = 0;

  if (isBackward) {
    // Route smoothly below/above node rectangles so loops never cut straight across nodes
    const routeY = Math.max(sourceY, targetY) + 96;
    const r = 14;
    const xOut = sourceX + 26;
    const xIn = targetX - 26;
    edgePath = [
      `M ${sourceX} ${sourceY}`,
      `L ${xOut - r} ${sourceY}`,
      `Q ${xOut} ${sourceY} ${xOut} ${sourceY + r}`,
      `L ${xOut} ${routeY - r}`,
      `Q ${xOut} ${routeY} ${xOut - r} ${routeY}`,
      `L ${xIn + r} ${routeY}`,
      `Q ${xIn} ${routeY} ${xIn} ${routeY - r}`,
      `L ${xIn} ${targetY + r}`,
      `Q ${xIn} ${targetY} ${xIn + r} ${targetY}`,
      `L ${targetX} ${targetY}`,
    ].join(' ');
    labelX = (sourceX + targetX) / 2;
    labelY = routeY;
  } else if (Math.abs(sourceY - targetY) < 4 && sourceX < targetX) {
    const res = getSmoothStepPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
      borderRadius: 12,
    });
    edgePath = res[0];
    labelX = res[1];
    labelY = res[2];
  } else {
    const res = getBezierPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
      curvature: 0.35,
    });
    edgePath = res[0];
    labelX = res[1];
    labelY = res[2];
  }

  const showActions = hovered || selected;

  return (
    <g
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={style}
        interactionWidth={28}
      />

      <EdgeLabelRenderer>
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            pointerEvents: 'all',
            zIndex: showActions ? 50 : 10,
          }}
          className="nodrag nopan flex items-center gap-1"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
        >
          {label && !showActions && (
            <span
              className="px-1.5 py-0.5 rounded-md border text-[10px] font-mono font-bold shadow-xs"
              style={{
                backgroundColor: labelBgStyle?.fill || '#FFFDF8',
                borderColor: labelBgStyle?.stroke || '#DED9CE',
                color: labelStyle?.fill || '#24231F',
              }}
            >
              {label}
            </span>
          )}

          {showActions && (
            <div className="flex items-center gap-1 p-0.5 rounded-full bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] shadow-md transition-opacity duration-150">
              <button
                type="button"
                data-testid={`edge-insert-${id}`}
                aria-label="Insert node here"
                title="Insert node here"
                onClick={(e) => {
                  e.stopPropagation();
                  data?.onInsertOnEdge?.(id);
                }}
                className="min-w-[44px] min-h-[44px] rounded-full inline-flex items-center justify-center text-sm font-bold bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#84E1B0] hover:bg-[#28533D] hover:text-white transition-colors"
              >
                +
              </button>
              <button
                type="button"
                data-testid={`edge-delete-${id}`}
                aria-label="Delete connection"
                title="Delete connection"
                onClick={(e) => {
                  e.stopPropagation();
                  data?.onDeleteEdge?.(id);
                }}
                className="min-w-[44px] min-h-[44px] rounded-full inline-flex items-center justify-center text-xs font-bold bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-300 hover:bg-red-600 hover:text-white transition-colors"
              >
                ✕
              </button>
            </div>
          )}
        </div>
      </EdgeLabelRenderer>
    </g>
  );
}
