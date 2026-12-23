import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '../../contexts/AuthContext';
import { useBubbleSound } from '../../audio/useBubbleSound';
import Logo from '../Logo';
import GlobalSearchModal from '../search/GlobalSearchModal';
import { isSystemDesignLabEnabled } from '../../../lib/system-design/featureFlag';
import {
  ANDROID_APP_ICON_DIMENSIONS,
  ANDROID_APP_ICON_SRC,
  ANDROID_APP_PLAY_STORE_URL,
} from '../../../lib/platform/androidAppPromo';
import { useHidePurchasesInApp, useIsAppShell } from '../../../lib/platform/appShell';

export default function HomeHeader() {
  const { isAuthenticated } = useAuth();
  const { bubbleDrop } = useBubbleSound();
  const hidePurchasesInApp = useHidePurchasesInApp();
  const isAppShell = useIsAppShell();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    function handleShortcut(e) {
      const target = e.target;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isEditable) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    }
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  return (
    <header className="w-full bg-[#F8F5ED] border-b border-[#DED9CE] sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-2">
        {/* Brand Mark & Identity */}
        <Logo variant="header" href="/" />

        {/* Desktop & Mobile Actions Bar */}
        <nav className="flex items-center space-x-2 sm:space-x-4 lg:space-x-5">
          <a
            href="#algorithm-index"
            className="text-xs sm:text-sm font-medium text-[#69665F] hover:text-[#24231F] transition-colors hidden lg:inline-block whitespace-nowrap"
          >
            Explore Curriculum
          </a>

          <Link
            href="/algorithms"
            className="text-xs sm:text-sm font-medium text-[#69665F] hover:text-[#24231F] transition-colors hidden md:inline-block whitespace-nowrap"
          >
            Catalog
          </Link>

          <Link
            href="/labs/kafka"
            onClick={bubbleDrop}
            className="hidden lg:inline-flex items-center space-x-1 text-xs sm:text-sm font-semibold text-[#28533D] hover:text-[#EF592A] transition-colors whitespace-nowrap"
          >
            <span>Kafka Lab</span>
          </Link>

          <Link
            href="/labs/message-broker"
            onClick={bubbleDrop}
            className="hidden xl:inline-flex items-center space-x-1 text-xs sm:text-sm font-semibold text-[#EF592A] hover:text-[#28533D] transition-colors whitespace-nowrap"
          >
            <span>Broker Lab</span>
          </Link>

          {isSystemDesignLabEnabled() && (
            <a
              href="/labs/system-design"
              onClick={bubbleDrop}
              className="hidden md:inline-flex items-center space-x-1.5 rounded-lg border border-[#28533D]/25 bg-[#FFFDF8] px-3 py-1.5 text-xs sm:text-sm font-semibold text-[#24231F] hover:border-[#EF592A] transition-all hover:scale-[1.02] whitespace-nowrap"
            >
              <span>System Design Lab</span>
              <span className="px-1.5 py-0.5 rounded bg-[#E4E9DD] text-[#28533D] font-mono text-[10px] font-bold">
                FREE LAB
              </span>
            </a>
          )}

          <Link
            href="/certificates/verify"
            className="hidden sm:inline-flex items-center rounded-lg border border-[#28533D]/25 px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-semibold text-[#28533D] hover:bg-[#E4E9DD] transition-colors whitespace-nowrap"
          >
            Verify Certificate
          </Link>

          {/* Compact Search Trigger */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search algorithms and topics"
            title="Search algorithms & topics (Ctrl+K)"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#69665F] hover:text-[#EF592A] hover:bg-[#EAE5D8] transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </button>

          {isAuthenticated ? (
            <div className="hidden sm:flex items-center space-x-3">
              <Link
                href="/dashboard"
                className="text-xs sm:text-sm font-medium text-[#69665F] hover:text-[#24231F] transition-colors whitespace-nowrap"
              >
                Dashboard
              </Link>
              <Link
                href="/app"
                onClick={bubbleDrop}
                className="inline-flex items-center px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
              >
                <span>Continue Learning</span>
                <span className="ml-1.5 font-bold">→</span>
              </Link>
            </div>
          ) : (
            <div className="hidden sm:flex items-center space-x-2 sm:space-x-3">
              <Link
                href="/login"
                onClick={bubbleDrop}
                className="px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold text-[#24231F] hover:text-[#EF592A] transition-colors whitespace-nowrap"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                onClick={bubbleDrop}
                className="inline-flex items-center px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
              >
                Get Started
              </Link>
            </div>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden w-10 h-10 rounded-lg flex items-center justify-center text-[#24231F] hover:bg-[#EAE5D8] transition-colors"
            aria-label="Open mobile navigation"
          >
            {mobileMenuOpen ? '✕' : '☰'}
          </button>
        </nav>
      </div>

      {/* Responsive Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#DED9CE] bg-[#F8F5ED] px-4 py-4 space-y-2.5">
          {isSystemDesignLabEnabled() && (
            <a
              href="/labs/system-design"
              onClick={() => {
                bubbleDrop();
                setMobileMenuOpen(false);
              }}
              className="flex items-center justify-between min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#E4E9DD]/70 border border-[#28533D]/25 text-xs font-bold text-[#24231F]"
            >
              <span>System Design Lab</span>
              <span className="px-2 py-0.5 rounded bg-[#28533D] text-[#FFFDF8] font-mono text-[10px] font-bold">
                FREE LAB
              </span>
            </a>
          )}

          <Link
            href="/cold-emails"
            onClick={() => {
              bubbleDrop();
              setMobileMenuOpen(false);
            }}
            className="flex items-center justify-between min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#EF592A]/35 text-xs font-bold text-[#24231F]"
          >
            <span>Cold Email Outreach Tracker (XLSX)</span>
            <span className="px-2 py-0.5 rounded bg-[#EF592A]/15 text-[#EF592A] font-mono text-[10px] font-bold">
              {hidePurchasesInApp ? 'TOOLKIT' : 'UNLOCK · ₹30'}
            </span>
          </Link>

          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/algorithms"
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-[42px] flex items-center justify-center px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#DED9CE] text-xs font-semibold text-[#24231F]"
            >
              Algorithm Catalog
            </Link>
            <Link
              href="/labs/kafka"
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-[42px] flex items-center justify-center px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#DED9CE] text-xs font-semibold text-[#28533D]"
            >
              Kafka Systems Lab
            </Link>
            <Link
              href="/labs/message-broker"
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-[42px] flex items-center justify-center px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#DED9CE] text-xs font-semibold text-[#EF592A]"
            >
              Message Broker Lab
            </Link>
            <Link
              href="/certificates/verify"
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-[42px] flex items-center justify-center px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#DED9CE] text-xs font-semibold text-[#28533D]"
            >
              Verify Certificate
            </Link>
          </div>

          {!isAppShell && (
            <a
              href={ANDROID_APP_PLAY_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Get the AlgoMania Android app on Google Play"
              onClick={() => {
                bubbleDrop();
                setMobileMenuOpen(false);
              }}
              className="flex items-center justify-between min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#DED9CE] hover:border-[#28533D] text-xs font-bold text-[#24231F] transition-colors"
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <img
                  src={ANDROID_APP_ICON_SRC}
                  alt=""
                  width={ANDROID_APP_ICON_DIMENSIONS.width}
                  height={ANDROID_APP_ICON_DIMENSIONS.height}
                  aria-hidden="true"
                  className="w-5 h-5 object-contain shrink-0 select-none"
                />
                <span className="truncate">Get the Android app</span>
              </span>
              <span className="shrink-0 ml-2 px-2 py-0.5 rounded bg-[#E4E9DD] text-[#28533D] font-mono text-[10px] font-bold">
                GOOGLE PLAY ↗
              </span>
            </a>
          )}

          {isAuthenticated ? (
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[42px] flex items-center justify-center px-3 py-2 rounded-xl bg-[#24231F] text-[#FFFDF8] text-xs font-bold"
              >
                Dashboard
              </Link>
              <Link
                href="/app"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[42px] flex items-center justify-center px-3 py-2 rounded-xl bg-[#EF592A] text-[#FFFDF8] text-xs font-bold"
              >
                Continue Learning →
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/login"
                onClick={() => {
                  bubbleDrop();
                  setMobileMenuOpen(false);
                }}
                className="min-h-[42px] flex items-center justify-center px-3 py-2 rounded-xl bg-[#FFFDF8] border border-[#DED9CE] text-xs font-bold text-[#24231F]"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                onClick={() => {
                  bubbleDrop();
                  setMobileMenuOpen(false);
                }}
                className="min-h-[42px] flex items-center justify-center px-3 py-2 rounded-xl bg-[#EF592A] text-[#FFFDF8] text-xs font-bold"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>
      )}

      <GlobalSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  );
}
