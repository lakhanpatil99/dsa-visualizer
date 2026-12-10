import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createVoiceSession,
  getSpeechRecognitionConstructor,
  MAX_VOICE_INPUT_CHARS,
  mergeVoiceTranscript,
} from './voiceInputUtils';

export default function useVoiceInput({
  value = '',
  onChange,
  lang = 'en-US',
  maxLength = MAX_VOICE_INPUT_CHARS,
}) {
  const [isSupported, setIsSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState('');

  const sessionRef = useRef(null);
  const baseTextRef = useRef('');
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);

  valueRef.current = value;
  onChangeRef.current = onChange;

  useEffect(() => {
    const supported = Boolean(getSpeechRecognitionConstructor());
    setIsSupported(supported);

    if (!supported) {
      sessionRef.current = null;
      return undefined;
    }

    const session = createVoiceSession({
      lang,
      continuous: true,
      interimResults: true,
      onListeningChange: (listening) => {
        setIsListening(listening);
      },
      onTranscript: ({ finalText, interimText }) => {
        const nextValue = mergeVoiceTranscript(
          baseTextRef.current,
          finalText,
          interimText,
          maxLength
        );
        onChangeRef.current?.(nextValue);
      },
      onError: (message) => {
        setError(message);
      },
    });

    sessionRef.current = session;

    return () => {
      session.abort();
      sessionRef.current = null;
    };
  }, [lang, maxLength]);

  const clearError = useCallback(() => {
    setError('');
  }, []);

  const stopListening = useCallback(() => {
    sessionRef.current?.stop();
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    setError('');
    if (!sessionRef.current || !sessionRef.current.supported) {
      setError(
        'Voice input is not supported in this browser. Please type your question or try Chrome or Edge.'
      );
      return false;
    }

    baseTextRef.current = typeof valueRef.current === 'string' ? valueRef.current : '';
    return sessionRef.current.start();
  }, []);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
      return false;
    }
    return startListening();
  }, [isListening, startListening, stopListening]);

  return {
    isSupported,
    isListening,
    error,
    clearError,
    startListening,
    stopListening,
    toggleListening,
  };
}
