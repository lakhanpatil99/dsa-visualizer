import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { generateCertificatePdf } from '../lib/certificates/PdfCertificateGenerator.js';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('Certificates — New Transparent Brand Logo Integration', () => {
  it('points preview modal, PDF generator, and HTML preview script to public/brand/algomania-logo.png while preserving the old asset', () => {
    assert.equal(
      fs.existsSync(path.join(ROOT, 'public/brand/algomania-logo.png')),
      true,
      'public/brand/algomania-logo.png must exist'
    );
    assert.equal(
      fs.existsSync(path.join(ROOT, 'public/AlgoMania Interactive Algorithm Lab Logo.png')),
      true,
      'Old logo file must remain in public/ for now'
    );

    const modalSrc = read('src/components/certificates/CertificatePreviewModal.js');
    assert.match(modalSrc, /src="\/brand\/algomania-logo\.png"/);
    assert.equal(modalSrc.includes('AlgoMania Interactive Algorithm Lab Logo.png'), false);

    const pdfGenSrc = read('lib/certificates/PdfCertificateGenerator.js');
    assert.match(pdfGenSrc, /path\.join\(publicDir,\s*'brand',\s*'algomania-logo\.png'\)/);
    assert.equal(pdfGenSrc.includes('AlgoMania Interactive Algorithm Lab Logo.png'), false);

    const previewScriptSrc = read('scripts/generate_html_previews.mjs');
    assert.match(previewScriptSrc, /path\.join\(publicDir,\s*'brand',\s*'algomania-logo\.png'\)/);
    assert.equal(previewScriptSrc.includes('AlgoMania Interactive Algorithm Lab Logo.png'), false);

    const nextConfigSrc = read('next.config.js');
    assert.match(nextConfigSrc, /\/api\/certificates\/download\/\[id\]/);
    assert.match(nextConfigSrc, /\.\/public\/brand\/algomania-logo\.png/);
  });

  it('generates valid single-page A4 landscape PDFs across all 5 certificate themes with the new transparent logo', async () => {
    const types = [
      'internship',
      'competition_bronze',
      'competition_silver',
      'competition_gold',
      'webinar',
    ];

    for (const type of types) {
      const pdfBytes = await generateCertificatePdf({
        certificateId: `SAMPLE-${type.toUpperCase()}`,
        recipientName: 'Candidate Engineer',
        type,
        domain: 'Java Enterprise & Algorithm Engineering',
        duration: '2 Months',
        milestoneCount: type === 'competition_gold' ? 200 : type === 'competition_silver' ? 100 : 20,
        issueDate: new Date('2026-12-17T00:00:00Z'),
        verificationUrl: `https://www.algomania.in/certificates/verify/SAMPLE-${type.toUpperCase()}`,
      });
      assert.ok(pdfBytes instanceof Uint8Array);
      assert.ok(pdfBytes.length > 50000);
      const doc = await PDFDocument.load(pdfBytes);
      assert.equal(doc.getPageCount(), 1);
    }
  });
});
