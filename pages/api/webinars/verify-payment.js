import withAuth from '../../../lib/auth.js';
import { checkRateLimit, getRateLimitClientKey } from '../../../lib/rateLimit.js';
import {
  ensureWebinarDb,
  verifyWebinarPayment,
} from '../../../lib/webinars/webinarService.js';

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const rate = checkRateLimit({
    key: `webinar-verify:${getRateLimitClientKey(req, req.user.uid)}`,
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

  const { isConnected, unavailableInProd } = await ensureWebinarDb('[api/webinars/verify-payment]');
  if (unavailableInProd || !isConnected) {
    return res.status(503).json({
      success: false,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Payment verification temporarily unavailable.',
    });
  }

  const {
    orderId,
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  } = req.body || {};

  try {
    const result = await verifyWebinarPayment({
      user: req.user,
      orderId,
      razorpayOrderId: razorpayOrderId || razorpay_order_id,
      razorpayPaymentId: razorpayPaymentId || razorpay_payment_id,
      razorpaySignature: razorpaySignature || razorpay_signature,
    });
    return res.status(result.statusCode).json(result.body);
  } catch (err) {
    console.error('[api/webinars/verify-payment] Verification error:', err?.message || 'Unknown');
    return res.status(500).json({
      success: false,
      code: 'VERIFICATION_ERROR',
      message: 'Unable to verify payment right now. Your payment status will be confirmed shortly.',
    });
  }
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: false });
