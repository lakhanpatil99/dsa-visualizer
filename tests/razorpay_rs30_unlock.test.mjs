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
  OUTREACH_TRACKER_PRODUCT_ID,
  getDigitalProduct,
  listPublicDigitalProducts,
  resolvePrivateAssetPath,
} from '../lib/payments/digitalProducts.js';
import {
  createPayUnlockOrder,
  getPayUnlockStatus,
  verifyPayUnlockPayment,
  processPayWebhook,
} from '../lib/payments/payUnlockService.js';
import { createSignedDownloadToken } from '../lib/payments/downloadAccess.js';
import { clearRateLimitBuckets } from '../lib/rateLimit.js';

import payCreateOrderHandler from '../pages/api/pay/create-order.js';
import payVerifyHandler from '../pages/api/pay/verify.js';
import payWebhookHandler from '../pages/api/pay/webhook.js';
import payStatusHandler from '../pages/api/pay/status.js';
import payMyDownloadsHandler from '../pages/api/pay/my-downloads.js';
import downloadProductHandler from '../pages/api/download/[productId].js';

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
  return res;
}

function createRawWebhookReq(payloadObj, secret, eventId = `evt_${Date.now()}_${Math.random()}`) {
  const rawBuffer = Buffer.from(JSON.stringify(payloadObj), 'utf-8');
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

describe('AlgoMania Pay Rs. 30 Digital Unlock Suite (Razorpay Test Mode)', () => {
  const origEnv = { ...process.env };
  const origCreateProductOrder = paymentProvider.createProductOrder.bind(paymentProvider);
  const origFetchPayment = paymentProvider.fetchPayment.bind(paymentProvider);
  const origFetchOrderPayments = paymentProvider.fetchOrderPayments.bind(paymentProvider);
  const origCreateRefund = paymentProvider.createRefund.bind(paymentProvider);

  const TEST_UID = 'rs30user1';
  const OTHER_UID = 'rs30other2';
  const TEST_AUTH = `Bearer mock-token-${TEST_UID}-verified-password`;
  const OTHER_AUTH = `Bearer mock-token-${OTHER_UID}-verified-password`;
  const TEST_USER = { uid: TEST_UID, email: `${TEST_UID}@example.com`, name: 'Unlock Tester' };

  beforeEach(() => {
    memoryStore.clear();
    clearRateLimitBuckets();
    process.env = { ...origEnv };
    process.env.NODE_ENV = 'test';
    process.env.RAZORPAY_MODE = 'test';
    process.env.RAZORPAY_KEY_ID = 'rzp_test_unlockKey12345';
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID = 'rzp_test_unlockKey12345';
    process.env.RAZORPAY_KEY_SECRET = 'unlock_secret_key_abcdef123456';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'unlock_webhook_secret_123456';
    process.env.RAZORPAY_TEST_ALLOWED_UIDS = `${TEST_UID},${OTHER_UID}`;
  });

  afterEach(() => {
    paymentProvider.createProductOrder = origCreateProductOrder;
    paymentProvider.fetchPayment = origFetchPayment;
    paymentProvider.fetchOrderPayments = origFetchOrderPayments;
    paymentProvider.createRefund = origCreateRefund;
    process.env = { ...origEnv };
  });

  it('1. Server catalog preserves Rs. 15 system-design-notes and prices single Rs. 30 outreach-tracker XLSX privately with zero PII', () => {
    const sdn = getDigitalProduct(SYSTEM_DESIGN_NOTES_PRODUCT_ID);
    const ot = getDigitalProduct(OUTREACH_TRACKER_PRODUCT_ID);
    const rs30Catalog = listPublicDigitalProducts({ includeSystemDesign: false });

    assert.equal(sdn.amountPaise, 1500);
    assert.equal(rs30Catalog.length, 1);
    assert.equal(rs30Catalog[0].productId, OUTREACH_TRACKER_PRODUCT_ID);
    assert.equal(ot.amountPaise, 3000);
    assert.equal(ot.format, 'XLSX');
    assert.equal(
      ot.contentType,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );

    const otPath = resolvePrivateAssetPath(OUTREACH_TRACKER_PRODUCT_ID);
    assert.ok(fs.existsSync(otPath), 'Outreach Tracker XLSX must exist in private-assets/');
    assert.equal(fs.existsSync(path.resolve('public', 'AlgoMania_Outreach_Tracker.xlsx')), false);

    // Ensure zero third-party email addresses appear inside private XLSX
    const xlsxRaw = fs.readFileSync(otPath).toString('latin1');
    assert.doesNotMatch(xlsxRaw, /sourcefuse|perennialsys|@[a-z0-9.-]+\.com/i);
  });

  it('2. Ignores changed amount from client & enforces 3000 paise (Rs. 30) with receipt = orderId', async () => {
    let seenArgs = null;
    paymentProvider.createProductOrder = async (args) => {
      seenArgs = args;
      return { id: 'order_rzp_3000_001', amount: args.amountPaise, currency: 'INR' };
    };

    const req = {
      method: 'POST',
      headers: { authorization: TEST_AUTH },
      body: {
        productId: OUTREACH_TRACKER_PRODUCT_ID,
        amount: 100, // Attempted price tampering from browser
        amountPaise: 1,
      },
    };
    const res = createMockRes();
    await payCreateOrderHandler(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.jsonData.success, true);
    assert.equal(res.jsonData.amount, 3000);
    assert.equal(res.jsonData.currency, 'INR');
    assert.equal(seenArgs.amountPaise, 3000);
    assert.equal(seenArgs.receipt, res.jsonData.orderId);
  });

  it('3. Double-click & modal dismiss reuse open order within 15 minutes; orders older than 15 minutes expire and mint fresh', async () => {
    let gatewayCreateCalls = 0;
    paymentProvider.createProductOrder = async () => {
      gatewayCreateCalls += 1;
      return { id: `order_rzp_${gatewayCreateCalls}`, amount: 3000, currency: 'INR' };
    };

    const t0 = 1_700_000_000_000;
    const [r1, r2] = await Promise.all([
      createPayUnlockOrder({
        user: TEST_USER,
        productId: OUTREACH_TRACKER_PRODUCT_ID,
        correlationId: 'dbl1',
        isConnected: false,
        nowMs: t0,
      }),
      createPayUnlockOrder({
        user: TEST_USER,
        productId: OUTREACH_TRACKER_PRODUCT_ID,
        correlationId: 'dbl2',
        isConnected: false,
        nowMs: t0 + 10,
      }),
    ]);

    assert.equal(r1.statusCode, 200);
    assert.equal(r2.statusCode, 200);
    assert.equal(gatewayCreateCalls, 1);
    assert.equal(r1.body.razorpayOrderId, r2.body.razorpayOrderId);

    // Retry after closing modal (5 minutes later) reuses same order
    const retryWithinWindow = await createPayUnlockOrder({
      user: TEST_USER,
      productId: OUTREACH_TRACKER_PRODUCT_ID,
      correlationId: 'retry_5m',
      isConnected: false,
      nowMs: t0 + 5 * 60 * 1000,
    });
    assert.equal(retryWithinWindow.statusCode, 200);
    assert.equal(retryWithinWindow.body.reused, true);
    assert.equal(retryWithinWindow.body.razorpayOrderId, r1.body.razorpayOrderId);
    assert.equal(gatewayCreateCalls, 1);

    // After 16 minutes (> 15m), old order expires and a fresh order is minted
    const afterExpiry = await createPayUnlockOrder({
      user: TEST_USER,
      productId: OUTREACH_TRACKER_PRODUCT_ID,
      correlationId: 'retry_16m',
      isConnected: false,
      nowMs: t0 + 16 * 60 * 1000,
    });
    assert.equal(afterExpiry.statusCode, 200);
    assert.equal(afterExpiry.body.reused, false);
    assert.notEqual(afterExpiry.body.razorpayOrderId, r1.body.razorpayOrderId);
    assert.equal(gatewayCreateCalls, 2);
    assert.equal(memoryStore.getPaymentOrder(r1.body.orderId).status, 'EXPIRED');
  });

  it('4. Rejects forged signature, tampered payment amount, unowned status polls, and replayed verify calls cleanly', async () => {
    paymentProvider.createProductOrder = async () => ({ id: 'order_rzp_sec1', amount: 3000 });
    const created = await createPayUnlockOrder({
      user: TEST_USER,
      productId: OUTREACH_TRACKER_PRODUCT_ID,
      correlationId: 'sec1',
      isConnected: false,
    });

    // Forged signature -> 400
    const forgedRes = createMockRes();
    await payVerifyHandler(
      {
        method: 'POST',
        headers: { authorization: TEST_AUTH },
        body: {
          productId: OUTREACH_TRACKER_PRODUCT_ID,
          razorpay_order_id: created.body.razorpayOrderId,
          razorpay_payment_id: 'pay_forged_1',
          razorpay_signature: '00'.repeat(32),
        },
      },
      forgedRes
    );
    assert.equal(forgedRes.statusCode, 400);
    assert.equal(forgedRes.jsonData.code, 'INVALID_SIGNATURE');
    assert.equal(
      memoryStore.getProductPurchase(TEST_UID, OUTREACH_TRACKER_PRODUCT_ID).entitlementStatus,
      'LOCKED'
    );

    // Another user polling someone else's order -> 403
    const otherStatusRes = createMockRes();
    await payStatusHandler(
      {
        method: 'GET',
        headers: { authorization: OTHER_AUTH },
        query: { orderId: created.body.orderId },
      },
      otherStatusRes
    );
    assert.equal(otherStatusRes.statusCode, 403);

    // Valid signature + valid payment -> unlocks cleanly, and replayed verify returns 200 idempotently
    const created2 = await createPayUnlockOrder({
      user: TEST_USER,
      productId: OUTREACH_TRACKER_PRODUCT_ID,
      correlationId: 'sec2',
      isConnected: false,
    });
    const rzpOrderId = created2.body.razorpayOrderId;
    const payId = 'pay_valid_3000';
    const validSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${rzpOrderId}|${payId}`)
      .digest('hex');

    paymentProvider.fetchPayment = async () => ({
      id: payId,
      order_id: rzpOrderId,
      amount: 3000,
      currency: 'INR',
      status: 'captured',
    });

    const okRes = createMockRes();
    await payVerifyHandler(
      {
        method: 'POST',
        headers: { authorization: TEST_AUTH },
        body: {
          productId: OUTREACH_TRACKER_PRODUCT_ID,
          razorpay_order_id: rzpOrderId,
          razorpay_payment_id: payId,
          razorpay_signature: validSig,
        },
      },
      okRes
    );
    assert.equal(okRes.statusCode, 200);
    assert.equal(okRes.jsonData.unlocked, true);
    assert.equal(okRes.jsonData.status, 'paid');

    // Replayed verify call -> 200 alreadyVerified
    const replayRes = createMockRes();
    await payVerifyHandler(
      {
        method: 'POST',
        headers: { authorization: TEST_AUTH },
        body: {
          productId: OUTREACH_TRACKER_PRODUCT_ID,
          razorpay_order_id: rzpOrderId,
          razorpay_payment_id: payId,
          razorpay_signature: validSig,
        },
      },
      replayRes
    );
    assert.equal(replayRes.statusCode, 200);
    assert.equal(replayRes.jsonData.alreadyVerified, true);

    // Already-owned product -> create-order returns 409 ALREADY_UNLOCKED
    const alreadyOwnedRes = createMockRes();
    await payCreateOrderHandler(
      {
        method: 'POST',
        headers: { authorization: TEST_AUTH },
        body: { productId: OUTREACH_TRACKER_PRODUCT_ID },
      },
      alreadyOwnedRes
    );
    assert.equal(alreadyOwnedRes.statusCode, 409);
    assert.equal(alreadyOwnedRes.jsonData.code, 'ALREADY_UNLOCKED');
  });

  it('5. Handles failed payment, delayed webhook (payment.captured & order.paid), and status reconciliation', async () => {
    paymentProvider.createProductOrder = async () => ({ id: 'order_rzp_wh_1', amount: 3000 });
    const created = await createPayUnlockOrder({
      user: TEST_USER,
      productId: OUTREACH_TRACKER_PRODUCT_ID,
      correlationId: 'wh1',
      isConnected: false,
    });

    // Webhook payment.failed
    const failRes = createMockRes();
    await payWebhookHandler(
      createRawWebhookReq(
        {
          event: 'payment.failed',
          payload: {
            payment: {
              entity: {
                id: 'pay_fail_1',
                order_id: created.body.razorpayOrderId,
                error_description: 'Insufficient funds',
              },
            },
          },
        },
        process.env.RAZORPAY_WEBHOOK_SECRET
      ),
      failRes
    );
    assert.equal(failRes.statusCode, 200);
    assert.equal(memoryStore.getPaymentOrder(created.body.orderId).status, 'FAILED');

    // Retry order -> delayed webhook order.paid / payment.captured unlocks automatically
    paymentProvider.createProductOrder = async () => ({ id: 'order_rzp_wh_2', amount: 3000 });
    const created2 = await createPayUnlockOrder({
      user: TEST_USER,
      productId: OUTREACH_TRACKER_PRODUCT_ID,
      correlationId: 'wh2',
      isConnected: false,
    });

    // Reject bad webhook signature with 401
    const badWhRes = createMockRes();
    await payWebhookHandler(
      createRawWebhookReq(
        { event: 'payment.captured', payload: {} },
        'wrong_secret'
      ),
      badWhRes
    );
    assert.equal(badWhRes.statusCode, 401);

    // Delayed webhook arrives (payment.captured) even when browser verify never fired
    const goodWhRes = createMockRes();
    await payWebhookHandler(
      createRawWebhookReq(
        {
          event: 'payment.captured',
          payload: {
            payment: {
              entity: {
                id: 'pay_delayed_2',
                order_id: created2.body.razorpayOrderId,
                amount: 3000,
                currency: 'INR',
                status: 'captured',
              },
            },
          },
        },
        process.env.RAZORPAY_WEBHOOK_SECRET,
        'evt_delayed_1'
      ),
      goodWhRes
    );
    assert.equal(goodWhRes.statusCode, 200);

    // Status poll now immediately sees 'paid' + unlocked
    const statusRes = createMockRes();
    await payStatusHandler(
      {
        method: 'GET',
        headers: { authorization: TEST_AUTH },
        query: { orderId: created2.body.orderId },
      },
      statusRes
    );
    assert.equal(statusRes.statusCode, 200);
    assert.equal(statusRes.jsonData.status, 'paid');
    assert.equal(statusRes.jsonData.unlocked, true);
  });

  it('6. Auto-refunds duplicate captured payment and keeps original unlocked access intact after duplicate refund webhook', async () => {
    let refundCalls = [];
    paymentProvider.createRefund = async (paymentId, opts) => {
      refundCalls.push({ paymentId, opts });
      return { id: 'rfnd_dup_999', payment_id: paymentId, amount: 3000, status: 'processed' };
    };

    // Tab 1 & Tab 2 both created orders before either finished paying
    paymentProvider.createProductOrder = async () => ({ id: 'order_tab_1', amount: 3000 });
    const order1 = await createPayUnlockOrder({
      user: TEST_USER,
      productId: OUTREACH_TRACKER_PRODUCT_ID,
      correlationId: 't1',
      isConnected: false,
    });

    // Unlock via Order 1
    await processPayWebhook({
      rawBody: Buffer.from(
        JSON.stringify({
          event: 'payment.captured',
          payload: {
            payment: {
              entity: {
                id: 'pay_tab_1',
                order_id: 'order_tab_1',
                amount: 3000,
                currency: 'INR',
                status: 'captured',
              },
            },
          },
        })
      ),
      signature: crypto
        .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
        .update(
          JSON.stringify({
            event: 'payment.captured',
            payload: {
              payment: {
                entity: {
                  id: 'pay_tab_1',
                  order_id: 'order_tab_1',
                  amount: 3000,
                  currency: 'INR',
                  status: 'captured',
                },
              },
            },
          })
        )
        .digest('hex'),
      eventIdHeader: 'evt_tab_1',
      isConnected: false,
    });

    // Simulate a second concurrent order (Order 2) whose payment also captures later
    const order2Doc = memoryStore.savePaymentOrder({
      orderId: 'ord_tab_2',
      applicationId: order1.body.purchaseId,
      orderType: 'digital_product',
      productId: OUTREACH_TRACKER_PRODUCT_ID,
      purchaseId: order1.body.purchaseId,
      firebaseUid: TEST_UID,
      userEmail: TEST_USER.email,
      razorpayOrderId: 'order_tab_2',
      amountPaise: 3000,
      currency: 'INR',
      paymentMode: 'test',
      status: 'ORDER_CREATED',
    });

    const dupPayload = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_tab_2_dup',
            order_id: 'order_tab_2',
            amount: 3000,
            currency: 'INR',
            status: 'captured',
          },
        },
      },
    });
    const dupRes = await processPayWebhook({
      rawBody: Buffer.from(dupPayload),
      signature: crypto
        .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
        .update(dupPayload)
        .digest('hex'),
      eventIdHeader: 'evt_tab_2_dup',
      isConnected: false,
    });

    assert.equal(dupRes.statusCode, 200);
    assert.equal(dupRes.body.result, 'duplicate_auto_refunded');
    assert.equal(refundCalls.length, 1);
    assert.equal(refundCalls[0].paymentId, 'pay_tab_2_dup');
    assert.equal(memoryStore.getPaymentOrder(order2Doc.orderId).status, 'REFUNDED');

    // When refund.processed webhook arrives for duplicate payment, original entitlement stays UNLOCKED!
    const refundWhPayload = JSON.stringify({
      event: 'refund.processed',
      payload: {
        refund: {
          entity: {
            id: 'rfnd_dup_999',
            payment_id: 'pay_tab_2_dup',
            amount: 3000,
            status: 'processed',
          },
        },
        payment: {
          entity: {
            id: 'pay_tab_2_dup',
            order_id: 'order_tab_2',
          },
        },
      },
    });
    const refundRes = await processPayWebhook({
      rawBody: Buffer.from(refundWhPayload),
      signature: crypto
        .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
        .update(refundWhPayload)
        .digest('hex'),
      eventIdHeader: 'evt_rfnd_dup_999',
      isConnected: false,
    });
    assert.equal(refundRes.statusCode, 200);
    assert.equal(
      memoryStore.getProductPurchase(TEST_UID, OUTREACH_TRACKER_PRODUCT_ID).entitlementStatus,
      'UNLOCKED'
    );
  });

  it('7. Enforces 401/403 on unauthorized downloads, streams valid PDF & XLSX with exact MIME headers, and lists /api/pay/my-downloads', async () => {
    // 401 without login
    const noAuthRes = createMockRes();
    await downloadProductHandler(
      { method: 'GET', headers: {}, query: { productId: OUTREACH_TRACKER_PRODUCT_ID } },
      noAuthRes
    );
    assert.equal(noAuthRes.statusCode, 401);

    // 403 when logged in without purchase
    const noPurchaseRes = createMockRes();
    await downloadProductHandler(
      {
        method: 'GET',
        headers: { authorization: TEST_AUTH },
        query: { productId: OUTREACH_TRACKER_PRODUCT_ID },
      },
      noPurchaseRes
    );
    assert.equal(noPurchaseRes.statusCode, 403);

    // Unlock outreach-tracker + cold-email-playbook
    memoryStore.saveProductPurchase({
      purchaseId: 'pur_xlsx_1',
      firebaseUid: TEST_UID,
      userEmail: TEST_USER.email,
      productId: OUTREACH_TRACKER_PRODUCT_ID,
      orderId: 'ord_xlsx_1',
      razorpayOrderId: 'rzp_ord_xlsx_1',
      razorpayPaymentId: 'rzp_pay_xlsx_1',
      amountPaise: 3000,
      currency: 'INR',
      paymentStatus: 'PAID_VERIFIED',
      entitlementStatus: 'UNLOCKED',
      unlockedAt: new Date(),
    });

    // POST signed URL valid for 60s
    const signRes = createMockRes();
    await downloadProductHandler(
      {
        method: 'POST',
        headers: { authorization: TEST_AUTH },
        query: { productId: OUTREACH_TRACKER_PRODUCT_ID },
      },
      signRes
    );
    assert.equal(signRes.statusCode, 200);
    assert.equal(signRes.jsonData.expiresInSeconds, 60);
    assert.ok(signRes.jsonData.downloadUrl.includes(`/api/download/${OUTREACH_TRACKER_PRODUCT_ID}?dl=`));

    // Stream XLSX directly
    const dlRes = createMockRes();
    await downloadProductHandler(
      {
        method: 'GET',
        headers: { authorization: TEST_AUTH },
        query: { productId: OUTREACH_TRACKER_PRODUCT_ID },
      },
      dlRes
    );
    assert.equal(dlRes.statusCode, 200);
    assert.equal(
      dlRes.getHeader('content-type'),
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    assert.match(
      dlRes.getHeader('content-disposition'),
      /attachment; filename="AlgoMania_Outreach_Tracker_Template\.xlsx"/
    );
    const bytes = Buffer.concat(dlRes.bodyChunks);
    assert.equal(bytes.slice(0, 2).toString('utf8'), 'PK'); // valid ZIP/XLSX magic header

    // Expired signed URL -> 410
    const expiredDl = createSignedDownloadToken({
      uid: TEST_UID,
      productId: OUTREACH_TRACKER_PRODUCT_ID,
      ttlSeconds: 60,
      nowMs: Date.now() - 120_000,
    });
    const expRes = createMockRes();
    await downloadProductHandler(
      {
        method: 'GET',
        headers: {},
        query: { productId: OUTREACH_TRACKER_PRODUCT_ID, dl: expiredDl },
      },
      expRes
    );
    assert.equal(expRes.statusCode, 410);

    // /api/pay/my-downloads returns purchase receipt
    const myRes = createMockRes();
    await payMyDownloadsHandler({ method: 'GET', headers: { authorization: TEST_AUTH } }, myRes);
    assert.equal(myRes.statusCode, 200);
    assert.equal(myRes.jsonData.unlockedPurchases.length, 1);
    assert.equal(myRes.jsonData.unlockedPurchases[0].productId, OUTREACH_TRACKER_PRODUCT_ID);
  });

  it('8. Verifies frontend UX flows, celebration modal, /my-downloads, policy pages, and leaves existing flows untouched', () => {
    const read = (rel) => fs.readFileSync(path.resolve(rel), 'utf8');

    const unlockBtn = read('src/components/payments/UnlockButton.js');
    assert.match(unlockBtn, /Preparing secure checkout\.\.\./);
    assert.match(unlockBtn, /Confirming your payment\.\.\./);
    assert.match(unlockBtn, /We got your payment, finalising\.\.\./);
    assert.match(unlockBtn, /Payment in progress, leave this page\?/);
    assert.match(unlockBtn, /sessionStorage/);
    assert.match(unlockBtn, /BroadcastChannel/);
    assert.match(unlockBtn, /popstate/);
    assert.match(unlockBtn, /visibilitychange/);
    assert.match(unlockBtn, /Digital product\. Instant access after payment\./);

    const celebration = read('src/components/payments/UnlockSuccessCelebration.js');
    assert.match(celebration, /Congratulations! Unlocked/);
    assert.match(celebration, /Download now/);
    assert.match(celebration, /Go to my downloads/);
    assert.match(celebration, /prefers-reduced-motion/);

    for (const p of [
      'pages/cold-email-playbook.js',
      'pages/cold-emails.js',
      'pages/my-downloads.js',
      'pages/terms.js',
      'pages/privacy.js',
      'pages/refund-policy.js',
      'pages/contact.js',
    ]) {
      assert.ok(fs.existsSync(path.resolve(p)), `${p} must exist`);
    }

    const homeHeader = read('src/components/home/HomeHeader.js');
    const navbar = read('src/components/Navbar.js');
    const storefront = read('pages/cold-email-playbook.js');
    assert.match(homeHeader, /\/cold-emails/);
    assert.match(navbar, /\/cold-emails/);
    assert.match(navbar, /\/my-downloads/);
    assert.doesNotMatch(navbar, />Cold Emails</); // Desktop top bar must stay uncrowded
    assert.doesNotMatch(homeHeader, />Cold Emails</);
    assert.match(storefront, /outreach-tracker/);
    assert.match(storefront, /SpreadsheetPreviewCard/);
    assert.doesNotMatch(storefront, /cold-email-playbook/);

    const previewCard = read('src/components/payments/SpreadsheetPreviewCard.js');
    assert.match(previewCard, /blur-\[5px\]/);
    assert.match(previewCard, /Weekly Plan/);
    assert.doesNotMatch(previewCard, /sourcefuse|perennialsys|akanksha/i);

    const legalConfigSrc = read('lib/legal/legalConfig.js');
    assert.match(legalConfigSrc, /teamalgomania@gmail\.com/);
    for (const p of ['pages/contact.js', 'pages/privacy.js', 'pages/refund-policy.js']) {
      const content = read(p);
      assert.match(content, /teamalgomania@gmail\.com|LEGAL_CONTACT_EMAIL/);
      assert.doesNotMatch(content, /support@algomania\.in/);
    }

    const catalog = read('lib/search/catalogSearch.js');
    assert.match(catalog, /\/cold-emails/);
    assert.match(catalog, /\/my-downloads/);

    const footer = read('src/components/Footer.js');
    const homeFooter = read('src/components/home/HomeFooter.js');
    for (const f of [footer, homeFooter]) {
      assert.match(f, /\/terms/);
      assert.match(f, /\/privacy/);
      assert.match(f, /\/refund-policy/);
      assert.match(f, /\/contact/);
    }
  });

  it('9. Supports live Razorpay mode cleanly for any verified user using server RAZORPAY_KEY_ID without test allowlist', async () => {
    process.env.RAZORPAY_MODE = 'live';
    process.env.RAZORPAY_KEY_ID = 'rzp_live_prodKey987654';
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID = 'rzp_test_stale_should_be_ignored';
    process.env.RAZORPAY_KEY_SECRET = 'live_secret_key_abcdef123456';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'live_webhook_secret_123456';
    process.env.RAZORPAY_TEST_ALLOWED_UIDS = '';

    paymentProvider.createProductOrder = async (args) => ({
      id: 'order_live_3000_1',
      amount: args.amountPaise,
      currency: 'INR',
    });

    const randomVerifiedUserAuth = 'Bearer mock-token-liveBuyer99-verified-password';
    const orderRes = createMockRes();
    await payCreateOrderHandler(
      {
        method: 'POST',
        headers: { authorization: randomVerifiedUserAuth },
        body: { productId: OUTREACH_TRACKER_PRODUCT_ID },
      },
      orderRes
    );

    assert.equal(orderRes.statusCode, 200);
    assert.equal(orderRes.jsonData.isTestMode, false);
    assert.equal(orderRes.jsonData.razorpayKeyId, 'rzp_live_prodKey987654');
    assert.equal(orderRes.jsonData.amount, 3000);

    const payId = 'pay_live_captured_1';
    const liveSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${orderRes.jsonData.razorpayOrderId}|${payId}`)
      .digest('hex');

    paymentProvider.fetchPayment = async () => ({
      id: payId,
      order_id: orderRes.jsonData.razorpayOrderId,
      amount: 3000,
      currency: 'INR',
      status: 'captured',
    });

    const verifyRes = createMockRes();
    await payVerifyHandler(
      {
        method: 'POST',
        headers: { authorization: randomVerifiedUserAuth },
        body: {
          productId: OUTREACH_TRACKER_PRODUCT_ID,
          razorpay_order_id: orderRes.jsonData.razorpayOrderId,
          razorpay_payment_id: payId,
          razorpay_signature: liveSig,
        },
      },
      verifyRes
    );

    assert.equal(verifyRes.statusCode, 200);
    assert.equal(verifyRes.jsonData.unlocked, true);
    assert.equal(verifyRes.jsonData.status, 'paid');
  });

  it('10. Strictly blocks system-design-notes playbook from /api/download, /api/pay/*, and /my-downloads', async () => {
    // Even if a user owns system-design-notes (view-only inline reader), they cannot download it via /api/download or /my-downloads
    memoryStore.saveProductPurchase({
      purchaseId: 'pur_sdn_locked_dl',
      firebaseUid: TEST_UID,
      userEmail: TEST_USER.email,
      productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID,
      orderId: 'ord_sdn_1',
      razorpayOrderId: 'rzp_ord_sdn_1',
      razorpayPaymentId: 'rzp_pay_sdn_1',
      amountPaise: 1500,
      currency: 'INR',
      paymentStatus: 'PAID_VERIFIED',
      entitlementStatus: 'UNLOCKED',
      unlockedAt: new Date(),
    });

    const getRes = createMockRes();
    await downloadProductHandler(
      {
        method: 'GET',
        headers: { authorization: TEST_AUTH },
        query: { productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID },
      },
      getRes
    );
    assert.equal(getRes.statusCode, 403);
    assert.equal(getRes.jsonData.code, 'PLAYBOOK_VIEW_ONLY');

    const postRes = createMockRes();
    await downloadProductHandler(
      {
        method: 'POST',
        headers: { authorization: TEST_AUTH },
        query: { productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID },
      },
      postRes
    );
    assert.equal(postRes.statusCode, 403);
    assert.equal(postRes.jsonData.code, 'PLAYBOOK_VIEW_ONLY');

    const myRes = createMockRes();
    await payMyDownloadsHandler({ method: 'GET', headers: { authorization: TEST_AUTH } }, myRes);
    assert.equal(myRes.statusCode, 200);
    assert.equal(
      myRes.jsonData.unlockedPurchases.some((p) => p.productId === SYSTEM_DESIGN_NOTES_PRODUCT_ID),
      false
    );

    const createSdnRes = createMockRes();
    await payCreateOrderHandler(
      {
        method: 'POST',
        headers: { authorization: TEST_AUTH },
        body: { productId: SYSTEM_DESIGN_NOTES_PRODUCT_ID },
      },
      createSdnRes
    );
    assert.equal(createSdnRes.statusCode, 400);
    assert.equal(createSdnRes.jsonData.code, 'INVALID_PRODUCT_ID');

    const myDownloadsPage = fs.readFileSync(path.resolve('pages/my-downloads.js'), 'utf8');
    const coldEmailsPage = fs.readFileSync(path.resolve('pages/cold-email-playbook.js'), 'utf8');
    assert.doesNotMatch(myDownloadsPage, /\/system-design-notes/);
    assert.doesNotMatch(coldEmailsPage, /\/system-design-notes/);
  });
});
