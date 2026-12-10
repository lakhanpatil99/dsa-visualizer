import withAuth from '../../../../lib/auth.js';
import { checkRateLimit, getRateLimitClientKey } from '../../../../lib/rateLimit.js';
import {
  claimStudentWebinarCertificate,
  ensureWebinarDb,
} from '../../../../lib/webinars/webinarService.js';

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const rate = checkRateLimit({
    key: `webinar-cert:${getRateLimitClientKey(req, req.user.uid)}`,
    maxRequests: 15,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSeconds));
    return res.status(429).json({ success: false, message: 'Too many requests.' });
  }

  const { isConnected, unavailableInProd } = await ensureWebinarDb('[api/webinars/certificate/claim]');
  if (unavailableInProd || !isConnected) {
    return res.status(503).json({ success: false, message: 'Certificate service temporarily unavailable.' });
  }

  const slug = typeof req.body?.slug === 'string' ? req.body.slug : '';
  if (!slug.trim()) {
    return res.status(400).json({ success: false, message: 'Webinar slug is required.' });
  }

  try {
    const result = await claimStudentWebinarCertificate({ user: req.user, webinarSlug: slug });
    return res.status(result.statusCode).json(result.body);
  } catch (err) {
    console.error('[api/webinars/certificate/claim] Error:', err?.message || 'Unknown');
    return res.status(500).json({ success: false, message: 'Unable to process webinar certificate.' });
  }
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: false });
