import React, { useState, useContext, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth } from '../contexts/AuthContext';
import { DarkModeContext } from '../../context/ThemeContext';
import Logo from './Logo';
import AudioControls from './AudioControls';
import { useBubbleSound } from '../audio/useBubbleSound';
import GlobalSearchModal from './search/GlobalSearchModal';
import { isSystemDesignLabEnabled } from '../../lib/system-design/featureFlag';
import {
  ANDROID_APP_ICON_DIMENSIONS,
  ANDROID_APP_ICON_SRC,
  ANDROID_APP_PLAY_STORE_URL,
} from '../../lib/platform/androidAppPromo';
import { useHidePurchasesInApp, useIsAppShell } from '../../lib/platform/appShell';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const hidePurchasesInApp = useHidePurchasesInApp();
  const isAppShell = useIsAppShell();
  const { isDarkMode, toggleDarkMode } = useContext(DarkModeContext);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const dropdownRef = useRef(null);
  const moreRef = useRef(null);
  const router = useRouter();
  const { bubbleDrop } = useBubbleSound();

  // Ctrl+K / Cmd+K global search shortcut (never fires while typing in inputs)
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

  // Close dropdowns on route change
  useEffect(() => {
    setDropdownOpen(false);
    setMoreOpen(false);
    setMobileMenuOpen(false);
  }, [router.asPath]);

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
      if (moreRef.current && !moreRef.current.contains(event.target)) {
        setMoreOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const curriculumCategories = [
    { label: 'Sorting Algorithms', href: '/sorting', badge: 'O(n log n)' },
    { label: 'Graph Algorithms', href: '/graphs', badge: 'BFS / DFS / Dijkstra' },
    { label: 'Route Laboratory', href: '/graphs/route-lab', badge: 'Map Simulation' },
    { label: 'Tree Structures', href: '/trees', badge: 'BST & Traversals' },
    { label: 'Data Structures Hub', href: '/data-structures', badge: 'Lists / Stacks / Heaps' },
    { label: 'Searching Algorithms', href: '/data-structures/searching', badge: 'Binary & Jump' },
    { label: 'Dynamic Programming', href: '/dynamic-programming', badge: '0/1 Knapsack / LCS' },
    { label: 'String Matching', href: '/strings', badge: 'KMP Pattern Search' },
    { label: 'Backtracking Lab', href: '/backtracking', badge: 'N-Queens Solver' },
    { label: 'Kafka Distributed Systems Lab', href: '/labs/kafka', badge: 'Event Streaming' },
    { label: 'Message Broker & Queue Lab', href: '/labs/message-broker', badge: '12 Labs · Brokers' },
    ...(isSystemDesignLabEnabled()
      ? [{ label: 'System Design Lab', href: '/labs/system-design', badge: '23 HLD · 5 LLD' }]
      : []),
  ];

  const isActive = (href) => router.pathname === href;

  return (
    <nav className="sticky top-0 z-50 w-full bg-[#F8F5ED]/95 dark:bg-[#1C1B18]/95 backdrop-blur-md border-b border-[#DED9CE] dark:border-[#2E2C27] transition-colors duration-200">
      <div className="max-w-screen-2xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-2 h-16 sm:h-[72px]">
          {/* Brand Logo */}
          <Logo variant="header" href="/" surfaceOnDark />

          {/* Desktop Navigation Links */}
          <div className="hidden lg:flex items-center space-x-0.5 xl:space-x-1 min-w-0">
            {/* Curriculum Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  setDropdownOpen((prev) => !prev);
                }}
                className={`px-2.5 xl:px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center space-x-1 ${
                  dropdownOpen
                    ? 'bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#E4E9DD]'
                    : 'text-[#24231F] dark:text-[#EAE7DF] hover:bg-[#EAE5D8] dark:hover:bg-[#272622]'
                }`}
              >
                <span>Curriculum</span>
                <span className={`text-[10px] transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`}>
                  ▼
                </span>
              </button>

              {dropdownOpen && (
                <div className="absolute left-0 mt-2 w-80 bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] rounded-xl shadow-lg p-2 z-50 animate-fadeIn">
                  <div className="px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-[#69665F] dark:text-[#8E8B83] border-b border-[#DED9CE] dark:border-[#383630] mb-1">
                    Algorithm Domains
                  </div>
                  {curriculumCategories.map((item) =>
                    item.href.startsWith('/labs/system-design') ? (
                      <a
                        key={item.label}
                        href={item.href}
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[#24231F] dark:text-[#FFFDF8] hover:bg-[#F8F5ED] dark:hover:bg-[#2F2E29] transition-colors group"
                      >
                        <span className="font-semibold group-hover:text-[#EF592A] transition-colors">
                          {item.label}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#E4E9DD]">
                          {item.badge}
                        </span>
                      </a>
                    ) : (
                      <Link
                        key={item.label}
                        href={item.href}
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[#24231F] dark:text-[#FFFDF8] hover:bg-[#F8F5ED] dark:hover:bg-[#2F2E29] transition-colors group"
                      >
                        <span className="font-semibold group-hover:text-[#EF592A] transition-colors">
                          {item.label}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#E4E9DD]">
                          {item.badge}
                        </span>
                      </Link>
                    )
                  )}

                  <div className="mt-1.5 pt-1.5 border-t border-[#DED9CE] dark:border-[#383630] space-y-1">
                    <Link
                      href="/system-design-notes"
                      onClick={() => {
                        bubbleDrop();
                        setDropdownOpen(false);
                      }}
                      className="flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] bg-[#FAF8F3] dark:bg-[#1D1C19] hover:bg-[#E4E9DD]/60 dark:hover:bg-[#28382F] transition-colors group"
                    >
                      <span className="group-hover:text-[#28533D] dark:group-hover:text-[#88C49F] transition-colors">
                        System Design Notes
                      </span>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#EF592A]/15 text-[#EF592A]">
                        {hidePurchasesInApp ? 'PLAYBOOK' : 'PREMIUM · ₹15'}
                      </span>
                    </Link>
                    <Link
                      href="/cold-emails"
                      onClick={() => {
                        bubbleDrop();
                        setDropdownOpen(false);
                      }}
                      className="flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] bg-[#FAF8F3] dark:bg-[#1D1C19] hover:bg-[#EF592A]/10 transition-colors group"
                    >
                      <span className="group-hover:text-[#EF592A] transition-colors">
                        Cold Email Tracker (XLSX)
                      </span>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#EF592A]/15 text-[#EF592A]">
                        {hidePurchasesInApp ? 'TOOLKIT' : 'UNLOCK · ₹30'}
                      </span>
                    </Link>
                    <Link
                      href="/my-downloads"
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[#69665F] dark:text-[#A09D95] hover:bg-[#F8F5ED] dark:hover:bg-[#2F2E29] transition-colors"
                    >
                      <span>My Downloads &amp; Receipts</span>
                      <span className="text-[10px] font-mono">Vault →</span>
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Career & Achievement Links */}
            <Link
              href="/internships"
              className={`hidden xl:inline-flex px-2 xl:px-2.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                isActive('/internships') || router.pathname.startsWith('/internships')
                  ? 'bg-[#28533D] text-[#FFFDF8]'
                  : 'text-[#24231F] dark:text-[#EAE7DF] hover:bg-[#EAE5D8] dark:hover:bg-[#272622]'
              }`}
            >
              Internships
            </Link>

            <Link
              href="/competitions"
              className={`hidden xl:inline-flex px-2 xl:px-2.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                isActive('/competitions')
                  ? 'bg-[#EF592A] text-[#FFFDF8]'
                  : 'text-[#24231F] dark:text-[#EAE7DF] hover:bg-[#EAE5D8] dark:hover:bg-[#272622]'
              }`}
            >
              Competitions
            </Link>

            <Link
              href="/certificates"
              className={`hidden 2xl:inline-flex px-2 xl:px-2.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                isActive('/certificates') || router.pathname.startsWith('/certificates')
                  ? 'bg-[#28533D] text-[#FFFDF8]'
                  : 'text-[#24231F] dark:text-[#EAE7DF] hover:bg-[#EAE5D8] dark:hover:bg-[#272622]'
              }`}
            >
              Certificates
            </Link>

            <Link
              href="/certificates/verify"
              className={`hidden 2xl:inline-flex px-2 xl:px-2.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                router.pathname.startsWith('/certificates/verify')
                  ? 'bg-[#E4E9DD] text-[#28533D]'
                  : 'text-[#24231F] dark:text-[#EAE7DF] hover:bg-[#EAE5D8] dark:hover:bg-[#272622]'
              }`}
            >
              Verify
            </Link>

            {/* Direct Links */}
            <Link
              href="/algorithms"
              className={`px-2 xl:px-2.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                isActive('/algorithms')
                  ? 'bg-[#EF592A] text-[#FFFDF8]'
                  : 'text-[#24231F] dark:text-[#EAE7DF] hover:bg-[#EAE5D8] dark:hover:bg-[#272622]'
              }`}
            >
              Catalog
            </Link>

            <Link
              href="/system-design-notes"
              onClick={bubbleDrop}
              className={`hidden xl:inline-flex px-2 xl:px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all hover:scale-[1.02] items-center space-x-1.5 ${
                isActive('/system-design-notes')
                  ? 'bg-[#28533D] text-[#FFFDF8]'
                  : 'text-[#24231F] dark:text-[#EAE7DF] hover:bg-[#EAE5D8] dark:hover:bg-[#272622]'
              }`}
            >
              <span>System Design Notes</span>
              <span
                className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded ${
                  isActive('/system-design-notes')
                    ? 'bg-[#FFFDF8]/20 text-[#FFFDF8]'
                    : 'bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#88C49F]'
                }`}
              >
                {hidePurchasesInApp ? (
                  'PDF'
                ) : (
                  <>
                    <span className="hidden 2xl:inline">PREMIUM · </span>₹15
                  </>
                )}
              </span>
            </Link>

            <Link
              href="/compare"
              className={`hidden 2xl:inline-flex px-2 xl:px-2.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                isActive('/compare')
                  ? 'bg-[#EF592A] text-[#FFFDF8]'
                  : 'text-[#24231F] dark:text-[#EAE7DF] hover:bg-[#EAE5D8] dark:hover:bg-[#272622]'
              }`}
            >
              Compare
            </Link>

            <Link
              href="/graphs/route-lab"
              className={`hidden 2xl:inline-flex px-2 xl:px-2.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                isActive('/graphs/route-lab')
                  ? 'bg-[#EF592A] text-[#FFFDF8]'
                  : 'text-[#24231F] dark:text-[#EAE7DF] hover:bg-[#EAE5D8] dark:hover:bg-[#272622]'
              }`}
            >
              Route Lab
            </Link>

            {/* Responsive More Menu (prevents logo compression on 1024px–1535px desktops) */}
            <div className="relative 2xl:hidden" ref={moreRef}>
              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  setMoreOpen((prev) => !prev);
                }}
                aria-expanded={moreOpen}
                className={`px-2 xl:px-2.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center space-x-1 ${
                  moreOpen
                    ? 'bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#E4E9DD]'
                    : 'text-[#24231F] dark:text-[#EAE7DF] hover:bg-[#EAE5D8] dark:hover:bg-[#272622]'
                }`}
              >
                <span>More</span>
                <span className={`text-[10px] transition-transform duration-200 ${moreOpen ? 'rotate-180' : ''}`}>
                  ▼
                </span>
              </button>

              {moreOpen && (
                <div className="absolute left-0 mt-2 w-60 bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] rounded-xl shadow-lg p-1.5 z-50 animate-fadeIn space-y-0.5">
                  <Link
                    href="/internships"
                    onClick={() => setMoreOpen(false)}
                    className="xl:hidden flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] hover:bg-[#F8F5ED] dark:hover:bg-[#2F2E29]"
                  >
                    <span>Internships</span>
                  </Link>
                  <Link
                    href="/competitions"
                    onClick={() => setMoreOpen(false)}
                    className="xl:hidden flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] hover:bg-[#F8F5ED] dark:hover:bg-[#2F2E29]"
                  >
                    <span>Competitions</span>
                  </Link>
                  <Link
                    href="/certificates"
                    onClick={() => setMoreOpen(false)}
                    className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] hover:bg-[#F8F5ED] dark:hover:bg-[#2F2E29]"
                  >
                    <span>Certificates</span>
                  </Link>
                  <Link
                    href="/certificates/verify"
                    onClick={() => setMoreOpen(false)}
                    className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] hover:bg-[#F8F5ED] dark:hover:bg-[#2F2E29]"
                  >
                    <span>Verify Certificate</span>
                  </Link>
                  <Link
                    href="/system-design-notes"
                    onClick={() => {
                      bubbleDrop();
                      setMoreOpen(false);
                    }}
                    className="xl:hidden flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] hover:bg-[#F8F5ED] dark:hover:bg-[#2F2E29]"
                  >
                    <span>System Design Notes</span>
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#88C49F]">
                      {hidePurchasesInApp ? 'PDF' : '₹15'}
                    </span>
                  </Link>
                  <Link
                    href="/compare"
                    onClick={() => setMoreOpen(false)}
                    className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] hover:bg-[#F8F5ED] dark:hover:bg-[#2F2E29]"
                  >
                    <span>Compare Algorithms</span>
                  </Link>
                  <Link
                    href="/graphs/route-lab"
                    onClick={() => setMoreOpen(false)}
                    className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] hover:bg-[#F8F5ED] dark:hover:bg-[#2F2E29]"
                  >
                    <span>Route Lab</span>
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Right Action Area */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Global Search Trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search algorithms and topics"
              title="Search algorithms & topics (Ctrl+K)"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#69665F] dark:text-[#A09D95] hover:text-[#EF592A] dark:hover:text-[#FFFDF8] hover:bg-[#EAE5D8] dark:hover:bg-[#272622] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </button>

            {/* Audio Experience Controls */}
            <AudioControls />

            {/* Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleDarkMode}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#69665F] dark:text-[#A09D95] hover:text-[#24231F] dark:hover:text-[#FFFDF8] hover:bg-[#EAE5D8] dark:hover:bg-[#272622] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
              title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle dark mode"
            >
              {isDarkMode ? '☀️' : '🌙'}
            </button>

            {isAuthenticated ? (
              <div className="hidden sm:flex items-center gap-1.5 pl-1 border-l border-[#DED9CE]/80 dark:border-[#383630]">
                <Link
                  href="/dashboard"
                  className={`h-9 px-3 rounded-xl inline-flex items-center text-xs font-mono font-bold whitespace-nowrap transition-all ${
                    isActive('/dashboard')
                      ? 'bg-[#24231F] dark:bg-[#FFFDF8] text-[#FFFDF8] dark:text-[#24231F] shadow-2xs'
                      : 'text-[#24231F] dark:text-[#EAE7DF] hover:bg-[#EAE5D8] dark:hover:bg-[#272622]'
                  }`}
                >
                  Dashboard
                </Link>
                <Link
                  href="/app"
                  className="h-9 px-3.5 rounded-xl inline-flex items-center text-xs font-semibold whitespace-nowrap bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] shadow-xs transition-all hover:scale-[1.02] active:scale-[0.98] motion-reduce:transform-none"
                >
                  Workspace
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Sign out of your AlgoMania account"
                  className="h-9 px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] text-[#24231F] dark:text-[#EAE7DF] hover:border-[#EF592A]/60 hover:bg-[#FDEDEA] dark:hover:bg-[#3D251D] hover:text-[#C93B14] dark:hover:text-[#FFBDA8] active:scale-[0.98] shadow-2xs transition-all duration-150 motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
                >
                  <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2.1} viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-1.5 pl-1 border-l border-[#DED9CE]/80 dark:border-[#383630]">
                <Link
                  href="/login"
                  onClick={bubbleDrop}
                  className="h-9 px-3 rounded-xl inline-flex items-center text-xs font-semibold whitespace-nowrap text-[#24231F] dark:text-[#EAE7DF] hover:bg-[#EAE5D8] dark:hover:bg-[#272622] transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  onClick={bubbleDrop}
                  className="h-9 px-3.5 rounded-xl inline-flex items-center text-xs font-semibold whitespace-nowrap bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] shadow-xs transition-all hover:scale-[1.02] active:scale-[0.98] motion-reduce:transform-none"
                >
                  Get Started
                </Link>
              </div>
            )}

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-transparent hover:border-[#DED9CE] dark:hover:border-[#383630] text-[#24231F] dark:text-[#FFFDF8] hover:bg-[#EAE5D8] dark:hover:bg-[#272622] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
              aria-label="Open mobile menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden py-4 max-h-[calc(100dvh-4.25rem)] overflow-y-auto overscroll-contain border-t border-[#DED9CE] dark:border-[#2E2C27] space-y-3 animate-fadeIn">
            <div className="px-3 py-1 text-[11px] font-mono font-bold uppercase text-[#69665F] dark:text-[#8E8B83]">
              Algorithm Laboratories
            </div>
            <div className="grid grid-cols-2 gap-1.5 px-2">
              {curriculumCategories.map((c) =>
                c.href.startsWith('/labs/system-design') ? (
                  <a
                    key={c.label}
                    href={c.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-2 rounded-lg text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] hover:border-[#EF592A]"
                  >
                    {c.label}
                  </a>
                ) : (
                  <Link
                    key={c.label}
                    href={c.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-2 rounded-lg text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] hover:border-[#EF592A]"
                  >
                    {c.label}
                  </Link>
                )
              )}
            </div>

            {/* System Design Notes & Tracker Mobile Entries */}
            <div className="px-2 pt-1 space-y-2">
              <Link
                href="/system-design-notes"
                onClick={() => {
                  bubbleDrop();
                  setMobileMenuOpen(false);
                }}
                className="flex items-center justify-between min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#E4E9DD]/60 dark:bg-[#28382F]/60 border border-[#28533D]/25 dark:border-[#88C49F]/25 text-xs font-bold text-[#24231F] dark:text-[#FFFDF8] hover:border-[#EF592A] transition-colors"
              >
                <span className="truncate">System Design Notes</span>
                <span className="shrink-0 ml-2 px-2 py-0.5 rounded bg-[#EF592A] text-[#FFFDF8] font-mono text-[10px] font-bold">
                  {hidePurchasesInApp ? 'PLAYBOOK' : 'PREMIUM · ₹15'}
                </span>
              </Link>
              <Link
                href="/cold-emails"
                onClick={() => {
                  bubbleDrop();
                  setMobileMenuOpen(false);
                }}
                className="flex items-center justify-between min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#EF592A]/35 text-xs font-bold text-[#24231F] dark:text-[#FFFDF8] hover:border-[#EF592A] transition-colors"
              >
                <span className="truncate">Cold Email Tracker (XLSX)</span>
                <span className="shrink-0 ml-2 px-2 py-0.5 rounded bg-[#EF592A]/15 text-[#EF592A] font-mono text-[10px] font-bold">
                  {hidePurchasesInApp ? 'TOOLKIT' : 'UNLOCK · ₹30'}
                </span>
              </Link>
            </div>

            <div className="pt-2 border-t border-[#DED9CE] dark:border-[#2E2C27]">
              <div className="px-3 py-1 text-[11px] font-mono font-bold uppercase text-[#69665F] dark:text-[#8E8B83]">
                Career &amp; Achievements
              </div>
              <div className="grid grid-cols-2 xs:grid-cols-4 gap-2 px-2 mt-1">
                <Link
                  href="/internships"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[40px] flex items-center justify-center p-2 text-center rounded-xl text-xs font-semibold text-[#28533D] dark:text-[#E4E9DD] bg-[#E4E9DD]/40 dark:bg-[#28382F]/40 border border-[#DED9CE] dark:border-[#383630]"
                >
                  Internships
                </Link>
                <Link
                  href="/competitions"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[40px] flex items-center justify-center p-2 text-center rounded-xl text-xs font-semibold text-[#EF592A] bg-[#EF592A]/10 border border-[#EF592A]/30"
                >
                  Competitions
                </Link>
                <Link
                  href="/certificates/verify"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[40px] flex items-center justify-center p-2 text-center rounded-xl text-xs font-semibold text-[#28533D] dark:text-[#A8C8AE] bg-[#E4E9DD]/50 dark:bg-[#28382F]/50 border border-[#DED9CE] dark:border-[#383630]"
                >
                  Verify
                </Link>
                <Link
                  href="/certificates"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[40px] flex items-center justify-center p-2 text-center rounded-xl text-xs font-semibold text-[#24231F] dark:text-[#FFFDF8] bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630]"
                >
                  Certificates
                </Link>
              </div>
            </div>

            <div className="pt-3 border-t border-[#DED9CE] dark:border-[#2E2C27] flex items-center justify-between px-3">
              <Link
                href="/algorithms"
                onClick={() => setMobileMenuOpen(false)}
                className="text-xs font-bold text-[#24231F] dark:text-[#FFFDF8] py-1"
              >
                Full Catalog →
              </Link>
              <Link
                href="/compare"
                onClick={() => setMobileMenuOpen(false)}
                className="text-xs font-bold text-[#EF592A] py-1"
              >
                Compare Mode →
              </Link>
            </div>

            {!isAppShell && (
              <div className="px-2 pt-1">
                <a
                  href={ANDROID_APP_PLAY_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Get the AlgoMania Android app on Google Play"
                  onClick={() => {
                    bubbleDrop();
                    setMobileMenuOpen(false);
                  }}
                  className="flex items-center justify-between min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] hover:border-[#28533D] text-xs font-bold text-[#24231F] dark:text-[#FFFDF8] transition-colors"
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
                  <span className="shrink-0 ml-2 px-2 py-0.5 rounded bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#A8C8AE] font-mono text-[10px] font-bold">
                    GOOGLE PLAY ↗
                  </span>
                </a>
              </div>
            )}

            <div className="pt-2 px-3">
              {isAuthenticated ? (
                <div className="flex flex-col gap-2">
                  <Link
                    href="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full min-h-[44px] flex items-center justify-center py-2.5 text-center text-xs font-bold bg-[#24231F] dark:bg-[#FFFDF8] text-[#FFFDF8] dark:text-[#24231F] rounded-xl"
                  >
                    View Learning Dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMobileMenuOpen(false);
                    }}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl inline-flex items-center justify-center gap-2 text-xs font-bold border border-[#EF592A]/35 bg-[#FDEDEA]/80 dark:bg-[#3D251D]/70 text-[#B83210] dark:text-[#FFBDA8] hover:bg-[#FDEDEA] dark:hover:bg-[#3D251D] active:scale-[0.99] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]"
                  >
                    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2.1} viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                    <span>Sign Out</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    onClick={() => {
                      bubbleDrop();
                      setMobileMenuOpen(false);
                    }}
                    className="py-2.5 text-center text-xs font-bold bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] text-[#24231F] dark:text-[#FFFDF8] rounded-lg"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2.5 text-center text-xs font-bold bg-[#EF592A] text-[#FFFDF8] rounded-lg"
                  >
                    Get Started
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <GlobalSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </nav>
  );
}
