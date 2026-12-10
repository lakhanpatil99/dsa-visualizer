import crypto from 'crypto';
import withAuth from '../../../lib/auth.js';
import { checkRateLimit, getRateLimitClientKey } from '../../../lib/rateLimit.js';
import {
  createWebinarOrder,
  ensureWebinarDb,
} from '../../../lib/webinars/webinarService.js';

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const rate = checkRateLimit({
    key: `webinar-order:${getRateLimitClientKey(req, req.user.uid)}`,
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

  const { isConnected, unavailableInProd } = await ensureWebinarDb('[api/webinars/create-order]');
  if (unavailableInProd || !isConnected) {
    return res.status(503).json({
      success: false,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Webinar checkout is temporarily unavailable. Please retry shortly.',
    });
  }

  const { webinarSlug, webinarId } = req.body || {};
  const correlationId = (
    req.headers['x-correlation-id'] || `wbn_${crypto.randomBytes(6).toString('hex')}`
  ).slice(0, 50);

  // Price is always loaded authoritatively from the database Webinar document.
  const result = await createWebinarOrder({
    user: req.user,
    webinarSlug,
    webinarId,
    correlationId,
  });

  return res.status(result.statusCode).json(result.body);
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: false });
