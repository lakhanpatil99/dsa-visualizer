import crypto from 'crypto';
import dbConnect from '../dbConnect.js';
import PaymentOrder from '../../models/PaymentOrder.js';
import ProductPurchase from '../../models/ProductPurchase.js';
import WebhookEvent from '../../models/WebhookEvent.js';
import memoryStore from '../memoryStore.js';
import { paymentProvider } from './PaymentProvider.js';
import { getRazorpayConfig, isTestModeUser } from './razorpayConfig.js';
import {
  SYSTEM_DESIGN_NOTES_PRODUCT_ID,
  OUTREACH_TRACKER_PRODUCT_ID,
  getDigitalProduct,
  listPublicDigitalProducts,
} from './digitalProducts.js';
import { createSignedDownloadToken } from './downloadAccess.js';

export const PAY_UNLOCK_PRODUCT_IDS = new Set([OUTREACH_TRACKER_PRODUCT_ID]);

export function getAllowedPayUnlockProduct(productId) {
  if (!productId || typeof productId !== 'string') return null;
  const normalized = productId.trim();
  if (!PAY_UNLOCK_PRODUCT_IDS.has(normalized)) return null;
  return getDigitalProduct(normalized);
}

export async function ensureDbConnection(logPrefix = '[pay]') {
  let isConnected = false;
  try {
    const conn = await dbConnect();
    if (conn && conn.connection && conn.connection.readyState === 1) {
      isConnected = true;
    }
  } catch (err) {
    console.warn(`${logPrefix} MongoDB connection warning:`, err.message);
  }
  return {
    isConnected,
    unavailableInProd: process.env.NODE_ENV === 'production' && !isConnected,
  };
}

export const ORDER_REUSE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

export const REUSABLE_ORDER_STATUSES = [
  'CREATED',
  'ORDER_CREATED',
  'PENDING',
  'PAYMENT_PENDING',
  'CHECKOUT_OPEN',
  'CHECKOUT_OPENED',
];

const PENDING_RECONCILE_STATUSES = [
  ...REUSABLE_ORDER_STATUSES,
  'AUTHORIZED',
  'PAYMENT_AUTHORIZED',
];

const inFlightUnlockOrders = new Map();

export function mapOrderStatusToPublic(status, createdAt, nowMs = Date.now()) {
  if (
    status === 'CAPTURED' ||
    status === 'PAID_VERIFIED' ||
    status === 'PAYMENT_VERIFIED' ||
    status === 'PAYMENT_CAPTURED'
  ) {
    return 'paid';
  }
  if (status === 'REFUNDED' || status === 'DISPUTED') {
    return 'refunded';
  }
  if (
    status === 'FAILED' ||
    status === 'PAYMENT_FAILED' ||
    status === 'CANCELLED' ||
    status === 'PAYMENT_CANCELLED'
  ) {
    return 'failed';
  }
  if (status === 'EXPIRED') {
    return 'expired';
  }
  if (createdAt) {
    const ageMs = nowMs - new Date(createdAt).getTime();
    if (Number.isFinite(ageMs) && ageMs > ORDER_REUSE_WINDOW_MS) {
      return 'expired';
    }
  }
  return 'created';
}

function sanitizePurchase(purchase) {
  if (!purchase) return null;
  const product = getDigitalProduct(purchase.productId);
  return {
    purchaseId: purchase.purchaseId,
    productId: purchase.productId,
    productName: product?.name || purchase.productId,
    format: product?.format || null,
    downloadFilename: product?.downloadFilename || null,
    orderId: purchase.orderId,
    razorpayOrderId: purchase.razorpayOrderId || null,
    razorpayPaymentId: purchase.razorpayPaymentId || null,
    amountPaise: purchase.amountPaise,
    amountInr: typeof purchase.amountPaise === 'number' ? purchase.amountPaise / 100 : product?.amountInr || 30,
    currency: purchase.currency || 'INR',
    paymentStatus: purchase.paymentStatus,
    entitlementStatus: purchase.entitlementStatus,
    unlockedAt: purchase.unlockedAt || null,
    revokedAt: purchase.revokedAt || null,
    downloadCount: purchase.downloadCount || 0,
    lastDownloadedAt: purchase.lastDownloadedAt || null,
  };
}

function sanitizeOrder(order, nowMs = Date.now()) {
  if (!order) return null;
  return {
    orderId: order.orderId,
    productId: order.productId,
    purchaseId: order.purchaseId || order.applicationId,
    razorpayOrderId: order.razorpayOrderId,
    razorpayPaymentId: order.razorpayPaymentId || null,
    amountPaise: order.amountPaise,
    currency: order.currency,
    status: mapOrderStatusToPublic(order.status, order.createdAt, nowMs),
    rawStatus: order.status,
    verificationStatus: order.verificationStatus,
    paymentMode: order.paymentMode,
    capturedAt: order.capturedAt || null,
    refundId: order.refundId || null,
    refundStatus: order.refundStatus || null,
    createdAt: order.createdAt,
  };
}

