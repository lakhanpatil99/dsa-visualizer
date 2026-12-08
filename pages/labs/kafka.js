import React from 'react';
import Head from 'next/head';
import Navbar from '../../src/components/Navbar';
import Footer from '../../src/components/Footer';
import KafkaLabDashboard from '../../src/components/kafka/KafkaLabDashboard';

export default function KafkaDistributedSystemsLabPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F5ED] dark:bg-[#1C1B18] text-[#24231F] dark:text-[#EAE7DF] transition-colors duration-200 overflow-x-hidden">
      <Head>
        <title>Kafka Distributed Systems Lab — AlgoMania</title>
        <meta
          name="description"
          content="Explore Apache Kafka architecture, partitioning, consumer groups, offsets, replication, ISR leader election, retries, DLQs, and real-world streaming simulations."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <Navbar />

      <main className="flex-1 w-full">
        <KafkaLabDashboard />
      </main>

      <Footer />
    </div>
  );
}
