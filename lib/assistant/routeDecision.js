/**
 * Deterministic Multi-Signal Assistant Routing & Input Sanitization
 * Separates verified local website FAQs (System A) from Lab-Aware AI (System B)
 * and General Technical AI (System C), preventing false-positive local matches.
 */

import { retrieveLabContext } from './labContextRetriever.js';

export const SYSTEM_ROUTES = Object.freeze({
  LOCAL_FAQ: 'LOCAL_FAQ',
  LAB_AI: 'LAB_AI',
  GENERAL_AI: 'GENERAL_AI',
});

export const MAX_MESSAGE_CHARS = 500;
export const MAX_HISTORY_MESSAGES = 6;

const ALLOWED_HISTORY_ROLES = new Set(['user', 'assistant']);

// Broad catalog/lab FAQ intents: stay local only for product-overview / navigation queries,
// never swallow deep conceptual, code-generation, or simulation-mechanics questions.
const BROAD_LAB_FAQ_IDS = new Set([
  'dsa_visualizer',
  'algorithms_catalog',
  'kafka_lab',
]);

// Website FAQ intents (categories A–F) that should remain local unless the query clearly
// asks a general technical question that happened to match weakly.
const WEBSITE_PRODUCT_KEYWORDS = [
  'algomania',
  'internship',
  'internships',
  'certificate',
  'certificates',
  'verify',
  'verification',
  'support',
  'contact',
  'email',
  'founder',
  'owner',
  'privacy',
  'refund',
  'terms',
  'webinar',
  'webinars',
  'automation academy',
  'system design notes',
  'notes',
  'price',
  'cost',
  'fee',
  'pricing',
  'rupee',
  'rs',
  '99',
  '199',
  'play store',
  'playstore',
  'google play',
  'android app',
  'iphone app',
  'ios app',
  'algomania app',
];

const GENERAL_CONCEPTUAL_PATTERNS = [
  /\bwrite\s+.+\s+in\s+(python|java|c\+\+|cpp|javascript|js|typescript|ts|go|rust)\b/i,
  /\b(code|implement|implementation|pseudocode|snippet)\s+(for|of|in)\b/i,
  /\bdifference\s+between\b/i,
  /\bversus\b|\bvs\.?\b/i,
  /\bhow\s+does\s+(a|an|the)?\s*[a-z0-9_+\- ]+\s+work\b/i,
  /\bexplain\s+(the\s+)?(architecture|internals|concept|algorithm|protocol|working|rotation|rotations|indexing|sharding)\b/i,
  /\bwhat\s+happens\s+when\b/i,
  /\bdoes\s+algomania\s+(have|support|implement|include)\b/i,
  /\b(kubernetes|docker|tcp|udp|microservices|database index|b-tree|b\+ tree|sql|nosql|cap theorem|consistent hashing|load balancer|http|https|dns|os|operating system|virtual memory|deadlock|mutex|semaphore|react|next\.js)\b/i,
];

const LAB_NAVIGATION_OVERVIEW_PATTERNS = [
  /^(what\s+is|show\s+me|open|where\s+is|tell\s+me\s+about)\s+(the\s+)?(dsa\s+visualizer|algomania\s+visualizer|kafka\s+lab(\s+in\s+algomania)?|algomania\s+kafka\s+lab|sorting\s+visualizer|algorithms?\s+(catalog|list|supported))\??$/i,
  /^explore\s+(dsa\s+visualizer|kafka\s+lab|algorithms)$/i,
  /^(how\s+many|what)\s+algorithms\s+(are\s+)?(supported|available|in\s+algomania)\??$/i,
  /^is\s+the\s+visualizer\s+free\??$/i,
];

/**
 * Normalizes and sanitizes a Next.js route path context string.
 */
export function sanitizeRoutePath(pathname) {
  if (typeof pathname !== 'string') return '/';
  const cleaned = pathname.trim().split('?')[0].split('#')[0];
  if (!cleaned.startsWith('/')) return '/';
  return cleaned.slice(0, 120).replace(/[^a-zA-Z0-9/_-]/g, '') || '/';
}

/**
 * Sanitizes client-supplied conversation history:
 * - Only accepts 'user' and 'assistant' roles (strips system/developer/tool).
 * - Clamps history count and per-message length.
 */
export function sanitizeConversationHistory(
  history,
  { maxMessages = MAX_HISTORY_MESSAGES, maxCharsPerMessage = MAX_MESSAGE_CHARS } = {}
) {
  if (!Array.isArray(history)) return [];

  const sanitized = [];
  for (const item of history) {
    if (!item || typeof item !== 'object') continue;
    const rawRole = typeof item.role === 'string'
      ? item.role
      : typeof item.sender === 'string'
        ? item.sender
        : '';
    const role = rawRole.toLowerCase().trim();
    if (!ALLOWED_HISTORY_ROLES.has(role)) continue;

    const rawText = typeof item.content === 'string'
      ? item.content
      : typeof item.text === 'string'
        ? item.text
        : '';
    const content = rawText.trim().slice(0, maxCharsPerMessage);
    if (!content) continue;

    sanitized.push({ role, content });
  }

  return sanitized.slice(-maxMessages);
}

function hasAnyKeyword(textLower, keywords) {
  return keywords.some((kw) => textLower.includes(kw));
}

function matchesAnyPattern(text, patterns) {
  return patterns.some((re) => re.test(text));
}

/**
 * Decides deterministically whether a user query should stay local (System A),
 * invoke Lab-Aware Groq AI (System B), or invoke General Tech Groq AI (System C).
 */
