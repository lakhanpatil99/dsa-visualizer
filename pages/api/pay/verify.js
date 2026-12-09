import withAuth from '../../../lib/auth.js';
import PaymentOrder from '../../../models/PaymentOrder.js';
import memoryStore from '../../../lib/memoryStore.js';
import { checkRateLimit, getRateLimitClientKey } from '../../../lib/rateLimit.js';
import {
  ensureDbConnection,
  verifyPayUnlockPayment,
} from '../../../lib/payments/payUnlockService.js';

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const user = req.user;
  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    productId,
  } = req.body || {};

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({
      success: false,
      code: 'MISSING_FIELDS',
      message: 'Missing razorpay_order_id, razorpay_payment_id, or razorpay_signature.',
    });
  }

  const rate = checkRateLimit({
    key: `pay-verify:${getRateLimitClientKey(req, user.uid)}`,
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSeconds));
    return res.status(429).json({
      success: false,
      code: 'RATE_LIMITED',
      message: 'Too many verification attempts. Please wait a moment.',
    });
  }

  const { isConnected, unavailableInProd } = await ensureDbConnection('[pay/verify]');
  if (unavailableInProd) {
    return res.status(503).json({
      success: false,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Database service is temporarily unavailable. Please retry shortly.',
    });
  }

  const paymentOrder = isConnected
    ? await PaymentOrder.findOne({ razorpayOrderId: razorpay_order_id, orderType: 'digital_product' })
    : memoryStore.getPaymentOrderByRazorpayOrderId(razorpay_order_id);

  if (!paymentOrder || paymentOrder.orderType !== 'digital_product') {
    return res.status(404).json({
      success: false,
      code: 'ORDER_NOT_FOUND',
      message: 'Payment order not found.',
    });
  }

  const result = await verifyPayUnlockPayment({
    user,
    paymentOrder,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    productId,
    isConnected,
  });

  return res.status(result.statusCode).json(result.body);
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: false });
