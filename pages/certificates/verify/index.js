import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Navbar from '../../../src/components/Navbar';
import Footer from '../../../src/components/Footer';
import { useBubbleSound } from '../../../src/audio/useBubbleSound';
import styles from '../../../src/components/certificates/CertificateVerification.module.css';

export async function getServerSideProps({ query }) {
  const value = typeof query.id === 'string' ? query.id.trim() : '';
  if (value) {
    return {
      redirect: {
        destination: `/certificates/verify/${encodeURIComponent(value.slice(0, 96))}`,
        permanent: false
      }
    };
  }
  return { props: {} };
}

export default function PublicCertificateSearch() {
  const { bubbleDrop } = useBubbleSound();
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!router?.events) return undefined;
    const onDone = () => setIsSubmitting(false);
    router.events.on('routeChangeComplete', onDone);
    router.events.on('routeChangeError', onDone);
    return () => {
      router.events.off('routeChangeComplete', onDone);
      router.events.off('routeChangeError', onDone);
    };
  }, [router]);

  return (
    <div className={`min-h-screen flex flex-col overflow-x-clip ${styles.pageRoot}`}>
      <Head>
        <title>Verify a Certificate — AlgoMania</title>
        <meta name="description" content="Verify the authenticity of an AlgoMania internship or algorithmic achievement certificate. No account required." />
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <Navbar />
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <div className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#e8dfd0] dark:border-[#27402f] bg-white/90 dark:bg-[#16251e] px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-widest text-[#1f4d3a] dark:text-[#6fe0a8]">
            <span className="h-2 w-2 rounded-full bg-[#f15a29]" aria-hidden="true" />
            Public registry · no sign-in required
          </div>
          <h1 className="mt-5 text-4xl sm:text-5xl font-serif font-bold leading-tight text-[#1c1712] dark:text-[#f6efe3]">
            Verify an AlgoMania credential
          </h1>
          <p className="mx-auto mt-3.5 max-w-xl text-sm sm:text-base leading-relaxed text-[#5c544b] dark:text-[#a4b3aa]">
            Confirm the authenticity of an internship, competition, or webinar achievement certificate using its unique credential reference.
          </p>
        </div>

        <section className={`mx-auto mt-8 max-w-2xl p-5 sm:p-8 ${styles.surfaceCard}`}>
          <form
            action="/certificates/verify"
            method="GET"
            onSubmit={() => {
              bubbleDrop();
              setIsSubmitting(true);
            }}
            className="space-y-4"
          >
            <label htmlFor="certificate-id" className="block text-xs font-mono font-bold uppercase tracking-widest text-[#5c544b] dark:text-[#a4b3aa]">
              Certificate ID
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="certificate-id"
                name="id"
                type="text"
                required
                minLength={3}
                maxLength={96}
                autoComplete="off"
                spellCheck="false"
                placeholder="e.g. ALG-INT-2026-..."
                className="min-w-0 min-h-[46px] flex-1 rounded-xl border-2 border-[#e8dfd0] dark:border-[#27402f] bg-[#fbf8f1] dark:bg-[#0f1a15] px-4 py-3 text-sm font-mono uppercase text-[#1c1712] dark:text-[#f6efe3] placeholder:text-[#777268] dark:placeholder:text-[#86978d] outline-none transition focus:border-[#f15a29] focus:ring-2 focus:ring-[#f15a29]/20"
              />
              <button
                type="submit"
                disabled={isSubmitting}
                className={`min-h-[46px] rounded-[14px] px-6 py-3 text-sm font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f4d3a] focus-visible:ring-offset-2 disabled:opacity-60 cursor-pointer ${styles.ctaButton}`}
              >
                {isSubmitting ? 'Checking registry…' : 'Verify credential →'}
              </button>
            </div>
            <p className="text-xs leading-relaxed text-[#5c544b] dark:text-[#a4b3aa]">
              Enter the unique Credential ID printed on the certificate, or scan its QR code with your phone camera.
            </p>
          </form>
        </section>

        <div className="mx-auto mt-7 grid max-w-2xl grid-cols-1 sm:grid-cols-3 gap-3">
          <div className={styles.tile}>
            <p className="text-sm font-bold text-[#1f4d3a] dark:text-[#6fe0a8]">Internship credentials</p>
            <p className="mt-1 text-xs leading-relaxed text-[#5c544b] dark:text-[#a4b3aa]">
              Java, Python and C++ engineering internship completion records.
            </p>
          </div>
          <div className={styles.tile}>
            <p className="text-sm font-bold text-[#1f4d3a] dark:text-[#6fe0a8]">Competition credentials</p>
            <p className="mt-1 text-xs leading-relaxed text-[#5c544b] dark:text-[#a4b3aa]">
              Official Bronze, Silver and Gold algorithmic achievement records.
            </p>
          </div>
          <div className={styles.tile}>
            <p className="text-sm font-bold text-[#1f4d3a] dark:text-[#6fe0a8]">Webinar credentials</p>
            <p className="mt-1 text-xs leading-relaxed text-[#5c544b] dark:text-[#a4b3aa]">
              Verified Automation Academy live webinar participation records.
            </p>
          </div>
        </div>

        <p className="mx-auto mt-6 max-w-2xl text-center text-[11px] leading-relaxed text-[#5c544b] dark:text-[#a4b3aa]">
          Public verification displays only credential details required to confirm authenticity. Contact information, account identifiers and payment records remain private.
        </p>
        <div className="mt-7 text-center">
          <Link href="/" className="text-xs font-bold text-[#1f4d3a] dark:text-[#6fe0a8] hover:text-[#f15a29]">
            ← Return to AlgoMania
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
