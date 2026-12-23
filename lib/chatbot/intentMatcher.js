/**
 * AlgoMania Smart Website Guide — Local Intent Matching Engine.
 * Zero external AI calls, zero API keys, zero network overhead.
 * Supports normalization, synonym expansion, misspelling resilience (edit distance),
 * partial-word prefix matching, contextual scoring, and safe unknown-question fallback.
 */

import { FAQ_INTENTS, FALLBACK_RESPONSE, SUPPORT_MAILTO } from './faqData.js';
import { APP_UNAVAILABLE_NOTICE } from '../platform/appShell.js';

const GREETING_WORDS = new Set([
  'hi',
  'hello',
  'hey',
  'hola',
  'namaste',
  'yo',
  'hii',
  'helo',
]);

const THANKS_WORDS = new Set([
  'thanks',
  'thank',
  'thankyou',
  'thx',
  'ty',
  'appreciate',
  'helpful',
]);

const SYNONYM_MAP = {
  cost: 'price',
  fees: 'fee',
  pricing: 'price',
  charge: 'charges',
  charged: 'charges',
  rupee: 'rupees',
  inr: 'rupees',
  rs: 'rupees',
  paid: 'payment',
  paying: 'payment',
  pay: 'payment',
  checkout: 'razorpay',
  cert: 'certificate',
  certs: 'certificates',
  credential: 'certificate',
  credentials: 'certificates',
  diploma: 'certificate',
  validate: 'verify',
  check: 'verify',
  authentic: 'verify',
  intern: 'internship',
  interns: 'internships',
  fellowship: 'internship',
  fellowships: 'internships',
  algo: 'algorithms',
  algos: 'algorithms',
  visualise: 'visualizer',
  visualize: 'visualizer',
  visualiser: 'visualizer',
  visualization: 'visualizer',
  visualizations: 'visualizer',
  book: 'playbook',
  ebook: 'playbook',
  guidebook: 'playbook',
  material: 'notes',
  sysdesign: 'system design',
  signup: 'register',
  signin: 'login',
  passwd: 'password',
  mail: 'email',
  helpline: 'support',
  assist: 'support',
};

const STOPWORDS = new Set([
  'a',
  'an',
  'the',
  'is',
  'are',
  'am',
  'was',
  'were',
  'do',
  'does',
  'did',
  'can',
  'could',
  'would',
  'should',
  'will',
  'to',
  'of',
  'in',
  'on',
  'for',
  'with',
  'by',
  'at',
  'from',
  'as',
  'i',
  'me',
  'my',
  'we',
  'you',
  'your',
  'it',
  'this',
  'that',
  'and',
  'or',
  'be',
  'have',
  'has',
  'there',
  'here',
  'please',
  'tell',
  'about',
]);

/**
 * Normalizes user text while preserving meaningful symbols like C++ -> cpp and ₹.
 */
