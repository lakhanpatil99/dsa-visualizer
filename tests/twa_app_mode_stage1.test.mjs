import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import {
  APP_SHELL_ATTR,
  APP_SHELL_BOOT_SCRIPT,
  APP_SHELL_STORAGE_KEY,
  APP_UNAVAILABLE_NOTICE,
  PAID_SEARCH_ITEM_IDS,
  detectAppShellFromEnvironment,
} from '../lib/platform/appShell.js';
import {
  GLOBAL_SEARCH_ITEMS,
  searchCatalog,
} from '../lib/search/catalogSearch.js';
import { matchIntent } from '../lib/chatbot/intentMatcher.js';
import { isPublicPageRoute } from '../lib/auth/routeAccess.js';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function createMockSessionStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    dump: () => Object.fromEntries(map),
  };
}

describe('TWA Android App Mode (Stage 1) — Detection, Ad Gate, PWA Hardening & Consumption-Only UI', () => {
  it('detects app mode across the 4 specified signals using sessionStorage only (never cookies or localStorage)', () => {
    // 1. Standard browser -> false
    const browserStorage = createMockSessionStorage();
    assert.equal(
      detectAppShellFromEnvironment({
        search: '',
        referrer: 'https://www.google.com/',
        sessionStorage: browserStorage,
        userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/130.0',
        matchMedia: () => ({ matches: false }),
      }),
      false
    );
    assert.deepEqual(browserStorage.dump(), {});

    // 2. ?source=twa -> true and persists only in sessionStorage
    const twaStorage = createMockSessionStorage();
    const attrs = {};
    assert.equal(
      detectAppShellFromEnvironment({
        search: '?source=twa',
        referrer: '',
        sessionStorage: twaStorage,
        documentElement: {
          getAttribute: (k) => attrs[k] || '',
          setAttribute: (k, v) => {
            attrs[k] = v;
          },
        },
      }),
      true
    );
    assert.equal(twaStorage.getItem(APP_SHELL_STORAGE_KEY), '1');
    assert.equal(attrs[APP_SHELL_ATTR], '1');

    // 3. document.referrer android-app:// -> true
    assert.equal(
      detectAppShellFromEnvironment({
        referrer: 'android-app://in.algomania.app',
        sessionStorage: createMockSessionStorage(),
      }),
      true
    );

    // 4. Existing sessionStorage flag -> true
    assert.equal(
      detectAppShellFromEnvironment({
        sessionStorage: createMockSessionStorage({ [APP_SHELL_STORAGE_KEY]: '1' }),
      }),
      true
    );

    // 5. Android UA + standalone display mode -> true (desktop standalone remains false)
    assert.equal(
      detectAppShellFromEnvironment({
        userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 8)',
        matchMedia: (q) => ({ matches: q === '(display-mode: standalone)' }),
        sessionStorage: createMockSessionStorage(),
      }),
      true
    );
    assert.equal(
      detectAppShellFromEnvironment({
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        matchMedia: (q) => ({ matches: q === '(display-mode: standalone)' }),
        sessionStorage: createMockSessionStorage(),
      }),
      false
    );

    // Boot script must never reference document.cookie or localStorage
    assert.equal(APP_SHELL_BOOT_SCRIPT.includes('cookie'), false);
    assert.equal(APP_SHELL_BOOT_SCRIPT.includes('localStorage'), false);
    assert.equal(APP_SHELL_BOOT_SCRIPT.includes('sessionStorage'), true);
  });

  it('orders head detection before intro gatekeeper and AdSense gate in _document.js, and keeps intro once-per-session in app mode', () => {
    const docSrc = read('pages/_document.js');
    const detectorIdx = docSrc.indexOf('am-app-shell-detector');
    const introIdx = docSrc.indexOf('am-intro-gatekeeper');
    const adsIdx = docSrc.indexOf('am-adsense-loader');

    assert.ok(detectorIdx > -1, '_document.js must mount am-app-shell-detector');
    assert.ok(introIdx > detectorIdx, 'app-shell detector must run before intro gatekeeper');
    assert.ok(adsIdx > detectorIdx, 'app-shell detector must run before AdSense loader');
    assert.match(docSrc, /data-am-app/);
    assert.match(docSrc, /pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js/);

    const introSrc = read('src/components/intro/algoManiaIntroSource.js');
    assert.doesNotMatch(introSrc, /data-am-app/);
    assert.doesNotMatch(introSrc, /source=twa/);
    assert.doesNotMatch(introSrc, /am_app_shell/);
    assert.match(introSrc, /sessionStorage\.getItem\('am-intro'\)/);
  });

  it('provides offline.html, navigation-only sw.js, sw kill switch, manifest shortcuts, assetlinks.json, and public account-deletion page', () => {
    const offlineHtml = read('public/offline.html');
    assert.match(offlineHtml, /#f8f6ef/);
    assert.match(offlineHtml, /#ef5b2b/);
    assert.match(offlineHtml, /#EF592A/);
    assert.match(offlineHtml, /Oh! Network disconnected/);
    assert.match(offlineHtml, /Try again/);
    assert.match(offlineHtml, /\/favicon\.ico\?ping=/);
    assert.match(offlineHtml, /location\.reload\(\)/);
    assert.match(offlineHtml, /addEventListener\('online'/);
    assert.equal(offlineHtml.includes('id="mode"'), false, 'Preview light/dark button must be removed');
    assert.equal(offlineHtml.includes('https://fonts.'), false, 'Offline page must be self-contained');

    const swSrc = read('public/sw.js');
    assert.match(swSrc, /algomania-offline-v4/);
    assert.match(swSrc, /request\.mode !== 'navigate'/);
    assert.match(swSrc, /path\.startsWith\('\/api\/'\)/);
    assert.match(swSrc, /path\.startsWith\('\/_next\/'\)/);
    assert.match(swSrc, /url\.origin !== self\.location\.origin/);
    assert.match(swSrc, /OFFLINE_URL = '\/offline\.html'/);

    const killSw = read('public/sw-kill-switch.js');
    assert.match(killSw, /self\.registration\.unregister\(\)/);

    const appSrc = read('pages/_app.js');
    assert.match(appSrc, /serviceWorker\.register\('\/sw\.js'\)/);
    assert.match(appSrc, /NEXT_PUBLIC_DISABLE_SW/);

    const manifest = JSON.parse(read('public/manifest.json'));
    assert.equal(manifest.id, '/');
    assert.equal(manifest.scope, '/');
    assert.equal(manifest.start_url, '/');
    const shortcutUrls = (manifest.shortcuts || []).map((s) => s.url);
    assert.deepEqual(shortcutUrls, ['/algorithms', '/labs/kafka', '/labs/message-broker', '/dashboard']);

    const assetlinks = JSON.parse(read('public/.well-known/assetlinks.json'));
    assert.equal(Array.isArray(assetlinks), true);
    assert.equal(assetlinks[0]?.target?.package_name, 'in.algomania.app');
    assert.equal(assetlinks[0]?.target?.namespace, 'android_app');
    assert.ok(Array.isArray(assetlinks[0]?.target?.sha256_cert_fingerprints));

    const vercelConfig = JSON.parse(read('vercel.json'));
    const assetHeaderRule = (vercelConfig.headers || []).find((h) => h.source === '/.well-known/assetlinks.json');
    assert.ok(assetHeaderRule, 'vercel.json must configure headers for /.well-known/assetlinks.json');
    assert.equal(
      assetHeaderRule.headers.find((h) => h.key === 'Content-Type')?.value,
      'application/json; charset=utf-8'
    );

    const apexRedirect = (vercelConfig.redirects || []).find(
      (r) => Array.isArray(r.has) && r.has.some((cond) => cond.type === 'host' && cond.value === 'algomania.in')
    );
    assert.ok(apexRedirect, 'vercel.json must configure apex redirect excluding assetlinks.json');
    assert.equal(apexRedirect.destination, 'https://www.algomania.in/$1');
    assert.equal(apexRedirect.permanent, true);

    const require = createRequire(import.meta.url);
    const { pathToRegexp } = require('next/dist/compiled/path-to-regexp');
    const redirectRe = pathToRegexp(apexRedirect.source);
    assert.equal(redirectRe.test('/.well-known/assetlinks.json'), false, 'must NOT redirect assetlinks.json');
    assert.equal(redirectRe.exec('/')?.[1], '');
    assert.equal(redirectRe.exec('/algorithms')?.[1], 'algorithms');
    assert.equal(redirectRe.exec('/labs/kafka')?.[1], 'labs/kafka');

    assert.equal(isPublicPageRoute('/account-deletion'), true);
    assert.match(read('pages/privacy.js'), /href="\/account-deletion"/);
    assert.match(read('pages/account-deletion.js'), /Account (?:&|&amp;) Data Deletion/);
  });

  it('keeps catalog items discoverable in app mode without prices/CTAs, and sanitizes FAQ replies without breaking browser mode', () => {
    assert.equal(
      APP_UNAVAILABLE_NOTICE,
      "Already unlocked on your account? Sign in to access your library. New purchases aren't available in the Android app."
    );
    assert.equal(/(website|\bweb\b|browser|\bvisit\b|algomania\.in|₹|Rs\.|Razorpay)/i.test(APP_UNAVAILABLE_NOTICE), false);

    // Catalog search keeps Notes, Tracker, and Webinars visible in app mode while stripping prices/Razorpay text
    const browserResults = searchCatalog({
      query: '',
      category: 'All',
      items: GLOBAL_SEARCH_ITEMS,
      excludePaidInApp: false,
    }).results;
    const appResults = searchCatalog({
      query: '',
      category: 'All',
      items: GLOBAL_SEARCH_ITEMS,
      excludePaidInApp: true,
    }).results;

    const browserIds = browserResults.map((r) => r.id);
    const appIds = appResults.map((r) => r.id);
    for (const paidId of PAID_SEARCH_ITEM_IDS) {
      assert.equal(browserIds.includes(paidId), true, `Browser catalog must keep ${paidId}`);
      assert.equal(appIds.includes(paidId), true, `App catalog must keep ${paidId} discoverable without prices`);
      const appItem = appResults.find((r) => r.id === paidId);
      const serialized = JSON.stringify(appItem);
      assert.equal(/₹|Rs\.|Razorpay|\bUnlock\b/i.test(serialized), false, `App item ${paidId} must omit prices`);
    }
    const appDownloads = appResults.find((r) => r.id === 'my_downloads_vault');
    assert.ok(appDownloads, 'Unlocked My Downloads vault stays accessible');
    assert.equal(/Razorpay/i.test(appDownloads.description), false);

    // FAQ intents in app mode omit prices, Razorpay CTAs, and steering words
    const priceFaqBrowser = matchIntent('What is the internship price?', { appShell: false });
    assert.match(priceFaqBrowser.answer, /₹99/);

    for (const q of [
      'What is the internship price?',
      'What are System Design Notes?',
      'My Razorpay payment had an issue',
      'How do internships work?',
    ]) {
      const res = matchIntent(q, { appShell: true });
      assert.equal(res.answer, APP_UNAVAILABLE_NOTICE);
      assert.equal(/(website|\bweb\b|browser|\bvisit\b|algomania\.in|₹|Rs\.|Razorpay)/i.test(res.answer), false);
    }

    const overviewApp = matchIntent('What is AlgoMania?', { appShell: true });
    assert.equal(/₹|Apply Now|internships\/apply/i.test(overviewApp.answer), false);
    assert.equal(overviewApp.actions.some((a) => a.href === '/internships/apply'), false);

    // Internship card renders APP_UNAVAILABLE_NOTICE once per card (no duplicate notice)
    const internshipIndexSrc = read('pages/internships/index.js');
    const noticeMatches = internshipIndexSrc.match(/\{APP_UNAVAILABLE_NOTICE\}/g) || [];
    assert.equal(noticeMatches.length, 1, 'Internship card must render APP_UNAVAILABLE_NOTICE only once');

    // Every UI purchase surface wires useHidePurchasesInApp and APP_UNAVAILABLE_NOTICE without System Design Lab edits
    for (const file of [
      'src/components/payments/UnlockButton.js',
      'src/components/payments/ProductPricingCard.js',
      'src/components/payments/SpreadsheetPreviewCard.js',
      'src/components/webinars/WebinarCheckoutButton.js',
      'src/components/webinars/WebinarCertificateSection.js',
      'src/components/webinars/WebinarCertificateShowcase.js',
      'src/components/webinars/AutomationAcademyPromoModal.js',
      'src/components/notes/PlaybookPreviewViewer.js',
      'pages/system-design-notes.js',
      'pages/cold-email-playbook.js',
      'pages/internships/index.js',
      'pages/internships/apply.js',
      'pages/internships/my-applications.js',
      'pages/internships/payment-status.js',
      'pages/webinars/index.js',
      'pages/webinars/[slug].js',
      'pages/my-downloads.js',
      'pages/my-webinars.js',
      'pages/index.js',
      'pages/algorithms.js',
      'src/components/Navbar.js',
      'src/components/Footer.js',
      'src/components/home/HomeHeader.js',
      'src/components/home/HomeFooter.js',
      'src/components/home/CapabilitiesBento.js',
      'src/components/search/GlobalSearchModal.js',
    ]) {
      const src = read(file);
      assert.match(src, /useHidePurchasesInApp/, `${file} must check app-mode purchase gate`);
    }
  });
});
