import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import Navbar from '../Navbar';
import Footer from '../Footer';
import {
  LEGAL_EFFECTIVE_DATE,
  LEGAL_OWNER_NAME,
  LEGAL_UDYAM_TEXT,
} from '../../../lib/legal/legalConfig';

/**
 * Shared responsive shell for public legal and account-deletion pages.
 * Renders full section text inside native <details> elements so full policy text
 * remains present in SSR HTML without requiring JavaScript or login.
 */
export default function LegalDocumentLayout({
  title,
  metaDescription,
  eyebrow = 'Legal & Compliance',
  heading,
  summaryTitle = 'Quick Summary',
  summaryPoints = [],
  sections = [],
  relatedLinks = [],
}) {
  const [openMap, setOpenMap] = useState({});
  const allOpen = sections.length > 0 && sections.every((s) => Boolean(openMap[s.id]));

  const displayEffectiveDate =
    LEGAL_EFFECTIVE_DATE === 'SET_ON_MERGE_DATE'
      ? 'To be updated on the date of release'
      : LEGAL_EFFECTIVE_DATE;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const syncFromHash = () => {
      const hashId = window.location.hash.replace(/^#/, '');
      if (hashId) {
        setOpenMap((prev) => (prev[hashId] ? prev : { ...prev, [hashId]: true }));
      }
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  const handleToggleAll = () => {
    const nextState = {};
    sections.forEach((s) => {
      nextState[s.id] = !allOpen;
    });
    setOpenMap(nextState);
  };

  const handleJumpToSection = (sectionId) => {
    setOpenMap((prev) => ({ ...prev, [sectionId]: true }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F3EB] dark:bg-[#181714] text-[#24231F] dark:text-[#EAE7DF] transition-colors">
      <Head>
        <title>{title}</title>
        {metaDescription && <meta name="description" content={metaDescription} />}
      </Head>

      <Navbar />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-6">
        {/* Page Heading */}
        <header className="space-y-2">
          <span className="inline-block text-[11px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
            {eyebrow}
          </span>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
            {heading}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs font-mono text-[#69665F] dark:text-[#A09D95]">
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] font-semibold text-[#24231F] dark:text-[#EAE7DF]">
              Effective Date: {displayEffectiveDate}
            </span>
            <span>Proprietor: {LEGAL_OWNER_NAME}</span>
            <span>{LEGAL_UDYAM_TEXT}</span>
          </div>
        </header>

        {/* Short Summary Box */}
        {summaryPoints.length > 0 && (
          <section
            aria-label={summaryTitle}
            className="rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-5 sm:p-6 shadow-2xs space-y-3"
          >
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-[#0B3018] dark:text-[#88C49F]">
              {summaryTitle}
            </div>
            <ul className="list-disc pl-5 space-y-1.5 text-sm leading-relaxed text-[#3C3933] dark:text-[#D5D0C5]">
              {summaryPoints.map((point, idx) => (
                <li key={idx}>{point}</li>
              ))}
            </ul>
          </section>
        )}

        {/* Table of Contents */}
        {sections.length > 0 && (
          <nav
            aria-label="Table of contents"
            className="rounded-2xl bg-[#FAF8F3] dark:bg-[#1E1D19] border border-[#DED9CE] dark:border-[#383630] p-5 sm:p-6 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#24231F] dark:text-[#FFFDF8]">
                Table of Contents
              </span>
              <button
                type="button"
                onClick={handleToggleAll}
                className="min-h-[36px] px-3 py-1 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] text-xs font-mono font-semibold text-[#0B3018] dark:text-[#88C49F] hover:border-[#EF592A] transition-colors cursor-pointer"
              >
                {allOpen ? 'Collapse all sections' : 'Expand all sections'}
              </button>
            </div>
            <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs sm:text-sm text-[#4A4740] dark:text-[#C4C0B6] list-decimal pl-5">
              {sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    onClick={() => handleJumpToSection(section.id)}
                    className="hover:text-[#EF592A] underline-offset-2 hover:underline inline-block py-0.5"
                  >
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}

        {/* Expandable Policy Sections (Full Content Kept in HTML) */}
        <div className="space-y-3">
          {sections.map((section, idx) => {
            const isOpen = Boolean(openMap[section.id]);
            return (
              <details
                key={section.id}
                id={section.id}
                open={isOpen}
                onToggle={(e) => {
                  const nextOpen = e.currentTarget.open;
                  setOpenMap((prev) =>
                    prev[section.id] === nextOpen ? prev : { ...prev, [section.id]: nextOpen }
                  );
                }}
                className="group rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] overflow-hidden scroll-mt-24"
              >
                <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer select-none px-5 sm:px-6 py-4 flex items-center justify-between gap-4 hover:bg-[#FAF8F3] dark:hover:bg-[#2A2823] transition-colors">
                  <div className="space-y-0.5 pr-2">
                    <h2 className="text-base sm:text-lg font-bold text-[#0B3018] dark:text-[#FFFDF8]">
                      {idx + 1}. {section.title}
                    </h2>
                    {section.preview && !isOpen && (
                      <p className="text-xs text-[#69665F] dark:text-[#A09D95] line-clamp-1">
                        {section.preview}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F7F3EB] dark:bg-[#1A1916] border border-[#DED9CE] dark:border-[#383630] text-[11px] font-mono font-bold text-[#EF592A]">
                    <span>{isOpen ? 'Show less' : 'View more'}</span>
                  </span>
                </summary>
                <div className="px-5 sm:px-6 pb-5 pt-2 border-t border-[#DED9CE]/60 dark:border-[#383630]/60 text-sm leading-relaxed text-[#3C3933] dark:text-[#D5D0C5] space-y-3">
                  {section.body}
                </div>
              </details>
            );
          })}
        </div>

        {/* Quick Related Navigation */}
        {relatedLinks.length > 0 && (
          <div className="pt-2 flex flex-wrap gap-x-5 gap-y-2 text-xs font-mono">
            {relatedLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="min-h-[36px] inline-flex items-center underline text-[#0B3018] dark:text-[#88C49F] hover:text-[#EF592A]"
              >
                {item.label}
              </Link>
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
