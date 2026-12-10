import withAuth from '../../../lib/auth.js';
import {
  ensureWebinarDb,
  getWebinarOrderStatus,
} from '../../../lib/webinars/webinarService.js';

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const { isConnected, unavailableInProd } = await ensureWebinarDb('[api/webinars/status]');
  if (unavailableInProd || !isConnected) {
    return res.status(503).json({ success: false, message: 'Status service temporarily unavailable.' });
  }

  const orderId = typeof req.query?.orderId === 'string' ? req.query.orderId.trim() : '';
  const webinarSlug = typeof req.query?.slug === 'string' ? req.query.slug.trim() : '';
  if (!orderId && !webinarSlug) {
    return res.status(400).json({ success: false, message: 'orderId or slug is required.' });
  }

  const result = await getWebinarOrderStatus({ user: req.user, orderId, webinarSlug });
  return res.status(result.statusCode).json(result.body);
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: false });
