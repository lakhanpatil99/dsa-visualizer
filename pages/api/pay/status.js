import withAuth from '../../../lib/auth.js';
import { checkRateLimit, getRateLimitClientKey } from '../../../lib/rateLimit.js';
import {
  ensureDbConnection,
  getPayUnlockStatus,
} from '../../../lib/payments/payUnlockService.js';

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const user = req.user;
  const { orderId, productId } = req.query || {};

  if (
    (!orderId || typeof orderId !== 'string') &&
    (!productId || typeof productId !== 'string')
  ) {
    return res.status(400).json({
      success: false,
      code: 'MISSING_QUERY',
      message: 'orderId or productId query parameter is required.',
    });
  }

  const rate = checkRateLimit({
    key: `pay-status:${getRateLimitClientKey(req, user.uid)}`,
    maxRequests: 90,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSeconds));
    return res.status(429).json({
      success: false,
      code: 'RATE_LIMITED',
      message: 'Too many status requests. Please wait a moment.',
    });
  }

  const { isConnected, unavailableInProd } = await ensureDbConnection('[pay/status]');
  if (unavailableInProd) {
    return res.status(503).json({
      success: false,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Database service is temporarily unavailable. Please retry shortly.',
    });
  }

  const result = await getPayUnlockStatus({
    user,
    orderId: typeof orderId === 'string' ? orderId : undefined,
    productId: typeof productId === 'string' ? productId : undefined,
    isConnected,
  });

  return res.status(result.statusCode).json(result.body);
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: false });
