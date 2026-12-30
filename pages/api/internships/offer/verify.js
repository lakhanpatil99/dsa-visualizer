import withAuth from '../../../../lib/auth.js';
import dbConnect from '../../../../lib/dbConnect.js';
import { verifyOfferLetterPayment } from '../../../../lib/internships/offerLetterService.js';
import { checkRateLimit, getRateLimitClientKey } from '../../../../lib/rateLimit.js';

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const rate = checkRateLimit({
    key: `offer-verify:${getRateLimitClientKey(req, req.user.uid)}`,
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

  let isConnected = false;
  try {
    const conn = await dbConnect();
    if (conn && conn.connection && conn.connection.readyState === 1) {
      isConnected = true;
    }
  } catch (err) {
    console.warn('[offer/verify] DB connection error:', err.message);
  }

  if (process.env.NODE_ENV === 'production' && !isConnected) {
    return res.status(503).json({
      success: false,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Database service is temporarily unavailable. Please try again.',
    });
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  const result = await verifyOfferLetterPayment({
    user: req.user,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    isConnected,
  });

  return res.status(result.statusCode).json(result.body);
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: false });
