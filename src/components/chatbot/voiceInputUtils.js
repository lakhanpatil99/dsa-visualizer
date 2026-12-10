export const MAX_VOICE_INPUT_CHARS = 500;

/**
 * Resolve the browser's Web Speech API SpeechRecognition constructor safely.
 * Returns null during SSR or when unsupported.
 */
export function getSpeechRecognitionConstructor(win) {
  const target =
    win !== undefined ? win : typeof window !== 'undefined' ? window : null;
  if (!target) return null;

  const ctor = target.SpeechRecognition || target.webkitSpeechRecognition || null;
  return typeof ctor === 'function' ? ctor : null;
}

/**
 * Convert Web Speech API error codes into calm, actionable user messages.
 */
export function mapSpeechErrorMessage(errorCode) {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access was blocked. Allow microphone permission in your browser settings to use voice input.';
    case 'audio-capture':
      return 'No microphone was found. Connect or enable a microphone and try again.';
    case 'no-speech':
      return 'No speech detected. Tap the mic and speak clearly.';
    case 'network':
      return 'Voice recognition encountered a browser network issue. Please try again or type your message.';
    case 'aborted':
      return '';
    default:
      return 'Voice input could not complete. You can try again or type your message.';
  }
}

/**
 * Partition SpeechRecognitionResultList into finalized and interim transcript strings.
 * Reading from index 0 on each event prevents duplicate words on Android Chrome.
 */
export function extractSpeechTranscript(results) {
  if (!results || typeof results.length !== 'number') {
    return { finalText: '', interimText: '' };
  }

  const finalParts = [];
  const interimParts = [];

  for (let i = 0; i < results.length; i += 1) {
    const result = typeof results.item === 'function' ? results.item(i) : results[i];
    if (!result || typeof result.length !== 'number' || result.length === 0) continue;

    const alternative =
      typeof result.item === 'function' ? result.item(0) : result[0];
    const transcript =
      alternative && typeof alternative.transcript === 'string'
        ? alternative.transcript.trim()
        : '';

    if (!transcript) continue;

    if (result.isFinal) {
      finalParts.push(transcript);
    } else {
      interimParts.push(transcript);
    }
  }

  return {
    finalText: finalParts.join(' ').trim(),
    interimText: interimParts.join(' ').trim(),
  };
}

/**
 * Combine existing input text with finalized and interim speech segments
 * without dropping edits or exceeding the composer character limit.
 */
export function mergeVoiceTranscript(
  baseText = '',
  finalText = '',
  interimText = '',
  maxLength = MAX_VOICE_INPUT_CHARS
) {
  const safeBase = typeof baseText === 'string' ? baseText : '';
  const spoken = [finalText, interimText]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean)
    .join(' ');

  if (!spoken) {
    return safeBase.slice(0, maxLength);
  }

  const trimmedBase = safeBase.trimEnd();
  const combined = trimmedBase ? `${trimmedBase} ${spoken}` : spoken;
  return combined.slice(0, maxLength);
}

/**
 * Create a lightweight, testable Web Speech API recognition session controller.
 */
export function createVoiceSession({
  win,
  lang = 'en-US',
  continuous = true,
  interimResults = true,
  onListeningChange,
  onTranscript,
  onError,
  onEnd,
} = {}) {
  const RecognitionCtor = getSpeechRecognitionConstructor(win);
  if (!RecognitionCtor) {
    return {
      supported: false,
      start: () => false,
      stop: () => {},
      abort: () => {},
    };
  }

  let recognition = null;
  let active = false;

  const stop = () => {
    active = false;
    if (recognition) {
      try {
        recognition.stop();
      } catch {
        // Ignore invalid-state stop calls after recognition already ended
      }
    }
    onListeningChange?.(false);
  };

  const abort = () => {
    active = false;
    if (recognition) {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try {
        recognition.abort();
      } catch {
        // Ignore cleanup abort errors
      }
      recognition = null;
    }
    onListeningChange?.(false);
  };

  const start = () => {
    abort();

    try {
      recognition = new RecognitionCtor();
      recognition.continuous = continuous;
      recognition.interimResults = interimResults;
      recognition.lang = lang;

      recognition.onresult = (event) => {
        if (!active) return;
        const { finalText, interimText } = extractSpeechTranscript(event?.results);
        onTranscript?.({ finalText, interimText });
      };

      recognition.onerror = (event) => {
        active = false;
        onListeningChange?.(false);
        const message = mapSpeechErrorMessage(event?.error);
        if (message) {
          onError?.(message, event?.error || 'unknown');
        }
      };

      recognition.onend = () => {
        active = false;
        recognition = null;
        onListeningChange?.(false);
        onEnd?.();
      };

      active = true;
      onListeningChange?.(true);
      recognition.start();
      return true;
    } catch {
      active = false;
      recognition = null;
      onListeningChange?.(false);
      onError?.(mapSpeechErrorMessage('start-failed'), 'start-failed');
      return false;
    }
  };

  return {
    supported: true,
    start,
    stop,
    abort,
  };
}
