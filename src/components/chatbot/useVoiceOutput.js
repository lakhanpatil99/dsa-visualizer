import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  clampSpeechRate,
  createSpeechSession,
  DEFAULT_SPEECH_RATE,
  filterVoicesByLanguage,
  getLanguageOptions,
  getSpeechSynthesisApi,
  getSpeechUtteranceConstructor,
  pickPreferredVoice,
} from './voiceOutputUtils';

export default function useVoiceOutput() {
  const [isSupported, setIsSupported] = useState(false);
  const [voices, setVoices] = useState([]);
  const [speakingMessageId, setSpeakingMessageId] = useState(null);
  const [selectedLang, setSelectedLang] = useState('auto');
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');
  const [speechRate, setSpeechRate] = useState(DEFAULT_SPEECH_RATE);
  const [ttsError, setTtsError] = useState('');

  const sessionRef = useRef(null);
  const speakingIdRef = useRef(null);

  useEffect(() => {
    const synth = getSpeechSynthesisApi();
    const UtteranceCtor = getSpeechUtteranceConstructor();
    const supported = Boolean(synth && UtteranceCtor);
    setIsSupported(supported);

    if (!supported) {
      sessionRef.current = null;
      return undefined;
    }

    const syncVoices = () => {
      try {
        const list = typeof synth.getVoices === 'function' ? synth.getVoices() : [];
        if (Array.isArray(list)) {
          setVoices(list);
        }
      } catch {
        setVoices([]);
      }
    };

    syncVoices();
    const hasEventListener = typeof synth.addEventListener === 'function';
    if (hasEventListener) {
      synth.addEventListener('voiceschanged', syncVoices);
    } else if ('onvoiceschanged' in synth) {
      synth.onvoiceschanged = syncVoices;
    }

    const session = createSpeechSession({
      onStateChange: (active) => {
        if (!active) {
          speakingIdRef.current = null;
          setSpeakingMessageId(null);
        }
      },
      onEnd: () => {
        speakingIdRef.current = null;
        setSpeakingMessageId(null);
      },
      onError: (msg) => {
        speakingIdRef.current = null;
        setSpeakingMessageId(null);
        setTtsError(msg);
      },
    });

    sessionRef.current = session;

    const handlePageHide = () => {
      session.stop();
      speakingIdRef.current = null;
      setSpeakingMessageId(null);
    };
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      if (hasEventListener) {
        synth.removeEventListener('voiceschanged', syncVoices);
      } else if ('onvoiceschanged' in synth && synth.onvoiceschanged === syncVoices) {
        synth.onvoiceschanged = null;
      }
      session.stop();
      sessionRef.current = null;
      speakingIdRef.current = null;
    };
  }, []);

  const languageOptions = useMemo(() => getLanguageOptions(voices), [voices]);

  const filteredVoices = useMemo(
    () => filterVoicesByLanguage(voices, selectedLang),
    [voices, selectedLang]
  );

  const stopSpeaking = useCallback(() => {
    sessionRef.current?.stop();
    speakingIdRef.current = null;
    setSpeakingMessageId(null);
  }, []);

  const clearTtsError = useCallback(() => {
    setTtsError('');
  }, []);

  const updateLanguage = useCallback(
    (nextLang) => {
      stopSpeaking();
      setSelectedLang(nextLang || 'auto');
      setSelectedVoiceURI('');
    },
    [stopSpeaking]
  );

  const updateVoiceURI = useCallback(
    (nextVoiceURI) => {
      stopSpeaking();
      setSelectedVoiceURI(nextVoiceURI || '');
    },
    [stopSpeaking]
  );

  const updateSpeechRate = useCallback(
    (nextRate) => {
      stopSpeaking();
      setSpeechRate(clampSpeechRate(nextRate));
    },
    [stopSpeaking]
  );

  const toggleSpeak = useCallback(
    (messageId, text) => {
      setTtsError('');
      if (!sessionRef.current || !sessionRef.current.supported) return false;

      // Toggle off when user clicks the currently speaking message's stop control
      if (speakingIdRef.current && speakingIdRef.current === messageId) {
        stopSpeaking();
        return false;
      }

      const preferredVoice = pickPreferredVoice(voices, {
        voiceURI: selectedVoiceURI,
        lang: selectedLang,
      });

      speakingIdRef.current = messageId;
      setSpeakingMessageId(messageId);

      const started = sessionRef.current.start({
        text,
        voice: preferredVoice,
        rate: speechRate,
        lang: selectedLang,
      });

      if (!started) {
        speakingIdRef.current = null;
        setSpeakingMessageId(null);
      }
      return started;
    },
    [voices, selectedVoiceURI, selectedLang, speechRate, stopSpeaking]
  );

  return {
    isSupported,
    speakingMessageId,
    voices: filteredVoices,
    allVoicesCount: voices.length,
    languageOptions,
    selectedLang,
    selectedVoiceURI,
    speechRate,
    ttsError,
    clearTtsError,
    setLanguage: updateLanguage,
    setVoiceURI: updateVoiceURI,
    setSpeechRate: updateSpeechRate,
    toggleSpeak,
    stopSpeaking,
  };
}
