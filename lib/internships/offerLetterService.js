import crypto from 'crypto';
import InternshipApplication from '../../models/InternshipApplication.js';
import InternshipOfferLetter from '../../models/InternshipOfferLetter.js';
import PaymentOrder from '../../models/PaymentOrder.js';
import PaymentRecord from '../../models/PaymentRecord.js';
import memoryStore from '../memoryStore.js';
import { paymentProvider } from '../payments/PaymentProvider.js';
import { getRazorpayConfig, isTestModeUser } from '../payments/razorpayConfig.js';
import {
  APPROVED_OFFER_APPLICATION_STATUSES,
  OFFER_LETTER_FEE_PAISE,
  OFFER_LETTER_ORDER_TYPE,
  OFFER_LETTER_PAYMENT_PURPOSE,
  computeOfferSectionState,
  generateOfferId,
  getOfferVerificationUrl,
  validateOfferSnapshotInputs,
} from './offerLetterConfig.js';

const ACTIVE_OFFER_ORDER_STATUSES = new Set(['CREATED', 'PENDING', 'AUTHORIZED']);
const CAPTURED_OFFER_ORDER_STATUSES = new Set(['CAPTURED', 'PAID_VERIFIED']);

// Per-application serialized lock to prevent duplicate concurrent orders/issuance in same instance
const applicationLocks = new Map();

export async function withApplicationLock(applicationId, fn) {
  const prev = applicationLocks.get(applicationId) || Promise.resolve();
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => gate);
  applicationLocks.set(applicationId, chained);

  try {
    await prev;
    return await fn();
  } finally {
    release();
    if (applicationLocks.get(applicationId) === chained) {
      applicationLocks.delete(applicationId);
    }
  }
}

export function sanitizeOfferLetterForClient(offerLetter) {
  if (!offerLetter) return null;
  const plain = typeof offerLetter.toObject === 'function' ? offerLetter.toObject() : { ...offerLetter };
  const s = plain.snapshot || {};
  return {
    offerId: plain.offerId,
    applicationId: plain.applicationId,
    status: plain.status,
    paymentStatus: plain.paymentStatus,
    issuedAt: plain.issuedAt || null,
    revokedAt: plain.revokedAt || null,
    revokedReason: plain.revokedReason || null,
    refundedAt: plain.refundedAt || null,
    verificationUrl: plain.verificationUrl || getOfferVerificationUrl(plain.offerId),
    snapshot: {
      fullName: s.fullName || null,
      roleTitle: s.roleTitle || null,
      domain: s.domain || null,
      duration: s.duration || null,
      durationLabel: s.durationLabel || null,
      startDate: s.startDate || null,
      endDate: s.endDate || null,
      weeklyHoursText: s.weeklyHoursText || null,
    },
  };
}

export function sanitizeOfferOrderForClient(order) {
  if (!order) return null;
  return {
    orderId: order.orderId,
    applicationId: order.applicationId,
    razorpayOrderId: order.razorpayOrderId || null,
    status: order.status,
    verificationStatus: order.verificationStatus || null,
    amountPaise: order.amountPaise || OFFER_LETTER_FEE_PAISE,
    currency: order.currency || 'INR',
    createdAt: order.createdAt || null,
  };
}

async function findApplication(applicationId, isConnected) {
  if (isConnected) {
    return InternshipApplication.findOne({ applicationId }).lean();
  }
  return memoryStore.getApplication(applicationId);
}

async function findOfferByApplication(applicationId, isConnected) {
  if (isConnected) {
    return InternshipOfferLetter.findOne({ applicationId }).lean();
  }
  return memoryStore.getOfferLetterByApplicationId(applicationId);
}

async function findOfferOrdersForApplication(applicationId, isConnected) {
  if (isConnected) {
    return PaymentOrder.find({
      applicationId,
      orderType: OFFER_LETTER_ORDER_TYPE,
    })
      .sort({ createdAt: -1 })
      .lean();
  }
  return memoryStore
    .getPaymentOrdersByApplication(applicationId)
    .filter((o) => o.orderType === OFFER_LETTER_ORDER_TYPE)
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
}

async function findOfferOrderByRazorpayOrderId(razorpayOrderId, isConnected) {
  if (!razorpayOrderId) return null;
  if (isConnected) {
    return PaymentOrder.findOne({ razorpayOrderId });
  }
  return memoryStore.getPaymentOrderByRazorpayOrderId(razorpayOrderId);
}

async function updateOrderFields(order, updates, isConnected) {
  if (isConnected) {
    return PaymentOrder.findOneAndUpdate(
      { _id: order._id },
      { $set: updates },
      { new: true }
    );
  }
  return memoryStore.updatePaymentOrder(order.orderId, updates);
}

