import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  filterAndSearchWebinars,
  getAvailableWebinarFilters,
} from '../lib/webinars/webinarConfig.js';
import {
  BACK_TO_TOP_SCROLL_THRESHOLD,
  MAX_PROMO_IMPRESSIONS,
  PROMO_CADENCE_DELAYS_MS,
  PROMO_POPUP_DELAY_MS,
  PROMO_POPUP_SESSION_KEY,
  getNextPromoDelayMs,
  isPromoRouteExcluded,
  markPromoDismissed,
  readPromoDismissed,
  scheduleNextPromoImpression,
  shouldShowAcademyPromo,
  shouldShowBackToTop,
} from '../lib/webinars/promoPopupPolicy.js';
import { GLOBAL_SEARCH_ITEMS, searchCatalog } from '../lib/search/catalogSearch.js';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const SAMPLE_WEBINARS = [
  {
    id: '1',
    title: 'n8n Automation Masterclass — From Zero to Your First Workflow',
    slug: 'n8n-automation-masterclass',
    category: 'n8n_automation',
    categoryLabel: 'n8n Automation',
    instructor: 'Lakhansing Patil',
    description: 'Build practical workflows using n8n, Gmail triggers, Google Sheets, and AI steps.',
    learningOutcomes: ['Connecting Gmail', 'Google Sheets integration', 'AI agent introduction'],
    platform: 'google_meet',
    platformLabel: 'Google Meet',
    price: 39,
    status: 'published',
    isFeatured: true,
    scheduledAt: '2026-12-20T14:00:00.000Z',
  },
  {
    id: '2',
    title: 'AI Agents for Career & Internship Automation',
    slug: 'ai-agents-career-automation',
    category: 'ai_agents',
    categoryLabel: 'AI Agents',
    instructor: 'Om Dandagvhal',
    description: 'Build agent pipelines with Zapier webhooks, Make scenarios, and prompt routing.',
    learningOutcomes: ['Structured classification', 'Email follow-up automation'],
    platform: 'zoom',
    platformLabel: 'Zoom',
    price: 79,
    status: 'published',
    isFeatured: false,
    scheduledAt: '2026-12-25T15:00:00.000Z',
  },
  {
    id: '3',
    title: 'Hidden Draft Backend Webhook Workshop',
    slug: 'hidden-draft-workshop',
    category: 'email_automation',
    categoryLabel: 'Email Automation',
    instructor: 'Staff',
    description: 'Should never be returned by search',
    learningOutcomes: ['Secret topic'],
    platform: 'zoom',
    price: 99,
    status: 'draft',
    scheduledAt: '2026-12-28T15:00:00.000Z',
  },
];

