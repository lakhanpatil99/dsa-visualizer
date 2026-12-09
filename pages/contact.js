import React from 'react';
import Head from 'next/head';
import Link from 'next/link';
import Navbar from '../src/components/Navbar';
import Footer from '../src/components/Footer';

export default function ContactPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F3EB] dark:bg-[#181714] text-[#24231F] dark:text-[#EAE7DF]">
      <Head>
        <title>Contact Us — AlgoMania</title>
      </Head>
      <Navbar />
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-12 space-y-6">
        <h1 className="text-3xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
          Contact AlgoMania
        </h1>
        <p className="text-xs font-mono text-[#69665F] dark:text-[#A09D95]">
          Digital product. Instant access after payment.
        </p>
        <div className="rounded-3xl bg-white dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-6 sm:p-8 space-y-4 text-sm">
          <div>
            <div className="text-xs font-mono uppercase text-[#69665F] dark:text-[#A09D95]">
              Support &amp; Billing Inquiries
            </div>
            <p className="mt-1 font-semibold text-[#0B3018] dark:text-[#FFFDF8]">
              teamalgomania@gmail.com
            </p>
          </div>
          <div>
            <div className="text-xs font-mono uppercase text-[#69665F] dark:text-[#A09D95]">
              Platform
            </div>
            <p className="mt-1 text-[#4A4740] dark:text-[#C4C0B6]">
              AlgoMania Interactive Engineering Platform — MSME &amp; DPIIT Startup India Recognized
            </p>
          </div>
          <div>
            <div className="text-xs font-mono uppercase text-[#69665F] dark:text-[#A09D95]">
              Quick Links
            </div>
            <div className="mt-2 flex flex-wrap gap-4 text-xs underline text-[#0B3018] dark:text-[#88C49F]">
              <Link href="/my-downloads">My Downloads</Link>
              <Link href="/refund-policy">Refund Policy</Link>
              <Link href="/terms">Terms</Link>
              <Link href="/privacy">Privacy</Link>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