async function upsertOfferPaymentRecord({
  order,
  paymentId,
  amountPaise = OFFER_LETTER_FEE_PAISE,
  status = 'CAPTURED',
  isConnected,
}) {
  const recId = `PAY_OFR_${order.orderId}`;
  const doc = {
    paymentId: recId,
    firebaseUid: order.firebaseUid,
    purpose: OFFER_LETTER_PAYMENT_PURPOSE,
    amountInPaise: amountPaise,
    currency: 'INR',
    status: status === 'REFUNDED' ? 'REFUNDED' : 'CAPTURED',
    razorpayOrderId: order.razorpayOrderId || null,
    razorpayPaymentId: paymentId || order.razorpayPaymentId || null,
    verifiedAt: new Date(),
  };

  if (isConnected) {
    await PaymentRecord.findOneAndUpdate(
      { paymentId: recId },
      { $set: doc },
      { upsert: true, new: true }
    );
  } else {
    memoryStore.savePayment(doc);
  }
}

/**
 * Safely issues (or returns existing) frozen immutable InternshipOfferLetter
 * ONLY after payment is verified and application snapshot fields are valid.
 */
export async function issueOrGetOfferLetter({
  application,
  order,
  razorpayPaymentId,
  consentAcceptedAt,
  isConnected,
}) {
  const existing = await findOfferByApplication(application.applicationId, isConnected);
  if (existing) {
    return { ok: true, alreadyExisted: true, offerLetter: existing };
  }

  const now = new Date();
  const validation = validateOfferSnapshotInputs(application, now);
  if (!validation.ok) {
    return {
      ok: false,
      code: 'MISSING_SNAPSHOT_FIELDS',
      missingFields: validation.missingFields,
      message: validation.message,
    };
  }

  const offerId = generateOfferId(now);
  const verificationUrl = getOfferVerificationUrl(offerId);
  const offerRecord = {
    offerId,
    applicationId: application.applicationId,
    firebaseUid: application.firebaseUid,
    userEmail: application.userEmail || order?.userEmail || null,
    status: 'VALID',
    paymentStatus: 'PAID_VERIFIED',
    amountPaise: OFFER_LETTER_FEE_PAISE,
    razorpayOrderId: order?.razorpayOrderId || null,
    razorpayPaymentId: razorpayPaymentId || order?.razorpayPaymentId || null,
    issuedAt: now,
    consentAcceptedAt: consentAcceptedAt || order?.metadata?.consentAcceptedAt || now,
    snapshot: validation.snapshot,
    verificationUrl,
  };

  if (isConnected) {
    try {
      const created = await InternshipOfferLetter.create(offerRecord);
      return { ok: true, alreadyExisted: false, offerLetter: created.toObject() };
    } catch (err) {
      if (err?.code === 11000) {
        const raced = await findOfferByApplication(application.applicationId, isConnected);
        if (raced) {
          return { ok: true, alreadyExisted: true, offerLetter: raced };
        }
      }
      throw err;
    }
  } else {
    const saved = memoryStore.saveOfferLetter(offerRecord);
    return { ok: true, alreadyExisted: false, offerLetter: saved };
  }
}

async function autoRefundDuplicateCapture({
  provider,
  paymentId,
  order,
  reason = 'Duplicate Internship Offer Letter capture automatically refunded',
  isConnected,
}) {
  if (!paymentId) return { refunded: false, error: 'Missing paymentId' };
  try {
    const refund = await provider.createRefund(paymentId, {
      amount: OFFER_LETTER_FEE_PAISE,
      notes: {
        applicationId: order?.applicationId,
        orderId: order?.orderId,
        reason,
      },
    });
    if (order) {
      await updateOrderFields(
        order,
        {
          status: 'REFUNDED',
          verificationStatus: 'REFUNDED',
          razorpayPaymentId: paymentId,
          errorMessage: reason,
          metadata: {
            ...(order.metadata || {}),
            duplicateAutoRefundId: refund?.id || null,
            duplicateAutoRefundAt: new Date().toISOString(),
          },
        },
        isConnected
      );
      await upsertOfferPaymentRecord({
        order,
        paymentId,
        status: 'REFUNDED',
        isConnected,
      });
    }
    return { refunded: true, refundId: refund?.id || null };
  } catch (err) {
    console.error('[offer/refund] Auto-refund failed:', err.message);
    if (order) {
      await updateOrderFields(
        order,
        {
          errorMessage: `Duplicate capture detected; auto-refund failed: ${err.message}`,
          metadata: {
            ...(order.metadata || {}),
            duplicateAutoRefundError: err.message,
          },
        },
        isConnected
      );
    }
    return { refunded: false, error: err.message };
  }
}

