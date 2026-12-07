import React from 'react';
import Head from 'next/head';
import Navbar from '../../src/components/Navbar';
import Footer from '../../src/components/Footer';
import MessageBrokerLabDashboard from '../../src/components/messaging/MessageBrokerLabDashboard';

export default function MessageBrokerLabPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F5ED] dark:bg-[#1C1B18] text-[#24231F] dark:text-[#EAE7DF] transition-colors duration-200 overflow-x-hidden">
      <Head>
        <title>Message Broker &amp; Queue Visualizer — Distributed Systems Labs | AlgoMania</title>
        <meta
          name="description"
          content="Interactive Message Broker & Queue Visualizer Lab: simulate FIFO queues, Producers & Consumers, Apache Kafka Partitions & Consumer Groups, RabbitMQ Exchanges & Wildcards, Ack/Nack, DLQ Retries, Ordering, Replication & Backpressure."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <Navbar />

      <main className="flex-1 w-full">
        <MessageBrokerLabDashboard />
      </main>

      <Footer />
    </div>
  );
}
