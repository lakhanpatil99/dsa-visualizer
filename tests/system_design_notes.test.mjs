import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { EventEmitter } from 'events';

process.env.NODE_ENV = 'test';

import memoryStore from '../lib/memoryStore.js';
import { paymentProvider } from '../lib/payments/PaymentProvider.js';
import {
  SYSTEM_DESIGN_NOTES_PRODUCT_ID,
  getDigitalProduct,
  resolvePrivateAssetPath,
} from '../lib/payments/digitalProducts.js';
import {
  createDigitalProductOrder,
  verifyDigitalProductPayment,
  getDigitalProductStatus,
} from '../lib/payments/digitalProductService.js';
import {
  createSignedDownloadToken,
  verifySignedDownloadToken,
  authorizeProductDownload,
} from '../lib/payments/downloadAccess.js';
import { clearRateLimitBuckets } from '../lib/rateLimit.js';

import createOrderHandler from '../pages/api/payments/create-order.js';
import verifyHandler from '../pages/api/payments/verify.js';
import statusHandler from '../pages/api/payments/status.js';
import webhookHandler from '../pages/api/webhooks/razorpay.js';
import downloadHandler from '../pages/api/system-design-notes/download.js';

function createMockRes() {
  const res = new EventEmitter();
  res.statusCode = 200;
  res.headers = {};
  res.jsonData = null;
  res.bodyChunks = [];
  res.headersSent = false;
  res.setHeader = (k, v) => {
    res.headers[k.toLowerCase()] = v;
  };
  res.getHeader = (k) => res.headers[k.toLowerCase()];
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data) => {
    res.headersSent = true;
    res.jsonData = data;
    res.emit('finish');
    return res;
  };
  res.send = (data) => {
    res.headersSent = true;
    res.bodyChunks.push(Buffer.isBuffer(data) ? data : Buffer.from(String(data)));
    res.emit('finish');
    return res;
  };
  res.write = (chunk) => {
    res.headersSent = true;
    res.bodyChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    return true;
  };
  res.end = (chunk) => {
    if (chunk) res.write(chunk);
    res.headersSent = true;
    res.emit('finish');
    return res;
  };
  return res;
}

function createRawWebhookReq(payloadObj, secret, eventId = `evt_${Date.now()}`) {
  const rawString = JSON.stringify(payloadObj);
  const rawBuffer = Buffer.from(rawString, 'utf-8');
  const signature = crypto
    .createHmac('sha256', secret)
    .update(rawBuffer)
    .digest('hex');

  const req = new EventEmitter();
  req.method = 'POST';
  req.headers = {
    'x-razorpay-signature': signature,
    'x-razorpay-event-id': eventId,
  };
  process.nextTick(() => {
    req.emit('data', rawBuffer);
    req.emit('end');
  });
  return req;
}

