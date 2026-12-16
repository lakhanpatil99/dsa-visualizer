import React from 'react';
import { Handle, Position } from '@xyflow/react';

function FlowArchitectureNodeInner({ id, data, selected }) {
  const isError = data?.validationState === 'error';
  const isWarning = data?.validationState === 'warning';
  const isTip = data?.validationState === 'tip';
  const isActiveStep = data?.isWalkthroughActive === true;
  const isConnectSource = data?.isConnectSource === true;
  const isConnectTargetHint = data?.isConnectTargetCandidate === true;

  let ringClass = 'border-[#DED9CE] dark:border-[#383630]';
  if (isActiveStep) {
    ringClass =
      'border-[#28533D] ring-4 ring-[#28533D]/30 shadow-lg dark:border-[#84E1B0] dark:ring-[#84E1B0]/30';
  } else if (isConnectSource) {
    ringClass = 'border-[#EF592A] ring-4 ring-[#EF592A]/35 shadow-md';
  } else if (isError) {
    ringClass = 'border-red-500 ring-2 ring-red-500/35';
  } else if (isWarning) {
    ringClass = 'border-amber-500 ring-2 ring-amber-500/30';
  } else if (isTip) {
    ringClass = 'border-sky-500 ring-2 ring-sky-500/25';
  } else if (selected) {
    ringClass = 'border-[#EF592A] ring-2 ring-[#EF592A]/30 shadow-md';
  }

  return (
    <div
      data-node-id={id}
      className={`group relative w-[188px] rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border-2 px-3 py-2.5 shadow-sm transition-[border-color,box-shadow,transform] duration-150 ${ringClass} ${
        isConnectTargetHint ? 'cursor-crosshair hover:border-[#28533D]' : ''
      }`}
    >
      {/* Left Input Handle (with generous touch/pointer hit zone) */}
      <Handle
        type="target"
        position={Position.Left}
        aria-label={`Connect into ${data?.label || 'node'}`}
        className="!w-3.5 !h-3.5 !bg-[#FFFDF8] dark:!bg-[#1D1C19] !border-2 !border-[#28533D] dark:!border-[#84E1B0] !-left-2 transition-transform hover:scale-125"
      />

      <div className="flex items-center gap-2.5">
        {data?.icon ? (
          <img
            src={data.icon}
            alt=""
            width="36"
            height="36"
            draggable={false}
            className="w-9 h-9 rounded-xl shrink-0 select-none pointer-events-none"
          />
        ) : (
          <span
            className="w-9 h-9 rounded-xl shrink-0 flex items-center justify-center text-xs font-mono font-bold text-white"
            style={{ backgroundColor: data?.color || '#EF592A' }}
          >
            {(data?.label || 'ND').slice(0, 2).toUpperCase()}
          </span>
        )}

        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#69665F] dark:text-[#A09D95] truncate">
            {data?.category || 'node'}
          </div>
          <div className="text-xs font-bold text-[#24231F] dark:text-[#FFFDF8] truncate leading-tight">
            {data?.label || 'Component'}
          </div>
        </div>
      </div>

      {data?.note ? (
        <div className="mt-1.5 px-2 py-1 rounded-lg bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE]/70 dark:border-[#383630] text-[10px] text-[#69665F] dark:text-[#A09D95] truncate">
          {data.note}
        </div>
      ) : null}

      {isConnectSource && (
        <span className="mt-1.5 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#F6DDD0] dark:bg-[#EF592A]/20 text-[#EF592A]">
          Tap target node →
        </span>
      )}

      {/* Right Output Handle */}
      <Handle
        type="source"
        position={Position.Right}
        aria-label={`Connect from ${data?.label || 'node'}`}
        className="!w-3.5 !h-3.5 !bg-[#EF592A] !border-2 !border-[#FFFDF8] dark:!border-[#24231F] !-right-2 transition-transform hover:scale-125"
      />
    </div>
  );
}

const FlowArchitectureNode = React.memo(FlowArchitectureNodeInner);
export default FlowArchitectureNode;
