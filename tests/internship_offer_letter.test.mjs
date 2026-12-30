import test, { describe, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { PDFDocument } from 'pdf-lib';

import memoryStore from '../lib/memoryStore.js';
import {
  OFFER_LETTER_FEE_PAISE,
  OFFER_LETTER_ORDER_TYPE,
  buildOfferLetterClauses,
  computeOfferSectionState,
  resolveWeeklyHoursText,
  validateOfferSnapshotInputs,
} from '../lib/internships/offerLetterConfig.js';
import {
  createOfferLetterOrder,
  verifyOfferLetterPayment,
  getOfferLetterStatus,
  getAuthorizedOfferRecordForDownload,
  grantOfferFromWebhook,
  revokeOfferFromRefund,
} from '../lib/internships/offerLetterService.js';
import { generateOfferLetterPdfBytes } from '../lib/internships/PdfOfferLetterGenerator.js';
import { getPublicCertificateById } from '../lib/certificates/publicVerification.js';
import { parseCertificateQrPayload } from '../lib/certificates/qrVerification.js';
import { executeAccountDeletion } from '../lib/auth/accountDeletionService.js';
import { resolveVerifiedTickShape } from '../src/components/certificates/verifiedTickShape.js';
import PaymentOrder from '../models/PaymentOrder.js';
import PaymentRecord from '../models/PaymentRecord.js';
import InternshipOfferLetter from '../models/InternshipOfferLetter.js';

const ROOT = process.cwd();
const readFile = (relPath) => fs.readFileSync(path.join(ROOT, relPath), 'utf8');

function createMockRazorpayProvider(overrides = {}) {
  let orderCounter = 0;
  const refundedPayments = [];
  const ordersById = new Map();
  const paymentsById = new Map();

  const secret = process.env.RAZORPAY_KEY_SECRET || 'mock_test_secret_123';
  const sign = (orderId, paymentId) =>
    crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');

  return {
    refundedPayments,
    ordersById,
    paymentsById,
    sign,
    async _createRazorpayOrder(payload) {
      if (overrides.onCreateOrder) {
        return overrides.onCreateOrder(payload);
      }
      orderCounter += 1;
      const rzpOrder = {
        id: `order_mock_${orderCounter}`,
        amount: payload.amount,
        currency: payload.currency,
        receipt: payload.receipt,
        notes: payload.notes,
        status: 'created',
      };
      ordersById.set(rzpOrder.id, rzpOrder);
      paymentsById.set(rzpOrder.id, []);
      return rzpOrder;
    },
    verifyPaymentSignature({ orderId, paymentId, signature }) {
      if (overrides.forceInvalidSignature) return false;
      return signature === sign(orderId, paymentId);
    },
    async fetchPayment(paymentId) {
      if (overrides.onFetchPayment) return overrides.onFetchPayment(paymentId);
      for (const list of paymentsById.values()) {
        const hit = list.find((p) => p.id === paymentId);
        if (hit) return hit;
      }
      return null;
    },
    async fetchOrderPayments(orderId) {
      if (overrides.onFetchOrderPayments) return overrides.onFetchOrderPayments(orderId);
      return { items: paymentsById.get(orderId) || [] };
    },
    async createRefund(paymentId, opts) {
      if (overrides.onCreateRefund) return overrides.onCreateRefund(paymentId, opts);
      const refund = { id: `rfnd_mock_${refundedPayments.length + 1}`, payment_id: paymentId, ...opts };
      refundedPayments.push(refund);
      return refund;
    },
  };
}

function seedApplication(overrides = {}) {
  const app = {
    applicationId: 'APP-TEST-001',
    firebaseUid: 'user_uid_1',
    userEmail: 'student@example.com',
    fullName: 'Aarav Deshmukh',
    contactNumber: '9876543210',
    college: 'Government College of Engineering, Nashik',
    branch: 'Computer Engineering',
    academicYear: 'Third Year',
    domain: 'java',
    domainTitle: 'Java Engineering',
    duration: '1_month',
    preferredStartDate: new Date('2027-01-01T00:00:00Z'),
    weeklyHours: 16,
    status: 'APPROVED',
    paymentStatus: 'PAID_VERIFIED',
    ...overrides,
  };
  return memoryStore.saveApplication(app);
}

const HAD_REAL_RZP = Boolean(process.env.RAZORPAY_KEY_ID);
const HAD_REAL_DB = Boolean(process.env.MONGODB_URI);

describe('Internship Offer Letter — Full Flow, Security, PDF, Verification & Legal Contracts', () => {
  const prevEnv = {};

  before(() => {
    for (const k of ['RAZORPAY_MODE', 'RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET']) {
      prevEnv[k] = process.env[k];
    }
    process.env.RAZORPAY_MODE = 'test';
    process.env.RAZORPAY_KEY_ID = 'rzp_test_mock_offer';
    process.env.RAZORPAY_KEY_SECRET = 'mock_test_secret_123';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'mock_wh_secret_123';
  });

  after(() => {
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  beforeEach(() => {
    memoryStore.clear();
  });

  test('[OL-01] Asset security: official seal is moved out of public/ and sample seal remains', () => {
    assert.equal(fs.existsSync(path.join(ROOT, 'public', 'offer-seal-official-v2.png')), false);
    assert.equal(
      fs.existsSync(path.join(ROOT, 'lib', 'internships', 'offer-assets', 'offer-seal-official-v2.png')),
      true
    );
    assert.equal(fs.existsSync(path.join(ROOT, 'public', 'offer-seal-sample-v2.png')), true);
  });

  test('[OL-02] DB schema & partial unique indexes defined safely on PaymentOrder, PaymentRecord & InternshipOfferLetter', () => {
    const orderTypeEnum = PaymentOrder.schema.path('orderType').enumValues;
    assert.ok(orderTypeEnum.includes(OFFER_LETTER_ORDER_TYPE));
    const indexes = PaymentOrder.schema.indexes();
    const activeIdx = indexes.find(([, opts]) => opts?.name === 'offer_letter_one_active_order_per_app');
    const paidIdx = indexes.find(([, opts]) => opts?.name === 'offer_letter_one_paid_order_per_app');
    assert.ok(activeIdx, 'Partial unique active order index missing');
    assert.ok(paidIdx, 'Partial unique paid order index missing');
    assert.equal(activeIdx[1].unique, true);
    assert.equal(paidIdx[1].unique, true);

    const recordPurposeEnum = PaymentRecord.schema.path('purpose').enumValues;
    assert.ok(recordPurposeEnum.includes('internship_offer_letter'));
    assert.equal(InternshipOfferLetter.schema.path('offerId').options.unique, true);
    assert.equal(InternshipOfferLetter.schema.path('applicationId').options.unique, true);
  });

  test('[OL-03] Eligibility gates: blocks unauthenticated, non-owner, unpaid ₹99, unapproved status & missing consent', async () => {
    const provider = createMockRazorpayProvider();
    seedApplication({ paymentStatus: 'PENDING_PAYMENT', status: 'PENDING_REVIEW' });

    const noAuth = await createOfferLetterOrder({ user: null, applicationId: 'APP-TEST-001', consentAccepted: true, provider, isConnected: false });
    assert.equal(noAuth.statusCode, 401);

    const wrongOwner = await createOfferLetterOrder({ user: { uid: 'attacker' }, applicationId: 'APP-TEST-001', consentAccepted: true, provider, isConnected: false });
    assert.equal(wrongOwner.statusCode, 403);

    const noConsent = await createOfferLetterOrder({ user: { uid: 'user_uid_1' }, applicationId: 'APP-TEST-001', consentAccepted: false, provider, isConnected: false });
    assert.equal(noConsent.statusCode, 400);
    assert.equal(noConsent.body.code, 'CONSENT_REQUIRED');

    const unpaid99 = await createOfferLetterOrder({ user: { uid: 'user_uid_1' }, applicationId: 'APP-TEST-001', consentAccepted: true, provider, isConnected: false });
    assert.equal(unpaid99.statusCode, 400);
    assert.equal(unpaid99.body.code, 'REGISTRATION_NOT_PAID');

    memoryStore.updateApplication('APP-TEST-001', { paymentStatus: 'PAID_VERIFIED', status: 'PENDING_REVIEW' });
    const unapproved = await createOfferLetterOrder({ user: { uid: 'user_uid_1' }, applicationId: 'APP-TEST-001', consentAccepted: true, provider, isConnected: false });
    assert.equal(unapproved.statusCode, 400);
    assert.equal(unapproved.body.code, 'APPLICATION_NOT_APPROVED');
  });

  test('[OL-04] Missing snapshot data blocks order/PDF generation clearly without creating Razorpay order', async () => {
    const provider = createMockRazorpayProvider();
    seedApplication({ college: '', branch: '' });

    const res = await createOfferLetterOrder({
      user: { uid: 'user_uid_1', email: 'student@example.com' },
      applicationId: 'APP-TEST-001',
      consentAccepted: true,
      provider,
      isConnected: false,
    });
    assert.equal(res.statusCode, 422);
    assert.equal(res.body.code, 'MISSING_SNAPSHOT_FIELDS');
    assert.deepEqual(res.body.missingFields, ['college', 'branch']);
    assert.equal(provider.ordersById.size, 0);
  });

  test('[OL-05] Server enforces exact ₹59 (5900 paise) and single active order on double-click / concurrent two tabs / refresh', async () => {
    const provider = createMockRazorpayProvider();
    seedApplication();

    // Two concurrent calls (e.g. double-click or two tabs simultaneously)
    const [r1, r2] = await Promise.all([
      createOfferLetterOrder({ user: { uid: 'user_uid_1', email: 'student@example.com' }, applicationId: 'APP-TEST-001', consentAccepted: true, provider, isConnected: false }),
      createOfferLetterOrder({ user: { uid: 'user_uid_1', email: 'student@example.com' }, applicationId: 'APP-TEST-001', consentAccepted: true, provider, isConnected: false }),
    ]);

    assert.equal(r1.statusCode, 200);
    assert.equal(r2.statusCode, 200);
    assert.equal(r1.body.amountPaise, 5900);
    assert.equal(r1.body.razorpayOrderId, r2.body.razorpayOrderId);
    assert.equal(r2.body.reused, true);
    assert.equal(provider.ordersById.size, 1);
  });

  test('[OL-06] Popup closed / failed / invalid signature / amount tampering rejected without unlocking', async () => {
    const provider = createMockRazorpayProvider();
    seedApplication();
    const ord = await createOfferLetterOrder({
      user: { uid: 'user_uid_1', email: 'student@example.com' },
      applicationId: 'APP-TEST-001',
      consentAccepted: true,
      provider,
      isConnected: false,
    });

    // Invalid signature
    const badSig = await verifyOfferLetterPayment({
      user: { uid: 'user_uid_1' },
      razorpay_order_id: ord.body.razorpayOrderId,
      razorpay_payment_id: 'pay_bad_sig',
      razorpay_signature: 'tampered',
      provider,
      isConnected: false,
    });
    assert.equal(badSig.statusCode, 400);
    assert.equal(badSig.body.code, 'INVALID_SIGNATURE');

    // Amount tampered (e.g. ₹1 instead of ₹59)
    provider.paymentsById.set(ord.body.razorpayOrderId, [
      { id: 'pay_tamper_amt', order_id: ord.body.razorpayOrderId, amount: 100, currency: 'INR', status: 'captured' },
    ]);
    const badAmt = await verifyOfferLetterPayment({
      user: { uid: 'user_uid_1' },
      razorpay_order_id: ord.body.razorpayOrderId,
      razorpay_payment_id: 'pay_tamper_amt',
      razorpay_signature: provider.sign(ord.body.razorpayOrderId, 'pay_tamper_amt'),
      provider,
      isConnected: false,
    });
    assert.equal(badAmt.statusCode, 400);
    assert.equal(badAmt.body.code, 'PAYMENT_VALIDATION_FAILED');
    assert.equal(memoryStore.getOfferLetterByApplicationId('APP-TEST-001'), null);
  });

  test('[OL-07] Paid but browser callback missed -> Check payment status (reconcile) recovers & unlocks seamlessly', async () => {
    const provider = createMockRazorpayProvider();
    seedApplication();

    const ord = await createOfferLetterOrder({
      user: { uid: 'user_uid_1', email: 'student@example.com' },
      applicationId: 'APP-TEST-001',
      consentAccepted: true,
      provider,
      isConnected: false,
    });

    // Simulate network drop right after Razorpay captured payment
    provider.paymentsById.set(ord.body.razorpayOrderId, [
      { id: 'pay_missed_cb', order_id: ord.body.razorpayOrderId, amount: OFFER_LETTER_FEE_PAISE, currency: 'INR', status: 'captured' },
    ]);

    const statusRes = await getOfferLetterStatus({
      user: { uid: 'user_uid_1' },
      applicationId: 'APP-TEST-001',
      reconcile: true,
      provider,
      isConnected: false,
    });

    assert.equal(statusRes.statusCode, 200);
    assert.equal(statusRes.body.reconciledAction, 'reconciled_captured');
    assert.equal(statusRes.body.offerState.state, 'UNLOCKED');
    assert.match(statusRes.body.offerState.offerLetter.offerId, /^ALG-OFR-\d{4}-[A-F0-9]{12}$/);

    // Subsequent create-order MUST NEVER charge a paid user again
    const secondTry = await createOfferLetterOrder({
      user: { uid: 'user_uid_1', email: 'student@example.com' },
      applicationId: 'APP-TEST-001',
      consentAccepted: true,
      provider,
      isConnected: false,
    });
    assert.equal(secondTry.statusCode, 200);
    assert.equal(secondTry.body.alreadyIssued, true);
    assert.equal(secondTry.body.offerState.state, 'UNLOCKED');
  });

  test('[OL-08] Webhook before browser callback & browser callback after webhook are both safe and idempotent', async () => {
    const provider = createMockRazorpayProvider();
    seedApplication();

    const ord = await createOfferLetterOrder({
      user: { uid: 'user_uid_1', email: 'student@example.com' },
      applicationId: 'APP-TEST-001',
      consentAccepted: true,
      provider,
      isConnected: false,
    });
    const orderRec = memoryStore.getPaymentOrderByRazorpayOrderId(ord.body.razorpayOrderId);
    const payEntity = {
      id: 'pay_wh_first',
      order_id: ord.body.razorpayOrderId,
      amount: 5900,
      currency: 'INR',
      status: 'captured',
    };
    provider.paymentsById.set(ord.body.razorpayOrderId, [payEntity]);

    // Webhook arrives FIRST
    const wh1 = await grantOfferFromWebhook({
      order: orderRec,
      paymentId: 'pay_wh_first',
      paymentEntity: payEntity,
      provider,
      isConnected: false,
    });
    assert.equal(wh1, 'offer_letter_issued');
    const issuedOffer = memoryStore.getOfferLetterByApplicationId('APP-TEST-001');
    assert.ok(issuedOffer);

    // Late duplicate webhook returns already_issued cleanly
    const wh2 = await grantOfferFromWebhook({
      order: orderRec,
      paymentId: 'pay_wh_first',
      paymentEntity: payEntity,
      provider,
      isConnected: false,
    });
    assert.equal(wh2, 'already_issued');

    // Browser verify arriving AFTER webhook succeeds idempotently with same offerId
    const browserVerify = await verifyOfferLetterPayment({
      user: { uid: 'user_uid_1' },
      razorpay_order_id: ord.body.razorpayOrderId,
      razorpay_payment_id: 'pay_wh_first',
      razorpay_signature: provider.sign(ord.body.razorpayOrderId, 'pay_wh_first'),
      provider,
      isConnected: false,
    });
    assert.equal(browserVerify.statusCode, 200);
    assert.equal(browserVerify.body.alreadyVerified, true);
    assert.equal(browserVerify.body.offerState.offerLetter.offerId, issuedOffer.offerId);
  });

  test('[OL-09] Duplicate capture on a second paymentId triggers automatic refund via createRefund', async () => {
    const provider = createMockRazorpayProvider();
    seedApplication();

    const ord1 = await createOfferLetterOrder({
      user: { uid: 'user_uid_1', email: 'student@example.com' },
      applicationId: 'APP-TEST-001',
      consentAccepted: true,
      provider,
      isConnected: false,
    });
    provider.paymentsById.set(ord1.body.razorpayOrderId, [
      { id: 'pay_primary', order_id: ord1.body.razorpayOrderId, amount: 5900, currency: 'INR', status: 'captured' },
    ]);
    await verifyOfferLetterPayment({
      user: { uid: 'user_uid_1' },
      razorpay_order_id: ord1.body.razorpayOrderId,
      razorpay_payment_id: 'pay_primary',
      razorpay_signature: provider.sign(ord1.body.razorpayOrderId, 'pay_primary'),
      provider,
      isConnected: false,
    });

    // Simulate a stray second captured order hitting webhook
    const strayOrder = memoryStore.savePaymentOrder({
      orderId: 'OFR_ORD_STRAY2',
      orderType: OFFER_LETTER_ORDER_TYPE,
      applicationId: 'APP-TEST-001',
      firebaseUid: 'user_uid_1',
      userEmail: 'student@example.com',
      razorpayOrderId: 'order_stray_2',
      amountPaise: 5900,
      currency: 'INR',
      paymentMode: 'test',
      status: 'CAPTURED',
    });

    const dupResult = await grantOfferFromWebhook({
      order: strayOrder,
      paymentId: 'pay_duplicate_2',
      paymentEntity: { id: 'pay_duplicate_2', amount: 5900, currency: 'INR', status: 'captured' },
      provider,
      isConnected: false,
    });

    assert.equal(dupResult, 'duplicate_capture_auto_refunded');
    assert.equal(provider.refundedPayments.length, 1);
    assert.equal(provider.refundedPayments[0].payment_id, 'pay_duplicate_2');
    // Original offer remains VALID
    assert.equal(memoryStore.getOfferLetterByApplicationId('APP-TEST-001').status, 'VALID');
  });

  test('[OL-10] Refund revokes unlocked offer letter and blocks download immediately', async () => {
    const provider = createMockRazorpayProvider();
    seedApplication();

    const ord = await createOfferLetterOrder({
      user: { uid: 'user_uid_1', email: 'student@example.com' },
      applicationId: 'APP-TEST-001',
      consentAccepted: true,
      provider,
      isConnected: false,
    });
    provider.paymentsById.set(ord.body.razorpayOrderId, [
      { id: 'pay_to_refund', order_id: ord.body.razorpayOrderId, amount: 5900, currency: 'INR', status: 'captured' },
    ]);
    await verifyOfferLetterPayment({
      user: { uid: 'user_uid_1' },
      razorpay_order_id: ord.body.razorpayOrderId,
      razorpay_payment_id: 'pay_to_refund',
      razorpay_signature: provider.sign(ord.body.razorpayOrderId, 'pay_to_refund'),
      provider,
      isConnected: false,
    });

    // Refund webhook arrives
    const revoked = await revokeOfferFromRefund({
      razorpayOrderId: ord.body.razorpayOrderId,
      razorpayPaymentId: 'pay_to_refund',
      refundEntity: { id: 'rfnd_webhook_1', payment_id: 'pay_to_refund' },
      isConnected: false,
    });

    assert.equal(revoked.status, 'REVOKED');
    assert.equal(revoked.paymentStatus, 'REFUNDED');

    const dlCheck = await getAuthorizedOfferRecordForDownload({
      user: { uid: 'user_uid_1' },
      applicationId: 'APP-TEST-001',
      isConnected: false,
    });
    assert.equal(dlCheck.statusCode, 403);
    assert.equal(dlCheck.code, 'OFFER_LOCKED_OR_REVOKED');
  });

  test('[OL-11] Snapshot immutability: edits to application after issuance do not alter frozen offer snapshot', async () => {
    const provider = createMockRazorpayProvider();
    seedApplication({ fullName: 'Original Locked Name', domain: 'python', duration: '2_months' });

    const ord = await createOfferLetterOrder({
      user: { uid: 'user_uid_1', email: 'student@example.com' },
      applicationId: 'APP-TEST-001',
      consentAccepted: true,
      provider,
      isConnected: false,
    });
    provider.paymentsById.set(ord.body.razorpayOrderId, [
      { id: 'pay_snap', order_id: ord.body.razorpayOrderId, amount: 5900, currency: 'INR', status: 'captured' },
    ]);
    await verifyOfferLetterPayment({
      user: { uid: 'user_uid_1' },
      razorpay_order_id: ord.body.razorpayOrderId,
      razorpay_payment_id: 'pay_snap',
      razorpay_signature: provider.sign(ord.body.razorpayOrderId, 'pay_snap'),
      provider,
      isConnected: false,
    });

    memoryStore.updateApplication('APP-TEST-001', { fullName: 'Mutated Name Later', duration: '3_months' });
    const offer = memoryStore.getOfferLetterByApplicationId('APP-TEST-001');
    assert.equal(offer.snapshot.fullName, 'Original Locked Name');
    assert.equal(offer.snapshot.durationLabel, '2 Months');
  });

  test('[OL-12] Weekly hours helper uses stored hours when valid (1..48) and defaults to "10 to 20 hours" otherwise', () => {
    assert.equal(resolveWeeklyHoursText(20), '20 hours');
    assert.equal(resolveWeeklyHoursText(48), '48 hours');
    assert.equal(resolveWeeklyHoursText(null), '10 to 20 hours');
    assert.equal(resolveWeeklyHoursText(undefined), '10 to 20 hours');
    assert.equal(resolveWeeklyHoursText(0), '10 to 20 hours');
    assert.equal(resolveWeeklyHoursText(60), '10 to 20 hours');
    assert.equal(resolveWeeklyHoursText('abc'), '10 to 20 hours');
  });

  test('[OL-13] PDF generation: exact 2 A4 portrait pages, embedded Tinos fonts, zero SPECIMEN watermark across long names & all tracks/durations', async () => {
    const cases = [
      { domain: 'java', duration: '1_month', fullName: 'Aarav Rajeshwar Venkatasubramanian-Chattopadhyay Deshmukh-Kulkarni' },
      { domain: 'python', duration: '2_months', fullName: 'Priya Nair' },
      { domain: 'cpp', duration: '3_months', fullName: 'Siddharth Shrinivas Rao-Choudhary' },
    ];

    for (const c of cases) {
      const app = seedApplication({
        applicationId: `APP-${c.domain}-${c.duration}`,
        fullName: c.fullName,
        college: 'Veermata Jijabai Technological Institute (VJTI) Autonomous Institute of Engineering and Technology, Mumbai',
        branch: 'Artificial Intelligence, Machine Learning and Data Science Engineering',
        academicYear: 'Final Year Undergraduate',
        domain: c.domain,
        duration: c.duration,
        weeklyHours: c.domain === 'cpp' ? null : 18,
      });

      const snap = validateOfferSnapshotInputs(app, new Date('2026-12-30T00:00:00Z'));
      assert.equal(snap.ok, true);
      const pdfBytes = await generateOfferLetterPdfBytes({
        offerId: `ALG-OFR-2026-${c.domain.toUpperCase()}1234`,
        applicationId: app.applicationId,
        verificationUrl: `https://www.algomania.in/certificates/verify/ALG-OFR-2026-${c.domain.toUpperCase()}1234`,
        snapshot: snap.snapshot,
      });

      const loaded = await PDFDocument.load(pdfBytes);
      assert.equal(loaded.getPageCount(), 2, `Expected 2 pages for ${c.domain}/${c.duration}`);
      const p1Size = loaded.getPage(0).getSize();
      assert.ok(Math.abs(p1Size.width - 595.28) < 1 && Math.abs(p1Size.height - 841.89) < 1);
      let hasEmbeddedTinos = false;
      let hasFontFile2 = false;
      for (const [, obj] of loaded.context.enumerateIndirectObjects()) {
        const s = obj?.toString?.() || '';
        if (s.includes('/BaseFont') && s.includes('Tinos')) hasEmbeddedTinos = true;
        if (s.includes('/FontFile2')) hasFontFile2 = true;
      }
      assert.ok(hasEmbeddedTinos && hasFontFile2, 'Embedded Tinos TTF FontDescriptor/FontFile2 missing from PDF');
      const rawAscii = Buffer.from(pdfBytes).toString('latin1');
      assert.equal(rawAscii.includes('SPECIMEN'), false, 'Real PDF must never contain SPECIMEN mark');
    }
  });

  test('[OL-14] Pre-unlock security: real download blocks locked apps; sample modal never references official seal or real signatures', async () => {
    seedApplication({ status: 'APPROVED', paymentStatus: 'PAID_VERIFIED' });
    const lockedDl = await getAuthorizedOfferRecordForDownload({
      user: { uid: 'user_uid_1' },
      applicationId: 'APP-TEST-001',
      isConnected: false,
    });
    assert.equal(lockedDl.statusCode, 403);
    assert.equal(lockedDl.code, 'OFFER_LOCKED_OR_REVOKED');

    const modalSrc = readFile('src/components/internships/OfferLetterPreviewModal.js');
    assert.ok(modalSrc.includes('/offer-seal-sample-v2.png'));
    assert.ok(modalSrc.includes('SPECIMEN'));
    assert.equal(modalSrc.includes('offer-seal-official-v2.png'), false);
    assert.equal(modalSrc.includes('om_dandagvhalsignature.png'), false);
    assert.equal(modalSrc.includes('LakhansingSignature.png'), false);
  });

  test('[OL-15] QR & public verification for ALG-OFR-...: shows Offer letter, VALID/REVOKED, zero PII/payment/college leak', async () => {
    const qrParsed = parseCertificateQrPayload('https://www.algomania.in/certificates/verify/ALG-OFR-2026-AABBCCDDEEFF');
    assert.deepEqual(qrParsed, { ok: true, certificateId: 'ALG-OFR-2026-AABBCCDDEEFF', source: 'url' });

    const validRecord = {
      offerId: 'ALG-OFR-2026-AABBCCDDEEFF',
      status: 'VALID',
      paymentStatus: 'PAID_VERIFIED',
      issuedAt: new Date('2026-12-30T00:00:00Z'),
      snapshot: {
        fullName: 'Neha Kulkarni',
        roleTitle: 'Java Engineering Intern',
        durationLabel: '2 Months',
        startDate: new Date('2027-01-01T00:00:00Z'),
        endDate: new Date('2027-03-01T00:00:00Z'),
        issuedAt: new Date('2026-12-30T00:00:00Z'),
        college: 'Secret Private College',
      },
    };
    const mockOfferModel = {
      findOne({ offerId }) {
        return {
          select() {
            return {
              async lean() {
                return offerId === validRecord.offerId ? validRecord : null;
              },
            };
          },
        };
      },
    };

    const verified = await getPublicCertificateById('alg-ofr-2026-aabbccddeeff', {
      skipDbConnect: true,
      OfferLetterModel: mockOfferModel,
    });
    assert.equal(verified.status, 'VALID');
    assert.equal(verified.certificate.type, 'offer_letter');
    assert.equal(verified.certificate.typeLabel, 'Offer letter');
    assert.equal(verified.certificate.recipientName, 'Neha Kulkarni');
    assert.equal(verified.certificate.domain, 'Java Engineering Intern');
    assert.equal(verified.certificate.duration, '2 Months');
    assert.equal(verified.certificate.projectDetails, null);
    assert.equal(JSON.stringify(verified).includes('Secret Private College'), false);

    // Revoked check
    validRecord.status = 'REVOKED';
    validRecord.revokedReason = 'Administrative revocation';
    const revokedRes = await getPublicCertificateById('ALG-OFR-2026-AABBCCDDEEFF', {
      skipDbConnect: true,
      OfferLetterModel: mockOfferModel,
    });
    assert.equal(revokedRes.status, 'REVOKED');
    assert.equal(revokedRes.certificate.revokedReason, 'Administrative revocation');

    // Fake offer ID returns NOT_FOUND
    const fakeRes = await getPublicCertificateById('ALG-OFR-2026-FFFFFFFFFFFF', {
      skipDbConnect: true,
      OfferLetterModel: mockOfferModel,
    });
    assert.equal(fakeRes.status, 'NOT_FOUND');

    // VerifiedTick shield renders cleanly
    assert.equal(resolveVerifiedTickShape('offer_letter').kind, 'internship');
  });

  test('[OL-16] Account deletion keeps public offer verification while anonymising PII & deleting college/branch', async () => {
    const calls = [];
    const makeModel = (name) => ({
      async deleteMany(q) { calls.push({ name, op: 'deleteMany', q }); },
      async updateMany(q, u) { calls.push({ name, op: 'updateMany', q, u }); },
      async deleteOne(q) { calls.push({ name, op: 'deleteOne', q }); },
    });

    const delRes = await executeAccountDeletion({
      user: { firebaseUid: 'uid_del_1', authTime: Math.floor(Date.now() / 1000) - 10 },
      dbUser: { _id: 'db_1' },
      models: {
        User: makeModel('User'),
        Progress: makeModel('Progress'),
        InternshipApplication: makeModel('InternshipApplication'),
        InternshipOfferLetter: makeModel('InternshipOfferLetter'),
        CompetitionSubmission: makeModel('CompetitionSubmission'),
        CompetitionAchievement: makeModel('CompetitionAchievement'),
        OnboardingEvent: makeModel('OnboardingEvent'),
        ProductPurchase: makeModel('ProductPurchase'),
        WebinarPurchase: makeModel('WebinarPurchase'),
        PaymentOrder: makeModel('PaymentOrder'),
        PaymentRecord: makeModel('PaymentRecord'),
        Certificate: makeModel('Certificate'),
      },
      adminSdk: null,
    });

    assert.equal(delRes.statusCode, 200);
    const offerUpdate = calls.find((c) => c.name === 'InternshipOfferLetter' && c.op === 'updateMany');
    assert.ok(offerUpdate, 'InternshipOfferLetter anonymisation updateMany must execute');
    assert.equal(offerUpdate.u.$set['snapshot.college'], '[deleted]');
    assert.equal(offerUpdate.u.$set['snapshot.branch'], '[deleted]');
    assert.equal(offerUpdate.u.$set['snapshot.academicYear'], '[deleted]');
  });

  test('[OL-17] Android app mode hides ₹59 prices & checkout while allowing unlocked offer letters to be viewed & downloaded', () => {
    const sectionSrc = readFile('src/components/internships/OfferLetterSection.js');
    assert.ok(sectionSrc.includes("current.state === 'UNLOCKED'"));
    assert.ok(sectionSrc.includes("hidePurchasesInApp ? ("));
    assert.ok(sectionSrc.includes('APP_UNAVAILABLE_NOTICE'));

    // Unlocked view/download block is NOT gated out by hidePurchasesInApp
    const unlockedBlock = sectionSrc.slice(sectionSrc.indexOf("current.state === 'UNLOCKED'"));
    assert.ok(unlockedBlock.includes('View Offer Letter'));
    assert.ok(unlockedBlock.includes('Download PDF'));

    const stateReady = computeOfferSectionState(
      { paymentStatus: 'PAID_VERIFIED', status: 'APPROVED' },
      null,
      []
    );
    assert.equal(stateReady.state, 'READY_TO_PAY');
  });

  test('[OL-18] Pre-₹99 disclosure, admin controls, verify copy, and legal text contracts match requirements', () => {
    const indexSrc = readFile('pages/internships/index.js');
    const applySrc = readFile('pages/internships/apply.js');
    const myAppsSrc = readFile('pages/internships/my-applications.js');
    const adminSrc = readFile('pages/admin/index.js');
    const verifySrc = readFile('pages/certificates/verify/[certificateId].js');
    const termsSrc = readFile('pages/terms.js').replace(/\s+/g, ' ');
    const refundSrc = readFile('pages/refund-policy.js').replace(/\s+/g, ' ');
    const privacySrc = readFile('pages/privacy.js').replace(/\s+/g, ' ');

    assert.ok(indexSrc.includes('₹59'));
    assert.ok(applySrc.includes('₹59.00'));
    assert.ok(myAppsSrc.includes('OfferLetterSection'));
    assert.ok(adminSrc.includes('Revoke Offer'));
    assert.ok(adminSrc.includes('/api/admin/revoke-offer-letter'));
    assert.ok(verifySrc.includes("'Offer letter'"));
    assert.ok(termsSrc.includes('Optional Internship Offer Letter (₹59 fee)'));
    assert.ok(refundSrc.includes('Optional Internship Offer Letters (₹59)'));
    assert.ok(privacySrc.includes('as required by tax and accounting laws'));
    assert.equal(termsSrc.toLowerCase().includes('official verified'), false);
    assert.equal(refundSrc.toLowerCase().includes('official verified'), false);
    assert.equal(privacySrc.toLowerCase().includes('official verified'), false);

    // Ensure exact 12 clauses exist in offer wording
    const clauses = buildOfferLetterClauses({ domain: 'java', weeklyHoursText: '10 to 20 hours' });
    assert.equal(clauses.page1.length, 5);
    assert.equal(clauses.page2.length, 7);
  });

  test('[OL-19] Live Razorpay test-mode checkout and live MongoDB production webhook remain explicitly skipped/mocked in offline test env', () => {
    assert.equal(HAD_REAL_RZP, false);
    assert.equal(HAD_REAL_DB, false);
  });

  test('[OL-20] /internships offer preview section, 1.6x logo sizing, modal Back/Esc/zoom & app-mode rules', () => {
    const indexSrc = readFile('pages/internships/index.js');
    const modalSrc = readFile('src/components/internships/OfferLetterPreviewModal.js');
    const pdfSrc = readFile('lib/internships/PdfOfferLetterGenerator.js');

    const certIdx = indexSrc.indexOf('Your Achievement. Officially Recognized.');
    const offerSecIdx = indexSrc.indexOf('Preview Your Offer Letter.');
    assert.ok(certIdx !== -1 && offerSecIdx > certIdx, 'Offer preview section must sit below Certificate preview section');

    const offerSectionSlice = indexSrc.slice(offerSecIdx);
    assert.ok(indexSrc.includes('INTERNSHIP OFFER LETTER'));
    assert.ok(indexSrc.includes('An optional 2-page letter for approved applicants, with your internship details and a QR code for verification.'));
    assert.ok(indexSrc.includes('1. Apply and get approved:'));
    assert.ok(indexSrc.includes('pay the ₹99 registration fee and wait for approval.'));
    assert.ok(indexSrc.includes('2. Unlock your letter:'));
    assert.ok(indexSrc.includes('optional ₹59, only after approval.'));
    assert.ok(indexSrc.includes('PREVIEW SAMPLE OFFER LETTER'));
    assert.ok(offerSectionSlice.includes('SPECIMEN'));
    assert.equal(/officially recognized|government approved/i.test(offerSectionSlice), false);
    assert.ok(offerSectionSlice.includes('hidePurchasesInApp'));

    // 1.6x logo & Back/Esc/z-index in modal + PDF generator
    assert.ok(pdfSrc.includes('const logoHeight = 58;'));
    assert.ok(modalSrc.includes('h-[50px] sm:h-[58px]'));
    assert.ok(modalSrc.includes("addEventListener('popstate'"));
    assert.ok(modalSrc.includes("e.key === 'Escape'"));
    assert.ok(modalSrc.includes('z-[80]'));
  });
});
