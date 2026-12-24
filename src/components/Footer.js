import React from 'react';
import Link from 'next/link';
import Logo from './Logo';
import { isSystemDesignLabEnabled } from '../../lib/system-design/featureFlag';
import {
  ANDROID_APP_ICON_DIMENSIONS,
  ANDROID_APP_ICON_SRC,
  ANDROID_APP_PLAY_STORE_URL,
} from '../../lib/platform/androidAppPromo';
import { useHidePurchasesInApp, useIsAppShell } from '../../lib/platform/appShell';

export default function Footer() {
  const hidePurchasesInApp = useHidePurchasesInApp();
  const isAppShell = useIsAppShell();
  return (
    <footer
      className={`w-full bg-[#F8F5ED] dark:bg-[#1A1916] border-t border-[#DED9CE] dark:border-[#2E2C27] pt-12 sm:pt-16 text-[#24231F] dark:text-[#FFFDF8] transition-colors duration-200 ${
        isAppShell
          ? 'pb-4 sm:pb-6'
          : 'pb-[calc(3rem+env(safe-area-inset-bottom,0px))] sm:pb-16'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 pb-12 border-b border-[#DED9CE] dark:border-[#2E2C27]">
          {/* Brand Info */}
          <div className="md:col-span-5 space-y-4">
            <Logo variant="footer" href="/" surfaceOnDark />
            <p className="text-xs sm:text-sm text-[#69665F] dark:text-[#A09D95] max-w-sm leading-relaxed">
              An interactive visual laboratory for exploring data structures and algorithms through step-by-step state simulation and execution modeling.
            </p>
            <div className="pt-1 text-[11px] font-mono text-[#69665F] dark:text-[#8E8B83]">
              Curated for software engineers, computer science students, and interview preparation.
            </div>
            <div className="pt-2 flex flex-wrap items-center gap-6 sm:gap-8">
              <div className="-ml-4 sm:-ml-5 -mr-5 sm:-mr-6 dark:mx-0 inline-flex items-center justify-center dark:bg-[#FFFDF8] dark:px-2.5 dark:py-1.5 dark:rounded-xl transition-colors shrink-0">
                <img
                  src="/msme.png"
                  alt="MSME — Ministry of Micro, Small & Medium Enterprises"
                  className="h-14 sm:h-16 w-auto object-contain select-none"
                />
              </div>
              <img
                src="/All_India_Council_for_Technical_Education_logo.png"
                alt="AICTE — All India Council for Technical Education"
                className="h-14 sm:h-16 w-14 sm:w-16 object-contain select-none shrink-0"
              />
              <div className="inline-flex items-center justify-center dark:bg-[#FFFDF8] dark:px-2.5 dark:py-1.5 dark:rounded-xl transition-colors shrink-0">
                <img
                  src="/dpiit_logo-aWFNcRfa.png"
                  alt="DPIIT Startup India — Department for Promotion of Industry and Internal Trade"
                  className="h-10 sm:h-12 w-auto object-contain select-none"
                />
              </div>
            </div>
          </div>

          {/* Column 1: Algorithms */}
          <div className="md:col-span-2 space-y-3">
            <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[#24231F] dark:text-[#FFFDF8]">
              Algorithms
            </h4>
            <ul className="space-y-2 text-xs text-[#69665F] dark:text-[#A09D95]">
              <li>
                <Link href="/sorting" className="hover:text-[#EF592A] transition-colors">
                  Sorting Algorithms
                </Link>
              </li>
              <li>
                <Link href="/graphs" className="hover:text-[#EF592A] transition-colors">
                  Graph Traversals (BFS/DFS)
                </Link>
              </li>
              <li>
                <Link href="/graphs/route-lab" className="hover:text-[#EF592A] transition-colors">
                  Route &amp; Pathfinding Lab
                </Link>
              </li>
              <li>
                <Link href="/trees" className="hover:text-[#EF592A] transition-colors">
                  Binary Search Trees
                </Link>
              </li>
              <li>
                <Link href="/data-structures/searching" className="hover:text-[#EF592A] transition-colors">
                  Searching Algorithms
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2: Advanced Labs */}
          <div className="md:col-span-2 space-y-3">
            <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[#24231F] dark:text-[#FFFDF8]">
              Advanced Labs
            </h4>
            <ul className="space-y-2 text-xs text-[#69665F] dark:text-[#A09D95]">
              <li>
                <Link href="/dynamic-programming" className="hover:text-[#EF592A] transition-colors">
                  Dynamic Programming
                </Link>
              </li>
              <li>
                <Link href="/strings" className="hover:text-[#EF592A] transition-colors">
                  String Pattern Matching
                </Link>
              </li>
              <li>
                <Link href="/backtracking" className="hover:text-[#EF592A] transition-colors">
                  Backtracking &amp; Recursion
                </Link>
              </li>
              <li>
                <Link href="/compare" className="hover:text-[#EF592A] transition-colors">
                  Algorithm Compare Mode
                </Link>
              </li>
              <li>
                <Link href="/algorithms" className="hover:text-[#EF592A] transition-colors">
                  Curriculum Catalog
                </Link>
              </li>
              <li>
                <Link href="/system-design-notes" className="hover:text-[#EF592A] transition-colors">
                  System Design Notes
                </Link>
              </li>
              <li>
                <Link href="/labs/kafka" className="hover:text-[#EF592A] transition-colors">
                  Kafka Distributed Systems Lab
                </Link>
              </li>
              <li>
                <Link href="/labs/message-broker" className="hover:text-[#EF592A] transition-colors">
                  Message Broker &amp; Queue Lab
                </Link>
              </li>
              {isSystemDesignLabEnabled() && (
                <li>
                  <a href="/labs/system-design" className="hover:text-[#EF592A] transition-colors">
                    System Design Lab (HLD &amp; LLD)
                  </a>
                </li>
              )}
            </ul>
          </div>

          {/* Column 3: Platform */}
          <div className="md:col-span-3 space-y-3">
            <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[#24231F] dark:text-[#FFFDF8]">
              Platform &amp; Account
            </h4>
            <ul className="space-y-2 text-xs text-[#69665F] dark:text-[#A09D95]">
              <li>
                <Link
                  href="/webinars"
                  aria-label="Explore AlgoMania Automation Academy and Live Webinars"
                  className="group inline-flex items-center gap-2 font-semibold text-[#0B3018] dark:text-[#FFFDF8] hover:text-[#F15A29] transition-all duration-200"
                >
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-[#F15A29]/15 text-[#F15A29] group-hover:bg-[#F15A29] group-hover:text-white transition-colors">
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                      <path d="M6 12v5c3 3 9 3 12 0v-5" />
                    </svg>
                  </span>
                  <span className="group-hover:translate-x-0.5 transition-transform motion-reduce:transform-none">
                    Automation Academy &amp; Live Webinars
                  </span>
                </Link>
              </li>
              <li>
                <Link
                  href="/my-webinars"
                  className="hover:text-[#EF592A] transition-colors"
                >
                  My Live Webinars
                </Link>
              </li>
              <li>
                <Link href="/certificates/verify" className="hover:text-[#EF592A] transition-colors">
                  Verify a Certificate
                </Link>
              </li>
              <li>
                <Link href="/cold-emails" className="hover:text-[#EF592A] transition-colors">
                  Cold Email Tracker (XLSX)
                </Link>
              </li>
              <li>
                <Link href="/my-downloads" className="hover:text-[#EF592A] transition-colors">
                  My Downloads
                </Link>
              </li>
              <li>
                <Link href="/app" className="hover:text-[#EF592A] transition-colors">
                  Interactive Workspace
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-[#EF592A] transition-colors">
                  Learning Dashboard
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-[#EF592A] transition-colors">
                  Sign In
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-[#EF592A] transition-colors">
                  Create Free Account
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 flex flex-wrap items-center justify-center md:justify-between text-xs text-[#69665F] dark:text-[#8E8B83] gap-x-6 gap-y-2">
          <div className="w-full md:w-auto text-center md:text-left md:whitespace-nowrap font-mono">
            © 2026–2027 AlgoMania. All rights reserved.
          </div>
          <div className="flex flex-col md:flex-row md:flex-nowrap items-center justify-center md:justify-end gap-x-4 gap-y-0.5 text-[11px] font-mono">
            <div className="flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-4 gap-y-1">
              <Link href="/terms" className="min-h-[44px] inline-flex items-center hover:text-[#EF592A] transition-colors whitespace-nowrap">Terms</Link>
              <Link href="/privacy" className="min-h-[44px] inline-flex items-center hover:text-[#EF592A] transition-colors whitespace-nowrap">Privacy</Link>
              <Link href="/refund-policy" className="min-h-[44px] inline-flex items-center hover:text-[#EF592A] transition-colors whitespace-nowrap">Refunds</Link>
              <Link href="/contact" className="min-h-[44px] inline-flex items-center hover:text-[#EF592A] transition-colors whitespace-nowrap">Contact</Link>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
              <a
                href="https://www.linkedin.com/company/algomaniaa/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="AlgoMania on LinkedIn"
                className="min-h-[44px] inline-flex items-center gap-1.5 text-[#69665F] hover:text-[#0A66C2] dark:text-[#8E8B83] dark:hover:text-[#0A66C2] transition-colors duration-150 whitespace-nowrap"
              >
                <svg
                  className="w-4 h-4 shrink-0 fill-currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9v8.37H9.2V10.9H6.46M7.83 6.45a1.6 1.6 0 0 0-1.6 1.6 1.6 1.6 0 0 0 1.6 1.6 1.6 1.6 0 0 0 1.6-1.6 1.6 1.6 0 0 0-1.6-1.6Z" />
                </svg>
                <span className="font-mono text-xs font-medium leading-none">LinkedIn</span>
              </a>
              {!isAppShell && (
                <a
                  href={ANDROID_APP_PLAY_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Get the AlgoMania Android app on Google Play"
                  className="min-h-[44px] inline-flex items-center gap-1.5 text-[#69665F] hover:text-[#28533D] dark:text-[#8E8B83] dark:hover:text-[#FFFDF8] transition-colors duration-150 whitespace-nowrap"
                >
                  <img
                    src={ANDROID_APP_ICON_SRC}
                    alt=""
                    width={ANDROID_APP_ICON_DIMENSIONS.width}
                    height={ANDROID_APP_ICON_DIMENSIONS.height}
                    aria-hidden="true"
                    className="w-4 h-4 object-contain shrink-0 select-none"
                  />
                  <span className="font-mono text-xs font-medium leading-none">Google Play</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
