import React from 'react';
import Link from 'next/link';
import LegalDocumentLayout from '../src/components/legal/LegalDocumentLayout';
import { LEGAL_CONTACT_EMAIL, LEGAL_TIMELINES } from '../lib/legal/legalConfig';

export default function RefundPolicyPage() {
  const sections = [
    {
      id: 'digital-content',
      title: 'General Rule for Delivered Digital Content',
      preview: 'Non-refundable once unlocked/delivered unless defective, undeliverable, or required by law.',
      body: (
        <p>
          System Design Notes (₹15) and the 1600+ Cold Email Outreach Tracker (₹30) grant immediate
          digital access as soon as Razorpay confirms payment. Once unlocked or downloaded,
          completed orders are non-refundable except where required by law or in the specific cases
          below.
        </p>
      ),
    },
    {
      id: 'duplicate-payments',
      title: 'Duplicate Charges (Automated vs. Manual Handling)',
      preview: 'Automated duplicate refunds run for Digital Products and Live Webinars; manual verification for Internships.',
      body: (
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>Digital Products &amp; Live Webinars:</strong> If a network interruption or
            double payment results in two captured payments for the exact same product or webinar on
            your account, our payment verification system automatically detects the extra captured
            payment and triggers a full refund through Razorpay. If a temporary gateway error
            prevents automatic initiation, the record is flagged and refunded manually once you
            write to us.
          </li>
          <li>
            <strong>Mentored Internship Registration (₹99):</strong> Our checkout prevents creating
            duplicate paid applications beforehand, so no automated duplicate-refund call runs for
            internship fees. If a bank or UPI double debit still occurs, email{' '}
            <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className="underline text-[#EF592A]">
              {LEGAL_CONTACT_EMAIL}
            </a>{' '}
            with both payment IDs for manual verification and a full refund.
          </li>
        </ul>
      ),
    },
    {
      id: 'failed-or-undelivered',
      title: 'Failed Payments & Paid-but-Not-Delivered Access',
      preview: 'How to check status and receive full unlock or refund.',
      body: (
        <>
          <p>
            If money was debited from your bank or UPI app while the payment stayed failed or
            pending, or if a confirmed payment did not unlock your item:
          </p>
          <ol className="list-decimal pl-5 space-y-1.5">
            <li>
              Check{' '}
              <Link href="/my-downloads" className="underline text-[#EF592A]">
                My Downloads
              </Link>
              ,{' '}
              <Link href="/my-webinars" className="underline text-[#EF592A]">
                My Live Webinars
              </Link>
              , or{' '}
              <Link href="/internships/my-applications" className="underline text-[#EF592A]">
                My Applications
              </Link>{' '}
              and run the status check button if shown. Uncaptured authorizations normally reverse
              automatically through your bank or Razorpay within{' '}
              <strong>{LEGAL_TIMELINES.refundSettlement}</strong>.
            </li>
            <li>
              If payment was confirmed as captured and access cannot be delivered or repaired
              promptly, we will issue a <strong>100% refund</strong> upon verification.
            </li>
          </ol>
        </>
      ),
    },
    {
      id: 'cancellations-and-rejections',
      title: 'Cancelled Webinars & Rejected Internship Applications',
      preview: 'Full refund when AlgoMania cancels a webinar or rejects an internship application.',
      body: (
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>Cancelled Live Webinars:</strong> If AlgoMania cancels a scheduled live webinar
            and cannot offer a suitable replacement session, enrolled paid participants receive a{' '}
            <strong>full refund</strong>. Please email{' '}
            <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className="underline text-[#EF592A]">
              {LEGAL_CONTACT_EMAIL}
            </a>{' '}
            with your order reference if a manual refund needs processing. Refunding a webinar
            revokes webinar access and any associated participation certificate.
          </li>
          <li>
            <strong>Rejected or Cancelled Internship Applications:</strong> If AlgoMania rejects
            your internship application prior to mentoring/onboarding or cancels a programme track,
            your ₹99 registration fee is eligible for a <strong>full refund</strong> processed
            manually via email support. Once an application is approved and onboarding begins, the
            registration fee is non-refundable unless required by law.
          </li>
        </ul>
      ),
    },
    {
      id: 'how-to-request',
      title: 'How to Request a Refund',
      preview: 'Email teamalgomania@gmail.com with your Order or Payment ID.',
      body: (
        <p>
          Send an email from your registered email address to{' '}
          <a
            href={`mailto:${LEGAL_CONTACT_EMAIL}?subject=Refund%20Request`}
            className="underline text-[#EF592A] font-semibold"
          >
            {LEGAL_CONTACT_EMAIL}
          </a>{' '}
          with the subject <strong>&ldquo;Refund Request&rdquo;</strong>, your Razorpay Order ID or
          Payment ID, transaction date, and a short description of what happened.
        </p>
      ),
    },
    {
      id: 'timelines-and-rights',
      title: 'Review & Bank Settlement Timelines',
      preview: 'Reviewed in 2 business days; bank/UPI credit usually 5–7 business days.',
      body: (
        <>
          <p>
            Eligible manual refund requests are reviewed within{' '}
            <strong>{LEGAL_TIMELINES.refundReview}</strong>. Once approved and initiated, funds
            usually credit back to your original payment method within{' '}
            <strong>{LEGAL_TIMELINES.refundSettlement}</strong>, depending on your bank or UPI
            provider.
          </p>
          <p>
            Nothing in this policy limits your statutory rights under India&apos;s Consumer
            Protection Act, 2019.
          </p>
        </>
      ),
    },
  ];

  return (
    <LegalDocumentLayout
      title="Refund & Cancellation Policy — AlgoMania"
      metaDescription="AlgoMania Refund & Cancellation Policy covering delivered digital goods, automated duplicate-charge refunds, cancelled webinars, rejected internships, and timelines."
      eyebrow="Billing & Refunds"
      heading="Refund & Cancellation Policy"
      summaryPoints={[
        'Delivered digital goods (System Design Notes and Cold Email Tracker) are non-refundable once unlocked, except where defective, undeliverable, or required by law.',
        'Automated duplicate-payment refunds run on our backend for Digital Products and Live Webinars; double bank debits for Internship fees are handled manually upon email request.',
        'Cancelled webinars (not rescheduled) and internship applications rejected prior to onboarding receive a full refund.',
        `Manual refund requests sent to ${LEGAL_CONTACT_EMAIL} are reviewed within ${LEGAL_TIMELINES.refundReview}; approved refunds normally settle within ${LEGAL_TIMELINES.refundSettlement}.`,
      ]}
      sections={sections}
      relatedLinks={[
        { href: '/terms', label: 'Terms & Conditions' },
        { href: '/privacy', label: 'Privacy Policy' },
        { href: '/account-deletion', label: 'Account & Data Deletion' },
        { href: '/contact', label: 'Contact Us' },
      ]}
    />
  );
}
