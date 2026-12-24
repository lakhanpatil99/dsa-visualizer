import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  APP_INITIAL_SUGGESTIONS,
  APP_WELCOME_GREETING,
  APP_WELCOME_HEADER,
  ASSISTANT_NAME,
  ASSISTANT_STATUS,
  getVisiblePopularQuestions,
  INITIAL_SUGGESTIONS,
  WELCOME_GREETING,
  WELCOME_HEADER,
} from '../../../lib/chatbot/faqData';
import { useHidePurchasesInApp } from '../../../lib/platform/appShell';
import { AssistantRobotIcon } from './ChatLauncher';
import useVoiceInput from './useVoiceInput';
import { MAX_VOICE_INPUT_CHARS } from './voiceInputUtils';
import useVoiceOutput from './useVoiceOutput';
import { SPEECH_RATE_OPTIONS } from './voiceOutputUtils';
import MarkdownMessage from './MarkdownMessage';

function renderLocalMessageWithLinks(text) {
  if (typeof text !== 'string' || !text) return text;
  const parts = text.split(/(https:\/\/[^\s<>)\]]+)/g);
  if (parts.length === 1) return text;

  return parts.map((part, idx) => {
    if (!part) return null;
    if (/^https:\/\/[^\s<>)\]]+$/.test(part)) {
      let url = part;
      let suffix = '';
      while (/[.,!?;:]$/.test(url)) {
        suffix = url.slice(-1) + suffix;
        url = url.slice(0, -1);
      }
      return (
        <React.Fragment key={`lnk-${idx}`}>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold underline underline-offset-2 text-[#28533D] dark:text-[#A9D1B9] hover:text-[#EF592A] break-all"
          >
            {url}
          </a>
          {suffix}
        </React.Fragment>
      );
    }
    return <React.Fragment key={`txt-${idx}`}>{part}</React.Fragment>;
  });
}

function SpeakerControlButton({ isSupported, isSpeaking, onClick }) {
  if (!isSupported) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={isSpeaking ? 'Stop speaking' : 'Listen to response'}
      aria-pressed={isSpeaking}
      title={isSpeaking ? 'Stop speaking' : 'Listen to response'}
      className={`shrink-0 inline-flex items-center justify-center gap-1 min-h-[36px] sm:min-h-[32px] rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A] ${
        isSpeaking
          ? 'px-2 h-9 sm:h-8 bg-[#EF592A] text-[#FFFDF8] ring-2 ring-[#EF592A]/30 hover:bg-[#D9471A]'
          : 'w-9 h-9 sm:w-8 sm:h-8 bg-[#FAF7EF] dark:bg-[#24231F] text-[#28533D] dark:text-[#A9D1B9] border border-[#E5E0D4] dark:border-[#383630] hover:border-[#EF592A] hover:text-[#EF592A]'
      }`}
    >
      {isSpeaking ? (
        <>
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full bg-[#FFFDF8] animate-ping motion-reduce:animate-none"
          />
          <svg viewBox="0 0 20 20" fill="currentColor" className="w-3 h-3" aria-hidden="true">
            <rect x="4.5" y="4.5" width="11" height="11" rx="2" />
          </svg>
          <span className="text-[10px] font-semibold leading-none">Stop</span>
        </>
      ) : (
        <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4" aria-hidden="true">
          <path
            d="M3.75 8.25H6.75L11.25 4.75V15.25L6.75 11.75H3.75V8.25Z"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M14 7.5C14.8 8.25 15.25 9.1 15.25 10C15.25 10.9 14.8 11.75 14 12.5"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
          <path
            d="M16 5.5C17.3 6.75 18 8.3 18 10C18 11.7 17.3 13.25 16 14.5"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
        </svg>
      )}
    </button>
  );
}

