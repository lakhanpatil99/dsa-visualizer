/**
 * Pure session, anti-fatigue cadence, and route policy for AlgoMania's unified
 * promotional campaign rotation (Automation Webinars -> Internships -> System Design Notes)
 * and Back-to-Top scroll threshold helpers.
 */

export const PROMO_POPUP_SESSION_KEY = 'algomania_academy_promo_state_v4';
export const PROMO_POPUP_DELAY_MS = 10000; // Initial reveal: 10s after opening site
export const PROMO_CADENCE_DELAYS_MS = [10000, 40000, 55000, 90000]; // 10s -> 40s -> 55s -> 90s
export const CLICK_THROUGH_COOLDOWN_MS = 55000; // Breathing room after user clicks an ad before showing next campaign
export const MAX_PROMO_IMPRESSIONS = PROMO_CADENCE_DELAYS_MS.length;
export const BACK_TO_TOP_SCROLL_THRESHOLD = 380;

export const PROMO_CAMPAIGNS = [
  {
    id: 'webinars',
    href: '/webinars',
    imageSrc: '/images/automation-academy-visual.jpg',
    imageAlt: 'AlgoMania Automation Academy workflow preview',
    imageLayout: 'cover',
    posterBg: '#1A130D',
    accentTheme: 'dark_orange',
    badge: 'AlgoMania Automation Academy',
    headline: 'Build Real-World Automation Skills with AlgoMania',
    description:
      'Join live, practical automation masterclasses. Learn by building real workflows, understand industry tools, and earn official certificates when you complete eligible sessions.',
    highlights: [
      'Live interactive sessions via Meet or Zoom',
      'Practical automation workflows & real projects',
      'Upcoming webinar schedule managed transparently',
      'Official participation certificates for eligible attendees',
      'Starting at ₹39 (subject to published webinar price)',
    ],
    ctaLabel: 'Explore Upcoming Webinars',
    footerBadges: [
      { text: 'Live Webinars', tone: 'orange' },
      { text: 'n8n • AI • Gmail • Sheets', tone: 'green' },
    ],
  },
  {
    id: 'internships',
    href: '/internships',
    imageSrc: '/images/internship-promo-visual.jpg',
    imageAlt: 'AlgoMania Engineering Fellowships — Java, Python, C++ mentored internships',
    imageLayout: 'square',
    posterBg: '#F5EFE5',
    accentTheme: 'dark_emerald',
    badge: 'Engineering Fellowships • Remote',
    headline: 'Learn by Shipping. Get Mentored. Get Certified.',
    description:
      'Complete guided algorithm sprints in Java, Python, or C++ over 1, 2, or 3 months with direct mentor code reviews and an official verifiable completion certificate.',
    highlights: [
      'Java 21, Python 3.12, or Modern C++20 tracks',
      'Flexible 1, 2, or 3 month sprint durations',
      'Direct code reviews & mentor completion defense',
      'Official QR-verifiable Fellowship Certificate',
      'One-time registration fee ₹99',
    ],
    ctaLabel: 'Apply for Internship (₹99)',
    footerBadges: [
      { text: 'Remote Fellowship', tone: 'green' },
      { text: 'Java • Python • C++', tone: 'orange' },
    ],
  },
  {
    id: 'system_design',
    href: '/system-design-notes',
    imageSrc: '/images/system-design-promo-visual.jpg',
    imageAlt: 'AlgoMania Master System Design Playbook Vol. 2 — 40 Pages',
    imageLayout: 'square',
    posterBg: '#091A28',
    accentTheme: 'navy_orange',
    badge: 'Engineering Library • Volume 2',
    headline: 'Master High-Load System Design in 40 Pages',
    description:
      'Scale from zero to 1 million likes in 60 seconds across 10 deep-dive chapters — covering Edge CDNs, sharded Redis counters, Kafka async pipelines, and 35+ senior interview Q&As.',
    highlights: [
      '10 architecture chapters • 40 high-clarity pages',
      '35+ model interview Q&As & production failure stories',
      'Redis sharding, Kafka pipelines & DB row-lock fixes',
      'Protected online edition unlocked right after checkout',
      'One-time purchase ₹15',
    ],
    ctaLabel: 'Unlock Playbook (₹15)',
    footerBadges: [
      { text: 'Vol. 2 PDF • 40 Pages', tone: 'orange' },
      { text: 'One-Time ₹15', tone: 'green' },
    ],
  },
];

export const EXCLUDED_PROMO_PREFIXES = [
  '/webinars',
  '/my-webinars',
  '/admin',
  '/login',
  '/register',
  '/verify-email',
  '/forgot-password',
  '/auth',
  '/internships/apply',
  '/internships/payment-status',
  '/internships/my-applications',
  '/certificates/verify',
  '/system-design-notes',
  '/cold-emails',
  '/cold-email-playbook',
  '/my-downloads',
  '/test-auth',
  '/labs/system-design',
];

