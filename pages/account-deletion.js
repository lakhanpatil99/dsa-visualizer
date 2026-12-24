import React from 'react';
import Link from 'next/link';
import LegalDocumentLayout from '../src/components/legal/LegalDocumentLayout';
import { LEGAL_CONTACT_EMAIL, LEGAL_TIMELINES } from '../lib/legal/legalConfig';

export default function AccountDeletionPage() {
  const sections = [
    {
      id: 'self-service',
      title: 'Option 1 — Delete Directly in Account Settings (Web & Android App)',
      preview: 'Immediate in-app or website self-service deletion with recent-login security check.',
      body: (
        <ol className="list-decimal pl-5 space-y-2">
          <li>
            Sign in to AlgoMania on the website or inside the Android app (via the{' '}
            <strong>Account</strong> tab) and open{' '}
            <Link href="/account" className="font-semibold text-[#EF592A] underline">
              Account Settings
            </Link>
            .
          </li>
          <li>
            Scroll to the <strong>Danger Zone</strong> card and select <strong>Delete Account</strong>.
          </li>
          <li>
            Read the notice carefully. If you signed in more than 5 minutes ago, you will be asked
            to confirm your password or Google sign-in first—no data is deleted until recent login
            is confirmed.
          </li>
          <li>
            Confirm deletion to erase your account and associated learning data immediately.
          </li>
        </ol>
      ),
    },
    {
      id: 'email-request',
      title: 'Option 2 — Email Request Without Signing In or Reinstalling',
      preview: `Send an email to ${LEGAL_CONTACT_EMAIL}; processed within ${LEGAL_TIMELINES.deletionEmailSla}.`,
      body: (
        <p>
          If you uninstalled the Android app or can no longer access your sign-in method, email{' '}
          <a
            href={`mailto:${LEGAL_CONTACT_EMAIL}?subject=AlgoMania%20Account%20Deletion%20Request`}
            className="font-semibold text-[#EF592A] underline"
          >
            {LEGAL_CONTACT_EMAIL}
          </a>{' '}
          from your registered email address with the subject{' '}
          <strong>&ldquo;Account Deletion Request&rdquo;</strong>. Once we verify ownership, we
          process complete erasure (including any certificates if you also ask us to remove them)
          within <strong>{LEGAL_TIMELINES.deletionEmailSla}</strong>.
        </p>
      ),
    },
    {
      id: 'deleted-immediately',
      title: 'What Is Deleted Immediately on Self-Service Deletion',
      preview: 'Sign-in credentials, profile identity, progress, code submissions, unpaid applications, email logs.',
      body: (
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Your sign-in account (email/password login and Google sign-in link).</li>
          <li>Your AlgoMania profile record (display name, username, email, and profile photo link).</li>
          <li>Your saved algorithm progress, completion counts, time spent, and study notes.</li>
          <li>Your coding challenge submissions and challenge achievement records.</li>
          <li>Your onboarding email delivery log records.</li>
          <li>Any unpaid and uncertified internship applications.</li>
        </ul>
      ),
    },
    {
      id: 'retained-or-anonymised',
      title: 'What Is Anonymised or Retained (Why & How Long)',
      preview: `8-year tax/accounting payment logs and anonymised paid-internship records.`,
      body: (
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>Paid or Certified Internship Applications:</strong> Direct contact details
            (phone number, college, academic branch, learning goals, and GitHub link) and your
            name/email link are cleared and anonymised immediately, keeping only the non-personal
            payment/completion reference needed for financial auditing or certificate links.
          </li>
          <li>
            <strong>Financial &amp; Accounting Records:</strong> Payment orders, transaction
            references, amounts, and refund records are retained for{' '}
            <strong>{LEGAL_TIMELINES.taxRetention}</strong> as required by tax and accounting laws
            and to defend against payment disputes or chargebacks. Any active digital downloads or
            webinar access linked to the deleted account are permanently revoked.
          </li>
          <li>
            <strong>Device Browser Storage:</strong> Locally stored theme preferences, sound
            settings, or unsynced diagram drafts remain only on your browser or phone until you
            clear site data in your browser or app settings.
          </li>
        </ul>
      ),
    },
    {
      id: 'certificates-and-purchases',
      title: 'Purchases & Earned Certificates After Deletion',
      preview: 'Earned certificates stay verifiable unless you email us to remove them.',
      body: (
        <>
          <p>
            Deleting your account permanently ends sign-in access to unlocked System Design Notes,
            Cold Email Tracker downloads, and webinar rooms. Save copies of receipts or permitted
            downloads beforehand.
          </p>
          <p>
            <strong>Earned Certificates:</strong> Previously earned certificates remain publicly
            verifiable through their verification links (without your private login email) so
            employers and institutions can continue checking credentials you legitimately earned. If
            you also want your issued certificates permanently revoked and removed, email{' '}
            <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className="underline text-[#EF592A]">
              {LEGAL_CONTACT_EMAIL}
            </a>{' '}
            and we will complete removal within{' '}
            <strong>{LEGAL_TIMELINES.deletionEmailSla}</strong>.
          </p>
        </>
      ),
    },
  ];

  return (
    <LegalDocumentLayout
      title="Account & Data Deletion — AlgoMania"
      metaDescription="Public instructions to delete your AlgoMania account in-app or by email without logging in, and what data is deleted, anonymised, or retained."
      eyebrow="Privacy & Account Controls"
      heading="Account & Data Deletion"
      summaryPoints={[
        'Publicly accessible without signing in on both www.algomania.in and the AlgoMania Android app.',
        'Self-service deletion inside Account Settings requires recent sign-in confirmation before removing any data.',
        `Cannot sign in or uninstalled the app? Email ${LEGAL_CONTACT_EMAIL} from your registered email—handled within ${LEGAL_TIMELINES.deletionEmailSla}.`,
        'Earned certificates stay publicly verifiable after deletion unless you ask us via email to permanently remove them.',
      ]}
      sections={sections}
      relatedLinks={[
        { href: '/account', label: 'Open Account Settings' },
        { href: '/privacy', label: 'Privacy Policy' },
        { href: '/terms', label: 'Terms & Conditions' },
        { href: '/contact', label: 'Contact Us' },
      ]}
    />
  );
}
