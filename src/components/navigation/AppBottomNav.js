import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useIsAppShell } from '../../../lib/platform/appShell';
import {
  TABS,
  getActiveTab,
  shouldHideBottomNav,
} from '../../../lib/navigation/appBottomNavRoutes';
import styles from './AppBottomNav.module.css';

function HomeIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path className={styles.f} d="M7 14 16 6l9 8v13H7z" />
      <path
        className={styles.d}
        pathLength={1}
        d="M4 15 16 4.500 28 15M7 13v14h18V13"
      />
      <path className={styles.pop} d="M13 27v-8h6v8" />
    </svg>
  );
}

function LabsIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <g className={styles.rock}>
        <path
          className={`${styles.f} ${styles.liq}`}
          d="M10 20h12l4 6q1 2-2 2H8q-3 0-2-2z"
        />
        <path d="M12 4h8M13 4v9L6 25q-1 3 2 3h16q3 0 2-3l-7-12V4" />
      </g>
      <circle className={styles.b} cx="14" cy="19" r="2" />
      <circle className={styles.b} cx="18" cy="17" r="1.400" />
    </svg>
  );
}

function AccountIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <circle className={styles.ring} cx="16" cy="10" r="8" />
      <g className={styles.pop}>
        <circle className={styles.f} cx="16" cy="10" r="6" />
        <circle cx="16" cy="10" r="6" />
      </g>
      <path className={styles.f} d="M5 28c1-12 21-12 22 0z" />
      <path
        className={styles.d}
        pathLength={1}
        d="M5 28c1-12 21-12 22 0"
      />
    </svg>
  );
}

function VerifyIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path
        className={styles.f}
        d="M16 3 27 7v8c0 7-5 12-11 14C10 27 5 22 5 15V7z"
      />
      <path
        className={styles.d}
        pathLength={1}
        d="M16 3 27 7v8c0 7-5 12-11 14C10 27 5 22 5 15V7z"
      />
      <path className={styles.pop} d="m11 15.500 4 4 7-8" />
    </svg>
  );
}

const TAB_ICONS = {
  home: HomeIcon,
  labs: LabsIcon,
  account: AccountIcon,
  verify: VerifyIcon,
};

const NON_TEXT_INPUT_TYPES = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
]);

function isTextInputElement(el) {
  if (!el || typeof el.tagName !== 'string') return false;
  const tag = el.tagName.toUpperCase();
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable) return true;
  if (tag === 'INPUT') {
    const type = (el.getAttribute?.('type') || el.type || 'text').toLowerCase();
    return !NON_TEXT_INPUT_TYPES.has(type);
  }
  return false;
}

export default function AppBottomNav() {
  const isAppShell = useIsAppShell();
  const router = useRouter();
  const pathname = router?.pathname || '/';
  const isHiddenRoute = shouldHideBottomNav(pathname);
  const isVisible = Boolean(isAppShell && !isHiddenRoute);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const blurTimerRef = useRef(null);
  const baselineViewportHeightRef = useRef(0);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const root = document.documentElement;
    if (isVisible) {
      root.classList.add('am-has-bottom-nav');
    } else {
      root.classList.remove('am-has-bottom-nav');
    }
    return () => {
      root.classList.remove('am-has-bottom-nav');
    };
  }, [isVisible]);

  useEffect(() => {
    if (!isVisible || typeof window === 'undefined' || typeof document === 'undefined') {
      setIsKeyboardOpen(false);
      return undefined;
    }

    const vv = window.visualViewport;
    baselineViewportHeightRef.current = Math.max(
      window.innerHeight || 0,
      vv ? Math.round(vv.height) : 0
    );

    const syncKeyboardState = () => {
      const currentInner = window.innerHeight || 0;
      if (currentInner > baselineViewportHeightRef.current) {
        baselineViewportHeightRef.current = currentInner;
      }
      const vvHeight = vv ? Math.round(vv.height) : currentInner;
      const heightDrop = baselineViewportHeightRef.current - vvHeight;
      const viewportShrunk = heightDrop > 140;
      const inputFocused = isTextInputElement(document.activeElement);
      setIsKeyboardOpen(viewportShrunk || inputFocused);
    };

    const handleFocusIn = (e) => {
      if (blurTimerRef.current) {
        window.clearTimeout(blurTimerRef.current);
        blurTimerRef.current = null;
      }
      if (isTextInputElement(e.target)) {
        setIsKeyboardOpen(true);
      }
    };

    const handleFocusOut = () => {
      if (blurTimerRef.current) {
        window.clearTimeout(blurTimerRef.current);
      }
      blurTimerRef.current = window.setTimeout(() => {
        syncKeyboardState();
      }, 60);
    };

    const handleViewportChange = () => {
      if (vv && baselineViewportHeightRef.current - Math.round(vv.height) <= 80) {
        // Android hardware back can dismiss the keyboard without blurring the input
        if (!isTextInputElement(document.activeElement) || window.innerHeight - Math.round(vv.height) <= 80) {
          setIsKeyboardOpen(false);
          return;
        }
      }
      syncKeyboardState();
    };

    syncKeyboardState();
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('orientationchange', handleViewportChange);
    if (vv) {
      vv.addEventListener('resize', handleViewportChange);
      vv.addEventListener('scroll', handleViewportChange);
    }

    return () => {
      if (blurTimerRef.current) {
        window.clearTimeout(blurTimerRef.current);
        blurTimerRef.current = null;
      }
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('orientationchange', handleViewportChange);
      if (vv) {
        vv.removeEventListener('resize', handleViewportChange);
        vv.removeEventListener('scroll', handleViewportChange);
      }
    };
  }, [isVisible, pathname]);

  if (!isVisible) {
    return null;
  }

  const activeTabId = getActiveTab(pathname);
  const navClassName = [
    styles.am2,
    activeTabId === null ? styles.noActive : '',
    isKeyboardOpen ? styles.kbHidden : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <nav
      aria-label="App navigation"
      aria-hidden={isKeyboardOpen || undefined}
      className={navClassName}
    >
      {activeTabId !== null && (
        <>
          <i aria-hidden="true" />
          <i aria-hidden="true" />
          <i aria-hidden="true" />
        </>
      )}

      {TABS.map((tab) => {
        const isActive = activeTabId === tab.id;
        const IconComponent = TAB_ICONS[tab.id];
        const sharedProps = {
          'aria-current': isActive ? 'page' : undefined,
          'aria-label': tab.ariaLabel,
          title: tab.label,
          tabIndex: isKeyboardOpen ? -1 : undefined,
        };

        if (tab.useAnchor) {
          return (
            <a key={tab.id} href={tab.href} {...sharedProps}>
              <IconComponent />
              <span>{tab.label}</span>
            </a>
          );
        }

        return (
          <Link key={tab.id} href={tab.href} {...sharedProps}>
            <IconComponent />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
