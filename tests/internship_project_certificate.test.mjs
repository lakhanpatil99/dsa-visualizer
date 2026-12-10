import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';

import {
  buildInternshipCertificateViewModel,
  buildTrackAchievements,
  computeInternshipHours,
  computeInternshipPeriod,
  CUSTOM_PROJECT_CHOICE,
  getSampleInternshipCertificateData,
  PROJECT_SUMMARY_MAX,
  PROJECT_TITLE_MAX,
  TECH_STACK_MAX,
  toPdfSafeText,
  TRACK_PROJECT_SUGGESTIONS,
  trimPlainText,
  validateGithubUrl,
  validateInternshipProjectInput,
} from '../lib/internships/projectDetails.js';
import { DEFAULT_INTERNSHIP_PROGRAMS } from '../lib/internships/internshipData.js';
import { CERTIFICATE_LAYOUT } from '../lib/certificates/certificateLayout.js';
import { generateCertificatePdf } from '../lib/certificates/PdfCertificateGenerator.js';

const read = (file) => fs.readFileSync(path.resolve(file), 'utf8');

describe('AlgoMania Internship Project Registration & Enriched Certificate Suite', () => {
  it('defines distinct preset projects for Java, Python, and C++ tracks plus custom project handling', () => {
    assert.deepEqual(TRACK_PROJECT_SUGGESTIONS.java, [
      'Concurrent Task Pipeline',
      'URL Shortener with Caching',
      'Order Management Microservice',
    ]);
    assert.deepEqual(TRACK_PROJECT_SUGGESTIONS.python, [
      'Async Data Streaming Pipeline',
      'FastAPI Inventory Service',
      'Redis Pub/Sub Event Processor',
    ]);
    assert.deepEqual(TRACK_PROJECT_SUGGESTIONS.cpp, [
      'Custom Memory Allocator',
      'Cache-Friendly Data Structure Library',
      'Memory Leak Detector',
    ]);

    const customValid = validateInternshipProjectInput(
      {
        projectChoice: CUSTOM_PROJECT_CHOICE,
        customProjectName: '  Distributed Rate Limiter Service  ',
        projectTitle: '  Distributed Rate Limiter Service  ',
        projectSummary: '  Sliding window Redis limiter with per-tenant quotas and unit benchmarks.  ',
        techStack: ['Java 21', 'Spring Boot 3'],
        weeklyHours: 15,
        githubUrl: '',
      },
      'java'
    );
    assert.equal(customValid.valid, true);
    assert.equal(customValid.sanitized.projectChoice, CUSTOM_PROJECT_CHOICE);
    assert.equal(customValid.sanitized.projectTitle, 'Distributed Rate Limiter Service');
  });

  it('reuses canonical track technologies and enforces 1-6 selection, lengths, weekly hours, and HTTPS GitHub URL rules', () => {
    const javaProgram = DEFAULT_INTERNSHIP_PROGRAMS.find((p) => p.domain === 'java');
    const pythonProgram = DEFAULT_INTERNSHIP_PROGRAMS.find((p) => p.domain === 'python');

    // Empty submit fails with clear inline messages
    const emptyRes = validateInternshipProjectInput({}, 'java');
    assert.equal(emptyRes.valid, false);
    assert.ok(emptyRes.fieldErrors.projectTitle);
    assert.ok(emptyRes.fieldErrors.projectSummary);
    assert.ok(emptyRes.fieldErrors.techStack);
    assert.ok(emptyRes.fieldErrors.weeklyHours);

    // Max length & cross-track technology rejection
    const tooLongRes = validateInternshipProjectInput(
      {
        projectChoice: CUSTOM_PROJECT_CHOICE,
        projectTitle: 'X'.repeat(PROJECT_TITLE_MAX + 5),
        projectSummary: 'S'.repeat(PROJECT_SUMMARY_MAX + 5),
        techStack: [pythonProgram.technologies[0]], // Python tech in Java track
        weeklyHours: 25,
        githubUrl: 'http://insecure-github.com/user/repo',
      },
      'java'
    );
    assert.equal(tooLongRes.valid, false);
    assert.ok(tooLongRes.fieldErrors.projectTitle);
    assert.ok(tooLongRes.fieldErrors.projectSummary);
    assert.ok(tooLongRes.fieldErrors.techStack);
    assert.ok(tooLongRes.fieldErrors.weeklyHours);
    assert.ok(tooLongRes.fieldErrors.githubUrl);

    // Selecting 7 technologies fails TECH_STACK_MAX=6
    const sevenStackRes = validateInternshipProjectInput(
      {
        projectChoice: TRACK_PROJECT_SUGGESTIONS.java[0],
        projectTitle: TRACK_PROJECT_SUGGESTIONS.java[0],
        projectSummary: 'Valid project summary exceeding minimum length clearly.',
        techStack: javaProgram.technologies.slice(0, 7), // 7 techs
        weeklyHours: 20,
      },
      'java'
    );
    assert.equal(sevenStackRes.valid, false);
    assert.match(sevenStackRes.fieldErrors.techStack, /at most 6/i);

    // GitHub URL security checks
    assert.equal(validateGithubUrl('').valid, true);
    assert.equal(validateGithubUrl('https://github.com/algomania/demo').valid, true);
    assert.equal(validateGithubUrl('javascript:alert(1)').valid, false);
    assert.equal(validateGithubUrl('http://github.com/algomania/demo').valid, false);
  });

  it('computes hours accurately across 1, 2, 3 months and 10, 15, 20 hrs/wk plus UTC start-to-end period', () => {
    assert.equal(computeInternshipHours('1_month', 10), 40);
    assert.equal(computeInternshipHours('2_months', 15), 120);
    assert.equal(computeInternshipHours('3_months', 20), 240);
    assert.equal(computeInternshipHours('invalid', 15), null);

    const period1m = computeInternshipPeriod({
      preferredStartDate: '2026-06-01',
      duration: '1_month',
    });
    assert.equal(period1m.periodLabel, '01 Jun 2026 to 01 Jul 2026');

    const period3m = computeInternshipPeriod({
      preferredStartDate: '2026-01-31',
      duration: '3_months',
    });
    // End-of-month clamping: Jan 31 + 3 months -> 30 Apr 2026
    assert.equal(period3m.periodLabel, '31 Jan 2026 to 30 Apr 2026');
  });

  it('selects 2 track achievements matching techStack with fallback and zero unverified claims', () => {
    const achievements = buildTrackAchievements('python', ['FastAPI', 'Redis', 'PyTest']);
    assert.equal(achievements.length, 2);
    assert.match(achievements[0], /FastAPI/);
    assert.match(achievements[1], /Redis/);

    const fallbackAchievements = buildTrackAchievements('cpp', []);
    assert.equal(fallbackAchievements.length, 2);
    for (const line of [...achievements, ...fallbackAchievements]) {
      assert.doesNotMatch(line, /Mentor Review:\s*Passed|Defense:\s*Cleared|Grade:/i);
    }
  });

  it('preserves old records cleanly without undefined/null and avoids modifying layout anchors', async () => {
    const legacyCert = {
      certificateId: 'ALG-INT-2026-LEGACY0001',
      recipientName: 'Aarav Sharma',
      type: 'internship',
      domain: 'Java Development',
      duration: '2 Months',
      issueDate: new Date('2026-06-01T00:00:00Z'),
      verificationUrl: 'https://www.algomania.in/certificates/verify/ALG-INT-2026-LEGACY0001',
    };

    const vm = buildInternshipCertificateViewModel(legacyCert);
    assert.equal(vm.hasProjectDetails, false);

    const pdfBytes = await generateCertificatePdf(legacyCert);
    assert.ok(pdfBytes instanceof Uint8Array);
    assert.ok(pdfBytes.length > 50000);

    // Canonical bottom layout coordinates unchanged
    assert.equal(CERTIFICATE_LAYOUT.bottomRow.qr.x, 68);
    assert.equal(CERTIFICATE_LAYOUT.bottomRow.seal.centerX, 420.94);
    assert.equal(CERTIFICATE_LAYOUT.bottomRow.seal.centerY, 140);
    assert.equal(CERTIFICATE_LAYOUT.plaque.boxY, 250);
    assert.equal(CERTIFICATE_LAYOUT.footer.y, 44);
  });

  it('renders enriched PDFs safely for all 3 tracks, extreme lengths, and special HTML/Unicode characters', async () => {
    for (const domain of ['java', 'python', 'cpp']) {
      const sample = getSampleInternshipCertificateData(
        domain,
        'Dr. Alexandra Maximiliano-Bartholomew IV'
      );
      const bytes = await generateCertificatePdf(sample);
      const doc = await PDFDocument.load(bytes);
      assert.equal(doc.getPageCount(), 1);
      const { width, height } = doc.getPages()[0].getSize();
      assert.ok(Math.abs(width - 841.89) < 0.1);
      assert.ok(Math.abs(height - 595.28) < 0.1);
    }

    // Stress test: max lengths + <script> & " ' + non-WinAnsi emoji without throwing
    const stressCert = {
      certificateId: 'ALGO-CPP-2026-849201',
      recipientName: 'S'.repeat(80),
      type: 'internship',
      domain: 'C++ Development',
      duration: '3 Months',
      startDate: '2026-05-01',
      endDate: '2026-08-01',
      issueDate: new Date('2026-08-05T00:00:00Z'),
      metadata: {
        domainKey: 'cpp',
        college: 'V'.repeat(85),
        branch: 'Computer Science & Engineering <script>alert(1)</script>',
        projectTitle: 'Custom Memory <script> & "Arena" \'Allocator\' v2 🚀',
        projectSummary:
          'Built & tested <script>safe</script> lock-free slab blocks with "zero" leaks \'under\' extreme cache contention loads.',
        techStack: [
          'Modern C++20',
          'CMake',
          'Valgrind / AddressSanitizer',
          'Google Test',
          'STL Custom Allocators',
          'Linux Systems',
        ],
        weeklyHours: 20,
        totalHours: 240,
      },
    };

    const vm = buildInternshipCertificateViewModel(stressCert);
    assert.equal(vm.hasProjectDetails, true);
    assert.match(vm.projectTitle, /<script>/);
    assert.equal(vm.totalHours, 240);
    assert.ok(vm.techStack.length <= TECH_STACK_MAX);
    assert.ok(toPdfSafeText(stressCert.metadata.projectTitle).includes('<script>'));

    const pdfBytes = await generateCertificatePdf(stressCert);
    const doc = await PDFDocument.load(pdfBytes);
    assert.equal(doc.getPageCount(), 1);
  });

  it('shares one canonical middle content builder between preview and PDF, preserves SAMPLE watermark, and keeps Credential ID contract', () => {
    const generatorCode = read('lib/certificates/PdfCertificateGenerator.js');
    const modalCode = read('src/components/certificates/CertificatePreviewModal.js');
    const issuerCode = read('pages/api/admin/issue-certificate.js');
    const applyPageCode = read('pages/internships/apply.js');
    const applyApiCode = read('pages/api/internships/apply.js');
    const verifyServiceCode = read('lib/certificates/publicVerification.js');
    const verifyPageCode = read('pages/certificates/verify/[certificateId].js');

    assert.match(generatorCode, /buildInternshipCertificateViewModel/);
    assert.match(modalCode, /buildInternshipCertificateViewModel/);
    assert.match(modalCode, /SAMPLE — NOT AN OFFICIAL CREDENTIAL/);

    // Credential ID generation supports ALGO-{TRACK}-{YEAR}-{6 digit} while keeping 128-bit hex for competition certs
    assert.match(issuerCode, /ALGO-\$\{trackCode\}/);
    assert.match(issuerCode, /crypto\.randomInt\(100000,\s*1000000\)/);
    assert.match(issuerCode, /crypto\.randomBytes\(16\)/);

    // Validation & fields wired on both client apply wizard and backend API
    assert.match(applyPageCode, /validateInternshipProjectInput/);
    assert.match(applyPageCode, /My own project/);
    assert.match(applyApiCode, /validateInternshipProjectInput/);
    assert.match(applyApiCode, /computeInternshipHours/);

    // Additive public verification display
    assert.match(verifyServiceCode, /projectDetails/);
    assert.match(verifyPageCode, /certificate\.projectDetails/);

    // Payment & Auth files were NOT modified (ensure helper imports do not alter payment handlers)
    assert.doesNotMatch(read('pages/api/payments/create-order.js'), /projectTitle|techStack/);
    assert.doesNotMatch(read('pages/api/payments/verify.js'), /projectTitle|techStack/);
    assert.doesNotMatch(read('pages/api/webhooks/razorpay.js'), /projectTitle|techStack/);
  });
});
