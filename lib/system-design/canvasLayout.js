/**
 * Pure geometry helpers for non-overlapping System Design Lab panels,
 * zoom controls, bottom toolbars, and dynamic React Flow fitView padding.
 */

export const DESKTOP_BREAKPOINT = 768;
export const SIDE_DRAWER_BREAKPOINT = 1024;
export const BRIEF_LEFT_OFFSET = 12;
export const BRIEF_PANEL_WIDTH = 350;
export const ZOOM_PANEL_GAP = 16;
export const ZOOM_CONTROLS_WIDTH = 46;
export const ENTITY_EDITOR_WIDTH_MD = 276;
export const ENTITY_EDITOR_WIDTH_LG = 288;
export const ADD_DRAWER_WIDTH = 360;
export const RESULTS_DRAWER_WIDTH = 370;
export const ASSISTANT_DRAWER_WIDTH = 400;

/**
 * Returns the CSS left margin (in px) for React Flow <Controls position="bottom-left">
 * on desktop (>= 768px): 16px to the right of the open Brief panel, or 12px at bottom-left when closed.
 */
export function getDesktopZoomControlsMarginLeft(briefOpen) {
  if (briefOpen) {
    return BRIEF_LEFT_OFFSET + BRIEF_PANEL_WIDTH + ZOOM_PANEL_GAP;
  }
  return BRIEF_LEFT_OFFSET;
}

/**
 * Below 1024px (e.g. 768px tablets), Brief + Zoom (424px) and Assistant (400px)
 * exceed the viewport width and would collide, so they mutually exclude each other below lg.
 */
export function canOpenBriefAndAssistantTogether(viewportWidth) {
  return typeof viewportWidth !== 'number' || viewportWidth >= SIDE_DRAWER_BREAKPOINT;
}

/**
 * Computes safe horizontal insets (in px) for the desktop bottom toolbar stack
 * (Walkthrough + Undo/Redo/Connect/Results) so it never collides with Brief, Zoom,
 * Entity Editor, or open right-side drawers.
 */
export function getDesktopBottomBarBounds({
  viewportWidth = 1366,
  briefOpen = false,
  entityEditorOpen = false,
  addPanelOpen = false,
  resultsOpen = false,
  assistantOpen = false,
} = {}) {
  const leftPx = getDesktopZoomControlsMarginLeft(briefOpen) + ZOOM_CONTROLS_WIDTH + ZOOM_PANEL_GAP;

  let rightPx = 16;
  if (assistantOpen) {
    rightPx = ASSISTANT_DRAWER_WIDTH + 16;
  } else if ((addPanelOpen || resultsOpen) && viewportWidth >= SIDE_DRAWER_BREAKPOINT) {
    rightPx = Math.max(ADD_DRAWER_WIDTH, RESULTS_DRAWER_WIDTH) + 16;
  } else if (entityEditorOpen && viewportWidth >= SIDE_DRAWER_BREAKPOINT) {
    rightPx = ENTITY_EDITOR_WIDTH_LG + 24;
  }

  return { leftPx, rightPx };
}

/**
 * Computes React Flow fitView asymmetric pixel padding so diagram nodes fit inside
 * the unobstructed canvas area when Brief, Zoom, MiniMap, Entity Editor, Walkthrough,
 * or right drawers are open.
 */
export function getCanvasFitViewPadding({
  viewportWidth = 1366,
  briefOpen = false,
  entityEditorOpen = false,
  addPanelOpen = false,
  resultsOpen = false,
  assistantOpen = false,
  walkthroughOpen = false,
} = {}) {
  const isDesktop = viewportWidth >= DESKTOP_BREAKPOINT;

  if (!isDesktop) {
    return {
      top: '72px',
      left: walkthroughOpen ? '68px' : '64px',
      right: '24px',
      bottom: walkthroughOpen ? '208px' : '84px',
    };
  }

  const leftPx = briefOpen
    ? BRIEF_LEFT_OFFSET + BRIEF_PANEL_WIDTH + ZOOM_PANEL_GAP + ZOOM_CONTROLS_WIDTH + 20
    : BRIEF_LEFT_OFFSET + ZOOM_CONTROLS_WIDTH + 24;

  let rightPx = 228; // Leaves room for top-right Add button & desktop MiniMap
  if (assistantOpen) {
    rightPx = ASSISTANT_DRAWER_WIDTH + 24;
  } else if ((addPanelOpen || resultsOpen) && viewportWidth >= SIDE_DRAWER_BREAKPOINT) {
    rightPx = Math.max(ADD_DRAWER_WIDTH, RESULTS_DRAWER_WIDTH) + 24;
  } else if (entityEditorOpen) {
    const editorWidth =
      viewportWidth >= SIDE_DRAWER_BREAKPOINT ? ENTITY_EDITOR_WIDTH_LG : ENTITY_EDITOR_WIDTH_MD;
    rightPx = editorWidth + 28;
  } else if (viewportWidth < SIDE_DRAWER_BREAKPOINT) {
    rightPx = 216;
  }

  const bottomPx = walkthroughOpen ? 184 : 88;

  return {
    top: '68px',
    left: `${leftPx}px`,
    right: `${rightPx}px`,
    bottom: `${bottomPx}px`,
  };
}

/**
 * Formats the reference-solution banner text without claiming the user's design
 * was saved if no valid timestamp exists or saving failed.
 */
export function formatReferenceSolutionBannerText(saveStamp) {
  const time = typeof saveStamp === 'string' ? saveStamp.trim() : '';
  if (!time) {
    return 'Reference solution.';
  }
  return `Reference solution. Your design was saved at ${time}.`;
}
