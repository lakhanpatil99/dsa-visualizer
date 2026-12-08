import React from 'react';
import Link from 'next/link';
import Logo from '../Logo';

export default function HomeFooter() {
  return (
    <footer className="w-full bg-[#F8F5ED] border-t border-[#DED9CE] py-14 sm:py-16 text-[#24231F]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#DED9CE]">
          {/* Brand Info & Mission */}
          <div className="md:col-span-5 space-y-4">
            <Logo variant="footer" href="/" />
            <p className="text-xs sm:text-sm text-[#69665F] max-w-sm leading-relaxed">
              An interactive visual laboratory for understanding computer science algorithms and data structures through step-by-step state simulation.
            </p>
            <div className="pt-2 text-[11px] font-mono text-[#69665F]">
              <span>Curated for students, engineers, and technical interviews.</span>
            </div>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <img
                src="/msme.png"
                alt="MSME Registered — Government of India"
                className="h-14 sm:h-16 w-auto object-contain select-none shrink-0"
              />
              <div className="border-l-2 border-[#28533D]/30 pl-3.5 space-y-0.5">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-widest text-[#28533D]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#EF592A]" />
                  <span>Govt. of India Registered</span>
                </div>
                <div className="text-xs font-semibold text-[#24231F]">
                  MSME Recognized Organization
                </div>
                <div className="text-[11px] font-mono text-[#69665F]">
                  Verifiable Certificates &amp; Internships
                </div>
              </div>
            </div>
          </div>

          {/* Column 1: Algorithms */}
          <div className="md:col-span-2 space-y-3">
            <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[#24231F]">
              Algorithms
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-[#69665F]">
              <li>
                <Link href="/sorting" className="hover:text-[#EF592A] transition-colors">
                  Sorting Algorithms
                </Link>
              </li>
              <li>
                <Link href="/graphs" className="hover:text-[#EF592A] transition-colors">
                  Graph Traversals (BFS/DFS)
                </Link>
              </li>
              <li>
                <Link href="/trees" className="hover:text-[#EF592A] transition-colors">
                  Binary Search Trees
                </Link>
              </li>
              <li>
                <Link href="/data-structures/searching" className="hover:text-[#EF592A] transition-colors">
                  Searching & Divide
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 2: Data Structures */}
          <div className="md:col-span-2 space-y-3">
            <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[#24231F]">
              Data Structures
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-[#69665F]">
              <li>
                <Link href="/data-structures/linked-list" className="hover:text-[#EF592A] transition-colors">
                  Linked Lists
                </Link>
              </li>
              <li>
                <Link href="/data-structures" className="hover:text-[#EF592A] transition-colors">
                  Stacks & Queues
                </Link>
              </li>
              <li>
                <Link href="/data-structures/heap" className="hover:text-[#EF592A] transition-colors">
                  Binary Heaps
                </Link>
              </li>
              <li>
                <Link href="/data-structures/hash-table" className="hover:text-[#EF592A] transition-colors">
                  Hash Tables
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Platform */}
          <div className="md:col-span-3 space-y-3">
            <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[#24231F]">
              Platform & Access
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-[#69665F]">
              <li>
                <Link href="/system-design-notes" className="hover:text-[#EF592A] transition-colors">
                  System Design Notes
                </Link>
              </li>
              <li>
                <Link href="/labs/kafka" className="hover:text-[#EF592A] transition-colors">
                  Kafka Distributed Systems Lab
                </Link>
              </li>
              <li>
                <Link href="/labs/message-broker" className="hover:text-[#EF592A] transition-colors">
                  Message Broker &amp; Queue Lab
                </Link>
              </li>
              <li>
                <Link href="/certificates/verify" className="hover:text-[#EF592A] transition-colors">
                  Verify a Certificate
                </Link>
              </li>
              <li>
                <Link href="/app" className="hover:text-[#EF592A] transition-colors">
                  Interactive Workspace
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-[#EF592A] transition-colors">
                  Progress Dashboard
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-[#EF592A] transition-colors">
                  Sign In
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-[#EF592A] transition-colors">
                  Create Free Account
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-[#69665F] gap-4">
          <div className="font-mono">
            © 2026–2027 AlgoMania. All rights reserved.
          </div>
          <div className="flex items-center space-x-4">
            <a
              href="https://www.linkedin.com/company/algomaniaa/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="AlgoMania on LinkedIn"
              className="inline-flex items-center gap-2 text-[#69665F] hover:text-[#0A66C2] transition-colors duration-150"
            >
              <svg
                className="w-4 h-4 fill-currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9v8.37H9.2V10.9H6.46M7.83 6.45a1.6 1.6 0 0 0-1.6 1.6 1.6 1.6 0 0 0 1.6 1.6 1.6 1.6 0 0 0 1.6-1.6 1.6 1.6 0 0 0-1.6-1.6Z" />
              </svg>
              <span className="font-mono text-xs font-medium">LinkedIn</span>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
