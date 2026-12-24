import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument, PDFName } from 'pdf-lib';
import {
  getSealSrc,
  getSealAlt,
  getPdfSealFilename,
  resolveSealKey,
  SEAL_URL_VERSION,
  SEAL_DISPLAY_SIZE,
  SEAL_PDF_VIEWBOX_SCALE,
} from '../lib/certificates/certificateSeals.js';
import { generateCertificatePdf } from '../lib/certificates/PdfCertificateGenerator.js';
import { CERTIFICATE_LAYOUT } from '../lib/certificates/certificateLayout.js';

const read = (file) => fs.readFileSync(path.resolve(file), 'utf8');

function readPngDimensions(buffer) {
  const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(buffer.subarray(0, 8).equals(PNG_SIG), 'Asset must be a valid PNG');
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
    colorType: buffer[25],
  };
}

describe('AlgoMania Certificate Seal Replacement & 4K Sharpness Suite', () => {
  it('verifies all 10 vector SVG seal files exist in public/seals/ and backup copies remain untouched in lib/home/', () => {
    const names = [
      'seal-bronze.svg',
      'seal-bronze-sample.svg',
      'seal-silver.svg',
      'seal-silver-sample.svg',
      'seal-gold.svg',
      'seal-gold-sample.svg',
      'seal-internship.svg',
      'seal-internship-sample.svg',
      'seal-webinar.svg',
      'seal-webinar-sample.svg',
    ];

    for (const fileName of names) {
      const publicPath = path.resolve('public/seals', fileName);
      const backupPath = path.resolve('lib/home', fileName);
      assert.ok(fs.existsSync(publicPath), `Missing public/seals/${fileName}`);
      assert.ok(fs.existsSync(backupPath), `Backup lib/home/${fileName} must remain untouched`);

      const svgText = fs.readFileSync(publicPath, 'utf8');
      assert.match(svgText, /viewBox="0 0 400 400"/);
      assert.match(svgText, /<\/svg>\s*$/);
      // Must not load remote fonts/images inside SVG (CORS/taint & offline safety)
      const cleaned = svgText
        .replace(/xmlns[^=]*="[^"]*"/g, '')
        .replace(/<metadata>[\s\S]*?<\/metadata>/g, '');
      assert.doesNotMatch(cleaned, /https?:\/\//i);
    }
  });

  it('verifies all 10 pre-rendered PDF seal assets exist as 2048x2048 transparent RGBA PNGs', () => {
    const names = [
      'seal-bronze.png',
      'seal-bronze-sample.png',
      'seal-silver.png',
      'seal-silver-sample.png',
      'seal-gold.png',
      'seal-gold-sample.png',
      'seal-internship.png',
      'seal-internship-sample.png',
      'seal-webinar.png',
      'seal-webinar-sample.png',
    ];

    for (const fileName of names) {
      const pngPath = path.resolve('lib/certificates/seal-assets', fileName);
      assert.ok(fs.existsSync(pngPath), `Missing pre-rendered PDF asset ${fileName}`);
      const buf = fs.readFileSync(pngPath);
      const info = readPngDimensions(buf);
      assert.equal(info.width, 2048, `${fileName} must be 2048px wide`);
      assert.equal(info.height, 2048, `${fileName} must be 2048px tall`);
      assert.equal(info.colorType, 6, `${fileName} must preserve 8-bit RGBA transparency`);
    }
  });

  it('maps every certificate type, tier, sample mode, webinar, and unknown input correctly', () => {
    // Real official certificates (plain SVG)
    assert.equal(getSealSrc('internship', null, false), `/seals/seal-internship.svg?v=${SEAL_URL_VERSION}`);
    assert.equal(getSealSrc('competition_bronze', null, false), `/seals/seal-bronze.svg?v=${SEAL_URL_VERSION}`);
    assert.equal(getSealSrc('competition_silver', null, false), `/seals/seal-silver.svg?v=${SEAL_URL_VERSION}`);
    assert.equal(getSealSrc('competition_gold', null, false), `/seals/seal-gold.svg?v=${SEAL_URL_VERSION}`);
    assert.equal(getSealSrc('competition', 'bronze', false), `/seals/seal-bronze.svg?v=${SEAL_URL_VERSION}`);
    assert.equal(getSealSrc('competition', 'silver', false), `/seals/seal-silver.svg?v=${SEAL_URL_VERSION}`);
    assert.equal(getSealSrc('competition', 'gold', false), `/seals/seal-gold.svg?v=${SEAL_URL_VERSION}`);

    // Sample / Locked / Non-official previews (-sample SVG)
    assert.equal(getSealSrc('internship', null, true), `/seals/seal-internship-sample.svg?v=${SEAL_URL_VERSION}`);
    assert.equal(getSealSrc('webinar', null, false), `/seals/seal-webinar.svg?v=${SEAL_URL_VERSION}`);
    assert.equal(getSealSrc('webinar', null, true), `/seals/seal-webinar-sample.svg?v=${SEAL_URL_VERSION}`);
    assert.equal(getSealSrc('competition_bronze', null, true), `/seals/seal-bronze-sample.svg?v=${SEAL_URL_VERSION}`);
    assert.equal(getSealSrc('competition_silver', null, true), `/seals/seal-silver-sample.svg?v=${SEAL_URL_VERSION}`);
    assert.equal(getSealSrc('competition_gold', null, true), `/seals/seal-gold-sample.svg?v=${SEAL_URL_VERSION}`);
    assert.equal(getSealSrc('competition', 'gold', true), `/seals/seal-gold-sample.svg?v=${SEAL_URL_VERSION}`);

    // PDF PNG filenames mirror the SVG mapping
    assert.equal(getPdfSealFilename('internship', null, false), 'seal-internship.png');
    assert.equal(getPdfSealFilename('internship', null, true), 'seal-internship-sample.png');
    assert.equal(getPdfSealFilename('webinar', null, false), 'seal-webinar.png');
    assert.equal(getPdfSealFilename('webinar', null, true), 'seal-webinar-sample.png');
    assert.equal(getPdfSealFilename('competition_bronze', null, false), 'seal-bronze.png');
    assert.equal(getPdfSealFilename('competition_silver', null, true), 'seal-silver-sample.png');
    assert.equal(getPdfSealFilename('competition_gold', null, false), 'seal-gold.png');

    // Unknown/missing types & tiers MUST fall back cleanly to null (old medallion seal preserved)
    assert.equal(getSealSrc('unknown_type', null, false), null);
    assert.equal(getPdfSealFilename('unknown_type', null, false), null);
    assert.equal(resolveSealKey('unknown_type', 'gold'), null);
    assert.equal(getSealSrc('competition', 'platinum', false), null);
    assert.equal(getSealSrc('', null, false), null);
    assert.equal(getSealSrc(null, null, true), null);

    // Accessible alt labels
    assert.equal(getSealAlt('competition_gold'), 'AlgoMania Gold Tier seal');
    assert.equal(getSealAlt('competition_silver'), 'AlgoMania Silver Tier seal');
    assert.equal(getSealAlt('competition_bronze'), 'AlgoMania Bronze Tier seal');
    assert.equal(getSealAlt('internship'), 'AlgoMania Fellowship seal');
    assert.equal(getSealAlt('webinar'), 'AlgoMania Live Session seal');
    assert.equal(getSealAlt('unknown_type'), 'AlgoMania Official Seal');
  });

  it('keeps seal centered inside the existing bottom slot without overlapping QR, signatures, plaque, or footer', () => {
    const seal = CERTIFICATE_LAYOUT.bottomRow.seal;
    const size = seal.displaySize || SEAL_DISPLAY_SIZE;
    const paddedSize = size * SEAL_PDF_VIEWBOX_SCALE;
    const half = paddedSize / 2;

    assert.equal(size, 132);
    assert.equal(seal.centerX, 420.94);
    assert.equal(seal.centerY, 140);

    // Clearance from plaque bottom (250) and footer text (44)
    assert.ok(seal.centerY + size / 2 < CERTIFICATE_LAYOUT.plaque.boxY, 'Seal artwork must sit below plaque');
    assert.ok(seal.centerY - half > CERTIFICATE_LAYOUT.footer.y, 'Seal box must sit cleanly above footer');

    // Horizontal clearance from QR right edge (68 + 72 = 140) and left signature start (512)
    const qrRight = CERTIFICATE_LAYOUT.bottomRow.qr.x + CERTIFICATE_LAYOUT.bottomRow.qr.size;
    assert.ok(seal.centerX - half > qrRight + 100, 'Seal must not approach QR code');
    assert.ok(seal.centerX + half < CERTIFICATE_LAYOUT.bottomRow.signatoryLeft.x, 'Seal must stay left of CTO signature block');
  });

  it('embeds high-DPI PNG seal into Internship/Webinar/Bronze/Silver/Gold PDFs and falls back to vector medallion for unknown types', async () => {
    const newSealTypes = ['internship', 'webinar', 'competition_bronze', 'competition_silver', 'competition_gold'];
    for (const type of newSealTypes) {
      const pdfBytes = await generateCertificatePdf({
        certificateId: `ALG-SEAL-${type.toUpperCase()}`,
        recipientName: 'Lakhansing Patil',
        type,
        title: type === 'webinar' ? 'n8n Workflow Masterclass' : 'Software Engineering Program',
        domain: 'Software Engineering (Java)',
        duration: '2 Months',
        milestoneCount: type === 'competition_gold' ? 200 : type === 'competition_silver' ? 100 : 20,
        issueDate: new Date('2026-12-01T00:00:00Z'),
      });
      const doc = await PDFDocument.load(pdfBytes);
      assert.equal(doc.getPageCount(), 1);
      const xObjects = doc.getPages()[0].node.Resources().lookup(PDFName.of('XObject'));
      // wordmark + QR + Om sig + Lakhansing sig + 2048px seal = 5 Image XObjects
      assert.ok(xObjects.keys().length >= 5, `${type} PDF should embed the new seal PNG XObject alongside all brand assets`);
    }

    // Unknown type must preserve the 4 original XObjects (wordmark + QR + 2 signatures, legacy vector medallion fallback)
    const fallbackBytes = await generateCertificatePdf({
      certificateId: 'ALG-UNKNOWN-FALLBACK-TEST',
      recipientName: 'Aarav Sharma',
      type: 'unknown_custom_type',
      title: 'Special Distinction',
      issueDate: new Date('2026-12-01T00:00:00Z'),
    });
    const fallbackDoc = await PDFDocument.load(fallbackBytes);
    const fallbackXObjects = fallbackDoc.getPages()[0].node.Resources().lookup(PDFName.of('XObject'));
    assert.equal(fallbackXObjects.keys().length, 4, 'Unknown certificate type must keep the legacy vector medallion fallback');
  });

  it('enforces UI component contracts, cache busting (?v=2, cert-v5), and untouched payment/auth/verify logic', () => {
    const sealComponentCode = read('src/components/certificates/CertificateSeal.js');
    const modalCode = read('src/components/certificates/CertificatePreviewModal.js');
    const generatorCode = read('lib/certificates/PdfCertificateGenerator.js');
    const downloadApi = read('pages/api/certificates/download/[id].js');

    // Screen component renders raw <img> SVG with accessibility, 1:1 ratio, draggable=false, CSS variable, and clean fallback
    assert.match(sealComponentCode, /--certificate-seal-size/);
    assert.match(sealComponentCode, /object-contain|objectFit:\s*'contain'/);
    assert.match(sealComponentCode, /draggable=\{false\}/);
    assert.match(sealComponentCode, /onError=\{/);
    assert.match(sealComponentCode, /fallbackNode/);

    // CertificatePreviewModal keeps CertificateMedallionSvg intact as fallback and passes isSample cleanly
    assert.match(modalCode, /<CertificateSeal/);
    assert.match(modalCode, /function CertificateMedallionSvg/);
    assert.match(modalCode, /isSample=\{isSample\}/);
    assert.match(modalCode, /NOT AN OFFICIAL CREDENTIAL/);

    // Cache busting & performance
    assert.match(generatorCode, /sealAssets/);
    assert.match(downloadApi, /cert-v5/);

    // Zero payment/auth modifications
    assert.doesNotMatch(read('pages/api/payments/create-order.js'), /certificateSeals|seal-assets/);
    assert.doesNotMatch(read('pages/api/payments/verify.js'), /certificateSeals|seal-assets/);
    assert.doesNotMatch(read('lib/auth.js'), /certificateSeals|seal-assets/);
  });
});
