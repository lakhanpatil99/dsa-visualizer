import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';

import {
  buildCompetitionCertificateViewModel,
  computeCompetitionMilestoneStatsFromRecords,
  getMilestoneThreshold,
  getSampleCompetitionMilestoneStats,
  truncateLabel,
} from '../lib/certificates/competitionStats.js';
import { COMPETITION_CHALLENGES } from '../lib/competitions/challengesData.js';
import { CERTIFICATE_LAYOUT } from '../lib/certificates/certificateLayout.js';
import { CERTIFICATE_THEMES } from '../lib/certificates/certificateThemes.js';
import { generateCertificatePdf } from '../lib/certificates/PdfCertificateGenerator.js';

const read = (file) => fs.readFileSync(path.resolve(file), 'utf8');

function makeSubmissionSeries(challengesSubset, { startIso = '2026-06-01T10:00:00Z', language = 'javascript', includeFailed = 0 } = {}) {
  const baseMs = new Date(startIso).getTime();
  const list = [];

  for (let i = 0; i < includeFailed; i += 1) {
    list.push({
      submissionId: `FAIL-${i}`,
      challengeId: challengesSubset[i % challengesSubset.length].challengeId,
      status: 'WRONG_ANSWER',
      language,
      submittedAt: new Date(baseMs + i * 3600_000),
    });
  }

  challengesSubset.forEach((ch, idx) => {
    list.push({
      submissionId: `ACC-${idx}`,
      challengeId: ch.challengeId,
      status: 'ACCEPTED',
      language,
      // Spread across multiple days
      submittedAt: new Date(baseMs + (idx + includeFailed) * 21_600_000),
    });
  });

  return list;
}