function buildOfferResponsePayload({ application, offerLetter, orders }) {
  const offerOrders = (orders || []).filter(
    (o) => o && o.orderType === OFFER_LETTER_ORDER_TYPE
  );
  const { state, reason, reasonAppSafe } = computeOfferSectionState(
    application,
    offerLetter,
    offerOrders
  );
  const latestOrder = offerOrders[0] || null;

  return {
    state,
    reason,
    reasonAppSafe: reasonAppSafe || reason,
    feeInr: 59,
    feePaise: OFFER_LETTER_FEE_PAISE,
    offerLetter: state === 'UNLOCKED' || state === 'REFUNDED_OR_REVOKED'
      ? sanitizeOfferLetterForClient(offerLetter)
      : null,
    latestOrder: sanitizeOfferOrderForClient(latestOrder),
  };
}

/**
 * Reconciles pending/captured offer orders with Razorpay safely (used by Check payment status & create-order).
 */
export async function reconcileOfferOrdersForApplication({
  application,
  provider = paymentProvider,
  isConnected,
}) {
  let offerLetter = await findOfferByApplication(application.applicationId, isConnected);
  const orders = await findOfferOrdersForApplication(application.applicationId, isConnected);

  // If already issued & valid, check for any duplicate captured payments to auto-refund
  if (offerLetter && offerLetter.status === 'VALID') {
    for (const order of orders) {
      if (
        order.razorpayOrderId &&
        order.razorpayOrderId !== offerLetter.razorpayOrderId &&
        CAPTURED_OFFER_ORDER_STATUSES.has(order.status) &&
        order.razorpayPaymentId &&
        order.razorpayPaymentId !== offerLetter.razorpayPaymentId
      ) {
        await autoRefundDuplicateCapture({
          provider,
          paymentId: order.razorpayPaymentId,
          order,
          isConnected,
        });
      }
    }
    return {
      offerLetter,
      orders: await findOfferOrdersForApplication(application.applicationId, isConnected),
      reconciledAction: null,
    };
  }

  let reconciledAction = null;

  // Check if any captured order already exists and simply needs offer letter issuance
  for (const order of orders) {
    if (CAPTURED_OFFER_ORDER_STATUSES.has(order.status) && !offerLetter) {
      // Confirm with Razorpay if possible that it was not refunded
      if (order.razorpayPaymentId) {
        try {
          const p = await provider.fetchPayment(order.razorpayPaymentId);
          if (p && (p.status === 'refunded' || (p.amount_refunded && p.amount_refunded > 0))) {
            await updateOrderFields(order, { status: 'REFUNDED', verificationStatus: 'REFUNDED' }, isConnected);
            reconciledAction = 'refunded';
            continue;
          }
        } catch {
          // Proceed carefully if payment was already verified captured locally
        }
      }
      const issued = await issueOrGetOfferLetter({
        application,
        order,
        razorpayPaymentId: order.razorpayPaymentId,
        isConnected,
      });
      if (issued.ok) {
        offerLetter = issued.offerLetter;
        reconciledAction = 'issued_from_captured_order';
      } else {
        reconciledAction = issued.code || 'snapshot_error';
      }
    }
  }

  // Otherwise check active/pending orders directly with Razorpay
  if (!offerLetter) {
    const checkable = orders.filter(
      (o) => ACTIVE_OFFER_ORDER_STATUSES.has(o.status) && o.razorpayOrderId
    );
    for (const order of checkable) {
      try {
        const paymentsResp = await provider.fetchOrderPayments(order.razorpayOrderId);
        const items = paymentsResp?.items || (Array.isArray(paymentsResp) ? paymentsResp : []);
        const captured = items.find((p) => p.status === 'captured' && !p.amount_refunded);
        const refunded = items.find((p) => p.status === 'refunded' || p.amount_refunded > 0);
        const failed = items.find((p) => p.status === 'failed');

        if (refunded) {
          await updateOrderFields(
            order,
            {
              status: 'REFUNDED',
              verificationStatus: 'REFUNDED',
              razorpayPaymentId: refunded.id || order.razorpayPaymentId,
            },
            isConnected
          );
          reconciledAction = 'refunded';
        } else if (captured) {
          if (captured.amount !== OFFER_LETTER_FEE_PAISE || captured.currency !== 'INR') {
            await updateOrderFields(
              order,
              {
                status: 'FAILED',
                verificationStatus: 'VERIFICATION_FAILED',
                errorMessage: 'Amount or currency mismatch detected during reconciliation.',
              },
              isConnected
            );
            continue;
          }

          await updateOrderFields(
            order,
            {
              status: 'CAPTURED',
              verificationStatus: 'FULLY_VERIFIED',
              razorpayPaymentId: captured.id,
              capturedAt: new Date(),
            },
            isConnected
          );
          await upsertOfferPaymentRecord({
            order,
            paymentId: captured.id,
            amountPaise: captured.amount,
            isConnected,
          });
          const issued = await issueOrGetOfferLetter({
            application,
            order,
            razorpayPaymentId: captured.id,
            isConnected,
          });
          if (issued.ok) {
            offerLetter = issued.offerLetter;
            reconciledAction = 'reconciled_captured';
            break;
          } else {
            reconciledAction = issued.code || 'snapshot_error';
          }
        } else if (failed && !items.some((p) => p.status === 'authorized' || p.status === 'created')) {
          await updateOrderFields(
            order,
            {
              status: 'FAILED',
              failedAt: new Date(),
              razorpayPaymentId: failed.id || order.razorpayPaymentId,
              errorMessage: failed.error_description || 'Payment failed',
            },
            isConnected
          );
          reconciledAction = 'reconciled_failed';
        }
      } catch (err) {
        console.warn('[offer/reconcile] Order lookup error:', err.message);
      }
    }
  } else if (offerLetter.status === 'VALID' && offerLetter.razorpayPaymentId) {
    // Also check whether VALID offer letter's payment was refunded upstream in Razorpay
    try {
      const p = await provider.fetchPayment(offerLetter.razorpayPaymentId);
      if (p && (p.status === 'refunded' || (p.amount_refunded && p.amount_refunded > 0))) {
        offerLetter = await revokeOfferFromRefund({
          offerLetter,
          order: orders.find((o) => o.razorpayOrderId === offerLetter.razorpayOrderId) || null,
          refundEntity: { id: p.refund_id || null },
          isConnected,
        });
        reconciledAction = 'reconciled_refund_revoked';
      }
    } catch {
      // Upstream timeout is non-fatal for status display
    }
  }

  return {
    offerLetter,
    orders: await findOfferOrdersForApplication(application.applicationId, isConnected),
    reconciledAction,
  };
}

