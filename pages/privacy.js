import React from 'react';
import Head from 'next/head';
import Navbar from '../src/components/Navbar';
import Footer from '../src/components/Footer';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F3EB] dark:bg-[#181714] text-[#24231F] dark:text-[#EAE7DF]">
      <Head>
        <title>Privacy Policy — AlgoMania</title>
      </Head>
      <Navbar />
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-12 space-y-6">
        <h1 className="text-3xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
          Privacy Policy
        </h1>
        <p className="text-xs font-mono text-[#69665F] dark:text-[#A09D95]">
          Digital product. Instant access after payment.
        </p>
        <section className="space-y-4 text-sm leading-relaxed text-[#4A4740] dark:text-[#C4C0B6]">
          <p>
            AlgoMania collects only the minimum account and order data needed to authenticate your account, verify Razorpay payments, and grant access to your unlocked downloads and certificates.
          </p>
          <h2 className="text-base font-bold text-[#0B3018] dark:text-[#FFFDF8]">1. Data We Store</h2>
          <p>
            We store your Firebase user ID, verified email, display name, order identifiers, Razorpay payment IDs, and download audit counters. We never store card numbers, CVVs, or UPI PINs — Razorpay handles all sensitive payment credentials directly.
          </p>
          <h2 className="text-base font-bold text-[#0B3018] dark:text-[#FFFDF8]">2. Data Deletion &amp; Requests</h2>
          <p>
            You can delete your account anytime from Account settings, review full instructions on our{' '}
            <a href="/account-deletion" className="font-semibold text-[#EF592A] underline">
              Account &amp; Data Deletion page
            </a>
            , or email teamalgomania@gmail.com for assistance.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
