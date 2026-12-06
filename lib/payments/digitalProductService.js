import crypto from 'crypto';
import PaymentOrder from '../../models/PaymentOrder.js';
import ProductPurchase from '../../models/ProductPurchase.js';
import memoryStore from '../memoryStore.js';
import { paymentProvider } from './PaymentProvider.js';
import { getRazorpayConfig, isTestModeUser } from './razorpayConfig.js';
import { getDigitalProduct } from './digitalProducts.js';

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

// In-flight deduplication per user + productId
const inFlightProductOrders = new Map();

function sanitizePurchase(purchase) {
  if (!purchase) return null;
  return {
    purchaseId: purchase.purchaseId,
    productId: purchase.productId,
    orderId: purchase.orderId,
    razorpayOrderId: purchase.razorpayOrderId || null,
    razorpayPaymentId: purchase.razorpayPaymentId || null,
    amountPaise: purchase.amountPaise,
    currency: purchase.currency,
    paymentStatus: purchase.paymentStatus,
    entitlementStatus: purchase.entitlementStatus,
    unlockedAt: purchase.unlockedAt || null,
    revokedAt: purchase.revokedAt || null,
    downloadCount: purchase.downloadCount || 0,
  };
}

function sanitizeOrder(order) {
  if (!order) return null;
  return {
    orderId: order.orderId,
    productId: order.productId,
    purchaseId: order.purchaseId || order.applicationId,
    razorpayOrderId: order.razorpayOrderId,
    razorpayPaymentId: order.razorpayPaymentId || null,
    amountPaise: order.amountPaise,
    currency: order.currency,
    status: order.status,
    verificationStatus: order.verificationStatus,
    paymentMode: order.paymentMode,
    capturedAt: order.capturedAt || null,
    createdAt: order.createdAt,
  };
}