describe('AlgoMania ₹15 Premium System Design Notes — Complete Security & Payment Suite', () => {
  const origEnv = { ...process.env };
  const origCreateProductOrder = paymentProvider.createProductOrder.bind(paymentProvider);
  const origFetchPayment = paymentProvider.fetchPayment.bind(paymentProvider);
  const origFetchOrderPayments = paymentProvider.fetchOrderPayments.bind(paymentProvider);

  const TEST_UID = 'uidnotes1';
  const TEST_AUTH = `Bearer mock-token-${TEST_UID}-verified-password`;
  const TEST_USER = { uid: TEST_UID, email: `${TEST_UID}@example.com`, name: 'Test Engineer' };

  beforeEach(() => {
    memoryStore.clear();
    clearRateLimitBuckets();
    process.env = { ...origEnv };
    process.env.NODE_ENV = 'test';
    process.env.RAZORPAY_MODE = 'test';
    process.env.RAZORPAY_KEY_ID = 'rzp_test_notesKey123456';
    process.env.RAZORPAY_KEY_SECRET = 'notes_secret_key_abcdef123456';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'notes_webhook_secret_123456';
    process.env.RAZORPAY_TEST_ALLOWED_UIDS = TEST_UID;
  });

  afterEach(() => {
    paymentProvider.createProductOrder = origCreateProductOrder;
    paymentProvider.fetchPayment = origFetchPayment;
    paymentProvider.fetchOrderPayments = origFetchOrderPayments;
    process.env = { ...origEnv };
  });

  // ── PDF Storage & Security Invariants ─────────────────────────────────────
  describe('Phase 2 — PDF Private Storage & Asset Security', () => {
    it('removes paid PDF from public/ and stores it exclusively in private-assets/', () => {
      const publicCopy = path.resolve(
        process.cwd(),
        'public',
        'AlgoMania_HighLoad_System_Design_Playbook_Vol2 (1).pdf'
      );
      const rootCopy = path.resolve(
        process.cwd(),
        'AlgoMania_HighLoad_System_Design_Playbook_Vol2 (1).pdf'
      );
      const privatePath = resolvePrivateAssetPath(SYSTEM_DESIGN_NOTES_PRODUCT_ID);

      assert.equal(fs.existsSync(publicCopy), false, 'Paid PDF must NEVER reside in public/');
      assert.equal(fs.existsSync(rootCopy), false, 'Duplicate PDF must NOT remain in repo root');
      assert.ok(privatePath && fs.existsSync(privatePath), 'Private PDF must exist in private-assets/');
    });

    it('enforces server-side product pricing at strictly 1500 paise (₹15 INR)', () => {
      const product = getDigitalProduct(SYSTEM_DESIGN_NOTES_PRODUCT_ID);
      assert.ok(product);
      assert.equal(product.amountPaise, 1500);
      assert.equal(product.amountInr, 15);
      assert.equal(product.currency, 'INR');
      assert.equal(product.downloadFilename, 'AlgoMania_System_Design_Playbook.pdf');
    });
  });

  // ── 1 & 2: Order Creation & Invalid Product ID ────────────────────────────
  describe('Scenario 1 & 2 — Order Creation (₹15) & Invalid Product ID', () => {
    it('1. creates a Razorpay order for strictly 1500 paise (₹15) and ignores any client-supplied amount', async () => {
      let capturedArgs = null;
      paymentProvider.createProductOrder = async (args) => {
        capturedArgs = args;
        return { id: 'order_rzp_1500_001', amount: args.amountPaise, currency: 'INR' };
      };

      const req = {
        method: 'POST',
        headers: { authorization: TEST_AUTH },
        body: {
          productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
          amount: 100, // Malicious client attempt: ₹1
          amountPaise: 100,
        },
      };
      const res = createMockRes();
      await createOrderHandler(req, res);

      assert.equal(res.statusCode, 200);
      assert.equal(res.jsonData.success, true);
      assert.equal(res.jsonData.amount, 1500);
      assert.equal(res.jsonData.currency, 'INR');
      assert.equal(res.jsonData.razorpayOrderId, 'order_rzp_1500_001');
      assert.equal(capturedArgs.amountPaise, 1500);

      const savedOrder = memoryStore.getPaymentOrder(res.jsonData.orderId);
      assert.equal(savedOrder.amountPaise, 1500);
      assert.equal(savedOrder.orderType, 'digital_product');
      assert.equal(savedOrder.productId, SYSTEM_DESIGN_NOTES_PRODUCT_ID);
    });

    it('2. rejects invalid product ID with 400 INVALID_PRODUCT_ID', async () => {
      const req = {
        method: 'POST',
        headers: { authorization: TEST_AUTH },
        body: { productId: '../../etc/passwd' },
      };
      const res = createMockRes();
      await createOrderHandler(req, res);

      assert.equal(res.statusCode, 400);
      assert.equal(res.jsonData.success, false);
      assert.equal(res.jsonData.code, 'INVALID_PRODUCT_ID');
    });
  });

  // ── 3 & 4: Incorrect Amount & Invalid Signature ───────────────────────────
  describe('Scenario 3 & 4 — Incorrect Payment Amount & Invalid Signature', () => {
    it('3. rejects payment verification when Razorpay reports incorrect amount (e.g. 100 paise instead of 1500)', async () => {
      paymentProvider.createProductOrder = async () => ({ id: 'order_amt_mismatch', amount: 1500 });
      const created = await createDigitalProductOrder({
        user: TEST_USER,
        productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        correlationId: 'corr_amt',
        isConnected: false,
      });

      const rzpOrderId = created.body.razorpayOrderId;
      const rzpPayId = 'pay_amt_mismatch';
      const validSig = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${rzpOrderId}|${rzpPayId}`)
        .digest('hex');

      paymentProvider.fetchPayment = async () => ({
        id: rzpPayId,
        order_id: rzpOrderId,
        amount: 100, // Wrong amount!
        currency: 'INR',
        status: 'captured',
      });

      const req = {
        method: 'POST',
        headers: { authorization: TEST_AUTH },
        body: {
          razorpay_order_id: rzpOrderId,
          razorpay_payment_id: rzpPayId,
          razorpay_signature: validSig,
          productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        },
      };
      const res = createMockRes();
      await verifyHandler(req, res);

      assert.equal(res.statusCode, 400);
      assert.equal(res.jsonData.success, false);
      assert.equal(res.jsonData.code, 'PAYMENT_VALIDATION_FAILED');
      const purchase = memoryStore.getProductPurchase(TEST_UID, SYSTEM_DESIGN_NOTES_PRODUCT_ID);
      assert.equal(purchase.entitlementStatus, 'LOCKED');
    });

    it('4. rejects payment verification when Razorpay signature is forged/invalid', async () => {
      paymentProvider.createProductOrder = async () => ({ id: 'order_bad_sig', amount: 1500 });
      const created = await createDigitalProductOrder({
        user: TEST_USER,
        productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        correlationId: 'corr_sig',
        isConnected: false,
      });

      const req = {
        method: 'POST',
        headers: { authorization: TEST_AUTH },
        body: {
          razorpay_order_id: created.body.razorpayOrderId,
          razorpay_payment_id: 'pay_forged_123',
          razorpay_signature: '0'.repeat(64),
          productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        },
      };
      const res = createMockRes();
      await verifyHandler(req, res);

      assert.equal(res.statusCode, 400);
      assert.equal(res.jsonData.code, 'INVALID_SIGNATURE');
      const purchase = memoryStore.getProductPurchase(TEST_UID, SYSTEM_DESIGN_NOTES_PRODUCT_ID);
      assert.equal(purchase.entitlementStatus, 'LOCKED');
    });
  });

  // ── 5, 6, 7, 8: Success, Cancellation, Failure, Pending ───────────────────
  describe('Scenarios 5, 6, 7, 8 — Payment Success, Cancellation, Failure & Pending', () => {
    it('5. unlocks entitlement only after valid server-side verification for ₹15', async () => {
      paymentProvider.createProductOrder = async () => ({ id: 'order_ok_001', amount: 1500 });
      const created = await createDigitalProductOrder({
        user: TEST_USER,
        productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        correlationId: 'corr_ok',
        isConnected: false,
      });

      const rzpOrderId = created.body.razorpayOrderId;
      const rzpPayId = 'pay_ok_001';
      const sig = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${rzpOrderId}|${rzpPayId}`)
        .digest('hex');

      paymentProvider.fetchPayment = async () => ({
        id: rzpPayId,
        order_id: rzpOrderId,
        amount: 1500,
        currency: 'INR',
        status: 'captured',
      });

      const req = {
        method: 'POST',
        headers: { authorization: TEST_AUTH },
        body: {
          razorpay_order_id: rzpOrderId,
          razorpay_payment_id: rzpPayId,
          razorpay_signature: sig,
          productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        },
      };
      const res = createMockRes();
      await verifyHandler(req, res);

      assert.equal(res.statusCode, 200);
      assert.equal(res.jsonData.success, true);
      assert.equal(res.jsonData.unlocked, true);
      assert.equal(res.jsonData.purchase.entitlementStatus, 'UNLOCKED');
      assert.equal(res.jsonData.purchase.paymentStatus, 'PAID_VERIFIED');
    });

    it('6. keeps product locked when user cancels checkout before completing payment', async () => {
      paymentProvider.createProductOrder = async () => ({ id: 'order_cancel_001', amount: 1500 });
      await createDigitalProductOrder({
        user: TEST_USER,
        productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        correlationId: 'corr_cancel',
        isConnected: false,
      });

      paymentProvider.fetchOrderPayments = async () => ({ items: [] });

      const statusReq = {
        method: 'GET',
        headers: { authorization: TEST_AUTH },
        query: { productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID },
      };
      const statusRes = createMockRes();
      await statusHandler(statusReq, statusRes);

      assert.equal(statusRes.statusCode, 200);
      assert.equal(statusRes.jsonData.unlocked, false);
      assert.equal(statusRes.jsonData.entitlementStatus, 'LOCKED');
    });

    it('7. records payment.failed webhook and keeps product locked', async () => {
      paymentProvider.createProductOrder = async () => ({ id: 'order_fail_001', amount: 1500 });
      await createDigitalProductOrder({
        user: TEST_USER,
        productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        correlationId: 'corr_fail',
        isConnected: false,
      });

      const req = createRawWebhookReq(
        {
          event: 'payment.failed',
          payload: {
            payment: {
              entity: {
                id: 'pay_failed_001',
                order_id: 'order_fail_001',
                error_description: 'Insufficient funds',
              },
            },
          },
        },
        process.env.RAZORPAY_WEBHOOK_SECRET,
        'evt_fail_001'
      );
      const res = createMockRes();
      await webhookHandler(req, res);

      assert.equal(res.statusCode, 200);
      assert.equal(res.jsonData.result, 'marked_failed');
      const purchase = memoryStore.getProductPurchase(TEST_UID, SYSTEM_DESIGN_NOTES_PRODUCT_ID);
      assert.equal(purchase.entitlementStatus, 'LOCKED');
      assert.equal(purchase.paymentStatus, 'FAILED');
    });

    it('8. never unlocks while payment remains in authorized/pending state', async () => {
      paymentProvider.createProductOrder = async () => ({ id: 'order_pend_001', amount: 1500 });
      const created = await createDigitalProductOrder({
        user: TEST_USER,
        productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        correlationId: 'corr_pend',
        isConnected: false,
      });

      const rzpOrderId = created.body.razorpayOrderId;
      const rzpPayId = 'pay_pend_001';
      const sig = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${rzpOrderId}|${rzpPayId}`)
        .digest('hex');

      paymentProvider.fetchPayment = async () => ({
        id: rzpPayId,
        order_id: rzpOrderId,
        amount: 1500,
        currency: 'INR',
        status: 'authorized',
      });

      const order = memoryStore.getPaymentOrder(created.body.orderId);
      const result = await verifyDigitalProductPayment({
        user: TEST_USER,
        paymentOrder: order,
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: rzpPayId,
        razorpay_signature: sig,
        productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        isConnected: false,
      });

      assert.equal(result.statusCode, 202);
      assert.equal(result.body.code, 'PAYMENT_PENDING');
      const purchase = memoryStore.getProductPurchase(TEST_UID, SYSTEM_DESIGN_NOTES_PRODUCT_ID);
      assert.equal(purchase.entitlementStatus, 'LOCKED');
    });
  });

  // ── 9, 10, 11, 12: Idempotency, Network Recovery, Already Purchased ───────
  describe('Scenarios 9, 10, 11, 12 — Idempotency, Webhooks, Recovery & Already Purchased', () => {
    it('9. handles duplicate verification requests idempotently without duplicate entitlement', async () => {
      paymentProvider.createProductOrder = async () => ({ id: 'order_dup_001', amount: 1500 });
      const created = await createDigitalProductOrder({
        user: TEST_USER,
        productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        correlationId: 'corr_dup',
        isConnected: false,
      });

      const rzpOrderId = created.body.razorpayOrderId;
      const rzpPayId = 'pay_dup_001';
      const sig = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${rzpOrderId}|${rzpPayId}`)
        .digest('hex');

      paymentProvider.fetchPayment = async () => ({
        id: rzpPayId,
        order_id: rzpOrderId,
        amount: 1500,
        currency: 'INR',
        status: 'captured',
      });

      const body = {
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: rzpPayId,
        razorpay_signature: sig,
        productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
      };

      const res1 = createMockRes();
      await verifyHandler({ method: 'POST', headers: { authorization: TEST_AUTH }, body }, res1);
      assert.equal(res1.statusCode, 200);
      assert.equal(res1.jsonData.unlocked, true);

      const res2 = createMockRes();
      await verifyHandler({ method: 'POST', headers: { authorization: TEST_AUTH }, body }, res2);
      assert.equal(res2.statusCode, 200);
      assert.equal(res2.jsonData.alreadyVerified, true);
      assert.equal(res2.jsonData.unlocked, true);
      assert.equal(memoryStore.productPurchases.size, 1);
    });

    it('10. processes repeated payment.captured webhook events idempotently', async () => {
      paymentProvider.createProductOrder = async () => ({ id: 'order_wh_001', amount: 1500 });
      await createDigitalProductOrder({
        user: TEST_USER,
        productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        correlationId: 'corr_wh',
        isConnected: false,
      });

      const payload = {
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'pay_wh_001',
              order_id: 'order_wh_001',
              amount: 1500,
              currency: 'INR',
              status: 'captured',
            },
          },
        },
      };

      const res1 = createMockRes();
      await webhookHandler(
        createRawWebhookReq(payload, process.env.RAZORPAY_WEBHOOK_SECRET, 'evt_wh_dup_1'),
        res1
      );
      assert.equal(res1.statusCode, 200);
      assert.equal(res1.jsonData.result, 'captured_and_verified');

      const res2 = createMockRes();
      await webhookHandler(
        createRawWebhookReq(payload, process.env.RAZORPAY_WEBHOOK_SECRET, 'evt_wh_dup_1'),
        res2
      );
      assert.equal(res2.statusCode, 200);
      assert.match(res2.jsonData.message, /Duplicate event/);

      const purchase = memoryStore.getProductPurchase(TEST_UID, SYSTEM_DESIGN_NOTES_PRODUCT_ID);
      assert.equal(purchase.entitlementStatus, 'UNLOCKED');
    });

    it('11. recovers from network interruption during verification via /api/payments/status reconciliation', async () => {
      paymentProvider.createProductOrder = async () => ({ id: 'order_net_001', amount: 1500 });
      const created = await createDigitalProductOrder({
        user: TEST_USER,
        productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        correlationId: 'corr_net',
        isConnected: false,
      });

      const rzpOrderId = created.body.razorpayOrderId;
      const rzpPayId = 'pay_net_001';
      const sig = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${rzpOrderId}|${rzpPayId}`)
        .digest('hex');

      // Simulate transient upstream outage during initial verify
      paymentProvider.fetchPayment = async () => {
        throw new Error('ECONNRESET');
      };

      const verifyRes = createMockRes();
      await verifyHandler(
        {
          method: 'POST',
          headers: { authorization: TEST_AUTH },
          body: {
            razorpay_order_id: rzpOrderId,
            razorpay_payment_id: rzpPayId,
            razorpay_signature: sig,
            productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
          },
        },
        verifyRes
      );
      assert.equal(verifyRes.statusCode, 502);
      assert.equal(verifyRes.jsonData.code, 'VERIFICATION_PENDING');

      // Now connectivity recovers and /api/payments/status reconciles with Razorpay
      paymentProvider.fetchPayment = async () => ({
        id: rzpPayId,
        order_id: rzpOrderId,
        amount: 1500,
        currency: 'INR',
        status: 'captured',
        created_at: Math.floor(Date.now() / 1000),
      });

      const statusRes = createMockRes();
      await statusHandler(
        {
          method: 'GET',
          headers: { authorization: TEST_AUTH },
          query: { productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID },
        },
        statusRes
      );

      assert.equal(statusRes.statusCode, 200);
      assert.equal(statusRes.jsonData.unlocked, true);
      assert.equal(statusRes.jsonData.reconciledFromApi, true);
    });

    it('12. blocks duplicate purchase when user has already unlocked the playbook', async () => {
      memoryStore.saveProductPurchase({
        purchaseId: 'pur_existing_1',
        firebaseUid: TEST_UID,
        userEmail: TEST_USER.email,
        productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        orderId: 'ord_existing_1',
        razorpayOrderId: 'order_existing_1',
        razorpayPaymentId: 'pay_existing_1',
        amountPaise: 1500,
        currency: 'INR',
        paymentStatus: 'PAID_VERIFIED',
        entitlementStatus: 'UNLOCKED',
        unlockedAt: new Date(),
      });

      let razorpayCalled = false;
      paymentProvider.createProductOrder = async () => {
        razorpayCalled = true;
        return { id: 'should_not_create' };
      };

      const res = createMockRes();
      await createOrderHandler(
        {
          method: 'POST',
          headers: { authorization: TEST_AUTH },
          body: { productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID },
        },
        res
      );

      assert.equal(res.statusCode, 409);
      assert.equal(res.jsonData.code, 'ALREADY_PURCHASED');
      assert.equal(res.jsonData.unlocked, true);
      assert.equal(razorpayCalled, false, 'Must never charge an already-entitled customer again');
    });
  });

  // ── 13, 14, 15, 16, 17: Secure Download, Refund Revocation, Missing PDF, Expiry ──
  describe('Scenarios 13–17 — Secure Download, Refunds, Missing PDF & Token Expiry', () => {
    it('13. rejects unauthenticated and non-purchasing users from downloading PDF', async () => {
      const resNoAuth = createMockRes();
      await downloadHandler({ method: 'GET', headers: {}, query: {} }, resNoAuth);
      assert.equal(resNoAuth.statusCode, 401);

      const resUnpaid = createMockRes();
      await downloadHandler(
        { method: 'GET', headers: { authorization: TEST_AUTH }, query: {} },
        resUnpaid
      );
      assert.equal(resUnpaid.statusCode, 403);
      assert.equal(resUnpaid.jsonData.code, 'ENTITLEMENT_REQUIRED');
    });

    it('14. streams the private PDF for verified purchasers and allows re-downloads', async () => {
      memoryStore.saveProductPurchase({
        purchaseId: 'pur_dl_1',
        firebaseUid: TEST_UID,
        userEmail: TEST_USER.email,
        productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        orderId: 'ord_dl_1',
        razorpayOrderId: 'order_dl_1',
        razorpayPaymentId: 'pay_dl_1',
        amountPaise: 1500,
        currency: 'INR',
        paymentStatus: 'PAID_VERIFIED',
        entitlementStatus: 'UNLOCKED',
        unlockedAt: new Date(),
      });

      const res1 = createMockRes();
      const finished1 = new Promise((resolve) => res1.on('finish', resolve));
      await downloadHandler({ method: 'GET', headers: { authorization: TEST_AUTH }, query: {} }, res1);
      await finished1;

      assert.equal(res1.statusCode, 200);
      assert.equal(res1.getHeader('content-type'), 'application/pdf');
      assert.equal(
        res1.getHeader('content-disposition'),
        'attachment; filename="AlgoMania_System_Design_Playbook.pdf"'
      );
      const pdfBytes1 = Buffer.concat(res1.bodyChunks);
      assert.ok(pdfBytes1.subarray(0, 5).toString('utf-8').startsWith('%PDF-'));

      // Re-download without paying again
      const res2 = createMockRes();
      const finished2 = new Promise((resolve) => res2.on('finish', resolve));
      await downloadHandler({ method: 'GET', headers: { authorization: TEST_AUTH }, query: {} }, res2);
      await finished2;
      assert.equal(res2.statusCode, 200);

      const purchase = memoryStore.getProductPurchase(TEST_UID, SYSTEM_DESIGN_NOTES_PRODUCT_ID);
      assert.equal(purchase.downloadCount, 2);
    });

    it('15. revokes entitlement and blocks download upon verified refund/reversal webhook', async () => {
      memoryStore.savePaymentOrder({
        orderId: 'ord_ref_1',
        applicationId: 'pur_ref_1',
        orderType: 'digital_product',
        productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        purchaseId: 'pur_ref_1',
        firebaseUid: TEST_UID,
        userEmail: TEST_USER.email,
        razorpayOrderId: 'order_ref_1',
        razorpayPaymentId: 'pay_ref_1',
        amountPaise: 1500,
        currency: 'INR',
        paymentMode: 'test',
        status: 'CAPTURED',
        verificationStatus: 'FULLY_VERIFIED',
      });
      memoryStore.saveProductPurchase({
        purchaseId: 'pur_ref_1',
        firebaseUid: TEST_UID,
        userEmail: TEST_USER.email,
        productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        orderId: 'ord_ref_1',
        razorpayOrderId: 'order_ref_1',
        razorpayPaymentId: 'pay_ref_1',
        amountPaise: 1500,
        currency: 'INR',
        paymentStatus: 'PAID_VERIFIED',
        entitlementStatus: 'UNLOCKED',
        unlockedAt: new Date(),
      });

      const whRes = createMockRes();
      await webhookHandler(
        createRawWebhookReq(
          {
            event: 'refund.processed',
            payload: {
              refund: {
                entity: {
                  id: 'rfnd_001',
                  payment_id: 'pay_ref_1',
                  amount: 1500,
                  status: 'processed',
                },
              },
            },
          },
          process.env.RAZORPAY_WEBHOOK_SECRET,
          'evt_refund_001'
        ),
        whRes
      );
      assert.equal(whRes.statusCode, 200);
      assert.equal(whRes.jsonData.result, 'refunded_and_revoked');

      const dlRes = createMockRes();
      await downloadHandler(
        { method: 'GET', headers: { authorization: TEST_AUTH }, query: {} },
        dlRes
      );
      assert.equal(dlRes.statusCode, 403);
      assert.equal(dlRes.jsonData.code, 'ENTITLEMENT_REVOKED');

      const stRes = createMockRes();
      await statusHandler(
        { method: 'GET', headers: { authorization: TEST_AUTH }, query: { productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID } },
        stRes
      );
      assert.equal(stRes.jsonData.unlocked, false);
      assert.equal(stRes.jsonData.entitlementStatus, 'REVOKED');
    });

    it('16. returns clean 500 error without leaking paths when private PDF is missing', async () => {
      memoryStore.saveProductPurchase({
        purchaseId: 'pur_miss_1',
        firebaseUid: TEST_UID,
        userEmail: TEST_USER.email,
        productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        orderId: 'ord_miss_1',
        amountPaise: 1500,
        currency: 'INR',
        paymentStatus: 'PAID_VERIFIED',
        entitlementStatus: 'UNLOCKED',
      });

      const result = await authorizeProductDownload({
        uid: TEST_UID,
        productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        isConnected: false,
        assetPathOverride: path.resolve(process.cwd(), 'private-assets', 'non_existent_file.pdf'),
      });

      assert.equal(result.authorized, false);
      assert.equal(result.statusCode, 500);
      assert.equal(result.code, 'PDF_ASSET_UNAVAILABLE');
      assert.ok(!result.message.includes('private-assets'), 'Must not leak private storage path');
    });

    it('17. rejects expired short-lived download URLs with 410 DOWNLOAD_URL_EXPIRED', async () => {
      memoryStore.saveProductPurchase({
        purchaseId: 'pur_exp_1',
        firebaseUid: TEST_UID,
        userEmail: TEST_USER.email,
        productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        orderId: 'ord_exp_1',
        amountPaise: 1500,
        currency: 'INR',
        paymentStatus: 'PAID_VERIFIED',
        entitlementStatus: 'UNLOCKED',
      });

      // Issue token already in the past
      const expiredToken = createSignedDownloadToken({
        uid: TEST_UID,
        productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        ttlSeconds: 60,
        nowMs: Date.now() - 120_000,
      });

      const verified = verifySignedDownloadToken(expiredToken);
      assert.equal(verified.valid, false);
      assert.equal(verified.code, 'DOWNLOAD_URL_EXPIRED');

      const res = createMockRes();
      await downloadHandler(
        { method: 'GET', headers: {}, query: { dl: expiredToken } },
        res
      );
      assert.equal(res.statusCode, 410);
      assert.equal(res.jsonData.code, 'DOWNLOAD_URL_EXPIRED');
    });
  });

  // ── UI & Regression Contract Checks ───────────────────────────────────────
  describe('UI Contract & Regression Protection', () => {
    it('verifies System Design Notes page & success modal contain protected reading UI without user-facing PDF downloads', () => {
      const pageSrc = fs.readFileSync(path.resolve('pages/system-design-notes.js'), 'utf-8');
      const modalSrc = fs.readFileSync(
        path.resolve('src/components/notes/NotesPurchaseSuccessModal.js'),
        'utf-8'
      );
      const readerSrc = fs.readFileSync(
        path.resolve('src/components/notes/UnlockedPdfReader.js'),
        'utf-8'
      );
      const watermarkSrc = fs.readFileSync(
        path.resolve('src/components/notes/DynamicWatermarkLayer.js'),
        'utf-8'
      );
      const warnSrc = fs.readFileSync(
        path.resolve('src/components/notes/ReaderProtectionModal.js'),
        'utf-8'
      );

      assert.ok(pageSrc.includes('Master System Design Playbook'));
      assert.ok(pageSrc.includes('Unlock Premium Notes – ₹15'));
      assert.ok(pageSrc.includes('Open Protected Reader'));
      assert.ok(!pageSrc.includes('Download PDF'));
      assert.ok(!pageSrc.includes('anchor.download'));
      assert.ok(pageSrc.includes('PlaybookPreviewViewer'));

      assert.ok(modalSrc.includes('Congratulations!'));
      assert.ok(modalSrc.includes('Your Complete System Design Playbook Is Unlocked!'));
      assert.ok(modalSrc.includes('Thank you for choosing AlgoMania.'));
      assert.ok(modalSrc.includes('Your purchase was successfully verified.'));
      assert.ok(modalSrc.includes('Open Protected Reader'));
      assert.ok(!modalSrc.includes('Download Complete PDF'));
      assert.ok(modalSrc.includes('Explore All Chapters'));
      assert.ok(modalSrc.includes('Continue Learning'));
      assert.ok(modalSrc.includes('prefers-reduced-motion: reduce'));

      // Protected reader, dynamic watermarks & deterrent modals
      assert.ok(!readerSrc.includes('Download Complete PDF'));
      assert.ok(!readerSrc.includes('Download PDF Instead'));
      assert.ok(!readerSrc.includes('fallbackBlobUrl'));
      assert.ok(readerSrc.includes('Protected Document'));
      assert.ok(readerSrc.includes('Payment Verified'));
      assert.ok(readerSrc.includes('Protected digital edition • Personal reading access'));
      assert.ok(readerSrc.includes('DynamicWatermarkLayer'));
      assert.ok(readerSrc.includes('ReaderProtectionModal'));
      assert.ok(watermarkSrc.includes('ALGOMANIA • PREMIUM ACCESS'));
      assert.ok(watermarkSrc.includes('LICENSED READING COPY • DO NOT REDISTRIBUTE'));
      assert.ok(warnSrc.includes('Protected Document'));
      assert.ok(warnSrc.includes('Premium Content Protection'));
      assert.ok(warnSrc.includes('Continue Reading'));
      assert.ok(warnSrc.includes('Return to Reader'));
    });

    it('verifies ONLY pages 1–3 preview images exist in public/previews and NO locked pages (4–40) are exposed', () => {
      const previewsDir = path.resolve('public', 'previews', 'system-design-notes');
      assert.ok(fs.existsSync(previewsDir), 'Preview directory must exist');

      const files = fs.readdirSync(previewsDir).sort();
      assert.deepEqual(files, ['page-1.png', 'page-2.png', 'page-3.png']);

      for (const file of files) {
        const buf = fs.readFileSync(path.join(previewsDir, file));
        // PNG magic header check
        assert.equal(buf.subarray(0, 4).toString('hex'), '89504e47');
        assert.ok(buf.length > 50_000, `${file} should be high-resolution readable PNG`);
      }
    });

    it('verifies PlaybookPreviewViewer enforces 3-page limit and decorative locked placeholders', () => {
      const previewSrc = fs.readFileSync(
        path.resolve('src/components/notes/PlaybookPreviewViewer.js'),
        'utf-8'
      );
      const readerSrc = fs.readFileSync(
        path.resolve('src/components/notes/UnlockedPdfReader.js'),
        'utf-8'
      );

      assert.ok(previewSrc.includes('PREVIEW THE PLAYBOOK'));
      assert.ok(previewSrc.includes('FREE PREVIEW'));
      assert.ok(previewSrc.includes('LOCKED PREMIUM CONTENT'));
      assert.ok(previewSrc.includes('40 Pages | 10 Chapters | 35+ Q&amp;As'));
      assert.ok(previewSrc.includes('Unlock All Pages – ₹15'));
      assert.ok(previewSrc.includes('Math.min(3, p + 1)'));
      assert.ok(!previewSrc.includes('page-4.png'));
      assert.ok(readerSrc.includes('/api/system-design-notes/download'));
      assert.ok(readerSrc.includes('&inline=1'));
    });

    it('verifies inline reader route still enforces entitlement and rejects unauthenticated users', async () => {
      const resUnauth = createMockRes();
      await downloadHandler({ method: 'GET', headers: {}, query: { inline: '1' } }, resUnauth);
      assert.equal(resUnauth.statusCode, 401);

      const resNoPurchase = createMockRes();
      await downloadHandler(
        { method: 'GET', headers: { authorization: TEST_AUTH }, query: { inline: '1' } },
        resNoPurchase
      );
      assert.equal(resNoPurchase.statusCode, 403);
      assert.equal(resNoPurchase.jsonData.code, 'ENTITLEMENT_REQUIRED');
    });

    it('verifies unlocked purchaser can stream inline PDF for 40-page reader with Content-Disposition inline', async () => {
      memoryStore.saveProductPurchase({
        purchaseId: 'pur_inline_1',
        firebaseUid: TEST_UID,
        userEmail: TEST_USER.email,
        productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
        orderId: 'ord_inline_1',
        razorpayOrderId: 'order_inline_1',
        razorpayPaymentId: 'pay_inline_1',
        amountPaise: 1500,
        currency: 'INR',
        paymentStatus: 'PAID_VERIFIED',
        entitlementStatus: 'UNLOCKED',
        unlockedAt: new Date(),
      });

      const res = createMockRes();
      const finished = new Promise((resolve) => res.on('finish', resolve));
      await downloadHandler(
        { method: 'GET', headers: { authorization: TEST_AUTH }, query: { inline: '1' } },
        res
      );
      await finished;

      assert.equal(res.statusCode, 200);
      assert.equal(res.getHeader('content-type'), 'application/pdf');
      assert.equal(
        res.getHeader('content-disposition'),
        'inline; filename="AlgoMania_System_Design_Playbook.pdf"'
      );
    });

    it('verifies production DB fail-closed 503 guard exists in download endpoint', () => {
      const downloadSrc = fs.readFileSync(
        path.resolve('pages/api/system-design-notes/download.js'),
        'utf-8'
      );
      assert.ok(downloadSrc.includes("process.env.NODE_ENV === 'production'"));
      assert.ok(downloadSrc.includes('503'));
    });

    it('verifies PaymentProvider bounded timeouts and frontend 25s order timeout + status recovery UX', () => {
      const providerSrc = fs.readFileSync(path.resolve('lib/payments/PaymentProvider.js'), 'utf-8');
      const pageSrc = fs.readFileSync(path.resolve('pages/system-design-notes.js'), 'utf-8');
      const previewSrc = fs.readFileSync(
        path.resolve('src/components/notes/PlaybookPreviewViewer.js'),
        'utf-8'
      );
      const scrollCtrlSrc = fs.readFileSync(
        path.resolve('src/components/notes/ReaderScrollControls.js'),
        'utf-8'
      );

      assert.ok(providerSrc.includes('_withTimeout'));
      assert.ok(providerSrc.includes('12000'));
      assert.ok(pageSrc.includes('25000'));
      assert.ok(pageSrc.includes('Check Payment Status'));
      assert.ok(pageSrc.includes('res.status === 401') || pageSrc.includes('orderRes.status === 401'));
      assert.ok(previewSrc.includes('Enjoying the preview?'));
      assert.ok(previewSrc.includes('Unlock all 40 pages with a one-time payment of ₹15.'));
      assert.ok(previewSrc.includes('ReaderScrollControls'));
      assert.ok(scrollCtrlSrc.includes('reader-scroll-up'));
      assert.ok(scrollCtrlSrc.includes('reader-scroll-down'));
      assert.ok(!scrollCtrlSrc.includes('reader-scroll-top'));
      assert.ok(!scrollCtrlSrc.includes('reader-scroll-bottom'));

      const unlockedSrc = fs.readFileSync(
        path.resolve('src/components/notes/UnlockedPdfReader.js'),
        'utf-8'
      );
      assert.ok(unlockedSrc.includes('ReaderScrollControls'));
      assert.ok(unlockedSrc.includes('relative shrink-0 shadow-2xl'));
      assert.ok(previewSrc.includes('flex-1 min-h-0 flex flex-col'));
    });
  });
});
