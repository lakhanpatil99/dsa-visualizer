/**
 * GET /api/payments/status?applicationId=...
 *
 * Returns the latest payment status for a given internship application.
 * If the order has been PENDING for >15 minutes, attempts a live reconciliation
 * against the Razorpay API.
 */

import withAuth from '../../../lib/auth.js';
import dbConnect from '../../../lib/dbConnect.js';
import PaymentOrder from '../../../models/PaymentOrder.js';
import InternshipApplication from '../../../models/InternshipApplication.js';
import memoryStore from '../../../lib/memoryStore.js';
import { paymentProvider } from '../../../lib/payments/PaymentProvider.js';
import { INTERNSHIP_FEE_PAISE } from '../../../lib/payments/razorpayConfig.js';
import { getDigitalProductStatus } from '../../../lib/payments/digitalProductService.js';

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const user = req.user;
  const { applicationId, productId } = req.query;

  if ((!applicationId || typeof applicationId !== 'string') && (!productId || typeof productId !== 'string')) {
    return res.status(400).json({ success: false, message: 'applicationId or productId query parameter is required.' });
  }

  let isConnected = false;
  try {
    const conn = await dbConnect();
    if (conn && conn.connection && conn.connection.readyState === 1) {
      isConnected = true;
    }
  } catch (err) {
    console.warn('MongoDB connection check failed:', err.message);
  }

  if (process.env.NODE_ENV === 'production' && !isConnected) {
    return res.status(503).json({
      success: false,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Database service is temporarily unavailable. Please retry shortly.',
    });
  }

  if (!applicationId && productId) {
    const result = await getDigitalProductStatus({
      user,
      productId,
      isConnected,
    });
    return res.status(result.statusCode).json(result.body);
  }

  // ── Fetch latest order for this user + application ────────────────
  let paymentOrder = null;
  if (isConnected) {
    paymentOrder = await PaymentOrder.findOne({
      applicationId,
      firebaseUid: user.uid,
    }).sort({ createdAt: -1 });
  } else {
    const orders = memoryStore.getPaymentOrdersByApplication(applicationId);
    paymentOrder = orders.filter(o => o.firebaseUid === user.uid).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0] || null;
  }

  if (!paymentOrder) {
    // No order yet — check if application exists
    let application = null;
    if (isConnected) {
      application = await InternshipApplication.findOne({
        applicationId,
        firebaseUid: user.uid,
      });
    } else {
      application = memoryStore.getApplication(applicationId);
      if (application && application.firebaseUid !== user.uid) application = null;
    }

    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found.' });
    }

    return res.status(200).json({
      success: true,
      paymentStatus: 'PENDING_PAYMENT',
      applicationPaymentStatus: application.paymentStatus,
      order: null,
    });
  }

  // ── Active / In-Flight Reconciliation with Razorpay API ────────────
  const pendingStatuses = ['PENDING', 'CREATED', 'ORDER_CREATED', 'PAYMENT_PENDING', 'CHECKOUT_OPEN', 'CHECKOUT_OPENED', 'AUTHORIZED', 'PAYMENT_AUTHORIZED'];
  if (
    pendingStatuses.includes(paymentOrder.status) &&
    paymentOrder.status !== 'CAPTURED' &&
    paymentOrder.status !== 'PAYMENT_CAPTURED'
  ) {
    try {
      let capturedPayment = null;

      // Check specific payment ID if present
      if (paymentOrder.razorpayPaymentId) {
        const p = await paymentProvider.fetchPayment(paymentOrder.razorpayPaymentId);
        if (p && p.status === 'captured' && p.amount === INTERNSHIP_FEE_PAISE) {
          capturedPayment = p;
        }
      }

      // Check all payments under order ID
      if (!capturedPayment && paymentOrder.razorpayOrderId) {
        const paymentsList = await paymentProvider.fetchOrderPayments(paymentOrder.razorpayOrderId);
        const payments = paymentsList?.items || [];
        capturedPayment = payments.find(p => p.status === 'captured' && p.amount === INTERNSHIP_FEE_PAISE) || null;
      }

      if (capturedPayment) {
        const capturedUpdates = {
          razorpayPaymentId: capturedPayment.id,
          status: 'CAPTURED',
          verificationStatus: 'FULLY_VERIFIED',
          capturedAt: new Date(capturedPayment.created_at ? capturedPayment.created_at * 1000 : Date.now()),
        };

        if (isConnected) {
          await PaymentOrder.findOneAndUpdate(
            { _id: paymentOrder._id, status: { $ne: 'CAPTURED' } },
            { $set: capturedUpdates }
          );
          await InternshipApplication.findOneAndUpdate(
            { applicationId },
            { paymentStatus: 'PAID_VERIFIED', paymentRecordId: paymentOrder.orderId }
          );
        } else {
          memoryStore.updatePaymentOrder(paymentOrder.orderId, capturedUpdates);
          memoryStore.updateApplication(applicationId, {
            paymentStatus: 'PAID_VERIFIED',
            paymentRecordId: paymentOrder.orderId,
          });
        }

        return res.status(200).json({
          success: true,
          paymentStatus: 'CAPTURED',
          verificationStatus: 'FULLY_VERIFIED',
          reconciledFromApi: true,
          order: {
            orderId: paymentOrder.orderId,
            razorpayOrderId: paymentOrder.razorpayOrderId,
            razorpayPaymentId: capturedPayment.id,
            amountPaise: paymentOrder.amountPaise,
            currency: paymentOrder.currency,
            status: 'CAPTURED',
            verificationStatus: 'FULLY_VERIFIED',
          },
        });
      }
    } catch (err) {
      console.warn('[payment-status] Reconciliation fetch failed:', err.message);
      // Non-critical — fall through and return current state
    }
  }

  // ── Return current state ──────────────────────────────────────────
  return res.status(200).json({
    success: true,
    paymentStatus: paymentOrder.status,
    verificationStatus: paymentOrder.verificationStatus,
    order: {
      orderId: paymentOrder.orderId,
      razorpayOrderId: paymentOrder.razorpayOrderId,
      razorpayPaymentId: paymentOrder.razorpayPaymentId || null,
      amountPaise: paymentOrder.amountPaise,
      currency: paymentOrder.currency,
      status: paymentOrder.status,
      verificationStatus: paymentOrder.verificationStatus,
      paymentMode: paymentOrder.paymentMode,
      capturedAt: paymentOrder.capturedAt || null,
      createdAt: paymentOrder.createdAt,
    },
  });
}

export default withAuth(handler, { requireEmailVerified: true });
