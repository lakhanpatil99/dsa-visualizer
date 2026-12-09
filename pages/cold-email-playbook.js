import React, { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import Navbar from '../src/components/Navbar';
import Footer from '../src/components/Footer';
import ProductPricingCard from '../src/components/payments/ProductPricingCard';
import { useAuth } from '../src/contexts/AuthContext';

const PRODUCTS = [
  {
    productId: 'cold-email-playbook',
    name: 'AlgoMania Cold Email & Referral Playbook',
    format: 'PDF',
    amountInr: 30,
    amountPaise: 3000,
    description:
      'A practical 4-page engineering outreach playbook covering subject line formulas, hiring manager & alumni templates with [Placeholder] tokens, and a polite 3-touch follow-up cadence.',
    highlights: [
      'Proven 3-sentence outreach structure (< 95 words)',
      'Referral & hiring-manager templates (placeholders only, zero scraped contacts)',
      'Day 0, Day 4, and Day 10 polite follow-up scripts',
      'Instant private PDF download saved in your account',
    ],
  },
  {
    productId: 'outreach-tracker',
    name: 'AlgoMania Outreach & 30-Day Execution Tracker',
    format: 'XLSX',
    amountInr: 30,
    amountPaise: 3000,
    description:
      'A clean blank Excel (.xlsx) outreach pipeline spreadsheet paired with a structured 30-Day Execution Plan sheet so you can organize applications and follow-ups calmly.',
    highlights: [
      'Blank structured Excel template — zero personal or third-party data',
      'Tab 1: Company, Role, Channel, Status & Follow-up Tracker',
      'Tab 2: 30-Day Week-by-Week Execution Checklist',
      'Compatible with Excel, Google Sheets & LibreOffice Calc',
    ],
  },
];

export default function ColdEmailPlaybookPage() {
  const { user, isAuthenticated, loading: authLoading, getIdToken } = useAuth();
  const [unlockedMap, setUnlockedMap] = useState({});
  const [syncing, setSyncing] = useState(false);

  const loadEntitlements = useCallback(async () => {
    if (!user) {
      setUnlockedMap({});
      return;
    }
    setSyncing(true);
    try {
      const token =
        typeof user.getIdToken === 'function'
          ? await user.getIdToken()
          : await getIdToken?.();
      if (!token) return;

      const res = await fetch('/api/pay/my-downloads', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const nextMap = {};
        for (const p of data.unlockedPurchases || []) {
          nextMap[p.productId] = p;
        }
        setUnlockedMap(nextMap);
      }
    } catch {
      // Non-fatal: UnlockButton also handles 409 already-unlocked cleanly
    } finally {
      setSyncing(false);
    }
  }, [user, getIdToken]);

  useEffect(() => {
    if (isAuthenticated) {
      loadEntitlements();
    } else if (!authLoading) {
      setUnlockedMap({});
    }
  }, [isAuthenticated, authLoading, loadEntitlements]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F3EB] dark:bg-[#181714] text-[#24231F] dark:text-[#EAE7DF] transition-colors duration-200">
      <Head>
        <title>Cold Email Playbook & Outreach Tracker (Rs. 30) — AlgoMania</title>
        <meta
          name="description"
          content="Unlock the AlgoMania Cold Email & Referral Playbook (PDF) or blank 30-Day Outreach Tracker (XLSX) securely for Rs. 30."
        />
      </Head>

      <Navbar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="max-w-3xl mb-10 sm:mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0B3018]/10 dark:bg-[#28382F] text-[#0B3018] dark:text-[#88C49F] text-[11px] font-mono font-bold uppercase tracking-wider mb-4">
            <span className="w-2 h-2 rounded-full bg-[#F15A29]" />
            AlgoMania Career Toolkit • Rs. 30 Each
          </div>
          <h1 className="text-3xl sm:text-5xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8] leading-tight">
            Cold Email Playbook &amp; Outreach Tracker
          </h1>
          <p className="mt-4 text-sm sm:text-base text-[#57544D] dark:text-[#B8B3A8] leading-relaxed">
            Calm, ethical engineering outreach frameworks paired with a clean spreadsheet tracker.
            No scraped contact lists, no spam — just high-signal templates and structured daily execution.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-4 text-xs font-mono">
            <Link
              href="/my-downloads"
              className="font-bold text-[#0B3018] dark:text-[#88C49F] underline hover:text-[#F15A29]"
            >
              View My Downloads →
            </Link>
            <Link
              href="/system-design-notes"
              className="text-[#69665F] dark:text-[#A09D95] underline hover:text-[#F15A29]"
            >
              Also see System Design Notes ↗
            </Link>
          </div>
        </div>

        <section
          aria-label="Digital career products"
          className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8"
        >
          {PRODUCTS.map((product) => {
            const purchase = unlockedMap[product.productId] || null;
            return (
              <ProductPricingCard
                key={product.productId}
                product={product}
                unlocked={Boolean(purchase)}
                purchase={purchase}
                loading={authLoading || (isAuthenticated && syncing && !purchase)}
                highlights={product.highlights}
                onUnlocked={({ purchase: newlyUnlocked }) => {
                  if (newlyUnlocked) {
                    setUnlockedMap((prev) => ({
                      ...prev,
                      [product.productId]: newlyUnlocked,
                    }));
                  }
                }}
              />
            );
          })}
        </section>

        <section className="mt-12 rounded-3xl bg-white/80 dark:bg-[#22201C] border border-[#DED9CE] dark:border-[#383630] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
              Protected Private Downloads &amp; Idempotent Razorpay Checkout
            </h2>
            <p className="text-xs text-[#57544D] dark:text-[#B8B3A8]">
              Digital product. Instant access after payment. Duplicate payments are automatically refunded and verified via Razorpay webhooks.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-xs font-mono shrink-0">
            <Link href="/refund-policy" className="underline text-[#0B3018] dark:text-[#88C49F]">
              Refund Policy
            </Link>
            <Link href="/terms" className="underline text-[#0B3018] dark:text-[#88C49F]">
              Terms
            </Link>
            <Link href="/contact" className="underline text-[#0B3018] dark:text-[#88C49F]">
              Contact
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
