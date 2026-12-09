import withAuth from '../../../lib/auth.js';
import {
  ensureDbConnection,
  getUserDigitalDownloads,
} from '../../../lib/payments/payUnlockService.js';

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const { isConnected, unavailableInProd } = await ensureDbConnection('[pay/my-downloads]');
  if (unavailableInProd) {
    return res.status(503).json({
      success: false,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Database service is temporarily unavailable. Please retry shortly.',
    });
  }

  const data = await getUserDigitalDownloads({ user: req.user, isConnected });
  return res.status(200).json({ success: true, ...data });
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: false });