function TypingDots() {
  return (
    <div
      className="flex items-start gap-2.5 animate-fadeIn motion-reduce:animate-none"
      aria-label="AlgoMania Assistant is preparing a response"
    >
      <div className="shrink-0 mt-0.5 w-7 h-7 rounded-full flex items-center justify-center chatbot-avatar-glow">
        <AssistantRobotIcon size={28} className="w-full h-full" />
      </div>
      <div className="px-3.5 py-2.5 rounded-2xl rounded-tl-sm bg-[#F4F1E8] dark:bg-[#282722] border border-[#E5E0D4] dark:border-[#383630]">
        <div className="flex items-center gap-1.5 h-4">
          <span
            className="w-1.5 h-1.5 rounded-full bg-[#69665F] dark:bg-[#A09D95] animate-bounce motion-reduce:animate-pulse"
            style={{ animationDelay: '0ms', animationDuration: '900ms' }}
          />
          <span
            className="w-1.5 h-1.5 rounded-full bg-[#69665F] dark:bg-[#A09D95] animate-bounce motion-reduce:animate-pulse"
            style={{ animationDelay: '160ms', animationDuration: '900ms' }}
          />
          <span
            className="w-1.5 h-1.5 rounded-full bg-[#69665F] dark:bg-[#A09D95] animate-bounce motion-reduce:animate-pulse"
            style={{ animationDelay: '320ms', animationDuration: '900ms' }}
          />
        </div>
      </div>
    </div>
  );
}

