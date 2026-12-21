import React from 'react';
import UnlockButton from './UnlockButton';
import { useHidePurchasesInApp } from '../../../lib/platform/appShell';

export default function ProductPricingCard({
  product,
  unlocked = false,
  purchase = null,
  loading = false,
  highlights = [],
  onUnlocked = null,
}) {
  const hidePurchasesInApp = useHidePurchasesInApp();
  if (loading) {
    return (
      <div
        className="rounded-3xl bg-white dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-6 sm:p-8 shadow-sm animate-pulse motion-reduce:animate-none space-y-4"
        aria-busy="true"
        aria-label="Loading product card"
      >
        <div className="h-5 w-24 rounded-full bg-[#EFECE4] dark:bg-[#32302B]" />
        <div className="h-7 w-3/4 rounded-lg bg-[#EFECE4] dark:bg-[#32302B]" />
        <div className="h-4 w-full rounded bg-[#EFECE4] dark:bg-[#32302B]" />
        <div className="h-12 w-full rounded-xl bg-[#EFECE4] dark:bg-[#32302B] mt-6" />
      </div>
    );
  }

  return (
    <article className="relative flex flex-col justify-between rounded-3xl bg-white dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-6 sm:p-8 shadow-sm hover:shadow-md transition-shadow">
      <div>
        <div className="flex items-center justify-between gap-3 mb-4">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F7F3EB] dark:bg-[#1B1A17] border border-[#DED9CE] dark:border-[#383630] text-[11px] font-mono font-bold uppercase tracking-wider text-[#0B3018] dark:text-[#88C49F]">
            {product.format} Digital Kit
          </span>
          {!hidePurchasesInApp && (
            <span className="text-lg font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
              Rs. {product.amountInr}
            </span>
          )}
        </div>

        <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8]">
          {product.name}
        </h2>
        <p className="mt-2 text-xs sm:text-sm text-[#57544D] dark:text-[#B8B3A8] leading-relaxed">
          {product.description}
        </p>

        {highlights.length > 0 && (
          <ul className="mt-5 space-y-2 text-xs text-[#24231F] dark:text-[#EAE7DF]">
            {highlights.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-[#F15A29] font-bold mt-0.5">✓</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-6 pt-5 border-t border-[#EFECE4] dark:border-[#34312B]">
        <UnlockButton
          productId={product.productId}
          product={product}
          initialUnlocked={unlocked}
          initialPurchase={purchase}
          onUnlocked={onUnlocked}
        />
      </div>
    </article>
  );
}
