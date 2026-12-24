import React from 'react';
import Link from 'next/link';
import LegalDocumentLayout from '../src/components/legal/LegalDocumentLayout';
import {
  LEGAL_BUSINESS_NAME,
  LEGAL_CONTACT_EMAIL,
  LEGAL_GRIEVANCE_OFFICER,
  LEGAL_JURISDICTION,
  LEGAL_OWNER_NAME,
  LEGAL_UDYAM_DETAILS,
  LEGAL_UDYAM_TEXT,
} from '../lib/legal/legalConfig';

export default function TermsPage() {
  const sections = [
    {
      id: 'eligibility',
      title: 'Acceptance & Eligibility (18+ Only)',
      preview: 'Minimum age of 18 and legal agreement to use AlgoMania.',
      body: (
        <>
          <p>
            These Terms &amp; Conditions govern your use of <code>www.algomania.in</code> and the
            official AlgoMania Android app, operated by <strong>{LEGAL_OWNER_NAME}</strong> trading
            as <strong>{LEGAL_BUSINESS_NAME}</strong> ({LEGAL_UDYAM_TEXT}; Micro enterprise,
            Services; business commenced {LEGAL_UDYAM_DETAILS.businessCommenced}; Udyam registered{' '}
            {LEGAL_UDYAM_DETAILS.registeredOn}).
          </p>
          <p>
            By creating an account, applying for an internship, enrolling in a webinar, or
            purchasing a digital product, you confirm that you are{' '}
            <strong>at least 18 years of age</strong> and legally capable of entering a binding
            contract under Indian law.
          </p>
        </>
      ),
    },
    {
      id: 'accounts',
      title: 'Accounts & Verification',
      preview: 'Verified email requirement and accurate account details.',
      body: (
        <p>
          Most interactive learning labs, dashboards, competitions, and paid features require an
          active, email-verified AlgoMania account (except public landing, sign-in/sign-up, help,
          legal, and certificate verification pages). You are responsible for safeguarding your login
          credentials and ensuring details submitted for internships, webinars, and certificates are
          truthful.
        </p>
      ),
    },
    {
      id: 'products',
      title: 'Platform Products & Access Rules',
      preview: 'Free labs, System Design Notes (₹15), Cold Email Tracker (₹30), Internships (₹99), Competitions & Webinars.',
      body: (
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>Interactive Visualizers &amp; Labs (Free):</strong> Client-side visualizers and
            architecture/messaging simulations for educational study; no external production
            infrastructure is provisioned.
          </li>
          <li>
            <strong>System Design Notes Playbook (₹15):</strong> Pages 1–3 are available as a free
            preview; unlocking grants online inline reading access in your account while your
            account remains active (direct file download is disabled).
          </li>
          <li>
            <strong>1600+ Cold Email Outreach Tracker (₹30):</strong> Spreadsheet tracker (Excel
            format) unlocked for download from My Downloads for personal use while your account
            remains active.
          </li>
          <li>
            <strong>Mentored Internships (₹99 registration fee):</strong> Remote mentored
            engineering tracks (1, 2, or 3 months in Java, Python, or C++). Completion requires
            application review, milestone delivery, and mentor verification before certificate
            issuance.
          </li>
          <li>
            <strong>Competitions Arena:</strong> Coding practice challenges granting Bronze (20
            solved), Silver (100 solved), and Gold (200 solved) achievement certificates.
          </li>
          <li>
            <strong>Automation Academy Live Webinars (published INR pricing):</strong> Scheduled live
            online sessions delivered via Google Meet or Zoom; verified attendance is required to
            claim an eligible participation certificate.
          </li>
        </ul>
      ),
    },
    {
      id: 'licence',
      title: 'Single-User Licence',
      preview: 'Personal educational usage only—no sharing, resale, or public redistribution.',
      body: (
        <p>
          All paid playbooks, spreadsheet trackers, webinar materials, and unlocked account resources
          are licensed strictly to one individual for personal education and career preparation.
          Sharing login credentials, reselling, scraping, bulk redistribution, or publicly uploading
          paid materials is strictly prohibited.
        </p>
      ),
    },
    {
      id: 'certificates',
      title: 'Certificates & Public Verification',
      preview: 'Issuance criteria, public lookup, and grounds for revocation.',
      body: (
        <p>
          Certificates are issued only after verifying completion criteria and payment status where
          applicable. Each credential carries a unique ID verifiable publicly on{' '}
          <Link href="/certificates/verify" className="underline text-[#EF592A]">
            Verify a Certificate
          </Link>
          . AlgoMania may revoke any certificate issued in error, obtained through plagiarism or
          fraudulent details, or affected by a payment refund or chargeback.
        </p>
      ),
    },
    {
      id: 'acceptable-use',
      title: 'Acceptable Use & Platform Integrity',
      preview: 'Prohibited misuse, scraping, tampering, or fraudulent chargebacks.',
      body: (
        <p>
          You agree not to attempt to bypass sign-in checks, rate limits, payment verification, or
          view-only playbook protections; flood our assistant or coding judge with automated spam;
          falsify internship project or attendance submissions; or reverse-engineer paid resources for
          redistribution.
        </p>
      ),
    },
    {
      id: 'ai-disclaimer',
      title: 'AI Assistant Disclaimer',
      preview: 'Automated AI answers may contain errors and must be verified independently.',
      body: (
        <p>
          AlgoMania Assistant answers general computer-science questions using automated AI models.
          AI responses may contain mistakes, outdated details, or buggy code snippets and are
          provided purely as a study aid. Always verify answers independently before using them in
          interviews, exams, or software systems.
        </p>
      ),
    },
    {
      id: 'no-job-guarantee',
      title: 'No Job, Stipend, or Placement Guarantee',
      preview: 'Skill-building platform only—no guaranteed employment or interview outcomes.',
      body: (
        <p>
          AlgoMania is an independent skill-building and engineering education platform (
          {LEGAL_UDYAM_TEXT}). Completing visualizers, digital playbooks, cold-email trackers,
          coding challenges, live webinars, or mentored internships proves completed educational work
          only and <strong>does not guarantee</strong> jobs, interviews, stipends, or placements.
        </p>
      ),
    },
    {
      id: 'payments',
      title: 'Payments & Pricing Rules',
      preview: 'Website INR checkout via Razorpay; Android app consumption-only access.',
      body: (
        <p>
          On <code>www.algomania.in</code>, prices are charged in Indian Rupees (INR) through
          Razorpay and verified authoritatively on our server. Attempts to manipulate order amounts
          or payment confirmations will fail verification. Inside the official Android app, new
          purchases are disabled and signed-in users access items already unlocked on their account.
        </p>
      ),
    },
    {
      id: 'copyright',
      title: 'Copyright © 2025–2026 AlgoMania & Infringement Complaints',
      preview: 'Intellectual property ownership and how to submit a takedown notice.',
      body: (
        <>
          <p>
            All original platform software, visualizers, artwork, branding, playbooks, trackers,
            and educational content are protected by copyright:{' '}
            <strong>© 2025–2026 AlgoMania ({LEGAL_OWNER_NAME})</strong>. All rights reserved.
          </p>
          <p>
            If you believe material hosted on AlgoMania infringes your copyright or intellectual
            property rights, send a written notice to{' '}
            <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className="underline text-[#EF592A]">
              {LEGAL_CONTACT_EMAIL}
            </a>{' '}
            or {LEGAL_GRIEVANCE_OFFICER.address} containing: your full name and contact details,
            the exact page URL and description of the disputed work, proof of ownership or
            authorization, and a good-faith statement requesting review or removal.
          </p>
        </>
      ),
    },
    {
      id: 'suspension',
      title: 'Suspension & Account Termination',
      preview: 'Account closure or entitlement revocation for breach or payment abuse.',
      body: (
        <p>
          We may suspend or terminate accounts, revoke access to paid resources, or mark earned
          certificates as revoked if you violate these Terms, submit fraudulent data, misuse payment
          systems, or initiate unjustified payment chargebacks.
        </p>
      ),
    },
    {
      id: 'liability',
      title: 'Limitation of Liability & Service Availability',
      preview: 'Platform provided as-is; liability capped to fee paid.',
      body: (
        <p>
          AlgoMania is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis
          without uninterrupted uptime guarantees. To the fullest extent permitted by Indian law,{' '}
          {LEGAL_OWNER_NAME} / {LEGAL_BUSINESS_NAME}&apos;s total aggregate liability arising out of
          any paid product or service shall not exceed the fee you actually paid to AlgoMania for
          that specific item.
        </p>
      ),
    },
    {
      id: 'governing-law',
      title: 'Governing Law & Disputes',
      preview: 'Laws of India; Nashik, Maharashtra courts without limiting consumer rights.',
      body: (
        <p>
          These Terms are governed by the laws of India. Subject to your non-waivable statutory
          rights under the Consumer Protection Act, 2019 (including filing complaints before
          competent consumer commissions), courts in <strong>{LEGAL_JURISDICTION}</strong> shall
          have exclusive jurisdiction over disputes.
        </p>
      ),
    },
    {
      id: 'contact',
      title: 'Contact & Grievance Details',
      preview: 'Official business, email, and postal contact information.',
      body: (
        <p>
          <strong>{LEGAL_BUSINESS_NAME}</strong> (Proprietor: {LEGAL_OWNER_NAME}) &bull;{' '}
          {LEGAL_UDYAM_TEXT}
          <br />
          <strong>Address:</strong> {LEGAL_GRIEVANCE_OFFICER.address}
          <br />
          <strong>Email:</strong>{' '}
          <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className="underline text-[#EF592A]">
            {LEGAL_CONTACT_EMAIL}
          </a>
        </p>
      ),
    },
  ];

  return (
    <LegalDocumentLayout
      title="Terms & Conditions — AlgoMania"
      metaDescription="AlgoMania Terms & Conditions covering 18+ eligibility, digital licences, internships, webinars, certificates, AI disclaimer, and Indian law."
      eyebrow="Platform Terms"
      heading="Terms & Conditions"
      summaryPoints={[
        `Operated by ${LEGAL_OWNER_NAME} trading as ${LEGAL_BUSINESS_NAME} (${LEGAL_UDYAM_TEXT}), ${LEGAL_JURISDICTION}.`,
        'You must be 18 or older to create an account or pay for any product or program.',
        'All paid playbooks and trackers are licensed for single-user personal study only—resale or sharing is prohibited.',
        'AI assistant answers can contain mistakes; completing tracks or certificates does not guarantee jobs or placements.',
        `Copyright © 2025–2026 AlgoMania. Disputes governed by Indian law (courts in ${LEGAL_JURISDICTION}, without limiting mandatory consumer rights).`,
      ]}
      sections={sections}
      relatedLinks={[
        { href: '/privacy', label: 'Privacy Policy' },
        { href: '/refund-policy', label: 'Refund & Cancellation Policy' },
        { href: '/account-deletion', label: 'Account & Data Deletion' },
        { href: '/contact', label: 'Contact Us' },
      ]}
    />
  );
}
