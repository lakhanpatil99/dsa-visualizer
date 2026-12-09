import React, { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import Navbar from '../src/components/Navbar';
import Footer from '../src/components/Footer';
import ProductPricingCard from '../src/components/payments/ProductPricingCard';
import SpreadsheetPreviewCard from '../src/components/payments/SpreadsheetPreviewCard';
import { useAuth } from '../src/contexts/AuthContext';

const TRACKER_PRODUCT = {
  productId: 'outreach-tracker',
  name: 'AlgoMania Cold Email & Outreach Tracker',
  format: 'XLSX',
  amountInr: 30,
  amountPaise: 3000,
  description:
    'A single clean Excel (.xlsx) spreadsheet template with an Outreach Pipeline tracker sheet and a 30-Day Execution Plan checklist — zero third-party personal email data.',
  highlights: [
    'Single clean Excel (.xlsx) sheet download — instant access after payment',
    'Sheet 1: Company, Role, Channel, Application Status & Follow-up Tracker',
    'Sheet 2: 30-Day Week-by-Week Outreach Execution Checklist',
    'Compatible with Excel, Google Sheets & LibreOffice Calc',
  ],
};

export default function ColdEmailPlaybookPage() {
  const { user, isAuthenticated, loading: authLoading, getIdToken } = useAuth();
  const [unlockedPurchase, setUnlockedPurchase] = useState(null);
  const [syncing, setSyncing] = useState(false);

  const loadEntitlement = useCallback(async () => {
    if (!user) {
      setUnlockedPurchase(null);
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
        const match = (data.unlockedPurchases || []).find(
          (p) => p.productId === TRACKER_PRODUCT.productId
        );
        setUnlockedPurchase(match || null);
      }
    } catch {
      // Non-fatal: UnlockButton also handles 409 already-unlocked cleanly
    } finally {
      setSyncing(false);
    }
  }, [user, getIdToken]);

  useEffect(() => {
    if (isAuthenticated) {
      loadEntitlement();
    } else if (!authLoading) {
      setUnlockedPurchase(null);
    }
  }, [isAuthenticated, authLoading, loadEntitlement]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F3EB] dark:bg-[#181714] text-[#24231F] dark:text-[#EAE7DF] transition-colors duration-200">
      <Head>
        <title>Cold Email Outreach Tracker XLSX (Rs. 30) — AlgoMania</title>
        <meta
          name="description"
          content="Unlock the AlgoMania Cold Email & Outreach Tracker Excel (.xlsx) sheet securely for Rs. 30."
        />
      </Head>

      <Navbar />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0B3018]/10 dark:bg-[#28382F] text-[#0B3018] dark:text-[#88C49F] text-[11px] font-mono font-bold uppercase tracking-wider mb-4">
            <span className="w-2 h-2 rounded-full bg-[#F15A29]" />
            AlgoMania Digital Sheet • Rs. 30
          </div>
          <h1 className="text-3xl sm:text-5xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8] leading-tight">
            Cold Email &amp; Outreach Tracker
          </h1>
          <p className="mt-4 text-sm sm:text-base text-[#57544D] dark:text-[#B8B3A8] leading-relaxed">
            Unlock the structured Excel (`.xlsx`) outreach tracker &amp; 30-day execution checklist with instant private download.
          </p>
          <div className="mt-5 flex flex-wrap justify-center items-center gap-4 text-xs font-mono">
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

        <section aria-label="Locked spreadsheet preview and purchase" className="space-y-8">
          <SpreadsheetPreviewCard unlocked={Boolean(unlockedPurchase)} />

          <div className="max-w-xl mx-auto">
            <ProductPricingCard
              product={TRACKER_PRODUCT}
              unlocked={Boolean(unlockedPurchase)}
              purchase={unlockedPurchase}
              loading={authLoading || (isAuthenticated && syncing && !unlockedPurchase)}
              highlights={TRACKER_PRODUCT.highlights}
              onUnlocked={({ purchase }) => {
                if (purchase) setUnlockedPurchase(purchase);
              }}
            />
          </div>
        </section>

        <section className="mt-10 max-w-xl mx-auto rounded-3xl bg-white/80 dark:bg-[#22201C] border border-[#DED9CE] dark:border-[#383630] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
              Protected Private XLSX Download
            </h2>
            <p className="text-xs text-[#57544D] dark:text-[#B8B3A8]">
              Digital product. Instant access after payment. Duplicate payments are automatically refunded.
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