describe('AlgoMania Webinar Discovery, Footer Navigation, Back-to-Top & Promo Popup', () => {
  it('includes prominent Automation Academy & Live Webinars link in both Footer.js and HomeFooter.js without removing existing links', () => {
    for (const rel of ['src/components/Footer.js', 'src/components/home/HomeFooter.js']) {
      const code = read(rel);
      assert.match(code, /href="\/webinars"/, `${rel} must link to /webinars`);
      assert.match(code, /Automation Academy &amp; Live Webinars/, `${rel} must show prominent label`);
      assert.match(code, /href="\/my-webinars"/, `${rel} must link to /my-webinars`);
      assert.match(code, /href="\/system-design-notes"/, `${rel} must preserve existing System Design Notes link`);
      assert.match(code, /href="\/certificates\/verify"/, `${rel} must preserve existing Verify Certificate link`);
      assert.match(code, /aria-label="Explore AlgoMania Automation Academy and Live Webinars"/);
    }

    const catalogRes = searchCatalog({ query: 'n8n automation webinars', items: GLOBAL_SEARCH_ITEMS });
    assert.ok(catalogRes.results.some((item) => item.route === '/webinars'));
  });

  it('filters published webinars accurately across search query, tools, instructor, dynamic categories, platform & sorting', () => {
    const publishedOnly = SAMPLE_WEBINARS.filter((w) => w.status === 'published');
    const facets = getAvailableWebinarFilters(publishedOnly, '2026-12-10T00:00:00.000Z');

    assert.equal(facets.categories.length, 2, 'Only categories present in real data should appear');
    assert.ok(facets.categories.some((c) => c.id === 'n8n_automation' && c.count === 1));
    assert.ok(facets.categories.some((c) => c.id === 'ai_agents' && c.count === 1));
    assert.equal(facets.categories.some((c) => c.id === 'personal_productivity'), false);
    assert.equal(facets.upcomingCount, 2);
    assert.equal(facets.platforms.length, 2);

    // Search by title / tool (case-insensitive)
    const zapierMatches = filterAndSearchWebinars({ webinars: SAMPLE_WEBINARS, query: 'ZAPIER' });
    assert.equal(zapierMatches.length, 1);
    assert.equal(zapierMatches[0].slug, 'ai-agents-career-automation');

    // Search by learning outcome topic + instructor
    const gmailMatches = filterAndSearchWebinars({ webinars: SAMPLE_WEBINARS, query: 'gmail lakhansing' });
    assert.equal(gmailMatches.length, 1);
    assert.equal(gmailMatches[0].slug, 'n8n-automation-masterclass');

    // Combined Search + Category filter
    const mismatchCombo = filterAndSearchWebinars({
      webinars: SAMPLE_WEBINARS,
      query: 'Zapier',
      category: 'n8n_automation',
    });
    assert.equal(mismatchCombo.length, 0);

    // Never surfaces drafts even if included in array
    const secretDraft = filterAndSearchWebinars({ webinars: SAMPLE_WEBINARS, query: 'Secret topic' });
    assert.equal(secretDraft.length, 0);

    // Price sort & upcoming filter
    const priceDesc = filterAndSearchWebinars({
      webinars: publishedOnly,
      timing: 'upcoming',
      sortBy: 'price_desc',
      now: '2026-12-10T00:00:00.000Z',
    });
    assert.deepEqual(priceDesc.map((w) => w.price), [79, 39]);

    const webinarsPage = read('pages/webinars/index.js');
    assert.match(webinarsPage, /filterAndSearchWebinars/);
    assert.match(webinarsPage, /getAvailableWebinarFilters/);
    assert.match(webinarsPage, /WebinarCertificateShowcase/);
    assert.match(webinarsPage, /No Webinars Match Your Search or Filters/);
    assert.match(webinarsPage, /Reset Filters/);

    const certShowcase = read('src/components/webinars/WebinarCertificateShowcase.js');
    assert.match(certShowcase, /CertificatePreviewModal/);
    assert.match(certShowcase, /mode="LOCKED"/);
    assert.match(certShowcase, /Locked Sample Preview/);
  });

  it('configures Back-to-Top button visibility threshold, smooth scroll, reduced motion, and event cleanup cleanly', () => {
    assert.equal(shouldShowBackToTop(0), false);
    assert.equal(shouldShowBackToTop(250), false);
    assert.equal(shouldShowBackToTop(BACK_TO_TOP_SCROLL_THRESHOLD - 1), false);
    assert.equal(shouldShowBackToTop(BACK_TO_TOP_SCROLL_THRESHOLD), true);
    assert.equal(shouldShowBackToTop(900), true);

    const btnCode = read('src/components/common/BackToTopButton.js');
    assert.match(btnCode, /window\.addEventListener\('scroll'/);
    assert.match(btnCode, /window\.removeEventListener\('scroll'/);
    assert.match(btnCode, /window\.scrollTo/);
    assert.match(btnCode, /prefers-reduced-motion/);
    assert.match(btnCode, /aria-label="Back to top"/);
    // Must not overlap bottom-right ChatLauncher
    assert.match(btnCode, /bottom-\[5\.75rem\]/);

    const appCode = read('pages/_app.js');
    assert.match(appCode, /<BackToTopButton \/>/);
    assert.match(appCode, /<AutomationAcademyPromoModal \/>/);
  });

  it('enforces promotional popup session rules, delay, excluded routes, and truthful messaging', () => {
    assert.equal(PROMO_POPUP_DELAY_MS, 10000, 'Initial promo reveal should be 10 seconds');
    assert.deepEqual(PROMO_CADENCE_DELAYS_MS, [10000, 35000, 60000, 120000]);
    assert.equal(MAX_PROMO_IMPRESSIONS, 4);

    // Excluded sensitive/auth/payment/webinar routes
    for (const route of [
      '/admin',
      '/admin/webinars',
      '/webinars',
      '/webinars/n8n-automation-masterclass',
      '/my-webinars',
      '/login',
      '/register',
      '/verify-email',
      '/internships/apply',
      '/internships/payment-status',
      '/certificates/verify/ALG-123',
      '/system-design-notes',
      '/cold-emails',
      '/my-downloads',
    ]) {
      assert.equal(isPromoRouteExcluded(route), true, `${route} must exclude promo popup`);
      assert.equal(
        shouldShowAcademyPromo({ pathname: route, sessionDismissed: false, hasBlockingModal: false }),
        false
      );
    }

    // Eligible public pages
    for (const route of ['/', '/algorithms', '/dashboard', '/sorting', '/labs/kafka']) {
      assert.equal(
        shouldShowAcademyPromo({ pathname: route, sessionDismissed: false, hasBlockingModal: false }),
        true,
        `${route} should allow promo popup`
      );
    }

    // Respects 10s -> 35s -> 60s -> 120s backoff cadence & anchors initial deadline across route switches
    const memStorage = new Map();
    const storageStub = {
      getItem: (k) => (memStorage.has(k) ? memStorage.get(k) : null),
      setItem: (k, v) => memStorage.set(k, String(v)),
    };
    const t0 = 1_700_000_000_000;
    assert.equal(getNextPromoDelayMs(storageStub, t0), 10000);
    // Navigating 4s into session preserves 6s remaining instead of restarting 10s
    assert.equal(getNextPromoDelayMs(storageStub, t0 + 4000), 6000);
    // 1st close schedules +35s
    scheduleNextPromoImpression(storageStub, t0 + 10000);
    assert.equal(getNextPromoDelayMs(storageStub, t0 + 10000), 35000);
    assert.equal(getNextPromoDelayMs(storageStub, t0 + 25000), 20000);
    // 2nd close schedules +60s
    scheduleNextPromoImpression(storageStub, t0 + 45000);
    assert.equal(getNextPromoDelayMs(storageStub, t0 + 45000), 60000);
    // 3rd close schedules +120s
    scheduleNextPromoImpression(storageStub, t0 + 105000);
    assert.equal(getNextPromoDelayMs(storageStub, t0 + 105000), 120000);
    // 4th close stops permanently for session
    scheduleNextPromoImpression(storageStub, t0 + 225000);
    assert.equal(getNextPromoDelayMs(storageStub, t0 + 225000), null);
    assert.equal(readPromoDismissed(storageStub), true);

    // Permanent dismissal on ad click-through
    const mem2 = new Map();
    const storage2 = {
      getItem: (k) => (mem2.has(k) ? mem2.get(k) : null),
      setItem: (k, v) => mem2.set(k, String(v)),
    };
    assert.equal(readPromoDismissed(storage2), false);
    assert.equal(markPromoDismissed(storage2), true);
    assert.ok(mem2.has(PROMO_POPUP_SESSION_KEY));
    assert.equal(readPromoDismissed(storage2), true);
    assert.equal(
      shouldShowAcademyPromo({ pathname: '/', sessionDismissed: readPromoDismissed(storage2) }),
      false
    );
    assert.equal(
      shouldShowAcademyPromo({ pathname: '/', sessionDismissed: false, hasBlockingModal: true }),
      false
    );

    const promoCode = read('src/components/webinars/AutomationAcademyPromoModal.js');
    assert.match(promoCode, /\/images\/automation-academy-visual\.jpg/);
    assert.match(promoCode, /md:grid-cols-12/);
    assert.match(promoCode, /overflow-y-auto overflow-x-hidden/);
    assert.match(promoCode, /routerRef\.current\.prefetch\('\/webinars'\)/);
    assert.match(promoCode, /routerRef\.current\.push\('\/webinars'\)/);
    assert.match(promoCode, /onClick=\{handleInstantNavigate\}/);
    assert.match(promoCode, /Build Real-World Automation Skills with AlgoMania/);
    assert.match(promoCode, /Explore Upcoming Webinars/);
    assert.match(promoCode, /Maybe Later/);
    assert.match(promoCode, /e\.key === 'Escape'/);
    assert.match(promoCode, /role="dialog"/);
    assert.match(promoCode, /aria-modal="true"/);
    assert.doesNotMatch(promoCode, /Lifetime Access to Recordings/i);
    assert.doesNotMatch(promoCode, /10,000\+ Learners/i);
  });

  it('redirects unauthenticated enrollment & /my-webinars cleanly via returnUrl preserving destination', () => {
    const loginCode = read('pages/login.js');
    assert.match(loginCode, /router\.query\.returnUrl/);

    const checkoutCode = read('src/components/webinars/WebinarCheckoutButton.js');
    assert.match(checkoutCode, /\/login\?returnUrl=/);
    assert.match(checkoutCode, /Please sign in to enroll in this webinar and access your purchased sessions\./);

    const myWebinarsCode = read('pages/my-webinars.js');
    assert.match(myWebinarsCode, /\/login\?returnUrl=%2Fmy-webinars/);
    assert.match(myWebinarsCode, /Please sign in to enroll in this webinar and access your purchased sessions\./);
  });
});