async function upsertUnlockedPurchase({
  firebaseUid,
  userEmail,
  productId,
  purchaseId,
  orderId,
  razorpayOrderId,
  razorpayPaymentId,
  amountPaise,
  currency,
  capturedAt,
  isConnected,
}) {
  const now = capturedAt || new Date();

  if (isConnected) {
    const existing = await ProductPurchase.findOne({ firebaseUid, productId });
    if (
      existing &&
      existing.entitlementStatus === 'REVOKED' &&
      existing.razorpayOrderId === razorpayOrderId
    ) {
      return existing;
    }

    return ProductPurchase.findOneAndUpdate(
      { firebaseUid, productId },
      {
        $set: {
          userEmail: (userEmail || existing?.userEmail || '').toLowerCase().trim(),
          orderId,
          razorpayOrderId,
          razorpayPaymentId,
          amountPaise,
          currency,
          paymentStatus: 'PAID_VERIFIED',
          entitlementStatus: 'UNLOCKED',
          unlockedAt:
            existing?.entitlementStatus === 'UNLOCKED' && existing?.unlockedAt
              ? existing.unlockedAt
              : now,
          revokedAt: null,
          revocationReason: null,
        },
        $setOnInsert: {
          purchaseId: purchaseId || `pur_${crypto.randomUUID().replace(/-/g, '')}`,
          firebaseUid,
          productId,
          downloadCount: 0,
        },
      },
      { upsert: true, new: true }
    );
  }

  const existing = memoryStore.getProductPurchase(firebaseUid, productId);
  if (
    existing &&
    existing.entitlementStatus === 'REVOKED' &&
    existing.razorpayOrderId === razorpayOrderId
  ) {
    return existing;
  }

  return memoryStore.saveProductPurchase({
    purchaseId: existing?.purchaseId || purchaseId || `pur_${crypto.randomUUID().replace(/-/g, '')}`,
    firebaseUid,
    userEmail: (userEmail || existing?.userEmail || '').toLowerCase().trim(),
    productId,
    orderId,
    razorpayOrderId,
    razorpayPaymentId,
    amountPaise,
    currency,
    paymentStatus: 'PAID_VERIFIED',
    entitlementStatus: 'UNLOCKED',
    unlockedAt:
      existing?.entitlementStatus === 'UNLOCKED' && existing?.unlockedAt
        ? existing.unlockedAt
        : now,
    revokedAt: null,
    revocationReason: null,
  });
}

async function upsertPendingPurchase({
  firebaseUid,
  userEmail,
  productId,
  purchaseId,
  orderId,
  razorpayOrderId,
  amountPaise,
  currency,
  isConnected,
}) {
  if (isConnected) {
    const existing = await ProductPurchase.findOne({ firebaseUid, productId });
    if (existing && existing.entitlementStatus === 'UNLOCKED') {
      return existing;
    }
    return ProductPurchase.findOneAndUpdate(
      { firebaseUid, productId },
      {
        $set: {
          userEmail: (userEmail || '').toLowerCase().trim(),
          orderId,
          razorpayOrderId,
          amountPaise,
          currency,
          paymentStatus: 'PENDING',
          entitlementStatus: 'LOCKED',
        },
        $setOnInsert: {
          purchaseId,
          firebaseUid,
          productId,
          downloadCount: 0,
        },
      },
      { upsert: true, new: true }
    );
  }

  const existing = memoryStore.getProductPurchase(firebaseUid, productId);
  if (existing && existing.entitlementStatus === 'UNLOCKED') {
    return existing;
  }
  return memoryStore.saveProductPurchase({
    purchaseId: existing?.purchaseId || purchaseId,
    firebaseUid,
    userEmail: (userEmail || '').toLowerCase().trim(),
    productId,
    orderId,
    razorpayOrderId,
    amountPaise,
    currency,
    paymentStatus: 'PENDING',
    entitlementStatus: 'LOCKED',
  });
}

export async function autoRefundDuplicatePayment({
  provider = paymentProvider,
  order,
  paymentId,
  amountPaise,
  productId,
  isConnected,
}) {
  let refund = null;
  let refundError = null;
  try {
    refund = await provider.createRefund(paymentId, {
      amount: amountPaise,
      notes: {
        reason: 'Duplicate captured payment — product already unlocked',
        productId,
        orderId: order.orderId,
      },
    });
  } catch (err) {
    refundError = err;
    console.error(
      `[PayUnlock][AutoRefund] Failed calling Razorpay refund for payment=${paymentId} order=${order.orderId}:`,
      err.message
    );
  }

  const now = new Date();
  const refundUpdates = {
    razorpayPaymentId: paymentId,
    status: 'REFUNDED',
    verificationStatus: 'FULLY_VERIFIED',
    refundId: refund?.id || `rfnd_pending_${crypto.randomBytes(6).toString('hex')}`,
    refundAmount: refund?.amount ?? amountPaise,
    refundStatus: refund?.status || (refundError ? 'pending_manual_retry' : 'processed'),
    refundReason: 'Auto-refunded duplicate captured payment',
    refundedAt: now,
  };

  let updatedOrder;
  if (isConnected) {
    updatedOrder = await PaymentOrder.findOneAndUpdate(
      { _id: order._id },
      { $set: refundUpdates },
      { new: true }
    );
  } else {
    updatedOrder = memoryStore.updatePaymentOrder(order.orderId, refundUpdates);
  }

  console.info(
    `[PayUnlock][AutoRefund] uid=${order.firebaseUid} productId=${productId} orderId=${order.orderId} paymentId=${paymentId} refundId=${refundUpdates.refundId} status=${refundUpdates.refundStatus}`
  );

  return { order: updatedOrder || order, refund, refundError };
}

/**
 * Creates or reuses (within 15 minutes) a Razorpay order strictly priced from the server catalog.
 */
