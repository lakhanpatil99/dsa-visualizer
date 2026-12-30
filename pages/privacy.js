import React from 'react';
import Link from 'next/link';
import LegalDocumentLayout from '../src/components/legal/LegalDocumentLayout';
import {
  LEGAL_BUSINESS_NAME,
  LEGAL_CONTACT_EMAIL,
  LEGAL_GRIEVANCE_OFFICER,
  LEGAL_OWNER_NAME,
  LEGAL_TIMELINES,
  LEGAL_UDYAM_DETAILS,
  LEGAL_UDYAM_TEXT,
} from '../lib/legal/legalConfig';

export default function PrivacyPolicyPage() {
  const sections = [
    {
      id: 'who-we-are',
      title: 'Who We Are & Scope',
      preview: 'Operator details, Udyam (MSME) registration, and platforms covered.',
      body: (
        <>
          <p>
            This Privacy Policy explains how <strong>{LEGAL_BUSINESS_NAME}</strong>, owned and
            operated by sole proprietor <strong>{LEGAL_OWNER_NAME}</strong> (
            {LEGAL_UDYAM_TEXT}; Enterprise Type: {LEGAL_UDYAM_DETAILS.enterpriseType}; Major
            Activity: {LEGAL_UDYAM_DETAILS.majorActivity}; business commenced on{' '}
            {LEGAL_UDYAM_DETAILS.businessCommenced}; Udyam registered on{' '}
            {LEGAL_UDYAM_DETAILS.registeredOn}), handles personal data across our website (
            <code>www.algomania.in</code>) and the official AlgoMania Android app.
          </p>
          <p>
            This policy is prepared in alignment with India&apos;s Digital Personal Data Protection
            Act, 2023, applicable rules framed under it, and Google Play User Data requirements.
          </p>
        </>
      ),
    },
    {
      id: 'age-requirement',
      title: 'Age Requirement (18+ Only)',
      preview: 'AlgoMania accounts and payments are restricted to individuals aged 18 or older.',
      body: (
        <>
          <p>
            You must be <strong>18 years of age or older</strong> to create an account, submit an
            internship application, or complete a payment on AlgoMania. We do not knowingly allow
            individuals under 18 to register accounts or purchase paid offerings.
          </p>
          <p>
            If we become aware that personal data belonging to someone under 18 has been collected,
            we will verify the report manually and delete the account and associated personal data
            promptly upon confirmation.
          </p>
        </>
      ),
    },
    {
      id: 'data-collected',
      title: 'Personal Data We Collect by Category',
      preview: 'Account details, learning activity, applications, orders, and support messages.',
      body: (
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>Account &amp; Sign-In Details:</strong> Full name or display name, email
            address, email verification status, account identifier, sign-in method (email/password
            or Google sign-in), and profile picture link when using Google sign-in.
          </li>
          <li>
            <strong>Learning Progress &amp; Code Submissions:</strong> Completed algorithm topics,
            step counts, time spent, personal study notes, and coding challenge submissions
            (submitted code, selected programming language, test verdicts, and run time).
          </li>
          <li>
            <strong>Internship Applications (only if you apply):</strong> Full name, contact phone
            number, college or institution name, academic branch and year, preferred track and
            duration, preferred start date, learning objectives, prior experience, optional project
            title/summary and technologies used, and optional GitHub profile or repository link.
          </li>
          <li>
            <strong>Live Webinars &amp; Certificates:</strong> Student name, enrollment and
            attendance status, certificate identifier, track or tier, completion dates, and public
            verification details.
          </li>
          <li>
            <strong>Orders &amp; Payments:</strong> Order numbers, Razorpay payment and refund
            reference identifiers, amount in Indian Rupees (INR), payment status, and download
            counts for unlocked files. We <strong>never</strong> collect or store card numbers,
            CVVs, netbanking passwords, or UPI PINs—all sensitive payment credentials are entered
            directly inside Razorpay Checkout on our website.
          </li>
          <li>
            <strong>Emails &amp; Support Correspondence:</strong> Messages you send to{' '}
            <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className="underline text-[#EF592A]">
              {LEGAL_CONTACT_EMAIL}
            </a>{' '}
            and delivery status logs for welcome emails when enabled.
          </li>
        </ul>
      ),
    },
    {
      id: 'purpose-and-legal-basis',
      title: 'Why We Process Data & Legal Basis',
      preview: 'Service delivery, consent, security, and statutory compliance.',
      body: (
        <>
          <p>
            We process your personal data based on your affirmative consent and for permitted
            legitimate uses or legal obligations under Indian data protection law, strictly to:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Create, authenticate, and protect your verified AlgoMania account.</li>
            <li>Save learning milestones, notes, and coding challenge results.</li>
            <li>Process website orders, verify payments, deliver unlocked digital products, and handle refunds.</li>
            <li>Review internship applications, conduct mentored sprints, verify webinar attendance, and issue verifiable certificates.</li>
            <li>Respond to questions submitted to AlgoMania Assistant and support emails.</li>
            <li>Prevent automated abuse, payment tampering, or duplicate charge exploitation.</li>
            <li>Comply with Indian tax, accounting, and lawful regulatory obligations.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'device-permissions',
      title: 'Device Permissions (Camera & Microphone)',
      preview: 'Requested only on tap for live QR scanning or voice input.',
      body: (
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>Camera (Certificate Verification Page Only):</strong> Requested only after you
            tap <strong>&ldquo;Scan certificate QR&rdquo;</strong> to read an AlgoMania verification
            code live. Camera frames are decoded directly on your device—no video or images are
            uploaded to or saved on our servers. You can always type a Credential ID manually without
            granting camera access.
          </li>
          <li>
            <strong>Microphone (AlgoMania Assistant Only):</strong> Requested only after you tap the
            microphone button to dictate a question through your browser or operating system speech
            service. AlgoMania does not record or save audio clips on its servers; converted text
            appears in the message box before you choose to send it.
          </li>
        </ul>
      ),
    },
    {
      id: 'ai-and-voice',
      title: 'AI Learning Assistant & Voice Features',
      preview: 'Local FAQs, external AI routing, and accuracy disclaimer.',
      body: (
        <>
          <p>
            Common questions about AlgoMania are answered directly from built-in website guidance
            without contacting an external AI provider.
          </p>
          <p>
            When you send a general computer-science or lab question to our AI assistant, our
            server forwards only your question text, a short window of recent conversation messages,
            and your current learning topic path to our AI provider (Groq) to generate a reply.
          </p>
          <p>
            Please do not type passwords, phone numbers, payment details, or sensitive personal
            information into the chat box. AI responses are generated automatically and may be
            incorrect.
          </p>
        </>
      ),
    },
    {
      id: 'payments',
      title: 'Payments & Website vs. Android App',
      preview: 'Razorpay checkout on web; consumption-only mode inside the Android app.',
      body: (
        <>
          <p>
            On our website (<code>www.algomania.in</code>), INR payments for digital playbooks,
            trackers, live webinars, mentored internship registrations, and optional Internship
            Offer Letters are processed securely by <strong>Razorpay</strong>.
          </p>
          <p>
            Inside the official AlgoMania Android app, all Razorpay checkouts and new purchases are
            disabled. Signed-in users can view items, certificates, and Internship Offer Letters
            already unlocked on their account.
          </p>
        </>
      ),
    },
    {
      id: 'public-certificates',
      title: 'Public Certificate Verification Records',
      preview: 'Information visible to anyone checking an issued Credential ID.',
      body: (
        <p>
          Every earned internship, coding milestone, or webinar certificate—as well as any issued
          Internship Offer Letter—carries a unique ID and verification link. Any visitor or
          employer opening that verification link or scanning the QR code can see whether the record
          is valid or revoked, along with the recipient&apos;s name, credential or offer role/title,
          track or duration, and issue date. Candidate phone numbers, email addresses, college
          details (for offer letters), and payment records are never displayed on public
          verification pages.
        </p>
      ),
    },
    {
      id: 'sharing',
      title: 'Who We Share Personal Data With',
      preview: 'Infrastructure, authentication, payment, email, AI, and ad partners—never sold.',
      body: (
        <>
          <p>
            AlgoMania does <strong>not</strong> sell your personal data. We share only the minimum
            necessary data with trusted service providers who help operate the platform:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Google LLC:</strong> Account sign-in authentication services, and website
              display advertising on eligible web pages.
            </li>
            <li>
              <strong>Cloud Hosting &amp; Database Providers:</strong> Infrastructure services (Vercel
              and our cloud database provider) that host website pages, server functions, and stored
              records.
            </li>
            <li>
              <strong>Razorpay Software Pvt. Ltd.:</strong> Website payment processing, verification,
              and refunds.
            </li>
            <li>
              <strong>Groq Inc.:</strong> Generating responses for non-FAQ technical assistant
              queries you submit.
            </li>
            <li>
              <strong>Brevo:</strong> Sending transactional onboarding welcome emails when enabled.
            </li>
            <li>
              <strong>Legal or Government Authorities:</strong> When required under Indian law,
              lawful court order, or valid regulatory request.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: 'cross-border',
      title: 'Processing & Storage Outside India',
      preview: 'Cloud infrastructure providers may store or process data internationally.',
      body: (
        <p>
          Our authentication, cloud hosting, cloud database, transactional email, and AI response
          providers operate infrastructure globally and may store or process data outside India
          (including in the United States or Europe), in compliance with Indian data protection law.
        </p>
      ),
    },
    {
      id: 'security',
      title: 'Security Safeguards',
      preview: 'Encryption, signed tokens, server payment checks, and realistic limitations.',
      body: (
        <p>
          We use encrypted HTTPS connections, verified authentication tokens, server-side Razorpay
          signature verification, rate limiting, and access controls to help protect personal data.
          While we maintain reasonable security practices, no online system or electronic storage
          method is completely risk-free.
        </p>
      ),
    },
    {
      id: 'retention',
      title: 'Data Retention',
      body: (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[15px] leading-[1.6]">
            <thead>
              <tr className="border-b border-[#DED9CE] dark:border-[#383630]">
                <th className="py-2.5 pr-4 font-semibold text-[#0B3018] dark:text-[#FFFDF8]">
                  Record Category
                </th>
                <th className="py-2.5 font-semibold text-[#0B3018] dark:text-[#FFFDF8]">
                  Retention Period &amp; Purpose
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DED9CE]/70 dark:divide-[#383630]/70">
              <tr>
                <td className="py-3 pr-4 align-top font-medium">
                  Account &amp; Learning Progress
                </td>
                <td className="py-3 align-top">
                  Retained while your account stays active until you delete your account or submit
                  an erasure request.
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 align-top font-medium">
                  Payment, Order &amp; Invoice Records
                </td>
                <td className="py-3 align-top">
                  Transaction references, order amounts, dates, and refund records are retained for{' '}
                  <strong>{LEGAL_TIMELINES.taxRetention}</strong> as required by tax and accounting
                  laws and to defend payment disputes or chargebacks.
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 align-top font-medium">
                  Issued Certificates &amp; Internship Offer Letters
                </td>
                <td className="py-3 align-top">
                  Retained in the verification registry so earned certificates and issued Internship
                  Offer Letters remain verifiable unless revoked or removed upon verified email
                  request. Related order and payment references are retained as required by tax and
                  accounting laws.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      ),
    },
    {
      id: 'your-rights',
      title: 'Your Rights Under Indian Law',
      preview: 'Access summary, correction, consent withdrawal, erasure, nomination, and grievance.',
      body: (
        <p>
          Under India&apos;s Digital Personal Data Protection Act, 2023, you have the right to: (a)
          request information about personal data we process and categories of recipients; (b)
          correct inaccurate or incomplete personal details (you can update your display name anytime
          in{' '}
          <Link href="/account" className="underline text-[#EF592A]">
            Account Settings
          </Link>
          ); (c) withdraw consent and ask for erasure of personal data (withdrawing essential
          consent ends access to account-based features); (d) nominate another individual to
          exercise your rights in case of death or incapacity; and (e) submit complaints to our
          Grievance Officer or the Data Protection Board of India.
        </p>
      ),
    },
    {
      id: 'account-deletion',
      title: 'Account & Data Deletion',
      preview: 'Immediate self-service steps and 7-business-day email deletion process.',
      body: (
        <p>
          You can delete your account anytime inside Account Settings or request manual deletion
          without signing in by following the steps on our public{' '}
          <Link href="/account-deletion" className="underline text-[#EF592A]">
            Account &amp; Data Deletion
          </Link>{' '}
          page. Email deletion requests are handled within{' '}
          <strong>{LEGAL_TIMELINES.deletionEmailSla}</strong> after verifying account ownership.
        </p>
      ),
    },
    {
      id: 'cookies-and-ads',
      title: 'Cookies, Browser Storage & Website Advertising',
      preview: 'How browser storage and web-only Google AdSense operate.',
      body: (
        <>
          <p>
            AlgoMania does not set custom server login cookies; active sessions and interface
            preferences (theme, audio volume, unsynced workspace drafts, and banner dismissals) use
            your browser&apos;s built-in storage.
          </p>
          <p>
            On our website only—never inside our Android app or on the System Design Lab—Google
            AdSense may place advertising cookies or use device identifiers to show ads. You can
            adjust cookie preferences in your browser or Google Ad Settings. AlgoMania does not run
            third-party behavioral analytics trackers.
          </p>
        </>
      ),
    },
    {
      id: 'breach-notification',
      title: 'Personal Data Breach Notification',
      preview: 'Prompt notice to affected users and 72-hour detailed report to the Board.',
      body: (
        <p>
          If a personal data breach occurs that may impact you, we will inform affected users and
          the Data Protection Board of India without delay, and submit a detailed report to the
          Board within <strong>{LEGAL_TIMELINES.breachBoardReport}</strong> of becoming aware of
          the incident, explaining what happened and steps you can take to protect yourself.
        </p>
      ),
    },
    {
      id: 'grievance-officer',
      title: 'Grievance Officer & Escalation',
      body: (
        <>
          <p>
            For any privacy inquiry, data access/erasure request, or grievance, contact our Grievance
            Officer:
          </p>
          <address className="not-italic space-y-1 text-[16px] leading-[1.75]">
            <div>
              <strong>Name:</strong> {LEGAL_GRIEVANCE_OFFICER.name}
            </div>
            <div>
              <strong>Business:</strong> {LEGAL_BUSINESS_NAME} ({LEGAL_UDYAM_TEXT})
            </div>
            <div>
              <strong>Email:</strong>{' '}
              <a
                href={`mailto:${LEGAL_GRIEVANCE_OFFICER.email}`}
                className="underline text-[#EF592A]"
              >
                {LEGAL_GRIEVANCE_OFFICER.email}
              </a>
            </div>
            <div>
              <strong>Address:</strong> {LEGAL_GRIEVANCE_OFFICER.address}
            </div>
            <div>
              <strong>Response Timelines:</strong> Acknowledged within{' '}
              <strong>{LEGAL_GRIEVANCE_OFFICER.acknowledgementSla}</strong> and resolved within{' '}
              <strong>{LEGAL_GRIEVANCE_OFFICER.resolutionSla}</strong>.
            </div>
          </address>
          <p>
            If your concern is not resolved satisfactorily within {LEGAL_GRIEVANCE_OFFICER.resolutionSla}
            , you may escalate your complaint to the Data Protection Board of India.
          </p>
        </>
      ),
    },
    {
      id: 'changes',
      title: 'Updates to This Privacy Policy',
      preview: 'How we communicate policy updates and revised effective dates.',
      body: (
        <p>
          We may update this Privacy Policy from time to time to reflect platform or legal changes.
          Updates will be posted on this page with the revised Effective Date, and material changes
          will be highlighted to registered users where required by law.
        </p>
      ),
    },
  ];

  return (
    <LegalDocumentLayout
      title="Privacy Policy — AlgoMania"
      metaDescription="AlgoMania Privacy Policy detailing personal data collection, device permissions, 18+ eligibility, retention, account deletion, and DPDP Act compliance."
      heading="Privacy Policy"
      sections={sections}
    />
  );
}
