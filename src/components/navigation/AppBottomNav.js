import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useIsAppShell } from '../../../lib/platform/appShell';
import {
  TABS,
  getActiveTab,
  shouldHideBottomNav,
} from '../../../lib/navigation/appBottomNavRoutes';

function HomeIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9v10.5a1.5 1.5 0 0 0 1.5 1.5H10v-6h4v6h3.5a1.5 1.5 0 0 0 1.5-1.5V9" />
    </svg>
  );
}

function LabsIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 3h6" />
      <path d="M10 3v6.2L4.7 18.2A2 2 0 0 0 6.4 21h11.2a2 2 0 0 0 1.7-2.8L14 9.2V3" />
      <path d="M7.4 15h9.2" />
      <circle cx="10.5" cy="18" r=".6" fill="currentColor" stroke="none" />
      <circle cx="13.5" cy="17.2" r=".6" fill="currentColor" stroke="none" />
    </svg>
  );
}

function AccountIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20.5c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
    </svg>
  );
}

function VerifyIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.2 7.5 9.5 4.4-1.3 7.5-4.9 7.5-9.5V6L12 3Z" />
      <path d="m8.8 12.2 2.4 2.4 4.2-4.6" />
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

  return (
    <nav
      aria-label="App navigation"
      aria-hidden={isKeyboardOpen || undefined}
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      className={`fixed bottom-0 inset-x-0 z-40 bg-[#FFFDF8]/95 dark:bg-[#1C1B18]/95 backdrop-blur-md border-t border-[#DED9CE] dark:border-[#383630] shadow-[0_-6px_24px_-12px_rgba(36,35,31,0.14)] dark:shadow-[0_-6px_24px_-12px_rgba(0,0,0,0.45)] transition-all duration-200 motion-reduce:transition-none ${
        isKeyboardOpen
          ? 'translate-y-full opacity-0 pointer-events-none'
          : 'translate-y-0 opacity-100'
      }`}
    >
      <div className="max-w-md mx-auto h-16 px-3 flex items-center justify-around gap-1">
        {TABS.map((tab) => {
          const isActive = activeTabId === tab.id;
          const IconComponent = TAB_ICONS[tab.id];
          const commonClassName = isActive
            ? 'min-w-[44px] min-h-[44px] px-4 rounded-full inline-flex items-center justify-center gap-2 bg-[#E4E9DD] text-[#28533D] dark:bg-[#163F2E] dark:text-[#EAE7DF] font-semibold text-sm transition-all duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFDF8] dark:focus-visible:ring-offset-[#1C1B18]'
            : 'min-w-[44px] min-h-[44px] px-3 rounded-full inline-flex items-center justify-center text-[#69665F] dark:text-[#A09D95] hover:text-[#24231F] dark:hover:text-[#FFFDF8] transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFDF8] dark:focus-visible:ring-offset-[#1C1B18]';

          const sharedProps = {
            className: commonClassName,
            'aria-current': isActive ? 'page' : undefined,
            'aria-label': tab.ariaLabel,
            title: tab.label,
            tabIndex: isKeyboardOpen ? -1 : undefined,
          };

          if (tab.useAnchor) {
            return (
              <a key={tab.id} href={tab.href} {...sharedProps}>
                <IconComponent />
                {isActive && <span>{tab.label}</span>}
              </a>
            );
          }

          return (
            <Link key={tab.id} href={tab.href} {...sharedProps}>
              <IconComponent />
              {isActive && <span>{tab.label}</span>}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
