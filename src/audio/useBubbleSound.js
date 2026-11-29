/**
 * AlgoMania useBubbleSound Hook
 * Provides debounced bubble-drop sound triggers for UI interactions.
 * React Strict Mode safe — uses useRef for timestamp tracking.
 */

import { useCallback, useRef } from 'react';
import { dispatchAudio } from './AudioEventDispatcher.js';
import { AudioEventTypes } from './AudioEventTypes.js';

const DEFAULT_COOLDOWN = 120; // ms

/**
 * Returns memoized bubble-sound trigger functions.
 * All functions are safe to call rapidly — built-in debounce prevents overlap.
 */
export function useBubbleSound() {
  const lastTriggered = useRef({});

  const playWithCooldown = useCallback((eventType, cooldown = DEFAULT_COOLDOWN) => {
    const now = Date.now();
    const last = lastTriggered.current[eventType] || 0;
    if (now - last < cooldown) return;
    lastTriggered.current[eventType] = now;
    dispatchAudio(eventType);
  }, []);

  /** Primary CTA bubble-drop — buttons, main actions */
  const bubbleDrop = useCallback(() => {
    playWithCooldown(AudioEventTypes.UI_BUBBLE_DROP, 120);
  }, [playWithCooldown]);

  /** Light bubble — modals, dropdowns, secondary interactions */
  const bubbleDropLight = useCallback(() => {
    playWithCooldown(AudioEventTypes.UI_BUBBLE_DROP_LIGHT, 100);
  }, [playWithCooldown]);

  /** Page entry sound — once per page load */
  const pageEnter = useCallback(() => {
    playWithCooldown(AudioEventTypes.UI_PAGE_ENTER, 800);
  }, [playWithCooldown]);

  /** Auth success chime — login/register success */
  const authSuccess = useCallback(() => {
    playWithCooldown(AudioEventTypes.UI_AUTH_SUCCESS, 500);
  }, [playWithCooldown]);

  return { bubbleDrop, bubbleDropLight, pageEnter, authSuccess };
}

export default useBubbleSound;
