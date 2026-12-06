import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ASSISTANT_NAME,
  ASSISTANT_STATUS,
  INITIAL_SUGGESTIONS,
  WELCOME_GREETING,
  WELCOME_HEADER,
} from '../../../lib/chatbot/faqData';
import { AssistantRobotIcon } from './ChatLauncher';

function TypingDots() {
  return (
    <div
      className="flex items-start gap-2.5 animate-fadeIn motion-reduce:animate-none"
      aria-label="AlgoMania Assistant is preparing a response"
    >
      <div className="shrink-0 mt-0.5 w-7 h-7 rounded-full bg-[#28533D] text-[#FFFDF8] flex items-center justify-center shadow-xs">
        <AssistantRobotIcon className="w-4 h-4" />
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
  messages,
  isTyping,
  onSendMessage,
  onMinimize,
  onClose,
  onResetToWelcome,
  onRouteNavigate,
}) {
  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Auto-scroll when messages or typing state changes
  useEffect(() => {
    if (!isOpen) return;
    const frame = window.requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [messages, isTyping, isOpen]);

  // Focus input when opening on desktop (avoid jarring soft-keyboard popup on small screens only if needed; focusing is helpful for accessibility)
  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      if (window.innerWidth >= 640) {
        inputRef.current?.focus();
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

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
    if (!trimmed || isTyping) return;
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
    onSendMessage(question);
  };

  return (
    <section
      role="dialog"
      aria-label={ASSISTANT_NAME}
      className="fixed inset-0 sm:inset-auto sm:bottom-6 sm:right-6 z-40 flex flex-col w-full h-[100dvh] sm:w-[400px] sm:h-[580px] sm:max-h-[min(600px,calc(100dvh-96px))] bg-[#FFFDF8] dark:bg-[#1E1D19] text-[#24231F] dark:text-[#F5F2EA] sm:rounded-2xl border-0 sm:border border-[#DED9CE] dark:border-[#383630] shadow-[0_24px_60px_-15px_rgba(36,35,31,0.28)] overflow-hidden animate-fadeIn motion-reduce:animate-none"
    >
      {/* Header */}
      <header className="shrink-0 bg-[#28533D] text-[#FFFDF8] px-4 py-3.5 pt-[max(0.875rem,env(safe-area-inset-top))] sm:pt-3.5 flex items-center justify-between gap-3 border-b border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="shrink-0 w-9 h-9 rounded-xl bg-[#EF592A] text-[#FFFDF8] flex items-center justify-center shadow-xs">
            <AssistantRobotIcon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold tracking-tight truncate leading-tight">
              {ASSISTANT_NAME}
            </h2>
            <p className="text-[11px] text-[#E4E9DD]/90 flex items-center gap-1.5 mt-0.5 truncate">
              <span
                aria-hidden="true"
                className="inline-block w-1.5 h-1.5 rounded-full bg-[#6EE7B7]"
              />
              <span>{ASSISTANT_STATUS}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {hasConversation && (
            <button
              type="button"
              onClick={onResetToWelcome}
              title="Back to suggested topics"
              aria-label="Back to suggested topics"
              className="px-2 py-1 rounded-lg text-[11px] font-medium text-[#E4E9DD] hover:bg-white/15 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              Topics
            </button>
          )}
          <button
            type="button"
            onClick={onMinimize}
            title="Minimize assistant"
            aria-label="Minimize assistant"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#E4E9DD] hover:bg-white/15 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4" aria-hidden="true">
              <path d="M4.5 13H15.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            </svg>
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close assistant"
            aria-label="Close assistant"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#E4E9DD] hover:bg-white/15 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4" aria-hidden="true">
              <path
                d="M5.5 5.5L14.5 14.5M14.5 5.5L5.5 14.5"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </header>

      {/* Scrollable Body */}
      <div
        className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-4 space-y-4 scroll-smooth"
        aria-live="polite"
      >
        {/* Welcome Banner & Initial Greeting */}
        <div className="space-y-3">
          <div className="rounded-2xl bg-[#FAF7EF] dark:bg-[#25231E] border border-[#E5E0D4] dark:border-[#383630] p-3.5">
            <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#EF592A]">
              AlgoMania Guide
            </p>
            <h3 className="mt-1 text-base font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
              {WELCOME_HEADER.title}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#69665F] dark:text-[#B8B4A9]">
              {WELCOME_HEADER.subtitle}
            </p>
          </div>

          <div className="flex items-start gap-2.5">
            <div className="shrink-0 mt-0.5 w-7 h-7 rounded-full bg-[#28533D] text-[#FFFDF8] flex items-center justify-center shadow-xs">
              <AssistantRobotIcon className="w-4 h-4" />
            </div>
            <div className="px-3.5 py-2.5 rounded-2xl rounded-tl-sm bg-[#F4F1E8] dark:bg-[#282722] border border-[#E5E0D4] dark:border-[#383630] text-xs sm:text-[13px] leading-relaxed text-[#24231F] dark:text-[#F5F2EA]">
              {WELCOME_GREETING}
            </div>
          </div>

          {/* 8 Starter Chips when conversation is fresh or user returned to welcome */}
          {!hasConversation && (
            <div className="pl-9 space-y-2">
              <p className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#69665F] dark:text-[#9A968C]">
                Popular questions
              </p>
              <div className="flex flex-wrap gap-1.5">
                {INITIAL_SUGGESTIONS.map((q) => (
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
              <div className="shrink-0 mt-0.5 w-7 h-7 rounded-full bg-[#28533D] text-[#FFFDF8] flex items-center justify-center shadow-xs">
                <AssistantRobotIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0 max-w-[84%] space-y-2">
                <div className="px-3.5 py-2.5 rounded-2xl rounded-tl-sm bg-[#F4F1E8] dark:bg-[#282722] border border-[#E5E0D4] dark:border-[#383630] text-xs sm:text-[13px] leading-relaxed text-[#24231F] dark:text-[#F5F2EA] whitespace-pre-line break-words">
                  {msg.text}
                </div>

                {/* Action Links (Internal Next Links & External Support Mailto) */}
                {Array.isArray(msg.actions) && msg.actions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {msg.actions.map((action) =>
                      action.external ? (
                        <a
                          key={action.href + action.label}
                          href={action.href}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#28533D] text-[#FFFDF8] hover:bg-[#1E402E] transition-colors shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
                        >
                          <span>{action.label}</span>
                          <span aria-hidden="true">↗</span>
                        </a>
                      ) : (
                        <Link
                          key={action.href + action.label}
                          href={action.href}
                          onClick={onRouteNavigate}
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
                        onClick={onResetToWelcome}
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

      {/* Input Area */}
      <form
        onSubmit={handleSubmit}
        className="shrink-0 px-3.5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-3 bg-[#FAF8F3] dark:bg-[#24231F] border-t border-[#DED9CE] dark:border-[#383630]"
      >
        <div className="flex items-end gap-2 rounded-xl bg-[#FFFDF8] dark:bg-[#1A1916] border border-[#CFC9BC] dark:border-[#383630] px-3 py-2 focus-within:border-[#28533D] focus-within:ring-2 focus-within:ring-[#28533D]/20 transition-all">
          <label htmlFor="algomania-assistant-input" className="sr-only">
            Ask AlgoMania Assistant
          </label>
          <textarea
            id="algomania-assistant-input"
            ref={inputRef}
            rows={1}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask me anything about AlgoMania..."
            maxLength={500}
            className="flex-1 min-w-0 max-h-24 resize-none bg-transparent text-xs sm:text-sm text-[#24231F] dark:text-[#FFFDF8] placeholder-[#8A857A] dark:placeholder-[#8A857A] outline-none leading-snug py-0.5"
          />
          <button
            type="submit"
            disabled={!trimmed || isTyping}
            aria-label="Send message"
            className="shrink-0 inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#EF592A] text-[#FFFDF8] hover:bg-[#D9471A] disabled:bg-[#DED9CE] disabled:text-[#8E897E] dark:disabled:bg-[#35332D] dark:disabled:text-[#78746B] disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28533D]"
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
        <p className="mt-1.5 text-[10px] text-center text-[#7E796F] dark:text-[#8E8B83]">
          Instant local website guide · No data leaves your browser
        </p>
      </form>
    </section>
  );
}