export function decideAssistantRoute(query, localReply, context = {}) {
  const text = typeof query === 'string' ? query.trim() : '';
  const textLower = text.toLowerCase();
  const currentPath = sanitizeRoutePath(context.currentPath || '/');
  const history = sanitizeConversationHistory(context.history || []);
  const lastReplySource = context.lastReplySource || null;

  if (!text) {
    return {
      destination: SYSTEM_ROUTES.LOCAL_FAQ,
      useGroq: false,
      needsLabContext: false,
      preserveLocalFaq: true,
      detectedDomain: null,
      reason: 'empty_query',
    };
  }

  const labLookup = retrieveLabContext({
    query: text,
    currentPath,
    history,
  });

  const aiTarget = labLookup.matched ? SYSTEM_ROUTES.LAB_AI : SYSTEM_ROUTES.GENERAL_AI;
  const intentId = localReply?.intentId || null;
  const confidence = typeof localReply?.confidence === 'number' ? localReply.confidence : 0;
  const isFallback = !localReply || Boolean(localReply.isFallback);

  const hasWebsiteProductTerms = hasAnyKeyword(textLower, WEBSITE_PRODUCT_KEYWORDS);
  const looksConceptualOrCode = matchesAnyPattern(text, GENERAL_CONCEPTUAL_PATTERNS);
  const looksLikeLabOverview = matchesAnyPattern(text, LAB_NAVIGATION_OVERVIEW_PATTERNS);

  // Follow-up heuristic: short question continuing a Groq AI turn when not asking a website FAQ
  const isShortFollowUp =
    lastReplySource === 'groq' &&
    text.split(/\s+/).length <= 8 &&
    !hasWebsiteProductTerms &&
    confidence < 0.72;

  // 1. Local fallback -> always escalate to AI (System B if lab context hit, else System C)
  if (isFallback) {
    return {
      destination: aiTarget,
      useGroq: true,
      needsLabContext: labLookup.matched,
      preserveLocalFaq: false,
      detectedDomain: labLookup.primaryDomain,
      reason: labLookup.matched ? 'fallback_to_lab_ai' : 'fallback_to_general_ai',
    };
  }

  // 2. Short follow-up after an AI turn
  if (isShortFollowUp && (!intentId || BROAD_LAB_FAQ_IDS.has(intentId) || confidence < 0.65)) {
    return {
      destination: aiTarget,
      useGroq: true,
      needsLabContext: labLookup.matched,
      preserveLocalFaq: false,
      detectedDomain: labLookup.primaryDomain,
      reason: 'ai_conversational_followup',
    };
  }

  // 3. Broad lab/catalog intents should handle pure tool-overview questions locally,
  //    but escalate conceptual/mechanics/comparison/availability questions to Lab-Aware AI.
  if (BROAD_LAB_FAQ_IDS.has(intentId)) {
    if (looksLikeLabOverview) {
      return {
        destination: SYSTEM_ROUTES.LOCAL_FAQ,
        useGroq: false,
        needsLabContext: false,
        preserveLocalFaq: true,
        detectedDomain: labLookup.primaryDomain,
        reason: 'broad_lab_overview_local',
      };
    }

    return {
      destination: SYSTEM_ROUTES.LAB_AI,
      useGroq: true,
      needsLabContext: true,
      preserveLocalFaq: false,
      detectedDomain: labLookup.primaryDomain,
      reason: 'conceptual_lab_question_escalated',
    };
  }

  // 3b. Lab/feature availability, conceptual, or explanation questions mentioning "AlgoMania"
  //     (e.g., "Does AlgoMania have AVL rotations?", "Explain Doubly Linked List in AlgoMania")
  if (
    labLookup.matched &&
    !looksLikeLabOverview &&
    confidence < 0.72 &&
    /\b(have|support|implement|include|available|rotations?|redis|sudoku|rabin|explain|compare|describe|work|works|complexity|collision|collisions)\b/i.test(text) &&
    !/\b(internship|certificate|contact|price|fee|cost|webinar|privacy|refund|system design notes)\b/i.test(textLower)
  ) {
    return {
      destination: SYSTEM_ROUTES.LAB_AI,
      useGroq: true,
      needsLabContext: true,
      preserveLocalFaq: false,
      detectedDomain: labLookup.primaryDomain,
      reason: 'lab_capability_disclosure_question',
    };
  }

  // 4. General technical / code queries that weakly hit an unrelated FAQ (e.g., internship_price)
  if (looksConceptualOrCode && !hasWebsiteProductTerms && confidence < 0.8) {
    return {
      destination: aiTarget,
      useGroq: true,
      needsLabContext: labLookup.matched,
      preserveLocalFaq: false,
      detectedDomain: labLookup.primaryDomain,
      reason: 'conceptual_question_over_weak_faq',
    };
  }

  // 5. Low-confidence non-website accidental match guard
  if (confidence < 0.45 && !hasWebsiteProductTerms && intentId !== 'greeting' && intentId !== 'thanks_closing') {
    return {
      destination: aiTarget,
      useGroq: true,
      needsLabContext: labLookup.matched,
      preserveLocalFaq: false,
      detectedDomain: labLookup.primaryDomain,
      reason: 'low_confidence_non_website_match',
    };
  }

  // 6. Verified Local Website FAQ (System A)
  return {
    destination: SYSTEM_ROUTES.LOCAL_FAQ,
    useGroq: false,
    needsLabContext: false,
    preserveLocalFaq: true,
    detectedDomain: labLookup.primaryDomain,
    reason: `verified_local_faq:${intentId || 'matched'}`,
  };
}

/**
 * Convenience wrapper returning routing decision with explicit `useGroq` flag.
 */
export function shouldUseGroq(query, localReply, context = {}) {
  return decideAssistantRoute(query, localReply, context);
}
