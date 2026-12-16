import React from 'react';
import { Handle, Position } from '@xyflow/react';

function FlowArchitectureNodeInner({ id, data, selected }) {
  const isError = data?.validationState === 'error';
  const isWarning = data?.validationState === 'warning';
  const isTip = data?.validationState === 'tip';
  const isPassed = data?.validationState === 'passed';
  const isActiveStep = data?.isWalkthroughActive === true;
  const isConnectSource = data?.isConnectSource === true;
  const isConnectTargetHint =
    data?.isConnectTargetCandidate === true || data?.isConnectingTarget === true;

  let tileBorder = 'border-[#DED9CE] dark:border-[#383630]';
  if (isActiveStep) {
    tileBorder =
      'border-[#28533D] ring-4 ring-[#28533D]/35 shadow-lg dark:border-[#84E1B0] dark:ring-[#84E1B0]/35';
  } else if (isConnectSource) {
    tileBorder = 'border-[#EF592A] ring-4 ring-[#EF592A]/40 shadow-md';
  } else if (isError) {
    tileBorder = 'border-red-500 ring-2 ring-red-500/35';
  } else if (isWarning) {
    tileBorder = 'border-amber-500 ring-2 ring-amber-500/30';
  } else if (isPassed) {
    tileBorder =
      'border-[#28533D] ring-2 ring-[#28533D]/25 dark:border-[#84E1B0] dark:ring-[#84E1B0]/25';
  } else if (isTip) {
    tileBorder = 'border-sky-500 ring-2 ring-sky-500/25';
  } else if (selected) {
    tileBorder = 'border-[#EF592A] ring-2 ring-[#EF592A]/35 shadow-md';
  } else if (isConnectTargetHint) {
    tileBorder = 'border-[#28533D]/70 dark:border-[#84E1B0]/70 ring-2 ring-[#28533D]/20';
  }

  return (
    <div
      data-node-id={id}
      className="group relative w-[124px] flex flex-col items-center select-none"
    >
      {/* Compact Icon-First Tile (n8n style) */}
      <div
        className={`relative w-[78px] h-[72px] rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border-2 flex items-center justify-center shadow-sm transition-[border-color,box-shadow,transform] duration-150 ${tileBorder}`}
      >
        {/* Round Input Handle */}
        <Handle
          type="target"
          position={Position.Left}
          aria-label={`Connect into ${data?.label || 'node'}`}
          className={`!w-3.5 !h-3.5 !rounded-full !border-2 !-left-[9px] transition-transform hover:scale-125 ${
            isConnectTargetHint
              ? '!bg-[#28533D] !border-[#FFFDF8] scale-110 dark:!bg-[#84E1B0]'
              : '!bg-[#FFFDF8] dark:!bg-[#1D1C19] !border-[#28533D] dark:!border-[#84E1B0]'
          }`}
        />

        {data?.icon ? (
          <img
            src={data.icon}
            alt=""
            width="38"
            height="38"
            draggable={false}
            className="w-9 h-9 rounded-xl select-none pointer-events-none"
          />
        ) : (
          <span
            className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-mono font-bold text-white"
            style={{ backgroundColor: data?.color || '#EF592A' }}
          >
            {(data?.label || 'ND').slice(0, 2).toUpperCase()}
          </span>
        )}

        {/* Status Pill Badge (Pass / Error / Warning) */}
        {(isError || isWarning || isPassed) && (
          <span
            aria-hidden="true"
            className={`absolute -top-2 -right-2 w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shadow-xs border border-[#FFFDF8] dark:border-[#1D1C19] ${
              isError
                ? 'bg-red-500 text-white'
                : isWarning
                ? 'bg-amber-500 text-white'
                : 'bg-[#28533D] text-white dark:bg-[#84E1B0] dark:text-[#1C1B18]'
            }`}
          >
            {isError ? '!' : isWarning ? '?' : '✓'}
          </span>
        )}

        {/* Round Output Handle */}
        <Handle
          type="source"
          position={Position.Right}
          aria-label={`Connect from ${data?.label || 'node'}`}
          className="!w-3.5 !h-3.5 !rounded-full !bg-[#EF592A] !border-2 !border-[#FFFDF8] dark:!border-[#24231F] !-right-[9px] transition-transform hover:scale-125"
        />

        {/* Quick-Add '+' button cleanly outside the output handle (zero overlap with drag handle) */}
        {typeof data?.onQuickAddAfterNode === 'function' && (
          <button
            type="button"
            data-testid={`quick-add-${id}`}
            aria-label={`Add next node after ${data?.label || 'node'}`}
            title="Add connected node"
            onClick={(e) => {
              e.stopPropagation();
              data.onQuickAddAfterNode(id);
            }}
            className="nodrag nopan group/add absolute -right-[58px] top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center transition-opacity duration-150 opacity-95 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -left-[6px] top-1/2 -translate-y-1/2 w-[15px] h-[1.5px] bg-[#DED9CE] dark:bg-[#524F47]"
            />
            <span className="w-[26px] h-[26px] rounded-full border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] text-[#69665F] dark:text-[#A09D95] group-hover/add:border-[#EF592A] group-hover/add:text-[#EF592A] group-hover/add:bg-[#F6DDD0]/40 dark:group-hover/add:bg-[#EF592A]/20 shadow-xs flex items-center justify-center text-xs font-bold">
              +
            </span>
          </button>
        )}
      </div>

      {/* Node Name Centered Below Icon Tile */}
      <div className="mt-1.5 w-full text-center px-1">
        <div className="text-[11px] font-bold text-[#24231F] dark:text-[#FFFDF8] leading-tight line-clamp-2">
          {data?.label || 'Component'}
        </div>
        {data?.note ? (
          <div className="mt-0.5 px-1.5 py-0.5 rounded-md bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE]/70 dark:border-[#383630] text-[9px] font-mono text-[#69665F] dark:text-[#A09D95] truncate">
            {data.note}
          </div>
        ) : null}
        {isConnectSource && (
          <span className="mt-1 inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-[#F6DDD0] dark:bg-[#EF592A]/20 text-[#EF592A]">
            Tap target →
          </span>
        )}
      </div>
    </div>
  );
}

const FlowArchitectureNode = React.memo(FlowArchitectureNodeInner);
export default FlowArchitectureNode;
