export const DEFAULT_SPEECH_RATE = 1;
export const SPEECH_RATE_OPTIONS = [0.85, 1, 1.25, 1.5];
export const MAX_SPEECH_CHUNK_LENGTH = 220;

/**
 * Resolve window.speechSynthesis safely without throwing during SSR.
 */
export function getSpeechSynthesisApi(win) {
  const target =
    win !== undefined ? win : typeof window !== 'undefined' ? window : null;
  if (!target || !target.speechSynthesis) return null;

  const synth = target.speechSynthesis;
  if (typeof synth.speak !== 'function' || typeof synth.cancel !== 'function') {
    return null;
  }
  return synth;
}

/**
 * Resolve window.SpeechSynthesisUtterance safely without throwing during SSR.
 */
export function getSpeechUtteranceConstructor(win) {
  const target =
    win !== undefined ? win : typeof window !== 'undefined' ? window : null;
  if (!target) return null;

  const ctor = target.SpeechSynthesisUtterance;
  return typeof ctor === 'function' ? ctor : null;
}

/**
 * Clamp speech rate within safe Web Speech bounds.
 */
export function clampSpeechRate(rate) {
  const numeric = Number(rate);
  if (!Number.isFinite(numeric)) return DEFAULT_SPEECH_RATE;
  return Math.min(2, Math.max(0.5, Number(numeric.toFixed(2))));
}

/**
 * Clean Markdown, UI arrows, emojis, and formatting markers so spoken output
 * sounds natural while preserving sentence order and punctuation.
 */
export function normalizeTextForSpeech(rawText) {
  if (typeof rawText !== 'string') return '';
  let text = rawText.trim();
  if (!text) return '';

  // Remove code fence delimiters while preserving inner text
  text = text.replace(/```[^\n]*\n?/g, '');
  text = text.replace(/`([^`]*)`/g, '$1');

  // Replace Markdown links [label](url) with spoken label only
  text = text.replace(/\[([^\]]+)\]\((?:https?:\/\/|mailto:|\/)[^)]+\)/g, '$1');

  // Strip Markdown bold/italic/strikethrough/heading/blockquote markers
  text = text.replace(/^#{1,6}\s+/gm, '');
  text = text.replace(/^>\s?/gm, '');
  text = text.replace(/\*\*([^*]+)\*\*/g, '$1');
  text = text.replace(/__([^_]+)__/g, '$1');
  text = text.replace(/\*([^*]+)\*/g, '$1');
  text = text.replace(/_([^_]+)_/g, '$1');
  text = text.replace(/~~([^~]+)~~/g, '$1');

  // Strip list bullets at line starts
  text = text.replace(/^\s*[-*•]\s+/gm, '');

  // Convert Indian Rupee notation into natural spoken text
  text = text.replace(/₹\s*(\d[\d,]*(?:\.\d+)?)/g, '$1 rupees');
  text = text.replace(/₹/g, 'rupees ');

  // Remove directional UI symbols & pictographs while retaining letters/numbers/punctuation
  text = text.replace(/[→↗←↑↓•·|]/g, ' ');
  text = text.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ');

  // Preserve sentence boundaries across line breaks
  const lines = text
    .split(/\r?\n+/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const normalizedLines = lines.map((line, index) => {
    if (index === lines.length - 1) return line;
    return /[.!?:;]$/.test(line) ? line : `${line}.`;
  });

  return normalizedLines.join(' ').replace(/\s+([,.!?;:])/g, '$1').trim();
}

/**
 * Split long responses at natural sentence/clause boundaries so browser
 * speechSynthesis engines do not prematurely truncate or pause mid-answer.
 */
export function splitSpeechChunks(text, maxLength = MAX_SPEECH_CHUNK_LENGTH) {
  const clean = typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : '';
  if (!clean) return [];
  if (clean.length <= maxLength) return [clean];

  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks = [];
  let current = '';

  const flushCurrent = () => {
    if (current) {
      chunks.push(current.trim());
      current = '';
    }
  };

  for (const sentence of sentences) {
    if (sentence.length <= maxLength) {
      const candidate = current ? `${current} ${sentence}` : sentence;
      if (candidate.length <= maxLength) {
        current = candidate;
      } else {
        flushCurrent();
        current = sentence;
      }
      continue;
    }

    flushCurrent();
    const words = sentence.split(/\s+/);
    let piece = '';
    for (const word of words) {
      if (!piece) {
        if (word.length > maxLength) {
          for (let i = 0; i < word.length; i += maxLength) {
            chunks.push(word.slice(i, i + maxLength));
          }
        } else {
          piece = word;
        }
        continue;
      }

      const nextPiece = `${piece} ${word}`;
      if (nextPiece.length <= maxLength) {
        piece = nextPiece;
      } else {
        chunks.push(piece);
        piece = word;
      }
    }
    if (piece) {
      chunks.push(piece);
    }
  }

  flushCurrent();
  return chunks;
}

/**
 * Extract unique sorted language choices from system SpeechSynthesis voices.
 */
export function getLanguageOptions(voices = []) {
  if (!Array.isArray(voices) || voices.length === 0) return [];
  const seen = new Map();

  let displayNames = null;
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      displayNames = new Intl.DisplayNames(['en'], { type: 'language' });
    }
  } catch {
    displayNames = null;
  }

  for (const voice of voices) {
    const lang = typeof voice?.lang === 'string' ? voice.lang.trim() : '';
    if (!lang || seen.has(lang)) continue;

    let label = lang;
    if (displayNames) {
      try {
        const pretty = displayNames.of(lang);
        if (pretty) label = `${pretty} (${lang})`;
      } catch {
        label = lang;
      }
    }
    seen.set(lang, { code: lang, label });
  }

  return Array.from(seen.values()).sort((a, b) =>
    a.label.localeCompare(b.label)
  );
}

