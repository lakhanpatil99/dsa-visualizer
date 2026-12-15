/**
 * AlgoMania Assistant Server Endpoint — POST /api/assistant/chat
 *
 * Bridges client assistant fallback/technical questions to Groq (`openai/gpt-oss-120b`
 * by default via process.env.GROQ_MODEL), grounded with verified repository lab facts.
 *
 * Deployment Note (Rate Limiting):
 * Reuses `lib/rateLimit.js` (`checkRateLimit` + `getRateLimitClientKey`), which stores
 * sliding-window buckets in an in-memory Map per warm serverless instance. Across scaled
 * Vercel instances, enforcement is per-instance rather than globally shared (Redis/KV is
 * intentionally excluded from Phase 2).
 */

import { checkRateLimit, getRateLimitClientKey } from '../../../lib/rateLimit.js';
import { retrieveLabContext } from '../../../lib/assistant/labContextRetriever.js';
import {
  MAX_HISTORY_MESSAGES,
  MAX_MESSAGE_CHARS,
  sanitizeConversationHistory,
  sanitizeRoutePath,
} from '../../../lib/assistant/routeDecision.js';
import { buildAssistantMessages } from '../../../lib/assistant/systemPrompt.js';
import { GROQ_ERROR_CODES, requestGroqCompletion } from '../../../lib/assistant/groqClient.js';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '16kb',
    },
  },
};

const MAX_BODY_BYTES = 16 * 1024;
const ASSISTANT_RATE_LIMIT_MAX = 12;
const ASSISTANT_RATE_LIMIT_WINDOW_MS = 60 * 1000;

export const FRIENDLY_ERROR_MESSAGES = Object.freeze({
  RATE_LIMITED:
    "Ohh buddy! 😅 Looks like too many learners are talking to me right now. My AI capacity is temporarily busy. Don't worry, I'm still available for AlgoMania FAQs. Let's continue learning!",
  QUOTA_EXHAUSTED:
    "Ohh buddy! 😅 My AI study capacity is temporarily busy right now. Don't worry, you can still ask any AlgoMania website FAQ or explore our interactive labs while we continue learning!",
  TIMEOUT:
    "That took a bit longer than expected! Feel free to try again, or ask me any AlgoMania website question right away.",
  MISSING_API_KEY:
    'Sorry! My AI learning mode is temporarily unavailable. You can still explore all existing AlgoMania topics and suggested questions.',
  NETWORK_ERROR:
    "Ah, my AI connection hit a quick bump. Try again in a bit — I'm still right here for all AlgoMania website guides and lab links!",
});

function extractHost(urlString) {
  if (!urlString || typeof urlString !== 'string') return '';
  try {
    return new URL(urlString).host.toLowerCase();
  } catch {
    return '';
  }
}

/**
 * Validates browser Origin/Referer headers when present against trusted request hosts.
 * Note: Origin checks guard against casual cross-site browser requests, not identity auth.
 */
