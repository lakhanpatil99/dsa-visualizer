import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import Navbar from '../../src/components/Navbar';
import Footer from '../../src/components/Footer';
import AcademyHero from '../../src/components/webinars/AcademyHero';
import WebinarCard from '../../src/components/webinars/WebinarCard';
import {
  AUTOMATION_CATEGORY_CATALOG,
} from '../../lib/webinars/webinarConfig';

const LEARNING_OUTCOMES = [
  {
    title: 'Visual Workflow Architecture',
    detail: 'Understand triggers, webhooks, HTTP requests, conditional routing, and error handling inside n8n.',
  },
  {
    title: 'Real App Integrations',
    detail: 'Connect Gmail, Google Sheets, forms, and APIs step-by-step in live guided demonstrations.',
  },
  {
    title: 'AI-Assisted Workflows',
    detail: 'Use structured AI steps to classify messages, draft responses safely, and summarize updates.',
  },
  {
    title: 'Testing & Debugging Habit',
    detail: 'Inspect execution logs, test edge cases safely before activation, and avoid brittle scripts.',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Pick a Live Webinar',
    detail: 'Browse upcoming Automation Academy sessions and inspect the exact curriculum and schedule.',
  },
  {
    step: '02',
    title: 'Enroll via Razorpay',
    detail: 'Unlock lifetime webinar entitlement securely from ₹39 using your verified AlgoMania account.',
  },
  {
    step: '03',
    title: 'Attend Live on Meet or Zoom',
    detail: 'Access your private session room link directly inside My Webinars once released before the session.',
  },
  {
    step: '04',
    title: 'Earn Your Verified Certificate',
    detail: 'After live attendance confirmation, preview, download PDF, and verify your official AlgoMania certificate.',
  },
];

const FAQS = [
  {
    q: 'Are recordings included after the live webinar?',
    a: 'No. Version 1 of AlgoMania Automation Academy is live-only via Google Meet or Zoom so learners build workflows interactively during the session.',
  },
  {
    q: 'What does lifetime access mean for a live webinar?',
    a: 'Your verified purchase entitlement and participation/certificate record remain permanently saved in My Webinars, subject to the scheduled live session dates and our refund policy.',
  },
  {
    q: 'When do I get the Zoom or Google Meet link?',
    a: 'Private meeting links are never exposed publicly. Once you enroll, the Join Webinar button activates inside My Webinars at the scheduled release window before the session starts.',
  },
  {
    q: 'How do I earn an AlgoMania Webinar Certificate?',
    a: 'You must complete checkout, attend the live session, and have attendance confirmed by our team. Your official QR-verifiable AlgoMania PDF certificate unlocks immediately afterward.',
  },
];

