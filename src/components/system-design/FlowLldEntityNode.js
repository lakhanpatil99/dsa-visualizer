import React from 'react';
import { Handle, Position } from '@xyflow/react';

function FlowLldEntityNodeInner({ id, data, selected }) {
  const lld = data?.lld || {};
  const kind = lld.kind || 'class';
  const name = lld.name || data?.label || 'Entity';
  const attributes = Array.isArray(lld.attributes) ? lld.attributes : [];
  const methods = Array.isArray(lld.methods) ? lld.methods : [];

  const isError = data?.validationState === 'error';
  const isWarning = data?.validationState === 'warning';
  const isTip = data?.validationState === 'tip';
  const isPassed = data?.validationState === 'passed';
  const isActiveStep = data?.isWalkthroughActive === true;
  const isConnectSource = data?.isConnectSource === true;
  const isConnectTargetHint =
    data?.isConnectTargetCandidate === true || data?.isConnectingTarget === true;

  let ringClass = 'border-[#DED9CE] dark:border-[#383630]';
  if (isActiveStep) {
    ringClass = 'border-[#28533D] ring-4 ring-[#28533D]/30 shadow-lg dark:border-[#84E1B0]';
  } else if (isConnectSource) {
    ringClass = 'border-[#EF592A] ring-4 ring-[#EF592A]/35 shadow-md';
  } else if (isError) {
    ringClass = 'border-red-500 ring-2 ring-red-500/35';
  } else if (isWarning) {
    ringClass = 'border-amber-500 ring-2 ring-amber-500/30';
  } else if (isPassed) {
    ringClass = 'border-[#28533D] ring-2 ring-[#28533D]/25 dark:border-[#84E1B0]';
  } else if (isTip) {
    ringClass = 'border-sky-500 ring-2 ring-sky-500/25';
  } else if (selected) {
    ringClass = 'border-[#EF592A] ring-2 ring-[#EF592A]/30 shadow-md';
  } else if (isConnectTargetHint) {
    ringClass = 'border-[#28533D]/70 dark:border-[#84E1B0]/70 ring-2 ring-[#28533D]/20';
  }

  const badgeTone =
    kind === 'interface'
      ? 'bg-[#E4E9DD] text-[#28533D] dark:bg-[#28382F] dark:text-[#84E1B0]'
      : kind === 'enum'
      ? 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300'
      : 'bg-[#F6DDD0] text-[#EF592A] dark:bg-[#EF592A]/20';

  return (
    <div
      data-node-id={id}
      className={`group relative w-[224px] rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border-2 shadow-sm transition-[border-color,box-shadow] duration-150 ${ringClass}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        aria-label={`Connect into ${name}`}
        className={`!w-3.5 !h-3.5 !rounded-full !border-2 !-left-2 transition-transform hover:scale-125 ${
          isConnectTargetHint
            ? '!bg-[#28533D] !border-[#FFFDF8] scale-110 dark:!bg-[#84E1B0]'
            : '!bg-[#FFFDF8] dark:!bg-[#1D1C19] !border-[#28533D] dark:!border-[#84E1B0]'
        }`}
      />

      {/* Header */}
      <div className="px-3 py-2 rounded-t-xl border-b border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#24231F] dark:text-[#FFFDF8] truncate">
          {name}
        </span>
        <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase shrink-0 ${badgeTone}`}>
          {kind}
        </span>
      </div>

      {/* Attributes / Enum values */}
      {attributes.length > 0 && (
        <div className="px-3 py-1.5 border-b border-[#DED9CE]/70 dark:border-[#383630]/70 space-y-0.5">
          {attributes.slice(0, 5).map((attr, idx) => (
            <div
              key={`${attr}-${idx}`}
              className="text-[11px] font-mono text-[#69665F] dark:text-[#A09D95] truncate"
            >
              {kind === 'enum' ? `• ${attr}` : `- ${attr}`}
            </div>
          ))}
        </div>
      )}

      {/* Methods */}
      {methods.length > 0 && (
        <div className="px-3 py-1.5 space-y-0.5">
          {methods.slice(0, 5).map((method, idx) => (
            <div
              key={`${method}-${idx}`}
              className="text-[11px] font-mono font-medium text-[#24231F] dark:text-[#EAE7DF] truncate"
            >
              + {method}
            </div>
          ))}
        </div>
      )}

      {attributes.length === 0 && methods.length === 0 && (
        <div className="px-3 py-2 text-[10px] italic text-[#69665F] dark:text-[#A09D95]">
          Select node to edit fields &amp; methods
        </div>
      )}

      {isConnectSource && (
        <div className="px-3 pb-2">
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#F6DDD0] text-[#EF592A]">
            Tap target class →
          </span>
        </div>
      )}

      <Handle
        type="source"
        position={Position.Right}
        aria-label={`Connect from ${name}`}
        className="!w-3.5 !h-3.5 !rounded-full !bg-[#EF592A] !border-2 !border-[#FFFDF8] dark:!border-[#24231F] !-right-2 transition-transform hover:scale-125"
      />

      {typeof data?.onQuickAddAfterNode === 'function' && (
        <button
          type="button"
          data-testid={`quick-add-${id}`}
          aria-label={`Add next entity after ${name}`}
          title="Add connected entity"
          onClick={(e) => {
            e.stopPropagation();
            data.onQuickAddAfterNode(id);
          }}
          className="nodrag nopan group/add absolute -right-[58px] top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center transition-opacity duration-150 opacity-95 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100"
        >
          <span className="w-[26px] h-[26px] rounded-full border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] text-[#69665F] dark:text-[#A09D95] group-hover/add:border-[#EF592A] group-hover/add:text-[#EF592A] shadow-xs flex items-center justify-center text-xs font-bold">
            +
          </span>
        </button>
      )}
    </div>
  );
}

const FlowLldEntityNode = React.memo(FlowLldEntityNodeInner);
export default FlowLldEntityNode;