export async function createPayUnlockOrder({
  user,
  productId,
  correlationId,
  isConnected,
  provider = paymentProvider,
  nowMs = Date.now(),
}) {
  const product = getAllowedPayUnlockProduct(productId);
  if (!product) {
    return {
      statusCode: 400,
      body: {
        success: false,
        code: 'INVALID_PRODUCT_ID',
        message: 'Invalid or unsupported product identifier.',
      },
    };
  }

  let config;
  try {
    config = getRazorpayConfig();
  } catch (err) {
    console.error(`[pay/create-order] correlationId=${correlationId} config error:`, err.message);
    return {
      statusCode: 503,
      body: {
        success: false,
        code: 'PAYMENT_NOT_CONFIGURED',
        message: 'Payment gateway is temporarily unavailable. Please try again later.',
      },
    };
  }

  if (config.mode === 'test' && !isTestModeUser(user.uid)) {
    return {
      statusCode: 403,
      body: {
        success: false,
        code: 'TEST_MODE_RESTRICTED',
        message: 'Payment gateway is in test mode. Your account is not allowlisted for test checkout.',
      },
    };
  }

  const lockKey = `pay:${product.productId}:${user.uid}`;
  if (inFlightUnlockOrders.has(lockKey)) {
    try {
      const shared = await inFlightUnlockOrders.get(lockKey);
      return {
        statusCode: shared.statusCode,
        body: { ...shared.body, correlationId, inFlightJoined: true },
      };
    } catch {
      inFlightUnlockOrders.delete(lockKey);
    }
  }

  const promise = (async () => {
    let existingPurchase = null;
    let existingOrder = null;

    if (isConnected) {
      const [purchaseDoc, orderDoc] = await Promise.all([
        ProductPurchase.findOne({ firebaseUid: user.uid, productId: product.productId }),
        PaymentOrder.findOne({
          firebaseUid: user.uid,
          orderType: 'digital_product',
          productId: product.productId,
          status: { $in: REUSABLE_ORDER_STATUSES },
        }).sort({ createdAt: -1 }),
      ]);
      existingPurchase = purchaseDoc;
      existingOrder = orderDoc;
    } else {
      existingPurchase = memoryStore.getProductPurchase(user.uid, product.productId);
      const orders = memoryStore.getPaymentOrdersByProduct(user.uid, product.productId);
      existingOrder =
        orders
          .filter((o) => REUSABLE_ORDER_STATUSES.includes(o.status))
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0] || null;
    }

    if (existingPurchase && existingPurchase.entitlementStatus === 'UNLOCKED') {
      return {
        statusCode: 409,
        body: {
          success: false,
          code: 'ALREADY_UNLOCKED',
          message: 'Already unlocked. You can download this item anytime.',
          unlocked: true,
          purchase: sanitizePurchase(existingPurchase),
        },
      };
    }

    const publicKeyId = config.keyId;

    if (existingOrder && existingOrder.razorpayOrderId) {
      const ageMs = nowMs - new Date(existingOrder.createdAt).getTime();
      const within15Min = Number.isFinite(ageMs) && ageMs <= ORDER_REUSE_WINDOW_MS;

      if (within15Min && existingOrder.amountPaise === product.amountPaise) {
        const retryAttempt = {
          attemptId: `att_${nowMs}_${crypto.randomBytes(3).toString('hex')}`,
          status: 'CHECKOUT_REOPENED',
          createdAt: new Date(nowMs),
        };
        if (isConnected) {
          PaymentOrder.updateOne(
            { _id: existingOrder._id },
            { $push: { attempts: retryAttempt } }
          ).catch(() => {});
        } else {
          const attempts = existingOrder.attempts || [];
          attempts.push(retryAttempt);
          memoryStore.updatePaymentOrder(existingOrder.orderId, { attempts });
        }

        return {
          statusCode: 200,
          body: {
            success: true,
            status: 'created',
            orderId: existingOrder.orderId,
            razorpayOrderId: existingOrder.razorpayOrderId,
            razorpayKeyId: publicKeyId,
            amount: product.amountPaise,
            currency: product.currency,
            productId: product.productId,
            productName: product.name,
            format: product.format,
            purchaseId: existingOrder.purchaseId || existingOrder.applicationId,
            isTestMode: config.mode === 'test',
            userName: user.name || '',
            userEmail: user.email,
            correlationId,
            reused: true,
          },
        };
      }

      // Expire stale open orders (>15 min or mismatched price) before minting a new one
      if (isConnected) {
        await PaymentOrder.updateOne(
          { _id: existingOrder._id },
          { $set: { status: 'EXPIRED' } }
        );
      } else {
        memoryStore.updatePaymentOrder(existingOrder.orderId, { status: 'EXPIRED' });
      }
    }

    const purchaseId =
      existingPurchase?.purchaseId || `pur_${crypto.randomBytes(12).toString('hex')}`;
    const internalOrderId = `ord_${crypto.randomUUID().replace(/-/g, '')}`;

    let razorpayOrder;
    try {
      razorpayOrder = await provider.createProductOrder({
        productId: product.productId,
        productName: product.name,
        amountPaise: product.amountPaise,
        currency: product.currency,
        receipt: internalOrderId, // receipt = our order id
        userId: user.uid,
        userEmail: user.email,
        correlationId,
      });
    } catch (err) {
      console.error(`[pay/create-order] correlationId=${correlationId} gateway error:`, err.message);
      return {
        statusCode: 502,
        body: {
          success: false,
          code: err.code === 'UPSTREAM_TIMEOUT' ? 'GATEWAY_TIMEOUT' : 'GATEWAY_ERROR',
          message:
            err.code === 'UPSTREAM_TIMEOUT'
              ? 'Payment gateway took too long to respond. Please try again.'
              : 'Unable to start checkout right now. Please try again.',
        },
      };
    }

    const initialAttempt = {
      attemptId: `att_${nowMs}_${crypto.randomBytes(3).toString('hex')}`,
      status: 'ORDER_CREATED',
      createdAt: new Date(nowMs),
    };

    const orderDoc = {
      orderId: internalOrderId,
      applicationId: purchaseId,
      orderType: 'digital_product',
      productId: product.productId,
      purchaseId,
      firebaseUid: user.uid,
      userEmail: user.email,
      razorpayOrderId: razorpayOrder.id,
      amountPaise: product.amountPaise,
      currency: product.currency,
      paymentMode: config.mode,
      status: 'ORDER_CREATED',
      verificationStatus: 'UNVERIFIED',
      attempts: [initialAttempt],
      metadata: {
        correlationId,
        productId: product.productId,
        productName: product.name,
      },
      createdAt: new Date(nowMs),
      updatedAt: new Date(nowMs),
    };

    const createdOrder = isConnected
      ? await PaymentOrder.create(orderDoc)
      : memoryStore.savePaymentOrder(orderDoc);

    await upsertPendingPurchase({
      firebaseUid: user.uid,
      userEmail: user.email,
      productId: product.productId,
      purchaseId,
      orderId: createdOrder.orderId,
      razorpayOrderId: razorpayOrder.id,
      amountPaise: product.amountPaise,
      currency: product.currency,
      isConnected,
    });

    return {
      statusCode: 200,
      body: {
        success: true,
        status: 'created',
        orderId: createdOrder.orderId,
        razorpayOrderId: razorpayOrder.id,
        razorpayKeyId: publicKeyId,
        amount: product.amountPaise,
        currency: product.currency,
        productId: product.productId,
        productName: product.name,
        format: product.format,
        purchaseId,
        isTestMode: config.mode === 'test',
        userName: user.name || '',
        userEmail: user.email,
        correlationId,
        reused: false,
      },
    };
  })();

  inFlightUnlockOrders.set(lockKey, promise);
  try {
    return await promise;
  } finally {
    inFlightUnlockOrders.delete(lockKey);
  }
}