export default function ChatWindow({
  isOpen,
  isLabRoute = false,
  messages,
  isTyping,
  onSendMessage,
  onMinimize,
  onClose,
  onResetToWelcome,
  onRouteNavigate,
}) {
  const router = useRouter();
  const hidePurchasesInApp = useHidePurchasesInApp();
  const activeWelcomeHeader = hidePurchasesInApp ? APP_WELCOME_HEADER : WELCOME_HEADER;
  const activeWelcomeGreeting = hidePurchasesInApp ? APP_WELCOME_GREETING : WELCOME_GREETING;
  const activeInitialSuggestions = getVisiblePopularQuestions(
    hidePurchasesInApp ? APP_INITIAL_SUGGESTIONS : INITIAL_SUGGESTIONS
  );
  const [inputValue, setInputValue] = useState('');
  const [mobileViewportStyle, setMobileViewportStyle] = useState(null);
  const [showVoiceSettings, setShowVoiceSettings] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const {
    isSupported: isVoiceSupported,
    isListening,
    error: voiceError,
    clearError: clearVoiceError,
    stopListening,
    toggleListening,
  } = useVoiceInput({
    value: inputValue,
    onChange: setInputValue,
    maxLength: MAX_VOICE_INPUT_CHARS,
  });

  const {
    isSupported: isTtsSupported,
    speakingMessageId,
    voices: ttsVoices,
    languageOptions: ttsLanguages,
    selectedLang: ttsLang,
    selectedVoiceURI: ttsVoiceURI,
    speechRate: ttsRate,
    ttsError,
    clearTtsError,
    setLanguage: setTtsLanguage,
    setVoiceURI: setTtsVoiceURI,
    setSpeechRate: setTtsRate,
    toggleSpeak,
    stopSpeaking,
  } = useVoiceOutput();

  // Sync mobile full-screen dialog geometry with visualViewport so the header
  // (minimize/close) and composer remain pinned when virtual keyboards open or Safari scrolls.
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') {
      setMobileViewportStyle(null);
      return undefined;
    }

    const syncViewport = () => {
      const isMobile = window.innerWidth < 640;
      if (!isMobile) {
        setMobileViewportStyle(null);
        return;
      }

      const vv = window.visualViewport;
      if (vv) {
        const rawTop = Math.max(0, Math.round(vv.offsetTop));
        const topOffset = isLabRoute ? Math.max(56, rawTop) : rawTop;
        const viewBottom = Math.round(vv.offsetTop + vv.height);
        const computedHeight = isLabRoute
          ? Math.max(220, viewBottom - topOffset)
          : Math.round(vv.height);
        setMobileViewportStyle({
          top: `${topOffset}px`,
          left: `${Math.round(vv.offsetLeft)}px`,
          width: `${Math.round(vv.width)}px`,
          height: `${computedHeight}px`,
        });
      } else {
        setMobileViewportStyle(null);
      }
    };

    syncViewport();

    const vv = window.visualViewport;
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    if (vv) {
      vv.addEventListener('resize', syncViewport);
      vv.addEventListener('scroll', syncViewport);
    }

    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      if (vv) {
        vv.removeEventListener('resize', syncViewport);
        vv.removeEventListener('scroll', syncViewport);
      }
    };
  }, [isOpen, isLabRoute]);

  // Lock background page scroll while mobile full-screen assistant overlay is open
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return undefined;

    const applyLock = () => {
      const isMobile = window.innerWidth < 640;
      if (isMobile) {
        document.body.style.overflow = 'hidden';
      } else {
        document.body.style.overflow = '';
      }
    };

    const previousOverflow = document.body.style.overflow;
    applyLock();
    window.addEventListener('resize', applyLock);

    return () => {
      window.removeEventListener('resize', applyLock);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  // Auto-scroll conversation area when messages or typing state changes
  useEffect(() => {
    if (!isOpen) return undefined;
    const frame = window.requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [messages, isTyping, isOpen]);

  // Focus input on desktop open
  useEffect(() => {
    if (!isOpen) return undefined;
    const timer = window.setTimeout(() => {
      if (window.innerWidth >= 640) {
        inputRef.current?.focus();
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      stopListening();
      clearVoiceError();
      stopSpeaking();
      clearTtsError();
      setShowVoiceSettings(false);
    }
  }, [isOpen, stopListening, clearVoiceError, stopSpeaking, clearTtsError]);

  // Cancel ongoing speech immediately on route navigation
  useEffect(() => {
    const events = router?.events;
    if (!events || typeof events.on !== 'function') return undefined;
    events.on('routeChangeStart', stopSpeaking);
    return () => {
      events.off?.('routeChangeStart', stopSpeaking);
    };
  }, [router, stopSpeaking]);

  if (!isOpen) return null;

  const trimmed = inputValue.trim();
  const hasConversation = messages.length > 0;
  const latestMessage = hasConversation ? messages[messages.length - 1] : null;
  const showFollowUps =
    !isTyping &&
    latestMessage &&
    latestMessage.sender === 'assistant' &&
    !latestMessage.isFallback &&
    Array.isArray(latestMessage.followUps) &&
    latestMessage.followUps.length > 0;

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    if (isListening) {
      stopListening();
    }
    if (!trimmed || isTyping) return;
    clearVoiceError();
    onSendMessage(trimmed);
    setInputValue('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleSuggestionClick = (question) => {
    if (isTyping) return;
    if (isListening) {
      stopListening();
    }
    clearVoiceError();
    onSendMessage(question);
  };

  const handleVoiceToggle = () => {
    const wasListening = isListening;
    if (!wasListening) {
      stopSpeaking();
    }
    toggleListening();
    if (wasListening) {
      inputRef.current?.focus();
    }
  };

  const handleSpeakToggle = (messageId, text) => {
    if (isListening) {
      stopListening();
    }
    toggleSpeak(messageId, text);
  };

  const handleSafeResetToWelcome = () => {
    stopSpeaking();
    onResetToWelcome?.();
  };

  const handleSafeMinimize = () => {
    stopSpeaking();
    onMinimize?.();
  };

  const handleSafeClose = () => {
    stopSpeaking();
    onClose?.();
  };

  const handleSafeRouteNavigate = () => {
    stopSpeaking();
    onRouteNavigate?.();
  };

  const innerContent = (
    <>
      {/* Persistent Top Header — z-10 shrink-0 guarantees visibility over conversation and sticky site headers */}
      <header className="relative z-10 shrink-0 bg-[#28533D] text-[#FFFDF8] px-2.5 xs:px-3 sm:px-4 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] sm:pt-3 sm:pb-3 sm:pl-4 sm:pr-4 flex items-center justify-between gap-2 border-b border-white/15">
        {isLabRoute && (
          <span
            aria-hidden="true"
            className="sm:hidden absolute top-1.5 left-1/2 -translate-x-1/2 w-10 h-1 rounded-full bg-white/30 pointer-events-none"
          />
        )}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
          <div className="shrink-0 w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center chatbot-avatar-glow">
            <AssistantRobotIcon size={36} className="w-full h-full" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-[13px] sm:text-sm font-bold tracking-tight truncate leading-tight">
              {ASSISTANT_NAME}
            </h2>
            <p className="text-[10px] sm:text-[11px] text-[#E4E9DD]/95 flex items-center gap-1.5 mt-0.5 truncate">
              <span
                aria-hidden="true"
                className="shrink-0 inline-block w-1.5 h-1.5 rounded-full bg-[#6EE7B7]"
              />
              <span className="truncate">
                {hidePurchasesInApp ? 'Online · Learning Guide' : ASSISTANT_STATUS}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {hasConversation && (
            <button
              type="button"
              onClick={handleSafeResetToWelcome}
              title="Back to suggested topics"
              aria-label="Back to suggested topics"
              className="shrink-0 min-h-[40px] sm:min-h-[44px] px-2 sm:px-2.5 rounded-xl text-[11px] font-semibold bg-white/10 text-[#FFFDF8] border border-white/15 hover:bg-white/20 active:bg-white/25 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Topics
            </button>
          )}
          <button
            type="button"
            onClick={handleSafeMinimize}
            title="Minimize assistant"
            aria-label="Minimize assistant"
            data-testid="chatbot-minimize-btn"
            className="shrink-0 min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl flex items-center justify-center bg-white/10 text-[#FFFDF8] border border-white/15 hover:bg-white/20 active:bg-white/30 active:scale-95 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white motion-reduce:transform-none"
          >
            <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4" aria-hidden="true">
              <path d="M4.5 11.5H15.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
            </svg>
          </button>
          <button
            type="button"
            onClick={handleSafeClose}
            title="Close assistant"
            aria-label="Close assistant"
            data-testid="chatbot-close-btn"
            className="shrink-0 min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl flex items-center justify-center bg-white/15 text-[#FFFDF8] border border-white/20 hover:bg-[#EF592A] hover:border-[#EF592A] active:bg-[#D9471A] active:scale-95 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white motion-reduce:transform-none"
          >
            <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4" aria-hidden="true">
              <path
                d="M5.5 5.5L14.5 14.5M14.5 5.5L5.5 14.5"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </header>

      {/* Independently Scrollable Conversation Body */}
      <div
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-3.5 sm:px-4 py-4 space-y-4 scroll-smooth"
        aria-live="polite"
      >
        {/* Welcome Banner & Initial Greeting */}
        <div className="space-y-3">
          <div className="rounded-2xl bg-[#FAF7EF] dark:bg-[#25231E] border border-[#E5E0D4] dark:border-[#383630] p-3.5">
            <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
              AlgoMania Guide
            </p>
            <h3 className="mt-1 text-base font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
              {activeWelcomeHeader.title}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#69665F] dark:text-[#B8B4A9]">
              {activeWelcomeHeader.subtitle}
            </p>
          </div>

          <div className="flex items-start gap-2.5">
            <div className="shrink-0 mt-0.5 w-7 h-7 rounded-full flex items-center justify-center chatbot-avatar-glow">
              <AssistantRobotIcon size={28} className="w-full h-full" />
            </div>
            <div className="min-w-0 max-w-[84%] flex items-end gap-1.5">
              <div className="min-w-0 px-3.5 py-2.5 rounded-2xl rounded-tl-sm bg-[#F4F1E8] dark:bg-[#282722] border border-[#E5E0D4] dark:border-[#383630] text-xs sm:text-[13px] leading-relaxed text-[#24231F] dark:text-[#F5F2EA]">
                {activeWelcomeGreeting}
              </div>
              <SpeakerControlButton
                isSupported={isTtsSupported}
                isSpeaking={speakingMessageId === 'welcome-greeting'}
                onClick={() =>
                  hidePurchasesInApp
                    ? handleSpeakToggle('welcome-greeting', activeWelcomeGreeting)
                    : handleSpeakToggle('welcome-greeting', WELCOME_GREETING)
                }
              />
            </div>
          </div>

          {/* Starter Chips when conversation is fresh or user returned to welcome */}
          {!hasConversation && (
            <div className="pl-9 space-y-2">
              <p className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#69665F] dark:text-[#9A968C]">
                Popular questions
              </p>
              <div className="flex flex-wrap gap-1.5">
                {activeInitialSuggestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleSuggestionClick(q)}
                    className="text-left px-3 py-1.5 rounded-full text-xs font-medium bg-[#FFFDF8] dark:bg-[#24231F] text-[#28533D] dark:text-[#A9D1B9] border border-[#28533D]/25 dark:border-[#3C5848] hover:bg-[#E4E9DD] dark:hover:bg-[#28382F] hover:border-[#28533D] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Message History */}
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';
          if (isUser) {
            return (
              <div
                key={msg.id}
                className="flex justify-end animate-fadeIn motion-reduce:animate-none"
              >
                <div className="max-w-[82%] px-3.5 py-2.5 rounded-2xl rounded-tr-sm bg-[#EF592A] text-[#FFFDF8] text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap break-words shadow-xs">
                  {msg.text}
                </div>
              </div>
            );
          }

          return (
            <div
              key={msg.id}
              className="flex items-start gap-2.5 animate-fadeIn motion-reduce:animate-none"
            >
              <div className="shrink-0 mt-0.5 w-7 h-7 rounded-full flex items-center justify-center chatbot-avatar-glow">
                <AssistantRobotIcon size={28} className="w-full h-full" />
              </div>
              <div className="min-w-0 max-w-[84%] space-y-2">
                <div className="flex items-end gap-1.5 min-w-0">
                  {msg.source === 'groq' ? (
                    <div className="min-w-0 max-w-full px-3.5 py-2.5 rounded-2xl rounded-tl-sm bg-[#F4F1E8] dark:bg-[#282722] border border-[#E5E0D4] dark:border-[#383630] text-[#24231F] dark:text-[#F5F2EA] break-words">
                      <MarkdownMessage
                        content={msg.text}
                        onInternalNavigate={handleSafeRouteNavigate}
                      />
                    </div>
                  ) : (
                    <div className="min-w-0 px-3.5 py-2.5 rounded-2xl rounded-tl-sm bg-[#F4F1E8] dark:bg-[#282722] border border-[#E5E0D4] dark:border-[#383630] text-xs sm:text-[13px] leading-relaxed text-[#24231F] dark:text-[#F5F2EA] whitespace-pre-line break-words">
                      {renderLocalMessageWithLinks(msg.text)}
                    </div>
                  )}
                  <SpeakerControlButton
                    isSupported={isTtsSupported}
                    isSpeaking={speakingMessageId === msg.id}
                    onClick={() => handleSpeakToggle(msg.id, msg.text)}
                  />
                </div>

                {/* Action Links (Internal Next Links & External Support Mailto) */}
                {Array.isArray(msg.actions) && msg.actions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {msg.actions.map((action) =>
                      action.external ? (
                        <a
                          key={action.href + action.label}
                          href={action.href}
                          {...(/^https?:\/\//i.test(action.href)
                            ? { target: '_blank', rel: 'noopener noreferrer' }
                            : {})}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#28533D] text-[#FFFDF8] hover:bg-[#1E402E] transition-colors shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
                        >
                          <span>{action.label}</span>
                          <span aria-hidden="true">↗</span>
                        </a>
                      ) : action.href?.startsWith('/labs/system-design') ? (
                        <a
                          key={action.href + action.label}
                          href={action.href}
                          onClick={handleSafeRouteNavigate}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#FFFDF8] dark:bg-[#24231F] text-[#28533D] dark:text-[#B8DEC6] border border-[#28533D]/30 dark:border-[#3C5848] hover:border-[#EF592A] hover:text-[#EF592A] transition-colors shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
                        >
                          <span>{action.label}</span>
                          <span aria-hidden="true">→</span>
                        </a>
                      ) : (
                        <Link
                          key={action.href + action.label}
                          href={action.href}
                          onClick={handleSafeRouteNavigate}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#FFFDF8] dark:bg-[#24231F] text-[#28533D] dark:text-[#B8DEC6] border border-[#28533D]/30 dark:border-[#3C5848] hover:border-[#EF592A] hover:text-[#EF592A] transition-colors shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
                        >
                          <span>{action.label}</span>
                          <span aria-hidden="true">→</span>
                        </Link>
                      )
                    )}

                    {msg.isFallback && (
                      <button
                        type="button"
                        onClick={handleSafeResetToWelcome}
                        className="inline-flex items-center px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#FAF7EF] dark:bg-[#282722] text-[#69665F] dark:text-[#D1CDC2] border border-[#DED9CE] dark:border-[#383630] hover:border-[#28533D] hover:text-[#24231F] dark:hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
                      >
                        Back to Suggested Questions
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isTyping && <TypingDots />}

        {/* Contextual Follow-Up Chips */}
        {showFollowUps && (
          <div className="pl-9 pt-1 space-y-1.5">
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#69665F] dark:text-[#9A968C]">
              Related questions
            </p>
            <div className="flex flex-wrap gap-1.5">
              {latestMessage.followUps.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleSuggestionClick(q)}
                  className="text-left px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#FFFDF8] dark:bg-[#24231F] text-[#28533D] dark:text-[#A9D1B9] border border-[#28533D]/25 dark:border-[#3C5848] hover:bg-[#E4E9DD] dark:hover:bg-[#28382F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Fixed Bottom Message Composer */}
      <form
        onSubmit={handleSubmit}
        className="relative z-10 shrink-0 px-3 sm:px-3.5 py-2.5 sm:py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:pb-3 bg-[#FAF8F3] dark:bg-[#24231F] border-t border-[#DED9CE] dark:border-[#383630]"
      >
        {isListening && (
          <div
            role="status"
            aria-live="polite"
            className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-[#EF592A]/10 dark:bg-[#EF592A]/15 border border-[#EF592A]/30 px-2.5 py-1.5 text-[11px] font-medium text-[#9A2F0F] dark:text-[#FFBDA8]"
          >
            <span className="flex items-center gap-2 min-w-0">
              <span
                aria-hidden="true"
                className="shrink-0 w-2 h-2 rounded-full bg-[#EF592A] animate-ping motion-reduce:animate-none"
              />
              <span className="truncate">
                Listening… speak now, edit anytime before sending
              </span>
            </span>
            <button
              type="button"
              onClick={handleVoiceToggle}
              className="shrink-0 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#EF592A] text-[#FFFDF8] hover:bg-[#D9471A] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D]"
            >
              Stop
            </button>
          </div>
        )}

        {!isListening && (voiceError || ttsError) && (
          <div
            role="status"
            aria-live="polite"
            className="mb-2 flex items-start justify-between gap-2 rounded-lg bg-[#FFF4EB] dark:bg-[#2F2119] border border-[#EF592A]/35 px-2.5 py-1.5 text-[11px] leading-snug text-[#8C2D12] dark:text-[#FFC4AE]"
          >
            <span className="min-w-0">{voiceError || ttsError}</span>
            <button
              type="button"
              onClick={() => {
                clearVoiceError();
                clearTtsError();
              }}
              aria-label="Dismiss voice message"
              className="shrink-0 text-[#8C2D12] dark:text-[#FFC4AE] hover:opacity-75 px-1 font-bold leading-none"
            >
              ×
            </button>
          </div>
        )}

        {isTtsSupported && showVoiceSettings && (
          <div className="mb-2 rounded-xl bg-[#F4F1E8] dark:bg-[#282722] border border-[#DED9CE] dark:border-[#383630] p-2.5 space-y-2 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#24231F] dark:text-[#FFFDF8]">
                Voice Response Controls
              </span>
              <button
                type="button"
                onClick={() => setShowVoiceSettings(false)}
                className="text-[10px] font-semibold text-[#28533D] dark:text-[#A9D1B9] hover:text-[#EF592A] px-1.5 py-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
              >
                Done
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] text-[#69665F] dark:text-[#A09D95] mr-1">
                Speed:
              </span>
              {SPEECH_RATE_OPTIONS.map((rate) => {
                const active = ttsRate === rate;
                return (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setTtsRate(rate)}
                    aria-pressed={active}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A] ${
                      active
                        ? 'bg-[#EF592A] text-[#FFFDF8]'
                        : 'bg-[#FFFDF8] dark:bg-[#1E1D19] text-[#24231F] dark:text-[#D1CDC2] border border-[#DED9CE] dark:border-[#383630]'
                    }`}
                  >
                    {rate}x
                  </button>
                );
              })}
            </div>

            {ttsLanguages.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <label className="block">
                  <span className="sr-only">Speech language</span>
                  <select
                    aria-label="Speech language"
                    value={ttsLang}
                    onChange={(e) => setTtsLanguage(e.target.value)}
                    className="w-full rounded-lg bg-[#FFFDF8] dark:bg-[#1E1D19] border border-[#CFC9BC] dark:border-[#383630] px-2 py-1 text-[11px] text-[#24231F] dark:text-[#FFFDF8] focus:outline-none focus:border-[#28533D]"
                  >
                    <option value="auto">Language: Auto / System</option>
                    {ttsLanguages.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="sr-only">System voice</span>
                  <select
                    aria-label="System voice"
                    value={ttsVoiceURI}
                    onChange={(e) => setTtsVoiceURI(e.target.value)}
                    className="w-full rounded-lg bg-[#FFFDF8] dark:bg-[#1E1D19] border border-[#CFC9BC] dark:border-[#383630] px-2 py-1 text-[11px] text-[#24231F] dark:text-[#FFFDF8] focus:outline-none focus:border-[#28533D]"
                  >
                    <option value="">Voice: Browser default</option>
                    {ttsVoices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {v.name} ({v.lang})
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </div>
        )}

        <div className="flex items-end gap-1.5 sm:gap-2 rounded-xl bg-[#FFFDF8] dark:bg-[#1A1916] border border-[#CFC9BC] dark:border-[#383630] px-2.5 sm:px-3 py-2 focus-within:border-[#28533D] focus-within:ring-2 focus-within:ring-[#28533D]/20 transition-all">
          <label htmlFor="algomania-assistant-input" className="sr-only">
            Ask AlgoMania Assistant
          </label>
          <textarea
            id="algomania-assistant-input"
            ref={inputRef}
            rows={1}
            value={inputValue}
            onChange={(e) => {
              if (isListening) {
                stopListening();
              }
              if (voiceError) {
                clearVoiceError();
              }
              setInputValue(e.target.value);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Ask me anything about AlgoMania..."
            maxLength={MAX_VOICE_INPUT_CHARS}
            className="flex-1 min-w-0 max-h-24 resize-none bg-transparent text-base sm:text-sm text-[#24231F] dark:text-[#FFFDF8] placeholder-[#8A857A] dark:placeholder-[#9A968C] outline-none leading-snug py-1"
          />
          <button
            type="button"
            onClick={handleVoiceToggle}
            disabled={isTyping}
            aria-label={
              isListening
                ? 'Stop voice recording'
                : isVoiceSupported
                  ? 'Start voice input'
                  : 'Voice input unavailable in this browser'
            }
            aria-pressed={isListening}
            title={
              isListening
                ? 'Stop listening'
                : isVoiceSupported
                  ? 'Speak your question'
                  : 'Voice input is not supported in this browser'
            }
            className={`shrink-0 relative inline-flex items-center justify-center w-10 h-10 sm:w-9 sm:h-9 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D] disabled:opacity-50 disabled:cursor-not-allowed ${
              isListening
                ? 'bg-[#EF592A] text-[#FFFDF8] ring-2 ring-[#EF592A]/35 hover:bg-[#D9471A]'
                : isVoiceSupported
                  ? 'bg-[#F4F1E8] dark:bg-[#282722] text-[#28533D] dark:text-[#B8DEC6] border border-[#DED9CE] dark:border-[#383630] hover:border-[#EF592A] hover:text-[#EF592A]'
                  : 'bg-[#F4F1E8]/70 dark:bg-[#282722]/70 text-[#8E897E] dark:text-[#78746B] border border-[#DED9CE]/70 dark:border-[#383630]/70'
            }`}
          >
            {isListening && (
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-lg border-2 border-[#EF592A] animate-ping opacity-45 motion-reduce:animate-none pointer-events-none"
              />
            )}
            {isListening ? (
              <svg viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 relative z-10" aria-hidden="true">
                <rect x="5" y="5" width="10" height="10" rx="2" />
              </svg>
            ) : (
              <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4 relative z-10" aria-hidden="true">
                <rect
                  x="7.25"
                  y="2.75"
                  width="5.5"
                  height="9.25"
                  rx="2.75"
                  stroke="currentColor"
                  strokeWidth="1.65"
                />
                <path
                  d="M4.75 9.75C4.75 12.6495 7.10051 15 10 15C12.8995 15 15.25 12.6495 15.25 9.75"
                  stroke="currentColor"
                  strokeWidth="1.65"
                  strokeLinecap="round"
                />
                <path
                  d="M10 15V17.5M7.5 17.5H12.5"
                  stroke="currentColor"
                  strokeWidth="1.65"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </button>
          <button
            type="submit"
            disabled={!trimmed || isTyping}
            aria-label="Send message"
            className="shrink-0 inline-flex items-center justify-center w-10 h-10 sm:w-9 sm:h-9 rounded-lg bg-[#EF592A] text-[#FFFDF8] hover:bg-[#D9471A] disabled:bg-[#DED9CE] disabled:text-[#8E897E] dark:disabled:bg-[#35332D] dark:disabled:text-[#78746B] disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D]"
          >
            <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4" aria-hidden="true">
              <path
                d="M3.5 9.75L16.5 3.75L12.75 16.5L9.75 11.25L3.5 9.75Z"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
        <div className="mt-1.5 flex items-center justify-center gap-2 flex-wrap text-[10px] text-[#7E796F] dark:text-[#A39F96]">
          <span>Website FAQs run locally · AI questions use Groq (server-side key)</span>
          {isTtsSupported && (
            <button
              type="button"
              onClick={() => setShowVoiceSettings((prev) => !prev)}
              aria-expanded={showVoiceSettings}
              className="font-semibold text-[#28533D] dark:text-[#A9D1B9] hover:text-[#EF592A] underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A] rounded"
            >
              {showVoiceSettings ? 'Hide voice options' : 'Voice options'}
            </button>
          )}
        </div>
      </form>
    </>
  );

  if (isLabRoute) {
    return (
      <div
        style={mobileViewportStyle || undefined}
        onClick={(e) => {
          if (e.target === e.currentTarget) handleSafeMinimize();
        }}
        data-testid="lab-assistant-backdrop"
        className="fixed top-14 left-0 right-0 bottom-0 sm:left-auto z-40 flex flex-col justify-end bg-[#1A1916]/45 sm:bg-transparent sm:pointer-events-none"
      >
        <section
          role="dialog"
          aria-label={ASSISTANT_NAME}
          data-testid="lab-assistant-panel"
          className="pointer-events-auto relative flex flex-col w-full max-h-[92%] sm:max-h-full sm:h-full sm:w-[min(400px,100vw)] bg-[#FFFDF8] dark:bg-[#1E1D19] text-[#24231F] dark:text-[#F5F2EA] rounded-t-3xl sm:rounded-none border-t sm:border-t-0 sm:border-l border-[#DED9CE] dark:border-[#383630] shadow-[0_-16px_40px_-10px_rgba(36,35,31,0.28)] sm:shadow-[-12px_0_32px_-12px_rgba(36,35,31,0.18)] overflow-hidden"
        >
          {innerContent}
        </section>
      </div>
    );
  }

  return (
    <section
      role="dialog"
      aria-label={ASSISTANT_NAME}
      style={mobileViewportStyle || undefined}
      className="fixed top-0 left-0 right-0 h-[100dvh] max-h-[100dvh] sm:inset-auto sm:bottom-5 sm:right-5 z-70 flex flex-col w-full sm:w-[min(400px,calc(100vw-2rem))] sm:h-[min(590px,calc(100dvh-2.5rem))] sm:max-h-[calc(100dvh-2.5rem)] bg-[#FFFDF8] dark:bg-[#1E1D19] text-[#24231F] dark:text-[#F5F2EA] sm:rounded-2xl border-0 sm:border border-[#DED9CE] dark:border-[#383630] shadow-[0_24px_60px_-15px_rgba(36,35,31,0.28)] overflow-hidden"
    >
      {innerContent}
    </section>
  );
}
