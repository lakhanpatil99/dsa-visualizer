import React from 'react';
import Head from 'next/head';
import Link from 'next/link';
import Navbar from '../src/components/Navbar';
import Footer from '../src/components/Footer';

export default function AccountDeletionPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7F3EB] dark:bg-[#181714] text-[#24231F] dark:text-[#EAE7DF] transition-colors">
      <Head>
        <title>Account &amp; Data Deletion — AlgoMania</title>
        <meta
          name="description"
          content="Instructions for deleting your AlgoMania account and associated personal learning data."
        />
      </Head>

      <Navbar />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="space-y-2">
          <span className="inline-block text-[11px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
            Privacy &amp; Account Controls
          </span>
          <h1 className="text-3xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
            Account &amp; Data Deletion
          </h1>
          <p className="text-xs sm:text-sm text-[#69665F] dark:text-[#A09D95]">
            You can permanently delete your AlgoMania account directly inside your account settings or submit a deletion request without signing back in.
          </p>
        </div>

        <section className="rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-6 space-y-4 text-sm leading-relaxed text-[#4A4740] dark:text-[#C4C0B6]">
          <h2 className="text-base font-bold text-[#0B3018] dark:text-[#FFFDF8]">
            Option 1 — Self-Service Deletion (Immediate)
          </h2>
          <ol className="list-decimal pl-5 space-y-1.5">
            <li>Sign in to your AlgoMania account and open <Link href="/account" className="font-semibold text-[#EF592A] underline">Account Settings</Link>.</li>
            <li>Scroll to the <strong>Danger Zone</strong> card and select <strong>Delete Account</strong>.</li>
            <li>Confirm deletion to remove your Firebase sign-in credentials, user profile, and saved algorithm progress immediately.</li>
          </ol>

          <h2 className="text-base font-bold text-[#0B3018] dark:text-[#FFFDF8] pt-2">
            Option 2 — Email Request Without Reinstalling or Signing In
          </h2>
          <p>
            If you no longer have access to the app or cannot sign in, email{' '}
            <a
              href="mailto:teamalgomania@gmail.com?subject=AlgoMania%20Account%20Deletion%20Request"
              className="font-semibold text-[#EF592A] underline"
            >
              teamalgomania@gmail.com
            </a>{' '}
            from your registered email address with the subject <strong>Account Deletion Request</strong>. Requests are verified and processed within 7 business days.
          </p>

          <h2 className="text-base font-bold text-[#0B3018] dark:text-[#FFFDF8] pt-2">
            What Data Is Deleted vs. Retained
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Deleted immediately:</strong> Firebase Authentication login credentials, user profile record (name, email, avatar image), and algorithm mastery progress records.
            </li>
            <li>
              <strong>Retention &amp; verification records:</strong> Financial transaction identifiers required for tax/refund accounting and issued credential verification logs may be retained or anonymized only to satisfy statutory compliance and public certificate verification integrity unless full erasure is requested via support.
            </li>
          </ul>
        </section>

        <div className="flex flex-wrap gap-4 text-xs font-mono">
          <Link href="/privacy" className="underline text-[#0B3018] dark:text-[#88C49F]">
            ← Back to Privacy Policy
          </Link>
          <Link href="/account" className="underline text-[#EF592A]">
            Go to Account Settings →
          </Link>
        </div>
      </main>

      <Footer />
    </div>
  );
}