/**
 * Verifies Razorpay signature + upstream capture and idempotently unlocks entitlement
 * (or auto-refunds if duplicate payment occurs on an already-unlocked product).
 */
export async function verifyPayUnlockPayment({
  user,
  paymentOrder,
  razorpay_order_id,
  razorpay_payment_id,
  razorpay_signature,
  productId,
  isConnected,
  provider = paymentProvider,
}) {
  if (paymentOrder.firebaseUid !== user.uid) {
    return {
      statusCode: 403,
      body: { success: false, message: 'Unauthorised: This order does not belong to you.' },
    };
  }

  if (productId && paymentOrder.productId && productId !== paymentOrder.productId) {
    return {
      statusCode: 400,
      body: {
        success: false,
        code: 'PRODUCT_MISMATCH',
        message: 'Product mismatch for this payment order.',
      },
    };
  }

  const product = getAllowedPayUnlockProduct(paymentOrder.productId);
  if (!product) {
    return {
      statusCode: 400,
      body: { success: false, code: 'INVALID_PRODUCT_ID', message: 'Invalid product.' },
    };
  }

  if (paymentOrder.status === 'REFUNDED') {
    return {
      statusCode: 409,
      body: {
        success: false,
        status: 'refunded',
        code: 'PAYMENT_REFUNDED',
        message: 'This payment was refunded and cannot unlock access.',
      },
    };
  }

  // Replayed / idempotent verify for THIS already-verified payment
  if (
    paymentOrder.status === 'CAPTURED' &&
    paymentOrder.verificationStatus === 'FULLY_VERIFIED' &&
    (!paymentOrder.razorpayPaymentId || paymentOrder.razorpayPaymentId === razorpay_payment_id)
  ) {
    const purchase = await upsertUnlockedPurchase({
      firebaseUid: user.uid,
      userEmail: user.email,
      productId: product.productId,
      purchaseId: paymentOrder.purchaseId || paymentOrder.applicationId,
      orderId: paymentOrder.orderId,
      razorpayOrderId: paymentOrder.razorpayOrderId,
      razorpayPaymentId: paymentOrder.razorpayPaymentId || razorpay_payment_id,
      amountPaise: product.amountPaise,
      currency: product.currency,
      capturedAt: paymentOrder.capturedAt,
      isConnected,
    });

    return {
      statusCode: 200,
      body: {
        success: true,
        alreadyVerified: true,
        status: 'paid',
        unlocked: true,
        message: 'Already verified.',
        paymentOrder: sanitizeOrder(paymentOrder),
        purchase: sanitizePurchase(purchase),
      },
    };
  }

  // Constant-time HMAC_SHA256(order_id + "|" + payment_id, KEY_SECRET)
  const isSignatureValid = provider.verifyPaymentSignature({
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
    signature: razorpay_signature,
  });

  if (!isSignatureValid) {
    const failedUpdates = {
      verificationStatus: 'VERIFICATION_FAILED',
      status: 'FAILED',
      failedAt: new Date(),
      errorMessage: 'Signature verification failed.',
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    };
    if (isConnected) {
      await PaymentOrder.findOneAndUpdate({ _id: paymentOrder._id }, failedUpdates);
    } else {
      memoryStore.updatePaymentOrder(paymentOrder.orderId, failedUpdates);
    }
    return {
      statusCode: 400,
      body: {
        success: false,
        status: 'failed',
        code: 'INVALID_SIGNATURE',
        message: 'Payment verification failed due to an invalid signature.',
      },
    };
  }

  // Fetch authoritative payment state from Razorpay
  let payment;
  try {
    payment = await provider.fetchPayment(razorpay_payment_id);
  } catch (err) {
    console.error('[pay/verify] Upstream fetchPayment failed:', err.message);
    const pendingUpdates = {
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      verificationStatus: 'SIGNATURE_VALID',
      status: 'PENDING',
    };
    if (isConnected) {
      await PaymentOrder.findOneAndUpdate({ _id: paymentOrder._id }, pendingUpdates);
    } else {
      memoryStore.updatePaymentOrder(paymentOrder.orderId, pendingUpdates);
    }
    return {
      statusCode: 502,
      body: {
        success: false,
        status: 'created',
        code: 'VERIFICATION_PENDING',
        message: 'We received your payment and are confirming it with Razorpay.',
      },
    };
  }

  const errors = [];
  if (!payment || payment.amount !== product.amountPaise) {
    errors.push(`Amount mismatch: expected ${product.amountPaise}, got ${payment?.amount}`);
  }
  if (payment?.currency !== product.currency) {
    errors.push(`Currency mismatch: expected ${product.currency}, got ${payment?.currency}`);
  }
  if (payment?.status !== 'captured') {
    errors.push(`Payment status is "${payment?.status}", expected "captured"`);
  }
  if (payment?.order_id !== razorpay_order_id) {
    errors.push(`Order mismatch: expected ${razorpay_order_id}, got ${payment?.order_id}`);
  }
  if (payment?.refund_status || (payment?.amount_refunded && payment.amount_refunded > 0)) {
    errors.push('Payment has been refunded.');
  }

  if (errors.length > 0) {
    const isPendingAuth = payment?.status === 'authorized' || payment?.status === 'created';
    const nextUpdates = {
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      verificationStatus: isPendingAuth ? 'SIGNATURE_VALID' : 'VERIFICATION_FAILED',
      status: isPendingAuth ? 'PENDING' : 'FAILED',
      ...(isPendingAuth ? {} : { failedAt: new Date() }),
      errorMessage: errors.join('; '),
    };
    if (isConnected) {
      await PaymentOrder.findOneAndUpdate({ _id: paymentOrder._id }, nextUpdates);
    } else {
      memoryStore.updatePaymentOrder(paymentOrder.orderId, nextUpdates);
    }
    return {
      statusCode: isPendingAuth ? 202 : 400,
      body: {
        success: false,
        status: isPendingAuth ? 'created' : 'failed',
        code: isPendingAuth ? 'PAYMENT_PENDING' : 'PAYMENT_VALIDATION_FAILED',
        message: isPendingAuth
          ? 'Payment is awaiting capture confirmation. Confirming your payment...'
          : 'Payment verification did not pass.',
        errors,
      },
    };
  }

  // Check if user ALREADY owns this product under a DIFFERENT paymentId -> auto-refund duplicate
  const existingPurchase = isConnected
    ? await ProductPurchase.findOne({ firebaseUid: user.uid, productId: product.productId })
    : memoryStore.getProductPurchase(user.uid, product.productId);

  if (
    existingPurchase &&
    existingPurchase.entitlementStatus === 'UNLOCKED' &&
    existingPurchase.razorpayPaymentId &&
    existingPurchase.razorpayPaymentId !== razorpay_payment_id
  ) {
    const { order: refundedOrder, refund } = await autoRefundDuplicatePayment({
      provider,
      order: paymentOrder,
      paymentId: razorpay_payment_id,
      amountPaise: product.amountPaise,
      productId: product.productId,
      isConnected,
    });

    return {
      statusCode: 409,
      body: {
        success: false,
        code: 'DUPLICATE_PAYMENT_REFUNDED',
        autoRefunded: true,
        status: 'refunded',
        unlocked: true,
        refundId: refund?.id || refundedOrder?.refundId || null,
        message: 'You already own this product. Your duplicate payment has been automatically refunded.',
        paymentOrder: sanitizeOrder(refundedOrder),
        purchase: sanitizePurchase(existingPurchase),
      },
    };
  }

  // Grant access atomically & idempotently
  const capturedAt = new Date();
  const capturedUpdates = {
    razorpayPaymentId: razorpay_payment_id,
    razorpaySignature: razorpay_signature,
    status: 'CAPTURED',
    verificationStatus: 'FULLY_VERIFIED',
    capturedAt,
  };

  let updatedOrder = null;
  if (isConnected) {
    updatedOrder = await PaymentOrder.findOneAndUpdate(
      { _id: paymentOrder._id, status: { $ne: 'CAPTURED' } },
      capturedUpdates,
      { new: true }
    );
  } else if (paymentOrder.status !== 'CAPTURED') {
    updatedOrder = memoryStore.updatePaymentOrder(paymentOrder.orderId, capturedUpdates);
  }

  const effectiveOrder =
    updatedOrder ||
    (isConnected
      ? await PaymentOrder.findById(paymentOrder._id)
      : memoryStore.getPaymentOrder(paymentOrder.orderId));

  const purchase = await upsertUnlockedPurchase({
    firebaseUid: user.uid,
    userEmail: user.email,
    productId: product.productId,
    purchaseId: effectiveOrder.purchaseId || effectiveOrder.applicationId,
    orderId: effectiveOrder.orderId,
    razorpayOrderId: effectiveOrder.razorpayOrderId,
    razorpayPaymentId: effectiveOrder.razorpayPaymentId,
    amountPaise: product.amountPaise,
    currency: product.currency,
    capturedAt: effectiveOrder.capturedAt,
    isConnected,
  });

  const downloadToken = createSignedDownloadToken({
    uid: user.uid,
    productId: product.productId,
    ttlSeconds: 60,
  });

  return {
    statusCode: 200,
    body: {
      success: true,
      status: 'paid',
      unlocked: purchase?.entitlementStatus === 'UNLOCKED',
      message: 'Payment verified and product unlocked.',
      downloadUrl: `/api/download/${encodeURIComponent(product.productId)}?dl=${encodeURIComponent(downloadToken)}`,
      paymentOrder: sanitizeOrder(effectiveOrder),
      purchase: sanitizePurchase(purchase),
    },
  };
}

