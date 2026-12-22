import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  TABS,
  normalizePath,
  getActiveTab,
  shouldHideBottomNav,
} from '../lib/navigation/appBottomNavRoutes.js';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('App Bottom Navigation — Route Matching, Safety & Isolation', () => {
  it('defines the 4 tabs in exact order with expected targets', () => {
    assert.deepEqual(
      TABS.map((t) => ({ id: t.id, label: t.label, href: t.href })),
      [
        { id: 'home', label: 'Home', href: '/' },
        { id: 'labs', label: 'Labs', href: '/labs/system-design' },
        { id: 'account', label: 'Account', href: '/dashboard' },
        { id: 'verify', label: 'Verify', href: '/certificates/verify' },
      ]
    );
  });

  it('normalizes paths by stripping query strings, hashes, and trailing slashes', () => {
    assert.equal(normalizePath('/'), '/');
    assert.equal(normalizePath(''), '/');
    assert.equal(normalizePath('/dashboard/'), '/dashboard');
    assert.equal(normalizePath('/labs/kafka?source=twa#top'), '/labs/kafka');
    assert.equal(normalizePath('/certificates/verify/?id=AM-123'), '/certificates/verify');
  });

  it('resolves active tab accurately across all routes including verify vs certificates', () => {
    // Verify checked before Account /certificates*
    assert.equal(getActiveTab('/certificates/verify'), 'verify');
    assert.equal(getActiveTab('/certificates/verify/'), 'verify');
    assert.equal(getActiveTab('/certificates/verify/AM-2026-001?source=twa'), 'verify');
    assert.equal(getActiveTab('/certificates/verify/[certificateId]'), 'verify');

    // Home
    assert.equal(getActiveTab('/'), 'home');
    assert.equal(getActiveTab('/?source=twa'), 'home');

    // Labs
    assert.equal(getActiveTab('/labs/system-design'), 'labs');
    assert.equal(getActiveTab('/labs/kafka'), 'labs');
    assert.equal(getActiveTab('/labs/message-broker/'), 'labs');

    // Account
    assert.equal(getActiveTab('/dashboard'), 'account');
    assert.equal(getActiveTab('/dashboard/'), 'account');
    assert.equal(getActiveTab('/account'), 'account');
    assert.equal(getActiveTab('/account/security'), 'account');
    assert.equal(getActiveTab('/my-downloads'), 'account');
    assert.equal(getActiveTab('/my-webinars'), 'account');
    assert.equal(getActiveTab('/certificates'), 'account');
    assert.equal(getActiveTab('/certificates/award-123'), 'account');
    assert.equal(getActiveTab('/internships/my-applications'), 'account');

    // Unknown / other routes have no active tab
    assert.equal(getActiveTab('/algorithms'), null);
    assert.equal(getActiveTab('/sorting'), null);
    assert.equal(getActiveTab('/system-design-notes'), null);
    assert.equal(getActiveTab('/cold-email-playbook'), null);
    assert.equal(getActiveTab('/terms'), null);
  });

  it('hides bottom nav on auth, error, admin, test-auth, and System Design Lab routes', () => {
    for (const hidden of [
      '/login',
      '/register',
      '/forgot-password',
      '/verify-email',
      '/auth/action',
      '/404',
      '/_error',
      '/admin',
      '/admin/webinars',
      '/test-auth',
      '/labs/system-design',
      '/labs/system-design/',
    ]) {
      assert.equal(shouldHideBottomNav(hidden), true, `${hidden} must hide bottom nav`);
    }

    for (const shown of [
      '/',
      '/labs/kafka',
      '/labs/message-broker',
      '/dashboard',
      '/certificates/verify',
      '/certificates/verify/AM-123',
      '/system-design-notes',
      '/cold-email-playbook',
      '/algorithms',
    ]) {
      assert.equal(shouldHideBottomNav(shown), false, `${shown} must allow bottom nav`);
    }
  });

  it('mounts safely in AppBottomNav.js and _app.js with app-shell gating, z-40, liquid-notch SVGs, and keyboard hiding', () => {
    const comp = read('src/components/navigation/AppBottomNav.js');
    const css = read('src/components/navigation/AppBottomNav.module.css');
    assert.match(comp, /useIsAppShell/);
    assert.match(comp, /if\s*\(\s*!isVisible\s*\)\s*\{\s*return null;/);
    assert.match(comp, /import styles from '\.\/AppBottomNav\.module\.css'/);
    assert.match(comp, /styles\.am2/);
    assert.match(comp, /styles\.noActive/);
    assert.match(comp, /styles\.kbHidden/);
    for (const cls of ['f', 'd', 'pop', 'rock', 'liq', 'b', 'ring']) {
      assert.match(comp, new RegExp(`styles\\.${cls}\\b`), `JSX must use styles.${cls}`);
      assert.match(css, new RegExp(`\\.${cls}\\b`), `CSS module must define .${cls}`);
    }
    assert.match(css, /\.am2\s*\{[\s\S]*z-index:\s*40/);
    assert.match(css, /@property\s+--x/);
    assert.match(css, /:global\(html\.dark\)\s+\.am2/);
    assert.doesNotMatch(css, /:root/);
    assert.match(comp, /aria-label="App navigation"/);
    assert.match(comp, /['"]aria-current['"]:\s*isActive \? 'page' : undefined/);
    assert.match(comp, /<a\s+key=\{tab\.id\}\s+href=\{tab\.href\}/);
    assert.match(comp, /<Link\s+key=\{tab\.id\}\s+href=\{tab\.href\}/);
    assert.match(comp, /am-has-bottom-nav/);
    assert.match(comp, /visualViewport/);
    assert.match(comp, /focusin/);
    assert.match(comp, /focusout/);
    assert.equal(comp.includes('c2pa'), false, 'Inline SVGs must not embed C2PA metadata');
    assert.equal(comp.includes('<metadata'), false);

    const appSrc = read('pages/_app.js');
    assert.match(appSrc, /import AppBottomNav from '\.\.\/src\/components\/navigation\/AppBottomNav'/);
    assert.match(appSrc, /<AppBottomNav \/>/);
  });

  it('adds CSS hooks and html.am-has-bottom-nav rules without changing browser-mode classes', () => {
    const chatLauncher = read('src/components/chatbot/ChatLauncher.js');
    const backToTop = read('src/components/common/BackToTopButton.js');
    const globals = read('styles/globals.css');

    assert.match(chatLauncher, /\bam-chat-launcher\b/);
    assert.match(backToTop, /\bam-back-to-top\b/);
    assert.match(globals, /html\.am-has-bottom-nav body\s*\{/);
    assert.match(globals, /html\.am-has-bottom-nav \.am-chat-launcher\s*\{/);
    assert.match(globals, /html\.am-has-bottom-nav \.am-back-to-top\s*\{/);
  });

  it('leaves forbidden files untouched relative to origin/main', () => {
    const modified = execFileSync(
      'git',
      ['diff', '--name-only', 'origin/main', '--', 'pages/labs/system-design.js', 'src/components/Navbar.js', 'src/components/Footer.js', 'lib/platform/appShell.js'],
      { cwd: ROOT, encoding: 'utf8' }
    ).trim();
    assert.equal(modified, '', `Forbidden files modified vs origin/main: ${modified}`);
  });
});
