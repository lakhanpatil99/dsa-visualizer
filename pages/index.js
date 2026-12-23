import React from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useAuth } from '../src/contexts/AuthContext';
import { useBubbleSound } from '../src/audio/useBubbleSound';
import HomeHeader from '../src/components/home/HomeHeader';
import HeroLiveAlgorithmCard from '../src/components/home/HeroLiveAlgorithmCard';
import ConceptDiscoveryGrid from '../src/components/home/ConceptDiscoveryGrid';
import RealWorldShowcase from '../src/components/home/RealWorldShowcase';
import LinkedListShowcase from '../src/components/home/LinkedListShowcase';
import FeaturedInteractivePreview from '../src/components/home/FeaturedInteractivePreview';
import CapabilitiesBento from '../src/components/home/CapabilitiesBento';
import HomeFooter from '../src/components/home/HomeFooter';
import HomeAndroidAppPromo from '../src/components/home/HomeAndroidAppPromo';
import { useHidePurchasesInApp } from '../lib/platform/appShell';
import styles from '../styles/home.module.css';

export default function Home() {
  const { isAuthenticated } = useAuth();
  const { bubbleDrop } = useBubbleSound();
  const hidePurchasesInApp = useHidePurchasesInApp();

  return (
    <div className={styles.homeRoot}>
      <Head>
        <title>AlgoMania — A Visual Lab for Computer Science</title>
        <meta
          name="description"
          content="Make complex logic visible. Understand algorithms by watching every comparison, traversal and state transition happen, one step at a time."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Archivo+Black&family=JetBrains+Mono:wght@400;700&display=swap"
          rel="stylesheet"
        />
      </Head>

      {/* Homepage-Specific Minimal Header */}
      <HomeHeader />

      <main className="w-full">
        {/* ====================================================================
            HERO SECTION: Asymmetric Two-Panel Editorial Hero
            Left: Burnt-orange editorial DSA artwork
            Right: Warm ivory editorial typography & actions
            ==================================================================== */}
        <section className="w-full py-8 sm:py-12 lg:py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* LEFT PANEL: Live Animated Three.js Algorithm Artwork */}
            <div className="lg:col-span-6 flex">
              <HeroLiveAlgorithmCard />
            </div>

            {/* RIGHT PANEL: Warm Ivory Editorial Copy & Primary Entry */}
            <div className="lg:col-span-6 flex flex-col justify-between py-2 sm:py-6 lg:pl-4">
              <div className="space-y-6">
                {/* Eyebrow Label */}
                <div className="inline-flex items-center space-x-2 text-[11px] sm:text-xs font-mono tracking-widest text-[#69665F] uppercase border-b border-[#DED9CE] pb-2">
                  <span className="w-2 h-2 rounded-full bg-[#EF592A]"></span>
                  <span>A Visual Lab for Computer Science</span>
                </div>

                {/* Primary Editorial Headline */}
                <h1 className="text-4xl sm:text-6xl xl:text-7xl font-extrabold tracking-tight text-[#24231F] leading-[1.05]">
                  Make complex <br />
                  <span className="text-[#EF592A]">logic visible.</span>
                </h1>

                {/* Supporting Description */}
                <p className="text-base sm:text-lg text-[#69665F] leading-relaxed max-w-xl font-normal">
                  Understand algorithms by watching every comparison, traversal and state transition happen, one step at a time.
                </p>

                {/* Call to Action Actions */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-4">
                  {isAuthenticated ? (
                    <>
                      <Link
                        href="/app"
                        onClick={bubbleDrop}
                        className="px-7 py-3.5 rounded-lg text-sm font-semibold bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98] text-center"
                      >
                        Continue Learning →
                      </Link>
                      <Link
                        href="/dashboard"
                        className="px-6 py-3.5 rounded-lg text-sm font-semibold bg-[#FFFDF8] hover:bg-[#F8F5ED] text-[#24231F] border border-[#DED9CE] hover:border-[#24231F] transition-all text-center"
                      >
                        View Dashboard
                      </Link>
                    </>
                  ) : (
                    <>
                      <a
                        href="#algorithm-index"
                        onClick={bubbleDrop}
                        className="px-7 py-3.5 rounded-lg text-sm font-semibold bg-[#EF592A] hover:bg-[#d64b20] text-[#FFFDF8] shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98] text-center"
                      >
                        Explore the Visual Lab
                      </a>
                      <Link
                        href="/register"
                        onClick={bubbleDrop}
                        className="px-6 py-3.5 rounded-lg text-sm font-semibold bg-[#FFFDF8] hover:bg-[#F8F5ED] text-[#24231F] border border-[#DED9CE] hover:border-[#24231F] transition-all text-center"
                      >
                        Create Your Account
                      </Link>
                    </>
                  )}
                </div>
              </div>

              {/* Technical Value Metadata Indicators */}
              <div className="pt-10 mt-8 border-t border-[#DED9CE] grid grid-cols-3 gap-4">
                <div>
                  <div className="text-xs font-mono font-bold text-[#24231F]">01 // STEP ENGINE</div>
                  <div className="text-[11px] text-[#69665F] mt-0.5">Pause & step through logic</div>
                </div>
                <div>
                  <div className="text-xs font-mono font-bold text-[#28533D]">02 // POINTER TRACE</div>
                  <div className="text-[11px] text-[#69665F] mt-0.5">In-memory variable state</div>
                </div>
                <div>
                  <div className="text-xs font-mono font-bold text-[#EF592A]">03 // ASYMPTOTICS</div>
                  <div className="text-[11px] text-[#69665F] mt-0.5">Big-O trade-off curves</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <HomeAndroidAppPromo />

        {/* ====================================================================
            SECTION 1: Concept Discovery ("Explore the logic behind everyday technology.")
            10 interactive CS domain modules in an editorial asymmetric bento grid
            ==================================================================== */}
        <ConceptDiscoveryGrid />

        {/* ====================================================================
            SECTION 2: Real-World Algorithm Showcase
            Interactive simulations: Food Delivery, Social Graph, Maps, Feed, Shop
            ==================================================================== */}
        <RealWorldShowcase />

        {/* ====================================================================
            SECTION 3: Dedicated Linked List Laboratory
            Singly, Doubly & Circular pointer + memory address workbench
            ==================================================================== */}
        <LinkedListShowcase />

        {/* ====================================================================
            SECTION 4: Live Interactive Algorithm Laboratory
            10-algorithm execution canvas, telemetry, and synchronized pseudocode
            ==================================================================== */}
        <section id="interactive-preview" className="w-full py-16 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-[#DED9CE]">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between mb-10 gap-4">
            <div className="max-w-2xl space-y-2">
              <span className="text-[11px] font-mono font-bold tracking-widest text-[#28533D] uppercase block">
                04 // Live Product Demonstration
              </span>
              <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#24231F] leading-[1.08]">
                See the work between the lines of code.
              </h2>
            </div>
            <p className="text-sm sm:text-base text-[#69665F] max-w-md">
              Switch between Sorting, Binary Search, Graph Traversals, and Trees to step through real execution traces line by line.
            </p>
          </div>

          <FeaturedInteractivePreview />
        </section>

        {/* ====================================================================
            SECTION 5: Redesigned Educational Architecture & Platform Capabilities
            ==================================================================== */}
        <CapabilitiesBento />

        {/* ====================================================================
            SECTION 5B: Featured Premium Resource — System Design Playbook
            ==================================================================== */}
        <section className="w-full px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto pb-8 sm:pb-12">
          <div className="rounded-3xl border border-[#DED9CE] bg-[#FFFDF8] p-6 sm:p-10 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#E4E9DD] px-3 py-1 text-[10px] font-mono font-bold uppercase tracking-widest text-[#28533D]">
                <span className="h-2 w-2 rounded-full bg-[#EF592A]" />
                <span>System Design Notes · 40 Pages · Free 3-Page Preview</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#24231F]">
                Master System Design Playbook (Vol. 2)
              </h2>
              <p className="text-xs sm:text-sm text-[#69665F] leading-relaxed">
                {hidePurchasesInApp
                  ? 'Read the first 3 pages free — covering high-load scaling to 1 million likes in 60 seconds, Redis sharded counters, Kafka logs, DynamoDB hot keys, and 35+ interview Q&As.'
                  : 'Read the first 3 pages free — covering high-load scaling to 1 million likes in 60 seconds, Redis sharded counters, Kafka logs, DynamoDB hot keys, and 35+ interview Q&As — or unlock all 40 pages for ₹15.'}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 shrink-0">
              <Link
                href="/labs/message-broker"
                onClick={bubbleDrop}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#EF592A]/35 bg-[#EF592A]/10 hover:bg-[#EF592A]/20 px-5 py-3.5 text-sm font-bold text-[#C84319] transition-all"
              >
                <span>Message Broker Lab</span>
                <span className="font-mono text-[10px] bg-[#EF592A] text-[#FFFDF8] px-2 py-0.5 rounded">
                  12 LABS
                </span>
              </Link>
              <Link
                href="/labs/kafka"
                onClick={bubbleDrop}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#28533D]/30 bg-[#E4E9DD]/70 hover:bg-[#E4E9DD] px-5 py-3.5 text-sm font-bold text-[#28533D] transition-all"
              >
                <span>Open Kafka Lab</span>
                <span className="font-mono text-[10px] bg-[#28533D] text-[#FFFDF8] px-2 py-0.5 rounded">
                  10 LABS
                </span>
              </Link>
              <Link
                href="/system-design-notes"
                onClick={bubbleDrop}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#EF592A] hover:bg-[#d64b20] px-6 py-3.5 text-sm font-bold text-[#FFFDF8] shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <span>Open System Design Notes</span>
                {!hidePurchasesInApp && (
                  <span className="font-mono text-xs bg-white/20 px-2 py-0.5 rounded">₹15</span>
                )}
              </Link>
            </div>
          </div>
        </section>

        {/* ====================================================================
            SECTION 6: Public Credential Verification
            Recruiters and visitors can verify without creating an account.
            ==================================================================== */}
        <section className="w-full px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto py-14 sm:py-20 border-t border-[#DED9CE]">
          <div className="rounded-3xl border border-[#C9D8C9] bg-[#FFFDF8] p-6 sm:p-10 lg:p-12 shadow-2xs">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7">
                <span className="inline-flex rounded-full bg-[#E4E9DD] px-3 py-1 text-[10px] font-mono font-bold uppercase tracking-widest text-[#28533D]">
                  Public credential registry
                </span>
                <h2 className="mt-4 text-2xl sm:text-4xl font-serif font-bold text-[#24231F]">
                  Every achievement has a verifiable record.
                </h2>
                <p className="mt-3 max-w-xl text-sm sm:text-base leading-relaxed text-[#69665F]">
                  Confirm an AlgoMania internship or algorithmic achievement certificate using its unique credential reference. No account or sign-in is required.
                </p>
              </div>
              <div className="lg:col-span-5">
                <form action="/certificates/verify" method="GET" className="space-y-3">
                  <label htmlFor="home-certificate-id" className="block text-xs font-mono font-bold uppercase tracking-wider text-[#69665F]">
                    Certificate ID
                  </label>
                  <input
                    id="home-certificate-id"
                    name="id"
                    type="text"
                    required
                    minLength={3}
                    maxLength={96}
                    autoComplete="off"
                    spellCheck="false"
                    placeholder="Enter credential reference"
                    className="w-full rounded-xl border border-[#CFC9BC] bg-white px-4 py-3 text-sm font-mono uppercase text-[#24231F] outline-none focus:border-[#28533D] focus:ring-2 focus:ring-[#28533D]/15"
                  />
                  <button type="submit" onClick={bubbleDrop} className="w-full rounded-xl bg-[#28533D] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#1F4230]">
                    Verify Credential →
                  </button>
                  <p className="text-[11px] leading-relaxed text-[#888276]">
                    Public verification is available to recruiters, colleges and certificate recipients. Personal and payment details remain private.
                  </p>
                </form>
              </div>
            </div>
          </div>
        </section>

        {/* ====================================================================
            SECTION 7: Final Call to Action
            Confident editorial banner directing users into the visualizers
            ==================================================================== */}
        <section className="w-full py-12 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto mb-12">
          <div className="w-full bg-[#EF592A] text-[#FFFDF8] rounded-2xl lg:rounded-3xl p-8 sm:p-14 lg:p-16 shadow-md relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1 bg-[#FFFDF8]/25"></div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4 text-center lg:text-left">
                <span className="text-[11px] font-mono tracking-widest uppercase text-[#FFFDF8]/85 font-bold block">
                  Start Visualizing Algorithms
                </span>
                <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-[#FFFDF8] leading-tight">
                  Understand it. Then master it.
                </h2>
                <p className="text-sm sm:text-base text-[#FFFDF8]/90 max-w-xl mx-auto lg:mx-0 leading-relaxed">
                  Your next algorithm starts with one visual step. Experiment with live sorting, graph routing, pointer manipulation, and system design today.
                </p>
              </div>

              <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center justify-center lg:justify-end gap-3">
                <Link
                  href="/algorithms"
                  onClick={bubbleDrop}
                  className="px-7 py-3.5 rounded-xl text-sm font-bold bg-[#24231F] hover:bg-[#1A1916] text-[#FFFDF8] shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98] text-center"
                >
                  Explore Algorithm Catalog →
                </Link>
                <Link
                  href={isAuthenticated ? '/app' : '/sorting'}
                  onClick={bubbleDrop}
                  className="px-7 py-3.5 rounded-xl text-sm font-bold bg-[#FFFDF8] hover:bg-[#F8F5ED] text-[#24231F] shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98] text-center"
                >
                  {isAuthenticated ? 'Open Workspace' : 'Launch Visualizers'}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Homepage-Specific Minimal Warm Footer */}
      <HomeFooter />
    </div>
  );
}
