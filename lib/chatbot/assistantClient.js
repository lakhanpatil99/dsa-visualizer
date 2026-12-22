/**
 * Browser Client Adapter for AlgoMania Assistant AI Mode
 * Communicates strictly with the internal Next.js endpoint POST /api/assistant/chat.
 * Never contacts external AI providers or references server secrets.
 */

import {
  MAX_HISTORY_MESSAGES,
  MAX_MESSAGE_CHARS,
  sanitizeConversationHistory,
  sanitizeRoutePath,
} from '../assistant/routeDecision.js';
import { isAppShellClient } from '../platform/appShell.js';

export const ASSISTANT_CHAT_ENDPOINT = '/api/assistant/chat';

export const CLIENT_FALLBACK_MESSAGES = Object.freeze({
  RATE_LIMITED:
    "Ohh buddy! 😅 Looks like too many learners are talking to me right now. My AI capacity is temporarily busy. Don't worry, I'm still available for AlgoMania FAQs. Let's continue learning!",
  TIMEOUT:
    "That took a bit longer than expected! Feel free to try again, or ask me any AlgoMania website question right away.",
  MISSING_API_KEY:
    'Sorry! My AI learning mode is temporarily unavailable. You can still explore all existing AlgoMania topics and suggested questions.',
  NETWORK_ERROR:
    "Ah, my AI connection hit a quick bump. Try again in a bit — I'm still right here for all AlgoMania website guides and lab links!",
});

const APP_FALLBACK_OVERRIDES = Object.freeze({
  TIMEOUT:
    "That took a bit longer than expected! Feel free to try again, or ask me any AlgoMania learning question right away.",
  NETWORK_ERROR:
    "Ah, my AI connection hit a quick bump. Try again in a bit — I'm still right here for all AlgoMania guides and lab links!",
});

function getClientFallbackMessage(key) {
  if (isAppShellClient() && APP_FALLBACK_OVERRIDES[key]) {
    return APP_FALLBACK_OVERRIDES[key];
  }
  return CLIENT_FALLBACK_MESSAGES[key];
}

function pickFallbackText(data, status) {
  if (typeof data?.reply === 'string' && data.reply.trim()) {
    return data.reply.trim();
  }
  if (status === 429) return getClientFallbackMessage('RATE_LIMITED');
  if (status === 504) return getClientFallbackMessage('TIMEOUT');
  if (status === 503) return getClientFallbackMessage('MISSING_API_KEY');
  return getClientFallbackMessage('NETWORK_ERROR');
}

/**
 * Requests an AI-assisted answer from POST /api/assistant/chat.
 */
export async function requestAssistantAiReply({
  message,
  history = [],
  currentPath = '/',
  signal,
  fetchImpl = globalThis.fetch,
} = {}) {
  const cleanedMessage = typeof message === 'string' ? message.trim().slice(0, MAX_MESSAGE_CHARS) : '';
  if (!cleanedMessage) {
    return {
      ok: false,
      aborted: false,
      errorCode: 'EMPTY_MESSAGE',
      reply: 'Please enter a question so I can help!',
      source: 'fallback',
    };
  }

  if (typeof fetchImpl !== 'function') {
    return {
      ok: false,
      aborted: false,
      errorCode: 'NETWORK_ERROR',
      reply: getClientFallbackMessage('NETWORK_ERROR'),
      source: 'fallback',
    };
  }

  const payload = {
    message: cleanedMessage,
    history: sanitizeConversationHistory(history, {
      maxMessages: MAX_HISTORY_MESSAGES,
      maxCharsPerMessage: MAX_MESSAGE_CHARS,
    }),
    currentPath: sanitizeRoutePath(currentPath),
  };

  try {
    const response = await fetchImpl(ASSISTANT_CHAT_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal,
    });

    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (!response.ok || !data?.ok || typeof data.reply !== 'string' || !data.reply.trim()) {
      return {
        ok: false,
        aborted: false,
        errorCode: data?.errorCode || `HTTP_${response.status}`,
        reply: pickFallbackText(data, response.status),
        source: 'fallback',
      };
    }

    return {
      ok: true,
      aborted: false,
      reply: data.reply.trim(),
      source: data.source || 'groq',
      model: data.model || null,
      labGrounded: Boolean(data.labGrounded),
      detectedDomain: data.detectedDomain || null,
    };
  } catch (err) {
    if (err?.name === 'AbortError' || signal?.aborted) {
      return {
        ok: false,
        aborted: true,
        errorCode: 'ABORTED',
        reply: '',
        source: 'fallback',
      };
    }
    return {
      ok: false,
      aborted: false,
      errorCode: 'NETWORK_ERROR',
      reply: getClientFallbackMessage('NETWORK_ERROR'),
      source: 'fallback',
    };
  }
}