export default function WebinarsCatalogPage({ initialWebinars = [] }) {
  const [webinars, setWebinars] = useState(initialWebinars);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch('/api/webinars', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (active && data.success && Array.isArray(data.webinars)) {
          setWebinars(data.webinars);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered =
    selectedCategory === 'all'
      ? webinars
      : webinars.filter((w) => w.category === selectedCategory);
  const featured = webinars.filter((w) => w.isFeatured);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F3EB] dark:bg-[#181714] text-[#24231F] dark:text-[#EAE7DF] transition-colors duration-200">
      <Head>
        <title>AlgoMania Automation Academy — Live Automation Webinars</title>
        <meta
          name="description"
          content="Master n8n, AI workflows, Gmail, Google Sheets, and practical automation in live interactive AlgoMania Automation Academy webinars starting at ₹39."
        />
      </Head>

      <Navbar />

      <main className="flex-1">
        {/* 1. Orange Automation Academy Hero */}
        <AcademyHero />

        {/* 2. Introduction Bar */}
        <section className="border-b border-[#DED9CE] dark:border-[#2E2C27] bg-[#FFFDF8] dark:bg-[#1E1D19]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#F15A29]">
                AlgoMania Automation Academy
              </p>
              <p className="text-sm text-[#45423C] dark:text-[#CEC8BC]">
                Practical live sessions built for students &amp; engineers ready to automate repetitive workflows.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/my-webinars"
                className="px-4 py-2 rounded-xl bg-[#0B3018] hover:bg-[#144D28] text-white text-xs font-bold transition-colors"
              >
                My Webinars →
              </Link>
            </div>
          </div>
        </section>

        {/* 3 & 4. Featured + Live Webinar Listing */}
        <section id="webinars-catalog" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#F15A29]">
                Live Sessions
              </span>
              <h2 className="mt-1 text-2xl sm:text-4xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
                {featured.length > 0 ? 'Featured & Upcoming Live Webinars' : 'Upcoming Live Webinars'}
              </h2>
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold cursor-pointer transition-colors ${
                  selectedCategory === 'all'
                    ? 'bg-[#0B3018] text-white'
                    : 'bg-white dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] text-[#57544D] dark:text-[#B8B3A8]'
                }`}
              >
                All ({webinars.length})
              </button>
              {AUTOMATION_CATEGORY_CATALOG.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold cursor-pointer transition-colors ${
                    selectedCategory === cat.id
                      ? 'bg-[#F15A29] text-white'
                      : 'bg-white dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] text-[#57544D] dark:text-[#B8B3A8]'
                  }`}
                >
                  {cat.shortLabel}
                </button>
              ))}
            </div>
          </div>

          {loading && webinars.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-96 rounded-2xl bg-white/60 dark:bg-[#24231F]/60 border border-[#DED9CE] dark:border-[#383630] animate-pulse motion-reduce:animate-none"
                />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-3xl bg-[#FFFDF8] dark:bg-[#22201C] border border-[#DED9CE] dark:border-[#383630] p-8 sm:p-12 text-center space-y-4">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#F15A29]/15 text-[#F15A29] text-xl font-bold">
                ⚡
              </div>
              <h3 className="text-xl sm:text-2xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
                {selectedCategory === 'all'
                  ? 'New Live Automation Sessions Are Being Scheduled'
                  : 'No Published Webinars in This Category Yet'}
              </h3>
              <p className="text-xs sm:text-sm text-[#57544D] dark:text-[#B8B3A8] max-w-xl mx-auto leading-relaxed">
                {selectedCategory === 'all'
                  ? 'Our upcoming n8n & AI workflow cohorts are currently in final scheduling by the AlgoMania team. Check back soon for confirmed session dates or explore the automation tracks below.'
                  : 'Switch back to All categories or explore our upcoming n8n and AI workflow tracks below.'}
              </p>
              {selectedCategory !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className="px-4 py-2 rounded-xl bg-[#0B3018] text-white text-xs font-bold cursor-pointer"
                >
                  Show All Categories
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((webinar) => (
                <WebinarCard key={webinar.id || webinar.slug} webinar={webinar} />
              ))}
            </div>
          )}
        </section>

        {/* 5. Automation Categories */}
        <section
          id="automation-categories"
          className="bg-[#FFFDF8] dark:bg-[#1E1D19] border-y border-[#DED9CE] dark:border-[#2E2C27] py-12 sm:py-16"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl">
              <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#F15A29]">
                Curriculum Pillars
              </span>
              <h2 className="mt-1 text-2xl sm:text-3xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
                Automation Categories You Can Master
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {AUTOMATION_CATEGORY_CATALOG.map((cat) => (
                <div
                  key={cat.id}
                  className="rounded-2xl bg-[#F7F3EB] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-5 space-y-2"
                >
                  <h3 className="text-base font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
                    {cat.label}
                  </h3>
                  <p className="text-xs text-[#57544D] dark:text-[#B8B3A8] leading-relaxed">
                    {cat.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. Learning Outcomes */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8">
          <div className="max-w-2xl">
            <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#F15A29]">
              Hands-On Focus
            </span>
            <h2 className="mt-1 text-2xl sm:text-3xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
              Practical Learning Outcomes
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {LEARNING_OUTCOMES.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl bg-[#FFFDF8] dark:bg-[#22201C] border border-[#DED9CE] dark:border-[#383630] p-5 flex items-start gap-3"
              >
                <span className="w-7 h-7 rounded-lg bg-[#F15A29]/15 text-[#F15A29] flex items-center justify-center text-xs font-bold shrink-0">
                  ✓
                </span>
                <div>
                  <h3 className="text-sm font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#57544D] dark:text-[#B8B3A8] leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 7. How the Platform Works */}
        <section className="bg-[#0B3018] text-[#FFFDF8] py-12 sm:py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl">
              <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#FF8A5C]">
                End-to-End Flow
              </span>
              <h2 className="mt-1 text-2xl sm:text-3xl font-serif font-bold">
                How AlgoMania Automation Academy Works
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {HOW_IT_WORKS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl bg-[#123D21] border border-[#235834] p-5 space-y-2"
                >
                  <span className="text-xs font-mono font-bold text-[#FF8A5C]">
                    STEP {item.step}
                  </span>
                  <h3 className="text-base font-serif font-bold">{item.title}</h3>
                  <p className="text-xs text-[#CFE2D4] leading-relaxed">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 8. FAQ */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-6">
          <div className="text-center">
            <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#F15A29]">
              Common Questions
            </span>
            <h2 className="mt-1 text-2xl sm:text-3xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((faq) => (
              <div
                key={faq.q}
                className="rounded-2xl bg-[#FFFDF8] dark:bg-[#22201C] border border-[#DED9CE] dark:border-[#383630] p-5 space-y-1.5"
              >
                <h3 className="text-sm font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
                  {faq.q}
                </h3>
                <p className="text-xs sm:text-sm text-[#57544D] dark:text-[#B8B3A8] leading-relaxed">
                  {faq.a}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

export async function getServerSideProps() {
  try {
    const { ensureWebinarDb, listPublishedWebinars } = await import('../../lib/webinars/webinarService');
    const { isConnected } = await ensureWebinarDb('[ssr/webinars]');
    if (!isConnected) {
      return { props: { initialWebinars: [] } };
    }
    const webinars = await listPublishedWebinars();
    return { props: { initialWebinars: webinars } };
  } catch {
    return { props: { initialWebinars: [] } };
  }
}
