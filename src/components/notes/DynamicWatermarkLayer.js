import React from 'react';

function buildMaskedLicenseTag(viewerUid, purchaseRef) {
  const cleanRef =
    typeof purchaseRef === 'string' && purchaseRef.trim().length >= 4
      ? purchaseRef.trim().slice(-6).toUpperCase()
      : '';
  const cleanUid =
    typeof viewerUid === 'string' && viewerUid.trim().length >= 6
      ? `${viewerUid.trim().slice(0, 3)}-${viewerUid.trim().slice(-3)}`.toUpperCase()
      : '';

  if (cleanRef && cleanUid) return `LIC ${cleanRef} • ${cleanUid}`;
  if (cleanRef) return `LIC ${cleanRef}`;
  if (cleanUid) return `MEM ${cleanUid}`;
  return 'PERSONAL EDITION';
}

function getReadableDateLabel() {
  try {
    return new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '2026';
  }
}

export default function DynamicWatermarkLayer({ viewerUid, purchaseRef, pageNumber }) {
  const licenseTag = buildMaskedLicenseTag(viewerUid, purchaseRef);
  const dateLabel = getReadableDateLabel();
  const detailLine = `${licenseTag} • ${dateLabel}${pageNumber ? ` • P${pageNumber}` : ''}`;

  const tiles = Array.from({ length: 12 });

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 z-10 overflow-hidden"
    >
      <div className="absolute -inset-12 grid grid-cols-2 sm:grid-cols-3 gap-y-16 gap-x-8 sm:gap-y-24 sm:gap-x-12 place-items-center -rotate-[24deg]">
        {tiles.map((_, idx) => (
          <div
            key={idx}
            className="text-center whitespace-nowrap opacity-[0.13] text-[#24231F]"
          >
            <div className="text-[10px] sm:text-xs font-mono font-extrabold tracking-[0.18em] uppercase">
              ALGOMANIA • PREMIUM ACCESS
            </div>
            <div className="text-[9px] sm:text-[10px] font-mono font-bold tracking-[0.12em] uppercase mt-0.5">
              LICENSED READING COPY • DO NOT REDISTRIBUTE
            </div>
            <div className="text-[8px] sm:text-[9px] font-mono tracking-wider uppercase mt-0.5 opacity-90">
              {detailLine}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