/**
 * Filter available system voices by BCP-47 language code or primary prefix.
 */
export function filterVoicesByLanguage(voices = [], lang = '') {
  if (!Array.isArray(voices) || voices.length === 0) return [];
  const cleanLang = typeof lang === 'string' ? lang.trim().toLowerCase() : '';
  if (!cleanLang || cleanLang === 'auto') return voices;

  const exact = voices.filter(
    (v) => typeof v?.lang === 'string' && v.lang.toLowerCase() === cleanLang
  );
  if (exact.length > 0) return exact;

  const prefix = cleanLang.split('-')[0];
  const prefixMatches = voices.filter(
    (v) =>
      typeof v?.lang === 'string' &&
      v.lang.toLowerCase().split('-')[0] === prefix
  );
  return prefixMatches.length > 0 ? prefixMatches : voices;
}

/**
 * Resolve preferred SpeechSynthesisVoice safely from user selection or language.
 */
export function pickPreferredVoice(voices = [], { voiceURI = '', lang = '' } = {}) {
  if (!Array.isArray(voices) || voices.length === 0) return null;

  if (voiceURI) {
    const exactVoice = voices.find((v) => v?.voiceURI === voiceURI);
    if (exactVoice) return exactVoice;
  }

  const scoped = filterVoicesByLanguage(voices, lang);
  if (scoped.length === 0) return voices[0] || null;

  return scoped.find((v) => v?.default) || scoped[0] || null;
}

/**
 * Create a strictly user-triggered SpeechSynthesis session controller.
 * Nothing plays automatically; callers invoke start() inside user event handlers.
 */
export function createSpeechSession({
  win,
  onStateChange,
  onError,
  onEnd,
} = {}) {
  const synth = getSpeechSynthesisApi(win);
  const UtteranceCtor = getSpeechUtteranceConstructor(win);

  if (!synth || !UtteranceCtor) {
    return {
      supported: false,
      start: () => false,
      stop: () => {},
    };
  }

  let cancelled = true;
  let activeToken = 0;

  const stop = () => {
    cancelled = true;
    activeToken += 1;
    try {
      synth.cancel();
    } catch {
      // Ignore browser SpeechSynthesis cancellation quirks
    }
    onStateChange?.(false);
  };

  const start = ({ text, voice = null, rate = DEFAULT_SPEECH_RATE, lang = '' } = {}) => {
    const normalized = normalizeTextForSpeech(text);
    const chunks = splitSpeechChunks(normalized);

    if (chunks.length === 0) {
      stop();
      return false;
    }

    // Cancel any existing speech before starting the newly requested response
    cancelled = false;
    activeToken += 1;
    const token = activeToken;

    try {
      synth.cancel();
    } catch {
      // Ignore pre-start cancel errors
    }

    onStateChange?.(true);

    const safeRate = clampSpeechRate(rate);
    const resolvedLang = (voice && voice.lang) || (lang && lang !== 'auto' ? lang : '');

    const speakChunkAt = (index) => {
      if (cancelled || token !== activeToken) return;
      if (index >= chunks.length) {
        cancelled = true;
        onStateChange?.(false);
        onEnd?.();
        return;
      }

      try {
        const utterance = new UtteranceCtor(chunks[index]);
        utterance.rate = safeRate;
        if (voice) {
          utterance.voice = voice;
        }
        if (resolvedLang) {
          utterance.lang = resolvedLang;
        }

        utterance.onend = () => {
          if (cancelled || token !== activeToken) return;
          speakChunkAt(index + 1);
        };

        utterance.onerror = (event) => {
          const code = event?.error || 'unknown';
          if (cancelled || token !== activeToken) return;
          if (code === 'canceled' || code === 'interrupted') {
            cancelled = true;
            onStateChange?.(false);
            return;
          }
          cancelled = true;
          onStateChange?.(false);
          onError?.('Unable to play voice response in this browser right now.', code);
        };

        synth.speak(utterance);
      } catch {
        if (token === activeToken) {
          cancelled = true;
          onStateChange?.(false);
          onError?.('Unable to play voice response in this browser right now.', 'speak-failed');
        }
      }
    };

    speakChunkAt(0);
    return true;
  };

  return {
    supported: true,
    start,
    stop,
  };
}