/**
 * Polls order status (created | paid | failed | expired | refunded) for the logged-in owner only,
 * reconciling pending orders against Razorpay in case checkout/network dropped before verify finished.
 */
export async function getPayUnlockStatus({
  user,
  orderId,
  productId,
  isConnected,
  provider = paymentProvider,
  nowMs = Date.now(),
}) {
  let paymentOrder = null;
  if (orderId) {
    if (isConnected) {
      paymentOrder = await PaymentOrder.findOne({
        $or: [{ orderId }, { razorpayOrderId: orderId }],
        orderType: 'digital_product',
      });
    } else {
      paymentOrder =
        memoryStore.getPaymentOrder(orderId) ||
        memoryStore.getPaymentOrderByRazorpayOrderId(orderId);
      if (paymentOrder && paymentOrder.orderType !== 'digital_product') {
        paymentOrder = null;
      }
    }
  } else if (productId) {
    if (isConnected) {
      paymentOrder = await PaymentOrder.findOne({
        firebaseUid: user.uid,
        orderType: 'digital_product',
        productId,
      }).sort({ createdAt: -1 });
    } else {
      const orders = memoryStore.getPaymentOrdersByProduct(user.uid, productId);
      paymentOrder = orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0] || null;
    }
  }

  if (!paymentOrder) {
    return {
      statusCode: 404,
      body: { success: false, code: 'ORDER_NOT_FOUND', message: 'Order not found.' },
    };
  }

  if (paymentOrder.firebaseUid !== user.uid) {
    return {
      statusCode: 403,
      body: { success: false, code: 'FORBIDDEN', message: 'You do not have access to this order.' },
    };
  }

  const product = getAllowedPayUnlockProduct(paymentOrder.productId);
  if (!product) {
    return {
      statusCode: 400,
      body: { success: false, code: 'INVALID_PRODUCT_ID', message: 'Invalid product.' },
    };
  }

  let purchase = isConnected
    ? await ProductPurchase.findOne({ firebaseUid: user.uid, productId: product.productId })
    : memoryStore.getProductPurchase(user.uid, product.productId);

  // Reconcile pending orders with Razorpay API (covers dropped network / mobile UPI switch)
  if (
    PENDING_RECONCILE_STATUSES.includes(paymentOrder.status) &&
    paymentOrder.razorpayOrderId
  ) {
    try {
      let capturedPayment = null;
      let failedPayment = null;
      let refundedPayment = null;

      if (paymentOrder.razorpayPaymentId) {
        const p = await provider.fetchPayment(paymentOrder.razorpayPaymentId);
        if (p?.status === 'refunded') refundedPayment = p;
        else if (
          p?.status === 'captured' &&
          p.amount === product.amountPaise &&
          p.currency === product.currency &&
          p.order_id === paymentOrder.razorpayOrderId
        ) {
          capturedPayment = p;
        } else if (p?.status === 'failed') {
          failedPayment = p;
        }
      }

      if (!capturedPayment && !refundedPayment) {
        const list = await provider.fetchOrderPayments(paymentOrder.razorpayOrderId);
        const items = list?.items || [];
        refundedPayment = items.find((p) => p.status === 'refunded') || null;
        if (!refundedPayment) {
          capturedPayment =
            items.find(
              (p) =>
                p.status === 'captured' &&
                p.amount === product.amountPaise &&
                p.currency === product.currency &&
                p.order_id === paymentOrder.razorpayOrderId
            ) || null;
        }
        if (!capturedPayment && !refundedPayment && !failedPayment) {
          failedPayment = items.find((p) => p.status === 'failed') || null;
        }
      }

      if (refundedPayment) {
        const refundUpdates = {
          status: 'REFUNDED',
          refundedAt: new Date(nowMs),
          refundReason: 'Refund detected during status check',
        };
        paymentOrder = isConnected
          ? await PaymentOrder.findOneAndUpdate(
              { _id: paymentOrder._id },
              { $set: refundUpdates },
              { new: true }
            )
          : memoryStore.updatePaymentOrder(paymentOrder.orderId, refundUpdates);
      } else if (capturedPayment) {
        if (
          purchase &&
          purchase.entitlementStatus === 'UNLOCKED' &&
          purchase.razorpayPaymentId &&
          purchase.razorpayPaymentId !== capturedPayment.id
        ) {
          const { order: refundedOrder } = await autoRefundDuplicatePayment({
            provider,
            order: paymentOrder,
            paymentId: capturedPayment.id,
            amountPaise: product.amountPaise,
            productId: product.productId,
            isConnected,
          });
          paymentOrder = refundedOrder;
        } else {
          const capturedAt = new Date(
            capturedPayment.created_at ? capturedPayment.created_at * 1000 : nowMs
          );
          const capturedUpdates = {
            razorpayPaymentId: capturedPayment.id,
            status: 'CAPTURED',
            verificationStatus: 'FULLY_VERIFIED',
            capturedAt,
          };
          paymentOrder = isConnected
            ? (await PaymentOrder.findOneAndUpdate(
                { _id: paymentOrder._id, status: { $ne: 'CAPTURED' } },
                { $set: capturedUpdates },
                { new: true }
              )) || (await PaymentOrder.findById(paymentOrder._id))
            : memoryStore.updatePaymentOrder(paymentOrder.orderId, capturedUpdates) || paymentOrder;

          purchase = await upsertUnlockedPurchase({
            firebaseUid: user.uid,
            userEmail: user.email,
            productId: product.productId,
            purchaseId: paymentOrder.purchaseId || paymentOrder.applicationId,
            orderId: paymentOrder.orderId,
            razorpayOrderId: paymentOrder.razorpayOrderId,
            razorpayPaymentId: capturedPayment.id,
            amountPaise: product.amountPaise,
            currency: product.currency,
            capturedAt,
            isConnected,
          });
        }
      } else if (failedPayment && PENDING_RECONCILE_STATUSES.includes(paymentOrder.status)) {
        const failUpdates = {
          razorpayPaymentId: failedPayment.id || paymentOrder.razorpayPaymentId,
          status: 'FAILED',
          failedAt: new Date(nowMs),
          errorMessage: failedPayment.error_description || failedPayment.error_reason || 'Payment failed',
        };
        paymentOrder = isConnected
          ? await PaymentOrder.findOneAndUpdate(
              { _id: paymentOrder._id, status: { $ne: 'CAPTURED' } },
              { $set: failUpdates },
              { new: true }
            )
          : memoryStore.updatePaymentOrder(paymentOrder.orderId, failUpdates);
      }
    } catch (err) {
      console.warn('[pay/status] Upstream reconciliation error:', err.message);
    }
  }

  // Mark order EXPIRED if still open after 15 minutes
  if (
    PENDING_RECONCILE_STATUSES.includes(paymentOrder.status) &&
    mapOrderStatusToPublic(paymentOrder.status, paymentOrder.createdAt, nowMs) === 'expired'
  ) {
    if (isConnected) {
      paymentOrder = await PaymentOrder.findOneAndUpdate(
        { _id: paymentOrder._id, status: { $in: PENDING_RECONCILE_STATUSES } },
        { $set: { status: 'EXPIRED' } },
        { new: true }
      );
    } else {
      paymentOrder = memoryStore.updatePaymentOrder(paymentOrder.orderId, { status: 'EXPIRED' });
    }
  }

  const publicStatus = mapOrderStatusToPublic(paymentOrder.status, paymentOrder.createdAt, nowMs);
  const isUnlocked = Boolean(purchase && purchase.entitlementStatus === 'UNLOCKED');

  return {
    statusCode: 200,
    body: {
      success: true,
      status: publicStatus,
      orderId: paymentOrder.orderId,
      productId: product.productId,
      unlocked: isUnlocked,
      order: sanitizeOrder(paymentOrder, nowMs),
      purchase: sanitizePurchase(purchase),
    },
  };
}

