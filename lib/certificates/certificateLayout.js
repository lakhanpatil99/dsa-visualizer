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
    emblem: {
      x: 48,
      y: 520, // PDF Y coordinate
      size: 44
    },
    logo: {
      width: 195,
      y: 516 // PDF Y coordinate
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

  // Bottom Section Quad (Exact Left-to-Right Order: QR -> Om (CTO) -> Seal (20-25% Larger) -> Lakhansing (Founder & CEO))
  bottomRow: {
    // 1. Far Left: QR Code
    qr: {
      x: 68,
      y: 108,
      size: 64,
      scanTextY: 96,
      subTextY: 86
    },
    // 2. Middle-Left: Signatory 1: Om Dandagvhal, Chief Technology Officer (CTO)
    signatoryLeft: {
      x: 224,
      y: 124,
      width: 78,
      lineWidth: 120,
      lineY: 132,
      nameY: 118,
      titleY: 106,
      name: 'Om Dandagvhal',
      title: 'Chief Technology Officer (CTO)',
      asset: 'om_dandagvhalsignature.png'
    },
    // 3. Middle-Right: Enhanced Official Achievement Seal (20–25% larger dimensions)
    seal: {
      centerX: 492,
      centerY: 140,    // Balanced between plaque (250) and footer (44)
      outerRadius: 54, // ~23% larger than previous 44pt (diameter 108pt)
      coreRadius: 44,  // ~22% larger than previous 36pt
      laurelScale: 0.88 // Scaled proportionally with 22-25% expansion
    },
    // 4. Far Right: Signatory 2: Lakhansing Patil, Founder & CEO
    signatoryRight: {
      x: 646,
      y: 124,
      width: 96,
      lineWidth: 120,
      lineY: 132,
      nameY: 118,
      titleY: 106,
      name: 'Lakhansing Patil',
      title: 'Founder & CEO',
      asset: 'LakhansingSignature.png'
    },
    // Backward-compatible alias for existing tests and references
    signature: {
      x: 646,
      y: 124,
      width: 96,
      lineWidth: 120,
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