describe('AlgoMania Competition Milestone Stats & Enriched Certificate Suite', () => {
  it('handles 0 solves, sub-threshold solves, and exact 20 / 100 / 200 thresholds accurately', () => {
    assert.equal(getMilestoneThreshold('bronze'), 20);
    assert.equal(getMilestoneThreshold('silver'), 100);
    assert.equal(getMilestoneThreshold('gold'), 200);

    // 0 solves & sub-threshold (19 solves for Bronze)
    assert.equal(computeCompetitionMilestoneStatsFromRecords({ submissions: [], tier: 'bronze' }), null);
    const nineteen = makeSubmissionSeries(COMPETITION_CHALLENGES.slice(0, 19));
    assert.equal(computeCompetitionMilestoneStatsFromRecords({ submissions: nineteen, tier: 'bronze' }), null);

    // Exact 20, 100, 200 solves
    for (const [tier, count] of [['bronze', 20], ['silver', 100], ['gold', 200]]) {
      const subs = makeSubmissionSeries(COMPETITION_CHALLENGES.slice(0, count), { includeFailed: 10 });
      const stats = computeCompetitionMilestoneStatsFromRecords({ submissions: subs, tier });
      assert.ok(stats, `Expected stats for ${tier}`);
      assert.equal(stats.totalSolved, count);
      assert.equal(stats.difficulty.easy + stats.difficulty.medium + stats.difficulty.hard, count);
      assert.ok(stats.topics.length >= 1 && stats.topics.length <= 5);
      assert.deepEqual(stats.languages, ['JavaScript']);
      assert.equal(stats.hardestSolved.length, 3);
      assert.ok(stats.period.activeDays >= 1);
      assert.equal(stats.acceptanceRate, Math.round((count / (count + 10)) * 100));
    }
  });

  it('snapshots strictly at the Nth solve so solve #21 does not mutate Bronze 20+ certificate stats', () => {
    const twentyOne = makeSubmissionSeries(COMPETITION_CHALLENGES.slice(0, 21), {
      language: 'python',
    });
    const bronzeStats = computeCompetitionMilestoneStatsFromRecords({
      submissions: twentyOne,
      tier: 'bronze',
    });

    assert.equal(bronzeStats.totalSolved, 20);
    assert.deepEqual(bronzeStats.languages, ['Python']);
    // Challenge #21 (index 20) must NOT appear in Bronze snapshot even if Hard
    const twentyFirstId = COMPETITION_CHALLENGES[20].challengeId;
    assert.equal(
      bronzeStats.hardestSolved.some((item) => item.challengeId === twentyFirstId),
      false
    );
  });

  it('handles Easy-only, Hard-only, missing topics, missing languages, ties, and long names cleanly', () => {
    const easy20 = COMPETITION_CHALLENGES.filter((c) => c.difficulty === 'Easy').slice(0, 20);
    const easyStats = computeCompetitionMilestoneStatsFromRecords({
      submissions: makeSubmissionSeries(easy20),
      tier: 'bronze',
    });
    assert.equal(easyStats.difficulty.easy, 20);
    assert.equal(easyStats.difficulty.hard, 0);
    assert.doesNotMatch(easyStats.tierNote, /Hard-tier/);

    const hard18Plus2 = [
      ...COMPETITION_CHALLENGES.filter((c) => c.difficulty === 'Hard').slice(0, 18),
      ...COMPETITION_CHALLENGES.filter((c) => c.difficulty === 'Medium').slice(0, 2),
    ];
    const hardStats = computeCompetitionMilestoneStatsFromRecords({
      submissions: makeSubmissionSeries(hard18Plus2),
      tier: 'bronze',
    });
    assert.equal(hardStats.difficulty.hard, 18);
    assert.equal(hardStats.hardestSolved[0].difficultyLetter, 'H');

    // Missing topics/catalog entries + missing language + missing failed submissions
    const customMap = new Map([
      ['ch-unknown-1', { challengeId: 'ch-unknown-1', title: 'X'.repeat(60) + ' <script>alert(1)</script>', category: '', difficulty: 'Medium', order: 1 }],
      ['ch-tie-b', { challengeId: 'ch-tie-b', title: 'Alpha & "Beta" \'Solver\'', category: 'graphs', difficulty: 'Hard', order: 2 }],
      ['ch-tie-a', { challengeId: 'ch-tie-a', title: 'Arrays Tie', category: 'arrays', difficulty: 'Easy', order: 3 }],
    ]);
    const partialSubs = [
      { challengeId: 'ch-unknown-1', status: 'ACCEPTED', language: '', submittedAt: '2026-06-01T10:00:00Z' },
      { challengeId: 'ch-tie-b', status: 'ACCEPTED', language: '', submittedAt: '2026-06-02T10:00:00Z' },
      { challengeId: 'ch-tie-a', status: 'ACCEPTED', language: '', submittedAt: '2026-06-03T10:00:00Z' },
    ];
    const partialStats = computeCompetitionMilestoneStatsFromRecords({
      submissions: partialSubs,
      challengesMap: customMap,
      tier: 'bronze',
      enforceThreshold: false,
    });
    assert.equal(partialStats.totalSolved, 3);
    assert.deepEqual(partialStats.languages, []); // Missing language cleanly omitted
    assert.equal(partialStats.acceptanceRate, 100);
    // Topic tie broken alphabetically: Arrays before Graphs
    assert.deepEqual(partialStats.topics.map((t) => t.label), ['Arrays', 'Graphs']);
    assert.ok(truncateLabel('X'.repeat(60), 26).endsWith('...'));

    // Completely uncatalogued challenges -> no difficulty or topics, no "0 topics", no "NaN"
    const orphanSubs = [
      { challengeId: 'legacy-deleted-1', status: 'ACCEPTED', language: '', submittedAt: '2026-05-01T00:00:00Z' },
    ];
    const orphanStats = computeCompetitionMilestoneStatsFromRecords({
      submissions: orphanSubs,
      challengesMap: new Map(),
      tier: 'bronze',
      enforceThreshold: false,
    });
    assert.equal(orphanStats.difficulty, null);
    assert.deepEqual(orphanStats.topics, []);
    const orphanVm = buildCompetitionCertificateViewModel(
      { type: 'competition_bronze', tier: 'bronze', milestoneCount: 20, metadata: { milestoneStats: orphanStats } },
      CERTIFICATE_THEMES.competition_bronze
    );
    assert.equal(orphanVm.difficultyLine, '');
    assert.equal(orphanVm.topicsLine, '');
    const renderedStrings = [
      orphanVm.summaryNarrative,
      orphanVm.periodLine,
      orphanVm.difficultyLine,
      orphanVm.topicsLine,
      orphanVm.languageAcceptanceLine,
      orphanVm.hardestLine,
      orphanVm.tierNote,
    ].join(' | ');
    assert.doesNotMatch(renderedStrings, /undefined|null|NaN|0 topics/);
  });

  it('renders Bronze, Silver, and Gold PDFs cleanly with full, partial, long/XSS, and legacy minimal records', async () => {
    // 1. All 3 tiers with full sample & computed stats
    for (const [type, tier] of [
      ['competition_bronze', 'bronze'],
      ['competition_silver', 'silver'],
      ['competition_gold', 'gold'],
    ]) {
      const cert = {
        certificateId: `ALG-CMP-${tier.toUpperCase()}-2026-TEST0001`,
        recipientName: 'Lakhansing Patil',
        type,
        tier,
        milestoneCount: getMilestoneThreshold(tier),
        issueDate: new Date('2026-06-25T00:00:00Z'),
        metadata: { milestoneStats: getSampleCompetitionMilestoneStats(tier) },
      };

      const bytes = await generateCertificatePdf(cert);
      const doc = await PDFDocument.load(bytes);
      assert.equal(doc.getPageCount(), 1);
      const { width, height } = doc.getPages()[0].getSize();
      assert.ok(Math.abs(width - 841.89) < 0.1);
      assert.ok(Math.abs(height - 595.28) < 0.1);
    }

    // 2. Extreme long names, 5 topics, 3 long problem names, special HTML & emojis
    const stressStats = {
      tier: 'gold',
      totalSolved: 215,
      difficulty: { easy: 60, medium: 120, hard: 35 },
      topics: [
        { label: 'Dynamic Programming Mastery', count: 40 },
        { label: 'Graph Theory & Flows', count: 35 },
        { label: 'Backtracking & Pruning', count: 30 },
        { label: 'Binary Trees & Heaps', count: 28 },
        { label: 'Sliding Window & Arrays', count: 25 },
      ],
      languages: ['JavaScript', 'Python', 'C++'],
      hardestSolved: [
        { title: 'Ultra Long <script> & "Quote" \'Problem\' Name 🚀 1', difficultyLetter: 'H' },
        { title: 'Very Long Maximum Weighted Matching in General Graphs', difficultyLetter: 'H' },
        { title: 'Extremely Long Palindrome Partitioning With DP States', difficultyLetter: 'M' },
      ],
      period: { activeDays: 55, label: '01 Jan 2026 – 20 Jun 2026 · 55 active days' },
      acceptanceRate: 79,
      tierNote: 'Achieved comprehensive mastery spanning core foundations through Hard-tier challenges.',
    };
    const stressVm = buildCompetitionCertificateViewModel(
      {
        type: 'competition_gold',
        tier: 'gold',
        milestoneCount: 215,
        metadata: { milestoneStats: stressStats },
      },
      CERTIFICATE_THEMES.competition_gold
    );
    assert.equal(stressVm.hasMilestoneDetails, true);
    assert.match(stressVm.hardestLine, /<script>/);

    const stressBytes = await generateCertificatePdf({
      certificateId: 'ALG-CMP-AU-2026-STRESSTEST',
      recipientName: 'Prof. Dr. Alexander Maximilian Bartholomew-Montgomery III',
      type: 'competition_gold',
      tier: 'gold',
      milestoneCount: 215,
      issueDate: new Date('2026-06-25T00:00:00Z'),
      metadata: { milestoneStats: stressStats },
    });
    assert.equal((await PDFDocument.load(stressBytes)).getPageCount(), 1);

    // 3. Older legacy record with ZERO metadata renders simple fallback layout cleanly
    const legacyCert = {
      certificateId: 'ALG-CMP-BR-2025-LEGACY0001',
      recipientName: 'Legacy Learner',
      type: 'competition_bronze',
      milestoneCount: 20,
      issueDate: new Date('2025-10-10T00:00:00Z'),
    };
    assert.equal(buildCompetitionCertificateViewModel(legacyCert).hasMilestoneDetails, false);
    const legacyBytes = await generateCertificatePdf(legacyCert);
    assert.equal((await PDFDocument.load(legacyBytes)).getPageCount(), 1);
  });

  it('enforces single shared template, cache busting, locked sample preview watermark, and zero payment/auth regression', () => {
    const generatorCode = read('lib/certificates/PdfCertificateGenerator.js');
    const modalCode = read('src/components/certificates/CertificatePreviewModal.js');
    const competitionsPage = read('pages/competitions/index.js');
    const issuanceCode = read('lib/certificates/competitionMilestoneIssuance.js');
    const myCertsApi = read('pages/api/certificates/my-certificates.js');
    const downloadApi = read('pages/api/certificates/download/[id].js');
    const verifyService = read('lib/certificates/publicVerification.js');
    const verifyPage = read('pages/certificates/verify/[certificateId].js');

    // Single shared view model across PDF and browser modal (client-bundle safe: no mongoose/models import)
    const statsHelperCode = read('lib/certificates/competitionStats.js');
    assert.doesNotMatch(statsHelperCode, /models\/|mongoose/);
    assert.match(generatorCode, /buildCompetitionCertificateViewModel/);
    assert.match(modalCode, /buildCompetitionCertificateViewModel/);

    // Locked milestone preview enriches preview with dummy sample stats + preserves watermark/NO OFFICIAL ID
    assert.match(competitionsPage, /getSampleCompetitionMilestoneStats/);
    assert.match(modalCode, /LOCKED — SAMPLE PREVIEW/);
    assert.match(modalCode, /NO OFFICIAL ID/);

    // Issuance & read APIs store/hydrate historical milestone stats and bust PDF cache
    assert.match(issuanceCode, /computeCompetitionMilestoneStatsFromRecords/);
    assert.match(issuanceCode, /milestoneStats/);
    assert.match(myCertsApi, /computeCompetitionMilestoneStatsFromRecords/);
    assert.match(downloadApi, /cert-v5/);

    // Verify page additive display & private UID never exposed
    assert.match(verifyService, /competitionDetails/);
    assert.match(verifyPage, /certificate\.competitionDetails/);

    // Layout anchors preserved untouched
    assert.equal(CERTIFICATE_LAYOUT.bottomRow.qr.x, 68);
    assert.equal(CERTIFICATE_LAYOUT.bottomRow.seal.centerX, 420.94);
    assert.equal(CERTIFICATE_LAYOUT.bottomRow.seal.centerY, 140);
    assert.equal(CERTIFICATE_LAYOUT.plaque.boxY, 250);
    assert.equal(CERTIFICATE_LAYOUT.footer.y, 44);

    // Payments & auth files completely untouched
    assert.doesNotMatch(read('pages/api/payments/create-order.js'), /milestoneStats|competitionStats/);
    assert.doesNotMatch(read('pages/api/payments/verify.js'), /milestoneStats|competitionStats/);
    assert.doesNotMatch(read('lib/auth.js'), /milestoneStats|competitionStats/);
  });
});
