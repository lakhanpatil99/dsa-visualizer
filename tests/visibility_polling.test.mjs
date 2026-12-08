import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  POLL_INTERVAL_MS,
  FOCUS_REFRESH_MIN_GAP_MS,
  shouldTriggerFocusRefresh,
  startVisibilityPolling,
} from '../src/utils/visibilityPolling.js';

function createFakeTarget(initialHidden = false) {
  const listeners = new Map();
  return {
    hidden: initialHidden,
    visibilityState: initialHidden ? 'hidden' : 'visible',
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatch(type) {
      for (const fn of listeners.get(type) || []) {
        fn();
      }
    },
    listenerCount(type) {
      return listeners.get(type)?.size || 0;
    },
  };
}

test('polling defaults use 60s interval and 10s focus cooldown', () => {
  assert.equal(POLL_INTERVAL_MS, 60000);
  assert.equal(FOCUS_REFRESH_MIN_GAP_MS, 10000);
});

test('shouldTriggerFocusRefresh enforces the 10-second minimum gap', () => {
  assert.equal(shouldTriggerFocusRefresh(null, 5000), true);
  assert.equal(shouldTriggerFocusRefresh(undefined, 5000), true);
  assert.equal(shouldTriggerFocusRefresh(10000, 10000), false);
  assert.equal(shouldTriggerFocusRefresh(10000, 19999), false);
  assert.equal(shouldTriggerFocusRefresh(10000, 20000), true);
  assert.equal(shouldTriggerFocusRefresh(10000, 25000), true);
});

test('startVisibilityPolling pauses when hidden, refreshes once on return, and throttles rapid tab switches', async () => {
  let currentNow = 0;
  let refreshCount = 0;
  const doc = createFakeTarget(false);
  const win = createFakeTarget(false);

  const cleanup = startVisibilityPolling({
    onRefresh: () => {
      refreshCount += 1;
    },
    intervalMs: 60000,
    minFocusGapMs: 10000,
    initialRefreshAt: 0,
    doc,
    win,
    now: () => currentNow,
  });

  try {
    // Immediate focus right after mount (2s) stays blocked by 10s gap
    currentNow = 2000;
    win.dispatch('focus');
    assert.equal(refreshCount, 0);

    // Tab hidden pauses interval cleanly
    currentNow = 15000;
    doc.hidden = true;
    doc.visibilityState = 'hidden';
    doc.dispatch('visibilitychange');

    // Focus/online while hidden do not fire
    win.dispatch('focus');
    win.dispatch('online');
    assert.equal(refreshCount, 0);

    // Switching back to visible after >= 10s refreshes ONCE; browser's immediate focus event is deduplicated
    currentNow = 25000;
    doc.hidden = false;
    doc.visibilityState = 'visible';
    doc.dispatch('visibilitychange');
    win.dispatch('focus');
    assert.equal(refreshCount, 1);

    // Rapid alt-tabbing within 10s is ignored
    currentNow = 28000;
    win.dispatch('focus');
    currentNow = 32000;
    doc.dispatch('visibilitychange');
    assert.equal(refreshCount, 1);

    // Focus again after 10s refreshes once more
    currentNow = 36000;
    win.dispatch('focus');
    assert.equal(refreshCount, 2);
  } finally {
    cleanup();
    assert.equal(win.listenerCount('focus'), 0);
    assert.equal(win.listenerCount('online'), 0);
    assert.equal(doc.listenerCount('visibilitychange'), 0);
  }
});

test('target pages wire up visibility-aware polling cleanly and keep manual refresh controls', () => {
  const files = [
    'pages/competitions/index.js',
    'pages/certificates/index.js',
    'pages/internships/my-applications.js',
  ];

  for (const relPath of files) {
    const src = fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
    assert.match(src, /startVisibilityPolling/, `${relPath} must use startVisibilityPolling`);
    assert.doesNotMatch(src, /setInterval\([^,]+,\s*(12000|15000)\)/, `${relPath} must not keep old 12s/15s polling`);
  }

  const compSrc = fs.readFileSync(path.join(process.cwd(), 'pages/competitions/index.js'), 'utf8');
  assert.match(compSrc, /Refresh progress/);
  assert.match(compSrc, /shouldFetchCatalog\s*=\s*!silent\s*\|\|\s*challengesRef\.current\.length\s*===\s*0/);
  assert.match(compSrc, /solvedChallengeIds/);
});
