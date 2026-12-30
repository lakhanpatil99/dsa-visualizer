import withAuth from '../../../../lib/auth.js';
import dbConnect from '../../../../lib/dbConnect.js';
import { createOfferLetterOrder } from '../../../../lib/internships/offerLetterService.js';
import { checkRateLimit, getRateLimitClientKey } from '../../../../lib/rateLimit.js';

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const rate = checkRateLimit({
    key: `offer-create:${getRateLimitClientKey(req, req.user.uid)}`,
    maxRequests: 25,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSeconds));
    return res.status(429).json({
      success: false,
      code: 'RATE_LIMITED',
      message: 'Too many order attempts. Please wait a moment and try again.',
    });
  }

  let isConnected = false;
  try {
    const conn = await dbConnect();
    if (conn && conn.connection && conn.connection.readyState === 1) {
      isConnected = true;
    }
  } catch (err) {
    console.warn('[offer/create-order] DB connection error:', err.message);
  }

  if (process.env.NODE_ENV === 'production' && !isConnected) {
    return res.status(503).json({
      success: false,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Database service is temporarily unavailable. Please try again.',
    });
  }

  const { applicationId, consentAccepted } = req.body || {};
  const result = await createOfferLetterOrder({
    user: req.user,
    applicationId,
    consentAccepted: consentAccepted === true,
    isConnected,
  });

  return res.status(result.statusCode).json(result.body);
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: false });
