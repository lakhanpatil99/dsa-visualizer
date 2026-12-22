import React, { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import Navbar from '../src/components/Navbar';
import Footer from '../src/components/Footer';
import { useAuth } from '../src/contexts/AuthContext';
import { APP_UNAVAILABLE_NOTICE, useHidePurchasesInApp } from '../lib/platform/appShell';

export default function MyDownloadsPage() {
  const { user, isAuthenticated, loading: authLoading, getIdToken } = useAuth();
  const hidePurchasesInApp = useHidePurchasesInApp();
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingId, setDownloadingId] = useState(null);

  const loadDownloads = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const token =
        typeof user.getIdToken === 'function'
          ? await user.getIdToken()
          : await getIdToken?.();
      const res = await fetch('/api/pay/my-downloads', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Unable to load your purchases.');
      }
      setPurchases(data.unlockedPurchases || []);
    } catch (err) {
      setError(err.message || 'Failed to retrieve your downloads.');
    } finally {
      setLoading(false);
    }
  }, [user, getIdToken]);

  useEffect(() => {
    if (isAuthenticated) {
      loadDownloads();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [isAuthenticated, authLoading, loadDownloads]);

  const handleDownload = async (purchase) => {
    setDownloadingId(purchase.productId);
    setError('');
    try {
      const token =
        typeof user?.getIdToken === 'function'
          ? await user.getIdToken()
          : await getIdToken?.();

      const res = await fetch(`/api/download/${encodeURIComponent(purchase.productId)}`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json();
      if (!res.ok || !data.downloadUrl) {
        throw new Error(data.message || 'Unable to generate download link.');
      }
      const anchor = document.createElement('a');
      anchor.href = data.downloadUrl;
      anchor.download = data.filename || purchase.downloadFilename || '';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      loadDownloads();
    } catch (err) {
      setError(err.message || 'Download failed.');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F3EB] dark:bg-[#181714] text-[#24231F] dark:text-[#EAE7DF]">
      <Head>
        <title>My Downloads &amp; Purchase Receipts — AlgoMania</title>
      </Head>

      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#DED9CE] dark:border-[#2E2C27] mb-8">
          <div>
            <span className="inline-block text-[11px] font-mono font-bold uppercase tracking-wider text-[#F15A29] mb-2">
              Private Digital Vault
            </span>
            <h1 className="text-2xl sm:text-4xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
              My Downloads &amp; Receipts
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#57544D] dark:text-[#B8B3A8]">
              Re-download any unlocked AlgoMania toolkit anytime with your verified payment receipt.
            </p>
          </div>
          <Link
            href="/cold-email-playbook"
            className="px-4 py-2.5 rounded-xl bg-[#0B3018] hover:bg-[#134625] text-white text-xs font-semibold shrink-0 self-start sm:self-auto"
          >
            {hidePurchasesInApp ? 'Cold Email Tracker →' : 'Browse Rs. 30 Toolkits →'}
          </Link>
        </div>

        {!isAuthenticated && !authLoading && (
          <div className="rounded-3xl bg-white dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-8 text-center space-y-4">
            <p className="text-sm text-[#57544D] dark:text-[#B8B3A8]">
              {hidePurchasesInApp
                ? 'Sign in to view your unlocked digital downloads and library receipts.'
                : 'Sign in to view your unlocked digital downloads and Razorpay receipts.'}
            </p>
            <Link
              href="/login?redirect=/my-downloads"
              className="inline-block px-6 py-3 rounded-xl bg-[#F15A29] hover:bg-[#dc4c1e] text-white text-xs font-bold uppercase tracking-wider"
            >
              Sign In
            </Link>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 px-4 py-3 text-xs text-amber-900 dark:text-amber-200"
          >
            {error}
          </div>
        )}

        {isAuthenticated && loading && (
          <div className="space-y-4">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-32 rounded-3xl bg-white dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] animate-pulse motion-reduce:animate-none"
              />
            ))}
          </div>
        )}

        {isAuthenticated && !loading && purchases.length === 0 && (
          <div className="rounded-3xl bg-white dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-10 text-center space-y-4">
            <h2 className="text-lg font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
              No Unlocked Downloads Yet
            </h2>
            <p className="text-xs sm:text-sm text-[#57544D] dark:text-[#B8B3A8] max-w-md mx-auto">
              Once you unlock a digital toolkit, it will appear right here with lifetime re-downloads and your official receipt.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              {hidePurchasesInApp ? (
                <p className="text-xs font-mono text-[#57544D] dark:text-[#B8B3A8]">
                  {APP_UNAVAILABLE_NOTICE}
                </p>
              ) : (
                <Link
                  href="/cold-emails"
                  className="px-5 py-2.5 rounded-xl bg-[#F15A29] text-white text-xs font-bold"
                >
                  Explore Cold Email Tracker (Rs. 30)
                </Link>
              )}
            </div>
          </div>
        )}

        {isAuthenticated && !loading && purchases.length > 0 && (
          <div className="space-y-4">
            {purchases.map((p) => (
              <div
                key={p.purchaseId || p.productId}
                className="rounded-3xl bg-white dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-xs"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#0B3018]/10 dark:bg-[#28382F] text-[#0B3018] dark:text-[#88C49F] text-[10px] font-mono font-bold uppercase">
                      {p.format || 'DIGITAL'} • UNLOCKED
                    </span>
                    {!hidePurchasesInApp && (
                      <span className="text-xs font-mono text-[#69665F] dark:text-[#A09D95]">
                        Paid Rs. {p.amountInr}
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
                    {p.productName}
                  </h2>
                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] font-mono text-[#69665F] dark:text-[#A09D95]">
                    <span>Order: {p.razorpayOrderId || p.orderId}</span>
                    {p.razorpayPaymentId && <span>Payment: {p.razorpayPaymentId}</span>}
                    {p.unlockedAt && (
                      <span>Date: {new Date(p.unlockedAt).toLocaleDateString('en-IN')}</span>
                    )}
                    <span>Downloads: {p.downloadCount || 0}</span>
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleDownload(p)}
                    disabled={downloadingId === p.productId}
                    className="px-5 py-3 rounded-xl bg-[#F15A29] hover:bg-[#dc4c1e] text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-60"
                  >
                    {downloadingId === p.productId ? 'Preparing...' : 'Download'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
