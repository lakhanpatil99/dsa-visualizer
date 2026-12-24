import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  LEGAL_AGE_CONSENT_LABEL,
  LEGAL_BUSINESS_NAME,
  LEGAL_CONTACT_EMAIL,
  LEGAL_COPYRIGHT,
  LEGAL_EFFECTIVE_DATE,
  LEGAL_GRIEVANCE_OFFICER,
  LEGAL_JURISDICTION,
  LEGAL_OWNER_NAME,
  LEGAL_TIMELINES,
  LEGAL_UDYAM_DETAILS,
  LEGAL_UDYAM_TEXT,
} from '../lib/legal/legalConfig.js';
import { isPublicPageRoute } from '../lib/auth/routeAccess.js';
import { executeAccountDeletion } from '../lib/auth/accountDeletionService.js';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function createFakeModels() {
  const ops = [];
  const makeModel = (name) => ({
    deleteMany: async (query) => {
      ops.push({ model: name, op: 'deleteMany', query });
      return { deletedCount: 1 };
    },
    updateMany: async (query, update) => {
      ops.push({ model: name, op: 'updateMany', query, update });
      return { modifiedCount: 1 };
    },
    deleteOne: async (query) => {
      ops.push({ model: name, op: 'deleteOne', query });
      return { deletedCount: 1 };
    },
  });

  return {
    ops,
    models: {
      User: makeModel('User'),
      Progress: makeModel('Progress'),
      InternshipApplication: makeModel('InternshipApplication'),
      CompetitionSubmission: makeModel('CompetitionSubmission'),
      CompetitionAchievement: makeModel('CompetitionAchievement'),
      OnboardingEvent: makeModel('OnboardingEvent'),
      ProductPurchase: makeModel('ProductPurchase'),
      WebinarPurchase: makeModel('WebinarPurchase'),
      PaymentOrder: makeModel('PaymentOrder'),
      PaymentRecord: makeModel('PaymentRecord'),
      Certificate: makeModel('Certificate'),
    },
  };
}