export function isAllowedRequestOrigin(req) {
  const originHeader = req?.headers?.origin;
  const refererHeader = req?.headers?.referer;

  if (originHeader === 'null') return false;

  const allowedHosts = new Set();
  const reqHost = String(req?.headers?.['x-forwarded-host'] || req?.headers?.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (reqHost) allowedHosts.add(reqHost);

  if (process.env.APP_BASE_URL) {
    const baseHost = extractHost(process.env.APP_BASE_URL);
    if (baseHost) allowedHosts.add(baseHost);
  }
  if (process.env.VERCEL_URL) {
    allowedHosts.add(String(process.env.VERCEL_URL).trim().toLowerCase());
  }

  if (originHeader) {
    const originHost = extractHost(originHeader);
    if (!originHost) return false;
    if (allowedHosts.size === 0) return false;
    return allowedHosts.has(originHost);
  }

  if (refererHeader) {
    const refererHost = extractHost(refererHeader);
    if (!refererHost) return false;
    if (allowedHosts.size === 0) return false;
    return allowedHosts.has(refererHost);
  }

  return true;
}

function getFriendlyReplyForGroqError(errorCode) {
  switch (errorCode) {
    case GROQ_ERROR_CODES.RATE_LIMITED:
      return FRIENDLY_ERROR_MESSAGES.RATE_LIMITED;
    case GROQ_ERROR_CODES.QUOTA_EXHAUSTED:
      return FRIENDLY_ERROR_MESSAGES.QUOTA_EXHAUSTED;
    case GROQ_ERROR_CODES.TIMEOUT:
      return FRIENDLY_ERROR_MESSAGES.TIMEOUT;
    case GROQ_ERROR_CODES.MISSING_API_KEY:
    case GROQ_ERROR_CODES.AUTH_FAILED:
      return FRIENDLY_ERROR_MESSAGES.MISSING_API_KEY;
    default:
      return FRIENDLY_ERROR_MESSAGES.NETWORK_ERROR;
  }
}

export function createAssistantChatHandler({
  completionFn = requestGroqCompletion,
  rateLimiterFn = checkRateLimit,
  clientKeyFn = getRateLimitClientKey,
} = {}) {
  return async function assistantChatHandler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return res.status(405).json({
        ok: false,
        errorCode: 'METHOD_NOT_ALLOWED',
        reply: FRIENDLY_ERROR_MESSAGES.NETWORK_ERROR,
        source: 'fallback',
      });
    }

    if (!isAllowedRequestOrigin(req)) {
      return res.status(403).json({
        ok: false,
        errorCode: 'FORBIDDEN_ORIGIN',
        reply: FRIENDLY_ERROR_MESSAGES.MISSING_API_KEY,
        source: 'fallback',
      });
    }

    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({
        ok: false,
        errorCode: 'INVALID_BODY',
        reply: 'Please send a valid question message.',
        source: 'fallback',
      });
    }

    try {
      const approxBytes = Buffer.byteLength(JSON.stringify(body), 'utf8');
      if (approxBytes > MAX_BODY_BYTES) {
        return res.status(413).json({
          ok: false,
          errorCode: 'PAYLOAD_TOO_LARGE',
          reply: 'That request payload is too large. Please keep your question concise.',
          source: 'fallback',
        });
      }
    } catch {
      return res.status(400).json({
        ok: false,
        errorCode: 'INVALID_BODY',
        reply: 'Please send a valid question message.',
        source: 'fallback',
      });
    }

    if (typeof body.message !== 'string') {
      return res.status(400).json({
        ok: false,
        errorCode: 'INVALID_MESSAGE',
        reply: 'Please enter a valid text question.',
        source: 'fallback',
      });
    }

    const message = body.message.trim();
    if (!message) {
      return res.status(400).json({
        ok: false,
        errorCode: 'EMPTY_MESSAGE',
        reply: 'Please enter a question before submitting.',
        source: 'fallback',
      });
    }

    if (message.length > MAX_MESSAGE_CHARS) {
      return res.status(400).json({
        ok: false,
        errorCode: 'MESSAGE_TOO_LONG',
        reply: `Please keep your question within ${MAX_MESSAGE_CHARS} characters so I can answer clearly.`,
        source: 'fallback',
      });
    }

    const clientKey = clientKeyFn(req);
    const rate = rateLimiterFn({
      key: `assistant:${clientKey}`,
      maxRequests: ASSISTANT_RATE_LIMIT_MAX,
      windowMs: ASSISTANT_RATE_LIMIT_WINDOW_MS,
    });

    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSeconds || 10));
      return res.status(429).json({
        ok: false,
        errorCode: GROQ_ERROR_CODES.RATE_LIMITED,
        reply: FRIENDLY_ERROR_MESSAGES.RATE_LIMITED,
        source: 'fallback',
      });
    }

    const currentPath = sanitizeRoutePath(body.currentPath);
    const history = sanitizeConversationHistory(body.history, {
      maxMessages: MAX_HISTORY_MESSAGES,
      maxCharsPerMessage: MAX_MESSAGE_CHARS,
    });

    const labContext = retrieveLabContext({
      query: message,
      currentPath,
      history,
    });

    const messages = buildAssistantMessages({
      userMessage: message,
      history,
      currentPath,
      labContext,
    });

    const completion = await completionFn({ messages });

    if (!completion.ok) {
      if (completion.retryAfterSeconds) {
        res.setHeader('Retry-After', String(completion.retryAfterSeconds));
      }
      return res.status(completion.httpStatus || 502).json({
        ok: false,
        errorCode: completion.errorCode || GROQ_ERROR_CODES.UPSTREAM_ERROR,
        reply: getFriendlyReplyForGroqError(completion.errorCode),
        source: 'fallback',
      });
    }

    return res.status(200).json({
      ok: true,
      reply: completion.content,
      source: 'groq',
      model: completion.model,
      labGrounded: Boolean(labContext.matched),
      detectedDomain: labContext.primaryDomain || null,
    });
  };
}

export default createAssistantChatHandler();
