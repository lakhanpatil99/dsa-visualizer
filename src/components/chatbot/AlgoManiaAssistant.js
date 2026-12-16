import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import ChatLauncher from './ChatLauncher';
import ChatWindow from './ChatWindow';
import { matchIntent } from '../../../lib/chatbot/intentMatcher';
import { SUPPORT_MAILTO } from '../../../lib/chatbot/faqData';
import { shouldUseGroq } from '../../../lib/assistant/routeDecision';
import { requestAssistantAiReply } from '../../../lib/chatbot/assistantClient';

const STORAGE_KEY = 'algomania_assistant_state_v1';

// Exclude internal admin / auth-debug pages and full-screen System Design Lab workspace
const HIDDEN_ROUTE_PREFIXES = ['/admin', '/test-', '/labs/system-design'];

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function AlgoManiaAssistant() {
  const router = useRouter();
  const launcherRef = useRef(null);
  const typingTimerRef = useRef(null);
  const inFlightRef = useRef(false);
  const requestAbortRef = useRef(null);
  const requestGenerationRef = useRef(0);
  const messagesRef = useRef([]);

  const [isOpen, setIsOpen] = useState(false);
  const [hasOpenedOnce, setHasOpenedOnce] = useState(false);
  const [messages, setMessages] = useState([]);
  const [lastIntentId, setLastIntentId] = useState(null);
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const pathname = router?.pathname || '/';
  const isHiddenRoute = HIDDEN_ROUTE_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );

  // Restore session conversation smoothly without SSR hydration mismatch
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.messages)) {
        setMessages(parsed.messages.slice(-30));
      }
      if (typeof parsed.lastIntentId === 'string') {
        setLastIntentId(parsed.lastIntentId);
      }
      if (typeof parsed.hasOpenedOnce === 'boolean') {
        setHasOpenedOnce(parsed.hasOpenedOnce);
      }
    } catch {
      // Ignore corrupt session storage
    }
  }, []);

  // Persist conversation state across client-side transitions and minimize/reopen
  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          messages: messages.slice(-30),
          lastIntentId,
          hasOpenedOnce,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [messages, lastIntentId, hasOpenedOnce]);

  // Cleanup any pending typing timeout or in-flight AI request on unmount
  useEffect(() => {
    return () => {
      requestGenerationRef.current += 1;
      inFlightRef.current = false;
      if (typingTimerRef.current) {
        window.clearTimeout(typingTimerRef.current);
      }
      if (requestAbortRef.current) {
        requestAbortRef.current.abort();
        requestAbortRef.current = null;
      }
    };
  }, []);

  const handleOpen = useCallback(() => {
    setIsOpen(true);
    setHasOpenedOnce(true);
  }, []);

  const handleMinimize = useCallback(() => {
    setIsOpen(false);
    window.requestAnimationFrame(() => {
      launcherRef.current?.focus();
    });
  }, []);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    window.requestAnimationFrame(() => {
      launcherRef.current?.focus();
    });
  }, []);

  // Escape closes assistant cleanly
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleClose]);

  const handleResetToWelcome = useCallback(() => {
    requestGenerationRef.current += 1;
    inFlightRef.current = false;
    if (typingTimerRef.current) {
      window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    if (requestAbortRef.current) {
      requestAbortRef.current.abort();
      requestAbortRef.current = null;
    }
    messagesRef.current = [];
    setIsTyping(false);
    setMessages([]);
    setLastIntentId(null);
  }, []);

  const handleRouteNavigate = useCallback(() => {
    // On mobile full-screen view, collapse smoothly so user sees the navigated destination immediately
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      setIsOpen(false);
    }
  }, []);

  const handleSendMessage = useCallback(
    (rawText) => {
      const text = typeof rawText === 'string' ? rawText.trim() : '';
      if (!text || inFlightRef.current) return;

      if (typingTimerRef.current) {
        window.clearTimeout(typingTimerRef.current);
        typingTimerRef.current = null;
      }
      if (requestAbortRef.current) {
        requestAbortRef.current.abort();
        requestAbortRef.current = null;
      }

      const generation = ++requestGenerationRef.current;
      inFlightRef.current = true;

      const priorHistory = messagesRef.current.slice(-6);
      const lastAssistantMsg = [...priorHistory]
        .reverse()
        .find((m) => m?.sender === 'assistant');

      const userMsg = {
        id: makeId('user'),
        sender: 'user',
        text,
      };

      messagesRef.current = [...messagesRef.current, userMsg];
      setMessages((prev) => [...prev, userMsg]);
      setIsTyping(true);

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const reply = matchIntent(text, {
        lastIntentId,
        currentPath: pathname,
      });

      const decision = shouldUseGroq(text, reply, {
        currentPath: pathname,
        lastIntentId,
        lastReplySource: lastAssistantMsg?.source || null,
        history: priorHistory,
      });

      if (!decision.useGroq) {
        const deliverLocalReply = () => {
          if (generation !== requestGenerationRef.current) return;
          const botMsg = {
            id: makeId('bot'),
            sender: 'assistant',
            text: reply.answer,
            actions: reply.actions || [],
            followUps: reply.followUps || [],
            isFallback: Boolean(reply.isFallback),
            intentId: reply.intentId,
            source: 'local',
          };
          setMessages((prev) => [...prev, botMsg]);
          setLastIntentId(reply.intentId);
          setIsTyping(false);
          inFlightRef.current = false;
        };

        if (prefersReducedMotion) {
          deliverLocalReply();
        } else {
          typingTimerRef.current = window.setTimeout(deliverLocalReply, 220);
        }
        return;
      }

      const controller = new AbortController();
      requestAbortRef.current = controller;

      requestAssistantAiReply({
        message: text,
        history: priorHistory,
        currentPath: pathname,
        signal: controller.signal,
      })
        .then((aiResult) => {
          if (generation !== requestGenerationRef.current || aiResult.aborted) {
            return;
          }
          requestAbortRef.current = null;
          inFlightRef.current = false;

          const botMsg = {
            id: makeId('bot'),
            sender: 'assistant',
            text: aiResult.reply,
            actions: aiResult.ok
              ? []
              : [{ label: 'Email Support', href: SUPPORT_MAILTO, external: true }],
            followUps: [],
            isFallback: !aiResult.ok,
            intentId: aiResult.ok ? 'groq_ai' : 'groq_fallback',
            source: aiResult.ok ? 'groq' : 'fallback',
          };
          setMessages((prev) => [...prev, botMsg]);
          setLastIntentId(botMsg.intentId);
          setIsTyping(false);
        })
        .catch(() => {
          if (generation !== requestGenerationRef.current) return;
          requestAbortRef.current = null;
          inFlightRef.current = false;
          setIsTyping(false);
        });
    },
    [lastIntentId, pathname]
  );

  if (isHiddenRoute) return null;

  return (
    <>
      {!isOpen && (
        <ChatLauncher
          isOpen={isOpen}
          hasUnreadHint={!hasOpenedOnce}
          onClick={handleOpen}
          buttonRef={launcherRef}
        />
      )}

      <ChatWindow
        isOpen={isOpen}
        messages={messages}
        isTyping={isTyping}
        onSendMessage={handleSendMessage}
        onMinimize={handleMinimize}
        onClose={handleClose}
        onResetToWelcome={handleResetToWelcome}
        onRouteNavigate={handleRouteNavigate}
      />
    </>
  );
}
