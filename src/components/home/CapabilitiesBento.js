import React, { useState } from 'react';
import Link from 'next/link';
import { isSystemDesignLabEnabled } from '../../../lib/system-design/featureFlag';
import { useHidePurchasesInApp } from '../../../lib/platform/appShell';

const LEARNING_STAGES = [
  {
    step: '01',
    title: 'Granular Step-by-Step Execution',
    detail:
      'Pause at exact swap points, step forward one instruction at a time, or adjust simulation speed without losing pointer context.',
    metric: 'Deterministic Trace Engine',
    route: '/sorting',
    cta: 'Open Sorting Lab',
  },
  {
    step: '02',
    title: 'Real-Time State & Pointer Highlighting',
    detail:
      'Color-coded pointers isolate comparisons, active memory swaps, and visited graph vertices directly on the structure.',
    metric: 'Live Memory Inspection',
    route: '/data-structures/linked-list',
    cta: 'Inspect Linked Lists',
  },
  {
    step: '03',
    title: 'Synchronized Code & Big-O Trade-Offs',
    detail:
      'Follow pseudocode line-by-line while inspecting real-time comparison counts and asymptotic worst/average/best curves.',
    metric: '1-to-1 Line Sync',
    route: '/compare',
    cta: 'Compare Algorithms',
  },
  {
    step: '04',
    title: 'Persistent Cloud Mastery & Credentials',
    detail:
      'Record completed simulations in your Learning Dashboard, compete in algorithmic challenges, and earn verifiable credentials.',
    metric: 'Cloud Progress Sync',
    route: '/dashboard',
    cta: 'View Dashboard',
  },
];

