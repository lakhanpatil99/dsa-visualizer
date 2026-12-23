import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  parseDifficultyCounts,
  parseSplitItems,
  parseLanguageAcceptance,
} from '../src/components/certificates/heroPresentation.js';
import {
  VERIFIED_TICK_PATHS,
  resolveVerifiedTickShape,
} from '../src/components/certificates/verifiedTickShape.js';

const ROOT = process.cwd();
const read = (relPath) => fs.readFileSync(path.join(ROOT, relPath), 'utf8');

describe('Certificate Verification UI — VerifiedTick & Detail Helpers', () => {
  test('maps internship, competition (bronze/silver/gold), webinar, and unknown types to exact SVG paths', () => {
    assert.deepEqual(resolveVerifiedTickShape('internship'), {
      kind: 'internship',
      path: VERIFIED_TICK_PATHS.internship,
    });
    assert.deepEqual(resolveVerifiedTickShape('competition_bronze'), {
      kind: 'competition',
      path: VERIFIED_TICK_PATHS.competition,
    });
    assert.deepEqual(resolveVerifiedTickShape('competition_silver'), {
      kind: 'competition',
      path: VERIFIED_TICK_PATHS.competition,
    });
    assert.deepEqual(resolveVerifiedTickShape('competition_gold'), {
      kind: 'competition',
      path: VERIFIED_TICK_PATHS.competition,
    });
    assert.deepEqual(resolveVerifiedTickShape('webinar'), {
      kind: 'webinar',
      path: VERIFIED_TICK_PATHS.webinar,
    });
    // Unknown & missing fallback safely to hexagon
    assert.deepEqual(resolveVerifiedTickShape('fellowship_honors'), {
      kind: 'competition',
      path: VERIFIED_TICK_PATHS.competition,
    });
    assert.deepEqual(resolveVerifiedTickShape(undefined), {
      kind: 'competition',
      path: VERIFIED_TICK_PATHS.competition,
    });

    assert.equal(
      VERIFIED_TICK_PATHS.internship,
      'M80 30l40 14v32c0 26-18 42-40 50-22-8-40-24-40-50V44z'
    );
    assert.equal(VERIFIED_TICK_PATHS.competition, 'M80 30l43 25v50l-43 25-43-25V55z');
    assert.equal(
      VERIFIED_TICK_PATHS.webinar,
      'M80 28l13 11 17-2 5 16 15 9-6 16 6 16-15 9-5 16-17-2-13 11-13-11-17 2-5-16-15-9 6-16-6-16 15-9 5-16 17 2z'
    );
    assert.equal(VERIFIED_TICK_PATHS.tick, 'M58 81l15 15 31-32');
  });

  test('parses competition breakdown, topics, and language acceptance lines accurately', () => {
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

  test('removes old hero card & drag hint, renders VerifiedTick ONLY on valid state, and preserves safety & details', () => {
    assert.equal(
      fs.existsSync(path.join(ROOT, 'src/components/certificates/CredentialVerificationHeroCard.js')),
      false,
      'Old hero card file must be deleted'
    );

    const verifyPage = read('pages/certificates/verify/[certificateId].js');
    const searchPage = read('pages/certificates/verify/index.js');
    const tickComponent = read('src/components/certificates/VerifiedTick.js');
    const tickCss = read('src/components/certificates/VerifiedTick.module.css');
    const pageCss = read('src/components/certificates/CertificateVerification.module.css');

    // Old card text & references removed
    assert.equal(verifyPage.includes('CredentialVerificationHeroCard'), false);
    assert.equal(verifyPage.includes('Drag the card to tilt it'), false);
    assert.equal(pageCss.includes('cvSway'), false);

    // VerifiedTick rendered ONLY inside the {isValid && (...)} branch
    assert.match(verifyPage, /\{isValid && \(\s*<article[\s\S]*?<VerifiedTick type=\{certificate\.type\} \/>/);
    const tickOccurrences = verifyPage.match(/<VerifiedTick/g) || [];
    assert.equal(tickOccurrences.length, 1, 'VerifiedTick must render only once in the valid branch');

    // Preview cleanup & real site layout preserved
    for (const fileSrc of [verifyPage, searchPage, tickComponent]) {
      assert.equal(fileSrc.includes('Lakhansing Patil'), false);
      assert.equal(fileSrc.includes('role="tablist"'), false);
      assert.equal(fileSrc.includes('CREDENTIAL REGISTRY</span>'), false);
    }

    assert.match(verifyPage, /<Navbar \/>/);
    assert.match(verifyPage, /<Footer \/>/);
    assert.match(searchPage, /<Navbar \/>/);
    assert.match(searchPage, /<Footer \/>/);
    assert.match(verifyPage, /handleCopyId/);
    assert.match(verifyPage, /Copied ✓/);
    assert.match(verifyPage, /overflow-x-clip/);

    // VerifiedTick SVG, palette, unique IDs, pause-offscreen & reduced-motion guarantees
    assert.match(tickComponent, /viewBox="0 0 160 160"/);
    assert.match(tickComponent, /aria-label="Verified credential"/);
    assert.match(tickComponent, /useId\(\)/);
    assert.match(tickComponent, /IntersectionObserver/);
    assert.match(tickComponent, /#6FD0FF/);
    assert.match(tickComponent, /#2383F5/);
    assert.match(tickComponent, /#0B3FB0/);
    assert.match(tickComponent, /#BFE6FF/);
    assert.match(tickComponent, /#082E82/);
    assert.match(tickComponent, /translate\(0 6\)/);
    assert.match(tickComponent, /strokeWidth="11"/);
    assert.match(tickCss, /prefers-reduced-motion:\s*reduce/);
    assert.match(pageCss, /prefers-reduced-motion:\s*reduce/);
    assert.match(pageCss, /env\(safe-area-inset-bottom/);
  });
});
