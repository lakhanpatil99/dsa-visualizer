import React from 'react';
import Head from 'next/head';
import Navbar from '../../src/components/Navbar';
import Footer from '../../src/components/Footer';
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
    <div className="min-h-screen flex flex-col bg-[#F8F5ED] dark:bg-[#1C1B18] text-[#24231F] dark:text-[#EAE7DF] transition-colors duration-200 overflow-x-clip">
      <Head>
        <title>System Design Lab (HLD &amp; LLD) — AlgoMania</title>
        <meta
          name="description"
          content="Practice High-Level and Low-Level System Design interactively with drag-and-connect architecture diagrams and instant plain-English validation."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <Navbar />

      <main className="flex-1 w-full">
        <SystemDesignLabShell />
      </main>

      <Footer />
    </div>
  );
}
