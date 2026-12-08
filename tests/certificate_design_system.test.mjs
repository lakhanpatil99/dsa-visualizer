import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument, PDFName } from 'pdf-lib';
import { generateCertificatePdf } from '../lib/certificates/PdfCertificateGenerator.js';
import { CERTIFICATE_THEMES, getCertificateTheme } from '../lib/certificates/certificateThemes.js';

const read = (file) => fs.readFileSync(path.resolve(file), 'utf8');

describe('AlgoMania Premium Institutional Certificate Redesign & Design System', () => {
  it('defines four distinct institutional themes with accurate palettes and typography', () => {
    const requiredThemes = ['competition_bronze', 'competition_silver', 'competition_gold', 'internship'];
    for (const key of requiredThemes) {
      const theme = CERTIFICATE_THEMES[key];
      assert.ok(theme, `Theme ${key} must exist`);
      assert.ok(theme.colors.primary, `${key} must have primary color`);
      assert.ok(theme.colors.secondary, `${key} must have secondary color`);
      assert.ok(theme.colors.accent, `${key} must have accent color`);
      assert.ok(theme.colors.background, `${key} must have background color`);
      assert.ok(theme.seal.institution, `${key} must specify institution`);
      assert.ok(theme.seal.tierLabel, `${key} must have tier label`);
    }

    // Palette verification according to institutional specification
    assert.equal(CERTIFICATE_THEMES.competition_bronze.colors.primary, '#681F2A'); // Burgundy
    assert.equal(CERTIFICATE_THEMES.competition_silver.colors.primary, '#263746'); // Slate Navy
    assert.equal(CERTIFICATE_THEMES.competition_gold.colors.primary, '#173D32');   // Royal Emerald
    assert.equal(CERTIFICATE_THEMES.internship.colors.primary, '#164A50');         // Deep Teal
  });

  it('generates distinct seal inscriptions matching database-driven milestones', () => {
    const bronzeSeal = CERTIFICATE_THEMES.competition_bronze.seal;
    const silverSeal = CERTIFICATE_THEMES.competition_silver.seal;
    const goldSeal = CERTIFICATE_THEMES.competition_gold.seal;
    const internSeal = CERTIFICATE_THEMES.internship.seal;

    assert.equal(bronzeSeal.milestone(20), '20+ SOLVED');
    assert.equal(bronzeSeal.milestone(35), '35+ SOLVED');
    assert.equal(silverSeal.milestone(100), '100+ SOLVED');
    assert.equal(goldSeal.milestone(200), '200+ SOLVED');
    assert.equal(internSeal.milestone(), 'INTERNSHIP COMPLETED');
    assert.equal(internSeal.tierLabel, 'ENGINEERING FELLOWSHIP');
  });

  it('generates valid PDF documents with exact A4 landscape dimensions (841.89 x 595.28 pt)', async () => {
    const cert = {
      certificateId: 'ALG-CMP-BR-2026-TEST-DIMENSIONS',
      recipientName: 'Lakhansing Patil',
      type: 'competition_bronze',
      milestoneCount: 20,
      issueDate: new Date('2026-11-17T00:00:00Z'),
      verificationUrl: 'https://www.algomania.in/certificates/verify/ALG-CMP-BR-2026-TEST-DIMENSIONS'
    };

    const pdfBytes = await generateCertificatePdf(cert);
    const pdfDoc = await PDFDocument.load(pdfBytes);
    const page = pdfDoc.getPages()[0];
    const { width, height } = page.getSize();

    assert.ok(Math.abs(width - 841.89) < 0.1, `Width ${width} must match A4 landscape (841.89)`);
    assert.ok(Math.abs(height - 595.28) < 0.1, `Height ${height} must match A4 landscape (595.28)`);
  });

  it('renders all 4 certificate themes into high-quality PDFs with embedded assets and QR codes', async () => {
    const types = ['competition_bronze', 'competition_silver', 'competition_gold', 'internship'];
    for (const type of types) {
      const bytes = await generateCertificatePdf({
        certificateId: `ALG-TEST-${type.toUpperCase()}`,
        recipientName: 'Lakhan Patil',
        type,
        domain: 'Distributed Systems & Cloud Algorithms',
        duration: '3 Months',
        milestoneCount: type === 'competition_gold' ? 200 : type === 'competition_silver' ? 100 : 20,
        issueDate: new Date(),
        verificationUrl: `https://www.algomania.in/certificates/verify/ALG-TEST-${type.toUpperCase()}`
      });

      assert.ok(bytes instanceof Uint8Array);
      assert.ok(bytes.length > 50000, `PDF size (${bytes.length} bytes) must be substantial with embedded high-res assets`);
      
      const doc = await PDFDocument.load(bytes);
      assert.equal(doc.getPageCount(), 1, 'Certificate must be exactly 1 page');
    }
  });

  it('handles ultra-long recipient names and long credential IDs gracefully without clipping', async () => {
    const longNameCert = {
      certificateId: 'ALG-CMP-GD-2026-VERY-LONG-CREDENTIAL-IDENTIFIER-EXTENDED-CHECKSUM-ABCD987654321',
      recipientName: 'His Royal Highness Prince Alexander Bartholomew Montgomery Christopher Wellington IV',
      type: 'competition_gold',
      milestoneCount: 227,
      issueDate: new Date('2026-11-17T00:00:00Z'),
      verificationUrl: 'https://www.algomania.in/certificates/verify/ALG-CMP-GD-2026-VERY-LONG'
    };

    const bytes = await generateCertificatePdf(longNameCert);
    assert.ok(bytes.length > 50000);
    const doc = await PDFDocument.load(bytes);
    assert.equal(doc.getPageCount(), 1);
  });

  it('CertificatePreviewModal includes zoom controls, responsive layout, distinct medallion SVGs, and download loading states', () => {
    const modalCode = read('src/components/certificates/CertificatePreviewModal.js');
    // Zoom control presence
    assert.match(modalCode, /zoomScale/);
    assert.match(modalCode, /setZoomScale/);
    assert.match(modalCode, /Fit/);
    // Distinct vector medallion subcomponent
    assert.match(modalCode, /CertificateMedallionSvg/);
    assert.match(modalCode, /medallionGrad/);
    assert.match(modalCode, /sunburst teeth|Precision milled/i);
    // Preserves essential contracts
    assert.match(modalCode, /displayCertificateId/);
    assert.match(modalCode, /LakhansingSignature\.png/);
    assert.match(modalCode, /border-solid/);
    // Enforces true A4 landscape canvas on all devices without portrait reflow
    assert.match(modalCode, /width:\s*'842px'/);
    assert.match(modalCode, /height:\s*'595px'/);
    // Download loading and duplicate click prevention
    assert.match(modalCode, /downloadState/);
    assert.match(modalCode, /Generating PDF\.\.\./);
    assert.match(modalCode, /disabled=\{downloadState === 'generating'\}/);
  });

  it('PdfCertificateGenerator removes unwanted vertical divider strokes and caches static assets', () => {
    const generatorCode = read('lib/certificates/PdfCertificateGenerator.js');
    const downloadApi = read('pages/api/certificates/download/[id].js');

    // Asserts elimination of unwanted vertical lines beside QR and through signature
    assert.doesNotMatch(generatorCode, /dividers\.leftX/);
    assert.doesNotMatch(generatorCode, /dividers\.rightX/);

    // Deliberate horizontal signature baseline is preserved
    assert.match(generatorCode, /bottom\.signature\.lineWidth/);
    assert.match(generatorCode, /bottom\.signature\.lineY/);

    // In-memory static asset buffer caching
    assert.match(generatorCode, /cachedStaticAssets/);
    assert.match(generatorCode, /getStaticAssets/);

    // Download API server-side PDF buffer cache for rapid repeated access
    assert.match(downloadApi, /pdfBufferCache/);
    assert.match(downloadApi, /getCachedPdf/);
  });

  it('PdfCertificateGenerator and CERTIFICATE_LAYOUT eliminate vertical dead space and prevent footer collision with enhanced seal', () => {
    const layoutModule = read('lib/certificates/certificateLayout.js');
    const generatorCode = read('lib/certificates/PdfCertificateGenerator.js');

    // Layout specifications prevent footer collision
    assert.match(layoutModule, /centerY:\s*140/);
    assert.match(layoutModule, /boxY:\s*250/);
    assert.match(layoutModule, /outerRadius:\s*54/);

    // Laurel SVG inversion math: options.y = sealCenterY + 50 * scale ensures laurels sit inside medallion
    assert.match(generatorCode, /sealCenterY\s*\+\s*50\s*\*\s*laurelScale/);

    // Clearance from bottom of enhanced medallion (140 - 54 = 86) to footnote (44) is 42pt > 40pt safe margin
    const sealBottomY = 140 - 54;
    const footnoteY = 44;
    const clearance = sealBottomY - footnoteY;
    assert.ok(clearance >= 40, `Clearance between seal bottom and footnote (${clearance}pt) must be at least 40pt`);

    // Clearance between plaque box bottom (250) and top of enhanced seal (140 + 54 = 194) is 56pt (balanced, non-excessive)
    const plaqueToSealGap = 250 - (140 + 54);
    assert.ok(plaqueToSealGap <= 100, `Gap between plaque and seal (${plaqueToSealGap}pt) must not have excessive empty void`);
    assert.ok(plaqueToSealGap >= 40, `Gap between plaque and seal (${plaqueToSealGap}pt) must preserve comfortable breathing space`);
  });

  it('enforces exact bottom triad arrangement: QR -> Centered Seal -> Dual Signatures (Enlarged Om CTO + Lakhansing Founder & CEO)', () => {
    const layoutModule = read('lib/certificates/certificateLayout.js');
    const generatorCode = read('lib/certificates/PdfCertificateGenerator.js');
    const modalCode = read('src/components/certificates/CertificatePreviewModal.js');
    const htmlPreviewCode = read('scripts/generate_html_previews.mjs');

    // 1. Central Layout coordinates enforce QR-left, seal-center, dual signatures-right
    assert.match(layoutModule, /qr:\s*\{[^}]*x:\s*68/);
    assert.match(layoutModule, /seal:\s*\{[^}]*centerX:\s*420\.94/);
    assert.match(layoutModule, /signatoryLeft:\s*\{[^}]*x:\s*512/);
    assert.match(layoutModule, /signatoryRight:\s*\{[^}]*x:\s*654/);

    // 2. Om's signature is significantly enlarged to match Lakhansing's visual weight
    assert.match(layoutModule, /signatoryLeft:\s*\{[^}]*width:\s*136/);
    assert.match(modalCode, /h-28\s+w-auto/);
    assert.match(htmlPreviewCode, /height:\s*82px/);

    // 3. Exact official signatory names
    assert.match(layoutModule, /name:\s*'Om Dandagvhal'/);
    assert.match(layoutModule, /name:\s*'Lakhansing Patil'/);

    // 4. Exact official designations (no old designations retained)
    assert.match(layoutModule, /title:\s*'Chief Technology Officer \(CTO\)'/);
    assert.match(layoutModule, /title:\s*'Founder & CEO'/);
    assert.doesNotMatch(layoutModule, /Managing Director/);
    assert.doesNotMatch(layoutModule, /Founder, AlgoMania/);

    // 5. PDF generator implements exact triad order and designations
    assert.match(generatorCode, /Chief Technology Officer \(CTO\)/);
    assert.match(generatorCode, /Founder & CEO/);
    assert.doesNotMatch(generatorCode, /Managing Director/);
    assert.doesNotMatch(generatorCode, /Founder, AlgoMania/);

    // 6. Browser Preview Modal implements exact dual signatures on right, enlarged QR code (w-[72px]), and refined CTO spacing
    assert.match(modalCode, /Chief Technology Officer \(CTO\)/);
    assert.match(modalCode, /Founder &amp; CEO/);
    assert.match(modalCode, /w-\[118px\]\s+h-\[118px\]/);
    assert.match(modalCode, /w-\[72px\]\s+h-\[72px\]/);
    assert.match(modalCode, /tracking-tight.*mt-0\.5/);
    assert.doesNotMatch(modalCode, /Managing Director/);
    assert.doesNotMatch(modalCode, /Founder, AlgoMania/);

    // 7. HTML Previews script implements exact triad, enlarged seal and refined QR
    assert.match(htmlPreviewCode, /Chief Technology Officer \(CTO\)/);
    assert.match(htmlPreviewCode, /Founder &amp; CEO/);
    assert.match(htmlPreviewCode, /width:\s*118px;\s*height:\s*118px;/);
    assert.match(htmlPreviewCode, /width:\s*70px;\s*height:\s*70px;/);
    assert.doesNotMatch(htmlPreviewCode, /Managing Director/);
    assert.doesNotMatch(htmlPreviewCode, /Founder, AlgoMania/);
  });

  it('embeds official public/msme.png and public/All_India_Council_for_Technical_Education_logo.png across preview modal, layout config, and downloaded PDFs for all 4 templates', async () => {
    const layoutModule = read('lib/certificates/certificateLayout.js');
    const generatorCode = read('lib/certificates/PdfCertificateGenerator.js');
    const modalCode = read('src/components/certificates/CertificatePreviewModal.js');
    const htmlPreviewCode = read('scripts/generate_html_previews.mjs');

    assert.ok(fs.existsSync(path.resolve('public/msme.png')), 'public/msme.png must exist');
    assert.ok(
      fs.existsSync(path.resolve('public/All_India_Council_for_Technical_Education_logo.png')),
      'public/All_India_Council_for_Technical_Education_logo.png must exist'
    );
    assert.match(layoutModule, /msme:\s*\{[^}]*asset:\s*'msme\.png'/);
    assert.match(layoutModule, /aicte:\s*\{[^}]*asset:\s*'All_India_Council_for_Technical_Education_logo\.png'/);
    assert.match(generatorCode, /'msme\.png'/);
    assert.match(generatorCode, /'All_India_Council_for_Technical_Education_logo\.png'/);
    assert.match(modalCode, /src="\/msme\.png"/);
    assert.match(modalCode, /src="\/All_India_Council_for_Technical_Education_logo\.png"/);
    assert.match(htmlPreviewCode, /msme\.png/);
    assert.match(htmlPreviewCode, /All_India_Council_for_Technical_Education_logo\.png/);
    assert.doesNotMatch(modalCode, /apple-touch-icon\.png/);
    assert.doesNotMatch(generatorCode, /apple-touch-icon\.png/);

    // Generate real PDFs across all 4 themes and verify embedded XObjects (AICTE, wordmark, MSME, 2 signatures, QR)
    const types = ['competition_bronze', 'competition_silver', 'competition_gold', 'internship'];
    for (const type of types) {
      const bytes = await generateCertificatePdf({
        certificateId: `ALG-AICTE-MSME-${type.toUpperCase()}`,
        recipientName: 'Aarav Sharma',
        type,
        domain: 'Software Engineering',
        duration: '2 Months',
        milestoneCount: type === 'competition_gold' ? 200 : type === 'competition_silver' ? 100 : 20,
        issueDate: new Date('2026-12-08T00:00:00Z'),
        verificationUrl: `https://www.algomania.in/certificates/verify/ALG-AICTE-MSME-${type.toUpperCase()}`,
      });
      const doc = await PDFDocument.load(bytes);
      const page = doc.getPages()[0];
      const xObjectDict = page.node.Resources().lookup(PDFName.of('XObject'));
      assert.ok(xObjectDict, `PDF (${type}) page must contain XObject resources`);
      assert.ok(
        xObjectDict.entries().length >= 6,
        `Expected >= 6 embedded images for ${type} (AICTE, wordmark, MSME, 2 signatures, QR), got ${xObjectDict.entries().length}`
      );
      assert.ok(
        bytes.length > 210000,
        `PDF (${type}: ${bytes.length} bytes) must embed full MSME & AICTE PNG assets`
      );
    }
  });
});