export default function CapabilitiesBento() {
  const [activeStage, setActiveStage] = useState(0);
  const hidePurchasesInApp = useHidePurchasesInApp();
  const current = LEARNING_STAGES[activeStage];

  return (
    <section
      id="platform-architecture"
      className="w-full py-16 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-[#DED9CE]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left 5 cols: Editorial Overview & Interactive Stage Selector */}
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-3">
            <span className="text-[11px] font-mono font-bold tracking-widest text-[#EF592A] uppercase block">
              05 // Educational Architecture
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#24231F] leading-tight">
              Engineered for deep comprehension.
            </h2>
            <p className="text-sm sm:text-base text-[#69665F] leading-relaxed">
              Replacing static textbook diagrams with controllable execution models, cloud progress
              tracking, and real-world systems intuition.
            </p>
          </div>

          <div className="space-y-2">
            {LEARNING_STAGES.map((stage, idx) => {
              const active = idx === activeStage;
              return (
                <button
                  key={stage.step}
                  type="button"
                  onClick={() => setActiveStage(idx)}
                  className={`w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                    active
                      ? 'bg-[#24231F] text-[#FFFDF8] border-[#24231F] shadow-sm'
                      : 'bg-[#FFFDF8] text-[#24231F] border-[#DED9CE] hover:border-[#24231F]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`font-mono text-xs font-bold shrink-0 ${
                        active ? 'text-[#EF592A]' : 'text-[#69665F]'
                      }`}
                    >
                      {stage.step}
                    </span>
                    <span className="text-sm font-bold truncate">{stage.title}</span>
                  </div>
                  <span className="text-xs font-mono shrink-0">{active ? '●' : '→'}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right 7 cols: Split Detail Panel + High-Load Playbook & Arena Cards */}
        <div className="lg:col-span-7 space-y-5">
          {/* Active Stage Showcase */}
          <div className="p-6 sm:p-8 rounded-2xl bg-[#FFFDF8] border border-[#DED9CE] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono font-bold text-[#EF592A] uppercase">
                Stage {current.step} // Platform Capability
              </span>
              <span className="px-2.5 py-0.5 rounded bg-[#E4E9DD] text-[#28533D] font-mono text-[11px] font-bold">
                {current.metric}
              </span>
            </div>
            <h3 className="text-2xl font-bold text-[#24231F]">{current.title}</h3>
            <p className="text-sm text-[#69665F] leading-relaxed">{current.detail}</p>
            <div className="pt-2">
              <Link
                href={current.route}
                className="inline-flex items-center px-5 py-2.5 rounded-xl bg-[#28533D] hover:bg-[#1f4230] text-[#FFFDF8] text-xs font-mono font-bold transition-colors"
              >
                <span>{current.cta}</span>
                <span className="ml-1.5">→</span>
              </Link>
            </div>
          </div>

          {/* Two Complementary Platform Highlights (Internships/Arena + System Design Playbook) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {hidePurchasesInApp ? (
              <Link
                href="/labs/kafka"
                className="p-5 rounded-2xl bg-[#FAF8F3] border border-[#DED9CE] hover:border-[#EF592A] transition-all flex flex-col justify-between gap-3 group"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold uppercase text-[#EF592A]">
                      Distributed Systems
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#E4E9DD] text-[#28533D] font-mono text-[10px] font-bold">
                      10 Interactive Labs
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-[#24231F] group-hover:text-[#EF592A] transition-colors">
                    Kafka &amp; Event Streaming Lab
                  </h4>
                  <p className="text-xs text-[#69665F] leading-relaxed">
                    Simulate partitions, consumer groups, offsets, ISR replication, and DLQs in real time.
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-[#24231F]">
                  Open Kafka Lab →
                </span>
              </Link>
            ) : (
              <Link
                href="/system-design-notes"
                className="p-5 rounded-2xl bg-[#FAF8F3] border border-[#DED9CE] hover:border-[#EF592A] transition-all flex flex-col justify-between gap-3 group"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold uppercase text-[#EF592A]">
                      Engineering Playbook
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#E4E9DD] text-[#28533D] font-mono text-[10px] font-bold">
                      ₹15 PDF
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-[#24231F] group-hover:text-[#EF592A] transition-colors">
                    High-Load System Design Vol. 2
                  </h4>
                  <p className="text-xs text-[#69665F] leading-relaxed">
                    40 pages covering Redis sharded counters, Kafka logs, DynamoDB hot keys &amp; mock interviews.
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-[#24231F]">
                  Preview First 3 Pages →
                </span>
              </Link>
            )}

            <Link
              href="/competitions"
              className="p-5 rounded-2xl bg-[#FAF8F3] border border-[#DED9CE] hover:border-[#28533D] transition-all flex flex-col justify-between gap-3 group"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold uppercase text-[#28533D]">
                    Practice &amp; Fellowships
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#FFFDF8] border border-[#DED9CE] text-[#24231F] font-mono text-[10px] font-bold">
                    200+ Challenges
                  </span>
                </div>
                <h4 className="text-base font-bold text-[#24231F] group-hover:text-[#28533D] transition-colors">
                  Competition Arena &amp; Internships
                </h4>
                <p className="text-xs text-[#69665F] leading-relaxed">
                  Solve ranked algorithmic problems, track milestones, and apply for mentored fellowships.
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-[#28533D]">
                Enter Arena →
              </span>
            </Link>
          </div>

          {isSystemDesignLabEnabled() && (
            <a
              href="/labs/system-design"
              className="block p-5 rounded-2xl bg-[#E4E9DD]/60 border border-[#28533D]/30 hover:border-[#EF592A] transition-all group"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#28533D]">
                    Interactive Studio • 23 HLD &amp; 5 LLD Problems
                  </span>
                  <h4 className="text-base font-bold text-[#24231F] group-hover:text-[#EF592A] transition-colors">
                    System Design Lab (Architecture Canvas)
                  </h4>
                  <p className="text-xs text-[#69665F] leading-relaxed">
                    Drag API gateways, Redis caches, Kafka streams, and OOP entities—validate flows instantly with animated walkthroughs.
                  </p>
                </div>
                <span className="shrink-0 inline-flex items-center px-4 py-2 rounded-xl bg-[#28533D] text-[#FFFDF8] text-xs font-mono font-bold">
                  Open Studio →
                </span>
              </div>
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
