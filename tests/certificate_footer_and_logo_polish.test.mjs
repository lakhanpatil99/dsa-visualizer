import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFString } from 'pdf-lib';
import { CERTIFICATE_LAYOUT } from '../lib/certificates/certificateLayout.js';
import { generateCertificatePdf } from '../lib/certificates/PdfCertificateGenerator.js';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('Certificates — Logo Vertical Polish & Clickable Verification Footer', () => {
  it('moves the central AlgoMania logo downward 7pt (y=509) and uses plain-text Udyam registration without AICTE/MSME logos', () => {
    assert.equal(CERTIFICATE_LAYOUT.header.logo.y, 509);
    assert.equal(CERTIFICATE_LAYOUT.header.logo.width, 195);
    assert.equal(CERTIFICATE_LAYOUT.header.aicte, undefined);
    assert.equal(CERTIFICATE_LAYOUT.header.msme, undefined);
    assert.equal(
      CERTIFICATE_LAYOUT.header.udyamText.text,
      'Udyam (MSME) registered: UDYAM-MH-23-0455092'
    );

    const ribbonTop = CERTIFICATE_LAYOUT.ribbon.centerY + CERTIFICATE_LAYOUT.ribbon.height / 2;
    assert.ok(
      CERTIFICATE_LAYOUT.header.logo.y > ribbonTop + 25,
      'Moved AlgoMania logo must preserve generous clearance above category ribbon'
    );
  });

  it('replaces legacy footer copy across PDF generator, preview modal, and HTML preview script', () => {
    const targets = [
      'lib/certificates/PdfCertificateGenerator.js',
      'src/components/certificates/CertificatePreviewModal.js',
      'scripts/generate_html_previews.mjs',
    ];

    for (const rel of targets) {
      const src = read(rel);
      assert.equal(
        src.includes('Official validation record securely hosted at:'),
        false,
        `${rel} must not contain the old footer wording`
      );
      assert.equal(
        src.includes('Verify certificate authenticity:'),
        true,
        `${rel} must use "Verify certificate authenticity:"`
      );
    }

    const modalSrc = read('src/components/certificates/CertificatePreviewModal.js');
    assert.match(modalSrc, /alt="AlgoMania Wordmark"\s+className="h-11 w-auto object-contain translate-y-1\.5"/);
    assert.match(modalSrc, /<a\s+href=\{certificate\.verificationUrl/);
  });

  it('embeds a clickable URI Link annotation for the dynamic verificationUrl across all 5 certificate categories', async () => {
    const cases = [
      { type: 'internship', id: 'ALG-INT-2026-POLISH01', domain: 'Java Backend Systems', duration: '3 Months' },
      { type: 'competition_bronze', id: 'ALG-CMP-BR-2026-POLISH02', milestoneCount: 20 },
      { type: 'competition_silver', id: 'ALG-CMP-SL-2026-POLISH03', milestoneCount: 50 },
      { type: 'competition_gold', id: 'ALG-CMP-GD-2026-POLISH04', milestoneCount: 100 },
      { type: 'webinar', id: 'ALG-WEB-2026-POLISH05', title: 'Distributed Systems Live Workshop' },
    ];

    for (const c of cases) {
      const expectedUrl = `https://www.algomania.in/certificates/verify/${c.id}`;
      const pdfBytes = await generateCertificatePdf({
        certificateId: c.id,
        recipientName: 'Lakhansing Patil',
        type: c.type,
        domain: c.domain,
        duration: c.duration,
        title: c.title,
        milestoneCount: c.milestoneCount,
        issueDate: new Date('2026-11-17T00:00:00Z'),
        verificationUrl: expectedUrl,
      });

      const doc = await PDFDocument.load(pdfBytes);
      assert.equal(doc.getPageCount(), 1, `${c.type} must be single-page`);

      const page = doc.getPage(0);
      const { width, height } = page.getSize();
      assert.ok(Math.abs(width - 841.89) < 0.1);
      assert.ok(Math.abs(height - 595.28) < 0.1);

      const annots = page.node.lookupMaybe(PDFName.of('Annots'), PDFArray);
      assert.ok(annots, `${c.type} PDF page must contain /Annots`);
      assert.ok(annots.size() >= 1, `${c.type} PDF must contain at least one link annotation`);

      let foundMatchingUri = false;
      for (let i = 0; i < annots.size(); i += 1) {
        const annot = annots.lookupMaybe(i, PDFDict);
        if (!annot) continue;
        const subtype = annot.lookup(PDFName.of('Subtype'));
        if (subtype?.toString() !== '/Link') continue;

        const action = annot.lookupMaybe(PDFName.of('A'), PDFDict);
        const uriObj = action?.lookupMaybe(PDFName.of('URI'), PDFString);
        if (uriObj?.decodeText() === expectedUrl) {
          foundMatchingUri = true;
          const rect = annot.lookupMaybe(PDFName.of('Rect'), PDFArray);
          assert.ok(rect && rect.size() === 4, `${c.type} link annotation must have 4-element /Rect`);
          const x1 = rect.lookupMaybe(0, PDFNumber).asNumber();
          const y1 = rect.lookupMaybe(1, PDFNumber).asNumber();
          const x2 = rect.lookupMaybe(2, PDFNumber).asNumber();
          const y2 = rect.lookupMaybe(3, PDFNumber).asNumber();
          assert.ok(x2 > x1 + 50, `${c.type} link width (${x2 - x1}) must span the verification URL`);
          assert.ok(y1 >= 35 && y2 <= 60, `${c.type} link Y bounds (${y1}..${y2}) must sit in footer zone`);
        }
      }

      assert.equal(foundMatchingUri, true, `${c.type} must contain a clickable URI Link matching ${expectedUrl}`);
    }
  });
});
