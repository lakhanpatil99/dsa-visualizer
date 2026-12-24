import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  BRIEF_LEFT_OFFSET,
  BRIEF_PANEL_WIDTH,
  ZOOM_CONTROLS_WIDTH,
  ZOOM_PANEL_GAP,
  canOpenBriefAndAssistantTogether,
  formatReferenceSolutionBannerText,
  getCanvasFitViewPadding,
  getDesktopBottomBarBounds,
  getDesktopZoomControlsMarginLeft,
} from '../lib/system-design/canvasLayout.js';
import { shouldHideBottomNav } from '../lib/navigation/appBottomNavRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('System Design Lab — Overlap Prevention & Responsive Layout', () => {
  test('Issue A: Desktop zoom controls sit 16px right of Brief when open and return to bottom-left when closed', () => {
    const openLeft = getDesktopZoomControlsMarginLeft(true);
    const closedLeft = getDesktopZoomControlsMarginLeft(false);

    assert.equal(openLeft, BRIEF_LEFT_OFFSET + BRIEF_PANEL_WIDTH + ZOOM_PANEL_GAP);
    assert.equal(openLeft - (BRIEF_LEFT_OFFSET + BRIEF_PANEL_WIDTH), 16);
    assert.equal(closedLeft, BRIEF_LEFT_OFFSET);
  });

  test('Desktop bottom toolbar bounds never collide across 768, 1024, 1366, and 1920px', () => {
    for (const viewportWidth of [768, 1024, 1366, 1920]) {
      for (const briefOpen of [false, true]) {
        for (const entityEditorOpen of [false, true]) {
          const bounds = getDesktopBottomBarBounds({
            viewportWidth,
            briefOpen,
            entityEditorOpen,
          });
          const minRequiredLeft = briefOpen
            ? BRIEF_LEFT_OFFSET + BRIEF_PANEL_WIDTH + ZOOM_PANEL_GAP + ZOOM_CONTROLS_WIDTH + ZOOM_PANEL_GAP
            : BRIEF_LEFT_OFFSET + ZOOM_CONTROLS_WIDTH + ZOOM_PANEL_GAP;
          assert.ok(bounds.leftPx >= minRequiredLeft);
          assert.ok(
            viewportWidth - bounds.leftPx - bounds.rightPx >= 240,
            `Insufficient unobstructed bottom width (${viewportWidth - bounds.leftPx - bounds.rightPx}px) at ${viewportWidth}px`
          );
        }
      }
    }

    assert.equal(canOpenBriefAndAssistantTogether(768), false);
    assert.equal(canOpenBriefAndAssistantTogether(1024), true);
    assert.equal(canOpenBriefAndAssistantTogether(1366), true);
  });

  test('FitView padding adapts dynamically for open Brief, Assistant, Drawers, Entity Editor, and Walkthrough', () => {
    const closedDesktop = getCanvasFitViewPadding({ viewportWidth: 1366, briefOpen: false });
    const openBriefDesktop = getCanvasFitViewPadding({ viewportWidth: 1366, briefOpen: true });
    assert.ok(parseInt(openBriefDesktop.left, 10) >= 440);
    assert.ok(parseInt(closedDesktop.left, 10) < 120);

    const openAssistant = getCanvasFitViewPadding({
      viewportWidth: 1366,
      briefOpen: true,
      assistantOpen: true,
      walkthroughOpen: true,
    });
    assert.ok(parseInt(openAssistant.right, 10) >= 420);
    assert.ok(parseInt(openAssistant.bottom, 10) >= 180);

    const mobilePadding = getCanvasFitViewPadding({ viewportWidth: 360, walkthroughOpen: true });
    assert.ok(parseInt(mobilePadding.bottom, 10) >= 200);
  });

  test('Issue B: Arrow hint hides behind corner "i" button (Esc/outside-click/toggle) and status toast auto-clears in 3s without blocking clicks', () => {
    const shellSrc = read('src/components/system-design/SystemDesignLabShell.js');

    // Status toast: top center, 3s timeout, live announcement, pointer-events-none
    assert.match(shellSrc, /data-testid="canvas-status-toast"/);
    assert.match(shellSrc, /role="status"/);
    assert.match(shellSrc, /aria-live="polite"/);
    assert.match(shellSrc, /pointer-events-none/);
    assert.match(shellSrc, /setTimeout\(\(\)\s*=>\s*\{\s*setStatusNotice\(''\);\s*\},\s*3000\)/);

    // Arrow hint popover: triggered by corner button, closes on outside click + Esc + toggle
    assert.match(shellSrc, /data-testid="arrow-hint-btn"/);
    assert.match(shellSrc, /data-testid="arrow-hint-popover"/);
    assert.match(shellSrc, /arrowHintRef\.current\.contains/);
    assert.match(shellSrc, /setArrowHintOpen\(false\)/);
  });

  test('Mobile (<768px): Brief & Entity Editor use mutually exclusive scrollable bottom sheets, hide zoom/toolbars, keep >=44px touch targets & safe areas, and keep Android app nav hidden', () => {
    const briefSrc = read('src/components/system-design/ProblemBriefCard.js');
    const shellSrc = read('src/components/system-design/SystemDesignLabShell.js');
    const canvasSrc = read('src/components/system-design/SystemDesignCanvas.js');
    const panelSrc = read('src/components/system-design/WhatComesNextPanel.js');

    // Brief bottom sheet + internal scroll + bottom padding
    assert.match(briefSrc, /max-h-\[82dvh\] rounded-t-3xl/);
    assert.match(briefSrc, /overflow-y-auto/);
    assert.match(briefSrc, /pb-\[max\(1\.75rem,env\(safe-area-inset-bottom,0px\)\)\]/);
    assert.match(briefSrc, /md:pb-6/);

    // Entity editor bottom sheet + 44px controls
    assert.match(shellSrc, /data-testid="entity-editor-panel"/);
    assert.match(shellSrc, /data-testid="close-entity-editor-btn"/);
    assert.match(shellSrc, /max-h-\[78dvh\]/);
    assert.doesNotMatch(shellSrc, /min-h-\[32px\]|min-h-\[36px\]|min-h-\[38px\]|min-h-\[40px\]/);
    assert.doesNotMatch(panelSrc, /min-h-\[32px\]|min-h-\[34px\]|min-h-\[40px\]/);

    // Mobile sheet hides zoom controls & bottom toolbars
    assert.match(shellSrc, /hideZoomControls=\{mobileSheetOpen\}/);
    assert.match(shellSrc, /mobileSheetOpen \? 'hidden md:flex' : 'flex'/);
    assert.match(canvasSrc, /hideZoomControls \? '!hidden md:!flex' : '!flex'/);

    // Safe areas + Android app isolation
    assert.match(shellSrc, /env\(safe-area-inset-top/);
    assert.match(shellSrc, /env\(safe-area-inset-bottom/);
    assert.equal(shouldHideBottomNav('/labs/system-design'), true);
  });

  test('Reference solution banner shows dynamic saved time or falls back cleanly when unsaved/failed without overlapping Restore button', () => {
    assert.equal(
      formatReferenceSolutionBannerText('10:40 AM'),
      'Reference solution. Your design was saved at 10:40 AM.'
    );
    assert.equal(formatReferenceSolutionBannerText(null), 'Reference solution.');
    assert.equal(formatReferenceSolutionBannerText(undefined), 'Reference solution.');
    assert.equal(formatReferenceSolutionBannerText('   '), 'Reference solution.');

    const shellSrc = read('src/components/system-design/SystemDesignLabShell.js');
    assert.equal(shellSrc.includes('Viewing Reference Solution'), false);
    assert.match(shellSrc, /formatReferenceSolutionBannerText\(saveStamp\)/);
    assert.match(shellSrc, /setSaveStamp\(null\)/);
    assert.match(shellSrc, /data-testid="reference-solution-banner-text"/);
    assert.match(shellSrc, /shrink-0 min-h-\[44px\][\s\S]*Restore my design/);
  });
});