/**
 * Webhook processor for /api/pay/webhook:
 * Raw body HMAC verification, event deduplication, idempotent unlock, and duplicate-payment auto-refund.
 */
export async function processPayWebhook({
  rawBody,
  signature,
  eventIdHeader,
  isConnected,
  provider = paymentProvider,
}) {
  if (!signature) {
    return {
      statusCode: 401,
      body: { success: false, code: 'MISSING_SIGNATURE', message: 'Missing X-Razorpay-Signature header.' },
    };
  }

  let isValid = false;
  try {
    isValid = provider.verifyWebhookSignature(rawBody, signature);
  } catch (err) {
    console.error('[pay/webhook] Signature error:', err.message);
    return {
      statusCode: 500,
      body: { success: false, code: 'WEBHOOK_CONFIG_ERROR', message: 'Webhook configuration error.' },
    };
  }

  if (!isValid) {
    return {
      statusCode: 401,
      body: { success: false, code: 'INVALID_SIGNATURE', message: 'Invalid webhook signature.' },
    };
  }

  let body;
  try {
    body = JSON.parse(rawBody.toString('utf-8'));
  } catch {
    return {
      statusCode: 400,
      body: { success: false, code: 'MALFORMED_JSON', message: 'Malformed JSON body.' },
    };
  }

  const eventId = eventIdHeader || body.event_id || `evt_${crypto.randomUUID()}`;
  const eventType = body.event;
  if (!eventType) {
    return {
      statusCode: 400,
      body: { success: false, code: 'MISSING_EVENT_TYPE', message: 'Missing event type.' },
    };
  }

  const existingEvent = isConnected
    ? await WebhookEvent.findOne({ eventId })
    : memoryStore.getWebhookEvent(eventId);

  if (existingEvent && existingEvent.status === 'PROCESSED') {
    return {
      statusCode: 200,
      body: { success: true, duplicateEvent: true, message: 'Event already processed.' },
    };
  }

  const paymentEntity = body.payload?.payment?.entity || {};
  const orderEntity = body.payload?.order?.entity || {};
  const refundEntity = body.payload?.refund?.entity || {};
  const razorpayOrderId = paymentEntity.order_id || orderEntity.id || null;
  const razorpayPaymentId = paymentEntity.id || refundEntity.payment_id || null;

  const webhookDoc = {
    eventId,
    eventType,
    status: 'PROCESSING',
    razorpayOrderId,
    razorpayPaymentId,
    payload: body,
    processedAt: null,
    processingResult: 'in_progress',
  };

  if (isConnected) {
    await WebhookEvent.findOneAndUpdate(
      { eventId },
      { $setOnInsert: webhookDoc },
      { upsert: true, new: true }
    );
  } else {
    memoryStore.saveWebhookEvent(webhookDoc);
  }

  let resultTag = 'ignored';
  try {
    let order = razorpayOrderId
      ? isConnected
        ? await PaymentOrder.findOne({ razorpayOrderId })
        : memoryStore.getPaymentOrderByRazorpayOrderId(razorpayOrderId)
      : null;

    if (!order && razorpayPaymentId) {
      order = isConnected
        ? await PaymentOrder.findOne({ razorpayPaymentId })
        : memoryStore.getAllPaymentOrders().find((o) => o.razorpayPaymentId === razorpayPaymentId) || null;
    }

    if (!order) {
      resultTag = 'order_not_found';
    } else if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const product = getAllowedPayUnlockProduct(order.productId);
      if (!product) {
        resultTag = 'invalid_product';
      } else {
        // Resolve payment entity if order.paid arrived without inline payment entity
        let capturedPay = paymentEntity;
        if (eventType === 'order.paid' && !capturedPay?.id && razorpayOrderId) {
          try {
            const list = await provider.fetchOrderPayments(razorpayOrderId);
            capturedPay = (list?.items || []).find((p) => p.status === 'captured') || {};
          } catch {
            capturedPay = {};
          }
        }

        const effectivePaymentId = capturedPay?.id || razorpayPaymentId || order.razorpayPaymentId;
        const paidAmount =
          typeof capturedPay?.amount === 'number'
            ? capturedPay.amount
            : typeof orderEntity?.amount_paid === 'number'
            ? orderEntity.amount_paid
            : order.amountPaise;
        const paidCurrency = capturedPay?.currency || orderEntity?.currency || order.currency;

        if (paidAmount !== product.amountPaise) {
          resultTag = 'amount_mismatch';
        } else if (paidCurrency !== product.currency) {
          resultTag = 'currency_mismatch';
        } else if (eventType === 'order.paid' && !effectivePaymentId && order.status !== 'CAPTURED') {
          if (isConnected) {
            await PaymentOrder.findOneAndUpdate(
              { _id: order._id, status: { $ne: 'CAPTURED' } },
              { $set: { status: 'AUTHORIZED' }, $addToSet: { webhookEventIds: eventId } }
            );
          } else {
            memoryStore.updatePaymentOrder(order.orderId, { status: 'AUTHORIZED' });
          }
          resultTag = 'marked_authorized';
        } else {
          const existingPurchase = isConnected
            ? await ProductPurchase.findOne({ firebaseUid: order.firebaseUid, productId: product.productId })
            : memoryStore.getProductPurchase(order.firebaseUid, product.productId);

          if (
            existingPurchase &&
            existingPurchase.entitlementStatus === 'UNLOCKED' &&
            existingPurchase.razorpayPaymentId &&
            effectivePaymentId &&
            existingPurchase.razorpayPaymentId !== effectivePaymentId
          ) {
            await autoRefundDuplicatePayment({
              provider,
              order,
              paymentId: effectivePaymentId,
              amountPaise: product.amountPaise,
              productId: product.productId,
              isConnected,
            });
            resultTag = 'duplicate_auto_refunded';
          } else {
            const capturedAt = new Date();
            const capturedUpdates = {
              razorpayPaymentId: effectivePaymentId,
              status: 'CAPTURED',
              verificationStatus: 'FULLY_VERIFIED',
              capturedAt,
            };

            if (isConnected) {
              await PaymentOrder.findOneAndUpdate(
                { _id: order._id, status: { $ne: 'CAPTURED' } },
                { $set: capturedUpdates, $addToSet: { webhookEventIds: eventId } }
              );
            } else if (order.status !== 'CAPTURED') {
              memoryStore.updatePaymentOrder(order.orderId, capturedUpdates);
            }

            await upsertUnlockedPurchase({
              firebaseUid: order.firebaseUid,
              userEmail: order.userEmail,
              productId: product.productId,
              purchaseId: order.purchaseId || order.applicationId,
              orderId: order.orderId,
              razorpayOrderId: order.razorpayOrderId,
              razorpayPaymentId: effectivePaymentId,
              amountPaise: product.amountPaise,
              currency: product.currency,
              capturedAt,
              isConnected,
            });
            resultTag = 'captured_and_unlocked';
          }
        }
      }
    } else if (eventType === 'payment.failed') {
      if (order.status === 'CAPTURED') {
        resultTag = 'ignored_already_captured';
      } else {
        const failUpdates = {
          razorpayPaymentId,
          status: 'FAILED',
          failedAt: new Date(),
          errorMessage:
            paymentEntity.error_description || paymentEntity.error_reason || 'Payment failed',
        };
        if (isConnected) {
          await PaymentOrder.findOneAndUpdate(
            { _id: order._id, status: { $ne: 'CAPTURED' } },
            { $set: failUpdates, $addToSet: { webhookEventIds: eventId } }
          );
          await ProductPurchase.findOneAndUpdate(
            {
              firebaseUid: order.firebaseUid,
              productId: order.productId,
              entitlementStatus: { $ne: 'UNLOCKED' },
            },
            { $set: { paymentStatus: 'FAILED' } }
          );
        } else {
          memoryStore.updatePaymentOrder(order.orderId, failUpdates);
          const existingP = memoryStore.getProductPurchase(order.firebaseUid, order.productId);
          if (existingP && existingP.entitlementStatus !== 'UNLOCKED') {
            memoryStore.updateProductPurchase(order.firebaseUid, order.productId, {
              paymentStatus: 'FAILED',
            });
          }
        }
        resultTag = 'marked_failed';
      }
    } else if (
      eventType === 'refund.processed' ||
      eventType === 'refund.created' ||
      eventType === 'payment.refunded'
    ) {
      const refundedPayId = refundEntity.payment_id || razorpayPaymentId || order.razorpayPaymentId;
      const now = new Date();
      const refundUpdates = {
        status: 'REFUNDED',
        refundId: refundEntity?.id || order.refundId || null,
        refundAmount: refundEntity?.amount ?? order.amountPaise,
        refundStatus: refundEntity?.status || 'processed',
        refundReason: refundEntity?.notes?.reason || 'Refund processed via Razorpay',
        refundedAt: now,
      };

      if (isConnected) {
        await PaymentOrder.findOneAndUpdate(
          { _id: order._id },
          { $set: refundUpdates, $addToSet: { webhookEventIds: eventId } }
        );
      } else {
        memoryStore.updatePaymentOrder(order.orderId, refundUpdates);
      }

      // Only revoke entitlement if the refunded payment matches the ACTIVE entitlement payment!
      const purchase = isConnected
        ? await ProductPurchase.findOne({ firebaseUid: order.firebaseUid, productId: order.productId })
        : memoryStore.getProductPurchase(order.firebaseUid, order.productId);

      const matchesActivePurchase =
        purchase &&
        ((refundedPayId && purchase.razorpayPaymentId === refundedPayId) ||
          (!purchase.razorpayPaymentId && purchase.razorpayOrderId === order.razorpayOrderId));

      if (matchesActivePurchase) {
        if (isConnected) {
          await ProductPurchase.findOneAndUpdate(
            { _id: purchase._id },
            {
              $set: {
                paymentStatus: 'REFUNDED',
                entitlementStatus: 'REVOKED',
                revokedAt: now,
                revocationReason: refundUpdates.refundReason,
              },
            }
          );
        } else {
          memoryStore.updateProductPurchase(order.firebaseUid, order.productId, {
            paymentStatus: 'REFUNDED',
            entitlementStatus: 'REVOKED',
            revokedAt: now,
            revocationReason: refundUpdates.refundReason,
          });
        }
        resultTag = 'refunded_and_revoked';
      } else {
        resultTag = 'duplicate_refund_recorded_without_revoking_active_access';
      }
    } else {
      resultTag = `ignored_event:${eventType}`;
    }

    const finalUpdate = {
      status: resultTag.startsWith('ignored') ? 'IGNORED' : 'PROCESSED',
      processedAt: new Date(),
      processingResult: resultTag,
    };
    if (isConnected) {
      await WebhookEvent.findOneAndUpdate({ eventId }, { $set: finalUpdate });
    } else {
      memoryStore.updateWebhookEvent(eventId, finalUpdate);
    }

    return {
      statusCode: 200,
      body: { success: true, result: resultTag },
    };
  } catch (err) {
    console.error(`[pay/webhook] Error processing ${eventType}:`, err.message);
    if (isConnected) {
      await WebhookEvent.findOneAndUpdate(
        { eventId },
        { $set: { status: 'FAILED_RETRYABLE', processedAt: new Date(), processingResult: err.message } }
      ).catch(() => {});
    } else {
      memoryStore.updateWebhookEvent(eventId, {
        status: 'FAILED_RETRYABLE',
        processedAt: new Date(),
        processingResult: err.message,
      });
    }
    return {
      statusCode: 500,
      body: { success: false, message: 'Temporary error; retry scheduled.' },
    };
  }
}

export async function getUserDigitalDownloads({ user, isConnected }) {
  const purchases = isConnected
    ? await ProductPurchase.find({ firebaseUid: user.uid }).sort({ unlockedAt: -1 })
    : memoryStore.getProductPurchasesByUser(user.uid);

  const unlockedPurchases = (purchases || [])
    .filter(
      (p) =>
        p.entitlementStatus === 'UNLOCKED' &&
        p.productId !== SYSTEM_DESIGN_NOTES_PRODUCT_ID &&
        PAY_UNLOCK_PRODUCT_IDS.has(p.productId)
    )
    .map(sanitizePurchase);

  const unlockedMap = {};
  for (const p of unlockedPurchases) {
    unlockedMap[p.productId] = p;
  }

  return {
    catalog: listPublicDigitalProducts({ includeSystemDesign: false }),
    unlockedPurchases,
    unlockedProductIds: Object.keys(unlockedMap),
  };
}
