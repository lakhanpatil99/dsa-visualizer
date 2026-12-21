import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  PUBLIC_PAGE_PATHNAMES,
  buildAuthHrefWithReturnUrl,
  buildLoginRedirectUrl,
  buildVerifyEmailRedirectUrl,
  isPublicPageRoute,
  resolveAuthGuardAction,
  sanitizeReturnUrl,
} from '../lib/auth/routeAccess.js';

const ROOT = process.cwd();
const PAGES_DIR = path.join(ROOT, 'pages');
const read = (relPath) => fs.readFileSync(path.join(ROOT, relPath), 'utf8');

function walkPageRoutes(dir, base = '') {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (base === '' && entry.name === 'api') continue; // API routes excluded per spec
      results.push(...walkPageRoutes(abs, `${base}/${entry.name}`));
    } else if (entry.isFile() && /\.(js|jsx|ts|tsx)$/.test(entry.name)) {
      const noExt = entry.name.replace(/\.(js|jsx|ts|tsx)$/, '');
      if (base === '' && (noExt === '_app' || noExt === '_document')) continue;
      if (noExt === 'index') {
        results.push(base || '/');
      } else {
        results.push(`${base}/${noExt}`);
      }
    }
  }
  return results.sort();
}

describe('Site-Wide Auth Guard, Allowlist & Safe Return URLs', () => {
  test('classifies every file in pages/ (excluding pages/api/) strictly as public or protected and locks allowlist', () => {
    const expectedPublicRoutes = [
      '/',
      '/_error',
      '/404',
      '/auth/action',
      '/certificates/verify',
      '/certificates/verify/[certificateId]',
      '/contact',
      '/forgot-password',
      '/login',
      '/privacy',
      '/account-deletion',
      '/refund-policy',
      '/register',
      '/sitemap.xml',
      '/terms',
      '/verify-email',
    ].sort();

    assert.deepEqual([...PUBLIC_PAGE_PATHNAMES].sort(), expectedPublicRoutes);

    const allDiscoveredRoutes = walkPageRoutes(PAGES_DIR);
    assert.ok(allDiscoveredRoutes.length >= 45, `Expected full pages/ inventory, got ${allDiscoveredRoutes.length}`);

    const actualPublic = allDiscoveredRoutes.filter((r) => isPublicPageRoute(r)).sort();
    const actualProtected = allDiscoveredRoutes.filter((r) => !isPublicPageRoute(r)).sort();

    assert.deepEqual(
      actualPublic,
      expectedPublicRoutes,
      'Public allowlist must exactly match approved public pages'
    );

    for (const mustBeProtected of [
      '/account',
      '/admin',
      '/admin/webinars',
      '/algorithms',
      '/app',
      '/backtracking',
      '/certificates',
      '/cold-email-playbook',
      '/cold-emails',
      '/compare',
      '/competitions',
      '/dashboard',
      '/data-structures',
      '/data-structures/hash-table',
      '/data-structures/heap',
      '/data-structures/linked-list',
      '/data-structures/queue',
      '/data-structures/searching',
      '/data-structures/stack',
      '/dynamic-programming',
      '/graphs',
      '/graphs/route-lab',
      '/internships',
      '/internships/apply',
      '/internships/my-applications',
      '/internships/payment-status',
      '/labs/kafka',
      '/labs/message-broker',
      '/labs/system-design',
      '/my-downloads',
      '/my-webinars',
      '/sorting',
      '/strings',
      '/system-design-notes',
      '/test-auth',
      '/trees',
      '/webinars',
      '/webinars/[slug]',
    ]) {
      assert.equal(actualProtected.includes(mustBeProtected), true, `${mustBeProtected} must be protected`);
    }

    // Any brand-new unlisted route must be protected by default
    assert.equal(isPublicPageRoute('/brand-new-secret-lab'), false);
    assert.equal(isPublicPageRoute(''), false);
    assert.equal(isPublicPageRoute(null), false);

    // Dynamic certificate verification paths (e.g. scanned QR links) must remain public
    assert.equal(isPublicPageRoute('/certificates/verify/AM-CERT-2026-991'), true);
    assert.equal(isPublicPageRoute('/certificates/verify/AM-CERT-2026-991?qr=1'), true);
  });

  test('resolves loading, logged-out, unverified, logged-in, deep links, and logout cleanly without loops', () => {
    // 1. Loading on protected page: show loader, never flash protected content, never redirect prematurely
    assert.deepEqual(
      resolveAuthGuardAction({
        pathname: '/labs/system-design',
        asPath: '/labs/system-design?track=hld&problem=url-shortener',
        loading: true,
        authState: 'INITIALIZING',
        isAuthenticated: false,
        isEmailVerified: false,
      }),
      { allow: false, showLoader: true, redirectTo: null }
    );

    // 2. Logged out on protected page with query deep link
    assert.deepEqual(
      resolveAuthGuardAction({
        pathname: '/labs/system-design',
        asPath: '/labs/system-design?track=hld&problem=url-shortener',
        loading: false,
        authState: 'SIGNED_OUT',
        isAuthenticated: false,
        isEmailVerified: false,
      }),
      {
        allow: false,
        showLoader: true,
        redirectTo: '/login?returnUrl=%2Flabs%2Fsystem-design%3Ftrack%3Dhld%26problem%3Durl-shortener',
      }
    );

    // 3. Unverified user on protected page -> redirect to /verify-email with preserved returnUrl
    assert.deepEqual(
      resolveAuthGuardAction({
        pathname: '/labs/system-design',
        asPath: '/labs/system-design?track=hld&problem=url-shortener',
        loading: false,
        authState: 'EMAIL_VERIFICATION_REQUIRED',
        isAuthenticated: false,
        isEmailVerified: false,
      }),
      {
        allow: false,
        showLoader: true,
        redirectTo: '/verify-email?returnUrl=%2Flabs%2Fsystem-design%3Ftrack%3Dhld%26problem%3Durl-shortener',
      }
    );

    // 4. Authenticated even if flag checked with unverified email -> verification redirect
    assert.deepEqual(
      resolveAuthGuardAction({
        pathname: '/sorting',
        asPath: '/sorting',
        loading: false,
        authState: 'AUTHENTICATED',
        isAuthenticated: true,
        isEmailVerified: false,
      }),
      {
        allow: false,
        showLoader: true,
        redirectTo: '/verify-email?returnUrl=%2Fsorting',
      }
    );

    // 5. Logged in & verified -> allowed directly with no loader and no redirect
    assert.deepEqual(
      resolveAuthGuardAction({
        pathname: '/labs/system-design',
        asPath: '/labs/system-design?track=hld&problem=url-shortener',
        loading: false,
        authState: 'AUTHENTICATED',
        isAuthenticated: true,
        isEmailVerified: true,
      }),
      { allow: true, showLoader: false, redirectTo: null }
    );

    // 6. Logout transition on protected page (/dashboard -> /login) and /login remains public (no loop)
    const afterLogout = resolveAuthGuardAction({
      pathname: '/dashboard',
      asPath: '/dashboard',
      loading: false,
      authState: 'SIGNED_OUT',
      isAuthenticated: false,
      isEmailVerified: false,
    });
    assert.equal(afterLogout.allow, false);
    assert.equal(afterLogout.redirectTo, '/login?returnUrl=%2Fdashboard');

    assert.deepEqual(
      resolveAuthGuardAction({
        pathname: '/login',
        asPath: afterLogout.redirectTo,
        loading: false,
        authState: 'SIGNED_OUT',
        isAuthenticated: false,
        isEmailVerified: false,
      }),
      { allow: true, showLoader: false, redirectTo: null }
    );

    // 7. Public QR verification works even while logged out
    assert.deepEqual(
      resolveAuthGuardAction({
        pathname: '/certificates/verify/[certificateId]',
        asPath: '/certificates/verify/AM-2026-XYZ?qr=1',
        loading: true,
        authState: 'INITIALIZING',
        isAuthenticated: false,
        isEmailVerified: false,
      }),
      { allow: true, showLoader: false, redirectTo: null }
    );
  });

  test('rejects malicious open-redirect returnUrl payloads while preserving valid relative deep links', () => {
    for (const malicious of [
      'https://evil.com',
      'http://evil.com/phish',
      '//evil.com',
      '///evil.com',
      '/\\evil.com',
      '/%2f/evil.com',
      '/%5cevil.com',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      '/dashboard\r\nSet-Cookie: evil=1',
      '/login',
      '/login?returnUrl=%2Fdashboard',
      '/register',
      '/forgot-password',
      '/verify-email',
      '/auth/action?mode=resetPassword',
      '',
      null,
      undefined,
    ]) {
      assert.equal(
        sanitizeReturnUrl(malicious, '/'),
        '/',
        `Malicious or looping returnUrl must sanitize to "/": ${String(malicious)}`
      );
    }

    assert.equal(
      sanitizeReturnUrl('/labs/system-design?track=hld&problem=url-shortener#canvas', '/'),
      '/labs/system-design?track=hld&problem=url-shortener#canvas'
    );
    assert.equal(
      buildLoginRedirectUrl('/algorithms?category=Graph'),
      '/login?returnUrl=%2Falgorithms%3Fcategory%3DGraph'
    );
    assert.equal(
      buildVerifyEmailRedirectUrl('/webinars/n8n-automation-masterclass'),
      '/verify-email?returnUrl=%2Fwebinars%2Fn8n-automation-masterclass'
    );
    assert.equal(
      buildAuthHrefWithReturnUrl('/register', '/labs/kafka'),
      '/register?returnUrl=%2Flabs%2Fkafka'
    );
    assert.equal(buildAuthHrefWithReturnUrl('/register', 'https://evil.com'), '/register');
  });

  test('verifies centralized _app.js guard wiring, zero network calls in guard, and admin checks preserved', () => {
    const appSrc = read('pages/_app.js');
    assert.match(appSrc, /import SiteAuthGuard from ['"]\.\.\/src\/components\/SiteAuthGuard['"]/);
    assert.match(appSrc, /<SiteAuthGuard>\s*<Component \{\.\.\.pageProps\} \/>\s*<\/SiteAuthGuard>/);

    const guardSrc = read('src/components/SiteAuthGuard.js');
    assert.equal(/\bfetch\s*\(/.test(guardSrc), false, 'SiteAuthGuard must make zero network calls');
    assert.equal(/dbConnect|mongoose|firebase-admin/.test(guardSrc), false);
    assert.match(guardSrc, /useAuth\(\)/);
    assert.match(guardSrc, /resolveAuthGuardAction/);

    // Verify all auth redirect components use sanitizeReturnUrl
    for (const file of [
      'src/components/PublicOnlyRoute.js',
      'src/components/EmailVerificationGuard.js',
      'pages/login.js',
      'pages/register.js',
      'pages/verify-email.js',
    ]) {
      assert.match(read(file), /sanitizeReturnUrl/, `${file} must sanitize returnUrl`);
    }

    // Protected /admin pages retain their admin API verification on top of site auth
    assert.match(read('pages/admin/index.js'), /\/api\/admin\/applications/);
    assert.match(read('pages/admin/webinars.js'), /\/api\/admin\/webinars/);
  });
});