export function normalizeQuery(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .toLowerCase()
    .replace(/c\+\+/g, ' cpp ')
    .replace(/₹/g, ' rupees ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Tokenizes normalized text and applies safe synonym normalization.
 */
export function tokenize(normalizedText) {
  if (!normalizedText) return [];
  const rawTokens = normalizedText.split(' ').filter(Boolean);
  const out = [];
  for (const tok of rawTokens) {
    out.push(tok);
    if (SYNONYM_MAP[tok] && SYNONYM_MAP[tok] !== tok) {
      out.push(SYNONYM_MAP[tok]);
    }
  }
  return Array.from(new Set(out));
}

/**
 * Bounded Damerau-Levenshtein-like edit distance for misspelling tolerance.
 */
export function editDistance(a, b) {
  if (a === b) return 0;
  const alen = a.length;
  const blen = b.length;
  if (Math.abs(alen - blen) > 2) return 99;
  if (alen === 0) return blen;
  if (blen === 0) return alen;

  let prev = new Array(blen + 1);
  let curr = new Array(blen + 1);
  for (let j = 0; j <= blen; j += 1) prev[j] = j;

  for (let i = 1; i <= alen; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= blen; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[blen];
}

function isTokenFuzzyMatch(queryToken, targetToken) {
  if (queryToken === targetToken) return 'exact';
  if (STOPWORDS.has(queryToken)) return null;

  // Partial-word / prefix match for meaningful stems (min 5 chars prevents short collisions like work/workspace or tree/free)
  if (queryToken.length >= 5 && targetToken.startsWith(queryToken)) {
    return 'prefix';
  }
  if (targetToken.length >= 5 && queryToken.startsWith(targetToken)) {
    return 'prefix';
  }

  // Misspelling resilience (min 5 chars prevents 4-letter false positives such as tree vs free)
  if (queryToken.length >= 5 && targetToken.length >= 5) {
    const dist = editDistance(queryToken, targetToken);
    const maxAllowed = Math.min(queryToken.length, targetToken.length) >= 7 ? 2 : 1;
    if (dist <= maxAllowed) {
      return 'fuzzy';
    }
  }
  return null;
}

function scoreIntent(intent, normalized, tokens, meaningfulTokens, context = {}) {
  let score = 0;
  let strongMatch = false;

  // 1. Canonical sample question exact / near-exact match
  for (const sample of intent.sampleQuestions || []) {
    const normSample = normalizeQuery(sample);
    if (!normSample) continue;
    if (normalized === normSample) {
      return { score: 100, strongMatch: true };
    }
    if (normSample.length >= 8 && (normalized.includes(normSample) || normSample.includes(normalized))) {
      if (normalized.length >= 6) {
        score += 18;
        strongMatch = true;
      }
    }
  }

  // 2. Multi-word phrase matches
  for (const phrase of intent.phrases || []) {
    const normPhrase = normalizeQuery(phrase);
    if (!normPhrase) continue;
    const escaped = normPhrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`);
    if (regex.test(normalized)) {
      score += normPhrase.includes(' ') ? 9 : 5;
      strongMatch = true;
    } else if (normPhrase.includes(' ')) {
      // Fuzzy phrase fallback: all meaningful words of phrase appear fuzzy in query
      const phraseWords = normPhrase.split(' ').filter((w) => w.length >= 3 && !STOPWORDS.has(w));
      if (
        phraseWords.length >= 2 &&
        phraseWords.every((pw) => tokens.some((qt) => isTokenFuzzyMatch(qt, pw) !== null))
      ) {
        score += 7;
        strongMatch = true;
      }
    }
  }

  // 3. Keyword & misspelling matches
  const matchedKeywords = new Set();
  for (const kw of intent.keywords || []) {
    const normKw = normalizeQuery(kw);
    if (!normKw) continue;
    for (const qt of meaningfulTokens) {
      const matchKind = isTokenFuzzyMatch(qt, normKw);
      if (matchKind && !matchedKeywords.has(normKw)) {
        matchedKeywords.add(normKw);
        if (matchKind === 'exact') score += 4;
        else if (matchKind === 'prefix') score += 3.2;
        else score += 2.6;
        break;
      }
    }
  }

  // Also check sample question tokens for fuzzy support on misspellings (e.g. "intership", "certficate")
  const sampleVocab = Array.from(
    new Set(
      (intent.sampleQuestions || [])
        .join(' ')
        .split(/\s+/)
        .map((w) => normalizeQuery(w))
        .filter((w) => w.length >= 4 && !STOPWORDS.has(w))
    )
  );

  let vocabHits = 0;
  for (const vw of sampleVocab) {
    if (meaningfulTokens.some((qt) => isTokenFuzzyMatch(qt, vw) !== null)) {
      vocabHits += 1;
    }
  }
  score += Math.min(vocabHits, 3) * 1.5;

  // 4. Gentle contextual tie-breaker (only boosts if there is already at least one lexical signal)
  // Context-aware follow-up / active page boost (preserves existing score>0 rule,
  // plus disambiguates generic price/cost questions on /system-design-notes)
  const isPricingFollowUpOnNotes =
    intent.id === 'system_design_notes' &&
    /\b(price|cost|fee|fees|pricing|charges|rupees|much)\b/.test(normalized) &&
    !/\binternship\b/.test(normalized) &&
    (context.lastIntentId === 'system_design_notes' ||
      (context.currentPath && context.currentPath.startsWith('/system-design-notes')));

  if (isPricingFollowUpOnNotes) {
    score += 9.5;
    strongMatch = true;
  }

  if (score > 0) {
    const lastIntent = context.lastIntentId
      ? FAQ_INTENTS.find((item) => item.id === context.lastIntentId)
      : null;
    if (
      lastIntent &&
      intent.contextBoostCategories &&
      intent.contextBoostCategories.includes(lastIntent.category)
    ) {
      score += 1.25;
    }
    if (
      context.currentPath &&
      intent.contextBoostPaths &&
      intent.contextBoostPaths.some((p) => context.currentPath.startsWith(p))
    ) {
      score += 1.25;
    }
  }

  return { score, strongMatch };
}

/**
 * Matches a user message locally to the best AlgoMania FAQ intent or returns
 * the helpful unknown-question fallback with support mailto link.
 *
 * @param {string} rawQuery
 * @param {{ lastIntentId?: string|null, currentPath?: string|null }} [context]
 */
export function matchIntent(rawQuery, context = {}) {
  const normalized = normalizeQuery(rawQuery);
  if (!normalized) {
    return {
      ...FALLBACK_RESPONSE,
      confidence: 0,
    };
  }

  const tokens = tokenize(normalized);
  const meaningfulTokens = tokens.filter((t) => !STOPWORDS.has(t) && t.length >= 2);

  // Polite standalone greeting check (does NOT intercept real questions like "hi what is internship price")
  if (meaningfulTokens.length > 0 && meaningfulTokens.every((t) => GREETING_WORDS.has(t))) {
    if (context.appShell) {
      return {
        intentId: 'greeting',
        category: 'general',
        isFallback: false,
        confidence: 1,
        answer:
          "Hello! 👋 I'm the AlgoMania Assistant. Ask me about algorithm visualizations, interactive labs, certificate verification, or support.",
        actions: [
          { label: 'Explore Algorithms', href: '/algorithms' },
          { label: 'Verify Certificate', href: '/certificates/verify' },
        ],
        followUps: [
          'What is the DSA Visualizer?',
          'How can I verify my certificate?',
          'How do I contact support?',
        ],
      };
    }
    return {
      intentId: 'greeting',
      category: 'general',
      isFallback: false,
      confidence: 1,
      answer:
        "Hello! 👋 I'm the AlgoMania Assistant. Ask me about our ₹99 engineering internships, certificate verification, the DSA Visualizer, or the ₹15 System Design Notes Playbook — or pick a topic below.",
      actions: [
        { label: 'Explore Algorithms', href: '/algorithms' },
        { label: 'Internships', href: '/internships' },
      ],
      followUps: [
        'What is the internship price?',
        'How can I verify my certificate?',
        'What are System Design Notes?',
      ],
    };
  }

  // Polite standalone gratitude check
  if (meaningfulTokens.length > 0 && meaningfulTokens.every((t) => THANKS_WORDS.has(t))) {
    return {
      intentId: 'thanks',
      category: 'general',
      isFallback: false,
      confidence: 1,
      answer:
        "You're very welcome! If you need anything else while exploring AlgoMania — from DSA visualizers to internships or certificates — just ask.",
      actions: [],
      followUps: context.appShell
        ? ['What is the DSA Visualizer?', 'How do I contact support?']
        : [
            'What is the DSA Visualizer?',
            'What are System Design Notes?',
            'How do I contact support?',
          ],
    };
  }

  let bestIntent = null;
  let bestScore = 0;
  let bestStrong = false;

  for (const intent of FAQ_INTENTS) {
    // Guard: unrelated product/system-design questions ("download certificate", "cold email", "design whatsapp app")
    // must not accidentally match android_app_download unless explicitly asking about Android/Play Store/iOS app.
    if (intent.id === 'android_app_download') {
      const explicitMobileStoreSignal =
        /\b(play\s*store|playstore|google\s*play|android|apk|iphone|ios|app\s*store|algomania\s*(ka\s*)?app|download\s+(the\s+)?(algomania\s+)?app|mobile\s+app|phone\s+(me|mein)\s+app|app\s+kaise|app\s+kahan|app\s+milega|app\s+hai\s+kya|app\s+link|get\s+(the\s+)?(algomania\s+)?app)\b/i.test(
          normalized
        );
      const asksUnrelatedDesignOrResource =
        /\b(certificate|cert|system design|notes|pdf|cold email|tracker|xlsx|webinar|meeting|whatsapp|twitter|instagram|uber|netflix|design\s+(a|an)\b)\b/i.test(
          normalized
        );
      if (asksUnrelatedDesignOrResource || !explicitMobileStoreSignal) {
        continue;
      }
    }

    const { score, strongMatch } = scoreIntent(intent, normalized, tokens, meaningfulTokens, context);
    if (score > bestScore) {
      bestScore = score;
      bestIntent = intent;
      bestStrong = strongMatch;
    }
  }

  // Require clear signal threshold so off-topic/unknown questions reliably hit fallback
  const threshold = bestStrong ? 4 : 4.2;
  if (!bestIntent || bestScore < threshold) {
    if (context.appShell) {
      return {
        ...FALLBACK_RESPONSE,
        followUps: [
          'What is the DSA Visualizer?',
          'How can I verify my certificate?',
          'How do I contact support?',
        ],
        confidence: 0,
      };
    }
    return {
      ...FALLBACK_RESPONSE,
      confidence: 0,
    };
  }

  if (context.appShell) {
    if (bestIntent.id === 'android_app_download') {
      return {
        intentId: 'android_app_download',
        category: 'general',
        isFallback: false,
        confidence: Math.min(1, Number((bestScore / 20).toFixed(2))),
        answer:
          'You are currently using the AlgoMania Android app! On iPhone or iPad, AlgoMania is available via the website browser (there is no iOS App Store app).',
        actions: [{ label: 'Explore Algorithms Catalog', href: '/algorithms' }],
        followUps: [
          'What is the DSA Visualizer?',
          'How can I verify my certificate?',
          'How do I contact support?',
        ],
      };
    }

    const appBlockedIntents = new Set([
      'internship_price',
      'internships_overview',
      'system_design_notes',
      'payment_support',
    ]);
    if (appBlockedIntents.has(bestIntent.id)) {
      return {
        intentId: bestIntent.id,
        category: bestIntent.category,
        isFallback: false,
        confidence: Math.min(1, Number((bestScore / 20).toFixed(2))),
        answer: APP_UNAVAILABLE_NOTICE,
        actions:
          bestIntent.id === 'payment_support'
            ? [{ label: 'Email Support Team', href: SUPPORT_MAILTO, external: true }]
            : [{ label: 'Explore Algorithms Catalog', href: '/algorithms' }],
        followUps: [
          'What is the DSA Visualizer?',
          'How can I verify my certificate?',
          'How do I contact support?',
        ],
      };
    }

    const sanitizedAnswer =
      bestIntent.id === 'what_is_algomania'
        ? 'AlgoMania is an interactive computer science and engineering learning platform built for students, developers, and interview candidates. Explore step-by-step DSA visualizations, distributed systems labs, coding challenges, and certificate verification.'
        : bestIntent.id === 'certificate_how_to_get'
        ? 'Solve unique algorithmic challenges in the Competitions Arena to unlock Bronze (20 problems), Silver (100 problems), and Gold (200 problems) milestones. Open My Certificates to preview your credential, copy a verification URL, or download your official PDF.'
        : bestIntent.answer;

    const filteredActions = (bestIntent.actions || []).filter(
      (a) => a.href !== '/internships/apply'
    );
    const filteredFollowUps = (bestIntent.followUps || []).filter(
      (f) => !/price|system design notes|razorpay|payment/i.test(f)
    );

    return {
      intentId: bestIntent.id,
      category: bestIntent.category,
      isFallback: false,
      confidence: Math.min(1, Number((bestScore / 20).toFixed(2))),
      answer: sanitizedAnswer,
      actions: filteredActions,
      followUps: filteredFollowUps,
    };
  }

  return {
    intentId: bestIntent.id,
    category: bestIntent.category,
    isFallback: false,
    confidence: Math.min(1, Number((bestScore / 20).toFixed(2))),
    answer: bestIntent.answer,
    actions: bestIntent.actions || [],
    followUps: bestIntent.followUps || [],
  };
}
