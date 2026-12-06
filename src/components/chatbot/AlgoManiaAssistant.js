import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import ChatLauncher from './ChatLauncher';
import ChatWindow from './ChatWindow';
import { matchIntent } from '../../../lib/chatbot/intentMatcher';

const STORAGE_KEY = 'algomania_assistant_state_v1';

// Exclude internal admin / auth-debug pages so the public guide stays focused
const HIDDEN_ROUTE_PREFIXES = ['/admin', '/test-'];

function makeId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function AlgoManiaAssistant() {
  const router = useRouter();
  const launcherRef = useRef(null);
  const typingTimerRef = useRef(null);

  const [isOpen, setIsOpen] = useState(false);
  const [hasOpenedOnce, setHasOpenedOnce] = useState(false);
  const [messages, setMessages] = useState([]);
  const [lastIntentId, setLastIntentId] = useState(null);
  const [isTyping, setIsTyping] = useState(false);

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

  // Cleanup any pending typing indicator timeout on unmount
  useEffect(() => {
    return () => {
      if (typingTimerRef.current) {
        window.clearTimeout(typingTimerRef.current);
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
    if (typingTimerRef.current) {
      window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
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
      if (!text) return;

      if (typingTimerRef.current) {
        window.clearTimeout(typingTimerRef.current);
      }

      const userMsg = {
        id: makeId('user'),
        sender: 'user',
        text,
      };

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

      const deliverReply = () => {
        const botMsg = {
          id: makeId('bot'),
          sender: 'assistant',
          text: reply.answer,
          actions: reply.actions || [],
          followUps: reply.followUps || [],
          isFallback: Boolean(reply.isFallback),
          intentId: reply.intentId,
        };
        setMessages((prev) => [...prev, botMsg]);
        setLastIntentId(reply.intentId);
        setIsTyping(false);
      };

      if (prefersReducedMotion) {
        deliverReply();
      } else {
        typingTimerRef.current = window.setTimeout(deliverReply, 220);
      }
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
