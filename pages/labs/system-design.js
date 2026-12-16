import React from 'react';
import Head from 'next/head';
import Custom404 from '../404';
import SystemDesignLabShell from '../../src/components/system-design/SystemDesignLabShell';
import { isSystemDesignLabEnabled } from '../../lib/system-design/featureFlag';

export async function getServerSideProps() {
  if (!isSystemDesignLabEnabled()) {
    return { notFound: true };
  }
  return { props: {} };
}

export default function SystemDesignLabPage() {
  if (!isSystemDesignLabEnabled()) {
    return <Custom404 />;
  }

  return (
    <div className="h-[100dvh] max-h-[100dvh] w-full flex flex-col overflow-hidden overflow-x-clip bg-[#F8F5ED] dark:bg-[#1C1B18] text-[#24231F] dark:text-[#EAE7DF] transition-colors duration-200">
      <Head>
        <title>System Design Lab (23 HLD &amp; 5 LLD Interactive Studio) — AlgoMania</title>
        <meta
          name="description"
          content="Practice High-Level System Design (23 HLD problems) and Low-Level Design (5 OOP LLD problems) on an n8n-style interactive canvas with plain-English validation and animated flows."
        />
        <meta property="og:title" content="System Design Lab (HLD & LLD) — AlgoMania" />
        <meta
          property="og:description"
          content="Build real-world architectures interactively with instant deterministic rule feedback and step-by-step request animations."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <main className="flex-1 min-h-0 w-full flex flex-col overflow-hidden">
        <SystemDesignLabShell />
      </main>
    </div>
  );
}