describe('Legal Configuration & Policy Accuracy', () => {
  it('stores exact verified owner, Grievance Officer, Udyam, timeline, and copyright constants', () => {
    assert.equal(LEGAL_BUSINESS_NAME, 'AlgoMania');
    assert.equal(LEGAL_OWNER_NAME, 'Lakhansing Patil');
    assert.equal(LEGAL_CONTACT_EMAIL, 'teamalgomania@gmail.com');
    assert.equal(LEGAL_GRIEVANCE_OFFICER.name, 'Lakhansing Patil');
    assert.equal(LEGAL_GRIEVANCE_OFFICER.email, 'teamalgomania@gmail.com');
    assert.match(LEGAL_GRIEVANCE_OFFICER.address, /Nashik, Maharashtra 422010/);
    assert.equal(LEGAL_GRIEVANCE_OFFICER.acknowledgementSla, '48 hours');
    assert.equal(LEGAL_GRIEVANCE_OFFICER.resolutionSla, '30 days');
    assert.equal(LEGAL_UDYAM_TEXT, 'Udyam (MSME) registered: UDYAM-MH-23-0455092');
    assert.equal(LEGAL_UDYAM_DETAILS.businessCommenced, '1 February 2025');
    assert.equal(LEGAL_UDYAM_DETAILS.registeredOn, '7 December 2026');
    assert.equal(LEGAL_JURISDICTION, 'Nashik, Maharashtra');
    assert.equal(LEGAL_TIMELINES.refundReview, '2 business days');
    assert.equal(LEGAL_TIMELINES.refundSettlement, '5–7 business days');
    assert.equal(LEGAL_TIMELINES.deletionEmailSla, '7 business days');
    assert.equal(LEGAL_TIMELINES.taxRetention, '8 years');
    assert.equal(LEGAL_TIMELINES.breachBoardReport, '72 hours');
    assert.equal(LEGAL_COPYRIGHT, '© 2025–2026 AlgoMania. All rights reserved.');
    assert.equal(LEGAL_AGE_CONSENT_LABEL, 'I am 18 or older and agree to the Terms and Privacy Policy');
    assert.equal(typeof LEGAL_EFFECTIVE_DATE, 'string');
    assert.ok(LEGAL_EFFECTIVE_DATE.length > 0);
  });

  it('keeps legal pages public without login and enforces plain-language and exclusion rules', () => {
    for (const route of ['/terms', '/privacy', '/refund-policy', '/account-deletion', '/contact']) {
      assert.equal(isPublicPageRoute(route), true, `${route} must stay public without login`);
    }

    const policyFiles = [
      'pages/privacy.js',
      'pages/terms.js',
      'pages/refund-policy.js',
      'pages/account-deletion.js',
      'pages/contact.js',
      'lib/legal/legalConfig.js',
    ];

    for (const file of policyFiles) {
      const content = read(file);
      assert.doesNotMatch(content, /_teamalgomania@gmail\.com/);
      assert.doesNotMatch(content, /\bGST\b/);
      assert.doesNotMatch(content, /\bDPIIT\b/i);
      assert.doesNotMatch(content, /\bAICTE\b/i);
      assert.doesNotMatch(content, /government approved/i);
      assert.doesNotMatch(content, /no ai training/i);
      assert.doesNotMatch(content, /9325490236|lakhannpatil2211@gmail\.com/i);
      assert.doesNotMatch(content, /ProductPurchase|WebinarPurchase|InternshipApplication|CompetitionSubmission|OnboardingEvent|localStorage|sessionStorage|openai\/gpt-oss|MongoDB|Firebase UID/i);
    }

    const layoutSrc = read('src/components/legal/LegalDocumentLayout.js');
    assert.match(layoutSrc, /max-w-\[720px\]/);
    assert.match(layoutSrc, /text-left/);
    assert.match(layoutSrc, /Last updated:/);
    assert.doesNotMatch(layoutSrc, /<details|View more|Table of Contents|relatedLinks/);
  });

  it('removes DPIIT/AICTE logos and wording from global footer, contact page, and certificate modules while preserving HomeFooter logos above Udyam text', () => {
    const targets = [
      'src/components/Footer.js',
      'pages/contact.js',
      'lib/certificates/certificateLayout.js',
      'lib/certificates/PdfCertificateGenerator.js',
      'src/components/certificates/CertificatePreviewModal.js',
      'src/components/webinars/WebinarCertificateShowcase.js',
      'scripts/generate_html_previews.mjs',
    ];

    for (const file of targets) {
      const src = read(file);
      assert.doesNotMatch(src, /All_India_Council|dpiit_logo|msme\.png|\bAICTE\b|\bDPIIT\b/i, `${file} must not reference AICTE, DPIIT, or MSME images`);
    }

    const homeFooterSrc = read('src/components/home/HomeFooter.js');
    const msmePos = homeFooterSrc.indexOf('src="/msme.png"');
    const aictePos = homeFooterSrc.indexOf('src="/All_India_Council_for_Technical_Education_logo.png"');
    const dpiitPos = homeFooterSrc.indexOf('src="/dpiit_logo-aWFNcRfa.png"');
    const udyamPos = homeFooterSrc.indexOf('{LEGAL_UDYAM_TEXT}');
    assert.ok(msmePos !== -1 && aictePos > msmePos && dpiitPos > aictePos && udyamPos > dpiitPos, 'HomeFooter must show MSME, AICTE, DPIIT logos in order above LEGAL_UDYAM_TEXT');
    assert.doesNotMatch(homeFooterSrc, /\b(approved|certified|recognised|recognized)\b/i);

    for (const linkHolder of ['src/components/Footer.js', 'src/components/home/HomeFooter.js', 'pages/account.js', 'pages/contact.js']) {
      assert.match(read(linkHolder), /\/account-deletion/, `${linkHolder} must link to /account-deletion`);
    }
  });
});

