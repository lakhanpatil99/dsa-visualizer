/**
 * Server-Only Groq Chat Completions Client
 * Target model default: openai/gpt-oss-120b (configurable via process.env.GROQ_MODEL).
 * Strictly executes on the server; never imports or exposes credentials to client bundles.
 */

export const GROQ_CHAT_COMPLETIONS_URL = 'https://api.groq.com/openai/v1/chat/completions';
export const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';
export const DEFAULT_GROQ_TIMEOUT_MS = 8500;
export const DEFAULT_MAX_COMPLETION_TOKENS = 1400;

export const GROQ_ERROR_CODES = Object.freeze({
  MISSING_API_KEY: 'MISSING_API_KEY',
  RATE_LIMITED: 'RATE_LIMITED',
  QUOTA_EXHAUSTED: 'QUOTA_EXHAUSTED',
  TIMEOUT: 'TIMEOUT',
  NETWORK_ERROR: 'NETWORK_ERROR',
  AUTH_FAILED: 'AUTH_FAILED',
  INVALID_RESPONSE: 'INVALID_RESPONSE',
  EMPTY_COMPLETION: 'EMPTY_COMPLETION',
  UPSTREAM_ERROR: 'UPSTREAM_ERROR',
  ABORTED: 'ABORTED',
});

/**
 * Strips any accidental <think>...</think> reasoning tags as defense-in-depth
 * even when reasoning_format: 'hidden' is active.
 */
export function stripReasoningMarkup(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim();
}

function parseRetryAfterHeader(headers) {
  if (!headers || typeof headers.get !== 'function') return null;
  const raw = headers.get('retry-after');
  if (!raw) return null;
  const seconds = Number.parseInt(raw, 10);
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds, 120);
  return null;
}

function classifyHttpError(status, bodyJson, headers) {
  const errMsg = String(bodyJson?.error?.message || '').toLowerCase();
  const errCode = String(bodyJson?.error?.code || bodyJson?.error?.type || '').toLowerCase();

  if (status === 401 || status === 403) {
    return { errorCode: GROQ_ERROR_CODES.AUTH_FAILED, httpStatus: 502, retryAfterSeconds: null };
  }

  if (status === 429) {
    const isQuota =
      errCode.includes('quota') ||
      errMsg.includes('quota') ||
      errMsg.includes('credit') ||
      errMsg.includes('billing') ||
      errCode.includes('insufficient_quota');
    return {
      errorCode: isQuota ? GROQ_ERROR_CODES.QUOTA_EXHAUSTED : GROQ_ERROR_CODES.RATE_LIMITED,
      httpStatus: 429,
      retryAfterSeconds: parseRetryAfterHeader(headers) || 20,
    };
  }

  return {
    errorCode: GROQ_ERROR_CODES.UPSTREAM_ERROR,
    httpStatus: status >= 500 ? 502 : 500,
    retryAfterSeconds: null,
  };
}

/**
 * Calls Groq OpenAI-compatible Chat Completions endpoint once with bounded timeout.
 * Zero automatic retries to avoid retry storms on 400/401/429/timeout failures.
 */
export async function requestGroqCompletion({
  messages,
  model = process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL,
  apiKey = process.env.GROQ_API_KEY,
  timeoutMs = DEFAULT_GROQ_TIMEOUT_MS,
  maxCompletionTokens = DEFAULT_MAX_COMPLETION_TOKENS,
  reasoningEffort = 'low',
  reasoningFormat = 'hidden',
  temperature = 0.4,
  fetchImpl = globalThis.fetch,
  signal: externalSignal,
} = {}) {
  if (typeof window !== 'undefined') {
    throw new Error('groqClient must only run on the server');
  }

  const trimmedKey = typeof apiKey === 'string' ? apiKey.trim() : '';
  if (!trimmedKey) {
    return {
      ok: false,
      errorCode: GROQ_ERROR_CODES.MISSING_API_KEY,
      httpStatus: 503,
      retryAfterSeconds: null,
    };
  }

  if (typeof fetchImpl !== 'function') {
    return {
      ok: false,
      errorCode: GROQ_ERROR_CODES.NETWORK_ERROR,
      httpStatus: 502,
      retryAfterSeconds: null,
    };
  }

  const resolvedModel = typeof model === 'string' && model.trim() ? model.trim() : DEFAULT_GROQ_MODEL;
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      return {
        ok: false,
        errorCode: GROQ_ERROR_CODES.ABORTED,
        httpStatus: 499,
        retryAfterSeconds: null,
      };
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, Math.max(1000, Number(timeoutMs) || DEFAULT_GROQ_TIMEOUT_MS));

  try {
    const response = await fetchImpl(GROQ_CHAT_COMPLETIONS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${trimmedKey}`,
      },
      body: JSON.stringify({
        model: resolvedModel,
        messages,
        max_completion_tokens: maxCompletionTokens,
        temperature,
        reasoning_effort: reasoningEffort,
        reasoning_format: reasoningFormat,
      }),
      signal: controller.signal,
    });

    let data = null;
    try {
      data = await response.json();
    } catch {
      return {
        ok: false,
        errorCode: response.ok ? GROQ_ERROR_CODES.INVALID_RESPONSE : GROQ_ERROR_CODES.UPSTREAM_ERROR,
        httpStatus: 502,
        retryAfterSeconds: null,
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        ...classifyHttpError(response.status, data, response.headers),
      };
    }

    const choices = data?.choices;
    if (!Array.isArray(choices) || choices.length === 0 || !choices[0]?.message) {
      return {
        ok: false,
        errorCode: GROQ_ERROR_CODES.INVALID_RESPONSE,
        httpStatus: 502,
        retryAfterSeconds: null,
      };
    }

    const rawContent = choices[0].message.content;
    const cleanedContent = stripReasoningMarkup(rawContent);
    if (!cleanedContent) {
      return {
        ok: false,
        errorCode: GROQ_ERROR_CODES.EMPTY_COMPLETION,
        httpStatus: 502,
        retryAfterSeconds: null,
      };
    }

    return {
      ok: true,
      content: cleanedContent,
      model: typeof data.model === 'string' ? data.model : resolvedModel,
      usage: data.usage || null,
    };
  } catch (err) {
    if (timedOut) {
      return {
        ok: false,
        errorCode: GROQ_ERROR_CODES.TIMEOUT,
        httpStatus: 504,
        retryAfterSeconds: null,
      };
    }
    if (err?.name === 'AbortError' || externalSignal?.aborted) {
      return {
        ok: false,
        errorCode: GROQ_ERROR_CODES.ABORTED,
        httpStatus: 499,
        retryAfterSeconds: null,
      };
    }
    return {
      ok: false,
      errorCode: GROQ_ERROR_CODES.NETWORK_ERROR,
      httpStatus: 502,
      retryAfterSeconds: null,
    };
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}
