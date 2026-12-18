import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  formatShortCredentialId,
  getCredentialHeroPresentation,
  parseDifficultyCounts,
  parseSplitItems,
  parseLanguageAcceptance,
} from '../src/components/certificates/heroPresentation.js';

const ROOT = process.cwd();
const read = (relPath) => fs.readFileSync(path.join(ROOT, relPath), 'utf8');

describe('Certificate Verification UI Redesign Contracts', () => {
  test('maps every Certificate model type plus unknown fallback cleanly without hardcoded sample names', () => {
    const bronze = getCredentialHeroPresentation({
      type: 'competition_bronze',
      tier: 'bronze',
      milestoneCount: 24,
      certificateId: 'ALG-CMP-BR-2026-B400DC6F31B20D9776DA8A9D1B10DE74',
    });
    assert.equal(bronze.themeKey, 'competition_bronze');
    assert.equal(bronze.tierWord, 'BRONZE');
    assert.equal(bronze.badgeText, '24');
    assert.equal(bronze.shortId, 'ID …1B10DE74');

    const silver = getCredentialHeroPresentation({
      type: 'competition_silver',
      tier: 'silver',
      milestoneCount: 105,
      certificateId: 'ALG-CMP-SV-2026-7F31A9C0D2B84E65',
    });
    assert.equal(silver.themeKey, 'competition_silver');
    assert.equal(silver.tierWord, 'SILVER');
    assert.equal(silver.badgeText, '105');

    const gold = getCredentialHeroPresentation({
      type: 'competition_gold',
      tier: 'gold',
      milestoneCount: 210,
      certificateId: 'ALG-CMP-GD-2026-0C94E7B1A58D36F2',
    });
    assert.equal(gold.themeKey, 'competition_gold');
    assert.equal(gold.tierWord, 'GOLD');
    assert.equal(gold.badgeText, '210');

    const webinar = getCredentialHeroPresentation({
      type: 'webinar',
      certificateId: 'ALG-WBN-2026-3A7D90E4',
    });
    assert.equal(webinar.themeKey, 'webinar');
    assert.equal(webinar.tierWord, 'ATTENDED');
    assert.equal(webinar.badgeText, 'LIVE');

    const internship = getCredentialHeroPresentation({
      type: 'internship',
      certificateId: 'ALGO-JAVA-2026-123456',
    });
    assert.equal(internship.themeKey, 'internship');
    assert.equal(internship.tierWord, 'COMPLETED');
    assert.equal(internship.badgeText, 'INT');

    const unknown = getCredentialHeroPresentation({
      type: 'fellowship_honors',
      certificateId: 'ALG-CUSTOM-42',
    });
    assert.equal(unknown.themeKey, 'default');
    assert.equal(unknown.tierWord, 'VERIFIED');
    assert.equal(unknown.kindLabel, 'FELLOWSHIP HONORS');

    assert.equal(formatShortCredentialId('SHORT1'), 'ID SHORT1');
    assert.equal(formatShortCredentialId(''), 'ID VERIFIED');

    assert.deepEqual(parseDifficultyCounts('Easy 42 · Medium 44 · Hard 14'), {
      easy: 42,
      medium: 44,
      hard: 14,
    });
    assert.equal(parseDifficultyCounts(''), null);
    assert.deepEqual(parseSplitItems('Strings (6) · Arrays (5) · Hashing (4)'), [
      'Strings (6)',
      'Arrays (5)',
      'Hashing (4)',
    ]);
    assert.deepEqual(parseLanguageAcceptance('LANGUAGES: JavaScript, Python · ACCEPTANCE: 92%'), {
      acceptance: '92%',
      languages: 'JavaScript, Python',
    });
  });

  test('removes preview-only elements, keeps real Navbar/Footer, and renders one credential with Copy & accessibility', () => {
    const verifyPage = read('pages/certificates/verify/[certificateId].js');
    const searchPage = read('pages/certificates/verify/index.js');
    const heroCard = read('src/components/certificates/CredentialVerificationHeroCard.js');
    const css = read('src/components/certificates/CertificateVerification.module.css');

    // No preview switcher, tier ladder, or hardcoded sample name
    for (const fileSrc of [verifyPage, searchPage, heroCard]) {
      assert.equal(fileSrc.includes('Lakhansing Patil'), false, 'Must not hardcode Lakhansing Patil');
      assert.equal(fileSrc.includes('role="tablist"'), false, 'Must not include preview tab switcher');
      assert.equal(fileSrc.includes('CREDENTIAL REGISTRY</span>'), false, 'Must not include fake preview header');
      assert.equal(fileSrc.includes('AlgoMania certificate page'), false, 'Must not reference preview HTML');
    }

    // Real site Navbar & Footer preserved
    assert.match(verifyPage, /<Navbar \/>/);
    assert.match(verifyPage, /<Footer \/>/);
    assert.match(searchPage, /<Navbar \/>/);
    assert.match(searchPage, /<Footer \/>/);

    // Copy button, decorative aria-hidden, reduced-motion, and single-credential binding
    assert.match(verifyPage, /handleCopyId/);
    assert.match(verifyPage, /Copied ✓/);
    assert.match(heroCard, /aria-hidden="true"/);
    assert.match(css, /prefers-reduced-motion:\s*reduce/);
    assert.match(css, /env\(safe-area-inset-bottom/);
    assert.match(verifyPage, /overflow-x-clip/);
  });
});
