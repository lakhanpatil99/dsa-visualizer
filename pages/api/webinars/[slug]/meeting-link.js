import withAuth from '../../../../lib/auth.js';
import { checkRateLimit, getRateLimitClientKey } from '../../../../lib/rateLimit.js';
import {
  ensureWebinarDb,
  getAuthorizedMeetingLink,
} from '../../../../lib/webinars/webinarService.js';

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const rate = checkRateLimit({
    key: `webinar-meeting:${getRateLimitClientKey(req, req.user.uid)}`,
    maxRequests: 30,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSeconds));
    return res.status(429).json({
      success: false,
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please wait a moment.',
    });
  }

  const { isConnected, unavailableInProd } = await ensureWebinarDb('[api/webinars/meeting-link]');
  if (unavailableInProd || !isConnected) {
    return res.status(503).json({ success: false, message: 'Meeting link check temporarily unavailable.' });
  }

  const slug = typeof req.query?.slug === 'string' ? req.query.slug : '';
  const result = await getAuthorizedMeetingLink({ user: req.user, slug });
  return res.status(result.statusCode).json(result.body);
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: false });
