import React, { useState, useEffect } from 'react';
import { getSealSrc, getSealAlt, SEAL_DISPLAY_SIZE } from '../../../lib/certificates/certificateSeals.js';

/**
 * Shared Certificate Seal image component.
 * Renders the vector SVG directly via plain <img> so the browser renders it natively at full DPI/4K,
 * and falls back cleanly to fallbackNode (the legacy medallion SVG) for webinar/unknown types or on load error.
 */
export default function CertificateSeal({
  type,
  tier = null,
  isSample = false,
  size = SEAL_DISPLAY_SIZE,
  fallbackNode = null,
}) {
  const src = getSealSrc(type, tier, isSample);
  const alt = getSealAlt(type, tier);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src || hasError) {
    return fallbackNode || null;
  }

  return (
    <div
      className="relative flex flex-col items-center justify-center shrink-0 select-none"
      style={{
        '--certificate-seal-size': `${size}px`,
        width: 'var(--certificate-seal-size)',
        height: 'var(--certificate-seal-size)',
      }}
    >
      <img
        src={src}
        alt={alt}
        width={size}
        height={size}
        draggable={false}
        decoding="async"
        onError={() => setHasError(true)}
        className="w-full h-full object-contain pointer-events-none select-none"
        style={{
          width: 'var(--certificate-seal-size)',
          height: 'var(--certificate-seal-size)',
          objectFit: 'contain',
        }}
      />
    </div>
  );
}
