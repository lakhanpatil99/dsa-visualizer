export const POLL_INTERVAL_MS = 60000;
export const FOCUS_REFRESH_MIN_GAP_MS = 10000;

/**
 * Returns true if enough time has elapsed since the last refresh for a
 * focus, visibility, or reconnect trigger to run without spamming the API.
 */
export function shouldTriggerFocusRefresh(
  lastRefreshAt,
  nowMs = Date.now(),
  minGapMs = FOCUS_REFRESH_MIN_GAP_MS
) {
  if (lastRefreshAt === null || lastRefreshAt === undefined) {
    return true;
  }
  return nowMs - lastRefreshAt >= minGapMs;
}

/**
 * Starts a visibility-aware polling loop (60s default) that pauses its
 * timer while the tab is hidden (`document.hidden`), refreshes once when
 * returning to focus/visibility/online after a 10s minimum gap, and cleans
 * up all timers and listeners on unmount.
 */
export function startVisibilityPolling({
  onRefresh,
  intervalMs = POLL_INTERVAL_MS,
  minFocusGapMs = FOCUS_REFRESH_MIN_GAP_MS,
  initialRefreshAt = Date.now(),
  doc = typeof document !== 'undefined' ? document : null,
  win = typeof window !== 'undefined' ? window : null,
  now = () => Date.now(),
}) {
  let intervalId = null;
  let lastRefreshAt = initialRefreshAt;

  const isVisible = () => {
    if (!doc) return true;
    if (typeof doc.hidden === 'boolean') return !doc.hidden;
    return doc.visibilityState !== 'hidden';
  };

  const runRefresh = () => {
    lastRefreshAt = now();
    return onRefresh();
  };

  const stopTimer = () => {
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  };

  const startTimer = () => {
    if (intervalId === null && isVisible()) {
      intervalId = setInterval(() => {
        if (isVisible()) {
          runRefresh();
        }
      }, intervalMs);
    }
  };

  const handleFocusOrOnline = () => {
    if (!isVisible()) return;
    const currentNow = now();
    if (shouldTriggerFocusRefresh(lastRefreshAt, currentNow, minFocusGapMs)) {
      runRefresh();
    }
  };

  const handleVisibilityChange = () => {
    if (!isVisible()) {
      stopTimer();
      return;
    }
    startTimer();
    const currentNow = now();
    if (shouldTriggerFocusRefresh(lastRefreshAt, currentNow, minFocusGapMs)) {
      runRefresh();
    }
  };

  startTimer();

  if (win && typeof win.addEventListener === 'function') {
    win.addEventListener('focus', handleFocusOrOnline);
    win.addEventListener('online', handleFocusOrOnline);
  }
  if (doc && typeof doc.addEventListener === 'function') {
    doc.addEventListener('visibilitychange', handleVisibilityChange);
  }

  return function cleanup() {
    stopTimer();
    if (win && typeof win.removeEventListener === 'function') {
      win.removeEventListener('focus', handleFocusOrOnline);
      win.removeEventListener('online', handleFocusOrOnline);
    }
    if (doc && typeof doc.removeEventListener === 'function') {
      doc.removeEventListener('visibilitychange', handleVisibilityChange);
    }
  };
}
