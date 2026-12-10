import React, { useState } from 'react';

const TOPIC_TAGS = [
  'n8n Automation',
  'AI Agents',
  'Email Automation',
  'Gmail Workflows',
  'Google Sheets Automation',
  'Internship & Job Automation',
  'Personal Productivity',
];

export default function AcademyHero() {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <section
      aria-label="AlgoMania Automation Academy"
      className="relative overflow-hidden bg-[#12110E] text-[#FFFDF8] border-b border-[#2D2922]"
    >
      {/* Subtle orange glow ambience */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#F15A29]/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-1/4 w-80 h-80 rounded-full bg-[#0B3018]/40 blur-3xl"
      />

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left: Accurate HTML/CSS Messaging (no unverified stats or recording promises) */}
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#F15A29]/15 border border-[#F15A29]/40 text-[#FF8A5C] text-[11px] font-mono font-bold uppercase tracking-widest">
                <span className="w-2 h-2 rounded-full bg-[#F15A29] animate-pulse motion-reduce:animate-none" />
                LIVE AUTOMATION WEBINARS
              </span>
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#0B3018] border border-[#28533D] text-[#A8DFBC] text-[11px] font-mono font-bold">
                Live webinars starting at ₹39
              </span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-serif font-bold tracking-tight leading-[1.12] text-[#FFFDF8]">
              Learn Automation.{' '}
              <span className="text-[#F15A29]">Save Time. Work Smarter.</span>
            </h1>

            <p className="text-sm sm:text-base text-[#D6D0C4] leading-relaxed max-w-2xl">
              Master n8n, AI workflows and practical automation to automate repetitive tasks and boost productivity.
            </p>

            {/* Accurate Topic Badges */}
            <div className="flex flex-wrap gap-2 pt-1" aria-label="Automation Topics Covered">
              {TOPIC_TAGS.map((topic) => (
                <span
                  key={topic}
                  className="px-3 py-1 rounded-lg bg-[#1F1C16] border border-[#383229] text-xs font-mono text-[#EAE4D7]"
                >
                  {topic}
                </span>
              ))}
            </div>

            {/* Working CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href="#webinars-catalog"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#F15A29] hover:bg-[#d94d20] text-white text-sm font-bold shadow-lg shadow-[#F15A29]/20 transition-colors"
              >
                <span>Explore Webinars</span>
                <span aria-hidden="true">→</span>
              </a>
              <a
                href="#automation-categories"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#1E1C17] hover:bg-[#29261F] border border-[#3F3A30] text-[#FFFDF8] text-sm font-semibold transition-colors"
              >
                Explore Automation
              </a>
            </div>

            {/* Honest Scope Note */}
            <p className="text-[11px] font-mono text-[#9E9789] pt-1">
              Live interactive sessions via Google Meet or Zoom • Verifiable certificate after verified live attendance
            </p>
          </div>

          {/* Right: Responsively Cropped Banner Visual (isolating workflow illustration cleanly without bottom promo strip) */}
          <div className="lg:col-span-5">
            <div className="relative rounded-2xl overflow-hidden border border-[#F15A29]/30 bg-[#1B1510] shadow-2xl aspect-[16/11]">
              {!imgFailed ? (
                <img
                  src="/images/automation-academy-banner.png"
                  alt="AlgoMania Automation Academy n8n, Gmail, Google Sheets, and AI Agent workflow illustration"
                  width={1672}
                  height={941}
                  loading="eager"
                  decoding="async"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover select-none pointer-events-none"
                  style={{
                    // Frames the right-side workflow laptop illustration (x: ~90%, y: ~44%) cleanly without bottom claims strip
                    objectPosition: '94% 44%',
                    transform: 'scale(1.62)',
                    transformOrigin: '88% 45%',
                  }}
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#1C150F] via-[#28160C] to-[#0B3018]/60">
                  <div className="text-xs font-mono uppercase tracking-widest text-[#FF8A5C] mb-2">
                    AlgoMania Automation Academy
                  </div>
                  <div className="text-lg font-serif font-bold text-[#FFFDF8]">
                    n8n • Gmail • Google Sheets • AI Agents
                  </div>
                </div>
              )}

              {/* Edge vignette blending into dark card */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12110E]/85 via-transparent to-[#12110E]/20"
              />
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#12110E]/80 backdrop-blur-xs border border-[#3E3529]">
                <span className="text-[11px] font-mono font-bold text-[#FFFDF8]">
                  n8n • Gmail • Sheets • AI Workflows
                </span>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#F15A29] text-white shrink-0">
                  Live Only
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
