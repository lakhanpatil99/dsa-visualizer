import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (relPath) => fs.readFileSync(path.join(ROOT, relPath), 'utf8');

describe('Password Reset Flow UI Redesign Contracts', () => {
  test('uses real Logo component, split desktop layout, and zero preview-only scaffolding', () => {
    const layoutSrc = read('src/components/auth/PasswordFlowLayout.js');
    const actionSrc = read('pages/auth/action.js');
    const forgotSrc = read('pages/forgot-password.js');
    const cssSrc = read('src/components/auth/AuthAction.module.css');

    for (const src of [layoutSrc, actionSrc, forgotSrc]) {
      assert.equal(src.includes('la***1@gmail.com'), false, 'Must not hardcode preview email');
      assert.equal(src.includes('AlgoMania · Create a new password'), false, 'Must not wire preview HTML');
      assert.equal(src.includes('PREVIEW Form'), false, 'Must not include preview switcher');
    }

    assert.match(layoutSrc, /<Logo\s+variant="internal"\s+href="\/"\s*\/>/);
    assert.match(layoutSrc, /aria-hidden="true"/);
    assert.match(layoutSrc, /Back to Sign In/);
    assert.match(layoutSrc, /SORTED_BAR_HEIGHTS/);

    // Responsive 900px split, <=430px step labels, mobile chatbot clearance, 16px+ input, dark & reduced-motion
    assert.match(cssSrc, /@media\s*\(min-width:\s*900px\)/);
    assert.match(cssSrc, /@media\s*\(max-width:\s*430px\)/);
    assert.match(cssSrc, /:global\(html\.dark\)\s*\.am-pf-shell/);
    assert.match(cssSrc, /prefers-reduced-motion:\s*reduce/);
    assert.match(cssSrc, /font-size:\s*16px/);
    assert.match(cssSrc, /100px\s*\+\s*env\(safe-area-inset-bottom/);
  });

  test('preserves all form names, ids, autocomplete attributes, accessibility roles, and states', () => {
    const actionSrc = read('pages/auth/action.js');
    const forgotSrc = read('pages/forgot-password.js');

    assert.match(forgotSrc, /<PublicOnlyRoute>/);
    assert.match(forgotSrc, /name="email"/);
    assert.match(forgotSrc, /autoComplete="email"/);
    assert.match(forgotSrc, /type="email"/);
    assert.match(forgotSrc, /resendCooldown/);
    assert.match(forgotSrc, /Send Password Reset Email/);

    assert.match(actionSrc, /name="newPassword"/);
    assert.match(actionSrc, /name="confirmPassword"/);
    assert.match(actionSrc, /autoComplete="new-password"/);
    assert.match(actionSrc, /disabled=\{isSubmitting\}/);
    assert.match(actionSrc, /aria-live="polite"/);
    assert.match(actionSrc, /Continue to Sign In/);
    assert.match(actionSrc, /PasswordStepIndicator/);
    assert.match(forgotSrc, /PasswordStepIndicator/);
  });
});