async function unlockProductPurchase({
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
    // Do not overwrite an already REVOKED purchase unless a brand-new orderId is unlocking it
    const existing = await ProductPurchase.findOne({ firebaseUid, productId });
    if (existing && existing.entitlementStatus === 'REVOKED' && existing.razorpayOrderId === razorpayOrderId) {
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
          unlockedAt: existing?.entitlementStatus === 'UNLOCKED' && existing?.unlockedAt ? existing.unlockedAt : now,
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
  if (existing && existing.entitlementStatus === 'REVOKED' && existing.razorpayOrderId === razorpayOrderId) {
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
    unlockedAt: existing?.entitlementStatus === 'UNLOCKED' && existing?.unlockedAt ? existing.unlockedAt : now,
    revokedAt: null,
    revocationReason: null,
  });
}

async function upsertPendingProductPurchase({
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

/**
 * Creates or reuses an idempotent Razorpay order for a digital product.
 */
export async function createDigitalProductOrder({
  user,
  productId,
  correlationId,
  isConnected,
  provider = paymentProvider,
}) {
  const product = getDigitalProduct(productId);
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
    console.error(`[create-order:product] correlationId=${correlationId} config error:`, err.message);
    return {
      statusCode: 503,
      body: {
        success: false,
        message: 'Payment gateway is not configured. Please contact support.',
      },
    };
  }

  if (config.mode === 'test' && !isTestModeUser(user.uid)) {
    return {
      statusCode: 403,
      body: {
        success: false,
        message: 'Payment gateway is in test mode. Your account is not authorised for test payments.',
      },
    };
  }

  const lockKey = `${product.productId}:${user.uid}`;
  if (inFlightProductOrders.has(lockKey)) {
    try {
      const shared = await inFlightProductOrders.get(lockKey);
      return {
        statusCode: shared.statusCode,
        body: { ...shared.body, correlationId, inFlightJoined: true },
      };
    } catch {
      inFlightProductOrders.delete(lockKey);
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

    // Never charge an already-entitled customer again
    if (existingPurchase && existingPurchase.entitlementStatus === 'UNLOCKED') {
      return {
        statusCode: 409,
        body: {
          success: false,
          code: 'ALREADY_PURCHASED',
          message: 'You have already unlocked this playbook. You can download it anytime without paying again.',
          unlocked: true,
          purchase: sanitizePurchase(existingPurchase),
        },
      };
    }

    // Reuse valid unpaid order for fast checkout recovery
    if (
      existingOrder &&
      existingOrder.razorpayOrderId &&
      existingOrder.amountPaise === product.amountPaise
    ) {
      const retryAttempt = {
        attemptId: `att_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        status: 'CHECKOUT_REOPENED',
        createdAt: new Date(),
      };

      if (isConnected) {
        PaymentOrder.updateOne(
          { _id: existingOrder._id },
          { $push: { attempts: retryAttempt } }
        ).catch((err) => console.warn(`[create-order:product] attempt append warning: ${err.message}`));
      } else {
        const attempts = existingOrder.attempts || [];
        attempts.push(retryAttempt);
        memoryStore.updatePaymentOrder(existingOrder.orderId, { attempts });
      }

      return {
        statusCode: 200,
        body: {
          success: true,
          orderId: existingOrder.orderId,
          razorpayOrderId: existingOrder.razorpayOrderId,
          razorpayKeyId: config.keyId,
          amount: product.amountPaise,
          currency: product.currency,
          productId: product.productId,
          productName: product.name,
          purchaseId: existingOrder.purchaseId || existingOrder.applicationId,
          isTestMode: config.mode === 'test',
          userName: user.name || '',
          userEmail: user.email,
          correlationId,
          reused: true,
        },
      };
    }

    const purchaseId =
      existingPurchase?.purchaseId || `pur_${crypto.randomBytes(12).toString('hex')}`;

    let razorpayOrder;
    try {
      razorpayOrder = await provider.createProductOrder({
        productId: product.productId,
        productName: product.name,
        amountPaise: product.amountPaise,
        currency: product.currency,
        receipt: purchaseId,
        userId: user.uid,
        userEmail: user.email,
        correlationId,
      });
    } catch (err) {
      console.error(`[create-order:product] correlationId=${correlationId} gateway error:`, err.message);
      return {
        statusCode: 502,
        body: {
          success: false,
          code: err.code === 'UPSTREAM_TIMEOUT' ? 'GATEWAY_TIMEOUT' : 'GATEWAY_ERROR',
          message:
            err.code === 'UPSTREAM_TIMEOUT'
              ? 'Payment gateway took too long to respond. Please retry checkout.'
              : 'Failed to create payment order. Please try again.',
        },
      };
    }

    const internalOrderId = `ord_${crypto.randomUUID().replace(/-/g, '')}`;
    const initialAttempt = {
      attemptId: `att_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      status: 'ORDER_CREATED',
      createdAt: new Date(),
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
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    let createdOrder;
    if (isConnected) {
      createdOrder = await PaymentOrder.create(orderDoc);
    } else {
      createdOrder = memoryStore.savePaymentOrder(orderDoc);
    }

    await upsertPendingProductPurchase({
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
        orderId: createdOrder.orderId,
        razorpayOrderId: razorpayOrder.id,
        razorpayKeyId: config.keyId,
        amount: product.amountPaise,
        currency: product.currency,
        productId: product.productId,
        productName: product.name,
        purchaseId,
        isTestMode: config.mode === 'test',
        userName: user.name || '',
        userEmail: user.email,
        correlationId,
        reused: false,
      },
    };
  })();

  inFlightProductOrders.set(lockKey, promise);
  try {
    return await promise;
  } finally {
    inFlightProductOrders.delete(lockKey);
  }
}

/**
 * Verifies a Razorpay payment for a digital product, validating signature,
 * upstream Razorpay payment state, exact amount (1500 paise), currency (INR),
 * order ownership, and product association before granting entitlement.
 */
export async function verifyDigitalProductPayment({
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
        message: 'Product mismatch for the submitted payment order.',
      },
    };
  }

  const product = getDigitalProduct(paymentOrder.productId);
  if (!product) {
    return {
      statusCode: 400,
      body: { success: false, code: 'INVALID_PRODUCT_ID', message: 'Invalid product associated with order.' },
    };
  }

  if (paymentOrder.status === 'REFUNDED') {
    return {
      statusCode: 409,
      body: {
        success: false,
        code: 'PAYMENT_REFUNDED',
        message: 'This payment was refunded and can no longer unlock the product.',
      },
    };
  }

  // Idempotency — already verified & captured
  if (paymentOrder.status === 'CAPTURED' && paymentOrder.verificationStatus === 'FULLY_VERIFIED') {
    const purchase = await unlockProductPurchase({
      firebaseUid: user.uid,
      userEmail: user.email,
      productId: product.productId,
      purchaseId: paymentOrder.purchaseId || paymentOrder.applicationId,
      orderId: paymentOrder.orderId,
      razorpayOrderId: paymentOrder.razorpayOrderId,
      razorpayPaymentId: paymentOrder.razorpayPaymentId,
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
        unlocked: purchase?.entitlementStatus === 'UNLOCKED',
        message: 'Payment already verified.',
        paymentOrder: sanitizeOrder(paymentOrder),
        purchase: sanitizePurchase(purchase),
      },
    };
  }

  // Step 1: Signature verification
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
        code: 'INVALID_SIGNATURE',
        message: 'Payment signature verification failed. This may indicate tampering.',
      },
    };
  }

  // Step 2: Fetch payment details from Razorpay API
  let payment;
  try {
    payment = await provider.fetchPayment(razorpay_payment_id);
  } catch (err) {
    console.error('[verify:product] Failed to fetch payment from Razorpay:', err.message);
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
        code: 'VERIFICATION_PENDING',
        message: 'Unable to verify payment details with Razorpay right now. Use Check Payment Status to recover.',
      },
    };
  }

  // Step 3: Authoritative server-side amount, currency, status, order checks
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
    errors.push(`Order ID mismatch: expected ${razorpay_order_id}, got ${payment?.order_id}`);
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
        code: isPendingAuth ? 'PAYMENT_PENDING' : 'PAYMENT_VALIDATION_FAILED',
        message: isPendingAuth
          ? 'Payment is still awaiting capture confirmation. Please check status shortly.'
          : 'Payment validation failed.',
        errors,
      },
    };
  }

  // Step 4: Atomic capture + idempotent entitlement grant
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

  const purchase = await unlockProductPurchase({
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

  return {
    statusCode: 200,
    body: {
      success: true,
      unlocked: purchase?.entitlementStatus === 'UNLOCKED',
      message: 'Payment verified and premium playbook unlocked.',
      paymentOrder: sanitizeOrder(effectiveOrder),
      purchase: sanitizePurchase(purchase),
    },
  };
}

/**
 * Checks authoritative entitlement and reconciles pending digital product payments with Razorpay.
 */
export async function getDigitalProductStatus({
  user,
  productId,
  isConnected,
  provider = paymentProvider,
}) {
  const product = getDigitalProduct(productId);
  if (!product) {
    return {
      statusCode: 400,
      body: { success: false, code: 'INVALID_PRODUCT_ID', message: 'Invalid product identifier.' },
    };
  }

  let purchase = null;
  let paymentOrder = null;

  if (isConnected) {
    const [pDoc, oDoc] = await Promise.all([
      ProductPurchase.findOne({ firebaseUid: user.uid, productId: product.productId }),
      PaymentOrder.findOne({
        firebaseUid: user.uid,
        orderType: 'digital_product',
        productId: product.productId,
      }).sort({ createdAt: -1 }),
    ]);
    purchase = pDoc;
    paymentOrder = oDoc;
  } else {
    purchase = memoryStore.getProductPurchase(user.uid, product.productId);
    const orders = memoryStore.getPaymentOrdersByProduct(user.uid, product.productId);
    paymentOrder =
      orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0] || null;
  }

  if (purchase && purchase.entitlementStatus === 'UNLOCKED') {
    return {
      statusCode: 200,
      body: {
        success: true,
        productId: product.productId,
        unlocked: true,
        paymentStatus: 'PAID_VERIFIED',
        entitlementStatus: 'UNLOCKED',
        verificationStatus: paymentOrder?.verificationStatus || 'FULLY_VERIFIED',
        purchase: sanitizePurchase(purchase),
        order: sanitizeOrder(paymentOrder),
      },
    };
  }

  if (purchase && purchase.entitlementStatus === 'REVOKED') {
    return {
      statusCode: 200,
      body: {
        success: true,
        productId: product.productId,
        unlocked: false,
        paymentStatus: purchase.paymentStatus || 'REFUNDED',
        entitlementStatus: 'REVOKED',
        verificationStatus: paymentOrder?.verificationStatus || 'FULLY_VERIFIED',
        purchase: sanitizePurchase(purchase),
        order: sanitizeOrder(paymentOrder),
      },
    };
  }

  if (!paymentOrder) {
    return {
      statusCode: 200,
      body: {
        success: true,
        productId: product.productId,
        unlocked: false,
        paymentStatus: 'NOT_STARTED',
        entitlementStatus: 'LOCKED',
        purchase: null,
        order: null,
      },
    };
  }

  // Reconcile pending orders with Razorpay API (handles browser close & network drop)
  if (
    PENDING_RECONCILE_STATUSES.includes(paymentOrder.status) &&
    paymentOrder.status !== 'CAPTURED' &&
    paymentOrder.status !== 'REFUNDED'
  ) {
    try {
      let capturedPayment = null;
      let refundedPayment = null;

      if (paymentOrder.razorpayPaymentId) {
        const p = await provider.fetchPayment(paymentOrder.razorpayPaymentId);
        if (p && p.status === 'refunded') {
          refundedPayment = p;
        } else if (
          p &&
          p.status === 'captured' &&
          p.amount === product.amountPaise &&
          p.currency === product.currency &&
          p.order_id === paymentOrder.razorpayOrderId
        ) {
          capturedPayment = p;
        }
      }

      if (!capturedPayment && !refundedPayment && paymentOrder.razorpayOrderId) {
        const paymentsList = await provider.fetchOrderPayments(paymentOrder.razorpayOrderId);
        const items = paymentsList?.items || [];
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
      }

      if (refundedPayment) {
        const refundUpdates = {
          status: 'REFUNDED',
          refundedAt: new Date(),
          refundReason: 'Refund detected via Razorpay reconciliation',
        };
        if (isConnected) {
          paymentOrder = await PaymentOrder.findOneAndUpdate(
            { _id: paymentOrder._id },
            { $set: refundUpdates },
            { new: true }
          );
          purchase = await ProductPurchase.findOneAndUpdate(
            { firebaseUid: user.uid, productId: product.productId },
            {
              $set: {
                paymentStatus: 'REFUNDED',
                entitlementStatus: 'REVOKED',
                revokedAt: new Date(),
                revocationReason: 'Payment refunded',
              },
            },
            { new: true }
          );
        } else {
          paymentOrder = memoryStore.updatePaymentOrder(paymentOrder.orderId, refundUpdates);
          purchase = memoryStore.updateProductPurchase(user.uid, product.productId, {
            paymentStatus: 'REFUNDED',
            entitlementStatus: 'REVOKED',
            revokedAt: new Date(),
            revocationReason: 'Payment refunded',
          });
        }

        return {
          statusCode: 200,
          body: {
            success: true,
            productId: product.productId,
            unlocked: false,
            paymentStatus: 'REFUNDED',
            entitlementStatus: 'REVOKED',
            reconciledFromApi: true,
            purchase: sanitizePurchase(purchase),
            order: sanitizeOrder(paymentOrder),
          },
        };
      }

      if (capturedPayment) {
        const capturedAt = new Date(
          capturedPayment.created_at ? capturedPayment.created_at * 1000 : Date.now()
        );
        const capturedUpdates = {
          razorpayPaymentId: capturedPayment.id,
          status: 'CAPTURED',
          verificationStatus: 'FULLY_VERIFIED',
          capturedAt,
        };

        if (isConnected) {
          paymentOrder =
            (await PaymentOrder.findOneAndUpdate(
              { _id: paymentOrder._id, status: { $ne: 'CAPTURED' } },
              { $set: capturedUpdates },
              { new: true }
            )) || (await PaymentOrder.findById(paymentOrder._id));
        } else {
          paymentOrder =
            memoryStore.updatePaymentOrder(paymentOrder.orderId, capturedUpdates) || paymentOrder;
        }

        purchase = await unlockProductPurchase({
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

        return {
          statusCode: 200,
          body: {
            success: true,
            productId: product.productId,
            unlocked: true,
            paymentStatus: 'CAPTURED',
            entitlementStatus: 'UNLOCKED',
            verificationStatus: 'FULLY_VERIFIED',
            reconciledFromApi: true,
            purchase: sanitizePurchase(purchase),
            order: sanitizeOrder(paymentOrder),
          },
        };
      }
    } catch (err) {
      console.warn('[status:product] Reconciliation fetch failed:', err.message);
    }
  }

  return {
    statusCode: 200,
    body: {
      success: true,
      productId: product.productId,
      unlocked: false,
      paymentStatus: paymentOrder.status,
      entitlementStatus: purchase?.entitlementStatus || 'LOCKED',
      verificationStatus: paymentOrder.verificationStatus,
      purchase: sanitizePurchase(purchase),
      order: sanitizeOrder(paymentOrder),
    },
  };
}

/**
 * Webhook helper: grants digital product entitlement upon verified payment.captured.
 */
export async function grantDigitalProductFromWebhook({ order, paymentEntity, isConnected }) {
  const product = getDigitalProduct(order.productId);
  if (!product) return 'invalid_product';

  if (
    typeof paymentEntity?.amount === 'number' &&
    paymentEntity.amount !== product.amountPaise
  ) {
    return 'amount_mismatch';
  }
  if (
    paymentEntity?.currency &&
    paymentEntity.currency !== product.currency
  ) {
    return 'currency_mismatch';
  }

  await unlockProductPurchase({
    firebaseUid: order.firebaseUid,
    userEmail: order.userEmail,
    productId: product.productId,
    purchaseId: order.purchaseId || order.applicationId,
    orderId: order.orderId,
    razorpayOrderId: order.razorpayOrderId,
    razorpayPaymentId: paymentEntity?.id || order.razorpayPaymentId,
    amountPaise: product.amountPaise,
    currency: product.currency,
    capturedAt: order.capturedAt || new Date(),
    isConnected,
  });

  return 'captured_and_verified';
}

/**
 * Webhook helper: records payment failure without ever revoking an already unlocked entitlement.
 */
export async function failDigitalProductFromWebhook({ order, isConnected }) {
  if (isConnected) {
    await ProductPurchase.findOneAndUpdate(
      {
        firebaseUid: order.firebaseUid,
        productId: order.productId,
        entitlementStatus: { $ne: 'UNLOCKED' },
      },
      { $set: { paymentStatus: 'FAILED' } }
    );
  } else {
    const existing = memoryStore.getProductPurchase(order.firebaseUid, order.productId);
    if (existing && existing.entitlementStatus !== 'UNLOCKED') {
      memoryStore.updateProductPurchase(order.firebaseUid, order.productId, {
        paymentStatus: 'FAILED',
      });
    }
  }
  return 'marked_failed';
}

/**
 * Webhook helper: revokes access when a verified refund/reversal is received.
 */
export async function revokeOrderFromRefundWebhook({
  razorpayOrderId,
  razorpayPaymentId,
  refundEntity,
  eventId,
  isConnected,
}) {
  let order = null;
  if (isConnected) {
    const query = razorpayPaymentId
      ? { $or: [{ razorpayPaymentId }, ...(razorpayOrderId ? [{ razorpayOrderId }] : [])] }
      : { razorpayOrderId };
    order = await PaymentOrder.findOne(query);
  } else {
    order = razorpayOrderId
      ? memoryStore.getPaymentOrderByRazorpayOrderId(razorpayOrderId)
      : memoryStore
          .getAllPaymentOrders()
          .find((o) => o.razorpayPaymentId === razorpayPaymentId) || null;
  }

  if (!order) return 'order_not_found';

  const now = new Date();
  const refundUpdates = {
    status: 'REFUNDED',
    refundId: refundEntity?.id || order.refundId || null,
    refundAmount: refundEntity?.amount ?? order.amountPaise,
    refundStatus: refundEntity?.status || 'processed',
    refundReason: refundEntity?.notes?.reason || 'Refunded via Razorpay',
    refundedAt: now,
  };

  if (isConnected) {
    await PaymentOrder.findOneAndUpdate(
      { _id: order._id },
      {
        $set: refundUpdates,
        $addToSet: { webhookEventIds: eventId },
      }
    );

    if (order.orderType === 'digital_product' && order.productId) {
      await ProductPurchase.findOneAndUpdate(
        { firebaseUid: order.firebaseUid, productId: order.productId },
        {
          $set: {
            paymentStatus: 'REFUNDED',
            entitlementStatus: 'REVOKED',
            revokedAt: now,
            revocationReason: refundUpdates.refundReason,
          },
        }
      );
    }
  } else {
    const eventIds = order.webhookEventIds || [];
    if (!eventIds.includes(eventId)) eventIds.push(eventId);
    memoryStore.updatePaymentOrder(order.orderId, {
      ...refundUpdates,
      webhookEventIds: eventIds,
    });

    if (order.orderType === 'digital_product' && order.productId) {
      memoryStore.updateProductPurchase(order.firebaseUid, order.productId, {
        paymentStatus: 'REFUNDED',
        entitlementStatus: 'REVOKED',
        revokedAt: now,
        revocationReason: refundUpdates.refundReason,
      });
    }
  }

  return 'refunded_and_revoked';
}
