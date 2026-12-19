/**
 * Universal AlgoMania Certificate Canonical Layout Specification.
 * Single source of truth for coordinates, dimensions, and typography scaling.
 * Shared between:
 *  - lib/certificates/PdfCertificateGenerator.js (Official PDF Document)
 *  - src/components/certificates/CertificatePreviewModal.js (Browser Preview Modal)
 *  - scripts/generate_sample_certificates.mjs
 *  - scripts/generate_html_previews.mjs
 */

export const CERTIFICATE_LAYOUT = {
  // A4 Landscape Dimensions (points)
  canvas: {
    width: 841.89,
    height: 595.28,
    aspectRatio: 841.89 / 595.28 // 1.4142
  },

  // Borders & Framing
  margins: {
    outer: 20,
    inner: 28,
    cornerIndent: 12
  },

  // Top Header Area
  header: {
    aicte: {
      x: 48,
      y: 518, // PDF Y coordinate aligned vertically in top-left header
      size: 48,
      asset: 'All_India_Council_for_Technical_Education_logo.png'
    },
    logo: {
      width: 195,
      y: 509 // PDF Y coordinate (moved down 7pt from 516 for balanced upper border clearance)
    },
    msme: {
      height: 48,
      rightMargin: 48,
      y: 518, // PDF Y coordinate aligned vertically in top-right header
      asset: 'msme.png'
    }
  },

  // Category Ribbon Cartouche
  ribbon: {
    centerY: 462,
    height: 28,
    minWidth: 380,
    flourishLength: 42,
    fontSize: 10.5
  },

  // "PROUDLY PRESENTED TO"
  certifyNotice: {
    y: 422,
    fontSize: 8.5
  },

  // Recipient Name
  recipient: {
    y: 376,
    baseFontSize: 34,
    maxWidth: 680
  },

  // Narrative Description (Two Lines)
  narrative: {
    line1Y: 334,
    line2Y: 314,
    fontSize: 12.5,
    maxWidth: 700
  },

  // Credential Plaque Container
  plaque: {
    boxY: 250, // Bottom of box in PDF Y
    boxHeight: 34,
    boxWidth: 520,
    fontSize: 8.5
  },

  // Bottom Triad (QR Code on Left, Centered Achievement Seal, Dual Signatures on Right: Om Dandagvhal + Lakhansing Patil)
  bottomRow: {
    // 1. Far Left: QR Code (Enlarged by ~12.5% for visual clarity and scannability)
    qr: {
      x: 68,
      y: 104,
      size: 72,
      scanTextY: 92,
      subTextY: 82
    },
    // 2. Center: Enhanced Official Achievement Seal (Restored to exact canvas center at width / 2)
    seal: {
      centerX: 420.94, // Restored to exact canvas center (841.89 / 2)
      centerY: 140,    // Balanced between plaque (250) and footer (44)
      displaySize: 132, // Scaled +12% from 118px so ribboned 400x400 seal matches circle weight without overlap
      outerRadius: 54, // Legacy fallback medallion dimensions preserved (diameter 108pt)
      coreRadius: 44,
      laurelScale: 0.88
    },
    // 3. Right Side: Dual Signatures (Om Dandagvhal beside Lakhansing Patil)
    // Signatory 1: Om Dandagvhal, Chief Technology Officer (CTO) - Substantially enlarged to match Lakhansing's visual weight
    signatoryLeft: {
      x: 512,
      y: 103,          // Baseline compensated for transparent padding (visible stroke sits at lineY: 132)
      width: 136,      // Substantially enlarged so visible stroke (59pt) matches Lakhansing's visual weight
      lineWidth: 116,
      lineY: 132,
      nameY: 118,
      titleY: 106,
      name: 'Om Dandagvhal',
      title: 'Chief Technology Officer (CTO)',
      asset: 'om_dandagvhalsignature.png'
    },
    // Signatory 2: Lakhansing Patil, Founder & CEO
    signatoryRight: {
      x: 654,
      y: 124,
      width: 96,
      lineWidth: 116,
      lineY: 132,
      nameY: 118,
      titleY: 106,
      name: 'Lakhansing Patil',
      title: 'Founder & CEO',
      asset: 'LakhansingSignature.png'
    },
    // Backward-compatible alias for existing tests and references
    signature: {
      x: 654,
      y: 124,
      width: 96,
      lineWidth: 116,
      lineY: 132,
      nameY: 118,
      titleY: 106,
      name: 'Lakhansing Patil',
      title: 'Founder & CEO',
      asset: 'LakhansingSignature.png'
    }
  },

  // Bottom Verification Footnote
  footer: {
    y: 44,
    fontSize: 7.5,
    safeClearance: 16 // Points above inner bottom border (28)
  }
};