export async function createOfferLetterOrder({
  user,
  applicationId,
  consentAccepted,
  provider = paymentProvider,
  isConnected,
}) {
  if (!user || !user.uid) {
    return { statusCode: 401, body: { success: false, code: 'UNAUTHORIZED', message: 'Authentication required.' } };
  }
  if (!applicationId || typeof applicationId !== 'string') {
    return { statusCode: 400, body: { success: false, code: 'MISSING_APPLICATION_ID', message: 'applicationId is required.' } };
  }
  if (consentAccepted !== true) {
    return {
      statusCode: 400,
      body: {
        success: false,
        code: 'CONSENT_REQUIRED',
        message: 'Please tick the 18+ age and Terms/Privacy Policy consent box to continue.',
      },
    };
  }

  return withApplicationLock(applicationId.trim(), async () => {
    const application = await findApplication(applicationId.trim(), isConnected);
    if (!application) {
      return { statusCode: 404, body: { success: false, code: 'NOT_FOUND', message: 'Internship application not found.' } };
    }
    if (application.firebaseUid !== user.uid) {
      return { statusCode: 403, body: { success: false, code: 'FORBIDDEN', message: 'You do not own this application.' } };
    }

    // Reconcile first so we NEVER create a second order if already paid/pending
    const reconciled = await reconcileOfferOrdersForApplication({
      application,
      provider,
      isConnected,
    });

    if (reconciled.offerLetter) {
      if (reconciled.offerLetter.status === 'REVOKED' || reconciled.offerLetter.paymentStatus === 'REFUNDED') {
        return {
          statusCode: 409,
          body: {
            success: false,
            code: 'OFFER_REVOKED',
            message: 'This Internship Offer Letter was refunded or revoked and cannot be re-purchased on this record.',
            offerState: buildOfferResponsePayload({
              application,
              offerLetter: reconciled.offerLetter,
              orders: reconciled.orders,
            }),
          },
        };
      }

      return {
        statusCode: 200,
        body: {
          success: true,
          alreadyIssued: true,
          message: 'Your Internship Offer Letter is already unlocked.',
          offerState: buildOfferResponsePayload({
            application,
            offerLetter: reconciled.offerLetter,
            orders: reconciled.orders,
          }),
        },
      };
    }

    // Check eligibility gates AFTER verifying we didn't miss an existing unlocked record
    if (application.paymentStatus !== 'PAID_VERIFIED') {
      return {
        statusCode: 400,
        body: {
          success: false,
          code: 'REGISTRATION_NOT_PAID',
          message: 'Complete and verify the ₹99 internship registration fee before purchasing the offer letter.',
        },
      };
    }

    if (!APPROVED_OFFER_APPLICATION_STATUSES.has(application.status)) {
      return {
        statusCode: 400,
        body: {
          success: false,
          code: 'APPLICATION_NOT_APPROVED',
          message: 'Your internship application must be approved before you can unlock the offer letter.',
        },
      };
    }

    // Validate required snapshot fields before creating any payment order
    const snapshotValidation = validateOfferSnapshotInputs(application);
    if (!snapshotValidation.ok) {
      return {
        statusCode: 422,
        body: {
          success: false,
          code: 'MISSING_SNAPSHOT_FIELDS',
          missingFields: snapshotValidation.missingFields,
          message: snapshotValidation.message,
        },
      };
    }

    // Reuse an existing active CREATED/PENDING order if one already exists
    const existingActiveOrder = reconciled.orders.find((o) =>
      ACTIVE_OFFER_ORDER_STATUSES.has(o.status) && o.razorpayOrderId
    );
    const config = getRazorpayConfig();
    if (existingActiveOrder) {
      return {
        statusCode: 200,
        body: {
          success: true,
          reused: true,
          keyId: config.keyId,
          razorpayOrderId: existingActiveOrder.razorpayOrderId,
          orderId: existingActiveOrder.orderId,
          amountPaise: OFFER_LETTER_FEE_PAISE,
          currency: 'INR',
          applicationId: application.applicationId,
          offerState: buildOfferResponsePayload({
            application,
            offerLetter: null,
            orders: reconciled.orders,
          }),
        },
      };
    }

    const orderId = `OFR_ORD_${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
    const paymentMode = isTestModeUser(user.email, config.mode) ? 'test' : 'live';

    const rzpOrder = await provider._createRazorpayOrder({
      amount: OFFER_LETTER_FEE_PAISE,
      currency: 'INR',
      receipt: orderId,
      notes: {
        applicationId: application.applicationId,
        firebaseUid: user.uid,
        orderType: OFFER_LETTER_ORDER_TYPE,
        purpose: OFFER_LETTER_PAYMENT_PURPOSE,
      },
    });

    const now = new Date();
    const orderDoc = {
      orderId,
      orderType: OFFER_LETTER_ORDER_TYPE,
      productId: OFFER_LETTER_ORDER_TYPE,
      purchaseId: orderId,
      applicationId: application.applicationId,
      firebaseUid: user.uid,
      userEmail: user.email || application.userEmail || 'unknown@algomania.in',
      razorpayOrderId: rzpOrder.id,
      amountPaise: OFFER_LETTER_FEE_PAISE,
      currency: 'INR',
      paymentMode,
      status: 'CREATED',
      verificationStatus: 'UNVERIFIED',
      metadata: {
        consentAcceptedAt: now.toISOString(),
      },
    };

    if (isConnected) {
      try {
        await PaymentOrder.create(orderDoc);
      } catch (err) {
        if (err?.code === 11000) {
          const raceOrders = await findOfferOrdersForApplication(application.applicationId, isConnected);
          const raceActive = raceOrders.find((o) => ACTIVE_OFFER_ORDER_STATUSES.has(o.status));
          if (raceActive) {
            return {
              statusCode: 200,
              body: {
                success: true,
                reused: true,
                keyId: config.keyId,
                razorpayOrderId: raceActive.razorpayOrderId,
                orderId: raceActive.orderId,
                amountPaise: OFFER_LETTER_FEE_PAISE,
                currency: 'INR',
                applicationId: application.applicationId,
              },
            };
          }
        }
        throw err;
      }
    } else {
      memoryStore.savePaymentOrder(orderDoc);
    }

    const updatedOrders = await findOfferOrdersForApplication(application.applicationId, isConnected);
    return {
      statusCode: 200,
      body: {
        success: true,
        reused: false,
        keyId: config.keyId,
        razorpayOrderId: rzpOrder.id,
        orderId,
        amountPaise: OFFER_LETTER_FEE_PAISE,
        currency: 'INR',
        applicationId: application.applicationId,
        offerState: buildOfferResponsePayload({
          application,
          offerLetter: null,
          orders: updatedOrders,
        }),
      },
    };
  });
}

export async function verifyOfferLetterPayment({
  user,
  razorpay_order_id,
  razorpay_payment_id,
  razorpay_signature,
  provider = paymentProvider,
  isConnected,
}) {
  if (!user || !user.uid) {
    return { statusCode: 401, body: { success: false, code: 'UNAUTHORIZED', message: 'Authentication required.' } };
  }
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return {
      statusCode: 400,
      body: {
        success: false,
        code: 'MISSING_FIELDS',
        message: 'Payment verification parameters are incomplete.',
      },
    };
  }

  const order = await findOfferOrderByRazorpayOrderId(razorpay_order_id, isConnected);
  if (!order || order.orderType !== OFFER_LETTER_ORDER_TYPE) {
    return { statusCode: 404, body: { success: false, code: 'ORDER_NOT_FOUND', message: 'Offer letter payment order not found.' } };
  }
  if (order.firebaseUid !== user.uid) {
    return { statusCode: 403, body: { success: false, code: 'FORBIDDEN', message: 'You do not own this payment order.' } };
  }

  return withApplicationLock(order.applicationId, async () => {
    const application = await findApplication(order.applicationId, isConnected);
    if (!application) {
      return { statusCode: 404, body: { success: false, code: 'APPLICATION_NOT_FOUND', message: 'Application record not found.' } };
    }

    const freshOrder = await findOfferOrderByRazorpayOrderId(razorpay_order_id, isConnected);
    if (freshOrder.status === 'REFUNDED') {
      return {
        statusCode: 409,
        body: {
          success: false,
          code: 'PAYMENT_REFUNDED',
          message: 'This payment has been refunded and cannot unlock the offer letter.',
        },
      };
    }

    const existingOffer = await findOfferByApplication(order.applicationId, isConnected);

    // Check if signature is valid BEFORE modifying order or checking duplicate capture
    const isSigValid = provider.verifyPaymentSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });

    if (!isSigValid) {
      await updateOrderFields(
        freshOrder,
        {
          razorpayPaymentId: razorpay_payment_id,
          razorpaySignature: razorpay_signature,
          status: 'FAILED',
          verificationStatus: 'VERIFICATION_FAILED',
          failedAt: new Date(),
          errorMessage: 'Invalid Razorpay signature for offer letter payment.',
        },
        isConnected
      );
      return {
        statusCode: 400,
        body: {
          success: false,
          code: 'INVALID_SIGNATURE',
          message: 'Payment signature verification failed.',
        },
      };
    }

    // If an offer letter already exists for THIS exact paymentId, return idempotent success
    if (existingOffer && existingOffer.razorpayPaymentId === razorpay_payment_id) {
      const orders = await findOfferOrdersForApplication(order.applicationId, isConnected);
      return {
        statusCode: 200,
        body: {
          success: true,
          alreadyVerified: true,
          offerState: buildOfferResponsePayload({ application, offerLetter: existingOffer, orders }),
        },
      };
    }

    // Fetch authoritative payment state from Razorpay
    let payment;
    try {
      payment = await provider.fetchPayment(razorpay_payment_id);
    } catch (err) {
      await updateOrderFields(
        freshOrder,
        {
          razorpayPaymentId: razorpay_payment_id,
          razorpaySignature: razorpay_signature,
          status: 'PENDING',
          verificationStatus: 'SIGNATURE_VALID',
          errorMessage: `Pending verification: ${err.message}`,
        },
        isConnected
      );
      return {
        statusCode: 502,
        body: {
          success: false,
          code: 'VERIFICATION_PENDING',
          message: 'Payment received, waiting for Razorpay confirmation. Use Check payment status shortly.',
        },
      };
    }

    if (
      !payment ||
      payment.amount !== OFFER_LETTER_FEE_PAISE ||
      payment.currency !== 'INR' ||
      payment.order_id !== razorpay_order_id
    ) {
      await updateOrderFields(
        freshOrder,
        {
          razorpayPaymentId: razorpay_payment_id,
          status: 'FAILED',
          verificationStatus: 'VERIFICATION_FAILED',
          failedAt: new Date(),
          errorMessage: 'Payment amount, currency, or order ID mismatch.',
        },
        isConnected
      );
      return {
        statusCode: 400,
        body: {
          success: false,
          code: 'PAYMENT_VALIDATION_FAILED',
          message: 'Payment amount or order verification failed.',
        },
      };
    }

    if (payment.status === 'refunded' || (payment.amount_refunded && payment.amount_refunded > 0)) {
      await updateOrderFields(
        freshOrder,
        { status: 'REFUNDED', verificationStatus: 'REFUNDED', razorpayPaymentId: razorpay_payment_id },
        isConnected
      );
      return {
        statusCode: 409,
        body: {
          success: false,
          code: 'PAYMENT_REFUNDED',
          message: 'This payment was refunded.',
        },
      };
    }

    if (payment.status !== 'captured') {
      const pending = payment.status === 'authorized' || payment.status === 'created';
      await updateOrderFields(
        freshOrder,
        {
          razorpayPaymentId: razorpay_payment_id,
          razorpaySignature: razorpay_signature,
          status: pending ? 'PENDING' : 'FAILED',
          verificationStatus: pending ? 'SIGNATURE_VALID' : 'VERIFICATION_FAILED',
          errorMessage: `Payment status is ${payment.status}.`,
        },
        isConnected
      );
      return {
        statusCode: pending ? 202 : 400,
        body: {
          success: false,
          code: pending ? 'PAYMENT_PENDING' : 'PAYMENT_FAILED',
          message: pending
            ? 'Payment is still processing. Please check payment status shortly.'
            : 'Payment was not captured.',
        },
      };
    }

    // Duplicate capture protection: if another payment ALREADY unlocked this application, auto-refund this duplicate capture
    if (existingOffer && existingOffer.razorpayPaymentId && existingOffer.razorpayPaymentId !== razorpay_payment_id) {
      const refundResult = await autoRefundDuplicateCapture({
        provider,
        paymentId: razorpay_payment_id,
        order: freshOrder,
        isConnected,
      });
      const orders = await findOfferOrdersForApplication(order.applicationId, isConnected);
      return {
        statusCode: 409,
        body: {
          success: false,
          code: 'DUPLICATE_CAPTURE_REFUNDED',
          refunded: refundResult.refunded,
          refundId: refundResult.refundId || null,
          message: refundResult.refunded
            ? 'Your Internship Offer Letter was already unlocked; this duplicate payment has been automatically refunded.'
            : 'Duplicate payment detected. Please contact support with your payment ID if not refunded automatically.',
          offerState: buildOfferResponsePayload({ application, offerLetter: existingOffer, orders }),
        },
      };
    }

    await updateOrderFields(
      freshOrder,
      {
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
        status: 'CAPTURED',
        verificationStatus: 'FULLY_VERIFIED',
        capturedAt: new Date(),
      },
      isConnected
    );

    await upsertOfferPaymentRecord({
      order: freshOrder,
      paymentId: razorpay_payment_id,
      amountPaise: payment.amount,
      isConnected,
    });

    const issued = await issueOrGetOfferLetter({
      application,
      order: freshOrder,
      razorpayPaymentId: razorpay_payment_id,
      isConnected,
    });

    if (!issued.ok) {
      return {
        statusCode: 500,
        body: {
          success: false,
          code: issued.code,
          missingFields: issued.missingFields || [],
          message: issued.message,
        },
      };
    }

    const orders = await findOfferOrdersForApplication(order.applicationId, isConnected);
    return {
      statusCode: 200,
      body: {
        success: true,
        alreadyVerified: issued.alreadyExisted,
        offerState: buildOfferResponsePayload({
          application,
          offerLetter: issued.offerLetter,
          orders,
        }),
      },
    };
  });
}

export async function getOfferLetterStatus({
  user,
  applicationId,
  reconcile = false,
  provider = paymentProvider,
  isConnected,
}) {
  if (!user || !user.uid) {
    return { statusCode: 401, body: { success: false, code: 'UNAUTHORIZED', message: 'Authentication required.' } };
  }
  const application = await findApplication(applicationId, isConnected);
  if (!application) {
    return { statusCode: 404, body: { success: false, code: 'NOT_FOUND', message: 'Application not found.' } };
  }
  if (application.firebaseUid !== user.uid) {
    return { statusCode: 403, body: { success: false, code: 'FORBIDDEN', message: 'Forbidden.' } };
  }

  let offerLetter;
  let orders;
  let reconciledAction = null;

  if (reconcile) {
    const res = await withApplicationLock(application.applicationId, () =>
      reconcileOfferOrdersForApplication({ application, provider, isConnected })
    );
    offerLetter = res.offerLetter;
    orders = res.orders;
    reconciledAction = res.reconciledAction;
  } else {
    offerLetter = await findOfferByApplication(application.applicationId, isConnected);
    orders = await findOfferOrdersForApplication(application.applicationId, isConnected);
  }

  return {
    statusCode: 200,
    body: {
      success: true,
      reconciledAction,
      offerState: buildOfferResponsePayload({ application, offerLetter, orders }),
    },
  };
}

export async function getAuthorizedOfferRecordForDownload({
  user,
  applicationId,
  isConnected,
}) {
  if (!user || !user.uid) {
    return { statusCode: 401, code: 'UNAUTHORIZED', message: 'Authentication required.' };
  }
  const application = await findApplication(applicationId, isConnected);
  if (!application) {
    return { statusCode: 404, code: 'NOT_FOUND', message: 'Application not found.' };
  }
  if (application.firebaseUid !== user.uid) {
    return { statusCode: 403, code: 'FORBIDDEN', message: 'Forbidden.' };
  }
  const offerLetter = await findOfferByApplication(application.applicationId, isConnected);
  if (!offerLetter || offerLetter.status !== 'VALID' || offerLetter.paymentStatus !== 'PAID_VERIFIED') {
    return {
      statusCode: 403,
      code: 'OFFER_LOCKED_OR_REVOKED',
      message: 'This Internship Offer Letter is locked, refunded, or revoked.',
    };
  }
  return { statusCode: 200, offerLetter };
}

export async function grantOfferFromWebhook({
  order,
  paymentId,
  paymentEntity,
  provider = paymentProvider,
  isConnected,
}) {
  if (!order || order.orderType !== OFFER_LETTER_ORDER_TYPE) return 'ignored_wrong_order_type';

  if (typeof paymentEntity?.amount === 'number' && paymentEntity.amount !== OFFER_LETTER_FEE_PAISE) {
    return 'amount_mismatch';
  }
  if (paymentEntity?.currency && paymentEntity.currency !== 'INR') {
    return 'currency_mismatch';
  }

  return withApplicationLock(order.applicationId, async () => {
    const application = await findApplication(order.applicationId, isConnected);
    if (!application) return 'application_not_found';

    const existingOffer = await findOfferByApplication(order.applicationId, isConnected);
    const effectivePaymentId = paymentId || paymentEntity?.id || order.razorpayPaymentId;

    // Duplicate payment capture via webhook on a DIFFERENT paymentId: auto-refund!
    if (
      existingOffer &&
      existingOffer.razorpayPaymentId &&
      effectivePaymentId &&
      existingOffer.razorpayPaymentId !== effectivePaymentId
    ) {
      await autoRefundDuplicateCapture({
        provider,
        paymentId: effectivePaymentId,
        order,
        isConnected,
      });
      return 'duplicate_capture_auto_refunded';
    }

    await upsertOfferPaymentRecord({
      order,
      paymentId: effectivePaymentId,
      amountPaise: OFFER_LETTER_FEE_PAISE,
      isConnected,
    });

    if (existingOffer) {
      return 'already_issued';
    }

    const issued = await issueOrGetOfferLetter({
      application,
      order,
      razorpayPaymentId: effectivePaymentId,
      isConnected,
    });

    if (!issued.ok) {
      throw new Error(issued.message);
    }
    return 'offer_letter_issued';
  });
}

export async function revokeOfferFromRefund({
  offerLetter = null,
  order = null,
  razorpayOrderId = null,
  razorpayPaymentId = null,
  refundEntity = {},
  isConnected,
}) {
  const now = new Date();
  let targetOffer = offerLetter;
  let targetOrder = order;

  if (!targetOrder && razorpayOrderId) {
    targetOrder = await findOfferOrderByRazorpayOrderId(razorpayOrderId, isConnected);
  }
  if (!targetOrder && razorpayPaymentId) {
    if (isConnected) {
      targetOrder = await PaymentOrder.findOne({
        razorpayPaymentId,
        orderType: OFFER_LETTER_ORDER_TYPE,
      });
    } else {
      targetOrder = memoryStore
        .getAllPaymentOrders()
        .find((o) => o.orderType === OFFER_LETTER_ORDER_TYPE && o.razorpayPaymentId === razorpayPaymentId) || null;
    }
  }

  if (targetOrder) {
    await updateOrderFields(
      targetOrder,
      {
        status: 'REFUNDED',
        verificationStatus: 'REFUNDED',
        errorMessage: 'Refund processed via Razorpay.',
      },
      isConnected
    );
    await upsertOfferPaymentRecord({
      order: targetOrder,
      paymentId: targetOrder.razorpayPaymentId || razorpayPaymentId,
      status: 'REFUNDED',
      isConnected,
    });
  }

  if (!targetOffer) {
    const appId = targetOrder?.applicationId;
    if (appId) {
      targetOffer = await findOfferByApplication(appId, isConnected);
    } else if (razorpayPaymentId) {
      if (isConnected) {
        targetOffer = await InternshipOfferLetter.findOne({ razorpayPaymentId }).lean();
      } else {
        targetOffer = memoryStore
          .getAllOfferLetters()
          .find((o) => o.razorpayPaymentId === razorpayPaymentId) || null;
      }
    }
  }

  if (!targetOffer) {
    return null;
  }

  // Only revoke the primary offer letter if the refunded payment matches its issued payment
  if (
    razorpayPaymentId &&
    targetOffer.razorpayPaymentId &&
    targetOffer.razorpayPaymentId !== razorpayPaymentId
  ) {
    return targetOffer;
  }

  const updates = {
    status: 'REVOKED',
    paymentStatus: 'REFUNDED',
    razorpayRefundId: refundEntity?.id || targetOffer.razorpayRefundId || 'REFUNDED',
    refundedAt: now,
    revokedAt: targetOffer.revokedAt || now,
    revokedReason: targetOffer.revokedReason || 'Offer letter payment refunded.',
  };

  if (isConnected) {
    const updated = await InternshipOfferLetter.findOneAndUpdate(
      { offerId: targetOffer.offerId },
      { $set: updates },
      { new: true }
    ).lean();
    return updated;
  }
  return memoryStore.updateOfferLetter(targetOffer.applicationId, updates);
}
