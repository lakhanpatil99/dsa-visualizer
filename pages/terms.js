import React from 'react';
import Head from 'next/head';
import Navbar from '../src/components/Navbar';
import Footer from '../src/components/Footer';

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F3EB] dark:bg-[#181714] text-[#24231F] dark:text-[#EAE7DF]">
      <Head>
        <title>Terms &amp; Conditions — AlgoMania</title>
      </Head>
      <Navbar />
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-12 space-y-6">
        <h1 className="text-3xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
          Terms &amp; Conditions
        </h1>
        <p className="text-xs font-mono text-[#69665F] dark:text-[#A09D95]">
          Digital product. Instant access after payment.
        </p>
        <section className="space-y-4 text-sm leading-relaxed text-[#4A4740] dark:text-[#C4C0B6]">
          <p>
            Welcome to AlgoMania (www.algomania.in). By purchasing or accessing our interactive visualizers, internship tracks, or digital career toolkits, you agree to these terms.
          </p>
          <h2 className="text-base font-bold text-[#0B3018] dark:text-[#FFFDF8]">1. Digital Product License</h2>
          <p>
            All paid PDFs, spreadsheets, and study playbooks are licensed strictly for single-user personal educational and career-preparation use. Redistribution, resale, or public hosting of unlocked private files is prohibited.
          </p>
          <h2 className="text-base font-bold text-[#0B3018] dark:text-[#FFFDF8]">2. Payments &amp; Access</h2>
          <p>
            Payments are processed securely in INR via Razorpay. Product prices are enforced server-side. Entitlement is unlocked automatically upon payment verification and webhook confirmation.
          </p>
          <h2 className="text-base font-bold text-[#0B3018] dark:text-[#FFFDF8]">3. Account Responsibility</h2>
          <p>
            Please verify your email address and keep your login credentials confidential so your purchased downloads remain protected.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
