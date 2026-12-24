import React from 'react';
import Head from 'next/head';
import Navbar from '../Navbar';
import Footer from '../Footer';
import { LEGAL_EFFECTIVE_DATE } from '../../../lib/legal/legalConfig';

/**
 * Clean, continuous editorial document layout for public legal pages.
 * Single 720px centered column, left-aligned prose, full text immediately visible.
 */
export default function LegalDocumentLayout({
  title,
  metaDescription,
  heading,
  sections = [],
}) {
  const displayEffectiveDate =
    LEGAL_EFFECTIVE_DATE === 'SET_ON_MERGE_DATE'
      ? 'To be updated on the date of release'
      : LEGAL_EFFECTIVE_DATE;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F3EB] dark:bg-[#181714] text-[#24231F] dark:text-[#EAE7DF] transition-colors">
      <Head>
        <title>{title}</title>
        {metaDescription && <meta name="description" content={metaDescription} />}
      </Head>

      <Navbar />

      <main className="flex-1 w-full max-w-[720px] mx-auto px-5 sm:px-6 pt-10 sm:pt-14 pb-20 sm:pb-24 text-left">
        <header>
          <h1 className="font-serif font-bold text-[28px] md:text-[36px] leading-[1.2] tracking-tight text-[#0B3018] dark:text-[#FFFDF8]">
            {heading}
          </h1>
          <p className="mt-2 text-sm text-[#69665F] dark:text-[#A09D95]">
            Last updated: {displayEffectiveDate}
          </p>
          <hr className="mt-6 border-0 border-t border-[#DED9CE] dark:border-[#383630]" />
        </header>

        <div>
          {sections.map((section, idx) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-24"
            >
              <h2 className="mt-10 mb-3 text-[18px] md:text-[20px] font-semibold leading-snug text-[#0B3018] dark:text-[#FFFDF8]">
                {idx + 1}. {section.title}
              </h2>
              <div className="text-[16px] leading-[1.75] text-[#24231F] dark:text-[#E5E2DA] space-y-4 text-left">
                {section.body}
              </div>
            </section>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
}