describe('Account Deletion Fix — Recent Login Gate, Anonymisation & Safe Retries', () => {
  it('blocks deletion with 403 REAUTH_REQUIRED and performs zero DB/Firebase writes when login is older than 5 minutes', async () => {
    const { ops, models } = createFakeModels();
    let adminDeleteCalls = 0;
    const fakeAdmin = {
      auth: () => ({
        deleteUser: async () => {
          adminDeleteCalls += 1;
        },
      }),
    };

    const now = 1_800_000_000;
    const staleResult = await executeAccountDeletion({
      user: { firebaseUid: 'test-uid-stale', authTime: now - 301 },
      dbUser: { _id: 'db-1' },
      nowSeconds: now,
      models,
      adminSdk: fakeAdmin,
    });

    assert.equal(staleResult.statusCode, 403);
    assert.equal(staleResult.body.code, 'REAUTH_REQUIRED');
    assert.equal(ops.length, 0, 'Must perform zero database operations when recent login check fails');
    assert.equal(adminDeleteCalls, 0, 'Must not call Firebase Admin deleteUser on stale login');

    const missingAuthTime = await executeAccountDeletion({
      user: { firebaseUid: 'test-uid-none', authTime: null },
      dbUser: { _id: 'db-2' },
      nowSeconds: now,
      models,
      adminSdk: fakeAdmin,
    });
    assert.equal(missingAuthTime.statusCode, 403);
    assert.equal(missingAuthTime.body.code, 'REAUTH_REQUIRED');
    assert.equal(ops.length, 0);
  });

  it('executes full cleanup, anonymises paid records, keeps certificates verifiable, and deletes User last on fresh login', async () => {
    const { ops, models } = createFakeModels();
    let deletedFirebaseUid = null;
    const fakeAdmin = {
      auth: () => ({
        deleteUser: async (uid) => {
          deletedFirebaseUid = uid;
        },
      }),
    };

    const now = 1_800_000_000;
    const res = await executeAccountDeletion({
      user: { firebaseUid: 'test-uid-fresh', authTime: now - 60 },
      dbUser: { _id: 'db-fresh' },
      nowSeconds: now,
      models,
      adminSdk: fakeAdmin,
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.firebaseDeleted, true);
    assert.equal(deletedFirebaseUid, 'test-uid-fresh');

    const opModelsOrder = ops.map((o) => `${o.model}.${o.op}`);
    assert.equal(opModelsOrder[opModelsOrder.length - 1], 'User.deleteOne', 'User record must be deleted LAST among MongoDB ops');

    const paidInternshipAnon = ops.find((o) => o.model === 'InternshipApplication' && o.op === 'updateMany');
    assert.ok(paidInternshipAnon);
    assert.equal(paidInternshipAnon.update.$set.contactNumber, '[deleted]');
    assert.equal(paidInternshipAnon.update.$set.githubUrl, '');

    const unpaidInternshipDelete = ops.find((o) => o.model === 'InternshipApplication' && o.op === 'deleteMany');
    assert.ok(unpaidInternshipDelete);
    assert.deepEqual(unpaidInternshipDelete.query.paymentStatus, { $ne: 'PAID_VERIFIED' });

    const certUpdate = ops.find((o) => o.model === 'Certificate' && o.op === 'updateMany');
    assert.ok(certUpdate, 'Certificates must be unlinked from login while staying verifiable');
    assert.equal(certUpdate.update.$set.status, undefined, 'Must not revoke earned certificates during normal deletion');

    const productRevoke = ops.find((o) => o.model === 'ProductPurchase' && o.op === 'updateMany');
    assert.equal(productRevoke.update.$set.entitlementStatus, 'REVOKED');
  });

  it('handles partial Firebase failure safely and lets subsequent retry succeed idempotently', async () => {
    const { models } = createFakeModels();
    let attempt = 0;
    const flakyAdmin = {
      auth: () => ({
        deleteUser: async () => {
          attempt += 1;
          if (attempt === 1) {
            const err = new Error('Transient Firebase timeout');
            err.code = 'auth/internal-error';
            throw err;
          }
        },
      }),
    };

    const now = 1_800_000_000;
    const firstTry = await executeAccountDeletion({
      user: { firebaseUid: 'test-uid-retry', authTime: now - 30 },
      dbUser: { _id: 'db-retry' },
      nowSeconds: now,
      models,
      adminSdk: flakyAdmin,
    });

    assert.equal(firstTry.statusCode, 502);
    assert.equal(firstTry.body.code, 'PARTIAL_DELETION_RETRY');

    // Second retry runs with dbUser already removed on attempt 1
    const secondTry = await executeAccountDeletion({
      user: { firebaseUid: 'test-uid-retry', authTime: now - 25 },
      dbUser: null,
      nowSeconds: now,
      models,
      adminSdk: flakyAdmin,
    });

    assert.equal(secondTry.statusCode, 200);
    assert.equal(secondTry.body.success, true);
    assert.equal(secondTry.body.firebaseDeleted, true);
  });

  it('states certificate permanence clearly before user confirms deletion in Account Settings', () => {
    const accountSrc = read('pages/account.js');
    assert.match(accountSrc, /Earned certificates (stay|remain) publicly verifiable/);
    assert.match(accountSrc, /reauthenticateWithPassword/);
    assert.match(accountSrc, /reauthenticateWithGoogle/);
  });
});

describe('18+ Terms & Privacy Checkbox & First-Time Google Gate', () => {
  it('wires unticked 18+ checkbox blocking email sign-up, Google registration, first-time Google login, internship application, and checkouts', () => {
    const checkboxSrc = read('src/components/legal/LegalAgeConsentCheckbox.js');
    assert.match(checkboxSrc, /I am 18 or older and agree to the/);
    assert.match(checkboxSrc, /href="\/terms"/);
    assert.match(checkboxSrc, /href="\/privacy"/);

    const registerSrc = read('pages/register.js');
    assert.match(registerSrc, /useState\(false\)/);
    assert.match(registerSrc, /LegalAgeConsentCheckbox/);
    assert.match(registerSrc, /if \(!legalAccepted\)/);
    assert.match(registerSrc, /Please tick the box to continue/);
    assert.doesNotMatch(registerSrc, /We enforce verified email authentication/);
    assert.doesNotMatch(registerSrc, /disabled=\{isSubmitting \|\| !legalAccepted\}/);

    const loginSrc = read('pages/login.js');
    assert.match(loginSrc, /LEGAL_CONSENT_REQUIRED/);
    assert.match(loginSrc, /LegalAgeConsentCheckbox/);

    const syncSrc = read('pages/api/auth/sync-user.js');
    assert.match(syncSrc, /provider === 'google\.com' && !legalAccepted/);
    assert.match(syncSrc, /status\(428\)/);

    const applySrc = read('pages/internships/apply.js');
    assert.match(applySrc, /1st Year \(Freshman\)/, 'Must keep existing academic year options');
    assert.match(applySrc, /Graduate/, 'Must keep existing academic year options');
    assert.match(applySrc, /LegalAgeConsentCheckbox/);
    assert.match(applySrc, /if \(!applicationLegalAccepted\)/);
    assert.match(applySrc, /if \(!checkoutLegalAccepted\)/);

    for (const checkoutFile of [
      'pages/system-design-notes.js',
      'src/components/payments/UnlockButton.js',
      'src/components/webinars/WebinarCheckoutButton.js',
    ]) {
      const src = read(checkoutFile);
      assert.match(src, /LegalAgeConsentCheckbox/, `${checkoutFile} must include 18+ consent checkbox`);
      assert.match(src, /if \(!legalAccepted\)/, `${checkoutFile} must block checkout until ticked`);
    }
  });
});
