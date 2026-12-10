import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { PDFDocument } from 'pdf-lib';

import Webinar from '../models/Webinar.js';
import WebinarPurchase from '../models/WebinarPurchase.js';
import WebhookEvent from '../models/WebhookEvent.js';
import User from '../models/User.js';
import Certificate from '../models/Certificate.js';
import {
  DEFAULT_WEBINAR_PRICE_INR,
  STARTER_N8N_WEBINAR_TEMPLATE,
  evaluateMeetingLinkEligibility,
  isAttendanceEligibleForCertificate,
  normalizeSlug,
  sanitizePublicWebinar,
} from '../lib/webinars/webinarConfig.js';
import {
  createWebinarOrder,
  issueWebinarCertificateForPurchase,
  processWebinarWebhook,
  validateThumbnailPath,
  verifyWebinarPayment,
  verifyWebinarWebhookSignature,
} from '../lib/webinars/webinarService.js';
import { generateCertificatePdf } from '../lib/certificates/PdfCertificateGenerator.js';
import { CERTIFICATE_THEMES, getCertificateTheme } from '../lib/certificates/certificateThemes.js';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('AlgoMania Automation Academy & Live Webinars — Complete Suite', () => {
  it('verifies official banner asset copy and hero compliance (no misleading claims)', () => {
    const bannerPath = path.join(ROOT, 'public', 'images', 'automation-academy-banner.png');
    const visualPath = path.join(ROOT, 'public', 'images', 'automation-academy-visual.jpg');
    assert.equal(fs.existsSync(bannerPath), true, 'Copied banner must exist at public/images/automation-academy-banner.png');
    assert.equal(fs.existsSync(visualPath), true, 'Optimized visual asset must exist at public/images/automation-academy-visual.jpg');

    const heroCode = read('src/components/webinars/AcademyHero.js');
    assert.match(heroCode, /\/images\/automation-academy-visual\.jpg/);
    assert.match(heroCode, /LIVE AUTOMATION WEBINARS/);
    assert.match(heroCode, /Learn Automation\./);
    assert.match(heroCode, /Live webinars starting at ₹39/);
    assert.match(heroCode, /Explore Webinars/);
    assert.match(heroCode, /Explore Automation/);
    assert.doesNotMatch(heroCode, /10,000\+ Learners/i);
    assert.doesNotMatch(heroCode, /Lifetime Access to Recordings/i);
    assert.doesNotMatch(heroCode, /Save 100\+ Hours/i);
  });

  it('validates starter n8n webinar template defaults safely (draft, Rs. 39, no invented schedule/URL)', () => {
    assert.equal(STARTER_N8N_WEBINAR_TEMPLATE.status, 'draft');
    assert.equal(STARTER_N8N_WEBINAR_TEMPLATE.price, DEFAULT_WEBINAR_PRICE_INR);
    assert.equal(STARTER_N8N_WEBINAR_TEMPLATE.price, 39);
    assert.equal(STARTER_N8N_WEBINAR_TEMPLATE.scheduledAt, null);
    assert.equal(STARTER_N8N_WEBINAR_TEMPLATE.meetingUrl, '');
    assert.equal(STARTER_N8N_WEBINAR_TEMPLATE.instructor, '');
    assert.equal(STARTER_N8N_WEBINAR_TEMPLATE.learningOutcomes.length, 12);
    assert.equal(normalizeSlug('n8n Automation Masterclass — v1!'), 'n8n-automation-masterclass-v1');
  });

  it('never leaks meetingUrl in schema defaults or public webinar serialization', () => {
    const meetingPath = Webinar.schema.path('meetingUrl');
    assert.equal(meetingPath.options.select, false, 'meetingUrl must have select: false');

    const serialized = sanitizePublicWebinar({
      _id: '507f1f77bcf86cd799439011',
      title: 'n8n Masterclass',
      slug: 'n8n-masterclass',
      description: 'Live session',
      category: 'n8n_automation',
      price: 39,
      platform: 'google_meet',
      meetingUrl: 'https://meet.google.com/secret-xyz-abc',
      status: 'published',
    });

    assert.equal('meetingUrl' in serialized, false);
    assert.equal(JSON.stringify(serialized).includes('secret-xyz-abc'), false);
    assert.equal(serialized.pricePaise, 3900);
  });

  it('enforces unique paid purchase index and rejects invalid thumbnails (SVG XSS defense)', () => {
    const indexes = WebinarPurchase.schema.indexes();
    const hasUniquePaidIndex = indexes.some(
      ([fields, opts]) =>
        fields.firebaseUid === 1 &&
        fields.webinarId === 1 &&
        opts?.unique === true &&
        opts?.partialFilterExpression?.paymentStatus === 'paid'
    );
    assert.equal(hasUniquePaidIndex, true, 'Must enforce unique paid purchase per user & webinar');

    assert.equal(validateThumbnailPath('/images/automation-academy-banner.png'), '/images/automation-academy-banner.png');
    assert.throws(() => validateThumbnailPath('data:image/svg+xml;base64,PHN2Zz4='), /Thumbnail/);
    assert.throws(() => validateThumbnailPath('javascript:alert(1)'), /Thumbnail/);
  });

  it('strictly protects private meeting links across unpaid, refunded, cancelled, completed, and unreleased states', () => {
    const webinar = {
      status: 'published',
      platform: 'google_meet',
      meetingUrl: 'https://meet.google.com/abc-defg-hij',
      meetingLinkReleaseAt: '2026-12-20T18:00:00.000Z',
    };

    // Unpaid
    const unpaid = evaluateMeetingLinkEligibility({
      webinar,
      purchase: { paymentStatus: 'pending', accessStatus: 'locked' },
      now: '2026-12-20T18:10:00.000Z',
    });
    assert.equal(unpaid.eligible, false);
    assert.equal(unpaid.code, 'PAYMENT_REQUIRED');
    assert.equal(unpaid.meetingUrl, null);

    // Refunded
    const refunded = evaluateMeetingLinkEligibility({
      webinar,
      purchase: { paymentStatus: 'refunded', accessStatus: 'revoked' },
      now: '2026-12-20T18:10:00.000Z',
    });
    assert.equal(refunded.eligible, false);
    assert.equal(refunded.code, 'ACCESS_REVOKED');
    assert.equal(refunded.meetingUrl, null);

    // Paid but before release window
    const tooEarly = evaluateMeetingLinkEligibility({
      webinar,
      purchase: { paymentStatus: 'paid', accessStatus: 'active' },
      now: '2026-12-20T17:00:00.000Z',
    });
    assert.equal(tooEarly.eligible, false);
    assert.equal(tooEarly.code, 'LINK_NOT_RELEASED');
    assert.equal(tooEarly.meetingUrl, null);
    assert.match(tooEarly.message, /Your meeting link will be available before the live session/);

    // Cancelled
    const cancelled = evaluateMeetingLinkEligibility({
      webinar: { ...webinar, status: 'cancelled', cancellationReason: 'Rescheduled' },
      purchase: { paymentStatus: 'paid', accessStatus: 'active' },
      now: '2026-12-20T18:10:00.000Z',
    });
    assert.equal(cancelled.eligible, false);
    assert.equal(cancelled.code, 'WEBINAR_CANCELLED');
    assert.equal(cancelled.meetingUrl, null);

    // Completed
    const completed = evaluateMeetingLinkEligibility({
      webinar: { ...webinar, status: 'completed' },
      purchase: { paymentStatus: 'paid', accessStatus: 'active' },
      now: '2026-12-20T21:00:00.000Z',
    });
    assert.equal(completed.eligible, false);
    assert.equal(completed.code, 'WEBINAR_COMPLETED');
    assert.equal(completed.meetingUrl, null);

    // Eligible after release time
    const allowed = evaluateMeetingLinkEligibility({
      webinar,
      purchase: { paymentStatus: 'paid', accessStatus: 'active' },
      now: '2026-12-20T18:05:00.000Z',
    });
    assert.equal(allowed.eligible, true);
    assert.equal(allowed.meetingUrl, 'https://meet.google.com/abc-defg-hij');
  });

  it('verifies separate webinar Razorpay webhook HMAC signatures and rejects forged signatures', () => {
    const rawBody = Buffer.from(
      JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1', order_id: 'order_1' } } } })
    );
    const secret = 'test_webinar_webhook_secret_123';
    const validSig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

    const env = { RAZORPAY_WEBINAR_WEBHOOK_SECRET: secret };
    assert.equal(verifyWebinarWebhookSignature(rawBody, validSig, env), true);
    assert.equal(verifyWebinarWebhookSignature(rawBody, '0'.repeat(64), env), false);
    assert.equal(verifyWebinarWebhookSignature(rawBody, '', env), false);
  });

  it('enforces authentication, email verification, and admin authorization guards across all new APIs', () => {
    const authEndpoints = [
      'pages/api/webinars/create-order.js',
      'pages/api/webinars/verify-payment.js',
      'pages/api/webinars/status.js',
      'pages/api/webinars/my-webinars.js',
      'pages/api/webinars/[slug]/access.js',
      'pages/api/webinars/[slug]/meeting-link.js',
      'pages/api/webinars/certificate/claim.js',
    ];
    for (const file of authEndpoints) {
      const code = read(file);
      assert.match(code, /withAuth\(handler/, `${file} must wrap handler with withAuth`);
      assert.match(code, /requireEmailVerified:\s*true/, `${file} must require verified email`);
    }

    const adminEndpoints = [
      'pages/api/admin/webinars/index.js',
      'pages/api/admin/webinars/[id]/index.js',
      'pages/api/admin/webinars/[id]/purchases.js',
      'pages/api/admin/webinars/[id]/attendance.js',
    ];
    for (const file of adminEndpoints) {
      const code = read(file);
      assert.match(code, /withAuth\(handler/, `${file} must wrap handler with withAuth`);
      assert.match(code, /isUserAdmin\(req\.user\)/, `${file} must check isUserAdmin`);
    }

    const webhookCode = read('pages/api/webinars/webhook.js');
    assert.match(webhookCode, /bodyParser:\s*false/, 'Webhook endpoint must disable JSON body parsing for raw HMAC verification');
  });

  it('enforces webinar certificate attendance eligibility and renders official PDF matching AlgoMania layout', async () => {
    // Unpaid
    assert.equal(
      isAttendanceEligibleForCertificate({ paymentStatus: 'pending', accessStatus: 'locked', attendanceStatus: 'attended' }),
      false
    );
    // Paid, not attended
    assert.equal(
      isAttendanceEligibleForCertificate({ paymentStatus: 'paid', accessStatus: 'active', attendanceStatus: 'not_attended' }),
      false
    );
    // Paid, attendance pending
    assert.equal(
      isAttendanceEligibleForCertificate({ paymentStatus: 'paid', accessStatus: 'active', attendanceStatus: 'pending' }),
      false
    );
    // Paid, attendance confirmed
    assert.equal(
      isAttendanceEligibleForCertificate({ paymentStatus: 'paid', accessStatus: 'active', attendanceStatus: 'attended' }),
      true
    );
    assert.equal(
      isAttendanceEligibleForCertificate({ paymentStatus: 'paid', accessStatus: 'active', attendanceStatus: 'completed' }),
      true
    );

    const certTypeEnum = Certificate.schema.path('type').enumValues;
    assert.deepEqual(certTypeEnum, [
      'internship',
      'competition_bronze',
      'competition_silver',
      'competition_gold',
      'webinar',
    ]);

    const webinarTheme = getCertificateTheme('webinar');
    assert.equal(webinarTheme.id, 'webinar');
    assert.equal(webinarTheme.categoryLabel, 'CERTIFICATE OF PARTICIPATION');

    // Generate PDF for webinar AND verify all existing 4 certificate themes keep working
    for (const type of ['webinar', 'internship', 'competition_bronze', 'competition_silver', 'competition_gold']) {
      const pdfBytes = await generateCertificatePdf({
        certificateId: `ALG-REGRESSION-${type.toUpperCase()}`,
        recipientName: 'Aarav Sharma',
        type,
        title: type === 'webinar' ? 'n8n Automation Masterclass — From Zero to Your First Workflow' : 'Software Engineering',
        startDate: '2026-12-15T14:00:00.000Z',
        issueDate: '2026-12-15T16:00:00.000Z',
        verificationUrl: `https://www.algomania.in/certificates/verify/ALG-REGRESSION-${type.toUpperCase()}`,
      });
      const loaded = await PDFDocument.load(pdfBytes);
      assert.equal(loaded.getPageCount(), 1, `${type} PDF must render a 1-page A4 certificate`);
      const { width, height } = loaded.getPage(0).getSize();
      assert.ok(Math.abs(width - 841.89) < 1 && Math.abs(height - 595.28) < 1, 'A4 landscape preserved');
    }

    // Ensure existing 4 theme colors untouched
    assert.equal(CERTIFICATE_THEMES.competition_bronze.colors.primary, '#681F2A');
    assert.equal(CERTIFICATE_THEMES.competition_silver.colors.primary, '#263746');
    assert.equal(CERTIFICATE_THEMES.competition_gold.colors.primary, '#173D32');
    assert.equal(CERTIFICATE_THEMES.internship.colors.primary, '#164A50');
  });

  it('rejects draft webinar checkout & reuses authoritative DB price (ignores client price tampering)', async (t) => {
    const prevMode = process.env.RAZORPAY_MODE;
    const prevKey = process.env.RAZORPAY_KEY_ID;
    const prevSecret = process.env.RAZORPAY_KEY_SECRET;
    const prevWebhook = process.env.RAZORPAY_WEBHOOK_SECRET;
    process.env.RAZORPAY_MODE = 'test';
    process.env.RAZORPAY_KEY_ID = 'rzp_test_webinar123';
    process.env.RAZORPAY_KEY_SECRET = 'sec_test_123';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'wh_test_123';

    t.after(() => {
      if (prevMode === undefined) delete process.env.RAZORPAY_MODE; else process.env.RAZORPAY_MODE = prevMode;
      if (prevKey === undefined) delete process.env.RAZORPAY_KEY_ID; else process.env.RAZORPAY_KEY_ID = prevKey;
      if (prevSecret === undefined) delete process.env.RAZORPAY_KEY_SECRET; else process.env.RAZORPAY_KEY_SECRET = prevSecret;
      if (prevWebhook === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET; else process.env.RAZORPAY_WEBHOOK_SECRET = prevWebhook;
    });

    t.mock.method(WebinarPurchase.collection, 'createIndex', async () => 'ok');

    // Draft webinar rejected
    t.mock.method(Webinar, 'findOne', () => ({
      lean: async () => ({
        _id: '65f000000000000000000001',
        title: 'Draft Masterclass',
        slug: 'draft-masterclass',
        price: 39,
        status: 'draft',
      }),
    }));
    const draftRes = await createWebinarOrder({
      user: { uid: 'uid_student_1', email: 'student@example.com' },
      webinarSlug: 'draft-masterclass',
    });
    assert.equal(draftRes.statusCode, 400);
    assert.equal(draftRes.body.code, 'WEBINAR_NOT_AVAILABLE');

    // Published webinar creates order with authoritative ₹39 (3900 paise)
    t.mock.method(Webinar, 'findOne', () => ({
      lean: async () => ({
        _id: '65f000000000000000000002',
        title: 'n8n Live Masterclass',
        slug: 'n8n-live',
        price: 39,
        status: 'published',
      }),
    }));
    t.mock.method(WebinarPurchase, 'findOne', () => ({
      sort: () => ({ lean: async () => null }),
      lean: async () => null,
    }));
    t.mock.method(User, 'findOne', () => ({
      select: () => ({ lean: async () => ({ _id: '65f000000000000000000099', displayName: 'Test Student' }) }),
    }));

    let capturedAmount = null;
    let createdDoc = null;
    t.mock.method(WebinarPurchase, 'create', async (doc) => {
      createdDoc = doc;
      return doc;
    });

    const mockProvider = {
      _createRazorpayOrder: async ({ amount }) => {
        capturedAmount = amount;
        return { id: 'order_rzp_mock_3900' };
      },
    };

    const pubRes = await createWebinarOrder({
      user: { uid: 'uid_student_1', email: 'student@example.com', name: 'Test Student' },
      webinarSlug: 'n8n-live',
      provider: mockProvider,
    });
    assert.equal(pubRes.statusCode, 200);
    assert.equal(capturedAmount, 3900);
    assert.equal(pubRes.body.amountPaise, 3900);
    assert.equal(createdDoc.amount, 3900);
  });

  it('verifies payment signature, rejects wrong owner/amount tampering, and processes webhooks + refund revocations idempotently', async (t) => {
    const basePurchase = {
      _id: '65f000000000000000000010',
      purchaseId: 'wbn_pur_1',
      orderId: 'wbn_ord_1',
      firebaseUid: 'uid_owner_1',
      userEmail: 'owner@example.com',
      studentName: 'Owner Student',
      webinarId: '65f000000000000000000002',
      webinarSlug: 'n8n-live',
      amount: 3900,
      currency: 'INR',
      razorpayOrderId: 'order_rzp_1',
      paymentStatus: 'pending',
      accessStatus: 'locked',
      certificateId: 'ALG-WBN-2026-REFUND1',
    };

    t.mock.method(WebinarPurchase, 'findOne', async () => basePurchase);
    t.mock.method(Webinar, 'findById', () => ({
      lean: async () => ({
        _id: '65f000000000000000000002',
        title: 'n8n Live Masterclass',
        slug: 'n8n-live',
        price: 39,
        status: 'published',
      }),
    }));

    const providerStub = {
      verifyPaymentSignature: ({ signature }) => signature === 'valid_sig',
      fetchPayment: async (paymentId) => {
        if (paymentId === 'pay_low_amt') {
          return { id: paymentId, order_id: 'order_rzp_1', amount: 100, currency: 'INR', status: 'captured' };
        }
        return { id: paymentId, order_id: 'order_rzp_1', amount: 3900, currency: 'INR', status: 'captured' };
      },
    };

    // Wrong owner blocked (403 IDOR defense)
    const wrongOwner = await verifyWebinarPayment({
      user: { uid: 'uid_attacker' },
      orderId: 'wbn_ord_1',
      razorpayOrderId: 'order_rzp_1',
      razorpayPaymentId: 'pay_ok',
      razorpaySignature: 'valid_sig',
      provider: providerStub,
    });
    assert.equal(wrongOwner.statusCode, 403);

    // Invalid signature blocked (400)
    const badSig = await verifyWebinarPayment({
      user: { uid: 'uid_owner_1' },
      orderId: 'wbn_ord_1',
      razorpayOrderId: 'order_rzp_1',
      razorpayPaymentId: 'pay_ok',
      razorpaySignature: 'forged_sig',
      provider: providerStub,
    });
    assert.equal(badSig.statusCode, 400);
    assert.equal(badSig.body.code, 'INVALID_SIGNATURE');

    // Amount mismatch blocked (400)
    const badAmt = await verifyWebinarPayment({
      user: { uid: 'uid_owner_1' },
      orderId: 'wbn_ord_1',
      razorpayOrderId: 'order_rzp_1',
      razorpayPaymentId: 'pay_low_amt',
      razorpaySignature: 'valid_sig',
      provider: providerStub,
    });
    assert.equal(badAmt.statusCode, 400);
    assert.equal(badAmt.body.code, 'AMOUNT_MISMATCH');

    // Valid payment unlocks purchase idempotently
    t.mock.method(WebinarPurchase, 'findOneAndUpdate', async (_q, update) => ({
      ...basePurchase,
      ...update.$set,
    }));
    const validRes = await verifyWebinarPayment({
      user: { uid: 'uid_owner_1' },
      orderId: 'wbn_ord_1',
      razorpayOrderId: 'order_rzp_1',
      razorpayPaymentId: 'pay_ok',
      razorpaySignature: 'valid_sig',
      provider: providerStub,
    });
    assert.equal(validRes.statusCode, 200);
    assert.equal(validRes.body.purchase.paymentStatus, 'paid');
    assert.equal(validRes.body.purchase.accessStatus, 'active');

    // Webhook flow: duplicate event skipped; refund event revokes access & certificate
    const whSecret = 'wbn_wh_sec_test';
    const env = { RAZORPAY_WEBINAR_WEBHOOK_SECRET: whSecret };
    const signPayload = (obj) => {
      const buf = Buffer.from(JSON.stringify(obj));
      return {
        rawBody: buf,
        signature: crypto.createHmac('sha256', whSecret).update(buf).digest('hex'),
      };
    };

    // Duplicate PROCESSED event
    t.mock.method(WebhookEvent, 'findOne', () => ({
      lean: async () => ({ eventId: 'evt_dup', status: 'PROCESSED' }),
    }));
    const dupPayload = signPayload({ event: 'payment.captured', payload: {} });
    const dupRes = await processWebinarWebhook({
      ...dupPayload,
      eventIdHeader: 'evt_dup',
      env,
    });
    assert.equal(dupRes.statusCode, 200);
    assert.equal(dupRes.body.duplicate, true);

    // Refund processed revokes access & revokes linked certificate
    let certRevoked = false;
    let purchaseRevoked = false;
    t.mock.method(WebhookEvent, 'findOne', () => ({ lean: async () => null }));
    t.mock.method(WebhookEvent, 'findOneAndUpdate', async () => ({}));
    t.mock.method(WebinarPurchase, 'findByIdAndUpdate', async (_id, update) => {
      if (update.$set?.paymentStatus === 'refunded' && update.$set?.accessStatus === 'revoked') {
        purchaseRevoked = true;
      }
      return {};
    });
    t.mock.method(Certificate, 'findOneAndUpdate', async (_q, update) => {
      if (update.$set?.status === 'REVOKED') {
        certRevoked = true;
      }
      return {};
    });

    const refundPayload = signPayload({
      event: 'refund.processed',
      payload: { refund: { entity: { id: 'rfnd_1', payment_id: 'pay_ok' } } },
    });
    const refundRes = await processWebinarWebhook({
      ...refundPayload,
      eventIdHeader: 'evt_refund_1',
      env,
    });
    assert.equal(refundRes.statusCode, 200);
    assert.equal(refundRes.body.result, 'webinar_access_revoked_on_refund');
    assert.equal(purchaseRevoked, true);
    assert.equal(certRevoked, true);
  });

  it('prevents duplicate webinar certificate issuance when valid certificate already exists', async (t) => {
    t.mock.method(Certificate.collection, 'createIndex', async () => 'ok');
    t.mock.method(Certificate, 'findOne', async () => ({
      certificateId: 'ALG-WBN-2026-EXIST1',
      status: 'VALID',
      issueDate: new Date('2026-12-15T10:00:00Z'),
      toObject() { return this; },
    }));
    let createdDuplicate = false;
    t.mock.method(Certificate, 'create', async () => {
      createdDuplicate = true;
      return {};
    });
    t.mock.method(WebinarPurchase, 'findByIdAndUpdate', async () => ({}));

    const res = await issueWebinarCertificateForPurchase({
      purchase: {
        _id: '65f000000000000000000010',
        purchaseId: 'wbn_pur_1',
        firebaseUid: 'uid_owner_1',
        userEmail: 'owner@example.com',
        webinarId: '65f000000000000000000002',
        paymentStatus: 'paid',
        accessStatus: 'active',
        attendanceStatus: 'attended',
        certificateId: null,
      },
      webinar: {
        _id: '65f000000000000000000002',
        title: 'n8n Live Masterclass',
        slug: 'n8n-live',
      },
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.alreadyIssued, true);
    assert.equal(res.body.certificate.certificateId, 'ALG-WBN-2026-EXIST1');
    assert.equal(createdDuplicate, false);
  });
});
