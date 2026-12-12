/**
 * Single Source of Truth for Official AlgoMania Certificate Seal Assets.
 * Framework-independent helper shared across browser previews, HTML templates, and server PDF generation.
 *
 * Asset rules:
 *  - Internship, Webinar, & Competition (Bronze / Silver / Gold) map to vector SVGs in /seals/
 *    and matching 2048x2048 high-DPI transparent PNGs in lib/certificates/seal-assets/.
 *  - Official unlocked certificates & downloads use plain files (seal-*.svg).
 *  - Locked Milestone Previews, "Preview Cert", pending/revoked/sample views use *-sample files.
 *  - Unknown/missing types or tiers return null cleanly so callers render
 *    the existing legacy medallion seal as a safe fallback.
 */

export const SEAL_URL_VERSION = '2';

export const SEAL_DISPLAY_SIZE = 132;

// PDF pre-rendered PNGs use viewBox="-24 -24 448 448" centered at (200, 200)
// so shadows are never clipped; multiplying display size by 448/400 aligns 1:1 with the 400x400 SVG.
export const SEAL_PDF_VIEWBOX_SCALE = 448 / 400;

const SEAL_DESCRIPTORS = Object.freeze({
  internship: Object.freeze({
    baseName: 'seal-internship',
    alt: 'AlgoMania Fellowship seal',
  }),
  bronze: Object.freeze({
    baseName: 'seal-bronze',
    alt: 'AlgoMania Bronze Tier seal',
  }),
  silver: Object.freeze({
    baseName: 'seal-silver',
    alt: 'AlgoMania Silver Tier seal',
  }),
  gold: Object.freeze({
    baseName: 'seal-gold',
    alt: 'AlgoMania Gold Tier seal',
  }),
  webinar: Object.freeze({
    baseName: 'seal-webinar',
    alt: 'AlgoMania Live Session seal',
  }),
});

/**
 * Resolve canonical seal key ('internship' | 'webinar' | 'bronze' | 'silver' | 'gold' | null).
 */
export function resolveSealKey(type, tier = null) {
  const normType = typeof type === 'string' ? type.trim().toLowerCase() : '';
  const normTier = typeof tier === 'string' ? tier.trim().toLowerCase().replace(/^competition_/, '') : '';

  if (normType === 'webinar') {
    return 'webinar';
  }

  if (normType === 'internship') {
    return 'internship';
  }

  if (normType === 'competition_bronze' || (normType === 'competition' && normTier === 'bronze')) {
    return 'bronze';
  }
  if (normType === 'competition_silver' || (normType === 'competition' && normTier === 'silver')) {
    return 'silver';
  }
  if (normType === 'competition_gold' || (normType === 'competition' && normTier === 'gold')) {
    return 'gold';
  }

  // Fallback when passed direct tier with competition_* variant missing or generic type
  if (normType.startsWith('competition_') && (normTier === 'bronze' || normTier === 'silver' || normTier === 'gold')) {
    return normTier;
  }

  return null;
}

/**
 * Return the versioned public SVG path for a certificate seal, or null if unsupported (webinar/unknown).
 *
 * @param {string} type
 * @param {string|null} [tier]
 * @param {boolean} [isSample]
 * @returns {string|null}
 */
export function getSealSrc(type, tier = null, isSample = false) {
  const key = resolveSealKey(type, tier);
  if (!key) return null;
  const descriptor = SEAL_DESCRIPTORS[key];
  const suffix = isSample ? '-sample' : '';
  return `/seals/${descriptor.baseName}${suffix}.svg?v=${SEAL_URL_VERSION}`;
}

/**
 * Return accessible alt text for a seal image.
 */
export function getSealAlt(type, tier = null) {
  const key = resolveSealKey(type, tier);
  if (!key) return 'AlgoMania Official Seal';
  return SEAL_DESCRIPTORS[key].alt;
}

/**
 * Return the high-DPI PNG filename in lib/certificates/seal-assets/ for server-side pdf-lib embedding,
 * or null if the certificate should render the legacy pdf-lib vector medallion.
 */
export function getPdfSealFilename(type, tier = null, isSample = false) {
  const key = resolveSealKey(type, tier);
  if (!key) return null;
  const descriptor = SEAL_DESCRIPTORS[key];
  const suffix = isSample ? '-sample' : '';
  return `${descriptor.baseName}${suffix}.png`;
}
