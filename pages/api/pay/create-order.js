import crypto from 'crypto';
import withAuth from '../../../lib/auth.js';
import { checkRateLimit, getRateLimitClientKey } from '../../../lib/rateLimit.js';
import {
  createPayUnlockOrder,
  ensureDbConnection,
} from '../../../lib/payments/payUnlockService.js';

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const user = req.user;
  const { productId } = req.body || {};

  if (!productId || typeof productId !== 'string') {
    return res.status(400).json({
      success: false,
      code: 'INVALID_PRODUCT_ID',
      message: 'A valid productId is required.',
    });
  }

  const rate = checkRateLimit({
    key: `pay-create:${getRateLimitClientKey(req, user.uid)}`,
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSeconds));
    return res.status(429).json({
      success: false,
      code: 'RATE_LIMITED',
      message: 'Too many checkout requests. Please wait a moment and try again.',
    });
  }

  const { isConnected, unavailableInProd } = await ensureDbConnection('[pay/create-order]');
  if (unavailableInProd) {
    return res.status(503).json({
      success: false,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Database service is temporarily unavailable. Please retry shortly.',
    });
  }

  const correlationId = (
    req.headers['x-correlation-id'] || `pay_${crypto.randomBytes(6).toString('hex')}`
  ).slice(0, 50);

  // Prices are strictly looked up server-side; any client amount fields are ignored.
  const result = await createPayUnlockOrder({
    user,
    productId,
    correlationId,
    isConnected,
  });

  return res.status(result.statusCode).json(result.body);
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: false });
