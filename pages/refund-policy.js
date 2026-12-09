import React from 'react';
import Head from 'next/head';
import Link from 'next/link';
import Navbar from '../src/components/Navbar';
import Footer from '../src/components/Footer';

export default function RefundPolicyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F3EB] dark:bg-[#181714] text-[#24231F] dark:text-[#EAE7DF]">
      <Head>
        <title>Refund &amp; Cancellation Policy — AlgoMania</title>
      </Head>
      <Navbar />
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-12 space-y-6">
        <h1 className="text-3xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
          Refund &amp; Cancellation Policy
        </h1>
        <p className="text-xs font-mono text-[#F15A29] font-semibold">
          Digital product. Instant access after payment.
        </p>
        <section className="space-y-4 text-sm leading-relaxed text-[#4A4740] dark:text-[#C4C0B6]">
          <h2 className="text-base font-bold text-[#0B3018] dark:text-[#FFFDF8]">1. Digital Downloads</h2>
          <p>
            Because digital PDFs and XLSX templates grant immediate access upon successful payment verification, completed purchases are generally non-refundable once unlocked and downloaded.
          </p>
          <h2 className="text-base font-bold text-[#0B3018] dark:text-[#FFFDF8]">2. Duplicate Charges &amp; Technical Failures</h2>
          <p>
            If you are accidentally charged twice for the same digital product, our system automatically initiates a full refund via Razorpay for the duplicate payment. If a payment succeeds without unlocking your file due to a network drop, check{' '}
            <Link href="/my-downloads" className="underline text-[#0B3018] dark:text-[#88C49F]">
              My Downloads
            </Link>{' '}
            or contact teamalgomania@gmail.com with your Order ID and we will resolve or refund within 5–7 business days.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