export function isPromoRouteExcluded(pathname) {
  if (!pathname || typeof pathname !== 'string') return true;
  const normalized = pathname.trim().toLowerCase().split('?')[0].split('#')[0];
  return EXCLUDED_PROMO_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

export function shouldShowAcademyPromo({
  pathname,
  sessionDismissed = false,
  hasBlockingModal = false,
}) {
  if (sessionDismissed) return false;
  if (hasBlockingModal) return false;
  if (isPromoRouteExcluded(pathname)) return false;
  return true;
}

export function readPromoState(storage) {
  const defaultState = {
    impressions: 0,
    nextEligibleAt: null,
    completed: false,
    clickedCampaigns: [],
    lastCampaignIndex: -1,
  };
  try {
    if (!storage || typeof storage.getItem !== 'function') return defaultState;
    const raw = storage.getItem(PROMO_POPUP_SESSION_KEY);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaultState;
    return {
      impressions: Number.isFinite(parsed.impressions) ? parsed.impressions : 0,
      nextEligibleAt: Number.isFinite(parsed.nextEligibleAt) ? parsed.nextEligibleAt : null,
      completed: Boolean(parsed.completed),
      clickedCampaigns: Array.isArray(parsed.clickedCampaigns) ? parsed.clickedCampaigns : [],
      lastCampaignIndex: Number.isFinite(parsed.lastCampaignIndex) ? parsed.lastCampaignIndex : -1,
    };
  } catch {
    return defaultState;
  }
}

export function writePromoState(storage, state) {
  try {
    if (!storage || typeof storage.setItem !== 'function') return false;
    storage.setItem(PROMO_POPUP_SESSION_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/**
 * Selects the next unclicked promo campaign for the given route, rotating cleanly
 * Webinars -> Internships -> System Design Notes without showing a campaign for the page
 * the visitor is currently viewing (e.g. skip 'internships' while on /internships).
 */
export function selectNextPromoCampaign(state, pathname = '/') {
  const clicked = new Set(state?.clickedCampaigns || []);
  const normPath = (pathname || '/').trim().toLowerCase();

  const eligible = PROMO_CAMPAIGNS.filter((c) => {
    if (clicked.has(c.id)) return false;
    if (normPath === c.href || normPath.startsWith(`${c.href}/`)) return false;
    return true;
  });

  if (eligible.length === 0) return null;

  const idx = Number.isFinite(state?.impressions) ? state.impressions : 0;
  return eligible[idx % eligible.length];
}

/**
 * Computes milliseconds until next eligible promo display and anchors initial 10s deadline
 * so route transitions preserve remaining elapsed browse time instead of resetting.
 */
export function getNextPromoDelayMs(storage, now = Date.now(), pathname = '/') {
  const state = readPromoState(storage);
  if (state.completed || state.impressions >= MAX_PROMO_IMPRESSIONS) {
    return null;
  }
  if (!selectNextPromoCampaign(state, pathname)) {
    return null;
  }
  if (!state.nextEligibleAt) {
    const initialDelay = PROMO_CADENCE_DELAYS_MS[state.impressions] ?? PROMO_POPUP_DELAY_MS;
    writePromoState(storage, {
      ...state,
      nextEligibleAt: now + initialDelay,
    });
    return initialDelay;
  }
  return Math.max(0, state.nextEligibleAt - now);
}

/**
 * Records a user dismissal (Close / Maybe Later) and schedules the next reminder after an
 * anti-fatigue delay (40s -> 55s -> 90s), stopping permanently at MAX_PROMO_IMPRESSIONS.
 */
export function scheduleNextPromoImpression(storage, now = Date.now()) {
  const prev = readPromoState(storage);
  if (prev.completed) return prev;
  const nextCount = prev.impressions + 1;
  if (nextCount >= MAX_PROMO_IMPRESSIONS) {
    const doneState = {
      ...prev,
      impressions: nextCount,
      nextEligibleAt: null,
      completed: true,
    };
    writePromoState(storage, doneState);
    return doneState;
  }
  const delayMs = PROMO_CADENCE_DELAYS_MS[nextCount];
  const nextState = {
    ...prev,
    impressions: nextCount,
    nextEligibleAt: now + delayMs,
    completed: false,
  };
  writePromoState(storage, nextState);
  return nextState;
}

/**
 * Records click-through of a single campaign, marks it clicked so it won't repeat,
 * and sets a cooling-off delay before any other remaining campaign can show.
 */
export function recordPromoCampaignClick(storage, campaignId, now = Date.now()) {
  const prev = readPromoState(storage);
  const clicked = Array.from(new Set([...(prev.clickedCampaigns || []), campaignId]));
  const remaining = PROMO_CAMPAIGNS.filter((c) => !clicked.includes(c.id));
  const nextCount = prev.impressions + 1;
  const allDone = remaining.length === 0 || nextCount >= MAX_PROMO_IMPRESSIONS;

  const nextState = {
    ...prev,
    impressions: nextCount,
    clickedCampaigns: clicked,
    nextEligibleAt: allDone ? null : now + CLICK_THROUGH_COOLDOWN_MS,
    completed: allDone,
  };
  writePromoState(storage, nextState);
  return nextState;
}

export function readPromoDismissed(storage) {
  const state = readPromoState(storage);
  return Boolean(state.completed || state.impressions >= MAX_PROMO_IMPRESSIONS);
}

export function markPromoDismissed(storage) {
  const prev = readPromoState(storage);
  return writePromoState(storage, {
    ...prev,
    impressions: MAX_PROMO_IMPRESSIONS,
    nextEligibleAt: null,
    completed: true,
  });
}

export function shouldShowBackToTop(scrollY, threshold = BACK_TO_TOP_SCROLL_THRESHOLD) {
  return Number.isFinite(Number(scrollY)) && Number(scrollY) >= threshold;
}
