import withAuth from '../../../lib/auth.js';
import {
  ensureWebinarDb,
  listStudentWebinars,
} from '../../../lib/webinars/webinarService.js';

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const { isConnected, unavailableInProd } = await ensureWebinarDb('[api/webinars/my-webinars]');
  if (unavailableInProd || !isConnected) {
    return res.status(503).json({
      success: false,
      webinars: [],
      message: 'Unable to load your webinars right now. Please retry shortly.',
    });
  }

  try {
    const purchases = await listStudentWebinars(req.user);
    return res.status(200).json({
      success: true,
      purchases,
    });
  } catch (err) {
    console.error('[api/webinars/my-webinars] Failed:', err?.message || 'Unknown');
    return res.status(500).json({ success: false, message: 'Failed to load purchased webinars.' });
  }
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: false });
